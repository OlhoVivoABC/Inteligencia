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

function montarPl(){
  const d=atualPl().d, inp=(g,k,v,rot,cls='',ph='–')=>`<input class="ip ${cls}" data-g="${g}" data-k="${k}" value="${txPl(v)}" inputmode="decimal" autocomplete="off" placeholder="${ph}" aria-label="${rot}">`;
  $('#pl').innerHTML=`<div class="pl-topo"><h2>${pag==='planejamento-fds'?'Fim de semana':'Dias úteis'}</h2><div class="pl-cl" role="group" aria-label="Cluster">${['ABC','Mogi'].map(c=>`<button data-cl="${c}" aria-pressed="${c===clPl}">${c}</button>`).join('')}</div>
    <label class="pu-g">PU geral ${inp('pu','',d.pu,'PU geral, vale para todas as atividades')}</label>
    <div class="pl-ac"><span id="plMsg" role="status"></span><button id="plVolta" hidden>Desfazer</button><button class="pri" id="plSalva" hidden>Salvar</button></div></div>
  <div class="pl-corpo"><div class="pl-tab" role="table" aria-label="Metas por atividade">
    <div class="ln cb" role="row"><span role="columnheader">Atividade</span><span role="columnheader">Meta</span><span role="columnheader">Pontos por ordem</span><span role="columnheader">PU</span><span role="columnheader">Téc. nec.</span><span role="columnheader">Téc. plan.</span><span role="columnheader">PU com o planejado</span></div>
    ${AT_PL.map(([k,t])=>`<div class="ln" role="row" data-l="${k}"><i class="enche"></i><span class="nm" role="rowheader">${t}<small></small></span><span role="cell">${inp('m',k,d.m[k],'Meta de '+t)}</span><span role="cell">${inp('pt',k,d.pt[k],'Pontos por ordem de '+t,'fino')}</span><span role="cell">${inp('u',k,d.u[k],'PU em '+t)}</span><span role="cell" class="tn">–</span><span role="cell">${inp('tp',k,d.tp[k],'Técnicos planejados em '+t)}</span><span role="cell"><b class="px">–</b></span></div>`).join('')}
    <div class="ln tt" role="row"><span class="nm" role="rowheader">Total</span><span role="cell" id="plTM"></span><span role="cell" id="plTP"></span><span role="cell" id="plTU"></span><span role="cell" id="plTT">–</span><span role="cell" id="plTN">–</span><span role="cell"><b class="px" id="plTX">–</b></span></div></div>
  <div class="pl-pu"><span class="rt">Técnicos necessários</span><svg viewBox="0 0 240 134" aria-hidden="true"><path class="tr" d="M20 122a100 100 0 0 1 200 0"/><path class="ar" id="plArco" pathLength="100" d="M20 122a100 100 0 0 1 200 0"/><line id="plMeta" x1="20" y1="122" x2="6" y2="122"/></svg><b id="plPU">–</b><span id="plGap"></span>
    <div class="pu-mo"><span>Planejados</span><b id="plN2">–</b></div><div class="pu-mo"><span>PU com o planejado</span><b id="plPM">–</b></div><p id="plMOa"></p><button class="lk2" id="plUsa">Preencher planejado com o necessário</button></div></div>
  <h2 class="es-t">Dias de estoque fibra</h2><div class="pl-es">${ES_PL.map(([k,t])=>`<div class="es" data-e="${k}"><span>${t}</span>${inp('est',k,d.est[k],'Dias de estoque de '+t)}<label>limite ${inp('lim',k,d.lim[k],'Limite de dias de '+t,'mini')}</label></div>`).join('')}</div>`;
  puVisto=null; contaPl();
}
let puVisto=null, animPl=0, NEC={}; // NEC = necessário por atividade, sem arredondar
function mostraPU(v){
  const e=$('#plPU'), de=puVisto??0; cancelAnimationFrame(animPl); puVisto=isFinite(v)?v:null; if(!isFinite(v)){e.textContent='–';return}
  if(parado||document.hidden){e.textContent=fmt(v);return}
  const t0=performance.now(), f=t=>{const p=Math.min(1,(t-t0)/350),q=1-(1-p)**3; e.textContent=fmt(Math.round(de+(v-de)*q)); if(p<1) animPl=requestAnimationFrame(f)}; animPl=requestAnimationFrame(f);
}
function contaPl(){
  const {d}=atualPl(), auto=pontosPl(), hj=diaCombina(); let tm=0,tp=0,tn=0,pl=0,tq=0; const semPt=[],semPu=[],semPl=[];
  const chip=(e,v,alvo)=>{e.textContent=isFinite(v)?fx(v,2):'–'; const a=isFinite(v)&&alvo?v>alvo+.004:null; e.classList.toggle('alto',a===true); e.classList.toggle('ok',a===false); e.title=a==null?'':a?`Acima do PU de ${fx(alvo,2)}: falta técnico`:`Dentro do PU de ${fx(alvo,2)}`};
  NEC={};
  for(const [k,t] of AT_PL){
    const l=$(`#pl [data-l=${k}]`), m=d.m[k]||0, pt=d.pt[k]??auto[k], u=d.u[k]||d.pu, q=d.tp[k]||0, c=hj?OS.filter(r=>r.k===k&&r.cl===clPl&&r.sx==='c').length:null;
    l.querySelector('[data-g=pt]').placeholder=auto[k]==null?'–':fx(auto[k],2); l.querySelector('[data-g=u]').placeholder=d.pu?txPl(d.pu):'–';
    l.querySelector('small').textContent=c==null?'':m?`${fmt(c)} de ${fmt(m)} feitas hoje`:c?`${fmt(c)} feitas hoje`:''; l.querySelector('.enche').style.transform=`scaleX(${c!=null&&m?Math.min(1,c/m):0})`;
    tm+=m; pl+=q; let x=null; if(m){ if(!q) semPl.push(t); if(pt==null) semPt.push(t); else {tp+=m*pt; if(q)tq+=m*pt; if(u){x=m*pt/u; tn+=x; NEC[k]=x}else semPu.push(t)} } l.querySelector('.tn').textContent=x==null?'–':fx(x,1);
    chip(l.querySelector('.px'),m&&q&&pt!=null?m*pt/q:NaN,u);
  }
  const nec=tn?Math.ceil(tn-1e-9):NaN, rz=pl?nec/pl:NaN, alvo=tn&&!semPu.length?tp/tn:0, pux=pl&&tq?tq/pl:NaN, q=v=>fmt(v)+(v===1?' técnico':' técnicos');
  $('#plTM').textContent=fmt(tm); $('#plTP').textContent=tp?fx(tp,1)+' pts':'–'; $('#plTU').textContent=alvo?fx(alvo,2):'–'; $('#plTT').textContent=isFinite(nec)?fmt(nec):'–'; mostraPU(nec);
  $('#plTN').textContent=$('#plN2').textContent=pl?fx(pl,pl%1?1:0):'–'; chip($('#plTX'),pux,alvo); $('#plPM').textContent=isFinite(pux)?fx(pux,2):'–';
  $('#plArco').style.strokeDashoffset=100-(isFinite(rz)?Math.min(1,rz/1.5)*100:0); $('#plMeta').setAttribute('transform','rotate(120 120 122)');
  const dif=Math.round((pl-nec)*10)/10, f=[semPt.length&&`Digite os pontos por ordem de: ${semPt.join(', ')}`,semPu.length&&`Falta o PU de: ${semPu.join(', ')}`,pl&&semPl.length&&`Sem técnico planejado: ${semPl.join(', ')}`].filter(Boolean).join('. ');
  $('#plGap').textContent=!tm?'Preencha as metas para calcular':f?f:!pl?'Preencha os técnicos planejados':dif<0?`Planejado abaixo do necessário: ${dif===-1?'falta':'faltam'} ${q(-dif)}`:dif?`Planejado acima do necessário: ${dif===1?'sobra':'sobram'} ${q(dif)}`:'Planejado igual ao necessário';
  $('#pl .pl-pu').classList.toggle('bom',rz<=1);
  const hoje=new Set(MO.filter(t=>t.cl===clPl).map(t=>t.idt)).size; $('#plMOa').textContent=hoje?`MO ativa na base: ${fmt(hoje)}`:''; $('#plUsa').hidden=!Object.keys(NEC).length;
  for(const [k] of ES_PL){const e=$(`#pl [data-e=${k}]`),v=d.est[k],l=d.lim[k]; e.classList.toggle('acima',v!=null&&l!=null&&v>l); e.classList.toggle('dentro',v!=null&&l!=null&&v<=l)}
  const s=SUJO.has(chPl()); $('#plVolta').hidden=!s; $('#plSalva').hidden=!s||!GESTOR; $('#plMsg').textContent=s?(GESTOR?'Alterações não salvas':'Simulação: só você vê'):'';
}
function mexeu(){ const p=atualPl(); JSON.stringify(p.d)===JSON.stringify(p.salvo)?SUJO.delete(chPl()):SUJO.add(chPl()); contaPl() }
$('#pl').addEventListener('input',e=>{const t=e.target; const v=numPl(t.value); t.classList.toggle('erro',!!t.value.trim()&&v==null);
  const {g,k}=t.dataset, d=atualPl().d; if(g==='pu') d.pu=v; else if(v==null) delete d[g][k]; else d[g][k]=v; mexeu()});
$('#pl').addEventListener('focusin',e=>{if(e.target.matches('.ip')) e.target.select()});
$('#pl').addEventListener('click',async e=>{const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.cl){clPl=b.dataset.cl;montarPl();$(`#pl [data-cl=${clPl}]`).focus()}
  else if(b.id==='plUsa'){ // arredonda sem passar do total: completa primeiro quem ficou com a maior fração
    const d=atualPl().d, ks=Object.keys(NEC), tot=Math.ceil(ks.reduce((s,k)=>s+NEC[k],0)-1e-9), x={}; for(const k of ks) x[k]=Math.max(1,Math.floor(NEC[k]+1e-9)); let f=tot-ks.reduce((s,k)=>s+x[k],0);
    for(const k of ks.filter(k=>NEC[k]>=1).sort((a,b)=>NEC[b]%1-NEC[a]%1)) if(f>0){x[k]++;f--} d.tp={...d.tp,...x}; for(const k in x) $(`#pl [data-g=tp][data-k=${k}]`).value=txPl(x[k]); mexeu() }
  else if(b.id==='plVolta'){const p=atualPl();p.d=structuredClone(p.salvo);SUJO.delete(chPl());montarPl()}
  else if(b.id==='plSalva'){ if($('#pl .erro')) return aviso('Há um valor que não é número. Corrija antes de salvar');
    const c=chPl(), p=PL[c], j=JSON.stringify(p.d); b.disabled=true;
    try{ if(MODO==='local') await idb('put',j,'plan_'+c); else await db.collection('painel').doc('plan_'+c).set({json:j,por:Acesso.email(),em:Date.now()}); p.salvo=JSON.parse(j); JSON.stringify(p.d)===j?SUJO.delete(c):SUJO.add(c); aviso('Planejamento salvo para a equipe') }catch(er){aviso('Não foi salvo: '+erroPt(er))}
    b.disabled=false; contaPl() }});
function chegouPl(c,j){ const p=PL[c]=PL[c]||{salvo:novoPl(),d:novoPl()}; let v; try{v={...novoPl(),...(j?JSON.parse(j):{})}}catch(e){return}
  if(JSON.stringify(v)===JSON.stringify(p.salvo)) return; p.salvo=v; if(!SUJO.has(c)){p.d=structuredClone(v); if(pag!=='producao'&&c===chPl()) montarPl()} }
function ligarPl(){ for(const t of ['fds','du']) for(const c of ['ABC','Mogi']){const k=t+'_'+c; if(MODO==='local') idb('get',null,'plan_'+k).then(j=>chegouPl(k,j)).catch(()=>{}); else db.collection('painel').doc('plan_'+k).onSnapshot(d=>chegouPl(k,d.exists?d.data().json:null),e=>aviso(erroPt(e)))} }
function atualizarPl(){ for(const r of OS) r.k=ativPl(r); if(pag!=='producao'&&$('#plPU')) contaPl() } // chamado quando a base muda

function abrirPag(){ const h=location.hash.slice(1); pag=h in PAGS?h:'producao'; const pl=pag!=='producao'; document.body.classList.toggle('plan',pl);
  $('#pProd').hidden=pl; $('#pl').hidden=!pl; $('.filtros').hidden=pl; $('#titulo').textContent=PAGS[pag]; document.title=PAGS[pag]+' · '+NOME_SITE;
  document.querySelectorAll('.abas a').forEach(a=>a.hash.slice(1)===pag?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')); if(pl) montarPl() }
addEventListener('hashchange',abrirPag); addEventListener('beforeunload',e=>{if(GESTOR&&SUJO.size)e.preventDefault()});
