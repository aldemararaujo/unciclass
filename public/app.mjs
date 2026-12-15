import {pilotRoom} from "./pilot.mjs?release=1.0.0-1";
import {slides,views,assess} from "./model.mjs";
import {drawQR} from "./qr.mjs";
import {RoomClient} from "./room-client.mjs?release=1.0.0-1";
import {ActivityUI} from "./activities-ui.mjs?release=1.0.0-1";
import {AttendanceUI} from "./attendance-ui.mjs?release=1.0.0-1";
import {ReportUI} from "./report-ui.mjs?release=1.0.0-1";
const $=id=>document.getElementById(id);
// A deployment may briefly mix cached HTML with newer JavaScript.
if(!$("pdf-library")||!$("pdf-sample")||!$("deck-select")||!$("sync-meta")||!$("teacher-activities")||!$("student-activity")||!$("projector-activity")||!$("teacher-attendance")||!$("student-attendance")||!$("projector-attendance")||!$("teacher-report")||!$("join-lock")||!$("pilot-room")||!$("pilot-activity")||!$("pilot-load")){
  const next=new URL(location.href);
  if(next.searchParams.get("release")!=="1.0.0-1"){
    next.searchParams.set("release","1.0.0-1");location.replace(next.href);
  }else{
    const message=document.createElement("p");message.setAttribute("role","alert");message.textContent="Atualização em andamento. Recarregue a página para acessar a versão mais recente.";document.getElementById("main")?.prepend(message);
  }
}else{

let current=0,view="home",busy=false,localFeedback="",auth=false,authReady=false,authChecked=false,rooms=[],qrLink="",decks=[],lastMode="idle";
const room=new RoomClient(()=>{
  if(room.state){current=room.state.slide;if(room.session?.role==="teacher"){const existing=rooms.findIndex(r=>r.code===room.state.code);if(existing>=0)rooms[existing]=room.state;}}
  if(!room.state)current=0;render();
},(message,info)=>{
  const status=$("room-status");if(status.textContent!==message)status.textContent=message;status.dataset.connected=String(info.mode==="live");status.dataset.mode=info.mode;
  $("sync-meta").hidden=info.lastConfirmed===null;$("sync-meta").textContent=info.lastConfirmed===null?"":"Último contato confirmado: "+new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date(info.lastConfirmed))+(info.rtt===null?"":" · ida e volta: "+Math.round(info.rtt)+" ms");
  $("retry-sync").hidden=!room.session||!["connecting","reconnecting","polling"].includes(info.mode);
  if(info.mode!==lastMode){lastMode=info.mode;render();}
});
const activityUI=new ActivityUI(room,run,()=>busy,()=>current);
const attendanceUI=new AttendanceUI(room,run,()=>busy);
const reportUI=new ReportUI(room,run,()=>busy);
window.addEventListener("offline",()=>room.networkChanged());
window.addEventListener("online",()=>room.networkChanged());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)room.wake();});
$("retry-sync").addEventListener("click",()=>room.retryNow());
const pageCount=()=>room.state?.deck?.pages||slides.length;
function slideContent(container){
  const deck=room.state?.deck;
  if(deck){
    const key=room.state.code+":"+current;
    if(container.dataset.page===key&&!(container.dataset.failed==="true"&&room.canAct()))return;
    const prior=container.querySelector("img");
    const keep=prior?.complete&&prior.naturalWidth>0&&container.dataset.displayed?.startsWith(room.state.code+":");
    container.dataset.page=key;delete container.dataset.failed;container.classList.add("pdf-slide");container.replaceChildren();
    if(keep)container.append(prior);else delete container.dataset.displayed;
    const caption=document.createElement("p");caption.className="pdf-caption";caption.setAttribute("role","status");
    caption.textContent="Carregando página "+(current+1)+" / "+deck.pages+(keep?". Exibindo a página anterior.":"");container.append(caption);
    const image=document.createElement("img");image.alt=deck.title+", página "+(current+1)+" de "+deck.pages;
    const number=current+1;
    image.addEventListener("load",()=>{if(container.dataset.page!==key)return;container.dataset.displayed=key;caption.textContent=number+" / "+deck.pages;container.replaceChildren(image,caption);});
    image.addEventListener("error",()=>{if(container.dataset.page!==key)return;container.dataset.failed="true";caption.textContent="Página "+number+" indisponível."+(keep?" Exibindo a página anterior.":"");
      const retry=document.createElement("button");retry.type="button";retry.className="secondary";retry.textContent="Recarregar página";retry.addEventListener("click",()=>{delete container.dataset.page;slideContent(container);});container.append(retry);
    });
    image.src="/api/rooms/"+room.state.code+"/page/"+current;return;
  }
  delete container.dataset.page;delete container.dataset.displayed;delete container.dataset.failed;container.classList.remove("pdf-slide");container.replaceChildren();
  const kicker=document.createElement("div");kicker.className="kicker";kicker.textContent="Pesquisa em Ciências da Saúde";
  const heading=document.createElement("h2");heading.textContent=slides[current].title;
  const body=document.createElement("p");body.textContent=slides[current].body;
  const number=document.createElement("div");number.className="slide-no";number.textContent=(current+1)+" / "+slides.length;
  container.append(kicker,heading,body,number);
}
function results(container,heading){
  container.replaceChildren();
  const counts=room.state?.counts;if(!counts)return;
  if(heading){const h=document.createElement("h2");h.textContent="Resultado coletivo";container.append(h);}
  const list=document.createElement("div");list.className="room-results";
  const labels={a:"Ensaio clínico randomizado",b:"Estudo transversal",c:"Relato de caso"};
  for(const key of ["a","b","c"]){const line=document.createElement("div");line.textContent=labels[key]+": "+counts[key]+" "+(counts[key]===1?"resposta":"respostas");list.append(line);}
  container.append(list);
}
function renderDashboard(){
  $("teacher-login").hidden=auth;
  $("teacher-logout").hidden=!auth;
  $("teacher-dashboard").hidden=!auth;
  $("pdf-library").hidden=!auth;
  $("pdf-import").disabled=busy;
  $("pdf-sample").disabled=busy;
  $("deck-select").disabled=busy;
  $("login-form").hidden=!authReady||auth;
  $("login-form").querySelector("button").disabled=busy;
  $("teacher-layout").hidden=!auth||room.session?.role!=="teacher"||!room.state;
  const list=$("room-list");
  if(!rooms.length){if(!list.querySelector(".empty-rooms")){const p=document.createElement("p");p.className="muted small empty-rooms";p.textContent="Nenhuma sala ativa. Abra uma sala para começar.";list.replaceChildren(p);}return;}
  list.querySelector(".empty-rooms")?.remove();
  const prior=new Map(Array.from(list.children).map(row=>[row.dataset.code,row]));
  for(const [index,item] of rooms.entries()){
    let row=prior.get(item.code);
    if(!row){
      row=document.createElement("div");row.className="room-row";row.dataset.code=item.code;
      const info=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("p");
      meta.className="small muted";info.append(title,meta);
      const b=document.createElement("button");b.className="secondary";b.type="button";b.addEventListener("click",()=>run(()=>room.join(item.code,"teacher")));row.append(info,b);
    }
    prior.delete(item.code);
    const title=row.querySelector("strong"),meta=row.querySelector("p"),b=row.querySelector("button"),detail=item.code+" · "+item.connected+" conectados / "+item.participants+" ingressos";
    if(title.textContent!==item.title)title.textContent=item.title;
    if(meta.textContent!==detail)meta.textContent=detail;
    const selected=room.state?.code===item.code&&room.session?.role==="teacher",label=selected?"Sala selecionada":"Gerenciar aula";
    if(b.textContent!==label)b.textContent=label;b.disabled=busy||selected;
    if(list.children[index]!==row)list.insertBefore(row,list.children[index]||null);
  }
  for(const row of prior.values())row.remove();
}
function renderRoom(){
  const state=room.state,active=!!state&&!!room.session&&room.session.role===view,host=active&&view==="teacher"&&auth,pending=!!room.session&&room.session.role===view&&!state;
  renderDashboard();
  $("room-panel").hidden=view==="home"||view==="teacher"&&!auth;
  $("room-create").hidden=view!=="teacher"||!auth;
  $("join-room").hidden=active||pending||view==="teacher";
  $("room-active").hidden=!active&&!pending;
  $("room-code").hidden=!active&&!pending;
  $("room-heading").textContent=active?state.title:pending?"Recuperando sala":"Sala virtual";
  $("room-description").textContent=active?((state.description?state.description+" · ":"")+state.connected+" conectado(s) agora · "+state.participants+" sessão(ões) de estudante · Expira às "+new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"}).format(new Date(state.expiresAt))):pending?"Aguardando recuperação da conexão.":view==="teacher"?"Abra uma sala com os dados fictícios da aula.":"Digite o código informado pelo professor.";
  $("room-code").textContent=active||pending?room.session.code:"";
  $("close-room").hidden=!host;
  $("join-lock").hidden=!host; $("join-lock").disabled=busy||!room.canAct();
  $("join-lock").textContent=state?.joinLocked?"Liberar novos ingressos":"Bloquear novos ingressos";
  const lockStatus=active&&state.joinLocked?"Novos ingressos pausados. Sessões existentes podem reconectar e participar.":"";
  $("join-lock-status").hidden=!lockStatus;if($("join-lock-status").textContent!==lockStatus)$("join-lock-status").textContent=lockStatus;
  $("leave-room").hidden=host||view==="teacher";
  $("copy-link").hidden=!active;
  $("projector-link").hidden=!host;
  $("room-share").hidden=!(active&&(host||view==="projector"));
  if(active){
    const link=location.origin+"/?room="+room.session.code+"#student";
    $("student-link").href=link;
    if(qrLink!==link){try{drawQR($("room-qr"),link);$("room-qr").hidden=false;qrLink=link;}catch{$("room-qr").hidden=true;}}
    $("projector-link").href=location.origin+"/?room="+room.session.code+"#projector";
  }
  $("teacher-quiz").hidden=!host||!!state?.deck||!!state?.activity;
  $("quiz").hidden=pending||!!(active&&(state.deck||state.activity));
  $("student-slide").parentElement.classList.toggle("pdf-layout",!!(active&&(state.deck||state.activity)));
  $("student-mode").textContent=active?"Sala "+room.session.code:pending?"Recuperando sala":"Modo local";
  $("student-title").textContent=active?state.title:"Fundamentos da pesquisa";
  $("projector-title").textContent=active?state.title:"Apresentação selecionada";
  $("open-quiz").disabled=busy||!room.canAct()||!state||state.quiz!=="idle"||state.slide!==1;
  $("reveal-quiz").disabled=busy||!room.canAct()||!state||state.quiz!=="open";
  $("create-room").disabled=busy; $("pilot-room").disabled=busy;
  $("join-room").querySelector("button").disabled=busy;
  $("close-room").disabled=busy||!room.canAct();
  $("quiz-summary").textContent=state?({idle:"Atividade aguardando abertura no slide 2.",open:"Votação aberta.",closed:"Votação encerrada."}[state.quiz]+" "+state.answers+" de "+state.participants+" respostas."):"";
  $("projector-results").hidden=!(state&&state.quiz==="closed"&&!state.activity);
  results($("teacher-results"),false);results($("projector-results"),true);
  activityUI.render({host,student:active&&view==="student",projector:active&&view==="projector"});
  attendanceUI.render({host,student:active&&view==="student",projector:active&&view==="projector"});
  reportUI.render({host});
  const canVote=!active||room.canAct()&&state.quiz==="open"&&room.answer===null;
  const fieldset=$("quiz").querySelector("fieldset");fieldset.disabled=busy||!canVote;
  $("quiz").querySelector("button").disabled=busy||!canVote;
  $("quiz-note").textContent=active?"Uma resposta por sessão anônima. Resultados coletivos após encerramento.":"A resposta permanece apenas nesta página.";
  if(active){
    const answer=room.answer;
    if(answer)for(const input of fieldset.querySelectorAll("input"))input.checked=input.value===answer;
    $("feedback").textContent=answer?(state.quiz==="closed"?assess(answer).feedback:"Resposta registrada. Aguarde o resultado."):({idle:"Aguarde o professor abrir a atividade.",open:"",closed:"Votação encerrada."}[state.quiz]);
    $("feedback").classList.toggle("incorrect",!!answer&&state.quiz==="closed"&&!assess(answer).correct);
  }else{
    $("feedback").textContent=localFeedback;
    $("feedback").classList.toggle("incorrect",localFeedback.startsWith("A alternativa"));
  }
}
function render(){
  if(room.state?.deck){
    if(["teacher","student","projector"].includes(view))slideContent($(view+"-slide"));
  }else ["teacher-slide","student-slide","projector-slide"].forEach(id=>slideContent($(id)));
  $("counter").textContent="Página "+(current+1)+" de "+pageCount();
  const blocked=busy||!!room.state&&(room.session?.role!=="teacher"||!auth||!room.canAct());
  $("prev").disabled=blocked||current===0;$("next").disabled=blocked||current===pageCount()-1;
  const thumbs=$("thumbnails"),thumbKey=(room.state?.deck?"pdf":"demo")+":"+pageCount();
  if(thumbs.dataset.key!==thumbKey){
    thumbs.dataset.key=thumbKey;thumbs.replaceChildren(...Array.from({length:pageCount()},(_,index)=>{
      const b=document.createElement("button");b.className="thumb";b.type="button";b.textContent=room.state?.deck?"Página "+(index+1):(index+1)+". "+slides[index].title;b.addEventListener("click",()=>setSlide(index));return b;
    }));
  }
  Array.from(thumbs.children).forEach((b,index)=>{if(index===current)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");b.disabled=blocked;});
  renderRoom();
}
async function run(action){
  if(busy)return;
  busy=true;$("room-action-status").textContent="";render();
  try{await action();}catch(e){$("room-action-status").textContent=e.message||"Ocorreu um erro. Tente novamente.";if(e.status===401&&view==="teacher")await checkTeacher();}
  finally{busy=false;render();}
}
function setSlide(index){
  const i=Math.max(0,Math.min(pageCount()-1,Math.floor(Number(index)||0)));
  if(room.state){if(room.session?.role==="teacher"&&auth)run(()=>room.control("slide",{slide:i}));}
  else{current=i;render();}
}
function show(target,changeHash=true){
  const next=views.includes(target)?target:"home";
  if(room.session&&next!=="home"&&room.session.role!==next)room.leave("Selecione uma sala para entrar.");
  view=next;
  if(view==="teacher"&&authChecked)checkTeacher();
  views.forEach(v=>$(v).hidden=v!==view);
  document.querySelectorAll("[data-view]").forEach(button=>{const selected=button.dataset.view===view;button.classList.toggle("active",selected);if(selected)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");});
  if(changeHash&&location.hash.slice(1)!==view)location.hash=view;
  render();
}
document.querySelectorAll("[data-view],[data-go]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.view||b.dataset.go);$("main").focus({preventScroll:true});}));
document.querySelector(".skip-link").addEventListener("click",e=>{e.preventDefault();$("main").focus();$("main").scrollIntoView({block:"start"});});
window.addEventListener("hashchange",()=>show(location.hash.slice(1),false));
$("prev").addEventListener("click",()=>setSlide(current-1));
$("next").addEventListener("click",()=>setSlide(current+1));
async function teacherRequest(path,body){
  const response=await fetch(path,{cache:"no-store",method:body===undefined?"GET":"POST",...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  const data=await response.json();
  if(!response.ok){const e=Error(data.error||"Não foi possível acessar.");e.status=response.status;throw e;}
  return data;
}
async function refreshRooms(){
  if(!auth)return;
  try{const data=await teacherRequest("/api/rooms");rooms=data.rooms;render();}
  catch(e){if(e.status===401){auth=false;rooms=[];decks=[];renderDecks();if(room.session?.role==="teacher")room.leave();$("auth-status").textContent="Sessão expirada. Entre novamente.";render();}else $("room-action-status").textContent=e.message;}
}
function renderDecks(){
  const selector=$("deck-select"),previous=selector.value,list=$("pdf-list");selector.replaceChildren(new Option("Demonstração de pesquisa (3 slides)",""));list.replaceChildren();
  for(const deck of decks){
    const label=deck.title+" ("+deck.pages+" páginas)";
    const option=new Option(label,deck.id);option.disabled=deck.expiresAt-Date.now()<=3*3600000+60000;selector.add(option);
    const p=document.createElement("p");p.className="small";p.textContent=label+" · expira "+new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",weekday:"long",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}).format(new Date(deck.expiresAt));list.append(p);
  }
  if(decks.some(d=>d.id===previous))selector.value=previous;
  if(!decks.length)list.textContent="Nenhuma apresentação importada.";
}
async function refreshDecks(){
  try{decks=(await teacherRequest("/api/library")).decks;renderDecks();}
  catch(e){$("pdf-status").textContent=e.message;}
}
async function importDeck(title,getFile){
  if(busy||!auth)return;busy=true;render();
  const status=$("pdf-status");
  try{
    const {rasterizePDF}=await import("./pdf-import.mjs");
    const pages=await rasterizePDF(await getFile(),(n,total)=>{status.textContent="Convertendo página "+n+" de "+total+"...";});
    status.textContent="Enviando imagens de página...";
    const data=await teacherRequest("/api/library",{title,pages});
    await refreshDecks();$("deck-select").value=data.deck.id;$("pdf-form").reset();status.textContent="Apresentação importada e selecionada para a próxima sala.";
  }catch(e){status.textContent=e.message||"Não foi possível importar o PDF.";}
  finally{busy=false;render();}
}
$("pdf-form").addEventListener("submit",e=>{e.preventDefault();importDeck($("pdf-title").value,()=>Promise.resolve($("pdf-file").files[0]));});
$("pdf-sample").addEventListener("click",()=>importDeck("PDF fictício de exemplo",async()=>{
  const response=await fetch("/exemplo-ficticio.pdf");
  if(!response.ok)throw Error("Exemplo indisponível.");
  return new File([await response.blob()],"exemplo-ficticio.pdf",{type:"application/pdf"});
}));
async function checkTeacher(){
  try{const data=await teacherRequest("/api/teacher/session");auth=data.authenticated;authReady=data.configured;authChecked=true;
    $("auth-status").textContent=authReady?"Entre com sua chave de acesso docente.":"Acesso docente ainda não configurado no servidor.";
    if(!auth&&room.session?.role==="teacher")room.leave();
    render();if(auth){await refreshRooms();await refreshDecks();}
  }catch{$("auth-status").textContent="Não foi possível verificar o acesso docente. A prévia estática não possui autenticação.";auth=false;authReady=false;authChecked=true;render();}
}
$("login-form").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;busy=true;render();
  const input=$("access-key"),key=input.value;input.value="";
  try{await teacherRequest("/api/teacher/login",{key});auth=true;await refreshRooms();await refreshDecks();}
  catch(e){$("auth-status").textContent=e.message;}
  finally{busy=false;render();}
});
$("teacher-logout").addEventListener("click",()=>run(async()=>{await teacherRequest("/api/teacher/logout",{});auth=false;rooms=[];decks=[];renderDecks();if(room.session?.role==="teacher")room.leave();await checkTeacher();}));
$("refresh-rooms").addEventListener("click",()=>run(refreshRooms));
$("pilot-room").addEventListener("click",()=>{
  if(busy||!auth)return;
  if(($("room-title").value||$("room-details").value)&&!window.confirm("Substituir o título e a descrição preenchidos pelo modelo piloto?"))return;
  $("room-title").value=pilotRoom.title;$("room-details").value=pilotRoom.description;$("deck-select").value="";
  $("room-title").focus();
});
$("create-form").addEventListener("submit",e=>{e.preventDefault();run(async()=>{await room.create($("room-title").value,$("room-details").value,$("deck-select").value);$("create-form").reset();await refreshRooms();});});
$("join-room").addEventListener("submit",e=>{e.preventDefault();const code=$("join-code").value.trim().toUpperCase();run(()=>room.join(code,view==="student"?"student":"projector"));});
$("copy-link").addEventListener("click",async()=>{if(!room.session)return;const link=location.origin+"/?room="+room.session.code+"#student";try{await navigator.clipboard.writeText(link);$("room-action-status").textContent="Link dos estudantes copiado.";}catch{$("room-action-status").textContent="Link para alunos: "+link;}});
$("leave-room").addEventListener("click",()=>{if(room.session?.role!=="teacher"){history.replaceState(null,"",location.pathname+location.hash);room.leave();}});
$("join-lock").addEventListener("click",()=>run(()=>room.control("join-lock",{locked:!room.state?.joinLocked})));
$("close-room").addEventListener("click",()=>{if(window.confirm("Encerrar a sala e excluir as respostas temporárias? Se precisar dos resultados, exporte o relatório antes de encerrar."))run(async()=>{await room.control("close");await refreshRooms();history.replaceState(null,"",location.pathname+location.hash);});});
$("open-quiz").addEventListener("click",()=>run(()=>room.control("open")));
$("reveal-quiz").addEventListener("click",()=>run(()=>room.control("reveal")));
$("quiz").addEventListener("submit",e=>{
  e.preventDefault();const answer=new FormData(e.currentTarget).get("answer");
  if(!assess(answer))return;
  if(room.state&&room.session?.role==="student")run(()=>room.vote(answer));else if(!room.state){localFeedback=assess(answer).feedback;renderRoom();}
});
$("quiz").addEventListener("change",()=>{if(!room.state){localFeedback="";renderRoom();}});
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($("projector").requestFullscreen)await $("projector").requestFullscreen();else $("fullscreen-feedback").textContent="Seu navegador não oferece tela cheia aqui.";}catch{$("fullscreen-feedback").textContent="Não foi possível abrir tela cheia neste navegador.";}});
async function checkHealth(){
  try{const response=await fetch("/api/health",{cache:"no-store"});const data=await response.json();if(!response.ok||data.status!=="ok"||data.service!=="UnciClass")throw Error();$("status-text").textContent=data.mode==="rooms"?"Serviço disponível":"Prévia local";if(typeof data.version==="string")$("release-version").textContent=data.version;if(data.mode==="rooms"&&data.updatedAt){const date=new Date(data.updatedAt);if(Number.isFinite(date.getTime())){$("release-date").textContent=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"}).format(date);$("release-date").dateTime=date.toISOString();}}$("status-dot").classList.add("online");}
  catch{$("status-text").textContent="Serviço não verificado";}
}
async function init(){
  const code=new URLSearchParams(location.search).get("room");
  const target=location.hash.slice(1)||(code?"student":"home");
  show(target,false);checkHealth();await checkTeacher();
  if(code&&["student","projector"].includes(view)){ $("join-code").value=code.toUpperCase();await run(()=>room.join(code.toUpperCase(),view));}
  else if(view!=="teacher"||auth)await room.restore(auth);
  if(room.session&&view!=="home"&&room.session.role!==view)room.leave();
}
init();

}
