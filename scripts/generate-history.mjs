import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

const changelog=new URL("../CHANGELOG.md",import.meta.url);
const roadmap=new URL("../docs/roadmap.md",import.meta.url);
const page=new URL("../public/historico.html",import.meta.url);
function escape(text){return text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");}
export function parseReleases(markdown){
  const releases=[];
  for(const line of markdown.trim().split(/\r?\n/)){
    if(!line.trim()||line==="# Histórico de versões")continue;
    const head=line.match(/^## (\d+\.\d+\.\d+) \| (.+), (\d{2})\/(\d{2})\/(\d{4})$/);
    if(head){
      const [,version,weekday,day,month,year]=head;
      releases.push({version,date:weekday+", "+day+"/"+month+"/"+year,iso:year+"-"+month+"-"+day,items:[]});
    }else if(line.startsWith("- ")&&releases.length){
      releases.at(-1).items.push(line.slice(2));
    }else throw Error("Formato de changelog não reconhecido: "+line);
  }
  if(!releases.length||releases.some(r=>!r.items.length))throw Error("Informe ao menos uma alteração por versão.");
  if(new Set(releases.map(r=>r.version)).size!==releases.length)throw Error("Versões duplicadas.");
  return releases;
}
export function parseRoadmap(markdown){
  const milestones=[],sections=[];
  const statuses={"Concluída":"done","Publicada":"done","Próxima etapa":"next","Planejada":"planned"};
  for(const raw of markdown.trim().split(/\r?\n/)){
    const line=raw.trim();
    if(!line||line==="# Roteiro de desenvolvimento"||line==="| Versão | Entregável | Situação |"||line==="|---|---|---|")continue;
    if(line.startsWith("|")){
      const [version,deliverable,status]=line.slice(1,-1).split("|").map(part=>part.trim());
      if(!/^\d+\.\d+\.\d+$/.test(version)||!deliverable||!Object.hasOwn(statuses,status))throw Error("Etapa de planejamento inválida: "+line);
      milestones.push({version,deliverable,status,kind:statuses[status]});
    }else if(line.startsWith("## ")){
      sections.push({title:line.slice(3),items:[]});
    }else if(line.startsWith("- ")&&sections.length){
      sections.at(-1).items.push(line.slice(2));
    }else throw Error("Formato de planejamento inválido: "+line);
  }
  if(!milestones.length||!sections.length||sections.some(s=>!s.items.length)||new Set(milestones.map(m=>m.version)).size!==milestones.length)throw Error("Planejamento incompleto ou duplicado.");
  if(milestones.filter(m=>m.kind==="next").length!==1)throw Error("Informe uma única próxima etapa.");
  return {milestones,sections};
}
function renderRoadmap(markdown){
  const {milestones,sections}=parseRoadmap(markdown);
  const rows=milestones.map(m=>'<li class="roadmap-row"><strong>v'+m.version+'</strong><span>'+escape(m.deliverable)+'</span><span class="roadmap-status '+m.kind+'">'+escape(m.status)+'</span></li>').join("\n");
  const details=sections.map((section,i)=>'<article class="roadmap-detail'+(i===0?' roadmap-priority':'')+'"><h3>'+escape(section.title)+'</h3><ul>'+section.items.map(item=>'<li>'+escape(item)+'</li>').join("")+'</ul></article>').join("\n");
  return '<section id="planejamento" aria-labelledby="roadmap-title" class="roadmap-section">\n<h2 id="roadmap-title">Roteiro de desenvolvimento</h2><p class="muted">Entregas realizadas e próximas etapas do projeto piloto.</p><ol class="roadmap-list" aria-label="Etapas planejadas e concluídas">'+rows+'</ol><div class="roadmap-details">'+details+'</div><p class="history-source">Planejamento técnico: <a class="history-link" href="https://github.com/aldemararaujo/unciclass/blob/main/docs/roadmap.md">Roteiro do projeto</a></p></section>';
}
export function generateHistory(markdown,roadmapMarkdown=readFileSync(roadmap,"utf8")){
  const releases=parseReleases(markdown),latest=releases[0];
  const entries=releases.map((release,i)=>{
    const items=release.items.map(item=>"<li>"+escape(item)+"</li>").join("\n          ");
    return '      <li class="release-card'+(i===0?" latest":"")+'"><article aria-labelledby="version-'+release.version+'">\n        <div class="release-head"><div class="release-version"><h2 id="version-'+release.version+'">Versão '+release.version+'</h2>'+(i===0?'<span class="tag">Mais recente</span>':'')+'</div><time datetime="'+release.iso+'">'+escape(release.date)+'</time></div>\n        <ul>\n          '+items+'\n        </ul>\n      </article></li>';
  }).join("\n");
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#153b43">
<title>Histórico das versões | UnciClass</title>
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="topbar">
  <a class="logo" href="/" aria-label="UnciClass, início"><span class="mark">U<span>C</span></span><span>UnciClass<small>Pesquisa em Ciências da Saúde</small></span></a>
  <a class="secondary history-back" href="/">Voltar ao início</a>
</header>
<main class="history-main">
  <div class="history-head">
    <div><h1>Histórico das versões</h1><p>Consulte o planejamento, as publicações realizadas e as melhorias de cada versão.</p></div>
  </div>
  <nav class="history-nav" aria-label="Seções do histórico"><a class="secondary" href="#planejamento">Planejamento</a><a class="secondary" href="#publicacoes">Versões publicadas</a></nav>
  ${renderRoadmap(roadmapMarkdown)}
  <section id="publicacoes" aria-labelledby="publications-title" class="publications-section">
  <h2 id="publications-title">Versões publicadas</h2>
  <ol class="history-timeline" aria-label="Versões em ordem decrescente">
${entries}
  </ol>
  <p class="history-source">Registro técnico: <a class="history-link" href="https://github.com/aldemararaujo/unciclass/blob/main/CHANGELOG.md">CHANGELOG do projeto</a></p>
  </section>
</main>
<footer class="app-footer">
  <div>UnciClass · Projeto piloto educacional</div>
  <div class="footer-meta"><span>Desenvolvimento: <strong>Aldemar Araujo</strong></span><span>Data da última atualização: <time datetime="${latest.iso}">${escape(latest.date)}</time></span><span>Versão: <strong>${latest.version}</strong></span><span>URL: <a class="history-link" href="https://bit.ly/unciclass" target="_blank" rel="noopener noreferrer">https://bit.ly/unciclass</a></span></div>
</footer>
</body>
</html>
`;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  writeFileSync(page,generateHistory(readFileSync(changelog,"utf8")),"utf8");
  console.log("Histórico de versões atualizado.");
}
