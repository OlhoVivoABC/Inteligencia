/* Visual da tela Produção diária: painel.js faz as contas e chama estas funções */
gsap.registerPlugin(Flip);
const CALMO=matchMedia('(prefers-reduced-motion:reduce)');
const COR_ST={ni:'#CBB8DE',nc:'#2B1B3D',ini:'#E6007E',c:'#660099'};
const sitPU=v=>!(v>0)?'zero':v<PU_BAIXA?'baixa':'ok';
const naTela=el=>{const r=el.getBoundingClientRect(); return !document.hidden&&r.width>0&&r.bottom>0&&r.top<innerHeight};

/* número que rola. O <number-flow> guarda os dígitos fora do texto da página, então o valor também vai escrito em .so */
const NUM=(id,cls='')=>`<span class="num ${cls}" data-n="${id}"><number-flow aria-hidden="true"></number-flow><span class="so"></span></span>`;
function por(raiz,id,v,casas=0,suf=''){
  const el=raiz.querySelector(`[data-n="${id}"]`), nf=el.firstChild, ok=isFinite(v), t=ok?fx(v,casas)+suf:'–';
  if(el.lastChild.textContent===t) return; el.lastChild.textContent=t; el.classList.toggle('sem',!ok);
  if(ok){nf.locales='pt-BR'; nf.format={minimumFractionDigits:casas,maximumFractionDigits:casas}; nf.numberSuffix=suf; nf.update(v)}
}

/* um echarts por elemento: nasce quando o elemento ganha tamanho e depois só é atualizado */
const OBS=new ResizeObserver(l=>{for(const {target:el} of l) if(el.clientWidth&&el.clientHeight){el._g?el._g.resize():desenhar(el)}});
function grafico(el,op){ op.animation=!CALMO.matches; el._op=op; if(el._g) el._g.setOption(op); else {OBS.observe(el); if(el.clientWidth&&el.clientHeight) desenhar(el)} }
function desenhar(el){ el._g=echarts.init(el,null,{renderer:'svg'}); el._g.setOption(el._op); if(el._ao) el._ao(el._g) }

/* ---------- 10 indicadores, na ordem do Power BI ---------- */
let atAntes=NaN;
function verIndicadores(X,mesmo){
  const R=$('#cards'), I=[['mo','MO Ativa',X.mo,0,'','mo','Técnicos ativos no dia'],['real','PU Real',X.real,2,'','','Pontos concluídos ÷ técnicos que já pontuaram'],['pp','PU Projeção',X.pp,2,'','','Pontos feitos mais os em aberto × efetividade, por técnico ativo'],
    ['zero','Produção Zero',X.zero,0,'','zero','Técnicos ativos que ainda não pontuaram'],['baixa',`Produção <${fx(PU_BAIXA,1)}`,X.baixa,0,'','baixa','Técnicos que pontuaram, mas menos que '+fx(PU_BAIXA,1)],['ni','Não Iniciado',X.ni,0,'','ni','Ordens não iniciadas e em rota'],['nxm','Não Iniciado x MO',X.nxm,2,'','','Não iniciadas ÷ MO Ativa'],['ef','Efetividade',X.ef*100,0,'%','','Concluídas ÷ (concluídas + não concluídas)']];
  if(!R.firstChild){
    const um=([id,t,,,,det,d])=>det?`<button class="in" data-det="${det}" data-dica="${esc(d)}. Clique para ver a lista"><span>${esc(t)}</span>${NUM(id)}</button>`:`<div class="in" data-dica="${esc(d)}"><span>${esc(t)}</span>${NUM(id)}</div>`;
    R.innerHTML=`<div class="g1">${I.slice(0,3).map(um).join('')}</div><div class="g2">${I.slice(3).map(um).join('')}</div>
      <div class="alvo"><div class="md" data-dica="PU Projeção ÷ meta de ${fx(META_PU,1)}"><div id="medidor" aria-hidden="true"></div><div class="mdv"><span>Atingimento</span>${NUM('at')}</div></div><div class="gap"><span>GAP OVER</span>${NUM('gap')}<div id="metaBox"></div></div></div>`;
    tippyDelegate(R,{target:'[data-dica]',theme:'vivo',delay:[350,0],content:'',onShow:i=>{i.setContent(i.reference.dataset.dica)}});
  }
  for(const [id,,v,c,s] of I) por(R,id,v,c,s);
  por(R,'at',X.at*100,0,'%'); por(R,'gap',X.gap,2);
  $('.alvo').dataset.f=!isFinite(X.at)?'':X.at>=1?'ok':X.at>=.9?'med':'ruim'; verMeta();
  // o medidor vai de 0 a 150% da meta; o risco escuro é a meta
  const v=isFinite(X.at)?Math.max(0,Math.min(1.5,X.at)):0, arco={type:'gauge',startAngle:200,endAngle:-20,min:0,max:1.5,radius:'116%',center:['50%','64%'],axisTick:{show:false},splitLine:{show:false},axisLabel:{show:false},title:{show:false},detail:{show:false}};
  grafico($('#medidor'),{animationDurationUpdate:900,series:[
    {...arco,id:'v',pointer:{show:false},progress:{show:true,width:17,itemStyle:{color:X.at>=1?'#0B7A45':'#E6007E'}},axisLine:{lineStyle:{width:17,color:[[1,'#EADFF1']]}},data:[{value:v}]},
    {...arco,id:'m',animation:false,z:5,detail:{show:true,offsetCenter:['76%','-90%'],color:'#3B1C63',fontFamily:'Mona Sans',fontSize:12.5,fontWeight:600,formatter:'meta'},axisLine:{show:false},progress:{show:false},pointer:{icon:'rect',width:4,length:25,offsetCenter:[0,'-79%'],itemStyle:{color:'#2B1B3D'}},data:[{value:1}]}]});
  if(mesmo&&atAntes<1&&X.at>=1&&naTela(R)) confetti({particleCount:110,spread:80,origin:{x:.86,y:.3},colors:['#660099','#E6007E','#fff'],disableForReducedMotion:true}); // só quando uma base nova bate a meta
  atAntes=X.at;
}

/* ---------- Desempenho Operacional ---------- */
function verGrupos(X){
  const R=$('#desemp');
  if(!R.firstChild){
    R.innerHTML=GR.map(([k,t])=>`<section class="gr" data-g="${k}"><h3>${t}</h3><div class="pilha" aria-hidden="true"></div><div class="lin">${ST.map(([s,n])=>`<button class="li" data-det="${k}|${s}" title="Ver as ordens"><i style="background:${COR_ST[s]}"></i><span>${n}</span>${NUM(s)}</button>`).join('')}<div class="li pj" title="Concluídas mais as abertas × efetividade"><i></i><span>Projeção</span>${NUM('proj')}</div><div class="li ef"><span>Efetividade</span>${NUM('ef')}</div></div></section>`).join('');
    for(const el of R.children){ const k=el.dataset.g, p=el.querySelector('.pilha'), idx=s=>[...ST].reverse().findIndex(x=>x[0]===s);
      p._ao=g=>g.on('click',e=>{const s=[...ST].reverse()[e.seriesIndex]; if(s) abrirDet(k+'|'+s[0],'',p)});
      // passar na linha destaca o pedaço certo da pilha
      for(const b of el.querySelectorAll('button')){const i=idx(b.dataset.det.split('|')[1]); b.onpointerenter=()=>p._g&&p._g.dispatchAction({type:'highlight',seriesIndex:i}); b.onpointerleave=()=>p._g&&p._g.dispatchAction({type:'downplay',seriesIndex:i})}
    }
  }
  for(const [k] of GR){const g=X.g[k], el=R.querySelector(`[data-g="${k}"]`), n=ST.filter(([s])=>g[s]), topo=n[0]&&n[0][0], pe=n.length&&n[n.length-1][0];
    for(const [s] of ST){por(el,s,g[s]); el.querySelector(`[data-det="${k}|${s}"]`).disabled=!g[s]}
    por(el,'proj',Math.round(g.proj)); por(el,'ef',g.c?g.ef*100:NaN,0,'%'); el.classList.toggle('vazia',!g.tot);
    grafico(el.querySelector('.pilha'),{animationDurationUpdate:700,grid:{left:0,right:0,top:2,bottom:2},xAxis:{type:'category',show:false,data:['']},yAxis:{type:'value',show:false,min:0,max:g.tot||1},
      series:[...ST].reverse().map(([s,nome],i)=>({id:s,name:nome,type:'bar',stack:'t',barWidth:'100%',data:[g[s]],cursor:'pointer',itemStyle:{color:COR_ST[s],borderColor:'#fff',borderWidth:g[s]?1:0,borderRadius:[s===topo?6:0,s===topo?6:0,s===pe?6:0,s===pe?6:0]},emphasis:{focus:'series'},blur:{itemStyle:{opacity:.35}},
        // a projeção: até onde as concluídas (embaixo) devem subir
        ...(i?{}:{markLine:{silent:true,symbol:'none',animation:false,label:{show:false},lineStyle:{color:'#2B1B3D',width:2.5,type:[5,3]},data:g.proj>0?[{yAxis:g.proj}]:[]}})}))});
  }
}

/* ---------- tabela por cluster: linhas deslizam ao abrir e fechar; célula pisca quando a base nova muda o número ---------- */
function trocarTabela(tb,html,mesmo){
  const antes=new Map([...tb.querySelectorAll('tr[data-l]')].map(tr=>[tr.dataset.l,{y:tr.offsetTop,t:[...tr.cells].map(c=>c.textContent)}])), abrindo=mesmo===undefined;
  if(antes.size) gsap.killTweensOf(tb.querySelectorAll('tr')); tb.innerHTML=html;
  if(CALMO.matches||!antes.size||!naTela(tb)) return;
  const novas=[];
  for(const tr of tb.querySelectorAll('tr[data-l]')){const a=antes.get(tr.dataset.l);
    if(!a){novas.push(tr);continue}
    if(abrindo&&a.y!==tr.offsetTop) gsap.from(tr,{y:a.y-tr.offsetTop,duration:.38,ease:'power3.out',clearProps:'transform'});
    if(mesmo) [...tr.cells].forEach((c,i)=>{if(i&&c.textContent!==a.t[i]) c.classList.add('mudou')});
  }
  if(abrindo&&novas.length) gsap.from(novas,{y:-18,opacity:0,duration:.3,stagger:Math.min(.03,.25/novas.length),ease:'power2.out',clearProps:'transform,opacity'});
}

/* ---------- Equipe agora: uma peça por técnico ---------- */
const MODOS=[['sit','Situação'],['gte','Gerente'],['coord','Coordenador'],['sup','Supervisor']];
const SITS=[['zero','Produção zero'],['baixa',''],['ok','']];
let modoEq='sit'; const PECAS=new Map(); let eqAnt='', eqArg=null, eqAte=0;
const dica=el=>{const t=el._t; return `<b>${esc(t.nome)}</b><br>Supervisor: ${esc(t.sup)}<br>PU ${fx(t.pu,2)}`}; // lida na hora: o PU pode ter mudado
function verEquipe(mo,X){
  const R=$('#eq'); eqArg=[mo,X]; SITS[1][1]='Abaixo de '+fx(PU_BAIXA,1); SITS[2][1]=fx(PU_BAIXA,1)+' ou mais';
  if(!R.firstChild){
    R.innerHTML=`<div class="eqc"><h2 id="eqT">Equipe agora</h2><div class="leg">${SITS.map(([s,t])=>`<span><i class="${s}"></i>${t}</span>`).join('')}<span class="nota">A peça enche até a meta de PU ${fx(META_PU,1)}</span></div><div class="modos" role="group" aria-label="Agrupar por">${MODOS.map(([k,t])=>`<button data-m="${k}" aria-pressed="${k===modoEq}">${t}</button>`).join('')}</div></div><div class="eqg"></div>`;
    R.querySelector('.modos').onclick=e=>{const b=e.target.closest('[data-m]'); if(!b) return; modoEq=b.dataset.m; for(const x of b.parentNode.children) x.setAttribute('aria-pressed',x===b); verEquipe(...eqArg)};
    const g=R.querySelector('.eqg');
    tippyDelegate(g,{target:'.tec',theme:'vivo',allowHTML:true,duration:[120,60],content:'',onShow:i=>{i.setContent(dica(i.reference))}});
    // 600 peças não podem virar 600 paradas do Tab: uma recebe o foco e as setas andam
    g.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key]; if(!d||!e.target.matches('.tec')) return; e.preventDefault(); const l=[...g.querySelectorAll('.tec')], n=l[l.indexOf(e.target)+d]; if(n){e.target.tabIndex=-1;n.tabIndex=0;n.focus()}});
  }
  const vis=new Map(); for(const t of mo) if(!vis.has(t.idt)) vis.set(t.idt,{...t,pu:X.pt.get(t.idt)||0});
  const L=[...vis.values()].map(t=>({...t,sit:sitPU(t.pu)})).sort((a,b)=>b.pu-a.pu||a.nome.localeCompare(b.nome));
  const chave=modoEq+JSON.stringify(L.map(t=>[t.idt,t.pu,t.nome,t.gte,t.coord,t.sup])); if(chave===eqAnt) return; eqAnt=chave;
  const palco=R.querySelector('.eqg'), velhas=[...palco.querySelectorAll('.tec')], anima=!CALMO.matches&&velhas.length&&naTela(palco), estado=anima&&Flip.getState(velhas,{simple:true});
  Flip.killFlipsOf(velhas); if(velhas.length) gsap.killTweensOf(velhas); if(performance.now()<eqAte) gsap.set(velhas,{clearProps:'transform,opacity'}); // só se a anterior ainda andava
  const gs=grupos(L,modoEq), nomes=modoEq==='sit'?SITS.map(s=>s[0]).filter(s=>gs.has(s)):[...gs.keys()].sort((a,b)=>/^\(/.test(a)-/^\(/.test(b)||gs.get(b).length-gs.get(a).length||a.localeCompare(b));
  const foco=document.activeElement, frag=document.createDocumentFragment(), novas=[];
  for(const n of nomes){const l=gs.get(n), s=modoEq==='sit', q=document.createElement('div'), z=l.filter(t=>t.sit==='zero').length; q.className='eqb'; q.style.setProperty('--n',l.length);
    q.innerHTML=`<button class="eqh" data-det="${s&&n!=='ok'?n:'mo'}" ${s?'':`data-q="${esc(n)}"`} title="Ver a lista"${s&&n==='ok'?' disabled':''}><b>${esc(s?SITS.find(x=>x[0]===n)[1]:n)}</b><span>${fmt(l.length)} ${l.length===1?'técnico':'técnicos'}${s||!z?'':', '+fmt(z)+' em zero'}</span></button><div class="pcs"></div>`;
    for(const t of l){let p=PECAS.get(t.idt); if(!p){PECAS.set(t.idt,p=document.createElement('button')); p.tabIndex=-1; p.dataset.det='mo'} if(!p.isConnected) novas.push(p);
      p._t=t; p.dataset.q=t.nome; p.className='tec '+t.sit; p.style.setProperty('--p',Math.min(100,t.pu/META_PU*100).toFixed(0)+'%'); p.setAttribute('aria-label',`${t.nome}, supervisor ${t.sup}, PU ${fx(t.pu,2)}`); q.lastChild.append(p)}
    frag.append(q)}
  if(!L.length){const p=document.createElement('p'); p.textContent='Nenhum técnico ativo neste filtro.'; frag.append(p)}
  palco.replaceChildren(frag); for(const id of PECAS.keys()) if(!vis.has(id)) PECAS.delete(id);
  if(!palco.querySelector('.tec[tabindex="0"]')){const p=palco.querySelector('.tec'); if(p) p.tabIndex=0}
  if(foco&&foco!==document.activeElement&&foco.isConnected&&foco.matches('.tec')) foco.focus({preventScroll:true});
  if(anima){eqAte=performance.now()+1200; const ficam=velhas.filter(p=>p.isConnected);
    if(ficam.length) Flip.from(estado,{targets:ficam,simple:true,duration:.75,ease:'power3.inOut',stagger:{amount:.2},clearProps:'transform'});
    if(novas.length) gsap.from(novas,{scale:0,duration:.35,delay:.35,stagger:{amount:.25},ease:'back.out(1.6)',clearProps:'transform'})}
}

/* ---------- lista: painel que sobe do rodapé e deixa os números de cima à vista ---------- */
let detAberto=false, voltarPara=null;
function verDetalhe(abre){
  const d=$('#det'); for(const b of document.querySelectorAll('#cheio [data-det]')) b.classList.toggle('sel',abre&&b.dataset.det===DET&&(b.dataset.q||'')===busca);
  if(abre===detAberto) return; detAberto=abre; gsap.killTweensOf(d); $('#cheio').classList.toggle('comdet',abre);
  if(abre){d.hidden=false; d.tabIndex=-1; d.focus({preventScroll:true}); if(CALMO.matches) gsap.set(d,{yPercent:0}); else gsap.fromTo(d,{yPercent:100},{yPercent:0,duration:.42,ease:'power3.out',clearProps:'transform'})}
  else {if(d.contains(document.activeElement)&&voltarPara?.isConnected) voltarPara.focus({preventScroll:true}); if(CALMO.matches) d.hidden=true; else gsap.to(d,{yPercent:100,duration:.26,ease:'power2.in',onComplete:()=>{d.hidden=true;gsap.set(d,{clearProps:'transform'})}})}
}
function mostrarOrigem(el){ // se o número clicado ficou atrás do painel, a página sobe até ele aparecer
  voltarPara=el; if(!el?.isConnected) return; const f=el.getBoundingClientRect().bottom-(innerHeight-$('#det').offsetHeight)+14; if(f>0) scrollBy({top:f,behavior:CALMO.matches?'auto':'smooth'});
}

/* ---------- Meta de PU: texto para todos, editável para o gestor ---------- */
function verMeta(){
  const box=$('#metaBox'); if(!box) return;
  const g=$('.gap'), md=$('.md'); // mantém as dicas com a meta atual
  if(g) g.dataset.dica='PU Projeção − a meta de PU ('+fx(META_PU,1)+')';
  if(md) md.dataset.dica='PU Projeção ÷ a meta de PU ('+fx(META_PU,1)+')';
  if(box._ed) return; // está sendo editada: não sobrescreve o campo
  box.innerHTML = GESTOR
    ? `<button class="meta-ed" title="Mudar a meta de PU (vale para todos)">Meta de PU <b>${fx(META_PU,1)}</b></button>`
    : `<small>Meta de PU ${fx(META_PU,1)}</small>`;
}
function editarMeta(){
  const box=$('#metaBox'); if(!box||box._ed||!GESTOR) return; box._ed=true;
  box.innerHTML=`<form class="meta-f"><label>Nova meta de PU<input type="text" inputmode="decimal" value="${fx(META_PU,1)}" aria-label="Nova meta de PU"></label><div class="meta-b"><button type="submit">Salvar</button><button type="button" class="x">Cancelar</button></div></form>`;
  const f=box.querySelector('form'), i=box.querySelector('input'); i.focus(); i.select();
  const sair=()=>{box._ed=false; verMeta()};
  f.querySelector('.x').onclick=sair;
  i.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();sair()}});
  f.onsubmit=e=>{e.preventDefault(); const v=numPl(i.value);
    if(v==null||v<=0){i.classList.add('erro'); i.select(); return}
    box._ed=false; verMeta(); // mostra o novo valor já; o banco confirma em seguida
    Acesso.gravarMeta(v).then(()=>aplicarMeta(v)).catch(er=>{aviso('Não deu para salvar a meta: '+erroPt(er))});
  };
}
document.addEventListener('click',e=>{ if(e.target.closest('.meta-ed')) editarMeta(); });
