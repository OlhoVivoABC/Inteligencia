/* Visual da entrada e da estrutura. Não toca em conta nenhuma.
   Entrada: a equipe do dia vista de cima, uma multidão de peças que se organiza e forma a hora e a data de agora
   (antes do login não há dado do painel, então a cena só mostra o relógio, que é verdadeiro). */
(()=>{
const calmo=matchMedia('(prefers-reduced-motion: reduce)'), login=$('#login'), app=$('#app');

/* ================= Cena do login (OGL) ================= */
const VS=`attribute vec3 position,normal;attribute vec4 lugar;attribute vec2 passo;attribute vec3 cor;
uniform mat4 viewMatrix,projectionMatrix;uniform float S;varying vec3 vN,vC;varying float vA;
void main(){vec3 p=position*S;float h=p.y;p.xz+=passo*h;p+=lugar.xyz;vN=normal;vC=mix(cor,vec3(1.),lugar.w);vA=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FS=`precision highp float;varying vec3 vN,vC;varying float vA;
void main(){vec3 n=normalize(vN);float l=clamp(dot(n,normalize(vec3(-.45,.8,.5))),0.,1.);float w=step(.99,min(vC.r,min(vC.g,vC.b)));vec3 s=mix(vC*vec3(.62,.40,.74),vec3(.96,.62,.90),w);
vec3 c=mix(s,vC,smoothstep(.05,.8,l))*mix(mix(.66,.84,w),1.,smoothstep(0.,.8,vA));c+=pow(l,24.)*.16;gl_FragColor=vec4(c,1.);}`;
const VC=`attribute vec2 position;attribute vec4 lugar;uniform mat4 viewMatrix,projectionMatrix;uniform float S;varying vec2 v;varying float a;
void main(){v=position;float k=1.+lugar.y/S*.25;a=.5/k;gl_Position=projectionMatrix*viewMatrix*vec4(lugar.x+(position.x*.78*k+.22)*S,.002,lugar.z+(position.y*.62*k-.1)*S,1.);}`;
const FC=`precision highp float;varying vec2 v;varying float a;void main(){float d=a*smoothstep(1.,.25,length(v));gl_FragColor=vec4(vec3(.13,0.,.22)*d,d);}`;

function capsula(r,h){ // perfil girado: meia esfera embaixo, corpo reto, meia esfera em cima
  const P=[],N=[],I=[],L=12,A=4; let q=0;
  for(const t of [0,1]) for(let i=0;i<=A;i++){const a=(t?0:-Math.PI/2)+i/A*Math.PI/2; for(let j=0;j<=L;j++){const b=j/L*Math.PI*2,c=Math.cos(a),n=[c*Math.cos(b),Math.sin(a),c*Math.sin(b)]; P.push(n[0]*r,(t?h-r:r)+n[1]*r,n[2]*r);N.push(...n)} q++}
  for(let i=0;i<q-1;i++) for(let j=0;j<L;j++){const a=i*(L+1)+j,b=a+L+1; I.push(a,b,a+1,b,b+1,a+1)}
  return {P:new Float32Array(P),N:new Float32Array(N),I:new Uint16Array(I)};
}
const LINHAS=15, REF='00:00'; // altura do algarismo em peças
function letras(t){ // desenha o texto e devolve onde ficam as peças, em passos da grade
  const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true}),u=8,f='900 '+u*LINHAS/.73+'px "Mona Sans",Arial'; g.font=f;
  const w=g.measureText(t).width, ref=Math.max(g.measureText(REF).width,g.measureText('00/00').width); c.width=Math.ceil(w)+u*2; c.height=u*(LINHAS+3); g.font=f; g.textBaseline='alphabetic'; g.fillText(t,u,u*(LINHAS+1));
  const d=g.getImageData(0,0,c.width,c.height).data, o=[], dz=.84;
  for(let l=0;l*dz<LINHAS+2;l++) for(let k=0;k*u<c.width;k++){const x=(k+(l%2?.5:0))*u,y=(l*dz+.6)*u; let s=0; for(let a=-2;a<3;a+=2)for(let b=-2;b<3;b+=2){const i=((Math.round(y+a)*c.width)+Math.round(x+b))*4+3; s+=d[i]||0} if(s>9*120) o.push({x:(x-c.width/2)/u,z:(y-c.height/2)/u*1.22})}
  return {o,larg:ref/u};
}

let cena=null;
function abrirCena(){
  if(cena||!window.OGL||login.hidden) return;
  const {Renderer,Camera,Geometry,Program,Mesh,Transform,Vec3}=OGL, cv=document.createElement('canvas'); let R;
  try{ if(!cv.getContext('webgl2')&&!cv.getContext('webgl')) return; const c2=document.createElement('canvas'); R=new Renderer({canvas:c2,alpha:true,premultipliedAlpha:true,antialias:true,dpr:Math.min(devicePixelRatio||1,1.5)}) }catch(e){return}
  cv.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); // era só para conferir se há WebGL
  const gl=R.gl, tela=gl.canvas, fim=new AbortController(), sg={signal:fim.signal}; tela.setAttribute('aria-hidden','true'); login.prepend(tela); gl.clearColor(0,0,0,0);
  const N=innerWidth<760?620:920, cam=new Camera(gl,{fov:30,near:1,far:60}); cam.position.set(0,15.2,12.6); cam.lookAt([0,0,0]);
  const lugar=new Float32Array(N*4), passo=new Float32Array(N*2), cor=new Float32Array(N*3), P=[];
  const pal=[[.90,0,.49],[1,.36,.69],[.62,.22,.86],[.27,.03,.44],[.80,.52,.97]];
  for(let i=0;i<N;i++){cor.set(pal[Math.random()**1.3*pal.length|0],i*3); P.push({x:0,z:0,vx:0,vz:0,y:0,vy:0,m:0,tx:0,tz:0,on:false,f:Math.random()*6.28,r:.7+Math.random()*.6,pula:0,vai:0})}
  const G=capsula(.42,1.35), inst={lugar:{instanced:1,size:4,data:lugar,usage:gl.DYNAMIC_DRAW}}, S={value:1}, raiz=new Transform();
  const gP=new Geometry(gl,{position:{size:3,data:G.P},normal:{size:3,data:G.N},index:{data:G.I},...inst,passo:{instanced:1,size:2,data:passo,usage:gl.DYNAMIC_DRAW},cor:{instanced:1,size:3,data:cor}});
  const gS=new Geometry(gl,{position:{size:2,data:new Float32Array([-1,-1,1,-1,-1,1,1,1])},lugar:{...inst.lugar}});
  const pS=new Program(gl,{vertex:VC,fragment:FC,uniforms:{S},transparent:true,depthTest:false,depthWrite:false,cullFace:false}); pS.setBlendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const mS=new Mesh(gl,{geometry:gS,program:pS,mode:gl.TRIANGLE_STRIP,frustumCulled:false}), mP=new Mesh(gl,{geometry:gP,program:new Program(gl,{vertex:VS,fragment:FS,uniforms:{S},cullFace:false}),frustumCulled:false});
  mS.setParent(raiz); mP.setParent(raiz);

  const v=new Vec3(); let W=1,H=1; // ponto do chão que está sob um pixel da tela
  const chao=(px,py)=>{v.set(px/W*2-1,1-py/H*2,.5); cam.unproject(v); const c=cam.position,k=-c.y/(v.y-c.y); return {x:c.x+(v.x-c.x)*k,z:c.z+(v.z-c.z)*k}};
  const area=(e,m)=>{const b=e.getBoundingClientRect(),o=login.getBoundingClientRect(),q=[[b.left-m,b.top-m],[b.right+m,b.top-m],[b.left-m,b.bottom+m*1.6],[b.right+m,b.bottom+m*1.6]].map(([x,y])=>chao(x-o.left,y-o.top)); return {a:Math.min(...q.map(p=>p.x)),b:Math.max(...q.map(p=>p.x)),c:Math.min(...q.map(p=>p.z)),d:Math.max(...q.map(p=>p.z))}};
  let casas=[], centro={x:0,z:0}, modo='hora', texto='';
  const agora=()=>{const d=new Date(),n=x=>String(x).padStart(2,'0'); return modo==='hora'?n(d.getHours())+':'+n(d.getMinutes()):n(d.getDate())+'/'+n(d.getMonth()+1)};

  function medir(){ // refaz as contas de espaço: a multidão desvia dos textos e do cartão
    W=login.clientWidth; H=login.clientHeight; R.setSize(W,H); cam.perspective({aspect:W/H}); cam.updateMatrixWorld();
    const o=login.getBoundingClientRect(), t=$('#login .v').getBoundingClientRect().bottom-o.top, b=$('.ap').getBoundingClientRect().top-o.top, k=$('#cartao').getBoundingClientRect(), dir=W>860?k.left-o.left-30:W-14, esq=W>860?44:14;
    const cy=(t+b)/2+6, e=chao(esq,cy), d=chao(dir,cy), alt=chao(W/2,b-16).z-chao(W/2,t+14).z, L=letras(REF).larg;
    S.value=Math.min((d.x-e.x)/(L+1),alt/(LINHAS*1.22+2)); centro={x:(e.x+d.x)/2,z:e.z};
    const s=S.value, fora=[$('#login .v'),$('.ap'),$('#cartao')].map(x=>area(x,12)), mx=(L/2+1.2)*s, mz=(LINHAS*.61+1.6)*s; fora.push({a:centro.x-mx,b:centro.x+mx,c:centro.z-mz,d:centro.z+mz});
    const q=[chao(-30,-20),chao(W+30,-20),chao(-30,H+50),chao(W+30,H+50)], x0=Math.min(...q.map(p=>p.x)),x1=Math.max(...q.map(p=>p.x)),z0=q[0].z,z1=q[2].z; casas=[];
    let dist=2.6*s; for(let n=0;n<60000&&casas.length<N;n++){ if(n%4000===3999) dist*=.86; // espalha sem encavalar
      const p={x:x0+Math.random()*(x1-x0),z:z0+Math.random()*(z1-z0)}, l=q[0].x+(q[2].x-q[0].x)*(p.z-z0)/(z1-z0); if(Math.abs(p.x)>Math.abs(l)) continue;
      if(fora.some(f=>p.x>f.a&&p.x<f.b&&p.z>f.c&&p.z<f.d)) continue; let ok=true; for(const c of casas) if((c.x-p.x)**2+(c.z-p.z)**2<dist*dist){ok=false;break} if(ok) casas.push(p)}
    while(casas.length<N) casas.push({x:x1+4*s+Math.random()*3,z:z0-3*s}); // sobra espera fora do quadro
  }
  function formar(ja){ // cada lugar do número chama a peça livre mais perto
    texto=agora(); const s=S.value, {o}=letras(texto), livre=new Set(P), cs=casas.slice(0,Math.max(0,N-o.length)); // as primeiras casas já são as mais espalhadas
    for(const l of o.sort(()=>Math.random()-.5)){ if(!livre.size) break; const x=centro.x+l.x*s,z=centro.z+l.z*s; let m=null,md=1e9; for(const p of livre){const d=(p.x-x)**2+(p.z-z)**2-(p.on?s*s*4:0); if(d<md){md=d;m=p}} livre.delete(m); Object.assign(m,{tx:x,tz:z,on:true,vai:ja?0:Math.random()*.5}) }
    for(const p of livre){ let i=0,md=1e9; for(let j=0;j<Math.min(cs.length,120);j++){const d=(cs[j].x-p.x)**2+(cs[j].z-p.z)**2; if(d<md){md=d;i=j}} const c=cs.splice(i,1)[0]; Object.assign(p,{tx:c.x,tz:c.z,on:false,vai:ja?0:Math.random()*.4}) }
    if(ja) for(const p of P){p.x=p.tx;p.z=p.tz;p.m=+p.on}
  }
  const onda=(x,z,f)=>{for(const p of P){const d=Math.hypot(p.x-x,p.z-z); p.pula=T+d*.055; p.forca=f/(1+d*.12)}};

  let T=0, ult=0, raf=0, mexido=0, rato=null, seg=-1, troca=9, lento=0;
  function pintar(){ P.forEach((p,i)=>{const h=Math.hypot(p.vx,p.vz)/S.value,a=Math.abs(Math.sin(p.f*3))*Math.min(1,h*.16)*S.value*.55; lugar[i*4]=p.x;lugar[i*4+1]=p.y+a;lugar[i*4+2]=p.z;lugar[i*4+3]=p.m; const k=.045/S.value; passo[i*2]=Math.max(-.35,Math.min(.35,p.vx*k));passo[i*2+1]=Math.max(-.35,Math.min(.35,p.vz*k))});
    gP.attributes.lugar.needsUpdate=gP.attributes.passo.needsUpdate=gS.attributes.lugar.needsUpdate=true; R.render({scene:raiz,camera:cam}) }
  function andar(dt){
    const s=S.value, vm=26*s, rr=5.2*s;
    for(const p of P){
      if(p.vai>0) p.vai-=dt; else {
        const gx=p.on?0:Math.cos(T*.35*p.r+p.f)*.55*s, gz=p.on?0:Math.sin(T*.3*p.r+p.f*2)*.45*s; // quem está solto passeia perto do lugar
        let ax=(p.tx+gx-p.x)*4.2, az=(p.tz+gz-p.z)*4.2; const l=Math.hypot(ax,az); if(l>vm){ax*=vm/l;az*=vm/l}
        if(rato){const dx=p.x-rato.x,dz=p.z-rato.z,d=Math.hypot(dx,dz)||.01; if(d<rr){const f=(1-d/rr)*46*s; ax+=dx/d*f; az+=dz/d*f}}
        const c=1-Math.exp(-dt*7); p.vx+=(ax-p.vx)*c; p.vz+=(az-p.vz)*c; p.x+=p.vx*dt; p.z+=p.vz*dt; }
      if(p.pula&&T>p.pula){p.vy=p.forca*s;p.pula=0}
      if(p.vy||p.y>0){p.y+=p.vy*dt;p.vy-=46*s*dt;if(p.y<=0){p.y=0;p.vy=0}}
      p.f+=dt*(.25+Math.min(4,Math.hypot(p.vx,p.vz)/s*.3)); p.m+=((p.on?1:0)-p.m)*(1-Math.exp(-dt*5));
    }
  }
  function quadro(t){
    raf=requestAnimationFrame(quadro); if(t-mexido>25000&&t-ult<32) return; // ninguém mexendo: metade dos quadros
    const real=(t-ult)/1000, dt=Math.min(.04,real||.016); ult=t; T+=dt;
    if(real>.045&&real<.5&&++lento===40) {R.dpr=Math.min(1,R.dpr*.7);R.setSize(W,H)} // máquina lenta: menos pixels
    const g=new Date().getSeconds(); if(g!==seg){seg=g; if(modo==='hora') for(const p of P) if(p.on&&Math.abs(p.tx-centro.x)<1.7*S.value&&!p.y) p.vy=9*S.value; if(agora()!==texto) formar()}
    if(T>troca){modo=modo==='hora'?'data':'hora'; troca=T+(modo==='hora'?14:6); formar()}
    andar(dt); pintar();
  }
    function ligar(){ cancelAnimationFrame(raf); raf=0; if(document.hidden) return; if(calmo.matches){formar(true);pintar();return} ult=performance.now(); raf=requestAnimationFrame(quadro) }
  const onde=e=>{const o=login.getBoundingClientRect(); return chao(e.clientX-o.left,e.clientY-o.top)};
  login.addEventListener('pointermove',e=>{mexido=performance.now(); rato=e.target===tela?onde(e):null},sg);
  for(const n of ['pointerleave','pointerup','pointercancel']) login.addEventListener(n,e=>{if(n==='pointerleave'||e.pointerType!=='mouse') rato=null},sg);
  tela.addEventListener('pointerdown',e=>{ if(calmo.matches) return; mexido=performance.now(); const c=onde(e); if(e.pointerType!=='mouse') rato=c; // clique: susto em volta e a multidão troca hora por data
    onda(c.x,c.z,17); for(const p of P){const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz)||.01,f=70*S.value*Math.exp(-d*.45); p.vx+=dx/d*f;p.vz+=dz/d*f}
    modo=modo==='hora'?'data':'hora'; troca=T+(modo==='hora'?14:8); setTimeout(()=>cena&&formar(),380) },sg);
  const card=$('#cartao');
  card.addEventListener('input',()=>{mexido=performance.now(); for(let i=0;i<14;i++) P[Math.random()*N|0].vy=(9+Math.random()*6)*S.value},sg); // digitou, alguém pula
  card.addEventListener('submit',()=>{const c=chao(W*.8,H*.6); onda(c.x,c.z,15)},sg);
  const ro=new ResizeObserver(()=>{medir(); formar(calmo.matches); if(calmo.matches) pintar()}); 
  document.addEventListener('visibilitychange',ligar,sg); calmo.addEventListener('change',ligar,sg);
  const relogio=setInterval(()=>{if(calmo.matches&&agora()!==texto){formar(true);pintar()}},5000);
  tela.addEventListener('webglcontextlost',e=>{e.preventDefault();fecharCena()},sg);
  cena={fim(){cancelAnimationFrame(raf);clearInterval(relogio);ro.disconnect();fim.abort();tela.remove();gl.getExtension('WEBGL_lose_context')?.loseContext()}};
  const comecar=()=>{ if(!cena) return; medir(); for(const [i,p] of P.entries()){const c=casas[i];p.x=c.x;p.z=c.z} formar(calmo.matches); ro.observe(login); ro.observe(card); ro.observe($('.ap')); ligar() };
  document.fonts.load('900 40px "Mona Sans"','0123456789:/').then(comecar,comecar); // a forma dos números depende da fonte
}
function fecharCena(){ if(cena){const c=cena;cena=null;c.fim()} }

let viuLogin=false;
new MutationObserver(()=>{
  if(!login.hidden){viuLogin=true;return abrirCena()}
  fecharCena(); if(viuLogin&&!app.hidden&&!calmo.matches){viuLogin=false; gsap.fromTo(app,{clipPath:'circle(0% at 78% 50vh)'},{clipPath:'circle(150% at 78% 50vh)',duration:.7,ease:'power2.inOut',clearProps:'clipPath'})} // o painel abre a partir do cartão
}).observe(login,{attributes:true,attributeFilter:['hidden']});
if(!login.hidden){viuLogin=true;abrirCena()}

/* ================= Abas e troca de tela ================= */
gsap.registerPlugin(Flip);
const abas=$('.abas'), placa=document.createElement('i'), telas=['#producao','#planejamento-fds','#planejamento-du']; placa.className='pl-aba'; placa.setAttribute('aria-hidden','true'); abas.prepend(placa); abas.classList.add('viva');
const atualA=()=>abas.querySelector('[aria-current]'), assenta=()=>{const a=atualA(); if(a&&a.offsetWidth) gsap.set(placa,{x:0,left:a.offsetLeft,width:a.offsetWidth})};
let estado=null, vinha=0; const itens=()=>[placa,...abas.querySelectorAll('a')];
// o popstate chega antes do hashchange, com a aba antiga ainda marcada: dá para fotografar o antes
addEventListener('popstate',()=>{Flip.killFlipsOf(itens()); vinha=telas.indexOf(atualA()?.hash); estado=calmo.matches?null:Flip.getState(itens())});
addEventListener('hashchange',()=>{ $('.conta').open=false; assenta(); const i=telas.indexOf(atualA()?.hash); if(!estado||i===vinha) return;
  Flip.from(estado,{duration:.42,ease:'power3.out',onComplete:assenta});
  const alvo=$('#pl').hidden?$('#pProd'):$('#pl'); gsap.fromTo(alvo,{x:i>vinha?46:-46,opacity:.35},{x:0,opacity:1,duration:.26,ease:'power3.out',overwrite:true,clearProps:'transform,opacity'}); estado=null; // entra pelo lado da aba
});
new ResizeObserver(()=>{if(!Flip.isFlipping(placa)) assenta()}).observe(abas); document.fonts.ready.then(assenta);

const conta=$('.conta');
document.addEventListener('click',e=>{if(conta.open&&!conta.contains(e.target)) conta.open=false});
conta.addEventListener('keydown',e=>{if(e.key==='Escape'&&conta.open){conta.open=false;conta.firstElementChild.focus()}});

/* ================= Tela vazia e arrastar planilha ================= */
const vz=$('#vazio'), fila=vz.querySelector('.pecas'); fila.innerHTML='<i></i>'.repeat(15); const pcs=[...fila.children]; let pulo=null;
const salta=(e,d=0)=>gsap.timeline({delay:d}).to(e,{scaleY:.72,scaleX:1.18,duration:.1,transformOrigin:'50% 100%'}).to(e,{y:-44,scaleY:1.12,scaleX:.94,duration:.26,ease:'power2.out'}).to(e,{y:0,scaleY:1,scaleX:1,duration:.24,ease:'power2.in'}).to(e,{scaleY:.8,scaleX:1.12,duration:.07,yoyo:true,repeat:1});
function verVazio(){ // pula em fila só enquanto está abrindo; parado, as peças respondem ao ponteiro
  const abrindo=!app.hidden&&!vz.hidden&&!$('#pProd').hidden&&/^Abrindo/.test($('#vzT').textContent); $('#vzBt').hidden=!/^Nenhuma/.test($('#vzT').textContent);
  if(abrindo&&!pulo&&!calmo.matches){pulo=gsap.timeline({repeat:-1,repeatDelay:.35}); pcs.forEach((p,i)=>pulo.add(salta(p),i*.07))} else if(!abrindo&&pulo){pulo.kill();pulo=null;gsap.set(pcs,{clearProps:'transform'})}
}
const ov=new MutationObserver(verVazio); for(const e of [app,vz,$('#pProd')]) ov.observe(e,{attributes:true,attributeFilter:['hidden']}); ov.observe($('#vzT'),{childList:true,characterData:true,subtree:true}); verVazio();
fila.addEventListener('pointerover',e=>{if(e.target.matches('i')&&!pulo&&!calmo.matches&&!gsap.isTweening(e.target)) salta(e.target)});
$('#vzBt').onclick=()=>$('#btCar').click();
const solta=$('#soltar'); let some=0;
document.addEventListener('dragover',e=>{ if(app.hidden||!e.dataTransfer?.types.includes('Files')) return; solta.hidden=false; clearTimeout(some); some=setTimeout(()=>solta.hidden=true,250) }); // dragover repete enquanto está sobre a página
document.addEventListener('drop',()=>{clearTimeout(some);solta.hidden=true});
})();
