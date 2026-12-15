import {slides,views,clampSlide,assess} from "./model.mjs";
import {RoomClient} from "./room-client.mjs";
const $=id=>document.getElementById(id);
let current=0,view="home",busy=false,localFeedback="";
const room=new RoomClient(()=>{
  if(room.state)current=room.state.slide;
  render();
},message=>{$("room-status").textContent=message;});
function slideContent(container){
  container.replaceChildren();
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
function renderRoom(){
  const active=!!room.session,host=!!room.session?.host,state=room.state;
  $("room-panel").hidden=view==="home";
  $("room-create").hidden=active||view!=="teacher";
  $("join-room").hidden=active||view==="teacher";
  $("room-active").hidden=!active;
  $("room-code").hidden=!active;
  $("room-description").textContent=active?(state.participants+" participante(s) · Expira às "+new Date(state.expiresAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})):view==="teacher"?"Crie uma sala temporária e compartilhe o código.":"Digite o código informado pelo professor.";
  $("room-code").textContent=active?room.session.code:"";
  $("close-room").hidden=!host;
  $("leave-room").hidden=host; // Creating teacher retains the only control key until explicit close.
  $("copy-link").hidden=!active;
  $("projector-link").hidden=!active;
  if(active)$("projector-link").href=location.origin+"/?room="+room.session.code+"#projector";
  $("teacher-quiz").hidden=!active||!host;
  $("student-mode").textContent=active?"Sala "+room.session.code:"Modo local";
  $("open-quiz").disabled=busy||!state||state.quiz!=="idle"||state.slide!==1;
  $("reveal-quiz").disabled=busy||!state||state.quiz!=="open";
  $("create-room").disabled=busy;
  $("join-room").querySelector("button").disabled=busy;
  $("close-room").disabled=busy;
  $("quiz-summary").textContent=state?({idle:"Atividade aguardando abertura no slide 2.",open:"Votação aberta.",closed:"Votação encerrada."}[state.quiz]+" "+state.answers+" de "+state.participants+" respostas."):"";
  $("projector-results").hidden=!(state&&state.quiz==="closed");
  results($("teacher-results"),false);results($("projector-results"),true);
  const canVote=!active||state.quiz==="open"&&room.answer===null;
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
  ["teacher-slide","student-slide","projector-slide"].forEach(id=>slideContent($(id)));
  $("counter").textContent="Slide "+(current+1)+" de "+slides.length;
  const blocked=busy||!!room.state&&!room.session?.host;
  $("prev").disabled=blocked||current===0;$("next").disabled=blocked||current===slides.length-1;
  $("thumbnails").replaceChildren(...slides.map((slide,index)=>{
    const b=document.createElement("button");b.className="thumb";b.type="button";b.textContent=(index+1)+". "+slide.title;b.setAttribute("aria-current",String(index===current));b.disabled=blocked;b.addEventListener("click",()=>setSlide(index));return b;
  }));
  renderRoom();
}
async function run(action){
  if(busy)return;
  busy=true;render();
  try{await action();}catch(e){$("room-status").textContent=e.message||"Ocorreu um erro. Tente novamente.";}
  finally{busy=false;render();}
}
function setSlide(index){
  const i=clampSlide(index);
  if(room.state){if(room.session?.host)run(()=>room.control("slide",{slide:i}));}
  else{current=i;render();}
}
function show(target,changeHash=true){
  view=views.includes(target)?target:"home";
  views.forEach(v=>$(v).hidden=v!==view);
  document.querySelectorAll("[data-view]").forEach(button=>{const selected=button.dataset.view===view;button.classList.toggle("active",selected);if(selected)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");});
  if(changeHash&&location.hash.slice(1)!==view)location.hash=view;
  render();
}
document.querySelectorAll("[data-view],[data-go]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.view||b.dataset.go);$("main").focus({preventScroll:true});}));
window.addEventListener("hashchange",()=>show(location.hash.slice(1),false));
$("prev").addEventListener("click",()=>setSlide(current-1));
$("next").addEventListener("click",()=>setSlide(current+1));
$("create-room").addEventListener("click",()=>run(()=>room.create()));
$("join-room").addEventListener("submit",e=>{e.preventDefault();const code=$("join-code").value.trim().toUpperCase();run(()=>room.join(code,view==="student"?"student":"projector"));});
$("copy-link").addEventListener("click",async()=>{if(!room.session)return;const link=location.origin+"/?room="+room.session.code+"#student";try{await navigator.clipboard.writeText(link);$("room-status").textContent="Link dos estudantes copiado.";}catch{$("room-status").textContent="Link para alunos: "+link;}});
$("leave-room").addEventListener("click",()=>{if(!room.session?.host){history.replaceState(null,"",location.pathname+location.hash);room.leave();}});
$("close-room").addEventListener("click",()=>{if(window.confirm("Encerrar a sala e excluir as respostas temporárias?"))run(async()=>{await room.control("close");history.replaceState(null,"",location.pathname+location.hash);});});
$("open-quiz").addEventListener("click",()=>run(()=>room.control("open")));
$("reveal-quiz").addEventListener("click",()=>run(()=>room.control("reveal")));
$("quiz").addEventListener("submit",e=>{
  e.preventDefault();const answer=new FormData(e.currentTarget).get("answer");
  if(!assess(answer))return;
  if(room.state)run(()=>room.vote(answer));else{localFeedback=assess(answer).feedback;renderRoom();}
});
$("quiz").addEventListener("change",()=>{if(!room.state){localFeedback="";renderRoom();}});
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($("projector-slide").requestFullscreen)await $("projector-slide").requestFullscreen();else $("fullscreen-feedback").textContent="Seu navegador não oferece tela cheia aqui.";}catch{$("fullscreen-feedback").textContent="Não foi possível abrir tela cheia neste navegador.";}});
async function checkHealth(){
  try{const response=await fetch("/api/health",{cache:"no-store"});const data=await response.json();if(!response.ok||data.status!=="ok"||data.service!=="UnciClass")throw Error();$("status-text").textContent=data.mode==="rooms"?"Serviço disponível":"Prévia local";if(typeof data.version==="string")$("release-version").textContent=data.version;if(data.mode==="rooms"&&data.updatedAt){const date=new Date(data.updatedAt);if(Number.isFinite(date.getTime())){$("release-date").textContent=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"}).format(date);$("release-date").dateTime=date.toISOString();}}$("status-dot").classList.add("online");}
  catch{$("status-text").textContent="Serviço não verificado";}
}
async function init(){
  const code=new URLSearchParams(location.search).get("room");
  const target=location.hash.slice(1)||(code?"student":"home");
  show(target,false);checkHealth();
  if(code&&["student","projector"].includes(view)){ $("join-code").value=code.toUpperCase();await run(()=>room.join(code.toUpperCase(),view));}
  else await room.restore();
}
init();
