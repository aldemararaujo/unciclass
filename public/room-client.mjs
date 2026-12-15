// Anonymous capability-based room session. No personal identifiers or host credentials in URLs.
const storageKey="unciclass.room.v3";
const pattern=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
const local={get(){try{return JSON.parse(sessionStorage.getItem(storageKey))||null;}catch{return null;}},set(v){try{if(v)sessionStorage.setItem(storageKey,JSON.stringify(v));else sessionStorage.removeItem(storageKey);}catch{}}};
const defaults=()=>({now:()=>Date.now(),random:()=>Math.random(),online:()=>navigator.onLine!==false,visible:()=>!document.hidden,origin:()=>location.origin,fetch:(...a)=>fetch(...a),socket:(...a)=>new WebSocket(...a),set:(fn,ms)=>setTimeout(fn,ms),clear:id=>clearTimeout(id),store:local});
export const SYNC={handshake:10000,heartbeat:20000,hiddenHeartbeat:60000,pongTimeout:8000,requestTimeout:12000,maxBackoff:30000};
export const MESSAGES={idle:"",connecting:"Conectando e aguardando confirmação da sala...",live:"Conectado em tempo real.",polling:"Atualização por consulta. Tentando restabelecer conexão.",reconnecting:"Reconectando. A apresentação pode estar temporariamente desatualizada.",offline:"Sem internet. A última página permanece visível.",ended:"Sala encerrada ou expirada."};
export function validCode(code){return pattern.test(String(code));}
export function retryDelay(base,random){return Math.min(SYNC.maxBackoff,Math.round(base*(0.8+0.4*Math.max(0,Math.min(1,random)))));}
export class RoomClient {
  constructor(onState,onStatus,io={}){
    this.onState=onState;this.onStatus=onStatus;this.io={...defaults(),...io};
    this.session=null;this.state=null;this.answer=null;this.activityResponse=null;this.activityMemory=new Map();this.attendanceConfirmed=new Set();this.socket=null;this.timer=null;this.handshake=null;this.pingTimer=null;this.pongTimer=null;this.pingAt=null;this.generation=0;this.delay=1000;this.mode="idle";this.lastConfirmed=null;this.rtt=null;this.refreshing=false;
  }
  canAct(){return this.io.online()&&["live","polling"].includes(this.mode);}
  status(mode,message=MESSAGES[mode]){
    this.mode=mode;this.onStatus(message,{mode,lastConfirmed:this.lastConfirmed,rtt:mode==="live"?this.rtt:null});
  }
  async request(path,body){
    const controller=new AbortController(),timer=this.io.set(()=>controller.abort(),SYNC.requestTimeout);
    try{
      const response=await this.io.fetch("/api/rooms"+path,{method:body===undefined?"GET":"POST",cache:"no-store",signal:controller.signal,...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
      const data=await response.json();
      if(!response.ok){const e=Error(data.error||"Não foi possível concluir a operação.");e.status=response.status;throw e;}
      return data;
    }catch(e){if(e.name==="AbortError")throw Error("Tempo limite de resposta. Confira o estado antes de tentar novamente.");throw e;}
    finally{this.io.clear(timer);}
  }
  path(action){return "/"+this.session.code+"/"+action;}
  receive(state){
    if(!state||!this.session)return false;
    if(state.ended){this.leave("Sala encerrada.");return false;}
    if(state.code!==this.session.code||!Number.isInteger(state.revision)||state.revision<0||!Number.isInteger(state.slide)||state.slide<0)return false;
    if(this.state&&state.revision<this.state.revision)return false;
    this.lastConfirmed=this.io.now();
    const priorActivity=this.state?.activity?.id,nextActivity=state.activity?.id;
    if(priorActivity!==nextActivity){
      this.activityResponse=this.activityMemory.get(nextActivity)||null;
      if(nextActivity&&state.activity.status==="closed"&&this.session.role==="student"&&!this.activityResponse)this.recoverShownActivity(nextActivity);
    }
    if(!this.state||state.revision!==this.state.revision||state.connected!==this.state.connected){this.state=state;this.onState();}
    return true;
  }
  clearSocket(){
    for(const k of ["handshake","pingTimer","pongTimer"]){this.io.clear(this[k]);this[k]=null;}
    this.pingAt=null;this.rtt=null;
    const socket=this.socket;this.socket=null;
    if(socket){socket.onopen=socket.onmessage=socket.onclose=socket.onerror=null;try{socket.close();}catch{}}
  }
  stop(){
    this.generation++;this.io.clear(this.timer);this.timer=null;this.refreshing=false;this.clearSocket();
  }
  rememberActivity(response){if(response?.activityId)this.activityMemory.set(response.activityId,response);this.activityResponse=this.activityMemory.get(this.state?.activity?.id)||response||null;}
  async recoverShownActivity(id){
    if(!this.session?.student)return;const generation=this.generation;
    try{const data=await this.request(this.path("resume"),{token:this.session.student});if(generation!==this.generation||this.state?.activity?.id!==id)return;if(data.activityResponse?.activityId===id){this.rememberActivity(data.activityResponse);this.onState();}}catch{}
  }
  attach(session,state,answer=null,activityResponse=null,attendanceConfirmed=[]){
    this.stop();this.session=session;this.answer=answer;this.activityResponse=null;this.activityMemory=new Map();this.attendanceConfirmed=new Set();if(activityResponse?.activityId)this.activityMemory.set(activityResponse.activityId,activityResponse);this.attendanceConfirmed=new Set(attendanceConfirmed||[]);this.state=null;this.lastConfirmed=null;this.io.store.set(session);
    this.delay=1000;if(state)this.receive(state);
    this.status(this.io.online()?"connecting":"offline");if(this.io.online()){if(state)this.connect();else this.schedule(0);}
  }
  async create(title,description,deckId=""){
    const generation=this.generation,data=await this.request("",{title,description,deckId});
    if(generation===this.generation)this.attach({code:data.state.code,role:"teacher"},data.state);
  }
  async join(code,role){
    if(!validCode(code))throw Error("Digite um código válido de 8 caracteres.");
    const generation=this.generation;
    const existing=this.session?.code===code&&this.session.role===role?this.session:this.io.store.get()?.code===code&&this.io.store.get()?.role===role?this.io.store.get():null;
    try{
      if(role==="student"){
        const data=await this.request("/"+code+(existing?.student?"/resume":"/join"),existing?.student?{token:existing.student}:{});
        if(generation===this.generation)this.attach({code,role,student:data.student},data.state,data.answer,data.activityResponse,data.attendanceConfirmed);
      }else{
        const data=await this.request("/"+code+"/state");
        if(generation===this.generation)this.attach({code,role},data.state);
      }
    }catch(e){
      if(generation!==this.generation)return;
      if(existing&&!e.status){this.attach(existing,null);return;}
      if(existing&&[403,404].includes(e.status)){this.io.store.set(null);if(this.session?.code===code)this.leave(e.message);}
      throw e;
    }
  }
  async restore(teacherAuthorized=false){
    const saved=this.io.store.get();
    if(!saved||!validCode(saved.code)||!["teacher","student","projector"].includes(saved.role))return false;
    if(saved.role==="teacher"&&!teacherAuthorized){this.io.store.set(null);return false;}
    try{await this.join(saved.code,saved.role);return !!this.session;}
    catch(e){if([403,404].includes(e.status))this.io.store.set(null);this.status("idle",e.message);return false;}
  }
  async control(action,extra={}){
    if(this.session?.role!=="teacher")throw Error("Apenas o professor pode controlar a sala.");
    if(!this.canAct())throw Error("Aguarde a sincronização antes de controlar a sala.");
    const generation=this.generation;
    try{const data=await this.request(this.path("control"),{action,...extra});if(generation===this.generation){this.receive(data.ended?{ended:true}:data.state);return data;}}
    catch(e){if(generation===this.generation)this.commandFailed(e);throw e;}
  }
  async vote(answer){
    if(!this.session?.student||!this.canAct())throw Error("Aguarde a confirmação da conexão antes de responder.");
    const generation=this.generation;
    try{const data=await this.request(this.path("vote"),{token:this.session.student,answer});if(generation!==this.generation)return;this.answer=data.answer;this.receive(data.state);this.onState();}
    catch(e){if(generation===this.generation)this.commandFailed(e);throw e;}
  }
  async activityVote(activityId,answer){
    if(!this.session?.student||!this.canAct())throw Error("Aguarde a confirmação da conexão antes de responder.");
    const generation=this.generation;
    try{
      const data=await this.request(this.path("activity-vote"),{token:this.session.student,activityId,answer});
      if(generation!==this.generation)return;
      if(data.activityResponse?.activityId)this.activityMemory.set(data.activityResponse.activityId,data.activityResponse);
      this.receive(data.state);this.activityResponse=this.activityMemory.get(this.state?.activity?.id)||null;this.onState();
    }catch(e){if(generation===this.generation)this.commandFailed(e);throw e;}
  }
  async confirmAttendance(checkpointId){
    if(!this.session?.student||!this.canAct())throw Error("Aguarde a confirmação da conexão.");
    const generation=this.generation;
    try{const data=await this.request(this.path("attendance-confirm"),{token:this.session.student,checkpointId});if(generation!==this.generation)return;for(const id of data.attendanceConfirmed||[])this.attendanceConfirmed.add(id);this.receive(data.state);this.onState();}
    catch(e){if(generation===this.generation)this.commandFailed(e);throw e;}
  }
  commandFailed(error){
    if(error.status===404){this.leave("Sala encerrada ou expirada.");return;}
    if(!error.status||error.status===409||error.status>=500){this.clearSocket();this.status("reconnecting");this.schedule(0);}
  }
  leave(message="Você saiu da sala."){
    this.stop();this.session=null;this.state=null;this.answer=null;this.activityResponse=null;this.activityMemory=new Map();this.attendanceConfirmed=new Set();this.lastConfirmed=null;this.io.store.set(null);this.onState();this.status("idle",message);
  }
  current(generation,socket){return this.generation===generation&&this.socket===socket&&!!this.session;}
  connect(){
    if(!this.session||!this.io.online()||this.socket)return;
    const generation=this.generation;
    const url=new URL("/api/rooms/"+this.session.code+"/events",this.io.origin());url.protocol=url.protocol==="https:"?"wss:":"ws:";
    let socket;
    try{
      const protocols=["unciclass"];if(this.session.role==="student"&&this.session.student)protocols.push("student."+this.session.student);
      socket=this.io.socket(url,protocols);this.socket=socket;
      const failed=()=>{if(!this.current(generation,socket))return;this.clearSocket();this.schedule();};
      this.handshake=this.io.set(failed,SYNC.handshake);
      socket.onopen=()=>{if(this.current(generation,socket)&&this.mode!=="polling")this.status("connecting");};
      socket.onmessage=e=>{
        if(!this.current(generation,socket))return;
        if(e.data==="pong"){
          if(this.pingAt===null||this.mode!=="live")return;
          this.rtt=Math.max(0,this.io.now()-this.pingAt);this.pingAt=null;this.io.clear(this.pongTimer);this.pongTimer=null;this.lastConfirmed=this.io.now();this.status("live");this.planHeartbeat();return;
        }
        let state;try{state=JSON.parse(e.data);}catch{return;}
        if(!this.receive(state)||!this.current(generation,socket))return;
        const first=this.mode!=="live";this.io.clear(this.handshake);this.handshake=null;this.delay=1000;
        this.status("live");if(first)this.planHeartbeat();
      };
      socket.onerror=failed;socket.onclose=failed;
    }catch{this.clearSocket();this.schedule();}
  }
  planHeartbeat(){
    this.io.clear(this.pingTimer);
    if(this.mode==="live"&&this.socket)this.pingTimer=this.io.set(()=>this.ping(),this.io.visible()?SYNC.heartbeat:SYNC.hiddenHeartbeat);
  }
  ping(){
    if(this.mode!=="live"||!this.socket||this.pingAt!==null)return;
    if(!this.io.online()){this.networkChanged();return;}
    const socket=this.socket,generation=this.generation;
    if(socket.readyState!==1){this.clearSocket();this.schedule();return;}
    this.pingAt=this.io.now();this.io.clear(this.pingTimer);this.pingTimer=null;
    this.pongTimer=this.io.set(()=>{if(this.current(generation,socket)){this.clearSocket();this.schedule();}},SYNC.pongTimeout);
    try{socket.send("ping");}catch{this.clearSocket();this.schedule();}
  }
  async refresh(generation){
    if(this.refreshing||!this.session||generation!==this.generation||!this.io.online())return;
    this.refreshing=true;
    try{
      const isStudent=this.session.role==="student"&&this.session.student;
      const result=await this.request(this.path(isStudent?"resume":"state"),isStudent?{token:this.session.student}:undefined);
      if(generation!==this.generation||!this.session)return;
      if(isStudent){
        this.answer=result.answer;for(const id of result.attendanceConfirmed||[])this.attendanceConfirmed.add(id);
        if(result.activityResponse?.activityId)this.activityMemory.set(result.activityResponse.activityId,result.activityResponse);
      }
      if(this.receive(result.state)){if(isStudent){this.activityResponse=this.activityMemory.get(this.state?.activity?.id)||null;this.onState();}this.status("polling");this.connect();}
      else if(generation===this.generation)this.schedule();
    }catch(e){
      if(generation!==this.generation)return;
      if([403,404].includes(e.status)){this.leave(e.status===404?"Sala encerrada ou expirada.":"Sessão inválida. Entre novamente na sala.");return;}
      this.status(this.io.online()?"reconnecting":"offline");this.schedule();
    }finally{if(generation===this.generation)this.refreshing=false;}
  }
  schedule(immediate){
    if(!this.session)return;
    this.io.clear(this.timer);this.timer=null;
    if(!this.io.online()){this.status("offline");return;}
    if(this.mode!=="polling"||this.lastConfirmed===null||this.io.now()-this.lastConfirmed>SYNC.maxBackoff)this.status("reconnecting");
    const ms=immediate===0?0:retryDelay(this.delay,this.io.random());this.delay=Math.min(SYNC.maxBackoff,this.delay*2);
    const generation=this.generation;
    this.timer=this.io.set(()=>{this.timer=null;this.refresh(generation);},ms);
  }
  networkChanged(){
    if(!this.session)return;
    if(!this.io.online()){this.stop();this.status("offline");return;}
    if(this.mode==="offline"){this.delay=1000;this.schedule(0);}
  }
  retryNow(){if(!this.session||!this.io.online()||this.refreshing||this.mode==="live")return;this.clearSocket();this.delay=1000;this.schedule(0);}
  wake(){
    if(!this.session)return;
    if(!this.io.online()){this.networkChanged();return;}
    if(this.mode==="live"&&this.socket){
      if(this.pingAt!==null&&this.io.now()-this.pingAt>SYNC.pongTimeout){this.clearSocket();this.schedule(0);}
      else this.ping();
    }else if(!this.socket&&!this.refreshing){this.delay=1000;this.schedule(0);}
  }
}
