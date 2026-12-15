import {slides} from "../public/model.mjs";

export const ROOM_TTL=3*60*60*1000;
export const MAX_STUDENTS=80;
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
  return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...extra}});
}
export const error=(message,status=400)=>json({error:message},status);
export function publicState(room){
  const counts={a:0,b:0,c:0};
  for(const p of Object.values(room.students))if(p.answer in counts)counts[p.answer]++;
  return {code:room.code,slide:room.slide,revision:room.revision,quiz:room.quiz,
    participants:Object.keys(room.students).length,
    answers:Object.values(counts).reduce((a,b)=>a+b,0),
    counts:room.quiz==="closed"?counts:null,expiresAt:room.expiresAt};
}
export async function readBody(request){
  if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))throw Error("Formato inválido.");
  if(Number(request.headers.get("content-length"))>2048)throw Error("Mensagem muito grande.");
  const reader=request.body?.getReader(); if(!reader)throw Error("Mensagem ausente.");
  const chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();throw Error("Mensagem muito grande.");}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const body=JSON.parse(new TextDecoder().decode(bytes));
  if(!body||typeof body!=="object"||Array.isArray(body))throw Error("Mensagem inválida.");
  return body;
}
const codePattern=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
export class Room {
  constructor(ctx){this.ctx=ctx;this.storage=ctx.storage;}
  broadcast(state){
    for(const ws of this.ctx.getWebSockets()){
      try{ws.send(JSON.stringify(state));}catch{try{ws.close(1011,"Erro de conexão");}catch{}}
    }
  }
  async end(){
    await this.storage.deleteAll();
    await this.storage.deleteAlarm();
    this.broadcast({ended:true});
    for(const ws of this.ctx.getWebSockets())try{ws.close(1000,"Sala encerrada");}catch{}
  }
  async alarm(){await this.ctx.blockConcurrencyWhile(async()=>{const room=await this.storage.get("room");if(room&&room.expiresAt<=Date.now())await this.end();});}
  async webSocketMessage(ws){try{ws.close(1008,"Apenas recepção de eventos");}catch{}}
  async webSocketClose(ws,code,reason){try{ws.close(code,reason);}catch{}}
  async webSocketError(ws){try{ws.close(1011,"Erro de conexão");}catch{}}
  async fetch(request){
    const path=new URL(request.url).pathname;
    const method=request.method;
    let body={};
    if(method==="POST"){try{body=await readBody(request);}catch{return error("Mensagem JSON inválida ou muito grande.");}}
    // Admission commands are short, serialized, and never wait on external services.
    return this.ctx.blockConcurrencyWhile(async()=>{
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
        const host=token();
        room={code:body.code,hostHash:await digest(host),slide:0,revision:0,quiz:"idle",students:{},expiresAt:Date.now()+ROOM_TTL};
        await this.storage.put("room",room);await this.storage.setAlarm(room.expiresAt);
        return json({state:publicState(room),host},201);
      }
      if(!room)return error("Sala não encontrada ou encerrada.",404);
      if(path==="/state"&&method==="GET")return json({state:publicState(room)});
      if(path==="/events"&&method==="GET"){
        if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return error("WebSocket necessário.",426);
        if(this.ctx.getWebSockets().length>=100)return error("Limite de conexões atingido.",429);
        const pair=new WebSocketPair(),[client,server]=Object.values(pair);
        this.ctx.acceptWebSocket(server);server.send(JSON.stringify(publicState(room)));
        return new Response(null,{status:101,webSocket:client});
      }
      if(method!=="POST")return error("Método não permitido.",405);
      const hash=validToken(body.token)?await digest(body.token):null;
      const student=hash&&Object.hasOwn(room.students,hash)?room.students[hash]:null;
      if(path==="/join"){
        if(student)return json({state:publicState(room),student:body.token,answer:student.answer});
        if(Object.keys(room.students).length>=MAX_STUDENTS)return error("Sala lotada.",409);
        const secret=token();room.students[await digest(secret)]={answer:null};
        room.revision++;await this.storage.put("room",room);this.broadcast(publicState(room));
        return json({state:publicState(room),student:secret,answer:null},201);
      }
      if(path==="/vote"){
        if(!student)return error("Entre novamente na sala.",403);
        if(!["a","b","c"].includes(body.answer))return error("Alternativa inválida.");
        if(student.answer!==null && student.answer===body.answer)return json({state:publicState(room),answer:student.answer});
        if(room.quiz!=="open"||student.answer!==null)return error("Votação encerrada ou resposta já registrada.",409);
        student.answer=body.answer;room.revision++;await this.storage.put("room",room);this.broadcast(publicState(room));
        return json({state:publicState(room),answer:student.answer});
      }
      if(path!=="/control")return error("Rota não encontrada.",404);
      if(!hash||hash!==room.hostHash)return error("Somente o professor que criou a sala pode controlá-la.",403);
      switch(body.action){
        case "slide":
          if(!Number.isInteger(body.slide)||body.slide<0||body.slide>=slides.length)return error("Slide inválido.");
          room.slide=body.slide;break;
        case "open":
          if(room.quiz!=="idle"||room.slide!==1)return error("Abra a atividade no slide 2, uma única vez.",409);
          room.quiz="open";break;
        case "reveal":
          if(room.quiz!=="open")return error("A votação não está aberta.",409);
          room.quiz="closed";break;
        case "close": await this.end();return json({ended:true});
        default:return error("Comando inválido.");
      }
      room.revision++;await this.storage.put("room",room);this.broadcast(publicState(room));
      return json({state:publicState(room)});
    });
  }
}
