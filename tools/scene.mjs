// Turns photos/<scene>.jpg into assets/film/<scene>.js: estimates depth, then packs the photo in two layers the camera can move through.
// Usage: npm run scene -- living kitchen
import fs from 'fs'; import sharp from 'sharp'; import { pipeline, RawImage } from '@huggingface/transformers'; import { fileURLToPath } from 'url';
const ROOT=fileURLToPath(new URL('..',import.meta.url)), SRC=ROOT+'photos/';
const OUT=ROOT+'assets/film/'; for(const d of ['','phone/','small/']) fs.mkdirSync(OUT+d,{recursive:true});
// how many times further away the background is than the foreground; lower means a gentler camera move
const FAR={hall:5,living:5,lounge:5,kitchen:5,island:4,bedroom:5,suite:5,dressing:4,walkin:4,salon:5};
// optional crop: left, top, right, bottom as fractions
const CROP={};
const GW=384; const lerp=(a,b,t)=>a+(b-a)*t;
const est=await pipeline('depth-estimation','onnx-community/depth-anything-v2-small',{dtype:'fp32'}); est.processor.image_processor.size={width:924,height:924};
async function load(n){ const d=(await est(await RawImage.read(SRC+n+'.jpg'))).predicted_depth,[h,w]=d.dims.slice(-2); return {w,h,d:new Float32Array(d.data)}; }
const bil=(d,w,h,x,y)=>{x=Math.max(0,Math.min(w-1.001,x));y=Math.max(0,Math.min(h-1.001,y));const i=x|0,j=y|0,u=x-i,v=y-j,o=j*w+i;return lerp(lerp(d[o],d[o+1],u),lerp(d[o+w],d[o+w+1],u),v)};
async function build(n,warp){
  const im=sharp(SRC+n+'.jpg'), m=await im.metadata(), c=CROP[n]||[0,0,1,1]; let buf;
  const L=Math.round(m.width*c[0]),T=Math.round(m.height*c[1]),cw=Math.round(m.width*(c[2]-c[0])),chh=Math.round(m.height*(c[3]-c[1]));
  let W=Math.min(2048,cw),H=Math.round(W*chh/cw); let rgb=await sharp(SRC+n+'.jpg').extract({left:L,top:T,width:cw,height:chh}).resize(W,H).removeAlpha().raw().toBuffer();
  const dm=await load(n); let D=(u,v)=>bil(dm.d,dm.w,dm.h,(c[0]+u*(c[2]-c[0]))*dm.w-.5,(c[1]+v*(c[3]-c[1]))*dm.h-.5);
  if(warp){ const o=Buffer.alloc(rgb.length); for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const [u,v]=warp((x+.5)/W,(y+.5)/H); const X=Math.max(0,Math.min(W-1.01,u*W-.5)),Y=Math.max(0,Math.min(H-1.01,v*H-.5)),i=X|0,j=Y|0,a=X-i,b=Y-j; for(let e=0;e<3;e++){const q=(j*W+i)*3+e;o[(y*W+x)*3+e]=lerp(lerp(rgb[q],rgb[q+3],a),lerp(rgb[q+W*3],rgb[q+W*3+3],a),b);} } rgb=o; const D0=D; D=(u,v)=>{const q=warp(u,v);return D0(q[0],q[1])}; }
  const GH=Math.round(GW*H/W), N=GW*GH, z=new Float32Array(N); for(let j=0;j<GH;j++)for(let i=0;i<GW;i++) z[j*GW+i]=D((i)/(GW-1),(j)/(GH-1));
  const so=Float32Array.from(z).sort(), lo=so[N*.01|0], hi=so[N*.985|0], k=1/FAR[n]; const disp=z.map(v=>Math.max(k,Math.min(1.25,k+(1-k)*(v-lo)/(hi-lo))));
  // background layer: near-side pixels beside a depth jump take colour and depth from the far side
  const R=9, w2=GW*2,h2=Math.round(w2*H/W); const small=await sharp(rgb,{raw:{width:W,height:H,channels:3}}).resize(w2,h2).raw().toBuffer();
  const d2=new Float32Array(w2*h2); for(let j=0;j<h2;j++)for(let i=0;i<w2;i++) d2[j*w2+i]=bil(disp,GW,GH,i/(w2-1)*(GW-1),j/(h2-1)*(GH-1));
  const minf=(a,r)=>{ const t=new Float32Array(a.length),o=new Float32Array(a.length); for(let j=0;j<h2;j++)for(let i=0;i<w2;i++){let m=9;for(let q=Math.max(0,i-r);q<=Math.min(w2-1,i+r);q++)m=Math.min(m,a[j*w2+q]);t[j*w2+i]=m} for(let i=0;i<w2;i++)for(let j=0;j<h2;j++){let m=9;for(let q=Math.max(0,j-r);q<=Math.min(h2-1,j+r);q++)m=Math.min(m,t[q*w2+i]);o[j*w2+i]=m} return o;};
  const far=minf(d2,R*2), hole=new Uint8Array(w2*h2); for(let i=0;i<hole.length;i++) hole[i]=d2[i]>far[i]*1.22+.012?1:0;
  // push-pull fill, far pixels only
  let lv=[]; { const c0=new Float32Array(w2*h2*5); for(let i=0;i<w2*h2;i++) if(!hole[i]){ c0[i*5]=small[i*3];c0[i*5+1]=small[i*3+1];c0[i*5+2]=small[i*3+2];c0[i*5+3]=d2[i];c0[i*5+4]=1;} lv.push({w:w2,h:h2,c:c0}); }
  while(lv.at(-1).w>4){ const a=lv.at(-1),w=a.w+1>>1,h=a.h+1>>1,c1=new Float32Array(w*h*5); for(let j=0;j<h;j++)for(let i=0;i<w;i++){ let ws=0; const o=(j*w+i)*5; let dm=9; for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){const X=i*2+x,Y=j*2+y;if(X<a.w&&Y<a.h){const q=(Y*a.w+X)*5;if(a.c[q+4]>0)dm=Math.min(dm,a.c[q+3]);}} for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){const X=i*2+x,Y=j*2+y;if(X<a.w&&Y<a.h){const q=(Y*a.w+X)*5;let g=a.c[q+4];if(!g)continue;if(a.c[q+3]>dm*1.25+.01)g*=.03;ws+=g;for(let e=0;e<4;e++)c1[o+e]+=a.c[q+e]*g;}} if(ws){for(let e=0;e<4;e++)c1[o+e]/=ws;c1[o+4]=Math.min(1,ws);} } lv.push({w,h,c:c1}); }
  for(let l=lv.length-2;l>=0;l--){ const a=lv[l],b=lv[l+1]; for(let j=0;j<a.h;j++)for(let i=0;i<a.w;i++){ const o=(j*a.w+i)*5,g=a.c[o+4]; if(g>=1)continue; const X=Math.max(0,Math.min(b.w-1.001,(i-.5)/2)),Y=Math.max(0,Math.min(b.h-1.001,(j-.5)/2)),x=X|0,y=Y|0,u=X-x,v=Y-y; for(let e=0;e<4;e++){ const f=(p,q)=>b.c[(Math.min(b.h-1,y+q)*b.w+Math.min(b.w-1,x+p))*5+e]; const t=lerp(lerp(f(0,0),f(1,0),u),lerp(f(0,1),f(1,1),u),v); a.c[o+e]=a.c[o+e]*g+t*(1-g);} a.c[o+4]=1; } }
  const F=lv[0].c, back=Buffer.alloc(w2*h2*3); for(let i=0;i<w2*h2;i++)for(let e=0;e<3;e++) back[i*3+e]=Math.max(0,Math.min(255,F[i*5+e]+(hole[i]?(Math.random()-.5)*5:0)));
  // depth PNG: front in the top half, back in the bottom half, 16 bit across two channels
  const pk=Buffer.alloc(GW*GH*2*3); for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){ const X=Math.min(w2-1,Math.round(i/(GW-1)*(w2-1))),Y=Math.min(h2-1,Math.round(j/(GH-1)*(h2-1))); const put=(r,v)=>{const q=Math.round(Math.min(1,v/1.25)*4095),o=((r*GH+j)*GW+i)*3;pk[o]=q>>4;pk[o+1]=(q&15)<<4;}; put(0,disp[j*GW+i]); put(1,Math.min(F[(Y*w2+X)*5+3],disp[j*GW+i])*.985); }
  const uri=(t,b)=>`data:image/${t};base64,`+b.toString('base64');
  // full size, a lighter one for phones, and a tiny one shown until the real one has loaded
  const pic=(b,w,h,to,q)=>sharp(b,{raw:{width:w,height:h,channels:3}}).resize(to).jpeg({quality:q,mozjpeg:true}).toBuffer(), dp=await sharp(pk,{raw:{width:GW,height:GH*2,channels:3}}).png({compressionLevel:9}).toBuffer();
  const save=async(dir,to,q,bw)=>{ const c=await pic(rgb,W,H,to,q),b=await pic(back,w2,h2,bw,68); fs.writeFileSync(OUT+dir+n+'.js',`(window.__film=window.__film||{})[${JSON.stringify(n)}]=${JSON.stringify({w:W,h:H,gw:GW,gh:GH,c:uri('jpeg',c),b:uri('jpeg',b),d:uri('png',dp)})};`); return c.length+b.length+dp.length>>10; };
  const big=await save('',W,82,w2), phone=await save('phone/',1400,78,640), s=await pic(rgb,W,H,560,58); fs.writeFileSync(OUT+'small/'+n+'.js',`(window.__small=window.__small||{})[${JSON.stringify(n)}]=${JSON.stringify({w:W,h:H,c:uri('jpeg',s)})};`);
  console.log(n,W,H,'full',big,'phone',phone,'small',s.length>>10,'KB');
}
const names=process.argv.slice(2), bad=names.filter(n=>!FAR[n]||!fs.existsSync(SRC+n+'.jpg'));
if(!names.length||bad.length){ console.log('Name one or more scenes that have a photo in photos/: '+Object.keys(FAR).join(', ')); process.exit(1); }
for(const n of names) await build(n);
