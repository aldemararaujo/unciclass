import {slides,views,clampSlide,assess} from "./model.mjs";
const $=id=>document.getElementById(id);
let current=0;
function slideContent(container){
  container.replaceChildren();
  const kicker=document.createElement("div");kicker.className="kicker";kicker.textContent="Pesquisa em Ciências da Saúde";
  const heading=document.createElement("h2");heading.textContent=slides[current].title;
  const body=document.createElement("p");body.textContent=slides[current].body;
  const number=document.createElement("div");number.className="slide-no";number.textContent=`${current+1} / ${slides.length}`;
  container.append(kicker,heading,body,number);
}
function render(){
  ["teacher-slide","student-slide","projector-slide"].forEach(id=>slideContent($(id)));
  $("counter").textContent=`Slide ${current+1} de ${slides.length}`;
  $("prev").disabled=current===0;$("next").disabled=current===slides.length-1;
  $("thumbnails").replaceChildren(...slides.map((slide,index)=>{
    const b=document.createElement("button");b.className="thumb";b.type="button";b.textContent=`${index+1}. ${slide.title}`;b.setAttribute("aria-current",String(index===current));b.addEventListener("click",()=>setSlide(index));return b;
  }));
}
function setSlide(index){current=clampSlide(index);render();}
function show(view,changeHash=true){
  const target=views.includes(view)?view:"home";
  views.forEach(v=>$(v).hidden=v!==target);
  document.querySelectorAll("[data-view]").forEach(button=>{const selected=button.dataset.view===target;button.classList.toggle("active",selected);if(selected)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");});
  if(changeHash&&location.hash.slice(1)!==target)location.hash=target;
}
document.querySelectorAll("[data-view],[data-go]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.view||b.dataset.go);$("main").focus({preventScroll:true});}));
window.addEventListener("hashchange",()=>show(location.hash.slice(1),false));
$("prev").addEventListener("click",()=>setSlide(current-1));
$("next").addEventListener("click",()=>setSlide(current+1));
$("quiz").addEventListener("submit",e=>{e.preventDefault();const result=assess(new FormData(e.currentTarget).get("answer"));if(!result)return;$("feedback").textContent=result.feedback;$("feedback").classList.toggle("incorrect",!result.correct);});
$("quiz").addEventListener("change",()=>{$("feedback").textContent="";$("feedback").classList.remove("incorrect");});
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($("projector-slide").requestFullscreen)await $("projector-slide").requestFullscreen();else $("fullscreen-feedback").textContent="Seu navegador não oferece tela cheia aqui.";}catch{$("fullscreen-feedback").textContent="Não foi possível abrir tela cheia neste navegador.";}});
async function checkHealth(){
  try{const response=await fetch("/api/health",{cache:"no-store"});const data=await response.json();if(!response.ok||data.status!=="ok"||data.service!=="UnciClass")throw Error();$("status-text").textContent="Serviço disponível";$("status-dot").classList.add("online");}
  catch{$("status-text").textContent="Serviço não verificado";}
}
render();show(location.hash.slice(1),false);checkHealth();
