import {buildReport} from "./reports.mjs";
import {attendanceAlarm,attendanceCommand,confirmAttendance,expireAttendance,ownAttendance,publicAttendance,teacherAttendance} from "./attendance.mjs";
import {activityCommand,active,publicActivity,privateResponse,recordAnswer,teacherActivities} from "./activities.mjs";
import {libraryAction,purgeLibrary,MAX_DECK_BYTES} from "./library.mjs";
import {directoryAction} from "./teacher.mjs";
import {slides} from "../public/model.mjs";

export const ROOM_TTL=3*60*60*1000;
export const MAX_STUDENTS=80,MAX_CONNECTIONS=100,MAX_OBSERVERS=10,MAX_PER_SESSION=2;
const alphabet="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>alphabet[n%32]).join("");
}
export function token(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
}
const validToken=v=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
export async function digest(value){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,"0")).join("");
}
export function json(data,status=200,extra={}){
  return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin","Referrer-Policy":"no-referrer",...extra}});
}
export const error=(message,status=400)=>json({error:message},status);
export function publicState(room,connected=0){
  const counts={a:0,b:0,c:0};
  for(const p of Object.values(room.students))if(p.answer in counts)counts[p.answer]++;
  return {code:room.code,slide:room.slide,revision:room.revision,quiz:room.quiz,
    title:room.title||"Fundamentos da pesquisa",description:room.description||"",joinLocked:!!room.joinLocked,connected,participants:Object.keys(room.students).length,
    answers:Object.values(counts).reduce((a,b)=>a+b,0),
    counts:room.quiz==="closed"?counts:null,activity:publicActivity(room),activityCount:room.activities?.length||0,attendance:publicAttendance(room),deck:room.deck||null,expiresAt:room.expiresAt};
}
export async function readBody(request,maxBytes=2048){
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")throw Error("Formato inválido.");
  if(Number(request.headers.get("content-length"))>maxBytes)throw Error("Mensagem muito grande.");
  const reader=request.body?.getReader(); if(!reader)throw Error("Mensagem ausente.");
  const chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw Error("Mensagem muito grande.");}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const body=JSON.parse(new TextDecoder().decode(bytes));
  if(!body||typeof body!=="object"||Array.isArray(body))throw Error("Mensagem inválida.");
  return body;
}
const codePattern=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
export class Room {
  constructor(ctx){this.ctx=ctx;this.storage=ctx.storage;
    if(typeof WebSocketRequestResponsePair!=="undefined"&&ctx.setWebSocketAutoResponse)ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping","pong"));
  }
  connected(exclude=null){
    const identities=new Set();
    for(const ws of this.ctx.getWebSockets()){
      if(ws===exclude||ws.readyState!==1)continue;
      const hash=ws.deserializeAttachment?.()?.studentHash;
      if(hash)identities.add(hash);
    }
    return identities.size;
  }
  snapshot(room,exclude=null){return publicState(room,this.connected(exclude));}
  async connectionChanged(exclude=null){
    await this.ctx.blockConcurrencyWhile(async()=>{
      const room=await this.storage.get("room");if(!room||room.expiresAt<=Date.now())return;
      room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room,exclude));
    });
  }
  broadcast(state){
    const message=JSON.stringify(state);
    for(const ws of this.ctx.getWebSockets()){
      try{ws.send(message);}catch{try{ws.close(1011,"Erro de conexão");}catch{}}
    }
  }
  async end(){
    await this.storage.deleteAll();
    await this.storage.deleteAlarm();
    this.broadcast({ended:true});
    for(const ws of this.ctx.getWebSockets())try{ws.close(1000,"Sala encerrada");}catch{}
  }
  async alarm(){await this.ctx.blockConcurrencyWhile(async()=>{const room=await this.storage.get("room");if(room){if(room.expiresAt<=Date.now())await this.end();else{await this.expireCheckpoints(room);await this.storage.setAlarm(attendanceAlarm(room));}}else if(await this.storage.get("library"))await purgeLibrary(this.storage,Date.now(),true);});}
  async expireCheckpoints(room){if(expireAttendance(room,Date.now())){room.revision++;await this.storage.put("room",room);await this.storage.setAlarm(attendanceAlarm(room));this.broadcast(this.snapshot(room));}}
  async webSocketMessage(ws,message){if(message==="ping"){try{ws.send("pong");}catch{}return;}try{ws.close(1008,"Apenas recepção de eventos");}catch{}}
  async webSocketClose(ws,code,reason){try{ws.close(code,reason);}catch{}await this.connectionChanged(ws);}
  async webSocketError(ws){try{ws.close(1011,"Erro de conexão");}catch{}await this.connectionChanged(ws);}
  async fetch(request){
    const path=new URL(request.url).pathname;
    const method=request.method;
    if(path.startsWith("/internal/library/")){
      let parsed;
      if(path==="/internal/library/import"&&method==="POST"){try{parsed=await readBody(request,Math.ceil(MAX_DECK_BYTES/3)*4+8192);}catch{return error("Importação inválida ou muito grande.");}}
      return this.ctx.blockConcurrencyWhile(()=>libraryAction(this.storage,request,path.slice("/internal/library/".length),parsed));
    }
    let body={};
    if(method==="POST"){try{body=await readBody(request,path==="/internal/control"||path==="/control"?8192:2048);}catch{return error("Mensagem JSON inválida ou muito grande.");}}
    // Admission commands are short, serialized, and never wait on external services.
    return this.ctx.blockConcurrencyWhile(async()=>{
      if(path.startsWith("/internal/teacher/")&&method==="POST")return directoryAction(this.storage,path.slice("/internal/teacher/".length),body);
      if(path==="/internal/rate"&&method==="POST"){
        const now=Date.now(),window=await this.storage.get("window");
        const slot=window&&now-window.start<3600000?window:{start:now,count:0};
        if(slot.count>=40)return error("Limite de criação atingido. Tente mais tarde.",429);
        slot.count++;await this.storage.put("window",slot);return json({ok:true});
      }
      let room=await this.storage.get("room");
      if(room&&room.expiresAt<=Date.now()){await this.end();room=null;}
      if(path==="/internal/create"&&method==="POST"){
        if(room)return error("Código ocupado.",409);
        if(!codePattern.test(body.code??""))return error("Código inválido.");
        const host=body.managed?null:token();
        room={code:body.code,managed:!!body.managed,hostHash:host?await digest(host):null,title:body.title||"Fundamentos da pesquisa",description:body.description||"",deck:body.deck||null,slide:0,revision:0,quiz:"idle",students:{},expiresAt:Date.now()+ROOM_TTL};
        await this.storage.put("room",room);await this.storage.setAlarm(room.expiresAt);
        return json({state:this.snapshot(room),...(host?{host}:{})},201);
      }
      if(!room)return error("Sala não encontrada ou encerrada.",404);
      await this.expireCheckpoints(room);
      if(path==="/state"&&method==="GET")return json({state:this.snapshot(room)});
      if(path==="/internal/report"&&method==="GET"&&room.managed)return json({report:buildReport(room)});
      if(path==="/internal/attendance"&&method==="GET"&&room.managed)return json({attendance:teacherAttendance(room)});
      if(path==="/internal/activities"&&method==="GET"&&room.managed)return json({activities:teacherActivities(room)});
      if(path==="/events"&&method==="GET"){
        if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return error("WebSocket necessário.",426);
        const sockets=this.ctx.getWebSockets().filter(ws=>ws.readyState===1);
        if(sockets.length>=MAX_CONNECTIONS)return error("Limite de conexões atingido.",429);
        const offered=(request.headers.get("Sec-WebSocket-Protocol")||"").split(",").map(x=>x.trim());
        const credential=offered.find(x=>x.startsWith("student."))?.slice(8);
        let studentHash=null;
        if(credential){
          if(!validToken(credential))return error("Sessão de estudante inválida.",403);
          studentHash=await digest(credential);
          if(!Object.hasOwn(room.students,studentHash))return error("Sessão de estudante inválida.",403);
        }
        const same=sockets.filter(ws=>(ws.deserializeAttachment?.()?.studentHash||null)===studentHash).length;
        if(same>=(studentHash?MAX_PER_SESSION:MAX_OBSERVERS))return error("Limite de conexões desta sessão ou de observadores atingido.",429);
        const pair=new WebSocketPair(),[client,server]=Object.values(pair);
        this.ctx.acceptWebSocket(server);
        server.serializeAttachment({studentHash});
        if(studentHash){room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));}
        else server.send(JSON.stringify(this.snapshot(room)));
        return new Response(null,{status:101,webSocket:client,headers:offered.includes("unciclass")?{"Sec-WebSocket-Protocol":"unciclass"}:{}});
      }
      if(method!=="POST")return error("Método não permitido.",405);
      const hash=validToken(body.token)?await digest(body.token):null;
      const student=hash&&Object.hasOwn(room.students,hash)?room.students[hash]:null;
      if(path==="/join"||path==="/resume"){
        if(student)return json({state:this.snapshot(room),student:body.token,answer:student.answer,activityResponse:privateResponse(room,student),attendanceConfirmed:ownAttendance(student)});
        if(path==="/resume")return error("Sessão inválida. Entre novamente na sala.",403);
        if(room.joinLocked)return error("Novos ingressos estão pausados pelo professor.",409);
        if(Object.keys(room.students).length>=MAX_STUDENTS)return error("Sala lotada.",409);
        const secret=token();room.students[await digest(secret)]={answer:null};
        room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));
        return json({state:this.snapshot(room),student:secret,answer:null,activityResponse:null,attendanceConfirmed:[]},201);
      }
      if(path==="/attendance-confirm"){
        if(!student)return error("Entre novamente na sala.",403);
        const result=confirmAttendance(room,student,body.checkpointId,Date.now());
        if(result.error)return error(result.error,result.status);
        if(!result.unchanged){room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));}
        return json({state:this.snapshot(room),attendanceConfirmed:ownAttendance(student)});
      }
      if(path==="/activity-vote"){
        if(!student)return error("Entre novamente na sala.",403);
        const result=recordAnswer(room,student,body.activityId,body.answer,token());
        if(result.error)return error(result.error,result.status);
        if(!result.unchanged){room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));}
        return json({state:this.snapshot(room),activityResponse:privateResponse(room,student)});
      }
      if(path==="/vote"){
        if(!student)return error("Entre novamente na sala.",403);
        if(!["a","b","c"].includes(body.answer))return error("Alternativa inválida.");
        if(student.answer!==null && student.answer===body.answer)return json({state:this.snapshot(room),answer:student.answer});
        if(room.deck||active(room)||room.quiz!=="open"||student.answer!==null)return error("Votação encerrada ou resposta já registrada.",409);
        student.answer=body.answer;room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));
        return json({state:this.snapshot(room),answer:student.answer});
      }
      if(path!=="/internal/control"&&path!=="/control")return error("Rota não encontrada.",404);
      if(path==="/internal/control"&&!room.managed)return error("Sala de versão anterior. Aguarde sua expiração.",409);
      if(path!=="/internal/control"&&(room.managed||!hash||hash!==room.hostHash))return error("Somente o professor pode controlar a sala.",403);
      if(typeof body.action==="string"&&body.action.startsWith("attendance-")){
        if(!room.managed)return error("Sala não compatível.",409);
        const result=attendanceCommand(room,body,Date.now(),token());
        if(result.error)return error(result.error,result.status);
        room.revision++;await this.storage.put("room",room);await this.storage.setAlarm(attendanceAlarm(room));this.broadcast(this.snapshot(room));
        return json({state:this.snapshot(room),attendance:teacherAttendance(room)});
      }
      if(typeof body.action==="string"&&body.action.startsWith("activity-")){
        if(room.quiz==="open")return error("Encerre a votação demonstrativa antes de iniciar outra atividade.",409);
        const result=activityCommand(room,body,room.deck?.pages||slides.length,token());
        if(result.error)return error(result.error,result.status);
        room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));
        return json({state:this.snapshot(room),activities:teacherActivities(room)});
      }
      switch(body.action){
        case "join-lock":
          if(typeof body.locked!=="boolean")return error("Estado de ingresso inválido.");
          if(!!room.joinLocked===body.locked)return json({state:this.snapshot(room)});
          room.joinLocked=body.locked;break;
        case "slide":
          if(!Number.isInteger(body.slide)||body.slide<0||body.slide>=(room.deck?.pages||slides.length))return error("Slide inválido.");
          room.slide=body.slide;break;
        case "open":
          if(room.deck||active(room)||room.quiz!=="idle"||room.slide!==1)return error("Abra a atividade no slide 2, uma única vez.",409);
          room.quiz="open";break;
        case "reveal":
          if(room.quiz!=="open")return error("A votação não está aberta.",409);
          room.quiz="closed";break;
        case "close": await this.end();return json({ended:true});
        default:return error("Comando inválido.");
      }
      room.revision++;await this.storage.put("room",room);this.broadcast(this.snapshot(room));
      return json({state:this.snapshot(room)});
    });
  }
}
