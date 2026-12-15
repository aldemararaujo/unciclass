import {Room,roomCode,json,error} from "./rooms.mjs";
export {Room};
function internal(path,body){
  return new Request("https://internal.invalid"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==="/api/health"){
      if(request.method!=="GET")return new Response(null,{status:405,headers:{Allow:"GET"}});
      const timestamp=env.CF_VERSION_METADATA?.timestamp;
      return json({service:"UnciClass",version:"0.2.3",status:"ok",mode:env.ROOMS?"rooms":"demo",...(typeof timestamp==="string"&&Number.isFinite(Date.parse(timestamp))?{updatedAt:timestamp}:{})});
    }
    if(url.pathname.startsWith("/api/")){
      const origin=request.headers.get("Origin");
      if(origin&&origin!==url.origin)return error("Origem não permitida.",403);
      if(url.pathname==="/api/rooms"&&request.method==="POST"){
        if(!env.ROOMS)return error("Salas indisponíveis na prévia estática. Use npm run dev.",503);
        const limit=await env.ROOMS.get(env.ROOMS.idFromName("creation-limit")).fetch(internal("/internal/rate",{}));
        if(!limit.ok)return limit;
        for(let i=0;i<3;i++){
          const code=roomCode(),result=await env.ROOMS.get(env.ROOMS.idFromName("room:"+code)).fetch(internal("/internal/create",{code}));
          if(result.status!==409)return result;
        }
        return error("Tente criar novamente.",503);
      }
      const match=url.pathname.match(/^\/api\/rooms\/([23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8})\/(state|events|join|vote|control)$/);
      if(!match)return error("Rota não encontrada.",404);
      if(!env.ROOMS)return error("Salas indisponíveis na prévia estática.",503);
      const [,code,action]=match,expected=["state","events"].includes(action)?"GET":"POST";
      if(request.method!==expected)return error("Método não permitido.",405);
      const target=new URL(request.url);target.pathname="/"+action;target.search="";
      return env.ROOMS.get(env.ROOMS.idFromName("room:"+code)).fetch(new Request(target,request));
    }
    return env.ASSETS.fetch(request);
  }
};
