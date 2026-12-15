import {pilotActivities} from "./pilot.mjs?release=1.0.0-1";
const $=id=>document.getElementById(id);
const names={multiple:"Múltipla escolha",boolean:"Verdadeiro ou falso",poll:"Enquete",cloud:"Nuvem de palavras",open:"Pergunta aberta"};
const statuses={draft:"Rascunho",open:"Aberta",closed:"Encerrada"};
const choice=a=>["multiple","boolean","poll"].includes(a.kind);
function node(tag,value,cls){const el=document.createElement(tag);if(value!==undefined)el.textContent=value;if(cls)el.className=cls;return el;}
function button(text,action,disabled=false,primary=false){const el=node("button",text,primary?"primary":"secondary");el.type="button";el.disabled=disabled;el.addEventListener("click",action);return el;}
function result(container,a,heading=true){
  container.replaceChildren();
  if(!a)return;
  if(heading)container.append(node("h3","Resultado coletivo"));
  container.append(node("p",a.total+" resposta(s) registrada(s)","small muted"));
  if(a.status!=="closed"){container.append(node("p","Aguardando encerramento da atividade."));return;}
  if(choice(a)){
    for(let i=0;i<a.options.length;i++){
      const row=node("div",undefined,"activity-result");
      const count=a.counts?.[i]||0;
      row.append(node("span",a.options[i]+(a.correct===i?" (correta)":"")),node("strong",String(count)));
      const bar=node("progress");bar.max=Math.max(a.total,1);bar.value=count;bar.setAttribute("aria-label",a.options[i]+": "+count);row.append(bar);container.append(row);
    }
    if(a.explanation)container.append(node("p",a.explanation,"note"));
  }else if(!a.published)container.append(node("p","Aguardando revisão e publicação pelo professor."));
  else if(a.kind==="cloud"){
    const words=node("div",undefined,"activity-cloud");
    for(const item of a.words||[]){const word=node("span",item.word+" ("+item.count+")","w"+Math.min(5,item.count));words.append(word);}
    container.append(node("p","Nuvem das respostas selecionadas pelo professor.","small muted"),words);
    if(!a.words?.length)container.append(node("p","Nenhuma resposta selecionada."));
  }else{
    container.append(node("p","Respostas selecionadas pelo professor.","small muted"));
    const list=node("ul",undefined,"activity-texts");for(const answer of a.texts||[])list.append(node("li",answer));container.append(list);
    if(!a.texts?.length)container.append(node("p","Nenhuma resposta selecionada."));
  }
}
export class ActivityUI{
  constructor(room,run,isBusy,getPage){
    Object.assign(this,{room,run,isBusy,getPage,items:[],key:"",code:null,serial:0,review:new Map(),studentId:null});
    $("activity-kind").addEventListener("change",()=>this.fields());
    for(const a of pilotActivities)$("pilot-activity").append(new Option(a.label,a.id));
    $("pilot-load").addEventListener("click",()=>{
      const a=pilotActivities.find(item=>item.id===$("pilot-activity").value);
      if(!a){$("pilot-model-status").textContent="Escolha um modelo primeiro.";return;}
      if(this.isBusy()||this.room.session?.role!=="teacher"||!this.room.canAct())return;
      if(($("activity-prompt").value||$("activity-options").value||$("activity-explanation").value)&&!window.confirm("Substituir o rascunho ainda não criado?"))return;
      $("activity-kind").value=a.kind;$("activity-prompt").value=a.prompt;$("activity-options").value=a.options.join("\n");
      $("activity-correct").value=String(a.correct+1);$("activity-feedback").value=a.feedback;$("activity-explanation").value=a.explanation;
      this.fields();$("pilot-model-status").textContent="Modelo preenchido. Recomenda-se a página "+(a.page+1)+" da demonstração; a atividade será vinculada à página atual. Revise e clique em Criar atividade.";
      $("activity-prompt").focus();
    });
    $("activity-create").addEventListener("submit",e=>{e.preventDefault();this.create();});
    $("student-activity-form").addEventListener("submit",e=>{
      e.preventDefault();const a=this.room.state?.activity;if(!a)return;
      const raw=new FormData(e.currentTarget).get("activity-answer");if(raw===null)return;
      this.run(()=>this.room.activityVote(a.id,choice(a)?Number(raw):String(raw)));
    });this.fields();
  }
  fields(){
    const kind=$("activity-kind").value,options=["multiple","poll"].includes(kind),graded=["multiple","boolean"].includes(kind);
    $("activity-options-field").hidden=!options;$("activity-options").disabled=!options;$("activity-options").required=options;
    $("activity-graded-fields").hidden=!graded;
    for(const id of ["activity-correct","activity-feedback","activity-explanation"])$(id).disabled=!graded;
    $("activity-correct").max=kind==="boolean"?2:5;
    if(kind==="boolean"&&Number($("activity-correct").value)>2)$("activity-correct").value=1;
    $("activity-correct-hint").textContent=kind==="boolean"?"1 = Verdadeiro; 2 = Falso.":"Numere as alternativas a partir de 1.";
  }
  async create(){
    const kind=$("activity-kind").value;
    const activity={kind,prompt:$("activity-prompt").value,page:this.getPage(),options:$("activity-options").value.split("\n").map(s=>s.trim()).filter(Boolean),correct:Number($("activity-correct").value)-1,feedback:$("activity-feedback").value,explanation:$("activity-explanation").value};
    await this.action("activity-create",{activity},()=>{$("activity-prompt").value="";$("activity-options").value="";$("activity-explanation").value="";$("activity-status").textContent="Atividade criada. Abra quando desejar.";});
  }
  action(action,extra,after){
    return this.run(async()=>{
      $("activity-status").textContent="";
      try{await this.room.control(action,extra);if(after)after();this.key="";this.refresh();}
      catch(e){$("activity-status").textContent=e.message;throw e;}
    });
  }
  async refresh(){
    const s=this.room.state;if(this.room.session?.role!=="teacher"||!s)return;
    const a=s.activity,key=[s.code,s.activityCount,a?.id,a?.status,a?.published].join(":");
    if(key===this.key)return;
    this.key=key;const ticket=++this.serial;
    try{
      const data=await this.room.request(this.room.path("activities"));
      if(ticket!==this.serial||this.room.state?.code!==s.code||this.room.session?.role!=="teacher")return;
      this.items=data.activities;this.teacherList();
    }catch(e){if(ticket===this.serial)$("activity-status").textContent="Não foi possível carregar as atividades: "+e.message;}
  }
  teacherList(){
    const list=$("activity-list"),state=this.room.state,active=state?.activity;
    const blocked=this.isBusy()||!this.room.canAct(),running=active?.status==="open"||state?.quiz==="open";
    const signature=JSON.stringify([state?.code,blocked,running,active?.id,active?.status,active?.total,this.items]);
    if(this.listSignature===signature)return;
    this.listSignature=signature;
    const focus=list.contains(document.activeElement)?document.activeElement.dataset.focusKey:null;
    list.replaceChildren();
    if(!this.items.length){list.append(node("p","Nenhuma atividade cadastrada.","small muted"));return;}
    for(const a of this.items){
      const card=node("article",undefined,"activity-card"),actions=node("div",undefined,"room-actions");
      const current=active?.id===a.id;
      card.append(node("strong",a.prompt),node("p",names[a.kind]+" · Página "+(a.page+1)+" · "+statuses[a.status]+(current?" · Selecionada":"")+" · "+(current?active.total:a.total)+" resposta(s)","small muted"));
      if(a.status==="draft")actions.append(button("Abrir atividade",()=>this.action("activity-open",{activityId:a.id}),blocked||running,true));
      if(a.status==="open"&&current)actions.append(button("Encerrar atividade",()=>this.action("activity-close",{activityId:a.id}),blocked,true));
      if(a.status==="closed"){
        if(current)actions.append(button("Ocultar resultado",()=>this.action("activity-hide",{activityId:a.id}),blocked));
        else actions.append(button("Mostrar resultado",()=>this.action("activity-show",{activityId:a.id}),blocked||running));
      }
      card.append(actions);
      if(a.status==="closed"&&!choice(a)){
        card.append(node("p","Revise antes de projetar. Selecione até 20 respostas sem dados pessoais.","small muted"));
        if(!this.review.has(a.id))this.review.set(a.id,new Set(a.approved));
        const selected=this.review.get(a.id),choices=node("div",undefined,"activity-review");
        for(const response of a.candidates){
          const label=node("label"),input=node("input");input.type="checkbox";input.dataset.focusKey="review:"+a.id+":"+response.id;input.checked=selected.has(response.id);input.disabled=blocked;
          input.addEventListener("change",()=>{if(input.checked&&selected.size>=20){input.checked=false;$("activity-status").textContent="Selecione até 20 respostas.";return;}if(input.checked)selected.add(response.id);else selected.delete(response.id);});
          label.append(input,node("span",response.value));choices.append(label);
        }
        card.append(choices,button("Publicar respostas selecionadas",()=>this.action("activity-publish",{activityId:a.id,approved:[...selected]}),blocked));
      }
      for(const b of card.querySelectorAll("button"))b.dataset.focusKey=a.id+":"+b.textContent;
      list.append(card);
    }
    if(focus){const next=Array.from(list.querySelectorAll("[data-focus-key]")).find(e=>e.dataset.focusKey===focus&&!e.disabled);next?.focus({preventScroll:true});}
  }
  student(a){
    $("student-activity-title").textContent=names[a.kind];
    if($("student-activity-prompt").textContent!==a.prompt)$("student-activity-prompt").textContent=a.prompt;
    const form=$("student-activity-form"),field=$("student-activity-fields");
    const response=this.room.activityResponse?.activityId===a.id?this.room.activityResponse:null;
    if(this.studentId!==a.id){
      this.studentId=a.id;field.replaceChildren(node("legend","Sua resposta","sr-only"));
      if(choice(a))for(let i=0;i<a.options.length;i++){
        const label=node("label"),input=node("input");input.type="radio";input.name="activity-answer";input.value=String(i);input.required=true;label.append(input,node("span",a.options[i]));field.append(label);
      }else{
        const input=node(a.kind==="cloud"?"input":"textarea");input.name="activity-answer";input.required=true;input.maxLength=a.kind==="cloud"?40:240;input.placeholder=a.kind==="cloud"?"Até três palavras":"Escreva sua resposta";input.setAttribute("aria-label","Sua resposta");field.append(input);
      }
    }
    if(response){for(const el of field.querySelectorAll("input,textarea"))if(el.type==="radio")el.checked=Number(el.value)===response.answer;else el.value=response.answer;}
    const disabled=a.status!=="open"||!!response||this.isBusy()||!this.room.canAct();
    field.disabled=disabled;$("student-activity-submit").disabled=disabled;form.hidden=a.status==="closed"&&!response;
    let message=response?"Resposta registrada.":a.status==="closed"?"Atividade encerrada.":"";
    if(response&&("correct" in response||"correct" in a)){
      const correct="correct" in a?response.answer===a.correct:response.correct;
      message+=" "+(correct?"Resposta correta.":"Resposta incorreta.")+" "+(response.explanation||a.explanation||"");
    }
    $("student-activity-feedback").textContent=message;
    result($("student-activity-results"),a.status==="closed"?a:null);
  }
  render({host,student,projector}){
    const state=this.room.state,a=state?.activity;
    $("teacher-activities").hidden=!host;$("student-activity").hidden=!(student&&a);$("projector-activity").hidden=!(projector&&a);
    if(host){
      if(this.code!==state.code){this.code=state.code;this.items=[];this.key="";this.review.clear();$("activity-status").textContent="";}
      $("activity-page-note").textContent="Vinculada à página "+(this.getPage()+1)+" da apresentação.";
      $("pilot-load").disabled=this.isBusy()||!this.room.canAct();
      $("activity-add").disabled=this.isBusy()||!this.room.canAct()||state.activityCount>=10||state.quiz==="open";
      this.teacherList();this.refresh();
      result($("teacher-activity-current"),a);
    }else if(this.code){this.code=null;this.key="";this.serial++;this.items=[];this.review.clear();}
    if(student&&a)this.student(a);else this.studentId=null;
    if(projector&&a){
      const target=$("projector-activity");target.replaceChildren(node("h2",names[a.kind]),node("p",a.prompt,"activity-prompt"));
      if(a.status==="open"&&choice(a)){const list=node("ol");for(const option of a.options)list.append(node("li",option));target.append(list);}
      const results=node("div");result(results,a,a.status==="closed");target.append(results);
    }
  }
}
