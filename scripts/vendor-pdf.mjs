import {cp,mkdir} from "node:fs/promises";
const root=new URL("../node_modules/pdfjs-dist/",import.meta.url),target=new URL("../public/vendor/pdfjs/",import.meta.url);
await mkdir(target,{recursive:true});
for(const file of ["build/pdf.min.mjs","build/pdf.worker.min.mjs","cmaps","standard_fonts","wasm","LICENSE"]){
  await cp(new URL(file,root),new URL(file.split("/").at(-1),target),{recursive:true});
}
