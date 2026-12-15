const $=id=>document.getElementById(id);
const format=t=>new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date(t));
function item(text){const li=document.createElement("li");li.textContent=text;return li;}
export class AttendanceUI{
  constructor(room,run,isBusy){
    Object.assign(this,{room,run,isBusy,key:"",serial:0,summary:null,roomCode:null,studentKey:null});
    $("attendance-open").addEventListener("click",()=>this.control("attendance-open",{minutes:Number($("attendance-duration").value)}));
    $("attendance-close").addEventListener("click",()=>{const c=this.active();if(c)this.control("attendance-close",{checkpointId:c.id});});
    $("attendance-refresh").addEventListener("click",()=>{this.key="";this.refresh();});
    $("attendance-confirm").addEventListener("click",()=>{const c=this.active();if(c)this.run(async()=>{try{$("attendance-student-error").textContent="";await this.room.confirmAttendance(c.id);}catch(e){$("attendance-student-error").textContent=e.message;throw e;}});});
  }
  checks(){return this.room.state?.attendance?.checkpoints||[];}
  active(){return this.checks().find(c=>c.closedAt===null);}
  control(action,extra){this.run(async()=>{try{$("attendance-teacher-status").textContent="";await this.room.control(action,extra);this.key="";this.refresh();}catch(e){$("attendance-teacher-status").textContent=e.message;throw e;}});}
  async refresh(){
    const state=this.room.state;
    if(!state||this.room.session?.role!=="teacher")return;
    const key=[state.code,state.attendance?.revision||0,state.participants].join(":");
    if(key===this.key)return;
    this.key=key;const serial=++this.serial;
    try{
      const data=await this.room.request(this.room.path("attendance"));
      if(serial!==this.serial||this.room.state?.code!==state.code||this.room.session?.role!=="teacher")return;
      this.summary=data.attendance;this.drawSummary();$("attendance-teacher-status").textContent="";
    }catch(e){if(serial===this.serial){this.key="";$("attendance-teacher-status").textContent="Resumo indisponível: "+e.message;}}
  }
  drawSummary(){
    const list=$("attendance-list"),distribution=$("attendance-distribution");list.replaceChildren();distribution.replaceChildren();
    const summary=this.summary;if(!summary){list.append(item("Aguardando resumo do servidor."));return;}
    if(!summary.checkpoints.length)list.append(item("Nenhuma chamada aberta nesta sala."));
    summary.checkpoints.forEach((c,i)=>list.append(item("Chamada "+(i+1)+" · "+(c.closedAt===null?"Aberta até "+format(c.deadline):"Encerrada às "+format(c.closedAt))+" · "+c.confirmed+" confirmação(ões)")));
    if(summary.closed){
      $("attendance-summary-note").textContent="Distribuição de "+summary.participants+" sessões inscritas nas "+summary.closed+" chamadas encerradas. Inclui ingressos tardios; não representa presença nominal.";
      summary.distribution.forEach((n,i)=>distribution.append(item(i+" de "+summary.closed+" chamada(s): "+n+" sessão(ões)")));
    }else $("attendance-summary-note").textContent="";
  }
  render({host,student,projector}){
    const checks=this.checks(),c=this.active(),number=c?checks.indexOf(c)+1:0,blocked=this.isBusy()||!this.room.canAct();
    $("teacher-attendance").hidden=!host;$("student-attendance").hidden=!(student&&checks.length);$("projector-attendance").hidden=!(projector&&c);
    if(host){
      if(this.roomCode!==this.room.state.code){this.roomCode=this.room.state.code;this.summary=null;this.key="";$("attendance-teacher-status").textContent="";this.drawSummary();}
      $("attendance-open").disabled=blocked||!!c||checks.length>=5;
      $("attendance-close").hidden=!c;$("attendance-close").disabled=blocked;
      $("attendance-duration").disabled=!!c||blocked||checks.length>=5;
      $("attendance-refresh").disabled=blocked;
      $("attendance-current").textContent=c?"Chamada "+number+" aberta até "+format(c.deadline)+" (Brasília).":checks.length>=5?"Limite de cinco chamadas atingido.":"Nenhuma chamada aberta.";
      this.refresh();
    }else if(this.roomCode){this.serial++;this.key="";this.roomCode=null;this.summary=null;}
    if(student&&checks.length){
      const studentKey=this.room.state.code+":"+(c?.id||"closed");if(studentKey!==this.studentKey){this.studentKey=studentKey;$("attendance-student-error").textContent="";}
      const confirmed=this.room.attendanceConfirmed;
      $("attendance-student-current").textContent=c?"Chamada "+number+" aberta até "+format(c.deadline)+" (Brasília).":"Nenhuma chamada aberta no momento.";
      $("attendance-confirm").hidden=!c||confirmed.has(c.id);$("attendance-confirm").disabled=blocked;
      $("attendance-own").textContent=c&&confirmed.has(c.id)?"Confirmação registrada para esta chamada.":"";
      $("attendance-student-list").replaceChildren(...checks.map((ch,i)=>item("Chamada "+(i+1)+": "+(confirmed.has(ch.id)?"Confirmada":ch.closedAt===null?"Aguardando confirmação":"Não confirmada nesta sessão"))));
    }else{this.studentKey=null;$("attendance-student-error").textContent="";}
    if(projector&&c)$("attendance-projector-current").textContent="Chamada "+number+" aberta até "+format(c.deadline)+" (Brasília). Confirme no dispositivo de estudante.";
  }
}
