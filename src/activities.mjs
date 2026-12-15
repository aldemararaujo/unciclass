// Activity definitions and answers are scoped to a temporary room.
// No student identifier, token or raw unreviewed response is part of a public snapshot.
export const MAX_ACTIVITIES=10,MAX_TEXT=240,MAX_PUBLISHED=20;
export const TYPES=["multiple","boolean","poll","cloud","open"];
const choiceTypes=new Set(["multiple","boolean","poll"]);
const graded=new Set(["multiple","boolean"]);
const text=(v,max)=>typeof v==="string"&&v.trim()&&v.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(v.trim())?v.trim():null;
export const list=room=>room.activities||[];
export const active=room=>list(room).find(item=>item.id===room.activeActivityId)||null;
const entries=(room,id)=>Object.values(room.students).flatMap(student=>student.activityAnswers?.[id]?[student.activityAnswers[id]]:[]);
const answerOf=(student,id)=>student?.activityAnswers?.[id]||null;
const failure=(message,status=400)=>({error:message,status});
export function createActivity(room,input,slideCount,id){
  if(list(room).length>=MAX_ACTIVITIES)return failure("Limite de 10 atividades por sala.",409);
  const prompt=text(input.prompt,MAX_TEXT),kind=input.kind,page=input.page;
  if(!prompt||!TYPES.includes(kind)||!Number.isInteger(page)||page<0||page>=slideCount)return failure("Informe tipo, enunciado e página válidos.");
  let options=[];
  if(kind==="boolean")options=["Verdadeiro","Falso"];
  else if(choiceTypes.has(kind)){
    if(!Array.isArray(input.options)||input.options.length<2||input.options.length>5)return failure("Informe de 2 a 5 alternativas.");
    options=input.options.map(v=>text(v,100));
    if(options.some(v=>!v)||new Set(options.map(v=>v.toLowerCase())).size!==options.length)return failure("Alternativas vazias, repetidas ou muito longas.");
  }
  const correct=graded.has(kind)?input.correct:null;
  if(graded.has(kind)&&(!Number.isInteger(correct)||correct<0||correct>=options.length))return failure("Escolha a alternativa correta.");
  const explanation=typeof input.explanation==="string"?input.explanation.trim():"";
  if(explanation.length>MAX_TEXT||/[\u0000-\u001f\u007f]/.test(explanation))return failure("Feedback deve ter até 240 caracteres.");
  const a={id,kind,prompt,page,options,correct,feedback:graded.has(kind)&&input.feedback==="immediate"?"immediate":"after",explanation:graded.has(kind)?explanation:"",status:"draft",approved:[]};
  room.activities=[...list(room),a];return {activity:a};
}
function normalizeAnswer(a,value){
  if(choiceTypes.has(a.kind))return Number.isInteger(value)&&value>=0&&value<a.options.length?value:null;
  const normalized=text(value,a.kind==="cloud"?40:MAX_TEXT);
  if(!normalized)return null;
  if(a.kind==="cloud"&&!/^[\p{L}]+(?:[- ][\p{L}]+){0,2}$/u.test(normalized))return null;
  return a.kind==="cloud"?normalized.normalize("NFC").toLocaleLowerCase("pt-BR"):normalized;
}
export function recordAnswer(room,student,activityId,value,responseId){
  const a=active(room);
  if(!a||a.id!==activityId)return failure("Esta atividade não está selecionada.",409);
  const answer=normalizeAnswer(a,value);
  if(answer===null)return failure(a.kind==="cloud"?"Informe até três palavras, sem números ou dados pessoais.":"Resposta inválida.");
  const previous=answerOf(student,a.id);
  if(previous)return previous.value===answer?{unchanged:true}:failure("Resposta já registrada.",409);
  if(a.status!=="open")return failure("Atividade encerrada.",409);
  student.activityAnswers??={};student.activityAnswers[a.id]={id:responseId,value:answer};return {};
}
export function privateResponse(room,student){
  const a=active(room);if(!a)return null;
  const response=answerOf(student,a.id);if(!response)return null;
  const show=graded.has(a.kind)&&(a.feedback==="immediate"||a.status==="closed");
  return {activityId:a.id,answer:response.value,...(show?{correct:response.value===a.correct,explanation:a.explanation}:{})};
}
export function publicActivity(room){
  const a=active(room);if(!a)return null;
  const responses=entries(room,a.id),closed=a.status==="closed";
  const output={id:a.id,kind:a.kind,prompt:a.prompt,page:a.page,options:a.options,status:a.status,feedback:a.feedback,total:responses.length,published:!!a.published};
  if(closed&&choiceTypes.has(a.kind)){
    output.counts=a.options.map((_,i)=>responses.filter(r=>r.value===i).length);
    if(graded.has(a.kind)){output.correct=a.correct;output.explanation=a.explanation;}
  }
  if(closed&&a.published&&!choiceTypes.has(a.kind)){
    const chosen=responses.filter(r=>a.approved.includes(r.id));
    if(a.kind==="cloud"){
      const counts=new Map();for(const r of chosen)counts.set(r.value,(counts.get(r.value)||0)+1);
      output.words=[...counts].map(([word,count])=>({word,count})).sort((a,b)=>b.count-a.count||a.word.localeCompare(b.word,"pt-BR"));
    }else output.texts=chosen.map(r=>r.value);
  }
  return output;
}
export function teacherActivities(room){
  return list(room).map(a=>({id:a.id,prompt:a.prompt,kind:a.kind,page:a.page,status:a.status,options:a.options,correct:a.correct,feedback:a.feedback,explanation:a.explanation,total:entries(room,a.id).length,published:!!a.published,approved:a.approved,
    candidates:a.status==="closed"&&!choiceTypes.has(a.kind)?entries(room,a.id).map(({id,value})=>({id,value})):[]}));
}
export function activityCommand(room,body,slideCount,newId){
  if(body.action==="activity-create")return createActivity(room,body.activity||{},slideCount,newId);
  const current=active(room),selected=list(room).find(a=>a.id===body.activityId);
  if(body.action==="activity-open"||body.action==="activity-show"){
    if(current?.status==="open")return failure("Encerre a atividade em andamento antes de trocar.",409);
    if(!selected||selected.status!==(body.action==="activity-open"?"draft":"closed"))return failure("Atividade indisponível.",409);
    if(body.action==="activity-open")selected.status="open";
    room.activeActivityId=selected.id;room.slide=selected.page;return {};
  }
  if(body.action==="activity-close"){
    if(!current||current.id!==body.activityId||current.status!=="open")return failure("Não há atividade aberta.",409);
    current.status="closed";current.published=choiceTypes.has(current.kind);return {};
  }
  if(body.action==="activity-hide"){
    if(!current||current.id!==body.activityId||current.status==="open")return failure("Encerre a atividade antes de ocultar.",409);
    room.activeActivityId=null;return {};
  }
  if(body.action==="activity-publish"){
    if(!selected||selected.status!=="closed"||choiceTypes.has(selected.kind))return failure("Atividade não disponível para revisão.",409);
    if(!Array.isArray(body.approved)||body.approved.length>MAX_PUBLISHED||new Set(body.approved).size!==body.approved.length)return failure("Selecione até 20 respostas.");
    const valid=new Set(entries(room,selected.id).map(r=>r.id));
    if(body.approved.some(id=>typeof id!=="string"||!valid.has(id)))return failure("Seleção inválida.");
    selected.approved=body.approved;selected.published=true;return {};
  }
  return failure("Comando de atividade inválido.");
}
