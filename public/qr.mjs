// QR Model 2, version 5-L, byte mode, one Reed-Solomon block (108 data + 26 ECC).
// Fixed capacity fits the production join URL. No external QR service receives room codes.
const SIZE=37,DATA=108,ECC=26;
function mul(a,b){let r=0;while(b){if(b&1)r^=a;b>>=1;a=(a<<1)^((a&128)?0x11d:0);}return r;}
function parity(data){
  let poly=[1],root=1;
  for(let i=0;i<ECC;i++){
    const next=Array(poly.length+1).fill(0);
    for(let j=0;j<poly.length;j++){next[j]^=poly[j];next[j+1]^=mul(poly[j],root);}
    poly=next;root=mul(root,2);
  }
  const rem=[...data,...Array(ECC).fill(0)];
  for(let i=0;i<data.length;i++){const lead=rem[i];for(let j=0;j<poly.length;j++)rem[i+j]^=mul(poly[j],lead);}
  return rem.slice(data.length);
}
export function qrMatrix(text){
  const bytes=new TextEncoder().encode(text);
  if(bytes.length>106)throw Error("Link longo demais para o QR Code integrado.");
  const bits=[],append=(n,count)=>{for(let i=count-1;i>=0;i--)bits.push((n>>>i)&1);};
  append(4,4);append(bytes.length,8);for(const byte of bytes)append(byte,8);
  append(0,Math.min(4,DATA*8-bits.length));while(bits.length%8)bits.push(0);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));
  for(let i=0;data.length<DATA;i++)data.push(i%2?0x11:0xec);
  const encoded=[...data,...parity(data)],m=Array.from({length:SIZE},()=>Array(SIZE).fill(null));
  const set=(x,y,value)=>{if(x>=0&&y>=0&&x<SIZE&&y<SIZE)m[y][x]=Number(value);};
  for(let i=0;i<SIZE;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
  for(const [cx,cy] of [[3,3],[SIZE-4,3],[3,SIZE-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);
  }
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(30+dx,30+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
  const format=0x77c4,bit=i=>(format>>>i)&1;
  for(let i=0;i<=5;i++)set(8,i,bit(i));
  set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
  for(let i=9;i<15;i++)set(14-i,8,bit(i));
  for(let i=0;i<8;i++)set(SIZE-1-i,8,bit(i));
  for(let i=8;i<15;i++)set(8,SIZE-15+i,bit(i));
  set(8,SIZE-8,1);
  let index=0;
  for(let right=SIZE-1;right>=1;right-=2){
    if(right===6)right=5;
    for(let vert=0;vert<SIZE;vert++){
      const y=((right+1)&2)===0?SIZE-1-vert:vert;
      for(let j=0;j<2;j++){
        const x=right-j;if(m[y][x]!==null)continue;
        const value=index<encoded.length*8?(encoded[index>>>3]>>>(7-index%8))&1:0;
        set(x,y,value^Number((x+y)%2===0));index++;
      }
    }
  }
  if(index!==1079)throw Error("Estrutura QR inválida.");
  return m;
}
export function drawQR(canvas,text){
  const m=qrMatrix(text),scale=5,quiet=4,size=(m.length+quiet*2)*scale;
  canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,size,size);
  ctx.fillStyle="#000";for(let y=0;y<m.length;y++)for(let x=0;x<m.length;x++)if(m[y][x])ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);
}
