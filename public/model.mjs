export const slides = [
  {title:"Da pergunta à evidência.",body:"Uma pesquisa começa com uma pergunta clara, relevante e possível de responder."},
  {title:"Escolha do delineamento",body:"O desenho do estudo deve ser compatível com a pergunta de pesquisa e os dados necessários."},
  {title:"Quem vai medir?",body:"Defina quem coleta os dados e como a mensuração será padronizada antes de iniciar a pesquisa."}
];
export const views = ["home","teacher","student","projector"];
export function clampSlide(index){return Math.max(0,Math.min(slides.length-1,Number.isInteger(index)?index:0));}
export function assess(answer){if(!["a","b","c"].includes(answer))return null;return {correct:answer==="b",feedback:answer==="b"?"Correto. O estudo transversal estima a prevalência em uma população definida.":"A alternativa correta é estudo transversal, pois permite estimar a prevalência em uma população definida."};}
