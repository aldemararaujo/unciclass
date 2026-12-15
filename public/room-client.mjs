// Anonymous capability-based room session. No personal identifiers or host credentials in URLs.
const storageKey="unciclass.room.v2";
const pattern=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
const local={get(){try{return JSON.parse(sessionStorage.getItem(storageKey))||null;}catch{return null;}},set(v){try{if(v)sessionStorage.setItem(storageKey,JSON.stringify(v));else sessionStorage.removeItem(storageKey);}catch{}}};
export function validCode(code){return pattern.test(String(code));}
export class RoomClient {
  constructor(onState,onStatus){this.onState=onState;this.onStatus=onStatus;this.session=null;this.state=null;this.answer=null;this.socket=null;this.timer=null;this.generation=0;this.delay=1000;}
  async request(path,body){
    const response=await fetch("/api/rooms"+path,{method:body===undefined?"GET":"POST",cache:"no-store",...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
    const data=await response.json();
    if(!response.ok){const e=Error(data.error||"Não foi possível concluir a operação.");e.status=response.status;throw e;}
    return data;
  }
  path(action){return "/"+this.session.code+"/"+action;}
  receive(state){
    if(!state)return;
    if(state.ended){this.leave("Sala encerrada.");return;}
    if(this.state&&state.code===this.state.code&&state.revision<this.state.revision)return;
    this.state=state;this.onState();
  }
  stop(){this.generation++;clearTimeout(this.timer);this.timer=null;if(this.socket){this.socket.onclose=null;this.socket.onerror=null;this.socket.close();this.socket=null;}}
  attach(session,state,answer=null){
    this.stop();this.session=session;this.answer=answer;this.state=null;local.set(session);this.receive(state);this.delay=1000;this.connect();
  }
  async create(){
    const data=await this.request("",{});
    this.attach({code:data.state.code,host:data.host,role:"teacher"},data.state);
  }
  async join(code,role){
    if(!validCode(code))throw Error("Digite um código válido de 8 caracteres.");
    const existing=this.session?.code===code?this.session:local.get()?.code===code?local.get():null;
    if(role==="student"){
      const data=await this.request("/"+code+"/join",{token:existing?.student||null});
      this.attach({code,role,host:existing?.host,student:data.student},data.state,data.answer);
    }else{
      const data=await this.request("/"+code+"/state");
      this.attach({code,role,host:existing?.host,student:existing?.student},data.state,existing?.answer??null);
    }
  }
  async restore(){
    const saved=local.get();
    if(!saved||!validCode(saved.code))return false;
    try{await this.join(saved.code,saved.student?"student":"projector");this.session.role=saved.role;local.set(this.session);this.onState();return true;}
    catch(e){if(e.status===404)local.set(null);this.onStatus(e.message);return false;}
  }
  async control(action,extra={}){
    if(!this.session?.host)throw Error("Este navegador não tem a chave de controle.");
    const data=await this.request(this.path("control"),{token:this.session.host,action,...extra});
    this.receive(data.ended?{ended:true}:data.state);
  }
  async vote(answer){
    if(!this.session?.student){const code=this.session.code;await this.join(code,"student");}
    const data=await this.request(this.path("vote"),{token:this.session.student,answer});
    this.answer=data.answer;this.receive(data.state);this.onState();
  }
  leave(message="Você saiu da sala."){
    this.stop();this.session=null;this.state=null;this.answer=null;local.set(null);this.onState();this.onStatus(message);
  }
  connect(){
    if(!this.session)return;
    const generation=this.generation;
    const url=new URL("/api/rooms/"+this.session.code+"/events",location.origin);
    url.protocol=location.protocol==="https:"?"wss:":"ws:";
    try{
      const socket=new WebSocket(url);this.socket=socket;
      socket.onopen=()=>{if(this.generation!==generation)return;this.delay=1000;this.onStatus("Conectado em tempo real.");};
      socket.onmessage=e=>{if(this.generation!==generation)return;try{this.receive(JSON.parse(e.data));}catch{}};
      socket.onerror=()=>{try{socket.close();}catch{}};
      socket.onclose=()=>{if(this.generation===generation)this.schedule(generation);};
    }catch{this.schedule(generation);}
  }
  schedule(generation){
    if(!this.session||generation!==this.generation)return;
    this.onStatus("Reconectando. A apresentação pode estar temporariamente desatualizada.");
    // A snapshot on reconnection, with capped backoff to conserve the free quota.
    clearTimeout(this.timer);
    const delay=this.delay;this.delay=Math.min(15000,delay*2);
    this.timer=setTimeout(async()=>{
      if(generation!==this.generation||!this.session)return;
      try{const data=await this.request(this.path("state"));if(generation!==this.generation)return;this.receive(data.state);this.onStatus("Atualização por consulta. Tentando restabelecer conexão.");}
      catch(e){if(generation===this.generation&&e.status===404){this.leave("Sala encerrada ou expirada.");return;}}
      if(generation===this.generation)this.connect();
    },delay);
  }
}
