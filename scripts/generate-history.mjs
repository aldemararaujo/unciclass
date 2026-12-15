import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

const changelog=new URL("../CHANGELOG.md",import.meta.url);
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
export function generateHistory(markdown){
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
    <div><h1>Histórico das versões</h1><p>Acompanhe a evolução do UnciClass e as melhorias de cada publicação.</p></div>
  </div>
  <ol class="history-timeline" aria-label="Versões em ordem decrescente">
${entries}
  </ol>
  <p class="history-source">Registro técnico: <a class="history-link" href="https://github.com/aldemararaujo/unciclass/blob/main/CHANGELOG.md">CHANGELOG do projeto</a></p>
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
