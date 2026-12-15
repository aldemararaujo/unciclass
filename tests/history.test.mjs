import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {generateHistory,parseReleases} from "../scripts/generate-history.mjs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("histórico público corresponde ao changelog e à versão declarada",()=>{
  const changelog=read("CHANGELOG.md");
  const releases=parseReleases(changelog);
  const version=JSON.parse(read("package.json")).version;
  assert.equal(releases[0].version,version);
  assert.equal(read("public/historico.html"),generateHistory(changelog));
  assert.ok(read("public/index.html").includes('href="/historico.html">Histórico das versões'));
  assert.ok(read("public/index.html").includes('id="release-version">'+version));
  assert.ok(read("src/worker.mjs").includes('version:"'+version+'"'));
  assert.deepEqual(releases.map(r=>r.version),[...releases.map(r=>r.version)].sort((a,b)=>b.localeCompare(a,"en",{numeric:true})));
});
test("gerador escapa texto do changelog para impedir inserção de HTML",()=>{
  const output=generateHistory("# Histórico de versões\n\n## 9.0.0 | terça-feira, 15/12/2026\n- <script>alert(1)</script>");
  assert.ok(output.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!output.includes("<script>"));
});

test("rodapés contêm URL encurtada visível e clicável",()=>{
  for(const path of ["public/index.html","public/historico.html"]){
    assert.match(read(path),/href="https:\/\/bit\.ly\/unciclass"[^>]*>https:\/\/bit\.ly\/unciclass<\/a>/);
  }
});

test("planejamento público corresponde ao roteiro e identifica a próxima etapa",()=>{
  const roadmap=read("docs/roadmap.md");
  const html=read("public/historico.html");
  assert.equal(html,generateHistory(read("CHANGELOG.md"),roadmap));
  assert.match(html,/id="planejamento"/);
  assert.match(html,/id="publicacoes"/);
  assert.match(html,/v0\.3\.0<\/strong><span>Gerenciamento de salas e acesso do professor<\/span><span class="roadmap-status next">Próxima etapa/);
  assert.match(html,/QR Code para ingresso dos estudantes/);
  assert.match(html,/Importação de apresentações em PDF/);
  assert.match(html,/v1\.0\.0/);
  assert.ok(html.includes("sem contratação de serviços pagos sem autorização"));
});
