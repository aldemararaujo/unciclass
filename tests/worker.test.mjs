import {test} from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.mjs";
import {clampSlide,assess,slides,views} from "../public/model.mjs";
const env={ASSETS:{fetch:async()=>new Response("asset",{status:200})}};
test("health retorna a versão e o modo demo",async()=>{const r=await worker.fetch(new Request("https://test.invalid/api/health"),env);assert.equal(r.status,200);assert.deepEqual(await r.json(),{service:"UnciClass",version:"0.3.0",status:"ok",mode:"demo"});assert.equal(r.headers.get("Cache-Control"),"no-store");});
test("health rejeita métodos não permitidos",async()=>{const r=await worker.fetch(new Request("https://test.invalid/api/health",{method:"POST"}),env);assert.equal(r.status,405);});
test("API desconhecida retorna 404",async()=>{const r=await worker.fetch(new Request("https://test.invalid/api/unknown"),env);assert.equal(r.status,404);});
test("página usa a associação de assets",async()=>{const r=await worker.fetch(new Request("https://test.invalid/"),env);assert.equal(await r.text(),"asset");});
test("navegação respeita limites",()=>{assert.equal(clampSlide(-1),0);assert.equal(clampSlide(99),slides.length-1);assert.equal(clampSlide(1),1);assert.equal(clampSlide(NaN),0);});
test("quatro telas de demonstração",()=>{assert.deepEqual(views,["home","teacher","student","projector"]);});
test("quiz retorna feedback correto e rejeita alternativa inválida",()=>{assert.equal(assess("b").correct,true);assert.equal(assess("a").correct,false);assert.equal(assess("c").correct,false);assert.equal(assess("x"),null);});


test("health inclui data válida da versão Cloudflare sem divulgar ID",async()=>{const response=await worker.fetch(new Request("https://test.invalid/api/health"),{...env,CF_VERSION_METADATA:{timestamp:"2026-12-15T12:30:00Z",id:"not-public"}});const data=await response.json();assert.equal(data.updatedAt,"2026-12-15T12:30:00Z");assert.equal(data.version,"0.3.0");assert.ok(!Object.hasOwn(data,"id"));});
