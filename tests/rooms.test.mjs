import {test} from "node:test";
import assert from "node:assert/strict";
import worker,{Room} from "../src/worker.mjs";
import {MAX_STUDENTS,ROOM_TTL,roomCode,digest} from "../src/rooms.mjs";

class Storage {
  data=new Map();
  async get(k){return structuredClone(this.data.get(k));}
  async put(k,v){this.data.set(k,structuredClone(v));}
  async setAlarm(v){this.alarm=v;}
  async deleteAlarm(){this.alarm=null;}
  async delete(k){this.data.delete(k);}
  async deleteAll(){this.data.clear();}
}
class Context {
  storage=new Storage();sockets=[];tail=Promise.resolve();
  getWebSockets(){return this.sockets;}
  blockConcurrencyWhile(fn){const result=this.tail.then(fn);this.tail=result.catch(()=>{});return result;}
}
const key="test-only-"+ "X".repeat(48);
async function fixture(){
  const objects=new Map(),env={TEACHER_ACCESS_KEY:key,ROOMS:{idFromName:x=>x,get(name){if(!objects.has(name)){const ctx=new Context();objects.set(name,{ctx,room:new Room(ctx)});}return objects.get(name).room;}}};
  const raw=(path,body,headers={})=>worker.fetch(new Request("https://test.invalid/api"+path,{method:body===undefined?"GET":"POST",headers:body===undefined?headers:{"Content-Type":"application/json",...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
  const login=await raw("/teacher/login",{key});
  assert.equal(login.status,200);const header=login.headers.get("Set-Cookie"),cookie=header.split(";")[0];assert.match(header,/Secure; HttpOnly; SameSite=Strict/);
  const api=(path,body,teacher=false,headers={})=>raw("/rooms"+path,body,{...(teacher?{Cookie:cookie}:{}),...headers});
  return {objects,env,api,raw,cookie};
}
async function make(f,title="Aula de teste",description="Descrição fictícia"){const r=await f.api("",{title,description},true);assert.equal(r.status,201);return r.json();}
async function send(f,code,action,body,teacher=false){return f.api("/"+code+"/"+action,body,teacher);}
test("salas: código aleatório e de oito caracteres",()=>{const samples=new Set(Array.from({length:50},roomCode));assert.equal(samples.size,50);for(const s of samples)assert.match(s,/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);});
test("autenticação docente falha fechada, não expõe credenciais e revoga sessão",async()=>{
  const f=await fixture();
  assert.equal((await f.raw("/teacher/login",{key:"wrong"})).status,401);
  assert.equal((await f.raw("/teacher/session")).status,200);
  assert.deepEqual(await (await f.raw("/teacher/session",undefined,{Cookie:f.cookie})).json(),{configured:true,authenticated:true});
  assert.equal((await f.api("",{title:"Sem acesso"})).status,401);
  assert.equal((await f.api("",undefined)).status,401);
  assert.equal((await f.raw("/teacher/login",{key},{Origin:"https://foreign.invalid"})).status,403);
  const data=await make(f);
  assert.ok(!Object.hasOwn(data,"host"));assert.ok(!JSON.stringify(data).includes(key));
  assert.equal((await send(f,data.state.code,"control",{action:"slide",slide:1})).status,401);
  await f.raw("/teacher/logout",{}, {Cookie:f.cookie});
  assert.equal((await send(f,data.state.code,"control",{action:"slide",slide:1},true)).status,401);
  delete f.env.TEACHER_ACCESS_KEY;
  assert.equal((await f.raw("/teacher/login",{key})).status,503);
  assert.equal((await f.api("",{title:"Não configurado"},true)).status,503);
});
test("cria, lista e retoma salas com metadados e sem segredo no snapshot",async()=>{
  const f=await fixture(),{state}=await make(f,"Métodos clínicos","Descrição");
  assert.equal(state.title,"Métodos clínicos");assert.equal(state.description,"Descrição");assert.equal(state.connected,0);assert.equal(state.participants,0);assert.ok(state.expiresAt-Date.now()<=ROOM_TTL);
  const response=await send(f,state.code,"state");assert.equal(response.status,200);const data=await response.json();assert.equal(data.state.code,state.code);assert.equal(data.state.counts,null);
  assert.deepEqual((await (await f.api("",undefined,true)).json()).rooms,[state]);
  assert.equal((await f.api("",{title:"  "},true)).status,400);
  assert.equal((await f.api("",{title:"a".repeat(101)},true)).status,400);
  assert.equal((await f.api("",{title:"x",description:"a".repeat(301)},true)).status,400);
});
test("ingresso anônimo, autoridade docente, isolamento, conexões e eventos",async()=>{
  const f=await fixture(),a=await make(f),b=await make(f);const code=a.state.code;
  const student=await (await send(f,code,"join",{})).json();assert.equal(student.state.participants,1);
  const ctx=f.objects.get("room:"+code).ctx,object=f.objects.get("room:"+code).room,events=[];
  const hash=await digest(student.student),socket=()=>({readyState:1,deserializeAttachment:()=>({studentHash:hash}),send:s=>events.push(JSON.parse(s)),close(){this.readyState=3;}});
  const first=socket(),second=socket();ctx.sockets.push(first,second,{readyState:1,deserializeAttachment:()=>({studentHash:null}),send(){},close(){}});
  assert.equal(object.connected(),1);
  assert.equal((await send(f,code,"control",{token:student.student,action:"slide",slide:1})).status,401);
  assert.equal((await send(f,code,"control",{action:"slide",slide:9},true)).status,400);
  const result=await (await send(f,code,"control",{action:"slide",slide:1},true)).json();
  assert.equal(result.state.slide,1);assert.equal(result.state.connected,1);assert.equal(events.at(-1).slide,1);
  await object.webSocketClose(first,1000,"");assert.equal(events.at(-1).connected,1);
  await object.webSocketClose(second,1000,"");assert.equal(events.at(-1).connected,0);
  assert.equal((await (await send(f,b.state.code,"state")).json()).state.slide,0);
  assert.equal((await f.raw("/rooms/"+code+"/internal/control",{action:"close"})).status,404);
});
test("atividade: voto único idempotente, confirmação, recarga e contagem agregada",async()=>{
  const f=await fixture(),{state}=await make(f),c=state.code;
  const a=await (await send(f,c,"join",{})).json(),b=await (await send(f,c,"join",{})).json();
  assert.equal((await send(f,c,"vote",{token:a.student,answer:"b"})).status,409);
  assert.equal((await send(f,c,"control",{action:"open"},true)).status,409);
  await send(f,c,"control",{action:"slide",slide:1},true);
  await send(f,c,"control",{action:"open"},true);
  assert.equal((await send(f,c,"vote",{token:a.student,answer:"x"})).status,400);
  assert.equal((await send(f,c,"vote",{token:"bad",answer:"b"})).status,403);
  const votes=await Promise.all([send(f,c,"vote",{token:a.student,answer:"b"}),send(f,c,"vote",{token:b.student,answer:"a"}),send(f,c,"vote",{token:a.student,answer:"b"})]);
  assert.ok(votes.every(r=>r.ok));
  assert.equal((await send(f,c,"vote",{token:a.student,answer:"c"})).status,409);
  const restored=await (await send(f,c,"join",{token:a.student})).json();assert.equal(restored.answer,"b");assert.equal(restored.state.participants,2);assert.equal(restored.state.answers,2);assert.equal(restored.state.counts,null);
  const closed=await (await send(f,c,"control",{action:"reveal"},true)).json();assert.deepEqual(closed.state.counts,{a:1,b:1,c:0});
  assert.equal((await send(f,c,"control",{action:"open"},true)).status,409);
});
test("encerramento e expiração removem estado, fecham conexões e limpam painel",async()=>{
  const f=await fixture(),{state}=await make(f),c=state.code,ctx=f.objects.get("room:"+c).ctx;
  let ended=false,closed=false;ctx.sockets.push({send:s=>{ended=JSON.parse(s).ended;},close:()=>{closed=true;}});
  assert.equal((await send(f,c,"control",{action:"close"})).status,401);
  assert.equal((await send(f,c,"control",{action:"close"},true)).status,200);assert.ok(ended&&closed);assert.equal(ctx.storage.data.size,0);assert.equal((await send(f,c,"state")).status,404);
  const other=await make(f),ctx2=f.objects.get("room:"+other.state.code).ctx,r=await ctx2.storage.get("room");r.expiresAt=Date.now()-1;await ctx2.storage.put("room",r);await f.objects.get("room:"+r.code).room.alarm();assert.equal(ctx2.storage.data.size,0);
  assert.deepEqual((await (await f.api("",undefined,true)).json()).rooms,[]);
});
test("valida origem, formato, método, capacidade e limite global de criação",async()=>{
  const f=await fixture(),{state}=await make(f),c=state.code;
  assert.equal((await f.api("/"+c+"/join",{},false,{"Origin":"https://other.invalid"})).status,403);
  assert.equal((await f.api("/"+c+"/join")).status,405);
  assert.equal((await f.api("/"+c+"/join",{padding:"x".repeat(3000)})).status,400);
  assert.equal((await f.api("/"+c+"/events")).status,426);
  for(let i=0;i<MAX_STUDENTS;i++)assert.equal((await send(f,c,"join",{})).status,201);
  assert.equal((await send(f,c,"join",{})).status,409);
  const remaining=[];for(let i=0;i<4;i++)remaining.push((await make(f)).state.code);
  assert.equal((await f.api("",{title:"Excesso"},true)).status,409);
  for(const code of [c,...remaining])await send(f,code,"control",{action:"close"},true);
  for(let i=6;i<40;i++){const {state}=await make(f);await send(f,state.code,"control",{action:"close"},true);}
  assert.equal((await f.api("",{title:"Limite"},true)).status,429);
});
test("rotação de chave e expiração de sessão impedem reutilização",async()=>{
  const f=await fixture();
  f.env.TEACHER_ACCESS_KEY="new-key-"+ "Z".repeat(48);
  assert.equal((await f.api("",undefined,true)).status,401);
  f.env.TEACHER_ACCESS_KEY=key;
  const storage=f.objects.get("teacher-dashboard-v1").ctx.storage;
  const sessions=await storage.get("sessions");for(const value of Object.values(sessions))value.expiresAt=Date.now()-1;
  await storage.put("sessions",sessions);
  assert.equal((await f.api("",undefined,true)).status,401);
});

test("biblioteca PDF: acesso, formato, seleção, isolamento e navegação",async()=>{
  const f=await fixture(),headers={Cookie:f.cookie};
  const page=Buffer.from([255,216,255,217]).toString("base64");
  assert.equal((await f.raw("/library")).status,401);
  assert.equal((await f.raw("/library",{title:"Sem autenticação",pages:[page]})).status,401);
  assert.equal((await f.raw("/library",{title:"Inválido",pages:["YWJj"]},headers)).status,400);
  assert.equal((await f.raw("/library",{title:"Excesso",pages:Array(21).fill(page)},headers)).status,400);
  const imported=await f.raw("/library",{title:"PDF fictício",pages:Array(4).fill(page)},headers);
  assert.equal(imported.status,201);
  const {deck}=await imported.json();
  assert.equal(deck.pages,4);
  assert.equal((await (await f.raw("/library",undefined,headers)).json()).decks.length,1);
  const created=await f.api("",{title:"Sala PDF",deckId:deck.id},true);
  assert.equal(created.status,201);
  const {state}=await created.json();
  assert.equal(state.deck.pages,4);
  const pageResponse=await f.raw("/rooms/"+state.code+"/page/3");
  assert.equal(pageResponse.status,200);assert.equal(pageResponse.headers.get("Content-Type"),"image/jpeg");
  assert.deepEqual(new Uint8Array(await pageResponse.arrayBuffer()),new Uint8Array([255,216,255,217]));
  assert.equal((await f.raw("/rooms/"+state.code+"/page/4")).status,404);
  const other=await make(f);
  assert.equal((await f.raw("/rooms/"+other.state.code+"/page/0")).status,404);
  assert.equal((await f.raw("/library/"+deck.id)).status,404);
  assert.equal((await send(f,state.code,"control",{action:"slide",slide:3},true)).status,200);
  assert.equal((await send(f,state.code,"control",{action:"slide",slide:4},true)).status,400);
  assert.equal((await send(f,state.code,"control",{action:"open"},true)).status,409);
  assert.equal((await f.api("",{title:"Outro",deckId:"a".repeat(64)},true)).status,404);
  const storage=f.objects.get("pdf-library-v1").ctx.storage;
  const list=await storage.get("library");list[0].expiresAt=Date.now()+60000;await storage.put("library",list);
  assert.equal((await f.api("",{title:"Expiração",deckId:deck.id},true)).status,409);
  list[0].expiresAt=Date.now()-1;await storage.put("library",list);
  await f.objects.get("pdf-library-v1").room.alarm();
  assert.equal((await (await f.raw("/library",undefined,headers)).json()).decks.length,0);
  assert.equal((await f.raw("/rooms/"+state.code+"/page/0")).status,404);
});
test("recuperação de sessão usa token existente, sem novos ingressos ou resposta alheia",async()=>{
 const f=await fixture(),{state}=await make(f),c=state.code;
 const a=await (await send(f,c,"join",{})).json(),b=await (await send(f,c,"join",{})).json();
 await send(f,c,"control",{action:"slide",slide:1},true);await send(f,c,"control",{action:"open"},true);await send(f,c,"vote",{token:a.student,answer:"b"});
 const resumed=await (await send(f,c,"resume",{token:a.student})).json();assert.equal(resumed.answer,"b");assert.equal(resumed.student,a.student);assert.equal(resumed.state.participants,2);assert.equal(resumed.state.slide,1);
 const other=await (await send(f,c,"resume",{token:b.student})).json();assert.equal(other.answer,null);
 assert.equal((await send(f,c,"resume",{token:"bad"})).status,403);assert.equal((await (await send(f,c,"state")).json()).state.participants,2);
 const room=f.objects.get("room:"+c).room;let pong;await room.webSocketMessage({send:m=>pong=m},"ping");assert.equal(pong,"pong");
});
