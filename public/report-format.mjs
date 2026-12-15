// CSV for Brazilian spreadsheet conventions (UTF-8 BOM, semicolon).
// Text cells with formula-like prefixes are escaped even after whitespace.
export const kinds={multiple:"Múltipla escolha",boolean:"Verdadeiro ou falso",poll:"Enquete",cloud:"Nuvem de palavras",open:"Pergunta aberta"};
export const statuses={draft:"Rascunho",open:"Aberta",closed:"Encerrada"};
export function csvCell(value){
  let text=value===null||value===undefined?"":String(value);
  if(typeof value==="string"&&/^[\s\u0000-\u001f\ufeff]*[=+@-]|^[\t\r\n]/u.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function reportRows(r){
  const rows=[["Seção","Número","Tipo","Descrição","Página","Situação","Indicador","Valor","Início ISO UTC","Fim ISO UTC"]];
  const add=(section,number,type,description,page,status,indicator,value,start="",end="")=>rows.push([section,number,type,description,page,status,indicator,value,start,end]);
  add("Aula","","",r.title,"","","Apresentação",r.presentation);
  add("Aula","","",r.title,"","","Gerado ISO UTC",r.generatedAt);
  add("Aula","","",r.title,"","","Expira ISO UTC",r.expiresAt);
  add("Aula","","","","","","Sessões anônimas",r.sessions);
  add("Aula","","","","","","Atividades cadastradas",r.totals.activities);
  add("Aula","","","","","","Atividades encerradas",r.totals.closed);
  add("Aula","","","","","","Respostas registradas (não pessoas)",r.totals.responses);
  for(const a of r.activities){
    const row=(indicator,value)=>add("Atividades",a.number,kinds[a.kind],a.prompt,a.page,statuses[a.status],indicator,value);
    row("Respostas registradas",a.responses);
    if(a.options)for(const o of a.options)row("Alternativa: "+o.label+(o.correct?" (correta)":""),o.count);
    if(a.correctResponses!==null){row("Respostas corretas",a.correctResponses);row("Percentual de acertos entre respostas",a.accuracy===null?null:String(a.accuracy).replace(".",","));}
    if(a.reviewed!==null)row("Respostas selecionadas para publicação (texto omitido)",a.reviewed);
  }
  for(const c of r.attendance.checkpoints)add("Frequência",c.number,"Chamada","","",c.closedAt?"Encerrada":"Aberta","Confirmações anônimas",c.confirmed,c.openedAt,c.closedAt||c.deadline);
  if(r.attendance.closed)for(const d of r.attendance.distribution)add("Frequência","","Distribuição","","","Chamadas encerradas",d.confirmed+" de "+r.attendance.closed+" chamada(s)",d.sessions);
  add("Nota","","","","","","Limitação","Dados de sessões, não pessoas ou frequência oficial. Ingressos tardios incluídos. Textos de estudantes omitidos. Resultados parciais se houver atividades abertas.");
  return rows;
}
export const reportCSV=r=>"\ufeff"+reportRows(r).map(row=>row.map(csvCell).join(";")).join("\r\n")+"\r\n";
