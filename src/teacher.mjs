import {digest,token,json,error,readBody} from "./rooms.mjs";
const COOKIE="__Host-unciclass_teacher";
const TTL=8*60*60*1000;
const valid=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
export const configured=env=>typeof env.TEACHER_ACCESS_KEY==="string"&&env.TEACHER_ACCESS_KEY.length>=32&&env.TEACHER_ACCESS_KEY.length<=256;
const cookieValue=request=>request.headers.get("Cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
const cookie=(value,seconds)=>COOKIE+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+seconds;
const dir=env=>env.ROOMS.get(env.ROOMS.idFromName("teacher-dashboard-v1"));
export const internal=(path,body)=>new Request("https://internal.invalid"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
export const directory=(env,path,body={})=>dir(env).fetch(internal("/internal/teacher/"+path,body));
function equal(a,b){let result=a.length^b.length;for(let i=0;i<a.length;i++)result|=a.charCodeAt(i)^b.charCodeAt(i);return result===0;}
export async function authenticated(request,env){
  if(!configured(env)||!env.ROOMS)return false;
  const value=cookieValue(request);
  if(!valid(value))return false;
  return (await directory(env,"verify",{hash:await digest(value),key:await digest(env.TEACHER_ACCESS_KEY)})).ok;
}
export async function authRoute(request,env,action){
  const method=action==="session"?"GET":"POST";
  if(request.method!==method)return error("Método não permitido.",405);
  const ready=configured(env)&&!!env.ROOMS;
  if(action==="session")return json({configured:ready,authenticated:ready&&await authenticated(request,env)});
  if(!ready)return error("Acesso docente ainda não configurado.",503);
  if(action==="logout"){
    const value=cookieValue(request);
    if(valid(value))await directory(env,"logout",{hash:await digest(value)});
    return json({authenticated:false},200,{"Set-Cookie":cookie("",0)});
  }
  const limit=await directory(env,"login-limit");
  if(!limit.ok)return limit;
  let body;try{body=await readBody(request);}catch{return error("Mensagem inválida.");}
  if(typeof body.key!=="string"||body.key.length>256||!equal(await digest(body.key),await digest(env.TEACHER_ACCESS_KEY)))return error("Chave de acesso inválida.",401);
  const value=token();
  const result=await directory(env,"login",{hash:await digest(value),key:await digest(env.TEACHER_ACCESS_KEY)});
  if(!result.ok)return result;
  return json({authenticated:true},200,{"Set-Cookie":cookie(value,TTL/1000)});
}
// Only Worker-internal requests can reach these branches. Session keys are stored as hashes.
export async function directoryAction(storage,action,body){
  const now=Date.now();
  if(action==="login-limit"){
    const old=await storage.get("loginWindow"),window=old&&now-old.start<300000?old:{start:now,count:0};
    if(window.count>=30)return error("Muitas tentativas. Aguarde alguns minutos.",429);
    window.count++;await storage.put("loginWindow",window);return json({ok:true});
  }
  if(["login","verify","logout"].includes(action)){
    if(!valid(body.hash))return error("Sessão inválida.",401);
    const sessions=await storage.get("sessions")||{};
    let changed=false;
    for(const [hash,s] of Object.entries(sessions))if(s.expiresAt<=now){delete sessions[hash];changed=true;}
    if(action==="login"){
      if(!valid(body.key))return error("Sessão inválida.",401);
      if(Object.keys(sessions).length>=20)return error("Limite de sessões docentes. Encerre uma sessão ou aguarde sua expiração.",429);
      sessions[body.hash]={key:body.key,expiresAt:now+TTL};changed=true;
    }
    if(action==="logout"){delete sessions[body.hash];changed=true;}
    if(changed)await storage.put("sessions",sessions);
    if(action==="verify"&&sessions[body.hash]?.key!==body.key)return error("Sessão inválida.",401);
    return json({ok:true});
  }
  const rooms=await storage.get("rooms")||{};
  let changed=false;
  for(const [code,expiry] of Object.entries(rooms))if(expiry<=now){delete rooms[code];changed=true;}
  if(action==="register"){
    if(!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(body.code)||!Number.isFinite(body.expiresAt)||body.expiresAt<=now)return error("Sala inválida.");
    if(Object.keys(rooms).length>=5)return error("Limite de cinco salas ativas.",409);
    rooms[body.code]=body.expiresAt;changed=true;
  }
  if(action==="remove"){delete rooms[body.code];changed=true;}
  if(changed)await storage.put("rooms",rooms);
  return json({codes:Object.keys(rooms)});
}
