let senhaSalva = localStorage.getItem('painel_senha') || '';
let participantesAtuais = [];
let urnaEmbaralhada = [];
let ultimosGanhadores = [];
let ultimoVideoBlob = null;
let ultimoVideoUrl = null;
let somAtivo = true;
let girando = false;
let atualizando = false;
let pollingTimer = null;
let anguloAtual = 0;
let particulasConfete = [];
let cacheRodaCanvas = null;

const PALETA = ['#0284c7', '#7c3aed', '#059669', '#d97706', '#e11d48', '#2563eb', '#9333ea', '#0d9488'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cryptoRandomInt(max) {
  if (max <= 1) return 0;
  const array = new Uint32Array(1);
  const limit = Math.floor(0xFFFFFFFF / max) * max;
  let val;
  do {
    window.crypto.getRandomValues(array);
    val = array[0];
  } while (val >= limit);
  return val % max;
}

function cryptoRandomFloat() {
  const array = new Uint32Array(1);
  window.crypto.getRandomValues(array);
  return array[0] / (0xFFFFFFFF + 1);
}

function fisherYatesCrypto(lista) {
  const arr = [...lista];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let audioCtx = null;
let ultimoSomTick = 0;

function tocarSom(tipo) {
  if (!somAtivo) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    if (tipo === 'tick') {
      const agora = performance.now();
      if (agora - ultimoSomTick < 45) return;
      ultimoSomTick = agora;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.03);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.03);
    } else if (tipo === 'win') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.12);
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.24);
      osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime + 0.36);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.85);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.85);
    }
  } catch (e) {}
}

function alternarSom() {
  somAtivo = !somAtivo;
  document.getElementById('btnSom').innerText = somAtivo ? '🔊' : '🔇';
}

function montarUrna(participantes) {
  const tickets = [];
  participantes.forEach(p => {
    const qtdTickets = p.peso === 3 ? 3 : (p.peso === 2 ? 2 : 1);
    for (let i = 0; i < qtdTickets; i++) {
      tickets.push(p);
    }
  });
  return fisherYatesCrypto(tickets);
}

function gerarCacheRoda() {
  const off = document.createElement('canvas');
  off.width = 480;
  off.height = 480;
  const ctx = off.getContext('2d');
  const cx = 240;
  const cy = 240;
  const raio = 195;

  const fatias = urnaEmbaralhada.length > 0 ? urnaEmbaralhada : [{ nome: 'Aguardando...', peso: 1 }];
  const totalFatias = fatias.length;
  const arc = (2 * Math.PI) / totalFatias;

  for (let i = 0; i < totalFatias; i++) {
    const anguloInicio = i * arc;
    const anguloFim = anguloInicio + arc;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raio, anguloInicio, anguloFim);
    ctx.closePath();

    ctx.fillStyle = PALETA[i % PALETA.length];
    ctx.fill();
    ctx.lineWidth = totalFatias > 40 ? 0.5 : 1.5;
    ctx.strokeStyle = '#080c16';
    ctx.stroke();

    if (totalFatias <= 70) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(anguloInicio + arc / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      const fontSize = totalFatias > 32 ? 10 : totalFatias > 18 ? 12 : 14;
      ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
      const prefixo = fatias[i].peso === 3 ? '🥇 ' : (fatias[i].peso === 2 ? '⚡ ' : '');
      const label = prefixo + String(fatias[i].nome || 'Participante').slice(0, 15);
      ctx.fillText(label, raio - 14, 4);
      ctx.restore();
    }
  }

  ctx.beginPath();
  ctx.arc(cx, cy, raio + 3, 0, 2 * Math.PI);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.stroke();

  cacheRodaCanvas = off;
}

function desenharRoleta(vencedoresBanner = null) {
  const canvas = document.getElementById('wheelCanvas');
  if (!canvas) return;
  if (canvas.width !== 480) {
    canvas.width = 480;
    canvas.height = 480;
  }
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const cx = W / 2;
  const cy = H / 2 + 12;
  const raio = 195;

  ctx.fillStyle = '#080c16';
  ctx.fillRect(0, 0, W, H);

  const titulo = document.getElementById('titulo').value.trim();
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(titulo ? `SORTEIO: ${titulo.toUpperCase()}` : 'SORTEIO OFICIAL • OS GURI', cx, 26);

  if (!cacheRodaCanvas) gerarCacheRoda();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(anguloAtual);
  ctx.drawImage(cacheRodaCanvas, -240, -240);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, 2 * Math.PI);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RNG', cx, cy + 4);

  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - raio - 14);
  ctx.lineTo(cx + 14, cy - raio - 14);
  ctx.lineTo(cx, cy - raio + 12);
  ctx.closePath();
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#080c16';
  ctx.stroke();

  particulasConfete.forEach(p => {
    ctx.fillStyle = p.cor;
    ctx.fillRect(p.x, p.y, p.tam, p.tam);
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.25;
  });

  if (vencedoresBanner && vencedoresBanner.length > 0) {
    const linhas = vencedoresBanner.length;
    const linhaAltura = linhas > 6 ? 20 : 24;
    const boxAltura = 46 + linhas * linhaAltura;
    const boxY = Math.max(40, H - boxAltura - 12);

    ctx.fillStyle = 'rgba(6, 9, 19, 0.92)';
    ctx.fillRect(22, boxY, W - 44, boxAltura);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(22, boxY, W - 44, boxAltura);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`🎉 RESULTADO OFICIAL (${linhas} GANHADOR${linhas > 1 ? 'ES' : ''}) 🎉`, cx, boxY + 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${linhas > 6 ? 14 : 16}px system-ui, sans-serif`;
    vencedoresBanner.forEach((g, idx) => {
      const bonus = g.peso === 3 ? ' 🥇' : (g.peso === 2 ? ' ⚡' : '');
      ctx.fillText(`${idx + 1}º ${g.nome}${bonus} (+${g.numeroMascarado})`, cx, boxY + 48 + idx * linhaAltura);
    });
  }
}

function dispararConfetesCanvas() {
  const cores = ['#fbbf24', '#38bdf8', '#a855f7', '#10b981', '#f43f5e'];
  particulasConfete = [];
  for (let i = 0; i < 80; i++) {
    particulasConfete.push({
      x: 240,
      y: 230,
      vx: (cryptoRandomFloat() - 0.5) * 12,
      vy: (cryptoRandomFloat() - 0.8) * 12,
      tam: 5 + cryptoRandomFloat() * 5,
      cor: cores[cryptoRandomInt(cores.length)]
    });
  }
}

async function api(url, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json', 'x-senha': senhaSalva } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (res.status === 401) {
    localStorage.removeItem('painel_senha');
    location.reload();
  }
  return res;
}

async function fazerLogin() {
  const input = document.getElementById('senhaInput').value;
  const erroEl = document.getElementById('loginErro');
  erroEl.innerText = '';
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: input })
    });
    if (res.ok) {
      senhaSalva = input;
      localStorage.setItem('painel_senha', input);
      entrarNoApp();
    } else {
      const data = await res.json().catch(() => ({}));
      erroEl.innerText = data.erro || 'Senha incorreta!';
    }
  } catch (e) {
    erroEl.innerText = 'Falha de conexão com o painel.';
  }
}

function entrarNoApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appScreen').style.display = 'block';
  atualizar();
  if (pollingTimer) clearInterval(pollingTimer);
  pollingTimer = setInterval(atualizar, 3000);
}

async function atualizarRanking() {
  try {
    const res = await api('/api/ranking');
    if (!res.ok) return;
    const rk = await res.json();
    const ul = document.getElementById('rankingLista');
    const status = document.getElementById('rankingStatus');
    if (!ul) return;
    if (rk.totalUsuarios === 0) {
      ul.innerHTML = '<li style="justify-content:center;color:#94a3b8;">Nenhuma mensagem contabilizada ainda.</li>';
    } else {
      ul.innerHTML = rk.top.map(u =>
        `<li>
          <span><b class="user-pos">#${Number(u.posicao)}</b> ${escapeHtml(u.nome)}</span>
          <span class="num-badge">${Number(u.mensagens)} msgs</span>
        </li>`
      ).join('');
    }
    if (status) {
      status.innerText = rk.ativo
        ? `🟢 Ativo • ${String(rk.horaInicio).padStart(2, '0')}:00–${String(rk.horaFim).padStart(2, '0')}:30 • ${rk.totalUsuarios} membros`
        : `🔴 Pausado • ${rk.totalUsuarios} membros`;
    }
  } catch (e) {}
}

async function carregarConquistas() {
  try {
    const res = await api('/api/conquistas');
    if (!res.ok) return;
    const data = await res.json();
    const ul = document.getElementById('conquistasLista');
    if (!ul) return;
    if (!data.top || data.top.length === 0) {
      ul.innerHTML = '<li style="justify-content:center;color:#94a3b8;">Nenhuma conquista ainda.</li>';
      return;
    }
    ul.innerHTML = data.top.map((u, idx) =>
      `<li>
        <span><b class="user-pos">#${idx + 1}</b> ${escapeHtml(u.nome)}</span>
        <span class="num-badge">${Number(u.total)} conquistas</span>
      </li>`
    ).join('');
  } catch (e) {}
}

async function atualizar() {
  if (girando || atualizando) return;
  atualizando = true;
  try {
    const res = await api('/api/dados');
    if (!res.ok) return;
    const dados = await res.json();

    const mudouLista = JSON.stringify(dados.participantes) !== JSON.stringify(participantesAtuais);
    participantesAtuais = Array.isArray(dados.participantes) ? dados.participantes : [];

    if (mudouLista) {
      urnaEmbaralhada = montarUrna(participantesAtuais);
      gerarCacheRoda();
      desenharRoleta();
    }

    document.getElementById('total').innerText = participantesAtuais.length;
    document.getElementById('totalTickets').innerText = urnaEmbaralhada.length;

    const grupoBadge = document.getElementById('grupoBadge');
    if (dados.grupoConectado) {
      grupoBadge.className = 'chip linked';
      grupoBadge.innerText = '✅ Grupo Vinculado';
    } else {
      grupoBadge.className = 'chip secondary';
      grupoBadge.innerText = '⚠️ Mande !abrir no grupo';
    }

    const badge = document.getElementById('statusBadge');
    if (!dados.aberto) {
      badge.className = 'status-pill off';
      badge.innerText = '🔴 Fila Fechada';
    } else if (dados.silencioso) {
      badge.className = 'status-pill stealth';
      badge.innerText = '🤫 Silencioso';
    } else {
      badge.className = 'status-pill on';
      badge.innerText = '🟢 Fila Aberta';
    }

    const ul = document.getElementById('lista');
    ul.innerHTML = participantesAtuais.map((p, i) =>
      `<li>
        <span>
          <b class="user-pos">#${i + 1}</b> ${escapeHtml(p.nome)}
          ${p.peso === 3 ? '<span class="bonus-tag" style="background:rgba(251,191,36,.25);color:#fbbf24;border-color:#fbbf24;">🥇 3x</span>' : (p.peso === 2 ? '<span class="bonus-tag">⚡ 2x</span>' : '')}
        </span>
        <span class="num-badge">+${escapeHtml(p.numeroMascarado)}</span>
      </li>`
    ).join('');

    await atualizarRanking();

    const conquistasBox = document.getElementById('conquistasBox');
    if (conquistasBox && conquistasBox.open) {
      await carregarConquistas();
    }
  } catch (e) {
    console.warn('Erro ao atualizar painel:', e);
  } finally {
    atualizando = false;
  }
}

async function mudarStatus(aberto, silencioso) {
  try {
    const res = await api('/api/status', 'POST', { aberto, silencioso });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return alert(data.erro || 'Erro ao alterar status');
    atualizar();
  } catch (e) {
    alert('Erro de rede ao alterar status.');
  }
}

function selecionarMimeTypeGravacao() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidatos = [
    'video/webm;codecs=vp8',
    'video/webm;codecs=vp9',
    'video/webm',
    'video/mp4'
  ];
  for (const tipo of candidatos) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(tipo)) {
      return tipo;
    }
  }
  return '';
}

async function girarRoleta() {
  const qtdInput = document.getElementById('qtd');
  const qtd = Math.max(1, Math.min(20, parseInt(qtdInput.value, 10) || 1));
  qtdInput.value = qtd;

  if (participantesAtuais.length < qtd) return alert('Participantes insuficientes na fila!');
  if (girando) return;

  girando = true;
  ultimoVideoBlob = null;
  if (ultimoVideoUrl) {
    URL.revokeObjectURL(ultimoVideoUrl);
    ultimoVideoUrl = null;
  }
  document.getElementById('btnSortear').disabled = true;
  document.getElementById('postActions').style.display = 'none';
  particulasConfete = [];

  const titulo = document.getElementById('titulo').value.trim();
  let dadosServidor;
  try {
    const resGiro = await api('/api/iniciar-giro', 'POST', { titulo, qtd });
    dadosServidor = await resGiro.json().catch(() => ({}));
    if (!resGiro.ok || !dadosServidor.ok || !Array.isArray(dadosServidor.urnaEmbaralhada)) {
      throw new Error(dadosServidor.erro || 'Falha ao registrar início do giro no servidor.');
    }
  } catch (e) {
    girando = false;
    document.getElementById('btnSortear').disabled = false;
    alert(e.message || 'Erro de conexão ao iniciar o giro.');
    return;
  }

  urnaEmbaralhada = dadosServidor.urnaEmbaralhada;
  const indiceAlvo = dadosServidor.indiceAlvo;
  const ganhadoresServidor = dadosServidor.ganhadores;
  gerarCacheRoda();

  const canvas = document.getElementById('wheelCanvas');
  let recorder = null;
  const chunks = [];
  let stopResolve = null;
  const gravacaoPronta = new Promise((resolve) => { stopResolve = resolve; });

  try {
    const mime = selecionarMimeTypeGravacao();
    if (mime !== null && typeof canvas.captureStream === 'function') {
      const stream = canvas.captureStream(24);
      const opcoes = mime ? { mimeType: mime, videoBitsPerSecond: 1200000 } : { videoBitsPerSecond: 1200000 };
      try {
        recorder = new MediaRecorder(stream, opcoes);
      } catch (_) {
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      }
      recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        if (chunks.length > 0) {
          const tipoFinal = (recorder && recorder.mimeType) || mime || 'video/webm';
          ultimoVideoBlob = new Blob(chunks, { type: tipoFinal });
          ultimoVideoUrl = URL.createObjectURL(ultimoVideoBlob);
          const btnDown = document.getElementById('btnDownloadVideo');
          btnDown.href = ultimoVideoUrl;
          btnDown.download = tipoFinal.includes('mp4') ? 'sorteio-os-guri.mp4' : 'sorteio-os-guri.webm';
        }
        document.getElementById('recBadge').style.display = 'none';
        if (stopResolve) stopResolve();
      };
      recorder.onerror = () => { if (stopResolve) stopResolve(); };
      recorder.start(200);
      document.getElementById('recBadge').style.display = 'block';
    } else {
      if (stopResolve) stopResolve();
    }
  } catch (e) {
    console.warn('Gravação indisponível:', e);
    document.getElementById('recBadge').style.display = 'none';
    if (stopResolve) stopResolve();
  }

  // Calcula angulo exato para parar DENTRO da fatia sorteada pelo servidor (HMAC-SHA256)
  const totalFatias = urnaEmbaralhada.length;
  const arc = (2 * Math.PI) / totalFatias;
  const offsetDentro = 0.2 + cryptoRandomFloat() * 0.6;
  const anguloInicial = anguloAtual;
  const normBase = ((anguloInicial % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const targetMod = ((-Math.PI / 2 - (indiceAlvo + offsetDentro) * arc) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const deltaMod = ((targetMod - normBase) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const voltasExtras = 8 + cryptoRandomInt(5);
  const anguloAlvo = anguloInicial + voltasExtras * 2 * Math.PI + deltaMod;

  const duracao = 5500;
  const inicio = performance.now();
  let ultimoIndiceFatia = -1;

  function animar(agora) {
    const decorrido = agora - inicio;
    const progresso = Math.min(decorrido / duracao, 1);
    const ease = 1 - Math.pow(1 - progresso, 4);
    anguloAtual = anguloInicial + (anguloAlvo - anguloInicial) * ease;

    const anguloRelativo = ((-Math.PI / 2 - anguloAtual) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const indiceAtual = Math.floor(anguloRelativo / arc) % totalFatias;

    if (indiceAtual !== ultimoIndiceFatia) {
      ultimoIndiceFatia = indiceAtual;
      tocarSom('tick');
    }

    desenharRoleta();

    if (progresso < 1) {
      requestAnimationFrame(animar);
    } else {
      ultimosGanhadores = ganhadoresServidor;
      tocarSom('win');
      dispararConfetesCanvas();

      const fimFesta = performance.now() + 2200;
      async function animarFesta(t) {
        desenharRoleta(ultimosGanhadores);
        if (t < fimFesta) {
          requestAnimationFrame(animarFesta);
        } else {
          if (recorder && recorder.state === 'recording') {
            try { recorder.requestData(); } catch (_) {}
            recorder.stop();
            await gravacaoPronta;
          } else {
            document.getElementById('recBadge').style.display = 'none';
          }
          girando = false;
          document.getElementById('btnSortear').disabled = false;
          document.getElementById('postActions').style.display = 'grid';
          if (!ultimoVideoBlob || ultimoVideoBlob.size < 1024) {
            alert('⚠️ Aviso: o navegador não conseguiu gravar o vídeo. O resultado ainda pode ser enviado em texto (ou use Chrome no PC/Android).');
          }
        }
      }
      requestAnimationFrame(animarFesta);
    }
  }

  requestAnimationFrame(animar);
}

function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Falha ao ler o vídeo gravado.'));
    reader.readAsDataURL(blob);
  });
}

async function enviarGrupo() {
  const btn = document.querySelector('.btn-whatsapp');
  const textoOriginal = btn.innerText;
  btn.disabled = true;
  btn.innerText = '⏳ Enviando vídeo e prova SHA-256...';

  try {
    const titulo = document.getElementById('titulo').value;
    const removerGanhadores = document.getElementById('chkRemover').checked;
    const videoBase64 = (ultimoVideoBlob && ultimoVideoBlob.size >= 1024) ? await blobParaBase64(ultimoVideoBlob) : null;

    const res = await api('/api/anunciar', 'POST', {
      ganhadores: ultimosGanhadores,
      titulo,
      removerGanhadores,
      videoBase64
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      if (data.videoEnviado) {
        const mb = ((data.tamanhoVideoBytes || 0) / 1024 / 1024).toFixed(2);
        alert(`✅ Vídeo MP4 (${mb} MB) + resultado + prova SHA-256 enviados no grupo!`);
      } else {
        alert(`⚠️ Resultado enviado em TEXTO, mas o vídeo falhou!\nMotivo: ${data.motivoVideo || 'desconhecido'}\nBaixe pelo botão e mande manualmente.`);
      }
      atualizar();
    } else {
      alert(data.erro || 'Erro ao enviar no grupo.');
    }
  } catch (e) {
    alert('Erro ao publicar no grupo: ' + (e.message || 'falha de rede'));
  } finally {
    btn.disabled = false;
    btn.innerText = textoOriginal;
  }
}
async function limparLista() {
  if (!confirm('Zerar todos os participantes da fila?')) return;
  try {
    await api('/api/limpar', 'POST');
    particulasConfete = [];
    ultimoVideoBlob = null;
    if (ultimoVideoUrl) {
      URL.revokeObjectURL(ultimoVideoUrl);
      ultimoVideoUrl = null;
    }
    document.getElementById('postActions').style.display = 'none';
    atualizar();
  } catch (e) {
    alert('Erro ao limpar lista.');
  }
}

const rankingCoresCampos = {
  corTitulo: 'rcCorTitulo',
  corSubtitulo: 'rcCorSubtitulo',
  corNome: 'rcCorNome',
  corMsgs: 'rcCorMsgs',
  corRodape: 'rcCorRodape',
  corPosicao: 'rcCorPosicao'
};

let _previewRankingBlobUrl = null;
let _rankingCoresDebounce = null;

async function atualizarPreviewRankingCores() {
  const img = document.getElementById('rankingCoresPreview');
  if (!img) return;
  try {
    const res = await fetch('/api/ranking-preview?t=' + Date.now(), {
      headers: { 'x-senha': senhaSalva },
      cache: 'no-store'
    });
    if (!res.ok) { console.warn('Preview falhou:', res.status); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    img.src = url;
    if (_previewRankingBlobUrl) URL.revokeObjectURL(_previewRankingBlobUrl);
    _previewRankingBlobUrl = url;
  } catch (e) { console.warn('Erro preview:', e); }
}

function agendarPreviewRankingCores() {
  clearTimeout(_rankingCoresDebounce);
  _rankingCoresDebounce = setTimeout(atualizarPreviewRankingCores, 250);
}

async function carregarRankingCores() {
  try {
    const res = await api('/api/ranking-config');
    if (!res.ok) return;
    const cfg = await res.json();
    for (const [key, id] of Object.entries(rankingCoresCampos)) {
      const el = document.getElementById(id);
      if (el && cfg[key]) el.value = cfg[key];
    }
    atualizarPreviewRankingCores();
  } catch (e) {}
}

function coletarRankingCores() {
  const cfg = {};
  for (const [key, id] of Object.entries(rankingCoresCampos)) {
    const el = document.getElementById(id);
    if (el) cfg[key] = el.value;
  }
  return cfg;
}

async function salvarRankingCores() {
  try {
    const res = await api('/api/ranking-config', 'POST', coletarRankingCores());
    if (res.ok) { alert('✅ Cores salvas!'); atualizarPreviewRankingCores(); }
    else alert('❌ Erro ao salvar cores.');
  } catch (e) {
    alert('❌ Erro de rede ao salvar cores.');
  }
}

async function resetarRankingCores() {
  if (!confirm('Restaurar as cores padrão?')) return;
  try {
    const res = await api('/api/ranking-config/reset', 'POST');
    if (res.ok) { alert('✅ Cores padrão restauradas!'); carregarRankingCores(); }
    else alert('❌ Erro ao resetar.');
  } catch (e) {
    alert('❌ Erro de rede ao resetar.');
  }
}

function carregarPreviewRankingBg() {
  const img = document.getElementById('rankingBgPreview');
  if (!img) return;
  img.onload = () => { img.style.display = 'inline-block'; };
  img.onerror = () => { img.style.display = 'none'; };
  img.src = '/api/ranking-bg?t=' + Date.now();
}

async function salvarRankingBg() {
  const input = document.getElementById('rankingBgInput');
  if (!input || !input.files || !input.files.length) return alert('Selecione uma imagem primeiro.');
  const file = input.files[0];
  if (file.size > 8 * 1024 * 1024) return alert('Imagem muito grande (máx 8MB).');
  const reader = new FileReader();
  reader.onloadend = async () => {
    try {
      const res = await api('/api/ranking-bg', 'POST', { imageBase64: reader.result });
      if (res.ok) {
        alert('✅ Imagem de fundo salva!');
        carregarPreviewRankingBg();
        atualizarPreviewRankingCores();
      } else {
        const d = await res.json().catch(() => ({}));
        alert('❌ Erro: ' + (d.erro || 'falha'));
      }
    } catch (e) {
      alert('❌ Erro de rede ao enviar imagem.');
    }
  };
  reader.readAsDataURL(file);
}

async function removerRankingBg() {
  if (!confirm('Remover a imagem de fundo? O gradiente padrão volta.')) return;
  try {
    const res = await api('/api/ranking-bg', 'DELETE');
    if (res.ok) {
      alert('✅ Imagem removida.');
      carregarPreviewRankingBg();
      atualizarPreviewRankingCores();
    }
  } catch (e) {
    alert('❌ Erro de rede ao remover imagem.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  for (const id of Object.values(rankingCoresCampos)) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', agendarPreviewRankingCores);
      el.addEventListener('change', agendarPreviewRankingCores);
    }
  }

  const btnPrev = document.getElementById('btnAtualizarPreviewCores');
  if (btnPrev) btnPrev.onclick = (e) => { e.preventDefault(); atualizarPreviewRankingCores(); };

  const btnSalvar = document.getElementById('btnSalvarCores');
  if (btnSalvar) btnSalvar.addEventListener('click', salvarRankingCores);

  const btnReset = document.getElementById('btnResetCores');
  if (btnReset) btnReset.addEventListener('click', resetarRankingCores);

  const btnBranco = document.getElementById('btnTextoBranco');
  if (btnBranco) btnBranco.addEventListener('click', () => {
    const mapa = { rcCorTitulo: '#38bdf8', rcCorSubtitulo: '#cbd5e1', rcCorNome: '#ffffff', rcCorMsgs: '#38bdf8', rcCorRodape: '#cbd5e1', rcCorPosicao: '#38bdf8' };
    for (const [id, cor] of Object.entries(mapa)) { const el = document.getElementById(id); if (el) el.value = cor; }
    agendarPreviewRankingCores();
  });

  const btnEscuro = document.getElementById('btnTextoEscuro');
  if (btnEscuro) btnEscuro.addEventListener('click', () => {
    const mapa = { rcCorTitulo: '#0369a1', rcCorSubtitulo: '#334155', rcCorNome: '#0b1220', rcCorMsgs: '#0369a1', rcCorRodape: '#334155', rcCorPosicao: '#0369a1' };
    for (const [id, cor] of Object.entries(mapa)) { const el = document.getElementById(id); if (el) el.value = cor; }
    agendarPreviewRankingCores();
  });

  const box = document.getElementById('rankingCoresBox');
  if (box) box.addEventListener('toggle', () => {
    if (box.open) { carregarRankingCores(); atualizarPreviewRankingCores(); }
  });

  const btnSalvarBg = document.getElementById('btnSalvarRankingBg');
  if (btnSalvarBg) btnSalvarBg.addEventListener('click', salvarRankingBg);

  const btnRemoverBg = document.getElementById('btnRemoverRankingBg');
  if (btnRemoverBg) btnRemoverBg.addEventListener('click', removerRankingBg);

  const boxBg = document.getElementById('rankingBgBox');
  if (boxBg) boxBg.addEventListener('toggle', () => { if (boxBg.open) carregarPreviewRankingBg(); });

  const conquistasBox = document.getElementById('conquistasBox');
  if (conquistasBox) conquistasBox.addEventListener('toggle', () => { if (conquistasBox.open) carregarConquistas(); });

  if (senhaSalva) entrarNoApp();
});
