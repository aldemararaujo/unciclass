import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pilotRoom,pilotActivities} from "../public/pilot.mjs";
import {slides} from "../public/model.mjs";
import {createActivity,TYPES} from "../src/activities.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("modelo da sala respeita o formulário e explícita caráter fictício",()=>{
  assert.ok(pilotRoom.title.length<=100);
  assert.ok(pilotRoom.description.length<=300);
  assert.match(pilotRoom.description,/sem dados pessoais/);
});
test("cinco modelos distintos passam pelo validador real do servidor",()=>{
  const room={activities:[],students:{}};
  assert.deepEqual(new Set(pilotActivities.map(a=>a.kind)),new Set(TYPES));
  assert.equal(new Set(pilotActivities.map(a=>a.id)).size,5);
  for(const a of pilotActivities){
    const result=createActivity(room,a,slides.length,a.id);
    assert.ok(!result.error,result.error);
    assert.equal(result.activity.status,"draft");
  }
});
test("material textual corresponde aos slides e roteiro não declara validação presencial",()=>{
  const html=read("public/piloto.html");
  for(const slide of slides)assert.ok(html.includes(slide.body));
  assert.match(html,/validação presencial ainda não foi concluída/);
  assert.match(html,/5 a 10 voluntários/);
  assert.equal((html.match(/type="checkbox"/g)||[]).length,9);
  assert.match(read("public/index.html"),/href="\/piloto.html"/);
  assert.match(read("public/activities-ui.mjs"),/Modelo preenchido/);
});
