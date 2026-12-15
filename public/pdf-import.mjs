const MAX_FILE=10*1024*1024,MAX_PAGES=20,MAX_PAGE=220000,MAX_TOTAL=4000000;
function toBlob(canvas,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Não foi possível converter a página.")),"image/jpeg",quality));}
function encode(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=()=>reject(Error("Erro na leitura da página."));reader.readAsDataURL(blob);});}
export async function rasterizePDF(file,onProgress){
  if(!file||file.size<5||file.size>MAX_FILE)throw Error("Selecione um PDF de até 10 MB.");
  const signature=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());if(signature!=="%PDF-")throw Error("O arquivo não possui formato PDF válido.");
  const pdfjs=await import("/vendor/pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc="/vendor/pdfjs/pdf.worker.min.mjs";
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,enableXfa:false,useWasm:false,cMapUrl:"/vendor/pdfjs/cmaps/",cMapPacked:true,standardFontDataUrl:"/vendor/pdfjs/standard_fonts/",maxImageSize:16000000});
  let doc;
  try{
    doc=await task.promise;
    if(doc.numPages<1||doc.numPages>MAX_PAGES)throw Error("O PDF deve conter de 1 a 20 páginas.");
    const pages=[];let total=0;
    for(let n=1;n<=doc.numPages;n++){
      onProgress?.(n,doc.numPages);
      const page=await doc.getPage(n),base=page.getViewport({scale:1});
      if(!Number.isFinite(base.width)||!Number.isFinite(base.height)||base.width<=0||base.height<=0)throw Error("Dimensão de página inválida.");
      const viewport=page.getViewport({scale:Math.min(2,1400/Math.max(base.width,base.height))});
      const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.floor(viewport.width));canvas.height=Math.max(1,Math.floor(viewport.height));
      try{
        await page.render({canvas,canvasContext:canvas.getContext("2d",{alpha:false}),viewport,background:"#fff"}).promise;
        let blob;for(const quality of [.82,.65,.48,.32]){blob=await toBlob(canvas,quality);if(blob.size<=MAX_PAGE)break;}
        if(blob.size>MAX_PAGE)throw Error("Página muito complexa. Simplifique o PDF e tente novamente.");
        total+=blob.size;if(total>MAX_TOTAL)throw Error("As páginas excedem 4 MB. Reduza o PDF.");
        pages.push(await encode(blob));
      }finally{canvas.width=canvas.height=1;page.cleanup();}
    }
    return pages;
  }catch(e){if(e?.name==="PasswordException")throw Error("PDF protegido por senha não é aceito.");throw e;}
  finally{await task.destroy();}
}
