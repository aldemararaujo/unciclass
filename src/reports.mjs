// One atomic, aggregate snapshot. No room codes, tokens, answer IDs, hashes,
// student-entered text or per-student rows are returned or retained.
import {teacherAttendance} from "./attendance.mjs";
const graded=new Set(["multiple","boolean"]);
const choices=new Set(["multiple","boolean","poll"]);
function summarize(activity,values,index){
  const closed=activity.status==="closed",kind=activity.kind;
  const item={number:index+1,kind,prompt:activity.prompt,page:activity.page+1,status:activity.status,responses:values.length,options:null,correctResponses:null,accuracy:null,reviewed:null};
  if(closed&&choices.has(kind)){
    item.options=activity.options.map((label,i)=>({label,count:values.filter(v=>v===i).length,correct:graded.has(kind)?i===activity.correct:null}));
    if(graded.has(kind)){item.correctResponses=item.options[activity.correct].count;item.accuracy=values.length?Math.round(1000*item.correctResponses/values.length)/10:null;}
  }
  if(closed&&!choices.has(kind))item.reviewed=activity.published?activity.approved.length:0;
  return item;
}
export function buildReport(room,now=Date.now()){
  const students=Object.values(room.students),attendance=teacherAttendance(room);
  const activities=(room.activities||[]).map((a,i)=>summarize(a,students.flatMap(s=>s.activityAnswers?.[a.id]?[s.activityAnswers[a.id].value]:[]),i));
  if(room.quiz!=="idle"){
    const quiz={kind:"multiple",prompt:"Quiz demonstrativo: qual delineamento permite estimar diretamente a prevalência de uma condição?",page:1,status:room.quiz,options:["Ensaio clínico randomizado","Estudo transversal","Relato de caso"],correct:1};
    activities.unshift(summarize(quiz,students.flatMap(s=>["a","b","c"].includes(s.answer)?["a","b","c"].indexOf(s.answer):[]),0));
    activities.forEach((a,i)=>a.number=i+1);
  }
  return {
    schema:1,generatedAt:new Date(now).toISOString(),expiresAt:new Date(room.expiresAt).toISOString(),
    title:room.title||"Fundamentos da pesquisa",presentation:room.deck?.title||"Demonstração de pesquisa",
    sessions:students.length,
    activities,totals:{activities:activities.length,closed:activities.filter(a=>a.status==="closed").length,responses:activities.reduce((sum,a)=>sum+a.responses,0)},
    attendance:{closed:attendance.closed,checkpoints:attendance.checkpoints.map((c,i)=>({number:i+1,openedAt:new Date(c.openedAt).toISOString(),deadline:new Date(c.deadline).toISOString(),closedAt:c.closedAt===null?null:new Date(c.closedAt).toISOString(),confirmed:c.confirmed})),distribution:attendance.distribution.map((sessions,confirmed)=>({confirmed,sessions}))}
  };
}
