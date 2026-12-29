/* Partes iguais às do site Producao (painel.js): mudou uma regra lá, mude aqui também */
const LIMITE_TME = 120;
let BASE=[], META=null, TEC=new Map(), EXTRA=[], GESTOR=false, LIBERADO=false, escalaVale=false, enviando=false;
const $=s=>document.querySelector(s);
const fmt=n=>n.toLocaleString('pt-BR');
const fx=(n,c=1)=>n!==null&&isFinite(n)?n.toLocaleString('pt-BR',{minimumFractionDigits:c,maximumFractionDigits:c}):'–';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function aviso(t,fica){const a=$('#aviso');a.textContent=t;a.style.display='block';clearTimeout(aviso.t);if(!fica)aviso.t=setTimeout(()=>a.style.display='none',3500)}
function contar(rows,campo){const m=new Map();for(const r of rows)m.set(r[campo],(m.get(r[campo])||0)+(r.w??1));return [...m].sort((a,b)=>b[1]-a[1])}
function grupos(rows,campo){const m=new Map();for(const r of rows){let g=m.get(r[campo]);if(!g)m.set(r[campo],g=[]);g.push(r)}return m}
const conc=r=>r.st==='Concluída', nconc=r=>r.st==='Não Concluída';
const ehB2B=r=>!r.interna&&r.seg!=='(sem segmento)'&&!/^residencial/i.test(r.seg); // Segmento de Cliente: tudo menos Residencial e vazio
const nTec=rs=>new Set(rs.map(r=>r.idt)).size;
const esperado=t=>t.sit==='ok'||(escalaVale&&t.cad&&!t.cad.manual&&t.cad.status?t.cad.status==='ATIVO'&&(t.rs.length>0||!/CABISTA/.test(t.cad.prod)):t.rs.length>0);
const soma=(rs,k)=>rs.reduce((s,r)=>s+r[k],0);
function montarEquipe(){ // TEC e EXTRA a partir da base e do cadastro
  TEC=tecnicosDoDia(BASE); EXTRA=[]; escalaVale=false; const C=APOIO.cad; if(!C||!BASE.length) return;
  const porCad=new Map(), reg=new Map();
  for(const t of TEC.values()){const r=t.todas.find(x=>x.cad); t.cad=r?r.cad:null; if(t.cad&&(!porCad.has(t.cad)||t.rs.length)) porCad.set(t.cad,t)}
  for(const r of BASE) if(r.cad&&!r.interna&&(r.ger==='ABC'||r.ger==='Mogi')){let m=reg.get(r.sup);if(!m)reg.set(r.sup,m=new Map());const k=r.ger+'|'+r.reg;m.set(k,(m.get(k)||0)+1)}
  const l=BASE.find(r=>r.dia), d=l&&dataHora(l.dia); escalaVale=!!d&&d.toDateString()===new Date(C.ref).toDateString();
  if(!escalaVale) return;
  for(const c of C.rows){
    if(c.status!=='ATIVO') continue; let t=porCad.get(c); if(t&&t.rs.length) continue;
    if(!t){t={id:c.mat||c.nome,nome:c.nome,rs:[],todas:[],cad:c}; if(TEC.has(t.id)) t.id='SAP '+t.id; TEC.set(t.id,t)}
    t.sit=/CABISTA/.test(c.prod)?'Cabista sem ordem':'Ativo sem ordem';
    const [ger,rg]=(maisVotado(reg.get(c.sup)||new Map())||'ABC|').split('|'), v='(sem ordem)'; // região da equipe do supervisor
    t.ger=ger+(rg?' '+rg:''); EXTRA.push({idt:t.id,tec:t.nome,cad:c,emp:c.emp,gte:c.gte,coord:c.coord,sup:c.sup,ger,reg:rg,es:v,cidade:v,at:v,nat:v,tipo:v,seg:v,rede:v,st:'',interna:false,fila:false,pts:0});
  }
}
function fazerResumo(){
  const nos=r=>r.ger==='ABC'||r.ger==='Mogi', os=BASE.filter(r=>!r.interna&&nos(r)), ok=r=>!r.nc&&(!APOIO.cad||r.cad), c=os.filter(r=>conc(r)&&ok(r)), tec=nTec(os.filter(r=>ok(r)&&(conc(r)||nconc(r)))), ni=os.filter(r=>NAO_INI.test(r.st));
  const T=[...new Set(BASE.concat(EXTRA).filter(r=>!r.fila&&!r.nc&&!r.interna&&nos(r)).map(r=>r.idt))].map(i=>TEC.get(i)).filter(esperado);
  return {escopo:'ABC e Mogi',total:os.length,concluidas:c.length,pontos:APOIO.pontos?Math.round(soma(c,'pts')*10)/10:null,tecnicos:tec,pu:tec?soma(c,'pts')/tec:null,v:5,b2b:(b=>({n:b.length,v:b.filter(r=>!/^cancelad/i.test(r.st)).length,c:b.filter(conc).length}))(os.filter(r=>ehB2B(r)&&!r.nc)),...(it=>({tme:it.length?media(it):null,comTempo:it.length,fora:it.filter(x=>x>LIMITE_TME).length}))(os.filter(r=>!r.nc).map(r=>r.tx).filter(isFinite)),ni:ni.length,venc:ni.filter(r=>r.vencida).length,comOrdem:T.length,semBaixa:T.filter(t=>t.sit!=='ok').length};
}
function csv(cols,rows,nome){
  const cel=v=>{v=String(v??'');if(/^[=+@]/.test(v))v="'"+v;return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const out=[cols.map(c=>c[1]).join(';'),...rows.map(r=>cols.map(([k,,,,,x])=>cel(x?x(r):typeof r[k]==='number'?(isFinite(r[k])?r[k].toLocaleString('pt-BR',{maximumFractionDigits:2,useGrouping:false}):''):r[k])).join(';'))].join('\r\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['\ufeff'+out],{type:'text/csv;charset=utf-8'})); a.download=nome; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
const DEF_APOIO={pontos:[COLS_PONTOS,['ativ','pu'],'Tabela de PU'],cad:[COLS_CADASTRO,['nome','sup','coord','gte'],'Cadastro da equipe']};
const chegou={pontos:false,cad:false};
function juntarEmpresas(rows,x){
  if(!chegou.cad) throw new Error('O cadastro atual ainda está abrindo. Espere alguns segundos e carregue de novo');
  for(const r of rows) r.emp=String(r.emp||'').trim().toUpperCase()||EMPRESA_CADASTRO;
  const C=APOIO.cad, novas=new Set(rows.map(r=>r.emp)), ficam=C?C.rows.filter(r=>!novas.has(r.emp)):[], partes={}, st=rows.some(r=>r.status);
  for(const e of new Set(ficam.map(r=>r.emp))) partes[e]=(C.partes||{})[e]||{arquivo:C.arquivo,ref:C.ref,st:true};
  for(const e of novas) partes[e]={arquivo:x.arquivo,ref:x.ref,st};
  rows.unshift(...ficam); return metaCad(rows,partes);
}
function metaCad(rows,partes){ const p=Object.values(partes), m=(p.some(a=>a.st)?p.filter(a=>a.st):p).sort((a,b)=>b.ref-a.ref)[0]; return {ref:m.ref,arquivo:m.arquivo,linhas:rows.length,partes} }
const quando=r=>new Date(r).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
