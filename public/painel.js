let painelIniciado = false;
let periodoAtual = 'semana';
let timerOverview = null;
let gruposCache = [];
let membrosCache = [];

const TITULOS_ABAS = {
  dashboard: ['Dashboard Geral', 'Controle tudo do bot e do grupo em tempo real'],
  insights: ['Insights Detalhadas', 'Atividade real, picos de horário e membros sumidos'],
  roleta: ['Roleta & Sorteio', 'Provably Fair (SHA-256 + HMAC) com gravação MP4'],
  estudio: ['Estúdio Visual', 'Personalize cores, fundo e envie previews no grupo'],
  conquistas: ['XP & Conquistas', 'Rankings, Hall da Fama e entrega manual'],
  moderacao: ['Moderação', 'Filtros automáticos, advertências com motivo e blacklist'],
  comandos: ['Comandos & Criador', 'Crie comandos novos que funcionam na hora'],
  console: ['Testador & CMD', 'Simule mensagens, veja logs e execute comandos']
};

function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toast(msg, tipo = 'ok') {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast ' + tipo;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 250); }, 3600);
}

async function pApi(url, method = 'GET', body = null) {
  const senha = (typeof senhaSalva === 'string' && senhaSalva) || localStorage.getItem('painel_senha') || '';
  const opts = { method, headers: { 'Content-Type': 'application/json', 'x-senha': senha } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.erro || `Erro HTTP ${res.status}`);
  return data;
}

function sairPainel() {
  localStorage.removeItem('painel_senha');
  location.reload();
}

function abrirAba(id) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const panel = document.getElementById('tab-' + id);
  const btn = document.querySelector(`.nav-btn[data-tab="${id}"]`);
  if (panel) panel.classList.add('active');
  if (btn) btn.classList.add('active');
  const [t, s] = TITULOS_ABAS[id] || ['Painel', ''];
  document.getElementById('pageTitle').textContent = t;
  document.getElementById('pageSub').textContent = s;

  if (id === 'insights') carregarInsights(periodoAtual);
  if (id === 'conquistas') { carregarXpPainel(); carregarConquistasAdmin(); if (typeof atualizarRanking === 'function') atualizarRanking(); if (typeof carregarConquistas === 'function') carregarConquistas(); }
  if (id === 'moderacao') carregarModeracao();
  if (id === 'comandos') carregarComandos();
  if (id === 'console') { carregarPresetsTeste(); carregarLogs(); }
  if (id === 'estudio') { initStudio(); if (typeof carregarRankingCores === 'function') carregarRankingCores(); if (typeof carregarPreviewRankingBg === 'function') carregarPreviewRankingBg(); if (typeof atualizarPreviewRankingCores === 'function') atualizarPreviewRankingCores(); }
}

function formatarUptime(seg) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  return `${h}h ${m}m`;
}

async function carregarOverview() {
  try {
    const d = await pApi('/api/painel/overview');
    document.getElementById('sbConnStatus').textContent = d.botConectado ? '● Online no WhatsApp' : '○ Desconectado';
    document.getElementById('sbConnStatus').style.color = d.botConectado ? '#10b981' : '#f43f5e';
    document.getElementById('pillUptime').textContent = `⏱️ ${formatarUptime(d.uptimeSeg || 0)}`;
    document.getElementById('pillRam').textContent = `🧠 ${d.ramMB || 0} MB`;

    document.getElementById('kpiRankStatus').textContent = d.ranking.rankingsFechados ? '🔒 Fechados' : '🟢 Abertos';
    document.getElementById('kpiRankSub').textContent = `${d.ranking.totalUsuarios} membros • ${d.xpCount} no XP`;

    document.getElementById('kpiSortStatus').textContent = d.sorteio.aberto ? (d.sorteio.silencioso ? '🤫 Silencioso' : '🟢 Aberto') : '🔴 Fechado';
    document.getElementById('kpiSortSub').textContent = `${d.sorteio.participantesCount} na fila`;

    const agora = Date.now();
    const uaAtivo = d.sorteio.ultimoAtoAte > agora;
    const hdAtivo = d.sorteio.horaDouradaAte > agora;
    document.getElementById('kpiEvento').textContent = uaAtivo ? '🔥 Último Ato' : (hdAtivo ? '🌟 Hora Dourada' : 'Nenhum');
    document.getElementById('kpiEventoSub').textContent = uaAtivo
      ? `restam ${Math.ceil((d.sorteio.ultimoAtoAte - agora) / 1000)}s`
      : (hdAtivo ? `restam ${Math.ceil((d.sorteio.horaDouradaAte - agora) / 60000)} min` : 'Pronto pra iniciar');

    document.getElementById('kpiSeg').textContent = `${d.seguranca.totalAdvs} adv(s)`;
    document.getElementById('kpiSegSub').textContent = `Link:${d.seguranca.antilink ? 'ON' : 'OFF'} • NSFW:${d.seguranca.antinsfw ? 'ON' : 'OFF'} • BL:${d.seguranca.blacklistCount}`;

    const swLink = document.getElementById('swAntilink');
    const swNsfw = document.getElementById('swAntinsfw');
    const swRk = document.getElementById('rkAutoAtivo');
    if (swLink) swLink.checked = d.seguranca.antilink;
    if (swNsfw) swNsfw.checked = d.seguranca.antinsfw;
    if (swRk) swRk.checked = d.ranking.ativo;
    const hi = document.getElementById('rkHoraIni');
    const hf = document.getElementById('rkHoraFim');
    if (hi && document.activeElement !== hi) hi.value = d.ranking.horaInicio;
    if (hf && document.activeElement !== hf) hf.value = d.ranking.horaFim;

    const avisoCmd = document.getElementById('cmdModoAviso');
    if (avisoCmd) {
      avisoCmd.textContent = d.cmdLivreHabilitado
        ? '⚡ Shell livre ATIVADO (.env HABILITAR_CMD_PAINEL=true).'
        : '🔒 Modo seguro ativo: botões e comandos permitidos funcionam. (Shell livre exige HABILITAR_CMD_PAINEL=true no .env).';
    }
  } catch (e) {
    console.warn('Overview:', e.message);
  }
}

async function carregarGrupos() {
  try {
    const d = await pApi('/api/painel/grupos');
    gruposCache = d.grupos || [];
    const opts = gruposCache.map(g => `<option value="${esc(g.id)}">${esc(g.nome)} (${g.membros})</option>`).join('');
    for (const id of ['uaGrupoSelect', 'msgGrupoSelect']) {
      const sel = document.getElementById(id);
      if (sel) sel.innerHTML = `<option value="">Grupo Principal</option>` + opts;
    }
  } catch (_) {}
}

async function painelAcao(acao, extra = {}) {
  try {
    const d = await pApi('/api/painel/acao', 'POST', { acao, ...extra });
    toast(d.msg || 'Feito!');
    carregarOverview();
  } catch (e) {
    toast(e.message, 'err');
  }
}

function confirmarResetRankings() {
  if (!confirm('Resetar os DOIS rankings (Mensagens e XP semanal)?')) return;
  painelAcao('resetrankings');
}

function iniciarUltimoAtoPainel() {
  const chatId = document.getElementById('uaGrupoSelect').value;
  const minutos = +document.getElementById('uaMinutos').value || 3;
  painelAcao('ultimoato', { chatId, minutos });
}

async function enviarAvisoPainel() {
  const chatId = document.getElementById('msgGrupoSelect').value;
  const texto = document.getElementById('msgRapidaTexto').value.trim();
  if (!texto) return toast('Escreva a mensagem!', 'err');
  await painelAcao('enviarmsg', { chatId, texto });
  document.getElementById('msgRapidaTexto').value = '';
}

function enviarPreviewGrupo() {
  const chatId = document.getElementById('msgGrupoSelect')?.value || '';
  painelAcao('enviarpreviewranking', { chatId });
}

function salvarAutoRanking() {
  painelAcao('rankingauto', {
    ativo: document.getElementById('rkAutoAtivo').checked,
    horaInicio: parseInt(document.getElementById('rkHoraIni').value, 10) || 8,
    horaFim: parseInt(document.getElementById('rkHoraFim').value, 10) || 23
  });
}

// ===== INSIGHTS + GRÁFICOS CANVAS =====
function prepCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, rect.width || 500);
  const h = Math.max(180, rect.height || 220);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, w, h };
}

function drawBarChart(canvasId, labels, values, cor1 = '#38bdf8', cor2 = '#7c3aed') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const { ctx, w, h } = prepCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  const pad = { l: 28, r: 10, t: 14, b: 26 };
  const max = Math.max(1, ...values);
  const bw = (w - pad.l - pad.r) / labels.length;

  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = pad.t + ((h - pad.t - pad.b) * i) / 3;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
  }

  values.forEach((v, i) => {
    const barH = ((v / max) * (h - pad.t - pad.b));
    const x = pad.l + i * bw + Math.max(1, bw * 0.16);
    const y = h - pad.b - barH;
    const width = Math.max(3, bw * 0.68);
    const g = ctx.createLinearGradient(0, y, 0, h - pad.b);
    g.addColorStop(0, v === max && max > 1 ? '#fbbf24' : cor1);
    g.addColorStop(1, cor2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, width, Math.max(2, barH), [5, 5, 0, 0]) : ctx.rect(x, y, width, Math.max(2, barH));
    ctx.fill();

    if (labels.length <= 12 || i % 2 === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], x + width / 2, h - 8);
    }
  });
}

function drawLineChart(canvasId, labels, values) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const { ctx, w, h } = prepCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  if (!values.length) return;
  const pad = { l: 34, r: 16, t: 18, b: 28 };
  const max = Math.max(1, ...values);
  const stepX = values.length > 1 ? (w - pad.l - pad.r) / (values.length - 1) : 0;

  const pts = values.map((v, i) => ({
    x: pad.l + i * stepX,
    y: h - pad.b - (v / max) * (h - pad.t - pad.b)
  }));

  const area = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
  area.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
  area.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = area;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, h - pad.b);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, h - pad.b);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();

  pts.forEach((p, i) => {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    if (labels.length <= 10 || i % 2 === 0) ctx.fillText(labels[i], p.x, h - 8);
  });
}

async function carregarInsights(periodo = periodoAtual, btnEl = null) {
  periodoAtual = periodo;
  if (btnEl) {
    document.querySelectorAll('[data-per]').forEach(b => b.classList.remove('active-per'));
    btnEl.classList.add('active-per');
  }
  try {
    const d = await pApi(`/api/painel/insights?periodo=${encodeURIComponent(periodo)}`);
    document.getElementById('insTotal').textContent = d.total.toLocaleString('pt-BR');
    document.getElementById('insUnicos').textContent = d.unicos;
    document.getElementById('insMedia').textContent = d.mediaPorHora;
    document.getElementById('insPico').textContent = `${String(d.picoHora).padStart(2, '0')}h`;
    document.getElementById('insDesde').textContent = d.iniciadoEm ? `desde ${new Date(d.iniciadoEm).toLocaleDateString('pt-BR')}` : '';

    drawBarChart('chartHoras', Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')), d.porHora);
    drawBarChart('chartDias', ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], d.porDiaSemana, '#a855f7', '#38bdf8');
    drawLineChart('chartDatas', d.porData.map(x => x.data.slice(5)), d.porData.map(x => x.qtd));

    document.getElementById('insTopLista').innerHTML = d.topAtivos.map((u, i) =>
      `<li><span><b class="user-pos">${i + 1}º</b> ${esc(u.nome)}</span><span class="num-badge">${u.qtd} msgs</span></li>`
    ).join('') || '<li class="muted">Sem dados</li>';

    document.getElementById('insSumidosLista').innerHTML = d.sumidos.map(u =>
      `<li><span>${esc(u.nome)}</span><span class="num-badge">${u.dias}d sem falar</span></li>`
    ).join('') || '<li class="muted">Sem dados</li>';
  } catch (e) {
    toast(e.message, 'err');
  }
}

// ===== XP & CONQUISTAS =====
async function carregarXpPainel() {
  try {
    const d = await pApi('/api/painel/ranking-xp');
    document.getElementById('xpSemanaTag').textContent = d.semanaAtual || '—';
    document.getElementById('xpSemanalLista').innerHTML = (d.semanal || []).map((u, i) =>
      `<li><span><b class="user-pos">${i + 1}º</b> ${esc(u.nome)} <small class="muted">(${esc(u.patente)})</small></span><span class="num-badge">${u.xpSemana} XP</span></li>`
    ).join('') || '<li class="muted">Ninguém pontuou esta semana</li>';

    document.getElementById('hallLista').innerHTML = (d.hall || []).map(t =>
      `<div class="item-box mb-sm"><div><strong>📅 Semana ${esc(t.semana)}</strong><br><small class="muted">${(t.top3 || []).map((p, i) => `${i + 1}º ${esc(p.nome)} (${p.xp} XP)`).join(' • ')}</small></div></div>`
    ).join('') || '<p class="muted">Ainda sem temporadas encerradas.</p>';
  } catch (_) {}
}

async function carregarConquistasAdmin() {
  try {
    const d = await pApi('/api/painel/conquistas-admin');
    membrosCache = d.membros || [];
    const optM = membrosCache.map(m => `<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join('');
    document.getElementById('dcMembro').innerHTML = `<option value="">Escolha o membro...</option>` + optM;
    document.getElementById('blSelect').innerHTML = `<option value="">Escolha o membro...</option>` + optM;
    document.getElementById('dcConquista').innerHTML = `<option value="">Escolha a conquista...</option>` +
      (d.conquistas || []).map(c => `<option value="${esc(c.id)}">${esc(c.nome)} (${esc(c.id)})</option>`).join('');
  } catch (_) {}
}

async function darConquistaPainel() {
  const userId = document.getElementById('dcMembro').value;
  const conquistaId = document.getElementById('dcConquista').value;
  if (!userId || !conquistaId) return toast('Selecione membro e conquista!', 'err');
  try {
    const d = await pApi('/api/painel/dar-conquista', 'POST', { userId, conquistaId });
    toast(d.msg);
    if (typeof carregarConquistas === 'function') carregarConquistas();
  } catch (e) { toast(e.message, 'err'); }
}

// ===== ESTÚDIO TEMAS =====
function aplicarTemaRanking(tema) {
  const temas = {
    cyber: { corTitulo: '#38bdf8', corSubtitulo: '#94a3b8', corNome: '#f8fafc', corMsgs: '#38bdf8', corRodape: '#64748b', corPosicao: '#38bdf8' },
    ouro: { corTitulo: '#fbbf24', corSubtitulo: '#fef3c7', corNome: '#ffffff', corMsgs: '#fbbf24', corRodape: '#d97706', corPosicao: '#f59e0b' },
    roxo: { corTitulo: '#c084fc', corSubtitulo: '#e9d5ff', corNome: '#f8fafc', corMsgs: '#e879f9', corRodape: '#9333ea', corPosicao: '#a855f7' },
    gremio: { corTitulo: '#38bdf8', corSubtitulo: '#e2e8f0', corNome: '#ffffff', corMsgs: '#7dd3fc', corRodape: '#cbd5e1', corPosicao: '#38bdf8' }
  };
  const t = temas[tema];
  if (!t) return;
  document.getElementById('rcCorTitulo').value = t.corTitulo;
  document.getElementById('rcCorSubtitulo').value = t.corSubtitulo;
  document.getElementById('rcCorNome').value = t.corNome;
  document.getElementById('rcCorMsgs').value = t.corMsgs;
  document.getElementById('rcCorRodape').value = t.corRodape;
  document.getElementById('rcCorPosicao').value = t.corPosicao;
  if (typeof salvarRankingCores === 'function') salvarRankingCores();
  toast(`Tema "${tema}" aplicado!`);
}

// ===== MODERAÇÃO =====
async function carregarModeracao() {
  try {
    const d = await pApi('/api/painel/moderacao');
    document.getElementById('swAntilink').checked = d.antilink;
    document.getElementById('swAntinsfw').checked = d.antinsfw;

    document.getElementById('advsContainer').innerHTML = (d.advs || []).map(a => `
      <div class="item-box">
        <div>
          <strong>${esc(a.nome)}</strong> <span class="bonus-tag">${a.qtd}/3</span>
          <div><small class="muted">📌 ${(a.motivos || []).map(esc).join(' | ') || 'Sem motivo registrado'}</small></div>
        </div>
        <div class="action-row">
          <button class="btn sm warn" onclick="mexerAdv('add', '${esc(a.chave)}')">+1</button>
          <button class="btn sm ghost" onclick="mexerAdv('remove', '${esc(a.chave)}')">-1</button>
          <button class="btn sm danger" onclick="mexerAdv('clear', '${esc(a.chave)}')">Zerar</button>
        </div>
      </div>
    `).join('') || '<p class="muted">✅ Nenhuma advertência ativa! Ficha limpa.</p>';

    if (!membrosCache.length) await carregarConquistasAdmin();
    document.getElementById('blLista').innerHTML = (d.blacklist || []).map(b =>
      `<li><span>${esc(b.nome)}</span><button class="btn sm ghost" onclick="removerBlacklistPainel('${esc(b.id)}')">Remover</button></li>`
    ).join('') || '<li class="muted">Blacklist vazia.</li>';
  } catch (e) { toast(e.message, 'err'); }
}

async function mexerAdv(acao, chave) {
  let motivo = '';
  if (acao === 'add') motivo = prompt('Motivo da advertência:') || 'Aplicada pelo painel';
  try {
    await pApi('/api/painel/moderacao/adv', 'POST', { acao, chave, motivo });
    toast('Advertência atualizada!');
    carregarModeracao();
    carregarOverview();
  } catch (e) { toast(e.message, 'err'); }
}

async function addBlacklistPainel() {
  const userId = document.getElementById('blSelect').value;
  if (!userId) return toast('Selecione um membro!', 'err');
  await pApi('/api/painel/moderacao/blacklist', 'POST', { acao: 'add', userId });
  toast('Adicionado à blacklist!');
  carregarModeracao();
}

async function removerBlacklistPainel(userId) {
  await pApi('/api/painel/moderacao/blacklist', 'POST', { acao: 'remove', userId });
  toast('Removido da blacklist!');
  carregarModeracao();
}

// ===== COMANDOS =====
async function carregarComandos() {
  try {
    const d = await pApi('/api/painel/comandos');
    document.getElementById('customCmdsList').innerHTML = (d.custom || []).map(c => `
      <div class="item-box">
        <div>
          <code>${esc(c.trigger)}</code> ${c.soAdmin ? '<span class="bonus-tag">ADM</span>' : ''} <small class="muted">${c.cooldown}s cooldown</small>
          <div><small class="muted">${esc(c.resposta)}</small></div>
        </div>
        <button class="btn sm danger" onclick="apagarComandoCustom('${esc(c.trigger)}')">🗑️ Excluir</button>
      </div>
    `).join('') || '<p class="muted">Nenhum comando personalizado ainda. Crie o primeiro acima!</p>';

    document.getElementById('nativosCmdsList').innerHTML = (d.nativos || []).map(n => `
      <div class="cmd-card"><code>${esc(n.cmd)}</code><small><b>${esc(n.cat)}</b> • ${esc(n.desc)}</small></div>
    `).join('');
  } catch (e) { toast(e.message, 'err'); }
}

async function salvarComandoCustom() {
  const trigger = document.getElementById('ccTrigger').value.trim();
  const resposta = document.getElementById('ccResposta').value.trim();
  const cooldown = parseInt(document.getElementById('ccCooldown').value, 10) || 5;
  const soAdmin = document.getElementById('ccAdmin').checked;
  try {
    const d = await pApi('/api/painel/comandos', 'POST', { trigger, resposta, cooldown, soAdmin, ativo: true });
    toast(d.msg);
    document.getElementById('ccTrigger').value = '';
    document.getElementById('ccResposta').value = '';
    carregarComandos();
  } catch (e) { toast(e.message, 'err'); }
}

async function apagarComandoCustom(trigger) {
  if (!confirm(`Excluir comando ${trigger}?`)) return;
  await pApi(`/api/painel/comandos/${encodeURIComponent(trigger)}`, 'DELETE');
  toast('Comando removido!');
  carregarComandos();
}

// ===== TESTADOR, LOGS & CMD =====
async function carregarPresetsTeste() {
  try {
    const arr = await pApi('/api/painel/testes-preset');
    document.getElementById('presetChips').innerHTML = (arr || []).map(t =>
      `<button class="btn sm ghost" onclick='document.getElementById("testeInput").value=${JSON.stringify(t.msg)};rodarTeste();'>${esc(t.nome)}</button>`
    ).join('');
  } catch (_) {}
}

async function rodarTeste() {
  const msg = document.getElementById('testeInput').value.trim();
  if (!msg) return;
  try {
    const d = await pApi('/api/painel/testar', 'POST', { msg });
    const icon = d.status === 'bloqueado' ? '🚫' : (d.status === 'ok' ? '✅' : '💬');
    document.getElementById('testeResultado').textContent = `${icon} [${d.origem}]\n${d.detalhe}`;
  } catch (e) {
    document.getElementById('testeResultado').textContent = 'Erro: ' + e.message;
  }
}

async function carregarLogs() {
  try {
    const cat = document.getElementById('logFiltro').value;
    const d = await pApi(`/api/painel/logs${cat ? '?cat=' + encodeURIComponent(cat) : ''}`);
    document.getElementById('logsBox').textContent = (d.linhas || []).join('\n') || '(sem logs hoje)';
  } catch (e) {
    document.getElementById('logsBox').textContent = 'Erro: ' + e.message;
  }
}

async function executarCmd(cmdBtn = null) {
  const input = document.getElementById('cmdInput');
  const comando = cmdBtn || input.value.trim();
  if (!comando) return;
  const out = document.getElementById('cmdSaida');
  out.textContent = `$ ${comando}\nExecutando...`;
  try {
    const d = await pApi('/api/painel/cmd', 'POST', { comando });
    out.textContent = `$ ${comando}\n${d.saida}`;
    if (!cmdBtn) input.value = '';
  } catch (e) {
    out.textContent = `$ ${comando}\n❌ ${e.message}`;
  }
}

// ===== BOOT INTEGRADO COM script.js =====
function bootPainel() {
  if (painelIniciado) return;
  painelIniciado = true;
  carregarOverview();
  carregarGrupos();
  carregarConquistasAdmin();
  if (timerOverview) clearInterval(timerOverview);
  timerOverview = setInterval(carregarOverview, 8000);
}

if (typeof entrarNoApp === 'function') {
  const _origEntrar = entrarNoApp;
  entrarNoApp = function () {
    _origEntrar();
    bootPainel();
  };
}

document.addEventListener('DOMContentLoaded', () => {
  const appEl = document.getElementById('appScreen');
  if (appEl && appEl.style.display !== 'none') bootPainel();
});


// ==========================================
// ESTÚDIO DE FOTOS REAL (ENGINE COM CAMADAS)
// ==========================================
let studioLayers = [];
let studioSelectedLayer = null;
let studioBgImg = null;
let studioIsDragging = false;
let studioDragOffset = { x: 0, y: 0 };

function initStudio() {
  const canvas = document.getElementById('realPhotoCanvas');
  if (!canvas) return;

  canvas.onmousedown = (e) => handleStudioPointerDown(e);
  canvas.onmousemove = (e) => handleStudioPointerMove(e);
  canvas.onmouseup = () => { studioIsDragging = false; };
  canvas.ontouchstart = (e) => { if (e.touches[0]) handleStudioPointerDown(e.touches[0]); };
  canvas.ontouchmove = (e) => { if (e.touches[0]) handleStudioPointerMove(e.touches[0]); };
  canvas.ontouchend = () => { studioIsDragging = false; };

  if (studioLayers.length === 0) {
    studioLayers = [
      { id: 1, type: 'text', text: 'OS GURI • RANKING', x: 360, y: 70, size: 36, color: '#38bdf8', stroke: '#000000', strokeWidth: 4, scale: 1, rot: 0, font: 'sans-serif' },
      { id: 2, type: 'icon', icon: '👑', x: 360, y: 150, size: 52, scale: 1, rot: 0 },
      { id: 3, type: 'text', text: 'Top 10 mais ativos do grupo', x: 360, y: 220, size: 20, color: '#ffffff', stroke: '#000000', strokeWidth: 3, scale: 1, rot: 0, font: 'sans-serif' }
    ];
  }
  renderizarStudio();
}

function trocarDimensaoStudio(dim) {
  const [w, h] = dim.split('x').map(Number);
  const canvas = document.getElementById('realPhotoCanvas');
  if (canvas && w && h) {
    canvas.width = w;
    canvas.height = h;
    renderizarStudio();
  }
}

function resetarStudioCanvas() {
  studioLayers = [];
  studioBgImg = null;
  studioSelectedLayer = null;
  document.getElementById('studioLayerProps').style.display = 'none';
  renderizarStudio();
}

function adicionarTextoStudio() {
  const novo = {
    id: Date.now(),
    type: 'text',
    text: 'Novo Texto',
    x: 200,
    y: 200,
    size: 32,
    color: '#ffffff',
    stroke: '#000000',
    strokeWidth: 3,
    scale: 1,
    rot: 0,
    font: 'sans-serif'
  };
  studioLayers.push(novo);
  selecionarCamadaStudio(novo);
  renderizarStudio();
}

function adicionarIconeStudio(icone) {
  const novo = {
    id: Date.now(),
    type: 'icon',
    icon: icone,
    x: 250,
    y: 250,
    size: 56,
    scale: 1,
    rot: 0
  };
  studioLayers.push(novo);
  selecionarCamadaStudio(novo);
  renderizarStudio();
}

function adicionarFotoLayer(input) {
  if (!input.files || !input.files[0]) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      studioLayers.push({
        id: Date.now(),
        type: 'image',
        img,
        x: 200,
        y: 200,
        w: img.width,
        h: img.height,
        scale: 0.5,
        rot: 0
      });
      renderizarStudio();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]);
}

function selecionarCamadaStudio(layer) {
  studioSelectedLayer = layer;
  const propsWrap = document.getElementById('studioLayerProps');
  if (!layer) {
    propsWrap.style.display = 'none';
    return;
  }
  propsWrap.style.display = 'block';
  document.getElementById('studioSelectedTitle').textContent = layer.type === 'text' ? 'Texto: "' + layer.text.slice(0, 15) + '"' : 'Ícone / Imagem';
  const txtWrap = document.getElementById('propTextoWrap');
  if (layer.type === 'text') {
    txtWrap.style.display = 'block';
    document.getElementById('propTextoVal').value = layer.text;
    document.getElementById('propTextoSize').value = layer.size;
    document.getElementById('valPropSize').textContent = layer.size;
    document.getElementById('propTextoColor').value = layer.color;
    document.getElementById('propTextoStroke').value = layer.stroke;
    document.getElementById('propTextoStrokeWidth').value = layer.strokeWidth;
    document.getElementById('valPropStroke').textContent = layer.strokeWidth;
  } else {
    txtWrap.style.display = 'none';
  }
  document.getElementById('propScale').value = layer.scale || 1;
  document.getElementById('valPropScale').textContent = layer.scale || 1;
  document.getElementById('propRotation').value = layer.rot || 0;
  document.getElementById('valPropRot').textContent = layer.rot || 0;
}

function excluirCamadaStudio() {
  if (!studioSelectedLayer) return;
  studioLayers = studioLayers.filter(l => l.id !== studioSelectedLayer.id);
  selecionarCamadaStudio(null);
  renderizarStudio();
}

function atualizarCamadaTexto(val) {
  if (studioSelectedLayer && studioSelectedLayer.type === 'text') {
    studioSelectedLayer.text = val;
    renderizarStudio();
  }
}

function atualizarPropTam(sz) {
  if (studioSelectedLayer && studioSelectedLayer.type === 'text') {
    studioSelectedLayer.size = Number(sz);
    document.getElementById('valPropSize').textContent = sz;
    renderizarStudio();
  }
}

function atualizarPropCor(c) {
  if (studioSelectedLayer && studioSelectedLayer.type === 'text') {
    studioSelectedLayer.color = c;
    renderizarStudio();
  }
}

function atualizarPropStroke(c) {
  if (studioSelectedLayer && studioSelectedLayer.type === 'text') {
    studioSelectedLayer.stroke = c;
    renderizarStudio();
  }
}

function atualizarPropStrokeWidth(w) {
  if (studioSelectedLayer && studioSelectedLayer.type === 'text') {
    studioSelectedLayer.strokeWidth = Number(w);
    document.getElementById('valPropStroke').textContent = w;
    renderizarStudio();
  }
}

function atualizarPropScale(sc) {
  if (studioSelectedLayer) {
    studioSelectedLayer.scale = Number(sc);
    document.getElementById('valPropScale').textContent = sc;
    renderizarStudio();
  }
}

function atualizarPropRot(r) {
  if (studioSelectedLayer) {
    studioSelectedLayer.rot = Number(r);
    document.getElementById('valPropRot').textContent = r;
    renderizarStudio();
  }
}

function handleStudioPointerDown(e) {
  const canvas = document.getElementById('realPhotoCanvas');
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (e.clientX - rect.left) * scaleX;
  const y = (e.clientY - rect.top) * scaleY;

  for (let i = studioLayers.length - 1; i >= 0; i--) {
    const l = studioLayers[i];
    const dist = Math.hypot(x - l.x, y - l.y);
    if (dist < 50) {
      selecionarCamadaStudio(l);
      studioIsDragging = true;
      studioDragOffset = { x: x - l.x, y: y - l.y };
      return;
    }
  }
  selecionarCamadaStudio(null);
}

function handleStudioPointerMove(e) {
  if (!studioIsDragging || !studioSelectedLayer) return;
  const canvas = document.getElementById('realPhotoCanvas');
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  studioSelectedLayer.x = (e.clientX - rect.left) * scaleX - studioDragOffset.x;
  studioSelectedLayer.y = (e.clientY - rect.top) * scaleY - studioDragOffset.y;
  renderizarStudio();
}

function renderizarStudio() {
  const canvas = document.getElementById('realPhotoCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // Filtros
  const br = document.getElementById('filtroBrilho')?.value || 100;
  const ct = document.getElementById('filtroContraste')?.value || 100;
  const st = document.getElementById('filtroSat')?.value || 100;
  const vg = document.getElementById('filtroVignette')?.value || 30;

  if (document.getElementById('lblBrilho')) document.getElementById('lblBrilho').textContent = br;
  if (document.getElementById('lblContraste')) document.getElementById('lblContraste').textContent = ct;
  if (document.getElementById('lblSat')) document.getElementById('lblSat').textContent = st;
  if (document.getElementById('lblVignette')) document.getElementById('lblVignette').textContent = vg;

  ctx.filter = `brightness(${br}%) contrast(${ct}%) saturate(${st}%)`;

  // Fundo
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0b1220');
  grad.addColorStop(1, '#111a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Vinheta
  if (vg > 0) {
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.7);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${vg / 100})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.filter = 'none';

  // Renderiza camadas
  studioLayers.forEach(l => {
    ctx.save();
    ctx.translate(l.x, l.y);
    if (l.rot) ctx.rotate((l.rot * Math.PI) / 180);
    if (l.scale && l.scale !== 1) ctx.scale(l.scale, l.scale);

    if (l.type === 'text') {
      ctx.font = `bold ${l.size}px ${l.font || 'sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (l.strokeWidth > 0) {
        ctx.strokeStyle = l.stroke || '#000000';
        ctx.lineWidth = l.strokeWidth;
        ctx.strokeText(l.text, 0, 0);
      }
      ctx.fillStyle = l.color || '#ffffff';
      ctx.fillText(l.text, 0, 0);
    } else if (l.type === 'icon') {
      ctx.font = `${l.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(l.icon, 0, 0);
    } else if (l.type === 'image' && l.img) {
      const iw = l.w * 0.5;
      const ih = l.h * 0.5;
      ctx.drawImage(l.img, -iw / 2, -ih / 2, iw, ih);
    }

    if (studioSelectedLayer && studioSelectedLayer.id === l.id) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-40, -30, 80, 60);
    }
    ctx.restore();
  });
}

async function salvarComoFundoRankingOficial() {
  const canvas = document.getElementById('realPhotoCanvas');
  const base64 = canvas.toDataURL('image/png');
  try {
    const res = await pApi('/api/ranking-bg', 'POST', { imageBase64: base64 });
    if (res.ok) toast('Fundo oficial do ranking atualizado com sucesso!');
  } catch (e) { toast(e.message, 'err'); }
}

async function enviarCanvasDiretoGrupo(modo = 'image') {
  const canvas = document.getElementById('realPhotoCanvas');
  const base64 = canvas.toDataURL('image/png');
  const legenda = prompt('Legenda da imagem (opcional):') || '';
  try {
    const res = await pApi('/api/painel/enviar-canvas', 'POST', { imageBase64: base64, legenda, modo });
    toast(res.msg);
  } catch (e) { toast(e.message, 'err'); }
}

function baixarImagemStudio() {
  const canvas = document.getElementById('realPhotoCanvas');
  const a = document.createElement('a');
  a.download = 'os-guri-canvas.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}

// ==========================================
// CENTRAL DE ÍCONES E TEXTOS (bot-config.json)
// ==========================================
async function carregarBotConfigPainel() {
  try {
    const cfg = await pApi('/api/painel/bot-config');
    if (cfg.sorteio) {
      document.getElementById('cfgEmojiSort').value = cfg.sorteio.emojiNormal || '🎟️';
      document.getElementById('cfgEmojiHd').value = cfg.sorteio.emojiHoraDourada || '⚡';
    }
    if (cfg.moderacao) {
      document.getElementById('cfgEmojiWarn').value = cfg.moderacao.emojiWarn || '⚠️';
      document.getElementById('cfgEmojiBan').value = cfg.moderacao.emojiBan || '🚫';
    }
    if (cfg.ranking) {
      document.getElementById('cfgMed1').value = cfg.ranking.iconeTop1 || '👑';
      document.getElementById('cfgMed2').value = cfg.ranking.iconeTop2 || '🥈';
      document.getElementById('cfgMed3').value = cfg.ranking.iconeTop3 || '🥉';
      document.getElementById('cfgMedDemais').value = cfg.ranking.iconeDemais || '⚡';
      document.getElementById('cfgTituloCanvas').value = cfg.ranking.tituloCanvas || 'OS GURI • RANKING DE ATIVIDADE';
      document.getElementById('cfgSubtituloCanvas').value = cfg.ranking.subtituloCanvas || 'Top 10 mais ativos do grupo';
    }
  } catch (_) {}
}

async function salvarBotConfigPainel() {
  const cfg = {
    sorteio: {
      emojiNormal: document.getElementById('cfgEmojiSort').value.trim() || '🎟️',
      emojiHoraDourada: document.getElementById('cfgEmojiHd').value.trim() || '⚡'
    },
    moderacao: {
      emojiWarn: document.getElementById('cfgEmojiWarn').value.trim() || '⚠️',
      emojiBan: document.getElementById('cfgEmojiBan').value.trim() || '🚫'
    },
    ranking: {
      iconeTop1: document.getElementById('cfgMed1').value.trim() || '👑',
      iconeTop2: document.getElementById('cfgMed2').value.trim() || '🥈',
      iconeTop3: document.getElementById('cfgMed3').value.trim() || '🥉',
      iconeDemais: document.getElementById('cfgMedDemais').value.trim() || '⚡',
      tituloCanvas: document.getElementById('cfgTituloCanvas').value.trim() || 'OS GURI • RANKING DE ATIVIDADE',
      subtituloCanvas: document.getElementById('cfgSubtituloCanvas').value.trim() || 'Top 10 mais ativos do grupo'
    }
  };
  try {
    const res = await pApi('/api/painel/bot-config', 'POST', cfg);
    toast(res.msg);
  } catch (e) { toast(e.message, 'err'); }
}
