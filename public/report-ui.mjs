import {kinds,statuses,reportCSV} from "./report-format.mjs?release=0.8.0-1";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const date=v=>new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"medium"}).format(new Date(v));
const pct=v=>v===null?"Sem respostas":v.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
function table(headers,rows){
  const wrap=el("div",undefined,"report-table-wrap"),t=el("table",undefined,"report-table"),head=el("thead"),tr=el("tr");
  for(const h of headers){const th=el("th",h);th.scope="col";tr.append(th);}
  head.append(tr);t.append(head);const body=el("tbody");
  for(const row of rows){const line=el("tr");for(const cell of row)line.append(el("td",String(cell??"")));body.append(line);}
  t.append(body);wrap.append(t);return wrap;
}
function metric(label,value){const n=el("div",undefined,"report-metric");n.append(el("strong",String(value)),el("span",label));return n;}
export class ReportUI{
  constructor(room,run,isBusy){
    Object.assign(this,{room,run,isBusy,report:null,code:null,serial:0});
    $("report-generate").addEventListener("click",()=>this.generate());
    $("report-csv").addEventListener("click",()=>this.download());
    $("report-print").addEventListener("click",()=>{if(this.report){document.body.classList.add("print-report");try{window.print();}catch{document.body.classList.remove("print-report");$("report-status").textContent="Impressão indisponível neste navegador.";}}});
    window.addEventListener("afterprint",()=>document.body.classList.remove("print-report"));
  }
  generate(){
    this.run(async()=>{
      const code=this.room.state?.code,ticket=++this.serial;if(!code)return;
      $("report-status").textContent="Gerando relatório...";
      try{
        const data=await this.room.request(this.room.path("report"));
        if(ticket!==this.serial||this.room.state?.code!==code||this.room.session?.role!=="teacher")return;
        this.report=data.report;this.draw();$("report-status").textContent="Relatório atualizado. Os dados representam o momento indicado.";
      }catch(e){if(ticket===this.serial)$("report-status").textContent=e.message+(this.report?" O relatório anterior continua disponível, com a data de geração original.":"");throw e;}
    });
  }
  download(){
    if(!this.report)return;
    const url=URL.createObjectURL(new Blob([reportCSV(this.report)],{type:"text/csv;charset=utf-8"}));
    const a=el("a");a.href=url;a.download="UnciClass-relatorio-"+this.report.generatedAt.slice(0,10)+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  draw(){
    const target=$("report-content");target.replaceChildren();const r=this.report;
    target.hidden=!r;if(!r)return;
    target.append(el("h2","Relatório da aula"),el("h3",r.title),el("p","Apresentação: "+r.presentation),el("p","Gerado em "+date(r.generatedAt)+" (Brasília) · Expiração da sala: "+date(r.expiresAt),"small muted"));
    const summary=el("div",undefined,"report-metrics");summary.append(metric("Sessões inscritas",r.sessions),metric("Atividades encerradas",r.totals.closed+" / "+r.totals.activities),metric("Respostas registradas",r.totals.responses),metric("Chamadas encerradas",r.attendance.closed));target.append(summary);
    target.append(el("h3","Resultados das atividades"));
    if(!r.activities.length)target.append(el("p","Nenhuma atividade cadastrada ou iniciada."));
    for(const a of r.activities){
      const card=el("section",undefined,"report-activity");card.append(el("h4",a.number+". "+a.prompt),el("p",kinds[a.kind]+" · Página "+a.page+" · "+statuses[a.status]+" · "+a.responses+" resposta(s)","small muted"));
      if(a.options){
        for(const opt of a.options){
          const line=el("div",undefined,"activity-result");line.append(el("span",opt.label+(opt.correct?" (correta)":"")),el("strong",String(opt.count)));const bar=el("progress");bar.max=Math.max(1,a.responses);bar.value=opt.count;bar.setAttribute("aria-label",opt.label+": "+opt.count);line.append(bar);card.append(line);
        }
        if(a.correctResponses!==null)card.append(el("p","Acertos: "+a.correctResponses+" de "+a.responses+" respostas · "+pct(a.accuracy)));
      }else if(a.status!=="closed")card.append(el("p","Distribuição disponível após o encerramento.","small muted"));
      else if(a.reviewed!==null)card.append(el("p",a.reviewed+" resposta(s) selecionada(s) para publicação. Textos de estudantes não integram o relatório.","small muted"));
      target.append(card);
    }
    target.append(el("h3","Frequência experimental"));
    if(!r.attendance.checkpoints.length)target.append(el("p","Nenhuma chamada cadastrada."));
    else target.append(table(["Chamada","Abertura","Encerramento / prazo","Situação","Confirmações"],r.attendance.checkpoints.map(c=>[c.number,date(c.openedAt),date(c.closedAt||c.deadline),c.closedAt?"Encerrada":"Aberta",c.confirmed])));
    if(r.attendance.closed)target.append(el("h4","Distribuição nas chamadas encerradas"),table(["Confirmações por sessão","Sessões"],r.attendance.distribution.map(d=>[d.confirmed+" de "+r.attendance.closed,d.sessions])));
    target.append(el("p","Os totais representam sessões anônimas, não pessoas, presença física ou frequência acadêmica. Ingressos tardios estão incluídos. Atividades e chamadas abertas podem mudar. Textos livres de estudantes não são exportados. Use apenas títulos e enunciados fictícios, sem dados pessoais.","note small"));
  }
  render({host}){
    $("teacher-report").hidden=!host;
    if(!host||this.code!==this.room.state?.code){
      this.code=host?this.room.state.code:null;this.report=null;this.serial++;
      $("report-status").textContent="";this.draw();
    }
    $("report-generate").disabled=this.isBusy()||!this.room.canAct();
    $("report-csv").disabled=!this.report||this.isBusy();$("report-print").disabled=!this.report||this.isBusy();
  }
}
