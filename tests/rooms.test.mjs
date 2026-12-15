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

async function custom(f,code,activity){
  const r=await send(f,code,"control",{action:"activity-create",activity:{page:0,prompt:"Pergunta fictícia",...activity}},true);
  assert.equal(r.status,200);return (await r.json()).activities.at(-1);
}
const command=(f,code,action,activityId,extra={})=>send(f,code,"control",{action,activityId,...extra},true);
test("atividade de múltipla escolha: correção privada, contagem pública após fechamento e recuperação",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  const a=await custom(f,code,{kind:"multiple",options:["A","B"],correct:1,feedback:"immediate",explanation:"Explicação fictícia",page:1});
  const student=await (await send(f,code,"join",{})).json();
  assert.equal((await send(f,code,"activities")).status,401);
  assert.equal((await send(f,code,"control",{action:"activity-open",activityId:a.id})).status,401);
  const opened=await (await command(f,code,"activity-open",a.id)).json();
  assert.equal(opened.state.slide,1);assert.equal(opened.state.activity.status,"open");assert.ok(!("correct" in opened.state.activity));
  assert.equal((await send(f,code,"activity-vote",{activityId:a.id,answer:1})).status,403);
  const vote=answer=>send(f,code,"activity-vote",{token:student.student,activityId:a.id,answer});
  const data=await (await vote(1)).json();assert.equal(data.activityResponse.correct,true);assert.equal(data.state.activity.total,1);assert.ok(!("counts" in data.state.activity));
  assert.equal((await vote(1)).status,200);assert.equal((await vote(0)).status,409);
  const resumed=await (await send(f,code,"resume",{token:student.student})).json();assert.equal(resumed.activityResponse.answer,1);
  const closed=await (await command(f,code,"activity-close",a.id)).json();assert.deepEqual(closed.state.activity.counts,[0,1]);assert.equal(closed.state.activity.correct,1);
  assert.equal((await command(f,code,"activity-hide",a.id)).status,200);
  assert.equal((await command(f,code,"activity-show",a.id)).status,200);
});
test("verdadeiro ou falso com feedback posterior e enquete sem resposta correta",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  const a=await custom(f,code,{kind:"boolean",correct:0}),b=await custom(f,code,{kind:"poll",options:["X","Y"]});
  const {student}=await (await send(f,code,"join",{})).json();
  await command(f,code,"activity-open",a.id);
  assert.equal((await command(f,code,"activity-open",b.id)).status,409);
  const vote=(activityId,answer)=>send(f,code,"activity-vote",{token:student,activityId,answer});
  const first=await (await vote(a.id,1)).json();assert.ok(!("correct" in first.activityResponse));assert.deepEqual(first.state.activity.options,["Verdadeiro","Falso"]);
  await command(f,code,"activity-close",a.id);
  assert.equal((await (await send(f,code,"resume",{token:student})).json()).activityResponse.correct,false);
  await command(f,code,"activity-open",b.id);
  assert.equal((await vote(a.id,1)).status,409);
  await vote(b.id,0);
  const result=await (await command(f,code,"activity-close",b.id)).json();assert.deepEqual(result.state.activity.counts,[1,0]);assert.ok(!("correct" in result.state.activity));
});
test("nuvem e pergunta aberta: respostas privadas até seleção docente explícita",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  const students=await Promise.all([1,2].map(async()=> (await (await send(f,code,"join",{})).json()).student));
  for(const kind of ["cloud","open"]){
    const a=await custom(f,code,{kind});await command(f,code,"activity-open",a.id);
    const values=kind==="cloud"?["Pesquisa","Outro"]:["Resposta fictícia selecionada","Texto fictício não publicado"];
    for(let i=0;i<2;i++)assert.equal((await send(f,code,"activity-vote",{token:students[i],activityId:a.id,answer:values[i]})).status,200);
    const closed=await (await command(f,code,"activity-close",a.id)).json();
    assert.equal(closed.state.activity.published,false);assert.equal(closed.state.activity.total,2);
    assert.ok(!JSON.stringify(closed.state).includes(values[1]));assert.ok(!JSON.stringify(closed.state).includes(values[1].toLowerCase()));
    const teacher=await (await send(f,code,"activities",undefined,true)).json();const candidates=teacher.activities.find(x=>x.id===a.id).candidates;
    assert.equal(candidates.length,2);assert.ok(!students.some(token=>JSON.stringify(teacher).includes(token)));
    assert.equal((await command(f,code,"activity-publish",a.id,{approved:["invalid"]})).status,400);
    const selected=candidates.find(x=>x.value===values[0]||x.value===values[0].toLowerCase()).id;
    const published=await (await command(f,code,"activity-publish",a.id,{approved:[selected]})).json();
    assert.ok(!JSON.stringify(published.state).includes(values[1].toLowerCase()));assert.ok(!JSON.stringify(published.state).includes(values[1]));
    if(kind==="cloud")assert.deepEqual(published.state.activity.words,[{word:"pesquisa",count:1}]);else assert.deepEqual(published.state.activity.texts,[values[0]]);
  }
});
test("atividades: limites, alternativas inválidas e isolamento entre salas",async()=>{
  const f=await fixture(),{state:{code}}=await make(f),other=await make(f);
  assert.equal((await command(f,code,"activity-create",null,{activity:{page:999,kind:"poll",prompt:"Inválida",options:["a","b"]}})).status,400);
  assert.equal((await command(f,code,"activity-create",null,{activity:{page:0,kind:"poll",prompt:"Inválida",options:["a","A"]}})).status,400);
  const a=await custom(f,code,{kind:"cloud"});assert.equal((await command(f,other.state.code,"activity-open",a.id)).status,409);
  await command(f,code,"activity-open",a.id);
  const {student}=await (await send(f,code,"join",{})).json();
  assert.equal((await send(f,code,"activity-vote",{token:student,activityId:a.id,answer:"12345"})).status,400);
  for(let i=0;i<9;i++)await custom(f,code,{kind:"open",prompt:"Questão fictícia "+i});
  assert.equal((await command(f,code,"activity-create",null,{activity:{page:0,kind:"open",prompt:"Excesso"}})).status,409);
});

test("frequência: abertura docente, confirmação única, privacidade e retomada",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  const first=await (await send(f,code,"join",{})).json(),second=await (await send(f,code,"join",{})).json();
  assert.equal((await send(f,code,"attendance",undefined)).status,401);
  assert.equal((await send(f,code,"control",{action:"attendance-open",minutes:2})).status,401);
  assert.equal((await send(f,code,"control",{action:"attendance-open",minutes:0},true)).status,400);
  const opened=await (await send(f,code,"control",{action:"attendance-open",minutes:2},true)).json();
  const c=opened.state.attendance.checkpoints[0],id=c.id;assert.equal(c.deadline-c.openedAt,120000);
  assert.equal(c.closedAt,null);assert.equal(f.objects.get("room:"+code).ctx.storage.alarm,c.deadline);
  assert.equal((await send(f,code,"control",{action:"attendance-open",minutes:2},true)).status,409);
  assert.equal((await send(f,code,"attendance-confirm",{checkpointId:id})).status,403);
  const confirm=token=>send(f,code,"attendance-confirm",{checkpointId:id,token});
  const firstConfirmation=await (await confirm(first.student)).json();
  assert.deepEqual(firstConfirmation.attendanceConfirmed,[id]);assert.ok(!("confirmed" in firstConfirmation.state.attendance.checkpoints[0]));
  const repeat=await (await confirm(first.student)).json();assert.equal(repeat.state.revision,firstConfirmation.state.revision);
  const own=await (await send(f,code,"resume",{token:first.student})).json(),other=await (await send(f,code,"resume",{token:second.student})).json();
  assert.deepEqual(own.attendanceConfirmed,[id]);assert.deepEqual(other.attendanceConfirmed,[]);
  const summary=(await (await send(f,code,"attendance",undefined,true)).json()).attendance;
  assert.equal(summary.checkpoints[0].confirmed,1);assert.ok(!JSON.stringify(summary).includes(first.student));assert.ok(!JSON.stringify(summary).includes(await digest(first.student)));
  const ended=await (await send(f,code,"control",{action:"attendance-close",checkpointId:id},true)).json();
  assert.equal(ended.attendance.closed,1);assert.deepEqual(ended.attendance.distribution,[1,1]);
  assert.equal((await confirm(second.student)).status,409);
  assert.equal((await confirm(first.student)).status,200);
  assert.equal(f.objects.get("room:"+code).ctx.storage.alarm,ended.state.expiresAt);
});
test("frequência: expiração por alarme e por acesso, separação de salas e limite de chamadas",async()=>{
  const f=await fixture(),{state:{code}}=await make(f),other=await make(f);
  const {student}=await (await send(f,code,"join",{})).json();const object=f.objects.get("room:"+code);
  for(let i=0;i<5;i++){
    const opened=await (await send(f,code,"control",{action:"attendance-open",minutes:1},true)).json(),check=opened.state.attendance.checkpoints.at(-1);
    assert.equal((await send(f,other.state.code,"attendance-confirm",{token:student,checkpointId:check.id})).status,403);
    const room=await object.ctx.storage.get("room");room.checkpoints.at(-1).deadline=Date.now()-1;await object.ctx.storage.put("room",room);
    if(i%2===0)await object.room.alarm();
    assert.equal((await send(f,code,"attendance-confirm",{token:student,checkpointId:check.id})).status,409);
    const {state}=await (await send(f,code,"state")).json();assert.notEqual(state.attendance.checkpoints.at(-1).closedAt,null);assert.equal(object.ctx.storage.alarm,state.expiresAt);
  }
  assert.equal((await send(f,code,"control",{action:"attendance-open",minutes:1},true)).status,409);
  await send(f,code,"control",{action:"close"},true);
  assert.equal((await send(f,code,"attendance",undefined,true)).status,404);
});
test("frequência: chamadas coexistem com atividades e sessões tardias não são rotuladas ausentes",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  const a=await custom(f,code,{kind:"poll",options:["A","B"]});await command(f,code,"activity-open",a.id);
  const {student}=await (await send(f,code,"join",{})).json();
  const opened=await (await send(f,code,"control",{action:"attendance-open",minutes:5},true)).json(),id=opened.state.attendance.checkpoints[0].id;
  assert.equal(opened.state.activity.id,a.id);
  await send(f,code,"attendance-confirm",{token:student,checkpointId:id});
  const vote=await send(f,code,"activity-vote",{token:student,activityId:a.id,answer:0});assert.equal(vote.status,200);
  await command(f,code,"activity-close",a.id);await send(f,code,"control",{action:"attendance-close",checkpointId:id},true);
  await send(f,code,"join",{});
  const {attendance}=await (await send(f,code,"attendance",undefined,true)).json();assert.deepEqual(attendance.distribution,[1,1]);
  assert.equal(attendance.participants,2);assert.equal(attendance.checkpoints[0].confirmed,1);
});

test("relatório: endpoint docente protegido, retrato consistente e exclusão ao encerrar",async()=>{
  const f=await fixture(),{state:{code}}=await make(f,"Relatório fictício");
  const a=await custom(f,code,{kind:"multiple",options:["A","B"],correct:0});
  const {student}=await (await send(f,code,"join",{})).json();
  await command(f,code,"activity-open",a.id);
  await send(f,code,"activity-vote",{token:student,activityId:a.id,answer:0});
  assert.equal((await send(f,code,"report")).status,401);
  assert.equal((await send(f,code,"report",{token:student})).status,405);
  const partial=(await (await send(f,code,"report",undefined,true)).json()).report;
  assert.equal(partial.activities[0].responses,1);assert.equal(partial.activities[0].options,null);
  await command(f,code,"activity-close",a.id);
  const response=await send(f,code,"report",undefined,true);assert.equal(response.status,200);assert.equal(response.headers.get("Cache-Control"),"no-store");
  const {report}=await response.json();assert.equal(report.activities[0].accuracy,100);assert.equal(report.sessions,1);
  for(const secret of [student,await digest(student),a.id,code])assert.ok(!JSON.stringify(report).includes(secret));
  await send(f,code,"control",{action:"close"},true);
  assert.equal((await send(f,code,"report",undefined,true)).status,404);
});

test("segurança: pausa ingresso, permite retomada e exige autenticação para reabrir",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  const {student}=await (await send(f,code,"join",{})).json();
  const action={action:"join-lock",locked:true};
  assert.equal((await send(f,code,"control",action)).status,401);
  assert.equal((await send(f,code,"control",{action:"join-lock",locked:"true"},true)).status,400);
  const {state}=await (await send(f,code,"control",action,true)).json();assert.equal(state.joinLocked,true);
  assert.equal((await send(f,code,"join",{})).status,409);
  assert.equal((await send(f,code,"resume",{token:student})).status,200);
  assert.equal((await send(f,code,"join",{token:student})).status,200);
  const repeat=(await (await send(f,code,"control",action,true)).json()).state;assert.equal(repeat.revision,state.revision);
  await send(f,code,"control",{action:"join-lock",locked:false},true);
  assert.equal((await send(f,code,"join",{})).status,201);
});
test("segurança: origem cruzada, MIME inválido e limites de conexões",async()=>{
  const f=await fixture(),{state:{code}}=await make(f);
  assert.equal((await send(f,code,"state",undefined,false)).status,200);
  assert.equal((await f.api("/"+code+"/state",undefined,false,{"Sec-Fetch-Site":"cross-site"})).status,403);
  assert.equal((await f.api("/"+code+"/join",{},false,{"Content-Type":"application/jsonx"})).status,400);
  const {student}=await (await send(f,code,"join",{})).json();
  const ctx=f.objects.get("room:"+code).ctx,hash=await digest(student);
  const socket=(studentHash)=>({readyState:1,deserializeAttachment:()=>({studentHash})});
  // Rejection happens before creating the runtime-specific WebSocketPair.
  ctx.sockets=Array.from({length:10},()=>socket(null));
  const headers={Upgrade:"websocket","Sec-WebSocket-Protocol":"unciclass"};
  assert.equal((await f.api("/"+code+"/events",undefined,false,headers)).status,429);
  ctx.sockets=[socket(hash),socket(hash)];
  assert.equal((await f.api("/"+code+"/events",undefined,false,{...headers,"Sec-WebSocket-Protocol":"unciclass, student."+student})).status,429);
  ctx.sockets=Array.from({length:100},()=>socket(null));
  assert.equal((await f.api("/"+code+"/events",undefined,false,headers)).status,429);
  const res=await send(f,code,"state");assert.equal(res.headers.get("Cross-Origin-Resource-Policy"),"same-origin");assert.equal(res.headers.get("Referrer-Policy"),"no-referrer");
});
