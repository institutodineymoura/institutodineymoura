/* Pleno Tennis · a quadra coberta em 3D (modelada pelas fotos do Instagram)
   Coordenadas em metros: x = largura, y = altura, z = comprimento (z+ = lado de quem joga, z- = lado do sofá). */
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute,
  Mesh, Points, ShaderMaterial, Group, Texture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace,
  Color, Vector2, Vector3, Vector4, Matrix4, Quaternion, Euler, SphereGeometry, PlaneGeometry, CircleGeometry, RingGeometry,
  AdditiveBlending, DoubleSide, Raycaster, Plane, Sphere
} from 'three';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';

const COR = { preto: '#081110', turquesa: '#21BDA5', turquesaEsc: '#1C9D89', ciano: '#4AC9CF', cinza: '#A7AAB3', branco: '#ffffff' };
const lin = h => new Color(h);                       // three converte sRGB -> linear
const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const suave = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const SOFA = V(0, 0, -6.3), S = 1.28, G = 9.8;

/* a montagem é feita em fatias: a cada 10 ms ela devolve a vez ao navegador, e a rolagem não trava num celular simples */
const respira = () => globalThis.scheduler && scheduler.yield ? scheduler.yield() : new Promise(ok => setTimeout(ok));
const fatias = () => { let t = performance.now(); return async () => { if (performance.now() - t > 10) { await respira(); t = performance.now(); } }; };
async function abre(bin) {                           // o arquivo vem compactado (gzip)
  const cru = new Uint8Array(bin); if (cru[0] !== 0x1f || cru[1] !== 0x8b) return bin;
  if (globalThis.DecompressionStream) try { return await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch { /* segue pelo caminho antigo */ }
  const d = gunzipSync(cru); return d.buffer.byteLength === d.length ? d.buffer : d.slice().buffer;
}

/* ---------- GLSL comum ---------- */
const COMUM = /* glsl */`
precision highp float;
uniform vec3 uG; uniform float uAmb; uniform vec3 uNev; uniform float uNevD; uniform float uTempo;
float cob(float x,float a,float b){float w=max(fwidth(x),1e-5);return clamp((min(b,x+w*.5)-max(a,x-w*.5))/w,0.,1.);}
float trem(float x,float p,float t){float w=max(fwidth(x),1e-5)/p,n=x/p,d=t/p,a=n-.5*w,b=n+.5*w;return clamp(((floor(b)*d+min(fract(b),d))-(floor(a)*d+min(fract(a),d)))/w,0.,1.);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 acende(vec3 alb,vec3 t){vec3 g=t*t*uG;float L=g.x+g.y+g.z;vec3 c=alb*(L*vec3(1.,1.02,1.03)+uAmb*vec3(.55,1.,1.05));return c*(1.+.12*L)/(1.+.32*max(c.r,max(c.g,c.b))*L);}
vec3 nevoa(vec3 c,float d){return mix(uNev,c,exp(-pow(d*uNevD,1.6)));}
vec4 sai(vec3 c,float a){c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));return vec4(c+(n-.5)/255.,a);}
`;
const VERT = /* glsl */`
attribute vec4 cor; attribute vec2 lm; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying vec2 vU; varying float vD;
void main(){vL=position;vC=cor.rgb;vU=lm;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 m=viewMatrix*w;vD=-m.z;gl_Position=projectionMatrix*m;}`;

export async function criarQuadra(canvas, { bin, luz, logo, dprMax = 2, aoBater, aoQuique, aoQuadro } = {}) {
  bin = await abre(bin); const folga = fatias();
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false }); gl.debug.checkShaderErrors = false; await folga();
  gl.setClearColor(lin(COR.preto)); gl.outputColorSpace = SRGBColorSpace;
  const cena = new Scene(), cam = new PerspectiveCamera(40, 1, .08, 70);
  const U = { uG: { value: V(1, 1, 1) }, uAmb: { value: .02 }, uNev: { value: lin(COR.preto) }, uNevD: { value: .021 }, uTempo: { value: 0 } };
  const mat = (frag, u = {}, o = {}) => new ShaderMaterial({ vertexShader: o.vert || VERT, fragmentShader: COMUM + frag, uniforms: { ...U, ...u }, ...o.p });

  /* ---------- arquivo compacto: geometria + luz pré-calculada ---------- */
  const dv = new DataView(bin), nH = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 8, nH))), base = 8 + nH;
  const pecas = {};
  for (const m of H.meshes) {
    const g = new BufferGeometry(), q = new Uint16Array(bin, base + m.o[0], m.v * 4), p = new Float32Array(m.v * 3);
    for (let i = 0; i < m.v; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = m.lo[k] + q[i * 4 + k] / 65535 * m.sz[k];
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('cor', new BufferAttribute(new Uint8Array(bin, base + m.o[1], m.v * 4), 4, true));
    g.setIndex(new BufferAttribute(new Uint16Array(bin, base + m.o[2], m.i), 1));
    g.boundingSphere = new Sphere(V(m.lo[0] + m.sz[0] / 2, m.lo[1] + m.sz[1] / 2, m.lo[2] + m.sz[2] / 2), Math.hypot(...m.sz) / 2);
    pecas[m.n] = { g, m: m.m }; await folga();
  }
  const tex = (img, cs = NoColorSpace, mip = false) => { const t = new Texture(img); t.colorSpace = cs; t.flipY = false; t.generateMipmaps = mip; t.minFilter = mip ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter; if (mip) t.anisotropy = 4; t.needsUpdate = true; return t; };
  const uL = { value: tex(luz) };

  /* ---------- salão ---------- */
  const HX = 9, HY = 18.5, EA = 6, RI = 2.6, telhado = x => EA + RI * (1 - (x / HX) ** 2);
  const malha = (fn, nu, nv, r) => {               // r = retângulo no atlas de luz
    const P = [], T = [], I = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; P.push(...fn(u, v)); T.push(r[0] + u * r[2], r[1] + v * r[3]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('lm', new BufferAttribute(new Float32Array(T), 2)); g.setIndex(I); return g;
  };
  const R = H.uv, lado = { side: DoubleSide };
  const uSombra = { value: 1 }, uSombraZ = { value: 0 }, uTomb = { value: 0 };
  const piso = new Mesh(malha((u, v) => [-HX + 2 * HX * u, 0, HY - 2 * HY * v], 1, 1, R.floor), mat(/* glsl */`
    varying vec3 vW;varying vec2 vU;varying float vD;uniform sampler2D uL;uniform vec3 uDentro,uFora;uniform vec4 uRs;uniform float uSombra,uSombraZ,uTomb;
    void main(){vec2 p=vW.xz,a=abs(p);
      float d=cob(a.x,-1.,5.485)*cob(a.y,-1.,11.885);
      vec3 alb=mix(uFora,uDentro,d);
      float n=ruido(p*1.3)*.6+ruido(p*5.7)*.4;alb*=.93+.13*n;
      float l=0.,A=5.485,B=4.115,C=11.885,E=6.4;
      l=max(l,cob(a.x,A-.06,A)*cob(a.y,-1.,C));l=max(l,cob(a.x,B-.06,B)*cob(a.y,-1.,C));
      l=max(l,cob(a.y,C-.11,C)*cob(a.x,-1.,A));l=max(l,cob(a.y,E-.03,E+.03)*cob(a.x,-1.,B));
      l=max(l,cob(p.x,-.03,.03)*cob(a.y,-1.,E));l=max(l,cob(p.x,-.03,.03)*cob(a.y,C-.3,C));
      alb=mix(alb,vec3(1.75,1.85,1.83),l*(.92+.08*n));
      vec3 t=texture2D(uL,vU).rgb;
      vec2 s=vec2((p.x+2.7)/5.4,(-p.y-(6.3-2.2)-uSombraZ)/4.4);
      if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){vec3 r=texture2D(uL,uRs.xy+s*uRs.zw).rgb*1.05;t*=sqrt(mix(vec3(1.),min(r,vec3(1.)),uSombra));}
      vec2 k=abs(vec2(p.x,p.y+7.56))-vec2(1.36,.6);t*=1.-uTomb*.62*exp(-length(max(k,vec2(0.)))*5.);
      gl_FragColor=sai(nevoa(acende(alb,t),vD),1.);}`,
    { uL, uDentro: { value: lin('#2FB4B8') }, uFora: { value: lin('#12705F') }, uRs: { value: new Vector4(...R.fsofa) }, uSombra, uSombraZ, uTomb }, { p: lado }));
  const parede = (g, frag) => new Mesh(g, mat(`varying vec3 vW;varying vec2 vU;varying float vD;uniform sampler2D uL;uniform vec3 uA,uB;void main(){vec3 t=texture2D(uL,vU).rgb,e=vec3(0.);vec3 alb=uA;${frag}gl_FragColor=sai(nevoa(acende(alb,t),vD)+e,1.);}`, { uL, uA: { value: lin('#4d6064') }, uB: { value: lin(COR.turquesaEsc) } }, { p: lado }));
  const topo = EA + RI, corte = (pts, r) => {       // paredes das pontas acompanham o arco
    const n = 24, P = [], T = [], I = [];
    for (let i = 0; i <= n; i++) { const u = i / n, x = pts(u), y = telhado(x); P.push(x, 0, r.z, x, y, r.z); T.push(r.uv[0] + u * r.uv[2], r.uv[1], r.uv[0] + u * r.uv[2], r.uv[1] + y / topo * r.uv[3]); if (i < n) { const a = i * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('lm', new BufferAttribute(new Float32Array(T), 2)); g.setIndex(I); return g;
  };
  const fundo = parede(corte(u => -HX + 2 * HX * u, { z: -HY, uv: R.far }), /* glsl */`
      float f=cob(vW.y,-1.,3.1);alb=mix(uA,uB,f);alb=mix(alb,vec3(.8),cob(vW.y,3.1,3.18));
      for(int i=0;i<3;i++){float x=vW.x-(float(i)-1.)*5.1;float j=cob(abs(x),-1.,1.35)*cob(vW.y,3.95,4.75);float g=trem(vW.y,.16,.05);
        float q=cob(abs(x),1.35,1.45)*cob(vW.y,3.85,4.85)+cob(abs(x),-1.,1.45)*(cob(vW.y,3.85,3.95)+cob(vW.y,4.75,4.85));alb=mix(alb,vec3(.04),clamp(j+q,0.,1.));e+=j*(1.-g)*vec3(.018,.085,.095)*exp(-vD*.012);}`);
  const costas = parede(corte(u => HX - 2 * HX * u, { z: HY, uv: R.near }), '');
  const esq = parede(malha((u, v) => [-HX, EA * v, HY - 2 * HY * u], 1, 1, R.left), 'alb=mix(uA,uB*.55,cob(vW.y,-1.,1.1));');
  const dir = parede(malha((u, v) => [HX, EA * v, -HY + 2 * HY * u], 1, 1, R.right), 'alb=mix(uA,uB*.55,cob(vW.y,-1.,1.1));');
  const teto = parede(malha((u, v) => { const x = HX - 2 * HX * u; return [x, telhado(x), HY - 2 * HY * v]; }, 32, 1, R.roof), /* glsl */`
      float w=fwidth(vW.z)/.27;float o=.5+.5*sin(vW.z*23.27);o=mix(o,.5,clamp(w*1.4,0.,1.));alb=uA*(.42+.5*o);
      float ax=abs(vW.x);float k=cob(ax,-1.,.85)+cob(ax,4.3,5.1);k*=step(.34,fract(vW.z/6.+.17));alb=mix(alb,vec3(.1,.2,.19),k*.8);e+=k*vec3(.004,.022,.022)*(.6+.4*o);`);
  cena.add(piso, fundo, costas, esq, dir, teto); await folga();

  const assado = (nome, cor, o = {}) => new Mesh(pecas[nome].g, mat(/* glsl */`
    varying vec3 vL,vC;varying float vD;uniform vec3 uCor;uniform float uTec,uGan,uVira;
    void main(){vec3 a=uCor;float n=ruido(vL.xy*90.)*.5+ruido(vL.zy*90.)*.5;a*=1.+uTec*(n-.5);
    if(uTec>0.){float f=smoothstep(.15,.125,vL.y)*cob(abs(vL.x),-1.,.9)*cob(abs(vL.z+.01),-1.,.37);a=mix(a,vec3(.05,.068,.072)*(1.+.35*trem(vL.x,.018,.006)),f);}
    gl_FragColor=sai(nevoa(acende(a,min(max(vC*uGan,vec3(uVira*(.5+.1*sin(vL.x*2.2)-.16*vL.y))),vec3(1.4))),vD),1.);}`, { uCor: { value: lin(cor) }, uTec: { value: o.tec || 0 }, uGan: { value: o.ganho || 1 }, uVira: o.vira || { value: 0 } }, { p: lado }));
  cena.add(assado('steel', '#8b969b'), assado('lamps', '#59646a'), assado('chairs', '#2b3338'), assado('posts', COR.turquesaEsc), assado('band', '#ffffff', { ganho: 1.15 }), assado('controle', '#1b2326'), assado('botoes', COR.ciano), assado('moedas', '#cfd3da'), assado('pipoca', '#ffffff'), assado('bolavelha', '#6f8f8a'));
  const grupo = (nomes, o) => { const g = new Group(), m = new Matrix4().fromArray([...pecas[nomes[0][0]].m.slice(0, 3), 0, ...pecas[nomes[0][0]].m.slice(3, 6), 0, ...pecas[nomes[0][0]].m.slice(6, 9), 0, ...pecas[nomes[0][0]].m.slice(9, 12), 1]); m.decompose(g.position, g.quaternion, g.scale); for (const [n, c, x] of nomes) g.add(assado(n, c, x)); g.casa = { p: g.position.clone(), q: g.quaternion.clone(), s: g.scale.x }; cena.add(g); return g; };
  const uVira = { value: 0 }; const sofa = new Group(), sofaIn = grupo([['sofa', '#b3b5bf', { tec: .16, vira: uVira }], ['legs', '#3a464c', { vira: uVira }]]); cena.add(sofa); sofa.add(sofaIn);
  const EIXO = V(0, 0, SOFA.z - .47 * S); sofa.position.copy(EIXO); sofaIn.position.sub(EIXO);
  const nuvem = grupo([['cloud', '#f4f7fb']]), relogio = grupo([['clock', COR.turquesa], ['clockface', '#ffffff'], ['clockhand', COR.preto]]),
    raquete = grupo([['rframe', COR.ciano], ['rgrip', '#ffffff'], ['rstring', '#e8f6f5', { vira: { value: 1.2 } }]]), halter = grupo([['plates', '#4a5259'], ['bar', '#cfd3da']]);
  const alvos = [nuvem, relogio, raquete, halter], mira = [V(-.1, 2.72, -6.3), V(-1.25, 1.3, -6.1), V(.66, 1.62, -6.35), V(-.46, .93, -6.05)];

  await folga();

  /* ---------- lâmpadas, brilho e feixes ---------- */
  const LP = []; for (const by of [-15, -9, -3, 3, 9, 15]) for (const sx of [-1, 1]) { const x = sx * 5; LP.push([x, 5.45 + 1.95 * (1 - (x / HX) ** 2) - .26, -by, sx, by > 0 ? 1 : 0]); }
  {
    const P = [], N = [], I = [], e = new Euler(), q = new Quaternion();
    LP.forEach(([x, y, z, sx, f], i) => { q.setFromEuler(e.set(0, 0, sx * -.42)); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = V(a * .31, 0, b * .19).applyQuaternion(q); P.push(x + v.x, y + v.y + .02, z + v.z); N.push(f); } const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('grp', new BufferAttribute(new Float32Array(N), 1)); g.setIndex(I);
    cena.add(new Mesh(g, mat('varying float vF;void main(){float k=mix(uG.z,uG.y,vF);gl_FragColor=sai(mix(vec3(.03,.05,.05),vec3(1.,1.02,1.),clamp(k*1.6,0.,1.)),1.);}', {}, { vert: 'attribute float grp;varying float vF;void main(){vF=grp;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', p: lado })));
    const h = new BufferGeometry(); h.setAttribute('position', new BufferAttribute(new Float32Array(LP.flatMap(l => [l[0], l[1] - .05, l[2]])), 3)); h.setAttribute('grp', new BufferAttribute(new Float32Array(LP.map(l => l[4])), 1));
    const halo = new Points(h, mat('varying float vF;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float k=mix(uG.z,uG.y,vF);float a=exp(-r*5.5)*.6+exp(-r*70.)*1.1;a*=smoothstep(1.,.5,r)*k;gl_FragColor=vec4(vec3(.62,1.,.98)*a,a);}', { uPx: { value: 1 } }, { vert: 'attribute float grp;uniform float uPx;varying float vF;void main(){vF=grp;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(uPx*2.9/-m.z,900.);gl_Position=projectionMatrix*m;}', p: { transparent: true, depthWrite: false, blending: AdditiveBlending } }));
    cena.add(halo); cena.halo = halo;
    const CP = [], CU = [], CF = [], CI = [], n = 18; LP.forEach(([x, y, z, sx, f]) => { const o = CP.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; for (const [r, t] of [[.2, 0], [2.3, 1]]) { CP.push(x - sx * t * 2.1 + Math.cos(a) * r, y - .05 - t * 5, z + Math.sin(a) * r); CU.push(Math.cos(a), t, Math.sin(a)); CF.push(f); } if (i < n) { const k = o + i * 2; CI.push(k, k + 1, k + 3, k, k + 3, k + 2); } } });
    const c = new BufferGeometry(); c.setAttribute('position', new BufferAttribute(new Float32Array(CP), 3)); c.setAttribute('nn', new BufferAttribute(new Float32Array(CU), 3)); c.setAttribute('grp', new BufferAttribute(new Float32Array(CF), 1)); c.setIndex(CI);
    cena.add(new Mesh(c, mat('varying float vF,vT,vA;void main(){float k=mix(uG.z,uG.y,vF);float a=pow(vA,2.2)*pow(1.-vT,1.5)*.15*k;gl_FragColor=vec4(vec3(.6,1.,.98)*a,a);}', {}, { vert: 'attribute vec3 nn;attribute float grp;varying float vF,vT,vA;void main(){vF=grp;vT=nn.y;vec4 m=modelViewMatrix*vec4(position,1.);vec3 n=normalize(mat3(viewMatrix)*vec3(nn.x,.25,nn.z));vA=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', p: { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide } })));
  }
  /* ---------- painel redondo da logo na parede, como no lugar de verdade ---------- */
  if (logo) { const t = tex(logo, SRGBColorSpace, true), g = new CircleGeometry(1.15, 48); g.setAttribute('lm', g.attributes.uv); const m = new Mesh(g, mat('varying vec2 vU;varying vec3 vW;varying float vD;uniform sampler2D uM;void main(){vec3 c=texture2D(uM,vec2(vU.x,1.-vU.y)).rgb;gl_FragColor=sai(nevoa(acende(c*1.25,vec3(.42,.72,.7)),vD),1.);}', { uM: { value: t } })); m.position.set(8.9, 2.5, -12); m.rotation.y = -Math.PI / 2; cena.add(m); }

  await folga();

  /* ---------- rede ---------- */
  const uRede = { uBat: { value: 9 }, uBx: { value: 0 } };
  const rede = new Mesh(new PlaneGeometry(12.8, 1, 48, 6), mat('varying vec3 vP;varying float vD;void main(){float a=1.-(1.-trem(vP.x,.05,.0062))*(1.-trem(vP.y,.05,.0062));gl_FragColor=vec4(vec3(.018,.03,.03)+vec3(.05,.085,.085)*(uG.x*.4+uG.y*.6),a*.92);}', uRede, { vert: `uniform float uBat,uBx;varying vec3 vP;varying float vD;void main(){vec3 p=position;float h=.89+.156*pow(abs(p.x)/6.4,1.6);p.y=(p.y+.5)*h;vP=p;float d=p.x-uBx;p.z+=exp(-uBat*3.2)*sin(uBat*26.-abs(d)*3.)*exp(-d*d*.5)*.22*(1.-pow(abs(p.y/h*2.-1.),3.));vec4 m=modelViewMatrix*vec4(p,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`, p: { transparent: true, side: DoubleSide, depthWrite: false } }));
  rede.renderOrder = 2; cena.add(rede);

  /* ---------- chuva ---------- */
  const uChuva = { value: 1 };
  { const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), n = 84; g.index = q.index; g.attributes.position = q.attributes.position; const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = -.98 + Math.random() * 1.9; a[i * 4 + 1] = -.3 + Math.random() * .62; a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = .8 + Math.random() * .5; } g.setAttribute('a', new InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new Mesh(g, mat('varying float vA;void main(){gl_FragColor=vec4(mix(vec3(.29,.79,.81),vec3(.85,1.,1.),.35),vA);}', { uChuva }, { vert: `attribute vec4 a;uniform float uTempo,uChuva;varying float vA;void main(){float t=fract(uTempo*a.w*1.15+a.z);float x=a.x,y=mix(2.42,.62,t);vec4 m=viewMatrix*vec4(x,y,-6.3+a.y,1.);m.x+=position.x*.0135;m.y+=position.y*.15;vA=uChuva*smoothstep(0.,.08,t)*smoothstep(1.,.86,t)*.85;gl_Position=projectionMatrix*m;}`, p: { transparent: true, depthWrite: false } })); m.frustumCulled = false; m.renderOrder = 3; cena.add(m); }

  /* ---------- poeira no ar ---------- */
  { const n = 150, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([(Math.random() - .5) * 13, Math.random() * 6, -13 + Math.random() * 20], i * 3); s[i] = Math.random(); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('s', new BufferAttribute(s, 1));
    const m = new Points(g, mat('varying float vA;void main(){vec2 p=gl_PointCoord*2.-1.;float a=smoothstep(1.,0.,dot(p,p))*vA;gl_FragColor=vec4(vec3(.7,1.,.97)*a,a);}', { uPx: cena.halo.material.uniforms.uPx }, { vert: 'attribute float s;uniform float uTempo,uPx;varying float vA;void main(){vec3 p=position;p.x+=sin(uTempo*.12+s*40.)*.5;p.y=mod(p.y+uTempo*.03*(s+.3),6.);p.z+=cos(uTempo*.1+s*25.)*.5;vec4 m=modelViewMatrix*vec4(p,1.);vA=.34*(.3+.7*s)*smoothstep(.5,3.,-m.z);gl_PointSize=clamp(uPx*.02/-m.z,1.,7.);gl_Position=projectionMatrix*m;}', p: { transparent: true, depthWrite: false, blending: AdditiveBlending } })); cena.add(m); }

  await folga();

  /* ---------- bolas ---------- */
  const RB = .115, geoB = new SphereGeometry(RB, 28, 18), NT = 20;
  const matB = mat('varying vec3 vL,vW;varying float vD;uniform vec3 uCam;void main(){vec3 n=normalize(vL);float s=abs(n.z-1.75*n.x*n.y)/length(vec3(1.75*n.y,1.75*n.x,1.));float k=smoothstep(.085,.05,s);vec3 a=mix(vec3(.9,1.,.985),vec3(.02,.3,.26),k*.9);vec3 w=normalize(vW);float l=.42+.62*clamp(w.y*.5+.5,0.,1.);gl_FragColor=sai(a*l,1.);}', {}, { vert: 'varying vec3 vL,vW;varying float vD;void main(){vL=position;vW=mat3(modelMatrix)*position;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}' });
  const matSom = mat('varying vec2 vU;uniform float uA;void main(){vec2 p=vU*2.-1.;float r=dot(p,p);gl_FragColor=vec4(.0,.02,.02,smoothstep(1.,0.,r)*uA);}', { uA: { value: .5 } }, { vert: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', p: { transparent: true, depthWrite: false } });
  const planoSom = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const novaBola = () => {
    const b = { m: new Mesh(geoB, matB), som: new Mesh(planoSom, matSom.clone()), p: V(0, 0, 0), v: V(0, 0, 0), viva: false, rastro: [], t: 0 };
    b.som.material.uniforms = { ...U, uA: { value: .5 } }; b.som.renderOrder = 1;
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(NT * 6), 3)); const al = new Float32Array(NT * 2), I = []; for (let i = 0; i < NT; i++) { al[i * 2] = al[i * 2 + 1] = 1 - i / (NT - 1); if (i < NT - 1) { const k = i * 2; I.push(k, k + 1, k + 3, k, k + 3, k + 2); } } g.setAttribute('al', new BufferAttribute(al, 1)); g.setIndex(I);
    b.fita = new Mesh(g, mat('varying float vA;uniform float uF;void main(){float a=vA*vA*uF;gl_FragColor=vec4(mix(vec3(.13,.74,.65),vec3(.8,1.,1.),vA*vA)*a,a);}', { uF: { value: .8 } }, { vert: 'attribute float al;varying float vA;void main(){vec4 m=viewMatrix*vec4(position,1.);vA=al*smoothstep(.7,3.2,-m.z);gl_Position=projectionMatrix*m;}', p: { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide } })); b.fita.frustumCulled = false; b.fita.renderOrder = 4;
    cena.add(b.m, b.som, b.fita); b.m.visible = b.som.visible = b.fita.visible = false; return b;
  };
  const bolas = Array.from({ length: 7 }, novaBola); let vez = 0;
  const aneis = Array.from({ length: 6 }, () => { const m = new Mesh(new RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), mat('uniform float uA;void main(){gl_FragColor=vec4(.9,1.,1.,uA);}', { uA: { value: 0 } }, { vert: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', p: { transparent: true, depthWrite: false } })); m.visible = false; m.t = 9; cena.add(m); return m; }); let ia = 0;
  const anel = (x, z, f = 1) => { const a = aneis[ia++ % 6]; a.position.set(x, .012, z); a.t = 0; a.f = f; a.visible = true; };
  /* estilhaços do impacto */
  const NE = 90, est = { p: new Float32Array(NE * 3), v: Array.from({ length: NE }, () => V(0, 0, 0)), c: new Float32Array(NE * 4), t: new Float32Array(NE).fill(9), i: 0 };
  { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(est.p, 3)); g.setAttribute('c', new BufferAttribute(est.c, 4)); est.m = new Points(g, mat('varying vec4 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.55,r));}', { uPx: cena.halo.material.uniforms.uPx }, { vert: 'attribute vec4 c;uniform float uPx;varying vec4 vC;void main(){vC=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=uPx*.055*(.4+c.a)/-m.z;gl_Position=projectionMatrix*m;}', p: { transparent: true, depthWrite: false } })); est.m.frustumCulled = false; est.m.renderOrder = 5; cena.add(est.m); }
  const estilhaca = (p, n, forca, cores) => { for (let k = 0; k < n; k++) { const i = est.i++ % NE; est.p.set([p.x, p.y, p.z], i * 3); est.v[i].set((Math.random() - .5) * 2, Math.random() * 1.3 - .2, (Math.random() - .3) * 1.4).multiplyScalar(forca * (.5 + Math.random())); const c = lin(cores[k % cores.length]).convertLinearToSRGB(); est.c.set([c.r, c.g, c.b, 1], i * 4); est.t[i] = 0; } };

  await folga();

  /* ---------- estado do jogo ---------- */
  const E = { prog: 0, progS: 0, pontos: 0, feitos: 0, caiu: false, quedaT: -1, treme: 0, balanca: 9, luzG: V(1, .5, .3), luzA: V(1, .5, .3), px: 0, py: 0, pxS: 0, pyS: 0, fila: 0, livre: true, vis: true, foco: 0 };
  alvos.forEach(a => { a.estado = 'pe'; a.v = V(0, 0, 0); a.w = V(0, 0, 0); a.t = 9; });

  /* câmera: um quadro por momento. [posição, olhar, fov paisagem, fov retrato, desloc. x paisagem, desloc. y retrato] */
  const Q = [
    { p: V(-.35, 2.15, 8.4), pr: V(-.2, 2.1, 7.4), o: V(0, 1.75, -6.3), f: 35, r: 57, x: .2, y: .165 },
    { p: V(-1.35, 1.25, -.9), o: V(-.05, 1.72, -6.3), f: 40, r: 55, x: .21, y: .17 },
    { p: V(-2.5, 1.62, -2.2), pr: V(-2.4, 1.62, -2.6), o: V(-.75, 1.22, -6.3), or: V(-.95, 1.22, -6.3), f: 38, r: 52, x: .15, y: .17 },
    { p: V(-1.15, 1.72, -1.9), pr: V(-1.0, 1.72, -2.3), o: V(.5, 1.3, -6.4), or: V(.7, 1.3, -6.4), f: 40, r: 54, x: .3, y: .17 },
    { p: V(1.15, 1.95, -1.9), pr: V(.55, 1.95, -2.6), o: V(.02, .98, -6.2), or: V(-.32, .98, -6.2), f: 38, r: 52, x: .2, y: .17 },
    { p: V(0, 1.62, 4.2), o: V(0, 1.15, -6.3), f: 30, r: 46, x: .13, y: .06 },
    { p: V(-3.9, 1.6, -2.4), pr: V(-4.6, 2.0, -2.2), o: V(0, .75, -7.0), or: V(.5, 1.0, -7.3), f: 38, r: 54, x: .17, y: .235 },
  ];
  const LUZ = [V(1.0, .62, .3), V(1.05, .3, .1), V(.62, .1, .03), V(1.05, .5, .22), V(1.05, .5, .22), V(1.1, .42, .16), V(1, 1.05, .85)];
  const cP = V(0, 0, 0), cO = V(0, 0, 0), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0); let W = 1, HH = 1, dpr = 1, retrato = false;
  function poeCamera(p) {
    p = clamp(p, 0, Q.length - 1); const i = Math.min(Q.length - 2, Math.floor(p)), t = suave(p - i), a = Q[i], b = Q[i + 1];
    cP.lerpVectors(retrato && a.pr || a.p, retrato && b.pr || b.p, t); cO.lerpVectors(retrato && a.or || a.o, retrato && b.or || b.o, t);
    cP.x += E.pxS * .32; cP.y += E.pyS * -.16;
    if (E.treme > .001) { cP.x += Math.sin(U.uTempo.value * 71) * E.treme * .05; cP.y += Math.sin(U.uTempo.value * 83) * E.treme * .06; }
    cam.position.copy(cP); cam.lookAt(cO); cam.fov = retrato ? mix(a.r, b.r, t) : mix(a.f, b.f, t);
    // tela deitada mais quadrada que 16:10 (iPad): abre o quadro para manter a largura da cena e o sofá não passar por trás do texto
    if (!retrato && W / HH < 1.6) cam.fov = Math.atan(Math.tan(cam.fov * Math.PI / 360) * 1.6 * HH / W) * 360 / Math.PI;
    const dx = retrato ? 0 : mix(a.x, b.x, t), dy = retrato ? mix(a.y, b.y, t) : .02;
    cam.setViewOffset(W, HH, -dx * W, -dy * HH, W, HH); cam.updateProjectionMatrix();
    E.luzG.lerpVectors(LUZ[i], LUZ[i + 1], t);
  }

  /* ---------- jogadas ---------- */
  const daRaquete = (o = V(0, 0, 0)) => { cam.updateMatrixWorld(); return o.set(retrato ? .28 : .5, -.42, -.9).applyMatrix4(cam.matrixWorld); };
  function lanca(alvo, T, extra = {}) {               // parábola que passa pelo alvo em T segundos
    const b = bolas[vez++ % bolas.length]; daRaquete(b.p); b.v.subVectors(alvo, b.p).divideScalar(T); b.v.y += G * T / 2;
    Object.assign(b, { viva: true, t: 0, T, alvo: null, quiques: 0, gira: 14 }, extra); b.rastro.length = 0; b.m.visible = b.som.visible = b.fita.visible = true; aoBater && aoBater('raquete'); return b;
  }
  function derruba(i) {
    const a = alvos[i]; a.estado = 'voa'; a.t = 0; E.treme = Math.max(E.treme, i === 3 ? 1.1 : .7);
    a.v.set((i === 1 ? -1.5 : i === 2 ? 1.6 : -.5) + Math.random() * .5, i === 3 ? 2.6 : 4.2, i === 3 ? -3.2 : -4.6); a.w.set(-7 - Math.random() * 4, (Math.random() - .5) * 8, (i === 1 ? 6 : -6));
    estilhaca(mira[i], i === 0 ? 34 : 18, i === 0 ? 3 : 2.4, i === 0 ? ['#ffffff', COR.ciano, '#dfe7ee'] : [COR.turquesa, '#ffffff', COR.ciano]); E.balanca = 0; aoBater && aoBater('alvo', i);
  }
  function levanta(i) { const a = alvos[i]; a.estado = 'volta'; a.t = 0; a.position.copy(a.casa.p); a.quaternion.copy(a.casa.q); a.visible = true; }
  function tomba() { if (E.caiu) return; E.caiu = true; E.quedaT = 0; E.treme = 1.2; estilhaca(V(0, 1, -6), 26, 2.6, ['#ffffff', COR.turquesa, COR.cinza]); aoBater && aoBater('sofa'); }
  function ergue() { E.caiu = false; E.quedaT = -1; sofa.rotation.x = 0; }

  const raio = new Raycaster(), chao = new Plane(V(0, 1, 0), 0), nd = new Vector2();
  function sacar(cx, cy) {                            // toque livre: a bola vai para onde a pessoa tocou
    const r = canvas.getBoundingClientRect(); nd.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); raio.setFromCamera(nd, cam);
    const h = raio.intersectObjects([sofaIn], true)[0]; let p = h && h.point.clone(), noSofa = !!p;
    if (!p) { p = V(0, 0, 0); if (!raio.ray.intersectPlane(chao, p) || p.z < -17 || p.z > cam.position.z - 2) p = raio.ray.at(14, V(0, 0, 0)); p.x = clamp(p.x, -8.6, 8.6); p.y = Math.max(p.y, RB); p.z = clamp(p.z, -17.8, 17); }
    const d = p.distanceTo(cam.position); lanca(p, clamp(d / 21, .28, .95), { noSofa });
  }

  /* ---------- quadro ---------- */
  const q = new Quaternion(), e3 = new Euler(); let ant = 0, raf = 0, lento = 0, quadros = 0;
  function passo(agora) {
    raf = E.vis ? requestAnimationFrame(passo) : 0; const dt = clamp((agora - ant) / 1000, 0, .08); ant = agora; U.uTempo.value += dt; atualiza(dt); gl.render(cena, cam); aoQuadro && aoQuadro();
    if (++quadros > 40) { lento = mix(lento, dt, .04); if (quadros % 60 === 0 && lento > .027 && dpr > 1) { dpr = Math.max(1, dpr - .25); gl.setPixelRatio(dpr); tamanho(true); } }
  }
  function atualiza(dt) {
    const T = U.uTempo.value; E.progS += (E.prog - E.progS) * (1 - Math.exp(-dt * 7)); E.pxS += (E.px - E.pxS) * (1 - Math.exp(-dt * 4)); E.pyS += (E.py - E.pyS) * (1 - Math.exp(-dt * 4)); E.treme *= Math.exp(-dt * 7); poeCamera(E.progS);
    // luz: no ponto do horário, as lâmpadas acendem uma a uma
    tmp.copy(E.luzG); if (E.feitos >= 2 && E.progS > 1.5) tmp.set(Math.max(tmp.x, 1), Math.max(tmp.y, .8), Math.max(tmp.z, .5)); E.luzA.x += (tmp.x - E.luzA.x) * (1 - Math.exp(-dt * 6)); E.luzA.y += (tmp.y - E.luzA.y) * (1 - Math.exp(-dt * 5)); E.luzA.z += (tmp.z - E.luzA.z) * (1 - Math.exp(-dt * 3)); U.uG.value.copy(E.luzA);
    // placar pedido pela página -> bola para cada desculpa
    E.fila -= dt;
    if (E.feitos < Math.min(E.pontos, 4) && E.fila <= 0) { const i = E.feitos++; E.fila = .34; lanca(mira[i], .5, { alvo: i }); }
    else if (E.feitos > E.pontos) { const i = --E.feitos; bolas.forEach(b => { if (b.alvo === i) b.alvo = null; }); if (alvos[i].estado !== 'pe') levanta(i); }
    if (E.pontos >= 5 && !E.caiu && !E.vaiCair && E.feitos >= 4 && E.fila <= 0) { E.vaiCair = true; lanca(V(0, .95, -6.05), .55, { alvo: 'sofa' }); }
    if (E.pontos < 5) { E.vaiCair = false; if (E.caiu) ergue(); }
    // desculpas
    alvos.forEach((a, i) => {
      a.t += dt; const c = a.casa;
      if (a.estado === 'pe') { if (i === 0) a.position.set(c.p.x + Math.sin(T * .7) * .05, c.p.y + Math.sin(T * 1.1) * .045, c.p.z); else if (i === 1) { const k = Math.max(0, Math.sin(T * 1.3) - .72) * 3.4; a.rotation.setFromQuaternion(c.q); a.rotation.z += Math.sin(T * 60) * .05 * k; } a.scale.setScalar(c.s); }
      else if (a.estado === 'voa') { if (i === 0) { const k = clamp(a.t / .22); a.scale.setScalar(c.s * (1 + .25 * Math.sin(k * Math.PI)) * (1 - suave(k))); a.visible = k < 1; } else { a.v.y -= G * dt; a.position.addScaledVector(a.v, dt); q.setFromEuler(e3.set(a.w.x * dt, a.w.y * dt, a.w.z * dt)); a.quaternion.premultiply(q); const piso = i === 3 ? .16 : .24; if (a.position.y < piso && a.v.y < 0) { a.position.y = piso; a.v.y *= -.38; a.v.x *= .6; a.v.z *= .6; a.w.multiplyScalar(.45); if (Math.abs(a.v.y) > .6) { E.treme = Math.max(E.treme, .3); aoQuique && aoQuique(.4); } } a.scale.setScalar(c.s * (1 - suave((a.t - 1.5) / .5))); a.visible = a.t < 2; } }
      else { const k = clamp(a.t / .55), m = 1 + Math.sin(k * Math.PI * 2.2) * (1 - k) * .28; a.scale.setScalar(c.s * suave(k * 1.6) * m); if (k >= 1) a.estado = 'pe'; }
    });
    const chove = nuvem.estado === 'pe' ? 1 : 0; uChuva.value += (chove - uChuva.value) * (1 - Math.exp(-dt * (chove ? 4 : 14)));
    // sofá: balança ou tomba de costas
    E.balanca += dt; if (E.quedaT >= 0) { E.quedaT += dt; const t = E.quedaT, L = Math.PI / 2 * 1.0; let a = t < .62 ? L * Math.pow(t / .62, 2.3) : L; if (t >= .62 && t < 1.15) a = L - Math.abs(Math.sin((t - .62) / .53 * Math.PI)) * .13; if (t >= .62 && !E.bateu) { E.bateu = true; E.treme = 1.6; estilhaca(V(-.8, .1, -7.6), 14, 1.6, [COR.cinza, '#ffffff']); estilhaca(V(.9, .1, -7.6), 14, 1.6, [COR.cinza, '#ffffff']); aoQuique && aoQuique(1.6); } uVira.value = suave(t / .5); sofa.rotation.x = -a; uSombraZ.value = suave(t / .62) * .75; uSombra.value = 1 - .35 * suave(t / .62); uTomb.value = suave((t - .3) / .32); }
    else { E.bateu = false; uVira.value = 0; sofa.rotation.x = -Math.exp(-E.balanca * 4.5) * Math.abs(Math.sin(E.balanca * 11)) * .055; uSombraZ.value = 0; uSombra.value = 1; uTomb.value = 0; }
    // bolas
    for (const b of bolas) {
      if (!b.viva) continue; b.t += dt; const antes = tmp2.copy(b.p); b.v.y -= G * dt; b.p.addScaledVector(b.v, dt);
      if (b.alvo !== null && b.t >= b.T) { if (b.alvo === 'sofa') tomba(); else if (alvos[b.alvo].estado !== 'voa') derruba(b.alvo); b.alvo = null; b.v.set((Math.random() - .5) * 2.4, 2.2, 3.4); }
      else if (b.noSofa && b.t >= b.T) { b.noSofa = false; E.balanca = 0; E.treme = Math.max(E.treme, .35); estilhaca(b.p, 8, 1.4, [COR.cinza, '#ffffff']); b.v.set((Math.random() - .5) * 2, 1.6, 3.2); aoBater && aoBater('fofo'); }
      if (antes.z > 0 !== b.p.z > 0 && b.p.y < .9 + .156 * Math.pow(Math.abs(b.p.x) / 6.4, 1.6) && Math.abs(b.p.x) < 6.4 && b.alvo === null) { b.p.z = antes.z > 0 ? .1 : -.1; b.v.z *= -.12; b.v.x *= .3; uRede.uBx.value = b.p.x; uRede.uBat.value = 0; aoBater && aoBater('rede'); }
      if (b.p.y < RB && b.v.y < 0) { b.p.y = RB; const f = Math.min(1, -b.v.y / 5); b.v.y *= -.7; b.v.x *= .82; b.v.z *= .82; if (f > .14) { anel(b.p.x, b.p.z, f); aoQuique && aoQuique(f); } if (++b.quiques > 7) b.morre = b.morre || b.t; }
      if (b.p.z < -18.3) { b.p.z = -18.3; b.v.z *= -.5; } if (Math.abs(b.p.x) > 8.8) { b.p.x = Math.sign(b.p.x) * 8.8; b.v.x *= -.5; }
      b.m.position.copy(b.p); b.m.rotation.x -= dt * b.gira * .6; b.m.rotation.z += dt * b.gira * .3; b.gira *= Math.exp(-dt * .5);
      const some = b.t > 4.2 ? 1 - suave((b.t - 4.2) / .4) : 1; b.m.scale.setScalar(some); if (b.t > 4.6) { b.viva = b.m.visible = b.som.visible = b.fita.visible = false; b.morre = 0; continue; }
      const h = clamp(b.p.y / 3.2); b.som.position.set(b.p.x, .009, b.p.z); b.som.scale.setScalar(mix(.34, 1.1, h)); b.som.material.uniforms.uA.value = mix(.62, .1, h) * some;
      b.rastro.unshift(b.p.clone()); if (b.rastro.length > NT) b.rastro.pop();
      const at = b.fita.geometry.attributes.position, n = b.rastro.length; for (let i = 0; i < NT; i++) { const a = b.rastro[Math.min(i, n - 1)], c = b.rastro[Math.min(i + 1, n - 1)]; tmp.subVectors(a, c); if (tmp.lengthSq() < 1e-8) tmp.set(0, 0, -1); const w = RB * .82 * (1 - i / NT); tmp.cross(tmp2.subVectors(cam.position, a)).normalize().multiplyScalar(w); at.setXYZ(i * 2, a.x + tmp.x, a.y + tmp.y, a.z + tmp.z); at.setXYZ(i * 2 + 1, a.x - tmp.x, a.y - tmp.y, a.z - tmp.z); } at.needsUpdate = true; b.fita.material.uniforms.uF.value = clamp(b.v.length() / 14) * .9 * some;
    }
    for (const a of aneis) if (a.visible) { a.t += dt; const k = a.t / .5; a.scale.setScalar((.12 + .55 * suave(k)) * (.6 + a.f * .6)); a.material.uniforms.uA.value = (1 - k) * .85 * a.f; if (k >= 1) a.visible = false; }
    let mexe = false; for (let i = 0; i < NE; i++) if (est.t[i] < 1.1) { mexe = true; est.t[i] += dt; est.v[i].y -= 5.5 * dt; for (let k = 0; k < 3; k++) est.p[i * 3 + k] += est.v[i].getComponent(k) * dt; if (est.p[i * 3 + 1] < .03) { est.p[i * 3 + 1] = .03; est.v[i].multiplyScalar(.5); est.v[i].y = Math.abs(est.v[i].y); } est.c[i * 4 + 3] = clamp(1.1 - est.t[i]); } else est.c[i * 4 + 3] = 0; est.m.visible = mexe; if (mexe) { est.m.geometry.attributes.position.needsUpdate = est.m.geometry.attributes.c.needsUpdate = true; }
    uRede.uBat.value += dt; quicaIdle(T, dt);
  }
  /* bola quicando antes do saque, na mão de quem está lendo */
  const idle = novaBola(); let faseA = 0;
  function quicaIdle(T, dt) {
    const k = 1 - suave((E.progS - .08) / .3); idle.m.visible = idle.som.visible = k > .02; idle.fita.visible = false; if (k <= .02) return;
    const f = (T / .82) % 1, y = RB + 4 * f * (1 - f) * .92, x = retrato ? -.98 : -.62, z = retrato ? 1.0 : 4.3; if (f < faseA) { anel(x, z, .8 * k); aoQuique && k > .5 && aoQuique(.3); } faseA = f;
    idle.m.position.set(x, y, z); idle.m.scale.setScalar(k); idle.m.rotation.set(T * 1.7, T * .9, .4); idle.som.position.set(x, .009, z); idle.som.scale.setScalar(mix(.34, .7, y)); idle.som.material.uniforms.uA.value = mix(.6, .2, y) * k;
  }
  function tamanho(forca) {
    const r = canvas.parentElement.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)); if (!forca && w === W && h === HH) return; W = w; HH = h; retrato = matchMedia('(max-aspect-ratio: 1/1)').matches; gl.setSize(W, HH, false); cam.aspect = W / HH; cena.halo.material.uniforms.uPx.value = HH * gl.getPixelRatio(); poeCamera(E.progS);
  }
  const vA = V(0, 0, 0);
  function naTela(x, y, z) { vA.set(x, y, z).project(cam); return [(vA.x * .5 + .5) * W, (.5 - vA.y * .5) * HH]; }
  dpr = Math.min(window.devicePixelRatio || 1, dprMax); gl.setPixelRatio(dpr); tamanho(true); atualiza(.016);
  await respira();
  // efeitos compilados fora da linha principal, onde o navegador deixa
  if (gl.extensions.has('KHR_parallel_shader_compile')) await gl.compileAsync(cena, cam); else gl.compile(cena, cam);
  await respira();
  // primeiro desenho aos poucos e num pontinho só da tela: tudo vai para a placa de vídeo sem segurar a página, inclusive o que só aparece mais tarde
  {
    const tudo = []; cena.traverse(o => { if (o.material) { tudo.push([o, o.visible, o.frustumCulled]); o.visible = o.frustumCulled = false; } });
    gl.setScissorTest(true); gl.setScissor(0, 0, 1, 1);
    const vistos = new Set(); let g = [];
    const desenha = async () => { g.forEach(([o]) => { o.visible = true; }); gl.render(cena, cam); g.forEach(([o]) => { o.visible = false; }); g = []; await folga(); };
    for (const x of tudo) { const f = x[0].material.fragmentShader; g.push(x); if (!vistos.has(f) || g.length > 5) { vistos.add(f); await desenha(); } }   // efeito novo vai sozinho, repetido vai em grupo
    await desenha();
    tudo.forEach(([o, v, c]) => { o.visible = v; o.frustumCulled = c; }); gl.setScissorTest(false);
  }
  tamanho(); gl.render(cena, cam);
  return {
    E, gl, cena, cam, sacar, naTela, tamanho: () => tamanho(),
    progresso(p) { E.prog = p; }, pontos(n) { E.pontos = n; }, ponteiro(x, y) { E.px = x; E.py = y; },
    liga(v) { if (v === E.vis && (raf || !v)) return; E.vis = v; if (v && !raf) { ant = performance.now(); raf = requestAnimationFrame(passo); } else if (!v && raf) { cancelAnimationFrame(raf); raf = 0; } },
    quadroFixo(p, pontos, seg = 0) { E.prog = E.progS = p; E.pontos = pontos; for (let t = 0; t < seg; t += 1 / 60) { U.uTempo.value += 1 / 60; atualiza(1 / 60); } if (!seg) atualiza(.016); gl.render(cena, cam); },
  };
}
