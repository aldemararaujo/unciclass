// Experimental check-ins, not official attendance or proof of identity.
export const MAX_CHECKPOINTS=5;
const checkpoints=room=>room.checkpoints||[];
const active=room=>checkpoints(room).find(c=>c.closedAt===null);
const failure=(error,status=400)=>({error,status});
function changed(room){room.attendanceRevision=(room.attendanceRevision||0)+1;}
export function expireAttendance(room,now){
  const c=active(room);
  if(!c||c.deadline>now)return false;
  c.closedAt=c.deadline;changed(room);return true;
}
export function attendanceAlarm(room){return Math.min(room.expiresAt,active(room)?.deadline??room.expiresAt);}
export function attendanceCommand(room,body,now,id){
  if(body.action==="attendance-open"){
    if(active(room))return failure("Encerre a chamada atual antes de abrir outra.",409);
    if(checkpoints(room).length>=MAX_CHECKPOINTS)return failure("Limite de cinco chamadas por sala.",409);
    if(!Number.isInteger(body.minutes)||body.minutes<1||body.minutes>5)return failure("Escolha duração entre 1 e 5 minutos.");
    const deadline=Math.min(now+body.minutes*60000,room.expiresAt);
    if(deadline-now<60000)return failure("Sala próxima da expiração.",409);
    room.checkpoints=[...checkpoints(room),{id,openedAt:now,deadline,closedAt:null}];changed(room);return {};
  }
  if(body.action==="attendance-close"){
    const c=active(room);
    if(!c||c.id!==body.checkpointId)return failure("Chamada não está aberta.",409);
    c.closedAt=now;changed(room);return {};
  }
  return failure("Comando de frequência inválido.");
}
export function confirmAttendance(room,student,id,now){
  const c=checkpoints(room).find(c=>c.id===id);
  if(!c)return failure("Chamada inválida.",409);
  if((student.checkins||[]).includes(id))return {unchanged:true};
  if(c.closedAt!==null||now>=c.deadline)return failure("Prazo de confirmação encerrado.",409);
  student.checkins=[...(student.checkins||[]),id];changed(room);return {};
}
export function ownAttendance(student){return [...(student?.checkins||[])];}
export function publicAttendance(room){
  return {revision:room.attendanceRevision||0,checkpoints:checkpoints(room).map(({id,openedAt,deadline,closedAt})=>({id,openedAt,deadline,closedAt}))};
}
export function teacherAttendance(room){
  const checks=checkpoints(room),students=Object.values(room.students),closed=checks.filter(c=>c.closedAt!==null);
  const distribution=Array(closed.length+1).fill(0);
  for(const student of students)distribution[closed.filter(c=>(student.checkins||[]).includes(c.id)).length]++;
  return {participants:students.length,checkpoints:checks.map(c=>({...c,confirmed:students.filter(s=>(s.checkins||[]).includes(c.id)).length})),closed:closed.length,distribution};
}
