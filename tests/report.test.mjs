import {test} from "node:test";
import assert from "node:assert/strict";
import {buildReport} from "../src/reports.mjs";
import {csvCell,reportCSV,reportRows} from "../public/report-format.mjs";
const now=Date.parse("2026-12-15T20:00:00Z"),room=()=>({
  code:"SECRETROOM",hostHash:"SECRET-HOST",title:"Aula fictícia",description:"Texto não exportado",deck:{id:"DECK-SECRET",title:"PDF fictício",pages:3},expiresAt:now+3600000,
  quiz:"closed",checkpoints:[{id:"CHECK-SECRET",openedAt:now-60000,deadline:now,closedAt:now}],
  activities:[
    {id:"POLL-SECRET",kind:"poll",prompt:"Enquete",page:0,status:"closed",options:["Sim","Não"],correct:null},
    {id:"QUIZ-SECRET",kind:"multiple",prompt:"Questão",page:1,status:"closed",options:["A","B"],correct:0},
    {id:"OPEN-SECRET",kind:"open",prompt:"Texto livre",page:2,status:"closed",published:true,approved:["TEXT-SECRET"]},
    {id:"CLOUD-SECRET",kind:"cloud",prompt:"Nuvem",page:2,status:"closed",published:false,approved:[]},
    {id:"RUN-SECRET",kind:"boolean",prompt:"Questão aberta",page:0,status:"open",options:["Verdadeiro","Falso"],correct:0},
    {id:"DRAFT-SECRET",kind:"multiple",prompt:"Rascunho",page:0,status:"draft",options:["X","Y"],correct:1},
  ],
  students:{
    "STUDENT-SECRET-1":{answer:"b",checkins:["CHECK-SECRET"],activityAnswers:{"POLL-SECRET":{id:"RESPONSE-SECRET",value:0},"QUIZ-SECRET":{id:"R1",value:0},"OPEN-SECRET":{id:"TEXT-SECRET",value:"RESPOSTA PESSOAL FICTÍCIA"},"CLOUD-SECRET":{id:"R2",value:"palavra privada"},"RUN-SECRET":{id:"R3",value:0}}},
    "STUDENT-SECRET-2":{answer:"a",activityAnswers:{"QUIZ-SECRET":{id:"R4",value:1}}}
  }
});
test("relatório agrega atividades encerradas, chamadas e quiz sem identificadores ou textos de estudante",()=>{
  const r=buildReport(room(),now),s=JSON.stringify(r);
  assert.equal(r.sessions,2);assert.equal(r.totals.activities,7);assert.equal(r.totals.closed,5);assert.equal(r.totals.responses,8);
  assert.deepEqual(r.activities[0].options.map(o=>o.count),[1,1,0]);
  assert.equal(r.activities[2].accuracy,50);assert.equal(r.activities[2].correctResponses,1);
  assert.equal(r.activities[1].correctResponses,null);assert.equal(r.activities[3].reviewed,1);assert.equal(r.activities[4].reviewed,0);
  assert.equal(r.activities[5].options,null);assert.equal(r.activities[5].accuracy,null);assert.equal(r.activities[6].options,null);
  assert.equal(r.attendance.checkpoints[0].confirmed,1);assert.deepEqual(r.attendance.distribution,[{confirmed:0,sessions:1},{confirmed:1,sessions:1}]);
  for(const value of ["SECRET","RESPOSTA PESSOAL","palavra privada","Texto não exportado"])assert.ok(!s.includes(value));
  assert.equal(r.generatedAt,"2026-12-15T20:00:00.000Z");
});
test("relatório sem respostas: percentual indefinido, nunca inventa zero por cento",()=>{
  const empty=room();empty.students={};empty.quiz="idle";empty.checkpoints=[];const r=buildReport(empty,now);
  assert.equal(r.sessions,0);assert.equal(r.totals.responses,0);assert.equal(r.activities[1].correctResponses,0);assert.equal(r.activities[1].accuracy,null);
  assert.equal(r.attendance.closed,0);assert.equal(r.activities[0].options[0].count,0);
});
test("CSV com BOM, cabeçalhos, separador brasileiro, aspas e prevenção de fórmulas",()=>{
  for(const value of ["=1+1"," +HYPERLINK()","-2+3","@SUM(1)","\n=1","\ttexto","\ufeff=1"]){
    assert.equal(csvCell(value),'"\''+value+'"');
  }
  assert.equal(csvCell('A;"B"'),'"A;""B"""');assert.equal(csvCell(12),'"12"');assert.equal(csvCell(null),'""');
  const data=room();data.title="=teste";data.activities[0].prompt='Enquete; "teste"';
  const r=buildReport(data,now),csv=reportCSV(r);
  assert.ok(csv.startsWith('\ufeff"Seção";"Número"'));assert.ok(csv.includes('"\'=teste"'));assert.ok(csv.includes('"Enquete; ""teste"""'));
  assert.ok(csv.includes("Percentual de acertos entre respostas"));assert.ok(csv.includes("Confirmações anônimas"));assert.ok(!csv.includes("RESPOSTA PESSOAL"));
  assert.ok(reportRows(r).every(row=>row.length===10));
});
