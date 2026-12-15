import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
function luminance(hex){
  if(hex.length===4)hex="#"+hex.slice(1).split("").map(c=>c+c).join("");
  const rgb=hex.replace("#","").match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test("acessibilidade: pares principais de cor atendem contraste de texto normal 4,5:1",()=>{
  const css=read("public/styles.css"),get=name=>css.match(new RegExp("--"+name+":(#[a-f0-9]{6}|#[a-f0-9]{3})","i"))[1];
  for(const [fg,bg] of [["ink","white"],["soft","white"],["soft","paper"],["white","teal"]])assert.ok(contrast(get(fg),get(bg))>=4.5,[fg,bg].join("/"));
});
test("acessibilidade: salto para conteúdo, viewport, rótulos de campos e foco visível",()=>{
  const html=read("public/index.html"),app=read("public/app.mjs"),css=read("public/styles.css");
  assert.match(html,/lang="pt-BR"/);assert.match(html,/name="viewport"/);assert.match(html,/href="#main" class="skip-link"/);assert.match(html,/id="main" tabindex="-1"/);
  assert.match(app,/skip-link/);assert.match(app,/preventDefault\(\)/);assert.match(css,/select:focus-visible,textarea:focus-visible/);
  for(const id of ["access-key","room-title","join-code","attendance-duration","activity-kind","activity-prompt","activity-options","activity-correct","activity-feedback","pdf-file"]){
    assert.ok(html.includes('for="'+id+'"')&&html.includes('id="'+id+'"'),id);
  }
  assert.match(html,/role="status"/);assert.match(html,/material acessível/);assert.match(css,/prefers-reduced-motion/);
});
