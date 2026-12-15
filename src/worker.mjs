import {LIBRARY_ID} from "./library.mjs";
import {ROOM_TTL} from "./rooms.mjs";
import {Room,roomCode,json,error,readBody} from "./rooms.mjs";
import {authenticated,configured,authRoute,directory,internal} from "./teacher.mjs";
export {Room};
const room=(env,code)=>env.ROOMS.get(env.ROOMS.idFromName("room:"+code));
const library=env=>env.ROOMS.get(env.ROOMS.idFromName(LIBRARY_ID));
const libraryGet=(env,path)=>library(env).fetch(new Request("https://internal.invalid/internal/library/"+path));
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==="/api/health"){
      if(request.method!=="GET")return new Response(null,{status:405,headers:{Allow:"GET"}});
      const timestamp=env.CF_VERSION_METADATA?.timestamp;
      return json({service:"UnciClass",version:"0.9.0",status:"ok",mode:env.ROOMS?"rooms":"demo",...(typeof timestamp==="string"&&Number.isFinite(Date.parse(timestamp))?{updatedAt:timestamp}:{})});
    }
    if(url.pathname.startsWith("/api/")){
      const origin=request.headers.get("Origin");
      if((origin&&origin!==url.origin)||request.headers.get("Sec-Fetch-Site")==="cross-site")return error("Origem não permitida.",403);
      const auth=url.pathname.match(/^\/api\/teacher\/(session|login|logout)$/);
      if(auth)return authRoute(request,env,auth[1]);
      if(url.pathname==="/api/library"){
        if(!env.ROOMS||!configured(env))return error("Biblioteca indisponível.",503);
        if(!await authenticated(request,env))return error("Entre como professor.",401);
        if(request.method==="GET")return libraryGet(env,"list");
        if(request.method!=="POST")return error("Método não permitido.",405);
        const headers=new Headers(request.headers);headers.delete("Cookie");
        return library(env).fetch(new Request("https://internal.invalid/internal/library/import",new Request(request,{headers})));
      }
      const page=url.pathname.match(/^\/api\/rooms\/([23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8})\/page\/(\d{1,2})$/);
      if(page){
        if(request.method!=="GET")return error("Método não permitido.",405);
        if(!env.ROOMS)return error("Sala indisponível.",503);
        const response=await room(env,page[1]).fetch(new Request("https://internal.invalid/state"));
        if(!response.ok)return response;
        const {state}=await response.json();
        if(!state.deck||Number(page[2])>=state.deck.pages)return error("Página indisponível.",404);
        return libraryGet(env,state.deck.id+"/page/"+Number(page[2]));
      }
      if(url.pathname==="/api/rooms"){
        if(!env.ROOMS)return error("Salas indisponíveis na prévia estática.",503);
        if(!configured(env))return error("Acesso docente ainda não configurado.",503);
        if(!await authenticated(request,env))return error("Entre como professor.",401);
        if(request.method==="GET"){
          const index=await (await directory(env,"list")).json();
          const states=await Promise.all(index.codes.map(async code=>{
            const response=await room(env,code).fetch(new Request("https://internal.invalid/state"));
            if(response.status===404){await directory(env,"remove",{code});return null;}
            if(!response.ok)return null;
            return (await response.json()).state;
          }));
          return json({rooms:states.filter(Boolean)});
        }
        if(request.method!=="POST")return error("Método não permitido.",405);
        let body;try{body=await readBody(request);}catch{return error("Mensagem JSON inválida ou muito grande.");}
        const title=typeof body.title==="string"?body.title.trim():"",description=typeof body.description==="string"?body.description.trim():"";
        if(!title||title.length>100||description.length>300)return error("Informe um título de até 100 caracteres e uma descrição de até 300.");
        let deck=null;
        if(body.deckId){
          if(typeof body.deckId!=="string"||!/^[a-f0-9]{64}$/.test(body.deckId))return error("Apresentação inválida.");
          const result=await libraryGet(env,body.deckId);if(!result.ok)return result;
          const selected=(await result.json()).deck;
          if(selected.expiresAt<Date.now()+ROOM_TTL+60000)return error("Apresentação próxima da expiração. Importe novamente.",409);
          deck={id:selected.id,title:selected.title,pages:selected.pages};
        }
        const limit=await env.ROOMS.get(env.ROOMS.idFromName("creation-limit")).fetch(internal("/internal/rate",{}));
        if(!limit.ok)return limit;
        for(let i=0;i<3;i++){
          const code=roomCode(),target=room(env,code),result=await target.fetch(internal("/internal/create",{code,title,description,managed:true,deck}));
          if(result.status===409)continue;
          if(!result.ok)return result;
          const data=await result.json();
          const registration=await directory(env,"register",{code,expiresAt:data.state.expiresAt});
          if(!registration.ok){await target.fetch(internal("/internal/control",{action:"close"}));return registration;}
          return json(data,201);
        }
        return error("Tente criar novamente.",503);
      }
      const match=url.pathname.match(/^\/api\/rooms\/([23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8})\/(state|events|join|resume|vote|activity-vote|activities|attendance-confirm|attendance|report|control)$/);
      if(!match)return error("Rota não encontrada.",404);
      if(!env.ROOMS)return error("Salas indisponíveis na prévia estática.",503);
      const [,code,action]=match,expected=["state","events","activities","attendance","report"].includes(action)?"GET":"POST";
      if(request.method!==expected)return error("Método não permitido.",405);
      const target=room(env,code);
      if(action==="activities"||action==="attendance"||action==="report"){
        if(!await authenticated(request,env))return error("Entre como professor.",401);
        return target.fetch(new Request("https://internal.invalid/internal/"+action));
      }
      if(action==="control"){
        if(!await authenticated(request,env))return error("Entre como professor.",401);
        const headers=new Headers(request.headers);headers.delete("Cookie");
        const response=await target.fetch(new Request("https://internal.invalid/internal/control",new Request(request,{headers})));
        if(response.ok){const data=await response.clone().json();if(data.ended)await directory(env,"remove",{code});}
        return response;
      }
      const dest=new URL(request.url);dest.pathname="/"+action;dest.search="";
      // Do not forward teacher cookies to the room object.
      const headers=new Headers(request.headers);headers.delete("Cookie");
      return target.fetch(new Request(dest,new Request(request,{headers})));
    }
    return env.ASSETS.fetch(request);
  }
};
