import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {qrMatrix} from "../public/qr.mjs";
test("QR Code de ingresso corresponde à matriz de referência independente v5-L, máscara 0",()=>{
  const m=qrMatrix("https://unciclass.aldemararaujocastro.workers.dev/?room=ABCDEFGH#student");
  assert.equal(m.length,37);assert.ok(m.every(row=>row.length===37&&row.every(v=>v===0||v===1)));
  assert.equal(createHash("sha256").update(m.map(row=>row.join("")).join("")).digest("hex"),"bd2e8afe10bbf4b0640f24dffabab84172cd1a159e6728d92af0764b08212518");
  assert.throws(()=>qrMatrix("z".repeat(107)));
});
