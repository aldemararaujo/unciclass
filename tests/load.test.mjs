import {test} from "node:test";
import assert from "node:assert/strict";
import worker,{Room} from "../src/worker.mjs";
import {digest,MAX_STUDENTS} from "../src/rooms.mjs";
import {performance} from "node:perf_hooks";
// Real Worker and Room handlers; deterministic in-memory substitutes for
// Durable Object storage, serialized concurrency and connected WebSockets.
// No network and no production credentials. These timings are NOT cloud latency.
class Storage {
  data=new Map();writes=0;reads=0;
  async get(k){this.reads++;return structuredClone(this.data.get(k));}
  async put(k,v){this.writes++;this.data.set(k,structuredClone(v));}
  async setAlarm(v){this.alarm=v;}
  async deleteAlarm(){this.alarm=null;}
  async delete(k){this.data.delete(k);}
  async deleteAll(){this.data.clear();}
}
class Context {
  storage=new Storage();sockets=[];tail=Promise.resolve();messages=0;bytes=0;
  getWebSockets(){return this.sockets;}
  blockConcurrencyWhile(fn){const result=this.tail.then(fn);this.tail=result.catch(()=>{});return result;}
  socket(hash){const ctx=this;return {readyState:1,last:null,deserializeAttachment:()=>({studentHash:hash}),send(message){ctx.messages++;ctx.bytes+=Buffer.byteLength(message);this.last=JSON.parse(message);},close(){this.readyState=3;}};}
}
const localKey="test-only-local-00000000000000000000000000000000";
test("carga local: 80 sessões, 10 atividades, 5 chamadas, reconexões e relatório",async t=>{
  const objects=new Map(),env={TEACHER_ACCESS_KEY:localKey,ROOMS:{idFromName:x=>x,get(name){if(!objects.has(name)){const ctx=new Context();objects.set(name,{ctx,room:new Room(ctx)});}return objects.get(name).room;}}};
  let cookie="",requests=0;const durations=[];
  async function api(path,body,teacher=false,expected=200){
    const start=performance.now();requests++;
    const response=await worker.fetch(new Request("https://local-load.invalid/api"+path,{method:body===undefined?"GET":"POST",headers:{...(body===undefined?{}:{"Content-Type":"application/json"}),...(teacher?{Cookie:cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
    durations.push(performance.now()-start);assert.equal(response.status,expected,path);
    return response;
  }
  const started=performance.now();
  const login=await api("/teacher/login",{key:localKey});cookie=login.headers.get("Set-Cookie").split(";")[0];
  const {state:{code}}=await (await api("/rooms",{title:"Carga fictícia"},true,201)).json(),base="/rooms/"+code+"/";
  const control=async(body)=> (await (await api(base+"control",body,true)).json());
  const students=await Promise.all(Array.from({length:MAX_STUDENTS},async()=> (await (await api(base+"join",{},false,201)).json()).student));
  assert.equal(new Set(students).size,MAX_STUDENTS);await api(base+"join",{},false,409);
  const object=objects.get("room:"+code),ctx=object.ctx;
  for(const token of students)ctx.sockets.push(ctx.socket(await digest(token)));
  ctx.sockets.push(ctx.socket(null),ctx.socket(null));await object.room.connectionChanged();
  assert.equal(object.room.connected(),MAX_STUDENTS);
  await control({action:"join-lock",locked:true});await api(base+"join",{},false,409);
  for(let n=0;n<10;n++){
    const data=await control({action:"activity-create",activity:{kind:"multiple",prompt:"Questão fictícia "+(n+1),page:n%3,options:["A","B"],correct:0}});
    const id=data.activities.at(-1).id;await control({action:"activity-open",activityId:id});
    await Promise.all(students.map((token,i)=>api(base+"activity-vote",{token,activityId:id,answer:i%2})));
    const closed=await control({action:"activity-close",activityId:id});
    assert.deepEqual(closed.state.activity.counts,[40,40]);
    assert.equal(ctx.sockets[0].last.activity.total,MAX_STUDENTS);
    // Resubmission is idempotent, and the selected answer is not broadcast.
    await api(base+"activity-vote",{token:students[0],activityId:id,answer:0});
  }
  for(let n=0;n<5;n++){
    const data=await control({action:"attendance-open",minutes:1}),id=data.state.attendance.checkpoints.at(-1).id;
    await Promise.all(students.map(token=>api(base+"attendance-confirm",{token,checkpointId:id})));
    const closed=await control({action:"attendance-close",checkpointId:id});assert.equal(closed.attendance.checkpoints.at(-1).confirmed,MAX_STUDENTS);
  }
  // A whole class resumes after its network is interrupted, retaining attendance.
  const resumed=await Promise.all(students.map(async token=>(await (await api(base+"resume",{token})).json())));
  assert.ok(resumed.every(x=>x.attendanceConfirmed.length===5&&x.state.participants===MAX_STUDENTS));
  const {report}=await (await api(base+"report",undefined,true)).json();
  assert.equal(report.sessions,MAX_STUDENTS);assert.equal(report.totals.responses,800);assert.equal(report.totals.closed,10);assert.ok(report.activities.every(a=>a.accuracy===50));
  assert.deepEqual(report.attendance.distribution.at(-1),{confirmed:5,sessions:MAX_STUDENTS});
  await control({action:"close"});await api(base+"report",undefined,true,404);assert.ok(ctx.sockets.every(ws=>ws.readyState===3));
  const sorted=durations.sort((a,b)=>a-b),p95=sorted[Math.ceil(sorted.length*.95)-1];
  t.diagnostic(JSON.stringify({sessions:MAX_STUDENTS,simulatedSockets:ctx.sockets.length,responses:800,confirmations:400,requests,broadcastDeliveries:ctx.messages,bytes:ctx.bytes,roomStorageReads:ctx.storage.reads,roomStorageWrites:ctx.storage.writes,elapsedMs:Math.round(performance.now()-started),p95LocalMs:Math.round(p95*10)/10}));
});
