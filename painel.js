/* ================= Regras do painel =================
   Ordem de cliente = linha com PON. Cancelada nunca entra.
   Não iniciada  = "Não iniciada" + "Em rota"            Iniciada = "Iniciada" + "Suspensa"
   Efetividade   = concluídas ÷ (concluídas + não concluídas)
   Projeção      = concluídas + (não iniciadas + iniciadas) × efetividade
   Tudo aqui conta só linhas com Zona de trabalho (coluna O) que começa com Fibra.
   MO Ativa      = técnicos com ordem de cliente no dia em zona Fibra; quem não é ATIVO no cadastro só conta se já concluiu algo.
                   Sem ordem no dia não entra (é diferente da Abertura de horário do site Producao)
   PU Real       = pontos das concluídas ÷ técnicos que já pontuaram
   PU Projeção   = (pontos feitos + pontos em aberto × efetividade de cada grupo) ÷ MO Ativa
   Atingimento   = PU Projeção ÷ META_PU                 GAP OVER = PU Projeção − META_PU
   Média         = ordens do dia ÷ MO Ativa
   Altas B2B     = recorte das Altas (segmento não residencial); já está dentro do total.
                   Sem nenhuma concluída, projeta com a efetividade das Altas. */
const GR=[['altas','Altas','Proj.A'],['reparo','Reparo','Proj.R'],['me','ME','Proj.M'],['serv','Serviços','Proj.S'],['b2b','Altas B2B','Proj. B2B']];
const NG=['altas','reparo','me','serv'], ST=[['ni','Não Iniciada'],['nc','Não Concluída'],['ini','Iniciada'],['c','Concluída']];
const grupoDe=r=>({'Instalação':'altas','Reparo':'reparo','Mudança de endereço':'me'})[r.nat]||'serv';
const situ=r=>conc(r)?'c':nconc(r)?'nc':NAO_INI.test(r.st)?'ni':EM_CURSO.test(r.st)?'ini':'';
const CL={nossos:'ABC e Mogi',ABC:'ABC',Mogi:'Mogi',Demais:'Demais','':'Todos'};
let cluster='nossos', empresa='', zona='', busca='', DET=null, ordDet={k:'',d:1};
const abertos=new Set();

const ehFibra=r=>/^FIBRA/.test(semAcento(r.zona||''));
let semZona=false, TODOS=[]; // TODOS = todo técnico da base, com o motivo de ficar fora da MO
let OS=[], MO=[]; // ordens válidas e uma linha por técnico em cada cluster
function preparar(){
  const nome=r=>r.ger||'Demais';
  semZona=BASE.length>0&&!BASE.some(r=>r.zona); // base guardada antes de o site ler a Zona de trabalho
  OS=BASE.filter(r=>!r.interna&&(semZona||ehFibra(r))&&(r.sx=situ(r))&&(!r.nc||r.sx==='ni')); for(const r of OS){r.gp=grupoDe(r); r.b2=r.gp==='altas'&&ehB2B(r); r.cl=nome(r); r.p1=pontos(r.tipo)}
  MO=[]; TODOS=[]; const nc=new Set(BASE.filter(r=>r.nc).map(r=>r.idt)), ex=new Map(EXTRA.map(r=>[r.idt,r]));
  for(const t of TEC.values()){ if(nc.has(t.id)) continue;
    const fib=t.rs.filter(ehFibra), l=fib.length?fib:t.rs, e=l[0]||ex.get(t.id)||t.todas[0]; if(!e) continue;
    const fora=!t.rs.length?'ordem':!fib.length?'zona':!esperado(t)?'inativo':'';
    for(const c of l.length?new Set(l.map(nome)):[nome(e)]){ const lc=l.filter(r=>nome(r)===c), x={idt:t.id,nome:t.nome,cl:c,emp:e.emp,gte:e.gte,coord:e.coord,sup:e.sup,fora,zs:new Set(lc.map(r=>r.zona)),canc:lc.length>0&&lc.every(r=>!situ(r))};
      TODOS.push(x); if(!fora&&!semZona) MO.push(x) } }
  atualizarPl();
}
function aplicarMeta(v){ const n=typeof v==='number'&&isFinite(v)&&v>0?v:META_DEFAULT; if(n===META_PU){ if($('#metaBox')) verMeta(); return } META_PU=n; if(BASE.length) render(); else if($('#metaBox')) verMeta() }
const noCl=x=>!cluster||(cluster==='nossos'?x.cl==='ABC'||x.cl==='Mogi':x.cl===cluster), noEmp=x=>!empresa||x.emp===empresa, noZona=x=>!zona||(x.zs?x.zs.has(zona):x.zona===zona);

/* contas de um conjunto; ref = efetividade usada quando o recorte ainda não baixou nada */
function contas(os,mo,ref){
  const g={}; for(const [k] of GR) g[k]={ni:0,nc:0,ini:0,c:0,pf:0,pa:0};
  const pt=new Map();
  for(const r of os){ for(const k of r.b2?[r.gp,'b2b']:[r.gp]){const x=g[k]; x[r.sx]++; if(r.sx==='c')x.pf+=r.pts; else if(r.sx!=='nc')x.pa+=r.p1}
    if(r.sx==='c'&&!r.fila) pt.set(r.idt,(pt.get(r.idt)||0)+r.pts) }
  const T={ni:0,nc:0,ini:0,c:0}; for(const k of NG) for(const [s] of ST) T[s]+=g[k][s];
  const geral=T.c+T.nc?T.c/(T.c+T.nc):ref?ref.ef:NaN;
  for(const [k] of GR){const x=g[k], b=x.c+x.nc; x.ef=b?x.c/b:NaN; x.tot=x.ni+x.nc+x.ini+x.c;
    let e=b?x.ef:ref&&isFinite(ref.g[k].uso)?ref.g[k].uso:geral; if(k==='b2b'&&!x.c) e=g.altas.uso; x.uso=e;
    const ab=x.ni+x.ini; x.proj=x.c+(ab?ab*(isFinite(e)?e:0):0); x.pp=x.pf+x.pa*(isFinite(e)?e:0)}
  const ids=new Set(mo.map(t=>t.idt)), pu=[...ids].map(i=>pt.get(i)||0), prod=pu.filter(v=>v>0), n=ids.size;
  const pp=n?NG.reduce((s,k)=>s+g[k].pp,0)/n:NaN;
  return {g,...T,tot:T.ni+T.nc+T.ini+T.c,ef:T.c+T.nc?T.c/(T.c+T.nc):NaN,mo:n,zero:n-prod.length,baixa:prod.filter(v=>v<PU_BAIXA).length,real:prod.length?prod.reduce((a,b)=>a+b,0)/prod.length:NaN,pp,at:pp/META_PU,gap:pp-META_PU,nxm:n?T.ni/n:NaN,med:n?(T.ni+T.nc+T.ini+T.c)/n:NaN,pt};
}
const n0=v=>isFinite(v)&&v?fmt(Math.round(v)):'', pc=v=>isFinite(v)?fx(v*100,0)+'%':'–', farol=v=>!isFinite(v)?'':`<i class="farol ${v>=1?'ok':v>=.9?'med':'ruim'}" title="${v>=1?'Na meta':v>=.9?'Até 10% abaixo da meta':'Mais de 10% abaixo da meta'}"></i>`;

function render(){
  if(!BASE.length) return;
  if(semZona) return vazio('Nenhuma Zona de trabalho nesta base','Ela foi carregada antes de o site ler essa coluna, ou o arquivo veio sem ela. Carregue a base do Zeus de novo por aqui para contar só as zonas que começam com Fibra.');
  $('#vazio').hidden=true; $('#cheio').hidden=false;
  const zs=[...new Set(OS.filter(noCl).map(r=>r.zona))].sort((a,b)=>a.localeCompare(b)); if(zona&&!zs.includes(zona)) zona='';
  $('#fZona').innerHTML=`<option value="">Todas Fibra</option>`+zs.map(z=>`<option value="${esc(z)}">${esc(z)}</option>`).join(''); $('#fZona').value=zona;
  const emps=[...new Set(MO.concat(OS).filter(noCl).map(x=>x.emp))].filter(e=>e&&e!=='(na fila)').sort((a,b)=>/^\(/.test(a)-/^\(/.test(b)||a.localeCompare(b));
  if(empresa&&!emps.includes(empresa)) empresa='';
  $('#fEmp').innerHTML=`<option value="">Todos</option>`+emps.map(e=>`<option value="${esc(e)}">${esc(e)}</option>`).join(''); $('#fEmp').value=empresa; $('#fCl').value=cluster;
  const os=OS.filter(r=>noCl(r)&&noEmp(r)&&noZona(r)), mo=MO.filter(t=>noCl(t)&&noEmp(t)&&noZona(t)), X=contas(os,mo); conferir();
  const chave=cluster+'|'+empresa, mesmo=chave===filtroAnt; filtroAnt=chave; ULT=[os,mo,X];
  verIndicadores(X,mesmo); verGrupos(X); tabelaCluster(os,mo,X,mesmo); verEquipe(mo,X); detalhe(os,mo,X);
}
let ULT=null, filtroAnt=null; // ULT = último recorte: busca e ordenação da lista não refazem a página
/* conferência da MO: quantos técnicos a base traz e por que cada um ficou de fora */
function conferir(){
  const T=TODOS.filter(t=>noCl(t)&&noEmp(t)), un=l=>new Set(l.map(t=>t.idt)).size, li=(n,t)=>n?`<li><b>${fmt(n)}</b> ${t}</li>`:'', por=(l,f,max=99)=>{const m=new Map(); for(const t of l) for(const k of f(t)){let s=m.get(k); if(!s)m.set(k,s=new Set()); s.add(t.idt)} const o=[...m].sort((a,b)=>b[1].size-a[1].size); return o.slice(0,max).map(([k,s])=>`${esc(k||'(em branco)')}: ${fmt(s.size)}`).join('; ')+(o.length>max?`; e mais ${o.length-max} zonas`:'')};
  const den=T.filter(t=>!t.fora), ids=new Set(den.map(t=>t.idt)), f=k=>T.filter(t=>t.fora===k&&!ids.has(t.idt)), z=f('zona'), tot=un(T), MOn=ids.size;
  $('#contaR').textContent=`MO Ativa: ${fmt(MOn)} de ${fmt(tot)} técnicos encontrados. Ver a conta`;
  $('#contaL').innerHTML=`<div><h3>Ficaram fora</h3><ul>${li(un(f('ordem')),'sem nenhuma ordem de cliente no dia')}${li(un(z),`com zona que não começa com Fibra (${por(z,t=>t.zs,8)})`)}${li(un(f('inativo')),'com STATUS diferente de ATIVO no cadastro')||''}${tot===MOn?'<li>Ninguém</li>':''}</ul></div>
    <div><h3>Contam na MO</h3><ul>${li(MOn,'com ordem em zona Fibra')}<li>Por zona: ${por(den,t=>t.zs)||'–'}</li><li>Por empresa: ${por(den,t=>[t.emp])||'–'}</li>${li(un(den.filter(t=>t.canc)),'destes têm só ordem cancelada')}</ul></div>`;
}
const NV=['cl','gte','coord','sup'];
function tabelaCluster(os,mo,X,mesmo){
  const barra=(v,m)=>m>0&&v>0?`<i class="mb" style="--v:${Math.min(100,v/m*100).toFixed(1)}%"></i>`:'';
  // microbarras: MO e não iniciadas contra o maior irmão do mesmo nível; efetividade de 0 a 100%; atingimento contra a meta; concluída contra a projeção
  const cel=(c,M)=>`<td class="b">${fmt(c.mo)}${barra(c.mo,M.mo)}</td><td>${fx(c.real,2)}</td><td>${fx(c.pp,2)}</td><td>${n0(c.zero)}</td><td>${n0(c.baixa)}</td><td class="b">${n0(c.ni)}${barra(c.ni,M.ni)}</td><td>${fx(c.nxm,2)}</td><td>${fx(c.med,2)}</td><td class="b">${pc(c.ef)}${barra(c.ef,1)}</td><td class="at b ${c.at>=1?'ok':c.at>=.9?'med':'ruim'}">${farol(c.at)}${pc(c.at)}${barra(c.at,1)}</td>`+GR.map(([k],i)=>`<td class="g${i%2?'':' bg'}">${n0(c.g[k].c)}</td><td class="b${i%2?'':' bg'}">${n0(c.g[k].proj)}${barra(c.g[k].c,c.g[k].proj)}</td>`).join('');
  const nivel=(o,m,i,ch,ref)=>{const k=NV[i], go=grupos(o,k), gm=grupos(m,k), L=[...new Set([...go.keys(),...gm.keys()])].map(v=>({v,o:go.get(v)||[],m:gm.get(v)||[]})); 
    for(const l of L) l.c=contas(l.o,l.m,ref);
    L.sort((a,b)=>i?/^\(/.test(a.v)-/^\(/.test(b.v)||b.c.mo-a.c.mo||a.v.localeCompare(b.v):['ABC','Mogi','Demais'].indexOf(a.v)-['ABC','Mogi','Demais'].indexOf(b.v));
    const M={mo:Math.max(...L.map(l=>l.c.mo)),ni:Math.max(...L.map(l=>l.c.ni))};
    return L.map(l=>{const c=ch+'›'+l.v, sub=i<3&&!!APOIO.cad, ab=sub&&abertos.has(c); return `<tr class="l${i}${ab?' ab':''}" data-l="${esc(c)}"><td>${sub?`<button class="mais" data-c="${esc(c)}" aria-expanded="${ab}" aria-label="${ab?'Fechar':'Abrir'} ${esc(l.v)}">${esc(l.v)}</button>`:`<span class="mais vz">${esc(l.v)}</span>`}</td>${cel(l.c,M)}</tr>`+(ab?nivel(l.o,l.m,i+1,c,l.c):'')}).join('')};
  const html=`<thead><tr><th>Cluster</th><th>MO Ativa</th><th>PU Real</th><th>PU Proj</th><th>Prod. 0</th><th>Prod. &lt;${fx(PU_BAIXA,1)}</th><th>Não Iniciada</th><th>Não Iniciado x MO</th><th>Média</th><th>Efet.</th><th>Ating</th>${GR.map(([k,t,p],i)=>`<th class="g${i%2?'':' bg'}">${k==='b2b'?'B2B':t}</th><th class="${i%2?'':'bg'}">${p}</th>`).join('')}</tr></thead><tbody>${nivel(os,mo,0,'',X)}</tbody><tfoot><tr data-l="total"><td><span class="mais vz">Total</span></td>${cel(X,{mo:0,ni:0})}</tr></tfoot>`;
  trocarTabela($('#clus'),html,mesmo);
}

/* ---------- lista que abre ao clicar em um número ---------- */
const C_TEC=[['nome','Técnico'],['sup','Supervisor'],['coord','Coordenador'],['gte','Gerente'],['emp','Empresa'],['pu','PU',1],['c','Concluídas',1],['nc','Não concluídas',1],['ini','Iniciadas',1],['ni','Não iniciadas',1]];
const C_OS=[['pon','PON'],['st','Status'],['tipo','Tipo de atividade'],['tec','Técnico / fila'],['sup','Supervisor'],['gte','Gerente'],['emp','Empresa'],['janela','Janela'],['cidade','Cidade'],['at','AT'],['mot','Motivo'],['desig','Designador']];
let detL=[], detC=[];
function detalhe(os,mo,X){
  verDetalhe(!!DET); if(!DET) return; let tit;
  if(['mo','zero','baixa'].includes(DET)){
    detC=C_TEC; const g=grupos(os.filter(r=>!r.fila),'idt'), v=new Set(); tit={mo:'MO Ativa',zero:'Produção Zero',baixa:'Produção <'+fx(PU_BAIXA,1)}[DET];
    detL=mo.filter(t=>!v.has(t.idt)&&v.add(t.idt)).map(t=>{const rs=g.get(t.idt)||[],n=s=>rs.filter(r=>r.sx===s).length;return {...t,pu:X.pt.get(t.idt)||0,c:n('c'),nc:n('nc'),ini:n('ini'),ni:n('ni')}}).filter(t=>DET==='mo'||(DET==='zero'?!(t.pu>0):t.pu>0&&t.pu<PU_BAIXA));
  } else {
    detC=C_OS; const [k,s]=DET.split('|'); tit=s?GR.find(g=>g[0]===k)[1]+' ('+ST.find(x=>x[0]===s)[1]+')':'Não Iniciado';
    detL=os.filter(r=>s?r.sx===s&&(k==='b2b'?r.b2:r.gp===k):r.sx==='ni');
  }
  const q=semAcento(busca); if(q) detL=detL.filter(r=>detC.some(([k])=>semAcento(String(r[k]??'')).includes(q)));
  const o=detC.some(c=>c[0]===ordDet.k)?ordDet:{k:detC===C_TEC?'pu':'janela',d:1};
  detL=detL.slice().sort((a,b)=>(typeof a[o.k]==='number'?a[o.k]-b[o.k]:String(a[o.k]??'').localeCompare(String(b[o.k]??''),'pt-BR'))*o.d);
  $('#detTit').textContent=`${tit}: ${fmt(detL.length)} ${detC===C_TEC?(detL.length===1?'técnico':'técnicos'):(detL.length===1?'ordem':'ordens')}${detL.length>300?' (mostrando 300; exporte para ver tudo)':''}`;
  $('#detTab').innerHTML=`<thead><tr>${detC.map(([k,t,n])=>`<th class="${n?'n':''}"${o.k===k?` aria-sort="${o.d>0?'ascending':'descending'}"`:''}><button data-o="${k}">${t}${o.k===k?(o.d>0?' ↑':' ↓'):''}</button></th>`).join('')}</tr></thead><tbody>${detL.slice(0,300).map(r=>`<tr>${detC.map(([k,,n])=>`<td class="${n?'n':''}">${k==='pu'?`<i class="sit ${sitPU(r[k])}"></i>`+fx(r[k],2):esc(n?r[k]||'':r[k]||'–')}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${detC.length}">Nada encontrado</td></tr>`}</tbody>`;
}
const redet=()=>ULT&&detalhe(...ULT);
function abrirDet(k,q,origem){ // clicar de novo no mesmo número fecha
  const igual=DET===k&&busca===q; DET=igual?null:k; busca=$('#detQ').value=igual?'':q; redet(); if(DET) mostrarOrigem(origem);
}
document.addEventListener('click',e=>{const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.det) abrirDet(b.dataset.det,b.dataset.q||'',b);
  else if(b.dataset.c){const c=b.dataset.c; abertos.has(c)?abertos.delete(c):abertos.add(c); if(!ULT) return; tabelaCluster(...ULT); [...document.querySelectorAll('.mais[data-c]')].find(x=>x.dataset.c===c)?.focus({preventScroll:true})}
  else if(b.dataset.o){const k=b.dataset.o; ordDet={k,d:ordDet.k===k?-ordDet.d:1}; redet(); $(`#detTab [data-o="${k}"]`)?.focus({preventScroll:true})}});
const fecharDet=()=>{if(!DET) return; DET=null; redet()};
document.addEventListener('keydown',e=>{if(e.key==='Escape') fecharDet()});
$('#detX').onclick=fecharDet; $('#detQ').oninput=e=>{busca=e.target.value;redet()};
$('#detCsv').onclick=()=>csv(detC,detL,detC===C_TEC?'tecnicos.csv':'ordens.csv');
$('#fCl').innerHTML=Object.entries(CL).map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
$('#fCl').onchange=e=>{cluster=e.target.value;render()}; $('#fEmp').onchange=e=>{empresa=e.target.value;render()}; $('#fZona').onchange=e=>{zona=e.target.value;render()};

/* ================= Bases: as mesmas do site Producao ================= */
let COMP=null, MINHA=null, escolha='', baseId=null, manualJson='';
const verMinha=()=>!!MINHA&&(escolha?escolha==='minha':!COMP||MINHA.meta.ref>=COMP.ref);
function vazio(t,x){$('#vazio').hidden=false;$('#cheio').hidden=true;$('#vzT').textContent=t;$('#vzX').textContent=x||''}
function refazer(){ if(!BASE.length) return; vincular(BASE); montarEquipe(); preparar(); render() }
function mostrar(rows,meta){
  BASE=derivar(rows,meta.ref); META=meta; montarEquipe(); preparar();
  $('#atual').textContent=new Date(meta.ref).toLocaleString('pt-BR').replace(',',''); render();
}
function faixas(){
  const m=verMinha(); $('#minha').hidden=!MINHA; if(MINHA){$('#minhaTxt').textContent=m?`Você está vendo a sua base, de ${quando(MINHA.meta.ref)}. Só você vê.`:`Você está vendo a base da equipe, de ${quando(COMP.ref)}.`; $('#minhaBt').hidden=!COMP; $('#minhaBt').textContent=m?'Ver a da equipe':'Ver a minha'}
  const f=[!APOIO.pontos&&chegou.pontos&&'a tabela de PU (sem ela, cada ordem vale 1 ponto)',!APOIO.cad&&chegou.cad&&'o cadastro da equipe (sem ele, não há empresa, gerente nem supervisor)'].filter(Boolean);
  $('#falta').hidden=!f.length; $('#falta').textContent='Falta carregar '+f.join(' e ')+'.';
}
async function escolherBase(){
  faixas(); const minha=verMinha(), meta=minha?{...MINHA.meta,id:'minha'+MINHA.meta.ref+MINHA.bytes.length}:COMP;
  if(!meta) return vazio('Nenhuma base carregada',GESTOR?'Use "Carregar bases" e escolha a base do Zeus, a tabela de PU e a ABERTURA DE HORÁRIO. Pode marcar as três juntas.':'O gestor ainda não carregou a base.');
  if(meta.id===baseId&&(minha||MODO!=='local')) return; baseId=meta.id; if(!BASE.length) vazio('Abrindo a base…');
  try{const rows=await descompactar(minha?MINHA.bytes:await Acesso.lerBase(meta)); if(baseId===meta.id) mostrar(rows,meta)}
  catch(e){if(baseId!==meta.id)return; baseId=null; BASE.length?aviso(erroPt(e)):vazio('Não foi possível abrir a base',erroPt(e))}
}
async function baseMudou(meta){ if(meta&&COMP&&meta.id!==COMP.id&&MINHA&&escolha==='minha'&&meta.ref>MINHA.meta.ref){escolha='';aviso('O gestor publicou uma base mais nova que a sua')} COMP=meta; await escolherBase() }
async function chegouApoio(t,d){ chegou[t]=true; usarApoio(t,d?{...d,bytes:null,rows:await descompactar(d.bytes,Object.keys(DEF_APOIO[t][0]))}:null); faixas(); refazer() }
function chegouManual(j){ if((j||'')===manualJson) return; manualJson=j||''; const m=j?JSON.parse(j):{}; APOIO.manual={pontos:m.pontos||{},tec:m.tec||{}}; refazer() }

async function tipoPlanilha(f){
  for(const [t,d,o] of [['cad',...DEF_APOIO.cad],['pontos',...DEF_APOIO.pontos],['base',COLS,COL_OBRIG]]){
    try{ await lerXlsx(f,()=>{if(t==='base')throw new Error('#ok')},d,o); return t }
    catch(e){ if(e.message==='#ok'||/sem linhas/.test(e.message)) return t; if(!/Faltam as colunas/.test(e.message)) throw e }
  }
  throw new Error('não reconheci esta planilha. Use a base do Zeus, a tabela de PU ou a ABERTURA DE HORÁRIO');
}
async function carregarApoio(t,f){
  const [defs,ob]=DEF_APOIO[t], {rows,ref}=await lerXlsx(f,null,defs,ob); let x={ref,arquivo:f.name,linhas:rows.length}; if(t==='cad') x=juntarEmpresas(rows,x);
  const bytes=await compactar(rows,Object.keys(defs)); await Acesso.gravarApoio(t,x,bytes); await chegouApoio(t,{...x,bytes});
  if(META&&!verMinha()){META.resumo=fazerResumo(); await Acesso.gravarResumo(META.resumo).catch(()=>{})} // mantém a capa do Producao em dia
}
async function carregarBase(f){
  const {rows,ref}=await lerXlsx(f,n=>aviso(`Lendo a base… ${fmt(n)} linhas`,true)), bytes=await compactar(rows), meta={v:VERSAO_BASE,ref,arquivo:f.name,linhas:rows.length,resumo:null};
  const antes=BASE; try{BASE=derivar(rows,ref); montarEquipe(); meta.resumo=fazerResumo()} finally {BASE=antes; montarEquipe()}
  if(!GESTOR){await Acesso.gravarMinha(meta,bytes); MINHA={meta,bytes}; escolha='minha'; return escolherBase()}
  await Acesso.gravarBase(bytes,meta,(i,n)=>aviso(`Enviando a base… ${i} de ${n}`,true)); if(MODO==='local'){COMP={...meta,id:'local'};baseId='local';mostrar(rows,meta)}
}
async function carregarTudo(files){
  if(!LIBERADO||enviando||!files.length) return; enviando=true; $('#btCar').disabled=true; const l=[], er=[], ok=[], ord=['pontos','cad','base'], nome={pontos:'tabela de PU',cad:'cadastro da equipe',base:GESTOR?'base do Zeus':'base do Zeus, só para você'};
  aviso('Reconhecendo as planilhas…',true);
  for(const f of files) try{ if(!/\.xls[xm]$/i.test(f.name)) throw new Error('não é .xlsx nem .xlsm'); const t=await tipoPlanilha(f); if(t!=='base'&&!GESTOR) throw new Error('esta planilha só o gestor troca'); l.push([t,f]) }catch(e){er.push(f.name+': '+erroPt(e))}
  l.sort((a,b)=>ord.indexOf(a[0])-ord.indexOf(b[0]));
  for(const [t,f] of l) try{ aviso('Lendo '+nome[t]+'…',true); await (t==='base'?carregarBase(f):carregarApoio(t,f)); ok.push(nome[t]) }catch(e){er.push(f.name+': '+erroPt(e))}
  enviando=false; $('#btCar').disabled=false; aviso((ok.length?'Carregado: '+ok.join(', ')+'. ':'')+(er.length?'Não entrou: '+er.join('; '):''),true); clearTimeout(carregarTudo.t); carregarTudo.t=setTimeout(()=>$('#aviso').style.display='none',er.length?12000:5000);
}
$('#btCar').onclick=()=>$('#arq').click(); $('#arq').onchange=e=>{carregarTudo([...e.target.files]);e.target.value=''}; $('#minhaBt').onclick=()=>{escolha=verMinha()?'equipe':'minha';escolherBase()};
document.addEventListener('dragover',e=>e.preventDefault()); document.addEventListener('drop',e=>{e.preventDefault();carregarTudo([...e.dataTransfer.files])});
$('#sair').onclick=()=>Acesso.sair(); $('#lkAc').href=SITE_PRODUCAO+'painel.html#acessos'; $('#lkSem').href=SITE_PRODUCAO+'painel.html#sem-cadastro';

abrirPag();
let aberto=false;
Acesso.observar(s=>{
  const ok=s.estado==='liberado'; $('#login').hidden=ok; $('#app').hidden=!ok;
  if(!ok){ if(aberto){BASE=OS=MO=[];$('#app').remove();location.reload();return} $('#sair2').hidden=!s.user; cartao(s); return }
  if(aberto) return; aberto=LIBERADO=true; GESTOR=!!s.gestor; $('#quem').textContent=s.user?s.user.email:'modo de conferência'; $('#sair').hidden=!s.user; $('#lkAc').hidden=$('#lkSem').hidden=!GESTOR; if(!GESTOR) $('#btCar').textContent='Atualizar minha base';
  ligarPl(); vazio('Abrindo…'); const er=e=>aviso(erroPt(e));
  for(const t of ['pontos','cad']) Acesso.observarApoio(t,d=>chegouApoio(t,d).catch(er),er);
  Acesso.observarManual(j=>{try{chegouManual(j)}catch(e){er(e)}},er);
  Acesso.observarMeta(aplicarMeta,er); // meta de PU do gestor, ao vivo
  const ver=()=>Acesso.observarBase(baseMudou,e=>vazio('Não foi possível abrir a base',erroPt(e))); GESTOR?ver():Acesso.lerMinha().then(x=>{MINHA=x;ver()});
});
$('#sair2').onclick=()=>Acesso.sair();
