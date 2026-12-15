import {test} from "node:test";
import assert from "node:assert/strict";
import {RoomClient,SYNC,retryDelay} from "../public/room-client.mjs";
const code="ABCDEFGH",teacher={code,role:"teacher"},student={code,role:"student",student:"a".repeat(64)};
const state=(revision=0,slide=0,extra={})=>({code,revision,slide,connected:1,quiz:"open",...extra});
class Clock{
  now=0;id=0;timers=new Map();
  set=(fn,ms)=>{const id=++this.id;this.timers.set(id,{at:this.now+ms,fn});return id;};
  clear=(id)=>this.timers.delete(id);
  async tick(ms){const until=this.now+ms;while(true){const next=[...this.timers].filter(([,v])=>v.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;this.now=next[1].at;this.timers.delete(next[0]);next[1].fn();await new Promise(resolve=>setImmediate(resolve));}this.now=until;await new Promise(resolve=>setImmediate(resolve));}
}
class Socket{
  readyState=0;sent=[];
  open(){this.readyState=1;this.onopen?.();}
  send(message){this.sent.push(message);}
  message(data){this.onmessage?.({data:typeof data==="string"?data:JSON.stringify(data)});}
  close(){this.readyState=3;this.onclose?.();}
}
function fixture(){
  const clock=new Clock(),sockets=[],requests=[],statuses=[],states=[];let saved=null,online=true,visible=true,handler=async()=>Response.json({state:state(5,2),answer:"b",student:student.student});
  const io={now:()=>clock.now,random:()=>0.5,online:()=>online,visible:()=>visible,origin:()=>"https://test.invalid",set:clock.set,clear:clock.clear,store:{get:()=>saved,set:v=>saved=v},socket:()=>{const s=new Socket();sockets.push(s);return s;},fetch:async(path,options)=>{requests.push({path,body:options.body?JSON.parse(options.body):undefined,signal:options.signal});return handler(path,options);}};
  const client=new RoomClient(()=>states.push(client.state),(message,info)=>statuses.push({message,...info}),io);
  return {clock,client,sockets,requests,statuses,states,get saved(){return saved;},setOnline:v=>{online=v;client.networkChanged();},setVisible:v=>{visible=v;},respond:fn=>{handler=fn;}};
}
test("conexão exige snapshot válido, ignora outras salas e revisões antigas",()=>{
  const f=fixture(),c=f.client;c.attach(teacher,state());const ws=f.sockets[0];ws.open();
  assert.equal(c.mode,"connecting");assert.equal(c.canAct(),false);
  ws.message(state(9,2,{code:"BCDEFGHJ"}));assert.equal(c.mode,"connecting");
  ws.message(state(1,1));assert.equal(c.mode,"live");assert.equal(c.canAct(),true);assert.equal(c.state.slide,1);
  const n=f.states.length;ws.message(state(1,1));assert.equal(f.states.length,n);
  ws.message(state(0,0));assert.equal(c.state.slide,1);c.leave();ws.message(state(9,2));assert.equal(c.session,null);
});
test("heartbeat mede RTT, não consulta HTTP em conexão estável e detecta ausência de pong",async()=>{
  const f=fixture(),c=f.client;c.attach(teacher,state());const ws=f.sockets[0];ws.open();ws.message(state(1,1));
  await f.clock.tick(SYNC.heartbeat);assert.deepEqual(ws.sent,["ping"]);await f.clock.tick(42);ws.message("pong");
  assert.equal(f.statuses.at(-1).rtt,42);assert.equal(f.requests.length,0);
  await f.clock.tick(SYNC.heartbeat+SYNC.pongTimeout);assert.equal(c.mode,"reconnecting");assert.equal(ws.readyState,3);
  await f.clock.tick(1000);assert.equal(c.mode,"polling");assert.equal(c.state.slide,2);assert.equal(f.sockets.length,2);
  const next=f.sockets[1];next.open();next.message(state(6,0));assert.equal(c.mode,"live");assert.equal(c.state.slide,0);
});
test("perda de internet preserva página, não consulta offline e restaura resposta sem novo ingresso",async()=>{
  const f=fixture(),c=f.client;c.attach(student,state(1,1));f.sockets[0].open();f.sockets[0].message(state(2,1));
  f.setOnline(false);assert.equal(c.mode,"offline");assert.equal(c.state.slide,1);assert.equal(c.canAct(),false);
  await f.clock.tick(120000);assert.equal(f.requests.length,0);
  f.setOnline(true);await f.clock.tick(0);assert.equal(c.mode,"polling");assert.equal(c.state.slide,2);assert.equal(c.answer,"b");assert.equal(f.requests[0].path,"/api/rooms/"+code+"/resume");
  assert.equal(f.requests[0].body.token,student.student);assert.equal(f.saved.student,student.student);
  assert.equal(f.requests.some(x=>x.path.endsWith("/join")),false);
});
test("handshake bloqueado gera consulta com backoff e encerra quando a sala expira",async()=>{
  const f=fixture(),c=f.client;c.attach(teacher,state());await f.clock.tick(SYNC.handshake+1000);assert.equal(c.mode,"polling");assert.equal(f.requests.length,1);
  f.respond(async()=>Response.json({error:"Sala expirada"},{status:404}));await f.clock.tick(SYNC.handshake+2000);assert.equal(c.session,null);assert.match(f.statuses.at(-1).message,/expirada/);
  const n=f.requests.length;await f.clock.tick(60000);assert.equal(f.requests.length,n);
});
test("retorno da aba verifica heartbeat imediatamente e não repete ping pendente",async()=>{
  const f=fixture(),c=f.client;c.attach(teacher,state());const ws=f.sockets[0];ws.open();ws.message(state(1,0));
  f.setVisible(false);f.setVisible(true);c.wake();c.wake();assert.deepEqual(ws.sent,["ping"]);await f.clock.tick(20);ws.message("pong");assert.equal(c.mode,"live");
});
test("requisição de comando com resposta atrasada não altera outra sala",async()=>{
  const f=fixture(),c=f.client;c.attach(teacher,state());f.sockets[0].open();f.sockets[0].message(state(1,0));let finish;f.respond(()=>new Promise(resolve=>finish=resolve));
  const operation=c.control("slide",{slide:2});const newRoom={...teacher,code:"BCDEFGHJ"};c.attach(newRoom,state(0,0,{code:newRoom.code}));finish(Response.json({state:state(2,2)}));await operation;assert.equal(c.session.code,newRoom.code);assert.equal(c.state.slide,0);
});
test("perda da confirmação de voto não reenvia voto e recupera resposta no servidor",async()=>{
  const f=fixture(),c=f.client;c.attach(student,state());f.sockets[0].open();f.sockets[0].message(state(1,1));f.respond(async path=>{if(path.endsWith("/vote"))throw Error("rede interrompida");return Response.json({state:state(2,1),answer:"b",student:student.student});});
  await assert.rejects(c.vote("b"));await f.clock.tick(0);assert.equal(c.answer,"b");assert.equal(f.requests.filter(r=>r.path.endsWith("/vote")).length,1);assert.equal(f.requests.filter(r=>r.path.endsWith("/resume")).length,1);
});
test("sessão inválida na recuperação não cria outro participante",async()=>{
  const f=fixture(),c=f.client;c.attach(student,state());f.setOnline(false);f.respond(async()=>Response.json({error:"Sessão inválida"},{status:403}));f.setOnline(true);await f.clock.tick(0);assert.equal(c.session,null);assert.equal(f.saved,null);assert.equal(f.requests.length,1);assert.ok(f.requests[0].path.endsWith("/resume"));
});
test("timeout HTTP libera controle e não reenvia comando",async()=>{
  const f=fixture(),c=f.client;c.attach(teacher,state());f.sockets[0].open();f.sockets[0].message(state(1,1));
  f.respond((path,options)=>path.endsWith("/control")?new Promise((_,reject)=>options.signal.addEventListener("abort",()=>reject(new DOMException("Aborted","AbortError")))):Promise.resolve(Response.json({state:state(2,2)})));
  const op=c.control("slide",{slide:2});const rejected=assert.rejects(op,/Tempo limite/);await f.clock.tick(SYNC.requestTimeout);await rejected;assert.equal(f.requests.filter(x=>x.path.endsWith("/control")).length,1);assert.equal(c.state.slide,2);
});
test("espera progressiva tem aleatoriedade e limite máximo",()=>{assert.equal(retryDelay(1000,0),800);assert.equal(retryDelay(1000,1),1200);assert.equal(retryDelay(30000,1),30000);});
test("atividade personalizada recupera resposta após perda da confirmação e ao mostrar resultado",async()=>{
  const f=fixture(),c=f.client,a={id:"a",status:"open"},b={id:"b",status:"closed"};
  c.attach(student,state(1,1,{activity:a}));f.sockets[0].open();f.sockets[0].message(state(2,1,{activity:a}));
  f.respond(async path=>{if(path.endsWith("/activity-vote"))throw Error("rede interrompida");return Response.json({state:state(3,1,{activity:a}),answer:null,activityResponse:{activityId:"a",answer:0},student:student.student});});
  await assert.rejects(c.activityVote("a",0));await f.clock.tick(0);assert.equal(c.activityResponse.answer,0);
  assert.equal(f.requests.filter(r=>r.path.endsWith("/activity-vote")).length,1);
  const ws=f.sockets.at(-1);ws.open();ws.message(state(4,1,{activity:a}));
  f.respond(async()=>Response.json({state:state(5,1,{activity:b}),activityResponse:{activityId:"b",answer:"Texto fictício"}}));
  ws.message(state(5,1,{activity:b}));await f.clock.tick(0);
  assert.equal(c.activityResponse.answer,"Texto fictício");
});
test("frequência recupera confirmação perdida sem reenviar e limpa ao trocar de sala",async()=>{
  const f=fixture(),c=f.client;c.attach(student,state());f.sockets[0].open();f.sockets[0].message(state(1,1));
  f.respond(async path=>{if(path.endsWith("/attendance-confirm"))throw Error("rede interrompida");return Response.json({state:state(2,1),attendanceConfirmed:["chamada-a"],student:student.student});});
  await assert.rejects(c.confirmAttendance("chamada-a"));await f.clock.tick(0);assert.ok(c.attendanceConfirmed.has("chamada-a"));
  assert.equal(f.requests.filter(r=>r.path.endsWith("/attendance-confirm")).length,1);
  c.leave();assert.equal(c.attendanceConfirmed.size,0);
});
