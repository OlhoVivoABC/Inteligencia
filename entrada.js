/* Cartão de login, igual ao do site Producao */
function cartao(s, modo){
  const c = $('#cartao'), msg = '<p class="msg" role="alert"></p>';
  const diz = (t, ok) => { const m = c.querySelector('.msg'); m.textContent = t; m.classList.toggle('ok', !!ok); };
  const tenta = (bt, f) => async () => { bt.disabled = true; try{ await f(); }catch(e){ diz(erroPt(e)); } bt.disabled = false; };
  if(s.estado==='fora'){
    const novo = modo==='novo';
    c.innerHTML = `<h2>${novo?'Criar cadastro':'Entrar'}</h2>${novo?'<p>Depois do cadastro, o gestor precisa liberar o seu acesso.</p>':''}
      <form>${novo?'<label>Nome<input name="nome" autocomplete="name" maxlength="80" required></label>':''}
      <label>E-mail<input name="email" type="email" autocomplete="email" required></label>
      <label>Senha<input name="senha" type="password" autocomplete="${novo?'new-password':'current-password'}" minlength="6" required></label>
      ${msg}<button class="bt">${novo?'Cadastrar':'Entrar'}</button></form>
      <div class="pe"><button class="lk" id="troca">${novo?'Já tenho cadastro':'Criar cadastro'}</button>${novo?'':'<button class="lk" id="esq">Esqueci a senha</button>'}</div>`;
    const f = c.querySelector('form'), bt = f.querySelector('.bt');
    f.onsubmit = e => { e.preventDefault(); diz(''); tenta(bt, () => novo ? Acesso.cadastrar(f.nome.value.trim() || f.email.value.split('@')[0], f.email.value.trim(), f.senha.value) : Acesso.entrar(f.email.value.trim(), f.senha.value))(); };
    $('#troca').onclick = () => { cartao(s, novo?'':'novo'); };
    if(!novo) $('#esq').onclick = async () => { if(!f.email.value.trim()) return diz('Preencha o e-mail acima para receber o link.'); try{ await Acesso.esqueci(f.email.value.trim()); diz('Se houver cadastro, o link para trocar a senha chega nesse e-mail.', true); }catch(e){ diz(erroPt(e)); } };
  } else if(s.estado==='pendente' || s.estado==='verificar'){
    const g = s.estado==='verificar', falta = !s.user.emailVerified;
    c.innerHTML = `<h2>${g?'Confirme o e-mail do gestor':'Aguardando liberação'}</h2>
      <p>${g?`Enviamos um link para ${esc(s.user.email)}. Abra o link e volte aqui para entrar como gestor.`:'Seu cadastro foi recebido. Esta tela abre sozinha assim que o gestor liberar o acesso.'}</p>
      ${!g&&falta?`<p>Confirme também o seu e-mail pelo link enviado para ${esc(s.user.email)}. Isso ajuda o gestor a reconhecer você.</p>`:''}
      ${msg}${falta?'<button class="bt" id="ja">Já confirmei o e-mail</button><div class="pe"><button class="lk" id="re">Reenviar o link</button></div>':''}`;
    if(falta){
      $('#ja').onclick = tenta($('#ja'), async () => { if(!await Acesso.conferirEmail()) diz('O e-mail ainda não aparece como confirmado. Abra o link que enviamos e tente de novo.'); });
      $('#re').onclick = tenta($('#re'), async () => { await Acesso.reenviar(); diz('Link reenviado. Confira também a caixa de spam.', true); });
    }
  } else {
    const t = {recusado:['Acesso não liberado','O gestor não liberou este cadastro. Fale com ele se achar que foi engano.'],
      semconfig:['Falta configurar o login','Cole os dados do Firebase no arquivo config.js, como explica o LEIA-ME. Até lá o painel fica fechado.'],
      erro:['Não foi possível verificar o acesso', erroPt(s.erro)]}[s.estado];
    c.innerHTML = `<h2>${t[0]}</h2><p>${esc(t[1])}</p>`;
  }
}
