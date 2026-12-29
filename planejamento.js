/* ================= Planejamento FDS e DU =================
   PU planejado = soma de (meta × pontos médios da atividade) ÷ M.O.
   Pontos médios = média da tabela de PU nas ordens daquela atividade na base atual (primeiro do cluster; se não houver, de toda a base).
   "Feito hoje" só aparece quando o dia da base combina com a tela: sábado e domingo no FDS, os outros no DU.
   Só o gestor salva (Firestore painel/plan_...). As outras pessoas podem simular, sem gravar. */
const TEC_NEC = null; // fórmula a definir. Ex.: (meta, producao, atividade, mo) => meta / producao
const AT_PL=[['inst','Instalação'],['prev','Preventiva'],['rep','Reparo'],['serv','Serviços'],['me','M.E.'],['ret','Retiradas']];
const ES_PL=[['altas','Altas'],['b2b','Altas B2B'],['rep','Reparo'],['me','ME'],['serv','Serviços']];
const PAGS={producao:'Painel de produção diária','planejamento-fds':'Planejamento FDS','planejamento-du':'Planejamento DU'};
const ativPl=r=>/prevent/i.test(r.tipo)?'prev':({'Instalação':'inst','Reparo':'rep','Mudança de endereço':'me','Desconexão':'ret'})[r.nat]||'serv';
const numPl=s=>{s=String(s??'').trim(); if(!s) return null; const v=parseFloat(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s); return isFinite(v)&&v>=0?v:null};
const txPl=v=>v==null?'':String(v).replace('.',',');
const novoPl=()=>({m:{},p:{},mo:null,est:{},lim:{}});
const PL={}, SUJO=new Set(); let pag='producao', clPl='ABC';
const parado=matchMedia('(prefers-reduced-motion: reduce)').matches;
const chPl=(p=pag,c=clPl)=>(p==='planejamento-fds'?'fds':'du')+'_'+c;
const atualPl=()=>(PL[chPl()]=PL[chPl()]||{salvo:novoPl(),d:novoPl()});

function pontosPl(){ // pontos médios por atividade
  const x={}; for(const [k] of AT_PL){const t=OS.filter(r=>r.k===k), c=t.filter(r=>r.cl===clPl), l=c.length?c:t; x[k]=APOIO.pontos&&l.length?soma(l,'p1')/l.length:null} return x }
function diaCombina(){ const r=OS.find(r=>r.dia), d=r&&dataHora(r.dia); if(!d) return false; return [0,6].includes(d.getDay())===(pag==='planejamento-fds') }

function montarPl(){
  const d=atualPl().d, inp=(g,k,v,rot,cls='')=>`<input class="ip ${cls}" data-g="${g}" data-k="${k}" value="${txPl(v)}" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="${rot}">`;
  $('#pl').innerHTML=`<div class="pl-topo"><h2>${pag==='planejamento-fds'?'Fim de semana':'Dias úteis'}</h2><div class="pl-cl" role="group" aria-label="Cluster">${['ABC','Mogi'].map(c=>`<button data-cl="${c}" aria-pressed="${c===clPl}">${c}</button>`).join('')}</div>
    <div class="pl-ac"><span id="plMsg" role="status"></span><button id="plVolta" hidden>Desfazer</button><button class="pri" id="plSalva" hidden>Salvar</button></div></div>
  <div class="pl-corpo"><div class="pl-tab" role="table" aria-label="Metas por atividade">
    <div class="ln cb" role="row"><span role="columnheader">Atividade</span><span role="columnheader">Meta</span><span role="columnheader">Produção</span><span role="columnheader">Téc. nec.</span><span role="columnheader">PU</span></div>
    ${AT_PL.map(([k,t])=>`<div class="ln" role="row" data-l="${k}"><i class="enche"></i><span class="nm" role="rowheader">${t}<small></small></span><span role="cell">${inp('m',k,d.m[k],'Meta de '+t)}</span><span role="cell">${inp('p',k,d.p[k],'Produção por técnico em '+t,'fino')}</span><span role="cell" class="tn">–</span><span role="cell" class="pp"></span></div>`).join('')}
    <div class="ln tt" role="row"><span class="nm" role="rowheader">Total</span><span role="cell" id="plTM"></span><span role="cell"></span><span role="cell" id="plTT">–</span><span role="cell" id="plTP"></span></div></div>
  <div class="pl-pu"><span class="rt">PU planejado</span><svg viewBox="0 0 240 134" aria-hidden="true"><path class="tr" d="M20 122a100 100 0 0 1 200 0"/><path class="ar" id="plArco" pathLength="100" d="M20 122a100 100 0 0 1 200 0"/><line id="plMeta" x1="20" y1="122" x2="6" y2="122"/></svg><b id="plPU">–</b><span id="plGap"></span>
    <div class="mo"><label for="plMO">M.O.</label><button data-mo="-1" aria-label="Tirar um técnico">−</button><input id="plMO" class="ip" value="${txPl(d.mo)}" inputmode="numeric" placeholder="–" autocomplete="off"><button data-mo="1" aria-label="Somar um técnico">+</button></div>
    <input type="range" id="plRg" min="0" max="400" value="${d.mo||0}" aria-label="Ajustar a M.O."><button class="lk2" id="plUsa" hidden></button></div></div>
  <h2 class="es-t">Dias de estoque fibra</h2><div class="pl-es">${ES_PL.map(([k,t])=>`<div class="es" data-e="${k}"><span>${t}</span>${inp('est',k,d.est[k],'Dias de estoque de '+t)}<label>limite ${inp('lim',k,d.lim[k],'Limite de dias de '+t,'mini')}</label></div>`).join('')}</div>`;
  $('#plRg').max=Math.max(400,Math.ceil((d.mo||0)*1.5)); puVisto=null; contaPl();
}
let puVisto=null, animPl=0;
function mostraPU(v){
  const e=$('#plPU'), de=puVisto??0; cancelAnimationFrame(animPl); puVisto=isFinite(v)?v:null; if(!isFinite(v)){e.textContent='–';return}
  if(parado||document.hidden){e.textContent=fx(v,2);return}
  const t0=performance.now(), f=t=>{const p=Math.min(1,(t-t0)/350),q=1-(1-p)**3; e.textContent=fx(de+(v-de)*q,2); if(p<1) animPl=requestAnimationFrame(f)}; animPl=requestAnimationFrame(f);
}
function contaPl(){
  const {d}=atualPl(), pt=pontosPl(), hj=diaCombina(), mo=d.mo; let tm=0,tp=0,tn=0; const fora=[];
  for(const [k,t] of AT_PL){ const m=d.m[k]||0; tm+=m; if(m&&pt[k]==null) fora.push(t); tp+=m*(pt[k]||0) }
  for(const [k] of AT_PL){
    const l=$(`#pl [data-l=${k}]`), m=d.m[k]||0, c=hj?OS.filter(r=>r.k===k&&r.cl===clPl&&r.sx==='c').length:null;
    l.querySelector('small').textContent=c==null?'':m?`${fmt(c)} de ${fmt(m)} feitas hoje`:c?`${fmt(c)} feitas hoje`:''; l.querySelector('.enche').style.transform=`scaleX(${c!=null&&m?Math.min(1,c/m):0})`;
    const x=TEC_NEC&&m&&d.p[k]?TEC_NEC(m,d.p[k],k,mo):null; if(x!=null) tn+=Math.round(x); l.querySelector('.tn').textContent=x==null?'–':fmt(Math.round(x));
    l.querySelector('.pp').textContent=mo&&m&&pt[k]!=null?fx(m*pt[k]/mo,2):'–';
  }
  const pu=mo&&tp?tp/mo:NaN, at=pu/META_PU; $('#plTM').textContent=fmt(tm); $('#plTT').textContent=TEC_NEC?fmt(tn):'–'; $('#plTP').textContent=isFinite(pu)?fx(pu,2):'–'; mostraPU(pu);
  const esc4=v=>Math.min(1,v/(META_PU*1.5))*100; $('#plArco').style.strokeDashoffset=100-(isFinite(pu)?esc4(pu):0); $('#plMeta').setAttribute('transform',`rotate(${esc4(META_PU)*1.8} 120 122)`);
  $('#plGap').textContent=!APOIO.pontos?'Falta a tabela de PU para calcular':!OS.length?'Falta a base do Zeus para calcular':!mo?'Preencha a M.O. para calcular':!tm?'Preencha as metas para calcular':fora.length?`Sem pontos na base e fora da conta: ${fora.join(', ')}`:`${pu>=META_PU?'+':''}${fx(pu-META_PU,2)} em relação à meta de ${fx(META_PU,1)}`;
  $('#pl .pl-pu').classList.toggle('bom',at>=1);
  const hoje=new Set(MO.filter(t=>t.cl===clPl).map(t=>t.idt)).size, u=$('#plUsa'); u.hidden=!hoje||hoje===mo; u.textContent=`Usar a MO ativa da base: ${fmt(hoje)}`; u.dataset.v=hoje;
  for(const [k] of ES_PL){const e=$(`#pl [data-e=${k}]`),v=d.est[k],l=d.lim[k]; e.classList.toggle('acima',v!=null&&l!=null&&v>l); e.classList.toggle('dentro',v!=null&&l!=null&&v<=l)}
  const s=SUJO.has(chPl()); $('#plVolta').hidden=!s; $('#plSalva').hidden=!s||!GESTOR; $('#plMsg').textContent=s?(GESTOR?'Alterações não salvas':'Simulação: só você vê'):'';
}
function mexeu(){ const p=atualPl(); JSON.stringify(p.d)===JSON.stringify(p.salvo)?SUJO.delete(chPl()):SUJO.add(chPl()); contaPl() }
function poeMO(v){ atualPl().d.mo=v==null?null:Math.max(0,Math.round(v)); const m=atualPl().d.mo; if(document.activeElement!==$('#plMO')) $('#plMO').value=txPl(m); $('#plRg').value=m||0; mexeu() }
$('#pl').addEventListener('input',e=>{const t=e.target; if(t.id==='plRg') return poeMO(+t.value); const v=numPl(t.value); t.classList.toggle('erro',!!t.value.trim()&&v==null); if(t.id==='plMO') return poeMO(v);
  const {g,k}=t.dataset, d=atualPl().d; if(v==null) delete d[g][k]; else d[g][k]=v; mexeu()});
$('#pl').addEventListener('focusin',e=>{if(e.target.matches('.ip')) e.target.select()});
$('#pl').addEventListener('click',async e=>{const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.cl){clPl=b.dataset.cl;montarPl();$(`#pl [data-cl=${clPl}]`).focus()}
  else if(b.dataset.mo) poeMO((atualPl().d.mo||0)+ +b.dataset.mo);
  else if(b.id==='plUsa') poeMO(+b.dataset.v);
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
