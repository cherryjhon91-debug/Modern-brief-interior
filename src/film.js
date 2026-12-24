// Plays photographs as scenes a camera can move through. Each still carries a depth map, so it is
// rebuilt as real geometry with a second, filled-in layer behind it for whatever the move uncovers.
import * as THREE from 'three';

// Camera moves. Units: 1 = distance to the nearest thing in shot. a/b = [right, up, forward], pan = [yaw, pitch] in radians.
// tilt = crane from/to, side = slide from/to: how far across the uncropped photo the frame sits, -1..1 (up and right are positive).
// focus = [near, far] pull in distance, light = where light enters the frame, exp = exposure, dust = motes in the light.
// Every room starts slightly close and pulls back until the whole width of the photo is in frame (zoom 1.04).
export const SCENES = [
  { id: 'hall', a: [-0.02, 0, 0], b: [0.02, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.96, -.7], side: [.1, .1], focus: [2, 2], light: [.95, .3], exp: 1.12, warm: .1, dust: 0.25, zoom: [1.04, 1.04] },
  { id: 'living', a: [0.03, 0, 0.12], b: [-0.03, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.7, -.5], side: [-.75, .5], focus: [2, 2], light: [.4, .15], exp: 1.1, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'lounge', a: [-0.03, 0, 0.12], b: [0.03, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.35, -.5], side: [.7, -.3], focus: [2, 2], light: [.85, .12], exp: 1.15, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'kitchen', a: [0.03, 0, 0.12], b: [-0.03, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.3, -.4], side: [-.85, .3], focus: [2, 2], light: [.15, .4], exp: 1.14, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'island', a: [-0.03, 0, 0.12], b: [0.03, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [0, 0], side: [-.4, .4], focus: [2, 2], light: [.5, .3], exp: 1.12, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'bedroom', a: [0.02, 0, 0.12], b: [-0.02, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.6, -.3], side: [-.5, .2], focus: [2, 2], light: [.45, .2], exp: 1.2, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'suite', a: [-0.03, 0, 0.12], b: [0.03, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.3, -.3], side: [-.5, .7], focus: [2, 2], light: [.12, .45], exp: 1.16, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'dressing', a: [0.02, 0, 0.08], b: [-0.02, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [0, 0], side: [-.4, .3], focus: [2, 2], light: [.6, .6], exp: 1.2, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'walkin', a: [0.012, 0, 0.1], b: [-0.012, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.7, -.6], side: [-.15, .15], focus: [2, 2], light: [.5, .3], exp: 1.18, warm: .1, dust: 0, zoom: [.96, 1.04] },
  { id: 'salon', a: [.03, 0, .12], b: [-.02, 0, 0], pa: [0, 0], pb: [0, 0], tilt: [.6, 0], side: [.6, .1], focus: [3, 3], light: [.57, .2], exp: 1, warm: 0, dust: 0, zoom: [.88, 1.04], lamps: [[.875, .675], [.57, .19]] },
];
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const FOV = Math.tan(27 * Math.PI / 180);

const VERT = `precision highp float; uniform sampler2D tD; uniform vec2 grid; uniform float asp; varying vec2 vUv; varying float vZ, vD;
  void main(){ vUv=position.xy; float z=1./textureLod(tD,(position.xy*(grid-1.)+.5)/grid,0.).r; vec2 q=vec2((vUv.x-.5)*asp,.5-vUv.y)*2.*${FOV.toFixed(5)};
    vec2 e=step(.4999,abs(vUv-.5)); q*=1.+e*.5; // stretch the border outward so a move never shows an edge
    vZ=z; vec4 v=viewMatrix*vec4(q*z,-z,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`;
const FRAG = `precision highp float; uniform sampler2D tC, tD; uniform vec2 grid; uniform vec3 move; uniform float back, asp, focus, soft; varying vec2 vUv; varying float vZ, vD;
  void main(){ float a=1.; if(back<.5){ // how far this move stretches the surface here, from the exact derivative of the projection
      vec2 s=vec2(asp,-1.)*2.*${FOV.toFixed(5)}, p=(vUv-.5)*s, o=1./grid, u=(vUv*(grid-1.)+.5)/grid; float d=texture2D(tD,u).r;
      vec2 g=vec2(texture2D(tD,u+vec2(o.x,0.)).r-texture2D(tD,u-vec2(o.x,0.)).r,texture2D(tD,u+vec2(0.,o.y)).r-texture2D(tD,u-vec2(0.,o.y)).r)/(2.*o*s);
      float S=1.+dot(g,move.z*p-move.xy)/max(.15,1.-move.z*d); vec2 e=min(vUv,1.-vUv); a=max(1.-smoothstep(1.35,2.1,S),1.-step(.004,min(e.x,e.y))); if(a<.02) discard; }
    float coc=clamp(abs(1./vD-1./focus)*soft,0.,2.6); vec3 c=texture2D(tC,vUv,coc-.35).rgb; gl_FragColor=vec4(c,a); }`;
const POST = `precision highp float; varying vec2 vUv; uniform sampler2D tA,tB,gA,gB; uniform vec2 res; uniform float time,cut,night,push,expA,expB,warmA,warmB,fade,litA,litB,open,dust; uniform vec2 lightA,lightB; uniform vec4 lamps;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
  float L(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
  // dust drifting through the light
  float motes(vec2 u){ float s=0.; for(int i=0;i<3;i++){ float k=float(i); vec2 p=u*vec2(res.x/res.y,1.)*(5.+k*4.)+vec2(time*.05*(k+1.),-time*.035)+k*7.3, c=floor(p); float r=h(c+k*17.); vec2 o=vec2(h(c+3.1),h(c+7.7))*.6+.2+.12*sin(time*vec2(.4,.31)+r*6.28); s+=step(.66,r)*smoothstep(.034+.02*r,0.,length(fract(p)-o))*(.45+.55*sin(time*.6+r*40.)); } return max(s,0.); }
  // lens blur of radius s (fraction of frame height): used to pull focus from one scene into the next
  vec3 zoom(sampler2D t,vec2 u,float s){ vec3 c=texture2D(t,u).rgb; if(s<.0015) return c; float r=s*res.y, l=max(0.,log2(r*.5)), a=h(gl_FragCoord.xy)*6.283; c=vec3(0.); float w=0.; for(int i=0;i<8;i++){ float k=(float(i)+.5)/8.; vec2 d=vec2(cos(a),sin(a))*sqrt(k)*r/res; a+=2.39996; vec3 q=textureLod(t,u+d,l).rgb; float b=1.+3.*smoothstep(.6,1.,L(q)); c+=q*b; w+=b; } return c/w; }
  vec3 look(sampler2D t,vec3 gl,vec2 u,float s,float e,float w,vec2 lp){ vec3 c=zoom(t,u,s)+gl*.2; c*=e; vec2 d=(u-vec2(lp.x,1.-lp.y))*vec2(res.x/res.y,1.); float g=exp(-dot(d,d)*1.5);
    c*=mix(1.,.9+.2*g,w>0.?1.:.0); c*=mix(vec3(1.),vec3(1.08,.985,.93),w*(.35+g)); c+=vec3(1.,.62,.3)*g*g*.13*w*(.88+.12*sin(time*.5)); return c; }
  // the room before and after its lights come on: first the table lamp, then the chandelier, spreading to every wall
  vec3 evening(sampler2D t,sampler2D g,vec2 u,float n,float s){ vec3 k=zoom(t,u,s); float l=L(k), asp=res.x/res.y; vec2 r=vec2(asp,1.); float d1=length((u-lamps.xy)*r), d2=length((u-lamps.zw)*r);
    float a=smoothstep(.06,.2,n)*exp(-d1*d1*9.)*.8, b=smoothstep(0.,.3,(n-.34)*3.4-d2)*smoothstep(.34,.6,n); float on=max(a,b), flash=exp(-pow((n-.44)*16.,2.));
    vec3 off=mix(vec3(l),k,.25)*vec3(.13,.155,.21)+vec3(.0,.006,.016)*smoothstep(.0,.1,l)+max(0.,k.b*1.12-k.r*.92)*vec3(.35,.5,.8);
    return mix(off,k*vec3(.98,1.05,1.14),on)+texture2D(g,u).rgb*on*(.8+flash*1.4)+vec3(1.,.7,.36)*exp(-d2*d2*5.)*flash*.16; }
  void main(){ vec2 u=vUv; vec3 A;
    if(litA>.5) A=evening(tA,gA,u,night,0.);
    else { A=look(tA,texture2D(gA,u).rgb,u,push*push*.045+(1.-open)*(1.-open)*.075,expA*(1.+push*.5)*mix(.12,1.,open),warmA,lightA);
      if(dust>0.){ vec2 d=(u-vec2(lightA.x,1.-lightA.y))*vec2(res.x/res.y,1.); A+=vec3(1.,.84,.6)*motes(u)*dust*(1.-cut)*(.12+.5*exp(-dot(d,d)*1.6)); } }
    if(cut>0.){ vec2 v=(u-.5)*(1.-.04*(1.-cut))+.5; float s=(1.-cut)*(1.-cut)*.05; vec3 B=litB>.5?evening(tB,gB,v,0.,s):look(tB,texture2D(gB,u).rgb,v,s,expB,warmB,lightB); // light itself carries the cut: bright areas give way first
      float m=smoothstep(0.,.7,cut*1.6-.3-.3*(1.-exp(-2.*dot(u-vec2(lightA.x,1.-lightA.y),u-vec2(lightA.x,1.-lightA.y))))-.3*n2(u*2.+7.)+.15); A=mix(A,B,m)+vec3(1.,.72,.42)*.16*sin(cut*3.14159)*(1.-abs(m*2.-1.)); }
    vec2 q=u-.5; A*=1.-smoothstep(.1,.72,dot(q,q)*1.7)*.26;
    float l=L(A); A=mix(vec3(l),A,.94); A=mix(A,A*vec3(1.03,.97,.91),(1.-smoothstep(0.,.3,l))*.8); A=mix(A,A*vec3(1.05,.985,.95),smoothstep(.22,.8,l)*.7); // espresso shadows, brass highlights
    A=A/(1.+max(vec3(0.),A-.72)*.9); A=pow(max(A,0.),vec3(1./2.2)); A=mix(A,A*A*(3.-2.*A),.4); A=A*vec3(.99,.985,.975)+vec3(.006,.004,.003);
    float g=h(gl_FragCoord.xy+fract(time*7.3)*311.)+h(gl_FragCoord.yx+fract(time*3.1)*173.)-1.; A+=g*.014*(1.-L(A)*.6); gl_FragColor=vec4(A*fade,1.); }`;

const GLOW = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 res,light; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ float l=3.+float(i)*1.2; vec2 o=exp2(l)*.6/res; for(int k=0;k<4;k++){ vec2 d=vec2(k<2?-1.:1.,(k==0||k==2)?-1.:1.); c+=max(textureLod(t,vUv+d*o,l).rgb-.5,0.)*vec3(1.,.82,.62); } } c/=16.;
    // shafts: brightness smeared away from the light source. Streaks: what a widescreen lens does to a lamp.
    float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5); vec3 s=vec3(0.),k=vec3(0.); for(int i=0;i<10;i++){ float f=(float(i)+j)/10.; s+=max(textureLod(t,mix(vUv,light,f*.7),4.).rgb-.62,0.)*(1.-f*.6); float x=(f*2.-1.)*.24; k+=max(textureLod(t,vUv+vec2(x,0.),2.5).rgb-.8,0.)*exp(-abs(x)*13.); }
    c+=s/10.*vec3(1.,.8,.52)*.5+k/10.*vec3(1.,.86,.66)*.75; gl_FragColor=vec4(c,1.); }`;

export async function createFilm(canvas, { base = 'assets/film/', still = false } = {}) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); if (!R.capabilities.isWebGL2) throw new Error('WebGL2 needed');
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false;
  // graphics built into a laptop's processor: use the lighter photos and fewer pixels from the start, so nothing pauses
  const gx = R.getContext(), chip = String(gx.getParameter(gx.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gx.RENDERER)), modest = /Intel(?!.*Arc)|Radeon(\(TM\)| )*(Vega \d+ )?Graphics|SwiftShader|Basic Render|llvmpipe/i.test(chip);
  const phone = innerWidth <= 860, light = phone || modest, dpr = Math.min(devicePixelRatio || 1, phone ? 2 : 1.5, Math.sqrt((phone ? .8e6 : modest ? .6e6 : 1.35e6) / Math.max(1, (canvas.clientWidth || innerWidth) * (canvas.clientHeight || innerHeight)))); let scale = dpr, W = 1, H = 1, step = 1;
  const store = {}, small = {}, wait = {}, cam = new THREE.PerspectiveCamera(50, 1, .05, 200);
  const plane = (w, h) => new THREE.PlaneGeometry(1, 1, w, h).translate(.5, .5, 0), fine = plane(light ? 144 : 224, light ? 110 : 150), coarse = plane(64, 44), flat = plane(1, 1);
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error('Could not load ' + src)); }; document.head.append(s); });
  const nextFrame = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  // unpack pictures away from the main thread, so scrolling never waits for them
  const img = async src => { const s = atob(src.slice(src.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return createImageBitmap(new Blob([a], { type: src.slice(5, src.indexOf(';')) }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const colour = { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2, flipY: false };
  const tex = i => { const t = new THREE.Texture(i); Object.assign(t, colour); t.needsUpdate = true; R.initTexture(t); i.close?.(); return t; };
  const depthTex = (a, w, h) => { const t = new THREE.DataTexture(a, w, h, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; R.initTexture(t); return t; };
  const layer = (f, t, d, geo, back) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: !back, uniforms: { tD: { value: d }, tC: { value: t }, grid: { value: new THREE.Vector2(d.image.width, d.image.height) }, back: { value: back }, asp: { value: f.w / f.h }, move: { value: new THREE.Vector3() }, focus: { value: 2 }, soft: { value: 3 } } })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.m = m.material; return s; };
  // a tiny flat version of every room, there from the start: whatever the visitor jumps to, the right room is on screen
  async function preload() { const even = depthTex(new Uint16Array(4).fill(THREE.DataUtils.toHalfFloat(.4)), 2, 2); await Promise.all(SCENES.map(async ({ id }) => { await script(base + 'small/' + id + '.js'); const f = window.__small[id]; small[id] = { asp: f.w / f.h, rear: layer(f, tex(await img(f.c)), even, flat, 1) }; delete window.__small[id]; })); }
  function load(id) {
    return (wait[id] ||= (async () => {
      await script(base + (light ? 'phone/' : '') + id + '.js');
      const f = window.__film[id]; delete window.__film[id]; const n = f.gw * f.gh, c = await img(f.c); await nextFrame(); const b = await img(f.b), d = await img(f.d); await nextFrame();
      const cv = document.createElement('canvas'); cv.width = f.gw; cv.height = f.gh * 2; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(d, 0, 0); d.close(); const px = cx.getImageData(0, 0, f.gw, f.gh * 2).data, half = halves();
      const depth = [0, 1].map(k => { const a = new Uint16Array(n); for (let i = 0; i < n; i++) { const o = (k * n + i) * 4; a[i] = half[px[o] * 16 + (px[o + 1] >> 4)]; } return depthTex(a, f.gw, f.gh); }); await nextFrame();
      const tC = tex(c); await nextFrame(); const tB = tex(b); store[id] = { asp: f.w / f.h, front: layer(f, tC, depth[0], fine, 0), rear: layer(f, tB, depth[1], coarse, 1), junk: [tC, tB, ...depth] };
    })().catch(e => { delete wait[id]; throw e; }));
  }
  let table; const halves = () => table ||= Uint16Array.from({ length: 4096 }, (_, q) => THREE.DataUtils.toHalfFloat(Math.max(.02, q / 4095 * 1.25)));
  function drop(id) { const s = store[id]; if (!s) return; delete store[id]; delete wait[id]; s.junk.forEach(t => t.dispose()); s.front.m.dispose(); s.rear.m.dispose(); }
  // keep the rooms around the visitor ready, nearest first, and let go of distant ones
  let busy = false; async function tend(i) {
    if (busy) return; const near = SCENES.map((s, k) => [s.id, k < i ? (i - k) * 1.6 : k - i]).sort((a, b) => a[1] - b[1]).map(a => a[0]), keep = near.slice(0, phone ? 4 : 5), want = keep.find(id => !store[id]);
    for (const id in store) if (!keep.includes(id) && Object.keys(store).length > keep.length) { drop(id); break; }
    if (want) { busy = true; try { await load(want); await new Promise(r => setTimeout(r, 200)); } catch (e) { console.warn(e.message); await new Promise(r => setTimeout(r, 2000)); } busy = false; }
  }
  const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 }), A = rt(), B = rt(), gA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), gB = gA.clone();
  const post = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: light ? POST.replace('i<8;', 'i<5;').replace('+.5)/8.', '+.5)/5.') : POST, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(['time', 'cut', 'night', 'push', 'expA', 'expB', 'warmA', 'warmB', 'litA', 'litB', 'dust'].map(k => [k, { value: 0 }]).concat([['fade', { value: 1 }], ['open', { value: 1 }], ['tA', { value: A.texture }], ['lamps', { value: new THREE.Vector4() }], ['tB', { value: B.texture }], ['gA', { value: gA.texture }], ['gB', { value: gB.texture }], ['res', { value: new THREE.Vector2() }], ['lightA', { value: new THREE.Vector2() }], ['lightB', { value: new THREE.Vector2() }]])) });
  const glow = new THREE.ShaderMaterial({ vertexShader: post.vertexShader, fragmentShader: GLOW, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, light: { value: new THREE.Vector2() }, res: { value: post.uniforms.res.value } } });
  const bloom = (s, d, l) => { glow.uniforms.t.value = s.texture; glow.uniforms.light.value.set(l.x, 1 - l.y); tri.material = glow; R.setRenderTarget(d); R.render(ps, pc); tri.material = post; };
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), post); tri.frustumCulled = false; const ps = new THREE.Scene(); ps.add(tri); const pc = new THREE.Camera(), U = post.uniforms;
  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; const nw = Math.round(w * scale), nh = Math.round(h * scale); if (nw === W && nh === H) return; W = nw; H = nh; R.setSize(W, H, false); for (const t of [A, B]) t.setSize(W, H); for (const t of [gA, gB]) t.setSize(W >> 2, H >> 2); U.res.value.set(W, H); }
  resize(); addEventListener('resize', resize);

  const view = { mx: 0, my: 0, yaw: 0, fade: 1, open: 1 }; let time = 0, last = performance.now(), slow = 0, seen = 0, quick = 0, raised = 0; const born = last + 5200;
  // t runs from about -.15 (arriving) to 1 (leaving)
  function shoot(id, s, t, target) {
    const f = store[id] || small[id]; if (!f) return false; const pull = ss(-.16, .36, t), e = clamp((t + .18) / 1.18), va = W / H, narrow = va < 1 ? .55 : 1;
    const ty = FOV * Math.min(1, f.asp / va) * .93 * mix(...s.zoom, pull); cam.fov = Math.atan(ty) * 360 / Math.PI; cam.aspect = va; cam.updateProjectionMatrix();
    // slide the frame over the photo like a shift lens, so uprights stay upright while the camera cranes
    const oy = mix(...s.tilt, e) * Math.max(0, FOV - ty * 1.02) * .94, ox = mix(...s.side, e) * Math.max(0, FOV * f.asp - ty * va * 1.02) * .94, P = cam.projectionMatrix; P.elements[8] = ox / (ty * va); P.elements[9] = oy / ty; cam.projectionMatrixInverse.copy(P).invert();
    if (s.lamps) U.lamps.value.set(...s.lamps.flatMap(([x, y]) => [((x - .5) * f.asp * 2 * FOV - ox) / (ty * va) / 2 + .5, ((.5 - y) * 2 * FOV - oy) / ty / 2 + .5]));
    const p = i => mix(s.a[i], s.b[i], e), sw = s.sway || 1, hand = still ? 0 : sw;
    cam.position.set((p(0) + view.mx * .07 * sw) * narrow + hand * (Math.sin(time * .31) * .014 + Math.sin(time * .83) * .004), p(1) - view.my * .035 * sw + hand * Math.sin(time * .43) * .009, -mix(s.a[2], s.b[2], pull)); 
    cam.rotation.set(mix(s.pa[1], s.pb[1], e) + hand * Math.sin(time * .37) * .0018, mix(s.pa[0], s.pb[0], e) + view.yaw - view.mx * .012, hand * Math.sin(time * .29) * .0016, 'YXZ'); cam.updateMatrixWorld();
    const focus = mix(s.focus[0], s.focus[1], ss(.0, .38, t));
    for (const l of f.front ? [f.rear, f.front] : [f.rear]) { l.m.uniforms.move.value.set(cam.position.x, cam.position.y, -cam.position.z); l.m.uniforms.focus.value = focus; l.m.uniforms.soft.value = still ? 0 : .35; }
    R.setRenderTarget(target); R.setClearColor(0, 1); R.clear(); R.render(f.rear, cam); if (f.front) { R.clearDepth(); R.render(f.front, cam); } return true;
  }
  let shown = SCENES[0];
  function frame(now, i, t, forced) {
    const dt = Math.min(.1, (now - last) / 1e3); last = now; if (!still) time += dt; let s = SCENES[i], CUT = .84; if (!store[s.id] && !small[s.id]) s = shown; shown = s; const next = SCENES[i + 1], cut = next && (store[next.id] || small[next.id]) ? clamp((t - CUT) / (1 - CUT)) : 0;
    U.litA.value = s.lamps ? 1 : 0; U.litB.value = next?.lamps ? 1 : 0; U.night.value = clamp((t - .1) / .68);
    shoot(s.id, s, t, A);
    if (cut > 0) shoot(next.id, next, t - 1, B);
    U.time.value = time; U.cut.value = cut; U.push.value = still ? 0 : ss(CUT - .06, 1, t); U.expA.value = s.exp; U.warmA.value = s.warm; U.lightA.value.set(...s.light); if (next) { U.expB.value = next.exp; U.warmB.value = next.warm; U.lightB.value.set(...next.light); }
    bloom(A, gA, U.lightA.value); if (cut > 0) bloom(B, gB, U.lightB.value);
    U.fade.value = view.fade; U.open.value = view.open; U.dust.value = still ? 0 : s.dust; R.setRenderTarget(null); R.render(ps, pc);
    const gap = view.gap ?? dt; // time between screen refreshes, so frames skipped on purpose do not count as slow
    if (!still && !forced && now > born && ++seen > 15) { slow = gap > .03 ? slow + (gap > .05 ? 2 : 1) : Math.max(0, slow - .6); if (slow > 12 && scale > dpr * .71) { slow = 0; seen = 0; scale = Math.max(dpr * .7, scale * .84); resize(); }
      // a slowdown is often temporary: sharpen again once frames have been quick for a while
      quick = gap < .024 ? quick + 1 : Math.max(0, quick - 6); if (quick > 420 && scale < dpr * .99 && raised < 2) { quick = seen = 0; raised++; scale = Math.min(dpr, scale / .85); resize(); } }
  }
  return { modest, load, preload, tend, frame, view, store, resize, info: () => ({ scale, W, H }), R, setScale: s => { scale = s; resize(); } };
}
