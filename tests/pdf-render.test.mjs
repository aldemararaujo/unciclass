import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createCanvas,DOMMatrix,ImageData,Path2D} from "@napi-rs/canvas";
Object.assign(globalThis,{DOMMatrix,ImageData,Path2D});
test("PDF fictício real: leitura de três páginas e rasterização em JPEG dentro da cota",async()=>{
  const {getDocument}=await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf=await getDocument({data:new Uint8Array(await readFile(new URL("../public/exemplo-ficticio.pdf",import.meta.url))),isEvalSupported:false,enableXfa:false,useWasm:false,standardFontDataUrl:fileURLToPath(new URL("../node_modules/pdfjs-dist/standard_fonts/",import.meta.url))}).promise;
  try{
    assert.equal(pdf.numPages,3);let total=0;
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i),viewport=page.getViewport({scale:1}),canvas=createCanvas(viewport.width,viewport.height);
      await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
      const bytes=canvas.toBuffer("image/jpeg");assert.equal(bytes[0],255);assert.equal(bytes[1],216);assert.ok(bytes.length<220000);total+=bytes.length;
    }
    assert.ok(total<4000000);
  }finally{await pdf.destroy();}
});
