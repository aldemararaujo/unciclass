import {test} from "node:test";
import assert from "node:assert/strict";
import worker,{Room} from "../src/worker.mjs";
import {MAX_STUDENTS,ROOM_TTL,roomCode} from "../src/rooms.mjs";

class Storage {
  data=new Map();
  async get(k){return structuredClone(this.data.get(k));}
  async put(k,v){this.data.set(k,structuredClone(v));}
  async setAlarm(v){this.alarm=v;}
  async deleteAlarm(){this.alarm=null;}
  async deleteAll(){this.data.clear();}
}
class Context {
  storage=new Storage();
  sockets=[];
  tail=Promise.resolve();
  getWebSockets(){return this.sockets;}
  blockConcurrencyWhile(fn){const result=this.tail.then(fn);this.tail=result.catch(()=>{});return result;}
}
function fixture(){
  const objects=new Map(),env={ROOMS:{idFromName:x=>x,get(name){if(!objects.has(name)){const ctx=new Context();objects.set(name,{ctx,room:new Room(ctx)});}return objects.get(name).room;}}};
  const api=(path,body,headers={})=>worker.fetch(new Request("https://test.invalid/api/rooms"+path,{method:body===undefined?"GET":"POST",headers:body===undefined?headers:{"Content-Type":"application/json",...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
  return {objects,env,api};
}
async function make(f){const r=await f.api("",{});assert.equal(r.status,201);return r.json();}
async function send(f,code,action,body){return f.api("/"+code+"/"+action,body);}
test("salas: código aleatório e de oito caracteres",()=>{const samples=new Set(Array.from({length:50},roomCode));assert.equal(samples.size,50);for(const s of samples)assert.match(s,/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);});
test("cria sala sem expor chave do professor ou participantes no snapshot",async()=>{
  const f=fixture(),{state,host}=await make(f);assert.match(host,/^[a-f0-9]{64}$/);assert.equal(state.slide,0);assert.equal(state.participants,0);assert.ok(state.expiresAt-Date.now()<=ROOM_TTL);
  const response=await send(f,state.code,"state");assert.equal(response.status,200);const data=await response.json();assert.equal(data.state.code,state.code);assert.ok(!JSON.stringify(data).includes(host));assert.equal(data.state.counts,null);
  assert.equal((await worker.fetch(new Request("https://test.invalid/api/health"),f.env)).status,200);
});
test("ingresso anônimo, autoridade exclusiva, isolamento e evento de slide",async()=>{
  const f=fixture(),a=await make(f),b=await make(f);const code=a.state.code;
  const student=await (await send(f,code,"join",{})).json();assert.equal(student.state.participants,1);
  const ctx=f.objects.get("room:"+code).ctx,events=[];ctx.sockets.push({send:s=>events.push(JSON.parse(s)),close(){}});
  assert.equal((await send(f,code,"control",{token:student.student,action:"slide",slide:1})).status,403);
  assert.equal((await send(f,code,"control",{token:b.host,action:"slide",slide:1})).status,403);
  assert.equal((await send(f,code,"control",{token:a.host,action:"slide",slide:9})).status,400);
  const result=await (await send(f,code,"control",{token:a.host,action:"slide",slide:1})).json();
  assert.equal(result.state.slide,1);assert.equal(events.at(-1).slide,1);assert.equal(events.at(-1).revision,result.state.revision);
  assert.equal((await (await send(f,b.state.code,"state")).json()).state.slide,0);
});
test("atividade: voto único idempotente, confirmação, recarga e contagem agregada",async()=>{
  const f=fixture(),{state,host}=await make(f),c=state.code;
  const a=await (await send(f,c,"join",{})).json(),b=await (await send(f,c,"join",{})).json();
  assert.equal((await send(f,c,"vote",{token:a.student,answer:"b"})).status,409);
  assert.equal((await send(f,c,"control",{token:host,action:"open"})).status,409);
  await send(f,c,"control",{token:host,action:"slide",slide:1});
  await send(f,c,"control",{token:host,action:"open"});
  assert.equal((await send(f,c,"vote",{token:a.student,answer:"x"})).status,400);
  assert.equal((await send(f,c,"vote",{token:host,answer:"b"})).status,403);
  const votes=await Promise.all([send(f,c,"vote",{token:a.student,answer:"b"}),send(f,c,"vote",{token:b.student,answer:"a"}),send(f,c,"vote",{token:a.student,answer:"b"})]);
  assert.ok(votes.every(r=>r.ok));
  assert.equal((await send(f,c,"vote",{token:a.student,answer:"c"})).status,409);
  const restored=await (await send(f,c,"join",{token:a.student})).json();assert.equal(restored.answer,"b");assert.equal(restored.state.participants,2);assert.equal(restored.state.answers,2);assert.equal(restored.state.counts,null);
  const closed=await (await send(f,c,"control",{token:host,action:"reveal"})).json();assert.deepEqual(closed.state.counts,{a:1,b:1,c:0});
  assert.equal((await send(f,c,"control",{token:host,action:"open"})).status,409);
});
test("encerramento e expiração removem estado e fecham conexões",async()=>{
  const f=fixture(),{state,host}=await make(f),c=state.code,ctx=f.objects.get("room:"+c).ctx;
  let ended=false,closed=false;ctx.sockets.push({send:s=>{ended=JSON.parse(s).ended;},close:()=>{closed=true;}});
  assert.equal((await send(f,c,"control",{token:"bad",action:"close"})).status,403);
  assert.equal((await send(f,c,"control",{token:host,action:"close"})).status,200);assert.ok(ended&&closed);assert.equal(ctx.storage.data.size,0);assert.equal((await send(f,c,"state")).status,404);
  const other=await make(f),ctx2=f.objects.get("room:"+other.state.code).ctx,r=await ctx2.storage.get("room");r.expiresAt=Date.now()-1;await ctx2.storage.put("room",r);await f.objects.get("room:"+r.code).room.alarm();assert.equal(ctx2.storage.data.size,0);
});
test("valida origem, formato, método, capacidade e limite global de criação",async()=>{
  const f=fixture(),{state}=await make(f),c=state.code;
  assert.equal((await f.api("/"+c+"/join",{},{"Origin":"https://other.invalid"})).status,403);
  assert.equal((await f.api("/"+c+"/join")).status,405);
  assert.equal((await f.api("/"+c+"/join",{padding:"x".repeat(3000)})).status,400);
  assert.equal((await f.api("/"+c+"/events")).status,426);
  for(let i=0;i<MAX_STUDENTS;i++)assert.equal((await send(f,c,"join",{})).status,201);
  assert.equal((await send(f,c,"join",{})).status,409);
  for(let i=1;i<40;i++)assert.equal((await f.api("",{})).status,201);
  assert.equal((await f.api("",{})).status,429);
});

