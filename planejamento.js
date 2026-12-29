/* ================= Planejamento FDS e DU =================
   Téc. nec. = meta × pontos por ordem ÷ PU. O total soma os valores quebrados e só arredonda para cima no fim.
   PU: o geral vale para todas; o digitado na linha vale só para aquela atividade.
   Pontos por ordem = média da tabela de PU nas ordens daquela atividade na base atual (primeiro do cluster; se não houver, de toda a base).
   Digitar na linha substitui a média; apagar volta para ela.
   Téc. plan. = quantos técnicos o gestor vai colocar em cada atividade
   PU com o planejado = meta × pontos por ordem ÷ téc. plan. (no total: soma dos pontos das atividades que têm técnico planejado ÷ soma dos planejados)
   "Feito hoje" só aparece quando o dia da base combina com a tela: sábado e domingo no FDS, os outros no DU.
   Só o gestor salva (Firestore painel/plan_...). As outras pessoas podem simular, sem gravar. */
const AT_PL=[['inst','Instalação'],['prev','Preventiva'],['rep','Reparo'],['serv','Serviços'],['me','M.E.'],['ret','Retiradas']];
const ES_PL=[['altas','Altas'],['b2b','Altas B2B'],['rep','Reparo'],['me','ME'],['serv','Serviços']];
const PAGS={producao:'Painel de produção diária','planejamento-fds':'Planejamento FDS','planejamento-du':'Planejamento DU'};
const ativPl=r=>/prevent/i.test(r.tipo)?'prev':({'Instalação':'inst','Reparo':'rep','Mudança de endereço':'me','Desconexão':'ret'})[r.nat]||'serv';
const numPl=s=>{s=String(s??'').trim(); if(!s) return null; const v=parseFloat(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s); return isFinite(v)&&v>=0?v:null};
const txPl=v=>v==null?'':String(v).replace('.',',');
const novoPl=()=>({m:{},u:{},pt:{},pu:null,tp:{},est:{},lim:{}});
const PL={}, SUJO=new Set(); let pag='producao', clPl='ABC';
const parado=matchMedia('(prefers-reduced-motion: reduce)').matches;
const chPl=(p=pag,c=clPl)=>(p==='planejamento-fds'?'fds':'du')+'_'+c;
const atualPl=()=>(PL[chPl()]=PL[chPl()]||{salvo:novoPl(),d:novoPl()});

function pontosPl(){ // pontos médios por atividade
  const x={}; for(const [k] of AT_PL){const t=OS.filter(r=>r.k===k), c=t.filter(r=>r.cl===clPl), l=c.length?c:t; x[k]=APOIO.pontos&&l.length?soma(l,'p1')/l.length:null} return x }
function diaCombina(){ const r=OS.find(r=>r.dia), d=r&&dataHora(r.dia); if(!d) return false; return [0,6].includes(d.getDay())===(pag==='planejamento-fds') }

/* ---------- apresentação: números que rolam, peças, gráficos ---------- */
gsap.registerPlugin(Flip);
const NOME_PL=Object.fromEntries(AT_PL), semMov=()=>parado||document.hidden, r2=v=>Math.round(v*100)/100;
const cartoes=matchMedia('(max-width:900px)'); // abaixo disso cada linha vira cartão e o gráfico sai da tabela
let gPU=null, gSaldo=null, RES={}, larg=0; // RES.cobre = o planejado cobre o necessário, sem pendência
/* number-flow desenha; o span ao lado guarda o valor final como texto (leitor de tela, cópia e testes) */
function rola(e,v,c=0,suf=''){
  if(!e._t){e.innerHTML='<span class="so-ler"></span><number-flow aria-hidden="true"></number-flow>';e._t=e.firstChild;e._n=e.lastChild;e._n.locales='pt-BR'}
  const ok=v!=null&&isFinite(v), t=ok?fx(v,c)+suf:'–'; if(e._t.textContent===t) return;
  e._t.textContent=t; e.classList.toggle('nada',!ok); if(!ok) return;
  e._n.format={minimumFractionDigits:c,maximumFractionDigits:c}; e._n.numberSuffix=suf; e._n.animated=!semMov(); e._n.update(v);
}
function poeVal(i,v){ // escreve no campo rolando do valor antigo ao novo; o plano (d) já tem o valor final
  i._tw?.kill(); i.classList.remove('erro'); const fim=txPl(v), de=numPl(i.value)??0;
  if(i.value===fim) return; if(v==null||semMov()||i===document.activeElement){i.value=fim;return}
  const c=(fim.split(',')[1]||'').length, o={n:de}; i._tw=gsap.to(o,{n:v,duration:.3,ease:'power2.out',onUpdate(){i.value=txPl(+o.n.toFixed(c))},onComplete(){i.value=fim}});
}
const LAR={1:13,5:23}, larPeca=u=>LAR[u]||25;
/* Mesa: vaga vazia = necessário, peça branca = planejado, parte lilás = sobra. A peça passa a valer 5, 10, 20… quando 1 a 1 não cabe em duas fileiras */
function pecas(k,q,nec,anima=true,semNec=false){
  const m=$(`#pl [data-l=${k}] .mesa`), w=m.clientWidth, max=Math.max(q,nec); if(!w) return;
  const cabe=u=>Math.floor((w+3)/(larPeca(u)+3))*2, u=[1,5,10,20,50,100,500,1000].find(u=>Math.ceil(max/u-1e-9)<=cabe(u))||1e4, n=Math.min(Math.ceil(max/u-1e-9),cabe(u)), troca=m._u!==u; m._u=u;
  if(troca) m.replaceChildren(); while(m.children.length>n) m.lastChild.remove();
  const novas=[]; for(let i=0;i<n;i++){
    let p=m.children[i]; if(!p){p=document.createElement('span');p.className='pc';p.style.width=larPeca(u)+'px';p.innerHTML='<i></i><b></b>';m.append(p)}
    const f=Math.max(0,Math.min(u,q-i*u)), v=Math.max(0,Math.min(u,nec-i*u)), [vz,ch]=p.children;
    vz.style.height=v/u*100+'%'; vz.hidden=v<=f; ch.style.height=f/u*100+'%'; ch.style.setProperty('--s',f?Math.min(100,v/f*100)+'%':'100%'); ch.textContent=u>1&&f>=u?u:'';
    if(f&&!(p._f>0)) novas.push(ch); p._f=f; p.classList.toggle('tem',f>0);
  }
  m.setAttribute('aria-label',max?`${fx(q,q%1?1:0)} planejados`+(semNec?'':`, ${fx(nec,1)} necessários`):'Sem técnicos'); m.dataset.tippyContent=max?(u>1?`Cada peça vale ${u} técnicos. `:'Cada peça é um técnico. ')+(q?'Arraste para outra atividade.':'As vagas vazias são os técnicos necessários.'):'';
  if(anima&&novas.length&&!semMov()) gsap.fromTo(novas,{scale:.3},{scale:1,duration:.28,ease:'back.out(2.2)',stagger:{amount:Math.min(.3,novas.length*.02)},clearProps:'transform',overwrite:true});
}
const txSaldo=v=>Math.abs(v)<.05?'na conta':v<0?`${v<=-1.95?'faltam':'falta'} ${fx(-v,1)}`:`${v>=1.95?'sobram':'sobra'} ${fx(v,1)}`;
function graficos(sal,nec,pl){
  const eSaldo=$('#plSaldo'), larga=!cartoes.matches, letra={fontFamily:'"Mona Sans","Segoe UI",sans-serif'}, mov={animation:!parado,animationDuration:350,animationDurationUpdate:350,animationEasingUpdate:'cubicOut',textStyle:letra};
  eSaldo.hidden=!Object.keys(sal).length;
  if(!eSaldo.hidden){ encaixa(); gSaldo=gSaldo||echarts.init(eSaldo,null,{renderer:'svg'}); gSaldo.resize();
    const M=Math.max(1,...Object.values(sal).map(s=>Math.abs(s.v)));
    gSaldo.setOption({...mov,grid:{left:larga?4:130,right:larga?4:12,top:0,bottom:0},tooltip:{confine:!larga,appendTo:document.body,borderWidth:0,backgroundColor:'#fff',textStyle:{...letra,color:'#3B1C63',fontSize:13},formatter:p=>{const s=sal[AT_PL[p.dataIndex][0]];return `<b>${AT_PL[p.dataIndex][1]}</b><br>Necessário ${fx(s.n,1)}<br>Planejado ${fx(s.q,s.q%1?1:0)}<br>${txSaldo(s.v)}`}},
      xAxis:{type:'value',min:-M,max:M,show:false},yAxis:{type:'category',inverse:true,data:AT_PL.map(a=>a[1]),axisTick:{show:false},axisLabel:{show:!larga,color:'#fff',fontSize:13,align:'left',margin:116},axisLine:{show:larga,lineStyle:{color:'rgba(255,255,255,.55)'}}},
      series:[{type:'bar',barWidth:14,label:{show:true,color:'#fff',fontSize:13,fontWeight:700,formatter:p=>p.value===0?'0':(p.value<0?'−':'+')+fx(Math.abs(p.value),1)},
        data:AT_PL.map(([k])=>{const s=sal[k]; if(!s) return null; const v=Math.abs(s.v)<.05?0:s.v; return {value:v,label:{position:v<0?'right':'left'},itemStyle:{color:v<0?'#FF6DB8':'#CDB0FF',borderRadius:v<0?[4,0,0,4]:[0,4,4,0]}}})}]});
  }
  const eG=$('#plMede'), w=eG.clientWidth, h=eG.clientHeight; if(!w) return; gPU=gPU||echarts.init(eG,null,{renderer:'svg'}); gPU.resize();
  const R=Math.min(w/2-6,h-22), c=[w/2,h-3], tem=isFinite(nec), base={type:'gauge',startAngle:180,endAngle:0,center:c,radius:R,min:0,max:1.5,splitNumber:3,axisTick:{show:false},splitLine:{show:false},detail:{show:false},title:{show:false},anchor:{show:false}};
  gPU.setOption({...mov,series:[ // escala vai até 1,5 × necessário, então a marca do necessário fica sempre no mesmo lugar
    {...base,axisLine:{lineStyle:{width:20,color:[[1,'#EADFF1']]}},axisLabel:{show:false},pointer:{show:false},progress:{show:true,width:20,itemStyle:{color:tem&&pl>=nec?'#660099':'#E6007E'}},data:[{value:tem?Math.min(1.5,pl/nec):0}]},
    {...base,z:5,axisLine:{show:false},axisLabel:{show:false},pointer:{show:tem,icon:'rect',width:4,length:30,offsetCenter:[0,-(R-25)],itemStyle:{color:'#3B1C63'}},data:[{value:1}]}]});
  const n=$('#plNec'); n.hidden=!tem; n.style.left=w/2+(R+4)/2+'px'; n.style.top=h-3-(R+4)*.866+'px'; // marca fixa em 60°
}
function encaixa(){ // o gráfico de falta e sobra e o guia ocupam colunas da tabela, alinhados às linhas
  const t=$('.pl-tab'), ls=t.querySelectorAll('[data-l]'), z=t.getBoundingClientRect(), a=ls[0].getBoundingClientRect(), b=ls[ls.length-1].getBoundingClientRect(), s=ls[0].querySelector('.sal').getBoundingClientRect(), m=ls[0].querySelector('.mesa').getBoundingClientRect(), vao=ls[1].getBoundingClientRect().top-a.bottom, lg=!cartoes.matches;
  const poe=(e,x,y,w,h)=>e.style.cssText=lg?`left:${x}px;top:${y}px;width:${w}px;height:${h}px`:'';
  poe($('#plSaldo'),s.left-z.left,a.top-z.top-vao/2,s.width,b.bottom-a.top+vao); poe($('#plGuia'),m.left-z.left-6,a.top-z.top,s.right-m.left+6,b.bottom-a.top);
}
new ResizeObserver(()=>{const w=$('#pl').clientWidth; if(w&&w!==larg&&$('#plPU')){larg=w;contaPl(false)}}).observe($('#pl'));

function esqueletoPl(){
  const inp=(g,k,rot,cls='')=>`<input class="ip ${cls}" data-g="${g}" data-k="${k}" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="${rot}">`, dias=(p,r,l)=>`<a href="#planejamento-${p}" class="d-${p}" aria-label="${r}">${l.map(x=>`<i>${x}</i>`).join('')}</a>`;
  $('#pl').innerHTML=`<div class="pl-topo"><h2 id="plTit"></h2><nav class="dias" aria-label="Dias do plano">${dias('du','Dias úteis, segunda a sexta',['seg','ter','qua','qui','sex'])}${dias('fds','Fim de semana, sábado e domingo',['sáb','dom'])}</nav>
    <div class="pl-cl" role="group" aria-label="Cluster"><i></i>${['ABC','Mogi'].map(c=>`<button data-cl="${c}">${c}</button>`).join('')}</div>
    <label class="pu-g">PU geral ${inp('pu','','PU geral, vale para todas as atividades')}</label>
    <div class="pl-ac"><span id="plMsg" role="status"></span><button id="plVolta" hidden>Desfazer</button><button class="pri" id="plSalva" hidden>Salvar</button></div></div>
  <div class="pl-corpo"><div class="pl-tab" role="table" aria-label="Metas por atividade">
    <div class="ln cb" role="row"><span role="columnheader">Atividade</span><span role="columnheader">Meta</span><span role="columnheader">Pontos por ordem</span><span role="columnheader">PU</span><span role="columnheader">Téc. nec.</span><span role="columnheader">Téc. plan.</span><span role="columnheader" class="lgd"><span><i class="v"></i>falta</span><span><i class="p"></i>planejado</span><span><i class="s"></i>sobra</span></span><span role="columnheader">Falta ou sobra</span><span role="columnheader">PU com o planejado</span></div>
    ${AT_PL.map(([k,t])=>`<div class="ln" role="row" data-l="${k}"><i class="enche"></i><span class="nm" role="rowheader">${t}<small></small></span><span role="cell" data-r="Meta">${inp('m',k,'Meta de '+t)}</span><span role="cell" data-r="Pontos por ordem">${inp('pt',k,'Pontos por ordem de '+t,'fino')}</span><span role="cell" data-r="PU">${inp('u',k,'PU em '+t)}</span><span role="cell" data-r="Téc. nec."><b class="tn">–</b></span><span role="cell" class="passo" data-r="Téc. plan."><button data-pas="-1" data-at="${k}" aria-label="Tirar um técnico de ${t}">−</button>${inp('tp',k,'Técnicos planejados em '+t)}<button data-pas="1" data-at="${k}" aria-label="Somar um técnico em ${t}">+</button></span><span role="cell" class="cm"><span class="mesa" role="img" data-at="${k}"></span><button class="mv-b" data-mover="${k}" aria-label="Mover técnicos de ${t} para outra atividade" data-tippy-content="Mover para outra atividade"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h13M12 3l4 4-4 4M17 13H4M8 9.5 4 13l4 4"/></svg></button></span><span role="cell" class="sal"><span class="so-ler"></span></span><span role="cell" data-r="PU com o planejado"><b class="px">–</b></span></div>`).join('')}
    <div id="plSaldo" aria-hidden="true" hidden></div>
    <div id="plGuia"><div class="gd" aria-hidden="true">${'<span class="pc"><i></i><b></b></span>'.repeat(9)}</div><h3>Monte o plano</h3><ol><li><button data-ir="pu">Digite o PU geral</button></li><li><button data-ir="m">Preencha a meta de cada atividade</button></li><li><button data-ir="tp">Coloque os técnicos</button></li></ol><p>Vaga vazia é técnico que falta. Peça cheia é técnico planejado.</p></div>
    <div class="ln tt" role="row"><span class="nm" role="rowheader">Total</span><span role="cell" data-r="Meta"><b id="plTM"></b></span><span role="cell" data-r="Pontos"><b id="plTP"></b></span><span role="cell" data-r="PU"><b id="plTU"></b></span><span role="cell" data-r="Téc. nec."><b id="plTT">–</b></span><span role="cell" data-r="Téc. plan."><b id="plTN">–</b></span><span role="cell" class="cm"></span><span role="cell" class="sal"></span><span role="cell" data-r="PU com o planejado"><b class="px" id="plTX">–</b></span></div></div>
  <div class="pl-pu"><span class="rt">Técnicos necessários</span><div class="mede"><div id="plMede" aria-hidden="true"></div><span id="plNec" aria-hidden="true" hidden>nec.</span><b id="plPU">–</b></div><span id="plGap" aria-live="polite"></span>
    <div class="pu-mo"><span>Planejados</span><b id="plN2">–</b></div><div class="pu-mo"><span>PU com o planejado</span><b id="plPM">–</b></div><p id="plMOa"></p><button class="usa" id="plUsa">Preencher planejado com o necessário</button></div></div>
  <h2 class="es-t">Dias de estoque fibra</h2><div class="pl-es">${ES_PL.map(([k,t])=>`<div class="es" data-e="${k}"><span class="es-n">${t}</span>${inp('est',k,'Dias de estoque de '+t)}<div class="regua" aria-hidden="true"><i></i><u></u></div><small></small><label>limite ${inp('lim',k,'Limite de dias de '+t,'mini')}</label></div>`).join('')}</div>`;
}
/* Monta uma vez só; trocar de tela ou de cluster apenas leva cada número ao novo valor */
function montarPl(){
  fecharMover(); if(!$('#plPU')) esqueletoPl(); const d=atualPl().d, tit=pag==='planejamento-fds'?'Fim de semana':'Dias úteis';
  document.body.dataset.pl=pag==='planejamento-fds'?'fds':'du'; larg=$('#pl').clientWidth;
  if($('#plTit').textContent!==tit){$('#plTit').textContent=tit; if(!semMov()) gsap.fromTo('#plTit',{fontStretch:'75%'},{fontStretch:'112%',duration:.45,ease:'power3.out',clearProps:'fontStretch'})}
  document.querySelectorAll('#pl .dias a').forEach(a=>a.hash.slice(1)===pag?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#pl .pl-cl').dataset.v=clPl; document.querySelectorAll('#pl [data-cl]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cl===clPl));
  document.querySelectorAll('#pl .ip').forEach(i=>poeVal(i,i.dataset.g==='pu'?d.pu:d[i.dataset.g][i.dataset.k])); contaPl();
  if(!$('#plGuia').hidden&&!semMov()) gsap.fromTo('#plGuia .pc:nth-child(-n+6) b',{scale:0},{scale:1,duration:.35,ease:'back.out(2)',stagger:.09,delay:.25,overwrite:true}); // mostra a mecânica: peças ocupando as vagas
}
let NEC={}; // NEC = necessário por atividade, sem arredondar
function contaPl(anima=true){
  const {d}=atualPl(), auto=pontosPl(), hj=diaCombina(); let tm=0,tp=0,tn=0,pl=0,tq=0; const semPt=[],semPu=[],semPl=[],sal={};
  const chip=(e,v,alvo)=>{rola(e,v,2); const a=isFinite(v)&&alvo?v>alvo+.004:null; e.classList.toggle('alto',a===true); e.classList.toggle('ok',a===false); e.dataset.tippyContent=a==null?'':a?`Acima do PU de ${fx(alvo,2)}: falta técnico`:`Dentro do PU de ${fx(alvo,2)}`};
  NEC={};
  for(const [k,t] of AT_PL){
    const l=$(`#pl [data-l=${k}]`), m=d.m[k]||0, pt=d.pt[k]??auto[k], u=d.u[k]||d.pu, q=d.tp[k]||0, c=hj?OS.filter(r=>r.k===k&&r.cl===clPl&&r.sx==='c').length:null;
    l.querySelector('[data-g=pt]').placeholder=auto[k]==null?'–':fx(auto[k],2); l.querySelector('[data-g=u]').placeholder=d.pu?txPl(d.pu):'–';
    l.querySelector('small').textContent=c==null?'':m?`${fmt(c)} de ${fmt(m)} feitas hoje`:c?`${fmt(c)} feitas hoje`:''; l.querySelector('.enche').style.transform=`scaleX(${c!=null&&m?Math.min(1,c/m):0})`;
    tm+=m; pl+=q; let x=null; if(m){ if(!q) semPl.push(t); if(pt==null) semPt.push(t); else {tp+=m*pt; if(q)tq+=m*pt; if(u){x=m*pt/u; tn+=x; NEC[k]=x}else semPu.push(t)} } rola(l.querySelector('.tn'),x,1);
    chip(l.querySelector('.px'),m&&q&&pt!=null?m*pt/q:NaN,u);
    const nc=x??(m?null:q?0:null); /* sem meta, quem foi planejado sobra */ if(nc!=null) sal[k]={n:nc,q,v:q-nc}; l.querySelector('.sal .so-ler').textContent=nc==null?'–':txSaldo(q-nc); l.querySelector('[data-pas="-1"]').disabled=l.querySelector('.mv-b').disabled=!q; pecas(k,q,nc??q,anima,nc==null&&q>0);
  }
  const nec=tn?Math.ceil(tn-1e-9):NaN, alvo=tn&&!semPu.length?tp/tn:0, pux=pl&&tq?tq/pl:NaN, q=v=>fmt(v)+(v===1?' técnico':' técnicos');
  rola($('#plTM'),tm); rola($('#plTP'),tp||null,1,' pts'); rola($('#plTU'),alvo||null,2); rola($('#plTT'),nec); rola($('#plPU'),nec);
  for(const i of ['#plTN','#plN2']) rola($(i),pl||null,pl%1?1:0); chip($('#plTX'),pux,alvo); rola($('#plPM'),pux,2);
  const dif=Math.round((pl-nec)*10)/10, f=[semPt.length&&`Digite os pontos por ordem de: ${semPt.join(', ')}`,semPu.length&&`Falta o PU de: ${semPu.join(', ')}`,pl&&semPl.length&&`Sem técnico planejado: ${semPl.join(', ')}`].filter(Boolean).join('. ');
  $('#plGap').textContent=!tm?'Preencha as metas para calcular':f?f:!pl?'Preencha os técnicos planejados':dif<0?`Planejado abaixo do necessário: ${dif===-1?'falta':'faltam'} ${q(-dif)}`:dif?`Planejado acima do necessário: ${dif===1?'sobra':'sobram'} ${q(dif)}`:'Planejado igual ao necessário';
  RES={cobre:!f&&pl>0&&pl>=nec};
  const hoje=new Set(MO.filter(t=>t.cl===clPl).map(t=>t.idt)).size; $('#plMOa').textContent=hoje?`MO ativa na base: ${fmt(hoje)}`:''; $('#plUsa').hidden=!Object.keys(NEC).length;
  const temPu=d.pu||Object.values(d.u).some(Boolean); $('#pl').dataset.passo=!temPu?'pu':!tm?'m':!pl?'tp':''; // qual campo pedir agora
  $('#plGuia').hidden=tm>0||pl>0; $('#pl [data-ir=pu]').classList.toggle('feito',!!temPu); if(!$('#plGuia').hidden) encaixa();
  const mx=Math.max(1,...ES_PL.flatMap(([k])=>[d.est[k]||0,d.lim[k]||0]))*1.12; // régua única: dá para comparar um estoque com o outro
  for(const [k] of ES_PL){const e=$(`#pl [data-e=${k}]`),v=d.est[k],l=d.lim[k]; e.classList.toggle('acima',v!=null&&l!=null&&v>l); e.classList.toggle('dentro',v!=null&&l!=null&&v<=l);
    e.querySelector('.regua i').style.transform=`scaleX(${(v||0)/mx})`; const u=e.querySelector('.regua u'); u.hidden=l==null; u.style.left=(l||0)/mx*100+'%'; e.querySelector('small').textContent=v==null||l==null?'':v>l?`${txPl(r2(v-l))} acima`:v<l?`folga de ${txPl(r2(l-v))}`:'no limite'}
  graficos(sal,nec,pl);
  const s=SUJO.has(chPl()); $('#plVolta').hidden=!s; $('#plSalva').hidden=!s||!GESTOR; $('#plMsg').textContent=s?(GESTOR?'Alterações não salvas':'Simulação: só você vê'):'';
}
function mexeu(){ const p=atualPl(); JSON.stringify(p.d)===JSON.stringify(p.salvo)?SUJO.delete(chPl()):SUJO.add(chPl()); contaPl() }

/* ---------- somar, tirar e mover técnicos ---------- */
function mudaPl(g,k,v){ const d=atualPl().d; v=Math.max(0,r2(v)); if(g==='pu') d.pu=v||null; else if(v) d[g][k]=v; else delete d[g][k]; const i=$(`#pl [data-g=${g}][data-k="${k}"]`); i._tw?.kill(); i.classList.remove('erro'); i.value=txPl(g==='pu'?d.pu:d[g][k]) }
const somaTec=(k,n)=>{mudaPl('tp',k,(atualPl().d.tp[k]||0)+n);mexeu()};
function moverTec(de,para,n,origem){ // origem = peça de onde o voo começa
  const tp=atualPl().d.tp; n=Math.min(n,tp[de]||0); if(!n||de===para) return;
  const st=origem&&!semMov()&&(origem.dataset.flipId='voo',Flip.getState(origem)); mudaPl('tp',de,tp[de]-n); mudaPl('tp',para,(tp[para]||0)+n); mexeu();
  if(st){const v=$(`#pl [data-l=${para}] .mesa`).querySelectorAll('.tem'), p=v[v.length-1]; delete origem.dataset.flipId; if(p){gsap.killTweensOf(p.children[1]);gsap.set(p.children[1],{clearProps:'transform'});p.dataset.flipId='voo';Flip.from(st,{targets:p,duration:.4,ease:'power3.out',zIndex:60,onComplete(){delete p.dataset.flipId;gsap.set(p,{clearProps:'transform,zIndex'})}})}}
}
let mvT=null; function fecharMover(foco){ if(!mvT) return; const t=mvT; mvT=null; if(foco) t.reference.focus(); t.destroy() }
function abrirMover(k,n=1){ // caminho por botão, teclado e toque
  const era=mvT?.reference; fecharMover(); const b=$(`#pl [data-mover=${k}]`), q=atualPl().d.tp[k]||0; if(!q||era===b) return; const d=atualPl().d, c=document.createElement('div'); c.className='mv';
  c.innerHTML=`<p>Tirar de ${NOME_PL[k]} e levar para</p><div class="mv-q"><button data-q="-1" aria-label="Menos um">−</button><input inputmode="decimal" autocomplete="off" aria-label="Quantos técnicos mover" value="${txPl(Math.min(n,q))}"><button data-q="1" aria-label="Mais um">+</button><span>de ${txPl(q)}</span></div>${AT_PL.filter(a=>a[0]!==k).map(([p,t])=>`<button class="mv-p" data-para="${p}">${t}<small${(d.tp[p]||0)-NEC[p]<-.05?' class="ft"':''}>${NEC[p]!=null?txSaldo((d.tp[p]||0)-NEC[p]):''}</small></button>`).join('')}`;
  const i=c.querySelector('input'), val=()=>Math.min(q,numPl(i.value)||0);
  c.addEventListener('click',e=>{const x=e.target.closest('button'); if(!x) return; if(x.dataset.q) i.value=txPl(Math.max(1,Math.min(q,r2(val()+ +x.dataset.q)))); else if(val()>0){const v=$(`#pl [data-l=${k}] .mesa`).querySelectorAll('.tem'), qt=val(); fecharMover(true); moverTec(k,x.dataset.para,qt,v[v.length-1])} else i.focus()});
  c.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();fecharMover(true)} else if(e.target===i&&/^Arrow(Up|Down)$/.test(e.key)){e.preventDefault();c.querySelector(`[data-q="${e.key==='ArrowUp'?1:-1}"]`).click()}});
  c.addEventListener('focusout',e=>{if(e.relatedTarget&&!c.contains(e.relatedTarget)) fecharMover()});
  mvT=tippy(b,{ignoreAttributes:true,content:c,trigger:'manual',interactive:true,appendTo:document.body,theme:'plano',placement:'bottom-end',maxWidth:270,role:'dialog',hideOnClick:true,duration:parado?0:150,onHidden:t=>{if(mvT===t){mvT=null;t.destroy()}}}); mvT.show(); setTimeout(()=>{i.focus();i.select()},30);
}
let segura=0, segurou=false; const solta=()=>{clearTimeout(segura);segura=0};
$('#pl').addEventListener('pointerdown',e=>{
  if(e.button) return; const b=e.target.closest('[data-pas]'); segurou=false;
  if(b){ // manter apertado repete, cada vez mais rápido
    let t=160; const rep=()=>{if(b.disabled) return solta(); segurou=true; somaTec(b.dataset.at,+b.dataset.pas); t=Math.max(45,t*.9); segura=setTimeout(rep,t)}; solta(); segura=setTimeout(rep,450); return }
  const p=e.target.closest('.pc.tem'); if(!p||e.pointerType==='touch') return; // no toque a peça abre o "mover", para não travar a rolagem
  e.preventDefault(); const de=p.closest('[data-l]').dataset.l, n=p._f, z=p.getBoundingClientRect(), ac=new AbortController(), o={signal:ac.signal}; let g=null, mx, my, alvo=null;
  const fim=()=>{ac.abort(); document.body.classList.remove('arrasta'); p.classList.remove('foi'); alvo?.classList.remove('recebe')};
  addEventListener('pointermove',m=>{
    if(!g){ if(Math.hypot(m.clientX-e.clientX,m.clientY-e.clientY)<6) return; g=p.cloneNode(true); g.classList.add('voa'); g.style.cssText=`left:${z.left}px;top:${z.top}px;width:${z.width}px;height:${z.height}px`; document.body.append(g); p.classList.add('foi'); document.body.classList.add('arrasta'); if(!parado) gsap.to(g,{scale:1.45,duration:.15}); mx=gsap.quickTo(g,'x',{duration:parado?0:.12}); my=gsap.quickTo(g,'y',{duration:parado?0:.12}) }
    mx(m.clientX-e.clientX); my(m.clientY-e.clientY); const l=document.elementFromPoint(m.clientX,m.clientY)?.closest('#pl [data-l]'), nv=l&&l.dataset.l!==de?l:null; if(nv!==alvo){alvo?.classList.remove('recebe');alvo=nv;alvo?.classList.add('recebe')} },o);
  addEventListener('pointerup',()=>{const a=alvo; fim(); if(!g) return; segurou=true; setTimeout(()=>segurou=false,0); if(a){moverTec(de,a.dataset.l,n,g);gsap.killTweensOf(g);g.remove()} else gsap.to(g,{x:0,y:0,scale:1,duration:parado?0:.25,overwrite:true,onComplete:()=>g.remove()})},o);
  const larga=()=>{fim();if(g){gsap.killTweensOf(g);g.remove()}}; addEventListener('pointercancel',larga,o); addEventListener('blur',larga,o); addEventListener('keydown',k=>{if(k.key==='Escape') larga()},o);
});
for(const v of ['pointerup','pointercancel','blur']) addEventListener(v,solta);
$('#pl').addEventListener('contextmenu',e=>{if(e.target.closest('[data-pas]')) e.preventDefault()}); // toque longo no − e +
tippyDelegate($('#pl'),{target:'[data-tippy-content]',theme:'plano',delay:[450,0],touch:false,onShow:t=>{const c=t.reference.dataset.tippyContent; if(!c||mvT||document.body.classList.contains('arrasta')) return false; t.setContent(c)}});

const PASSO={tp:1,m:1,est:1,lim:1,pu:.1,u:.1,pt:.1};
$('#pl').addEventListener('keydown',e=>{ const t=e.target; if(!t.matches('.ip')||!/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault();
  const {g,k}=t.dataset, d=atualPl().d, v=g==='pu'?d.pu:d[g][k]??(g==='u'?d.pu:g==='pt'?pontosPl()[k]:0); mudaPl(g,k,(v||0)+(e.key==='ArrowUp'?1:-1)*PASSO[g]*(e.shiftKey?10:1)); mexeu() });
$('#pl').addEventListener('input',e=>{const t=e.target; const v=numPl(t.value); t.classList.toggle('erro',!!t.value.trim()&&v==null);
  const {g,k}=t.dataset, d=atualPl().d; if(g==='pu') d.pu=v; else if(v==null) delete d[g][k]; else d[g][k]=v; mexeu()});
$('#pl').addEventListener('focusin',e=>{const t=e.target; if(t.matches('.ip')){if(t._tw?.isActive()) t._tw.progress(1); t.select()}});
$('#pl').addEventListener('click',async e=>{const b=e.target.closest('button'); if(segurou){segurou=false;return}
  if(!b){const p=e.target.closest('.pc.tem'); if(p) abrirMover(p.closest('[data-l]').dataset.l,p._f); return}
  if(b.dataset.cl){clPl=b.dataset.cl;montarPl()}
  else if(b.dataset.pas) somaTec(b.dataset.at,+b.dataset.pas);
  else if(b.dataset.mover) abrirMover(b.dataset.mover);
  else if(b.dataset.ir) $(`#pl [data-g=${b.dataset.ir}]`).focus();
  else if(b.id==='plUsa'){ // arredonda sem passar do total: completa primeiro quem ficou com a maior fração
    const d=atualPl().d, ks=Object.keys(NEC), tot=Math.ceil(ks.reduce((s,k)=>s+NEC[k],0)-1e-9), x={}; for(const k of ks) x[k]=Math.max(1,Math.floor(NEC[k]+1e-9)); let f=tot-ks.reduce((s,k)=>s+x[k],0);
    for(const k of ks.filter(k=>NEC[k]>=1).sort((a,b)=>NEC[b]%1-NEC[a]%1)) if(f>0){x[k]++;f--} d.tp={...d.tp,...x}; for(const k in x) poeVal($(`#pl [data-g=tp][data-k=${k}]`),x[k]); mexeu() }
  else if(b.id==='plVolta'){const p=atualPl();p.d=structuredClone(p.salvo);SUJO.delete(chPl());montarPl();$(`#pl [data-cl=${clPl}]`).focus()}
  else if(b.id==='plSalva'){ if($('#pl .erro')) return aviso('Há um valor que não é número. Corrija antes de salvar');
    const c=chPl(), p=PL[c], j=JSON.stringify(p.d), cobre=RES.cobre, z=b.getBoundingClientRect(); b.disabled=true;
    try{ if(MODO==='local') await idb('put',j,'plan_'+c); else await db.collection('painel').doc('plan_'+c).set({json:j,por:Acesso.email(),em:Date.now()}); p.salvo=JSON.parse(j); JSON.stringify(p.d)===j?SUJO.delete(c):SUJO.add(c); aviso('Planejamento salvo para a equipe');
      if(cobre) confetti({particleCount:55,spread:70,startVelocity:28,angle:235,ticks:120,scalar:.85,colors:['#660099','#E6007E','#FFFFFF'],origin:{x:(z.left+z.width/2)/innerWidth,y:Math.max(0,z.bottom/innerHeight)},disableForReducedMotion:true}) }catch(er){aviso('Não foi salvo: '+erroPt(er))}
    b.disabled=false; contaPl() }});
function chegouPl(c,j){ const p=PL[c]=PL[c]||{salvo:novoPl(),d:novoPl()}; let v; try{v={...novoPl(),...(j?JSON.parse(j):{})}; const n=x=>typeof x==='number'&&isFinite(x)&&x>=0; for(const g in novoPl()) if(g==='pu') v.pu=n(v.pu)?v.pu:null; else v[g]=Object.fromEntries(Object.entries(v[g]||{}).filter(([,x])=>n(x)))}catch(e){return}
  if(JSON.stringify(v)===JSON.stringify(p.salvo)) return; p.salvo=v; if(!SUJO.has(c)){p.d=structuredClone(v); if(pag!=='producao'&&c===chPl()) montarPl()} }
function ligarPl(){ for(const t of ['fds','du']) for(const c of ['ABC','Mogi']){const k=t+'_'+c; if(MODO==='local') idb('get',null,'plan_'+k).then(j=>chegouPl(k,j)).catch(()=>{}); else db.collection('painel').doc('plan_'+k).onSnapshot(d=>chegouPl(k,d.exists?d.data().json:null),e=>aviso(erroPt(e)))} }
function atualizarPl(){ for(const r of OS) r.k=ativPl(r); if(pag!=='producao'&&$('#plPU')) contaPl() } // chamado quando a base muda

function abrirPag(){ const h=location.hash.slice(1); pag=h in PAGS?h:'producao'; const pl=pag!=='producao'; document.body.classList.toggle('plan',pl);
  $('#pProd').hidden=pl; $('#pl').hidden=!pl; $('.filtros').hidden=pl; $('#titulo').textContent=PAGS[pag]; document.title=PAGS[pag]+' · '+NOME_SITE;
  document.querySelectorAll('.abas a').forEach(a=>a.hash.slice(1)===pag?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')); if(pl) montarPl(); else {fecharMover(); delete document.body.dataset.pl} }
addEventListener('hashchange',abrirPag); addEventListener('beforeunload',e=>{if(GESTOR&&SUJO.size)e.preventDefault()});
