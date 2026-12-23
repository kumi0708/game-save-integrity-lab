// =============================================================
// gl.js — 2枚の低解像度Canvas（素材の色／光るもの）を WebGL2 で合成する
// 窓あかりのにじみ、石壁への照り返し、空、水面、嵐はすべてここで計算
// =============================================================
const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;
const HEAD = `#version 300 es
precision highp float;out vec4 o;uniform vec2 res;`;
const BLUR = HEAD + `uniform sampler2D src;uniform vec2 dir;uniform float pre;
void main(){vec2 u=gl_FragCoord.xy/res;vec4 c=vec4(0);float w[5]=float[](.227,.194,.121,.054,.016);
for(int i=-4;i<=4;i++){vec4 s=texture(src,u+dir*float(i));if(pre>.5)s.rgb*=s.a;c+=s*w[abs(i)];}o=c;}`;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const SCENE = HEAD + `uniform sampler2D base,glow,b1,b2;uniform float t,alt,altMax,water,storm,flash,mode,volt;uniform vec2 moon;` + NOISE + `
vec3 ramp(float h){
 vec3 c=mix(vec3(.99,.63,.47),vec3(.66,.31,.62),smoothstep(0.,.16,h));
 c=mix(c,vec3(.22,.25,.62),smoothstep(.1,.42,h));c=mix(c,vec3(.07,.10,.36),smoothstep(.36,.8,h));return mix(c,vec3(.018,.02,.085),smoothstep(.7,1.5,h));}
vec3 sky(vec2 p){
 float k=alt/max(altMax,1.),wy=p.y-alt,h=(water-wy)/res.y;vec3 c=ramp(max(h,0.));
 vec3 st=mix(vec3(.30,.10,.22),vec3(.05,.03,.11),smoothstep(0.,.6,h));c=mix(c,st,storm*.88);
 // 星：1ドットずつ瞬く
 vec2 q=floor(vec2(p.x,wy*1.0));float r=h21(q+3.),dens=mix(.9972,.991,clamp(h-.4,0.,1.));
 float tw=.55+.45*sin(t*(1.+3.*h21(q))+r*90.);if(r>dens)c+=mix(vec3(.7,.85,1.),vec3(1.,.85,.65),h21(q+9.))*tw*smoothstep(.2,.7,h)*(1.-storm)*(.35+.65*fract(r*777.));
 // 天の川
 float mw=fbm(vec2(p.x*.012+wy*.007,wy*.018));float band=exp(-pow((p.x-res.x*.5+wy*.55+res.y*.75)/70.,2.));c+=vec3(.22,.20,.46)*band*mw*k*1.5;
 // オーロラ：縦に伸びる光の幕
 float cx=p.x*.011,wv=fbm(vec2(cx+t*.03,t*.05))*.42+.42;float d=h-wv;float cur=smoothstep(0.,.03,d)*exp(-max(d,0.)*5.5);
 cur*=.45+.75*vn(vec2(p.x*.16+t*.5,t*.2))*vn(vec2(p.x*.04-t*.2,3.));c+=mix(vec3(.12,.95,.62),vec3(.55,.32,.98),clamp(d*3.,0.,1.))*cur*1.05*(1.-storm)*(1.-k)*(.25+.75*volt);
 // 雲
 float cl=fbm(vec2(p.x*.013+t*.012*(1.+storm*5.),wy*.045+4.));float m=smoothstep(.56-storm*.2,.70-storm*.1,cl)*smoothstep(1.1+storm*.4,.15,h);
 vec3 cc=mix(mix(vec3(.93,.55,.62),vec3(.27,.27,.60),smoothstep(.02,.45,h)),mix(vec3(.24,.12,.26),vec3(.12,.08,.2),smoothstep(0.,.7,h))+flash*.5,storm);c=mix(c,cc,m*.72);
 // 地球の縁
 if(k>.02){float R=res.x*.5+res.y*.9;vec2 e=vec2(res.x*.55,res.y*(1.12+(1.-k)*1.3)+R*.86-res.y*.22);float D=length(p-e)-R;
  if(D<0.){vec2 g=(p-e)/R;float land=fbm(g*7.+vec2(t*.006,2.));vec3 s=mix(vec3(.02,.09,.25),vec3(.04,.17,.20),smoothstep(.5,.56,land));float cloud=smoothstep(.55,.75,fbm(g*15.+vec2(t*.012,9.)));s=mix(s,vec3(.35,.5,.75),cloud*.55);
   if(land>.53&&h21(floor(p)+floor(vec2(t*.4,0.)))>.965)s+=vec3(1.,.7,.3)*.8;s+=vec3(.15,.55,.95)*exp(D*.075);c=s;}
  else c+=vec3(.22,.62,1.)*exp(-D*.11)*.95+vec3(.1,.8,.6)*exp(-D*.035)*.22;}
 return c;}
vec3 cellBack(vec2 p){vec2 u=p/res;vec3 c=mix(vec3(.05,.05,.17),vec3(.10,.05,.20),u.y);vec2 g=mod(p+vec2(0,floor(p.x/16.)*8.),16.)-8.;float d=length(g);
 float w=.5+.5*sin(p.x*.03+p.y*.02-t*.8);if(d<1.6)c+=vec3(.12,.22,.42)*(.35+.65*w);if(abs(g.y)<.6||abs(g.x)<.6)c+=vec3(.018,.03,.07);return c;}
void main(){vec2 p=floor(gl_FragCoord.xy),u=(p+.5)/res;vec4 b=texture(base,u),g=texture(glow,u);
 vec3 l1=texture(b1,u).rgb,l2=texture(b2,u).rgb;vec3 c=mode>.5?cellBack(p):sky(p);
 float md=length(p-moon);vec3 amb=mode>.5?vec3(.62,.64,.86):mix(vec3(.15,.18,.38),vec3(.25,.30,.54),volt)+vec3(.42,.42,.34)*volt*exp(-md/120.)+alt/max(altMax,1.)*vec3(.42,.38,.26);
 amb=mix(amb,vec3(.16,.09,.20),storm*.75)+flash*vec3(.9,.85,1.1);
 vec3 lit=b.rgb*(amb+l1*.5+l2*1.5);c=mix(c,lit,b.a);c=mix(c,g.rgb,g.a);c+=(l1*.22+l2*.7)*(1.-g.a*.7);o=vec4(c+flash*.12*(1.-b.a),1);}`;
const FINAL = HEAD + `uniform sampler2D scene;uniform float t,alt,water,storm,iris,mode,rain,calm;uniform vec2 eye,jolt;` + NOISE + `
const float B[16]=float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){vec2 p=floor(vec2(gl_FragCoord.x,res.y-gl_FragCoord.y));vec2 q=p+floor(jolt);float wl=water+alt;vec3 c;
 if(mode<.5&&q.y>=wl){float d=q.y-wl;float a=sin(d*.9-t*2.2)*(.6+d*.05)+sin(q.x*.05+d*.35+t*1.3)*(1.+d*.05);a*=1.+storm*1.8;
  vec2 r=vec2(q.x+floor(a+.5),wl-1.-d*1.55);c=texture(scene,clamp((r+.5)/res,vec2(.001),vec2(.999))).rgb*vec3(.55,.68,.86);c+=vec3(.0,.02,.06);
  float s=vn(vec2(q.x*.07+t*.35,d*.75-t*.9));c+=vec3(.55,.65,.9)*step(.80,s)*.16*(1.-storm*.5);if(d<1.)c+=vec3(.25,.35,.45);}
 else c=texture(scene,(q+.5)/res).rgb;
 if(rain>.01&&mode<.5){vec2 r=vec2(p.x+p.y*.28,p.y-t*300.*(1.-calm*.8));float n=h21(floor(vec2(r.x,r.y/13.)));if(n>1.-.035*rain)c+=vec3(.42,.42,.62)*.42*rain;}
 vec2 v=p/res-.5;c*=1.-dot(v,v)*.55;float e=length(p-eye);if(e>iris)c=vec3(.03,.025,.07);else if(e>iris-2.)c=vec3(1.,.82,.4);
 float d=(B[int(mod(p.y,4.))*4+int(mod(p.x,4.))]+.5)/16.;c=c/(1.+max(c-.8,0.)*.22);o=vec4(floor(clamp(c,0.,1.)*22.+d)/22.,1);}`;

export class Stage {
  constructor(cv) {
    this.cv = cv; const mk = () => { const c = document.createElement('canvas'); return c.getContext('2d'); };
    this.base = mk(); this.glow = mk(); this.W = this.H = 0;
    const gl = this.gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) { this.flat = cv.getContext('2d'); return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = fs => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); const u = {}; return { p, u: n => u[n] ??= gl.getUniformLocation(p, n) }; };
    this.P = { blur: prog(BLUR), scene: prog(SCENE), final: prog(FINAL) }; gl.bindVertexArray(gl.createVertexArray());
    this.T = {}; for (const [n, near] of [['base', 1], ['glow', 0], ['a1', 0], ['b1', 0], ['a2', 0], ['b2', 0], ['scene', 1]]) {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.T[n] = { x, f: gl.createFramebuffer() };
    }
  }
  size(W, H) {
    if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.cv.width = W; this.cv.height = H;
    for (const g of [this.base, this.glow]) { g.canvas.width = W; g.canvas.height = H; g.imageSmoothingEnabled = false; }
    const gl = this.gl; if (!gl) return;
    for (const [n, d] of [['a1', 2], ['b1', 2], ['a2', 8], ['b2', 8], ['scene', 1]]) { const t = this.T[n]; t.w = Math.ceil(W / d); t.h = Math.ceil(H / d); gl.bindTexture(gl.TEXTURE_2D, t.x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.x, 0); }
  }
  pass(p, to, tex, uni) {
    const gl = this.gl, t = to && this.T[to]; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); const w = t ? t.w : this.W, h = t ? t.h : this.H; gl.viewport(0, 0, w, h); gl.uniform2f(p.u('res'), w, h);
    Object.entries(tex).forEach(([n, s], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.T[s].x); gl.uniform1i(p.u(n), i); });
    for (const [n, v] of Object.entries(uni)) Array.isArray(v) ? gl.uniform2f(p.u(n), ...v) : gl.uniform1f(p.u(n), v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  begin() { this.base.clearRect(0, 0, this.W, this.H); this.glow.clearRect(0, 0, this.W, this.H); }
  render(u) {
    const gl = this.gl;
    if (!gl) { const g = this.flat; g.fillStyle = '#1b2050'; g.fillRect(0, 0, this.W, this.H); g.globalAlpha = .6; g.drawImage(this.base.canvas, 0, 0); g.globalAlpha = 1; g.drawImage(this.glow.canvas, 0, 0); return; }
    for (const n of ['base', 'glow']) { gl.bindTexture(gl.TEXTURE_2D, this.T[n].x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this[n].canvas); }
    const { blur, scene, final } = this.P, x = 1 / this.W, y = 1 / this.H;
    this.pass(blur, 'a1', { src: 'glow' }, { dir: [x * 1.4, 0], pre: 1 }); this.pass(blur, 'b1', { src: 'a1' }, { dir: [0, y * 1.4], pre: 0 });
    this.pass(blur, 'a2', { src: 'b1' }, { dir: [x * 7, 0], pre: 0 }); this.pass(blur, 'b2', { src: 'a2' }, { dir: [0, y * 7], pre: 0 });
    this.pass(scene, 'scene', { base: 'base', glow: 'glow', b1: 'b1', b2: 'b2' }, u.scene); this.pass(final, null, { scene: 'scene' }, u.final);
  }
}
