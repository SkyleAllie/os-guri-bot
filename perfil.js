import { resolverJidReal } from './jid.js';
import { createCanvas, Image } from '@napi-rs/canvas';
const BADGES = {
primeira_msg: { lbl: '1A', cor: '#38bdf8' },
'100_msgs': { lbl: '100', cor: '#22d3ee' },
'500_msgs': { lbl: '500', cor: '#a855f7' },
'1000_msgs': { lbl: '1K', cor: '#f59e0b' },
tagarela_2000: { lbl: '2K', cor: '#f43f5e' },
top3: { lbl: 'T3', cor: '#d97706' },
top1: { lbl: 'T1', cor: '#fbbf24' },
sortudo: { lbl: 'WIN', cor: '#10b981' },
participante: { lbl: 'TIK', cor: '#60a5fa' },
madrugador: { lbl: 'LUA', cor: '#818cf8' },
ativo_7dias: { lbl: '7D', cor: '#34d399' },
seq_3dias: { lbl: '3D', cor: '#fb923c' },
adv: { lbl: 'ADV', cor: '#ef4444' },
artista_fig: { lbl: 'FIG', cor: '#e879f9' },
velocista: { lbl: 'VLC', cor: '#facc15' },
sobrevivente: { lbl: '2/3', cor: '#f43f5e' },
na_trave: { lbl: '11o', cor: '#fb923c' },
derrubou_rei: { lbl: 'REI', cor: '#fbbf24' },
endoidou_prof: { lbl: 'PRO', cor: '#38bdf8' },
gameplay_clt: { lbl: 'CLT', cor: '#10b981' },
cacador_patos: { lbl: 'PAT', cor: '#facc15' },
pato_lendario: { lbl: 'REI', cor: '#f59e0b' },
mestre_missoes: { lbl: '4/4', cor: '#a855f7' }
};
function comTimeout(p, ms) {
return Promise.race([
p,
new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))
]);
}
async function baixarFoto(sock, jid) {
if (!sock || !jid) return null;
try {
const url = await comTimeout(sock.profilePictureUrl(jid, 'image'), 4000);
if (!url) return null;
const ctrl = new AbortController();
const t = setTimeout(() => ctrl.abort(), 4000);
try {
const r = await fetch(url, { signal: ctrl.signal });
if (!r.ok) return null;
return Buffer.from(await r.arrayBuffer());
} finally { clearTimeout(t); }
} catch (_) { return null; }
}
async function resolverPessoa(sock, chatId, alvo, partId, msg, rk, conq) {
const pegarLocal = (id) => {
if (!id) return '';
const n1 = rk.usuarios && rk.usuarios[id] && rk.usuarios[id].nome;
if (n1 && n1 !== 'Participante') return n1;
const n2 = conq.usuarios && conq.usuarios[id] && conq.usuarios[id].nome;
if (n2 && n2 !== 'Participante') return n2;
return '';
};
let nome = pegarLocal(alvo);
let jidFoto = alvo;
if (!nome && sock && chatId.endsWith('@g.us')) {
try {
const meta = await comTimeout(sock.groupMetadata(chatId), 3000);
const parts = (meta && meta.participants) || [];
const p = parts.find(x => x.id === alvo || x.lid === alvo);
if (p) {
const ph = p.phoneNumber || (p.id && p.id.endsWith('@s.whatsapp.net') ? p.id : '');
if (ph) { jidFoto = ph; nome = pegarLocal(ph); }
if (!nome) nome = p.notify || p.name || '';
}
} catch (_) {}
}
if (!nome && alvo === partId && msg.pushName) nome = msg.pushName;
if (!nome) nome = String(alvo || 'Membro').split('@')[0];
return { nome: String(nome).trim().slice(0, 22) || 'Membro', jidFoto };
}
function drawCover(ctx, img, W, H) {
const iw = img.width || W;
const ih = img.height || H;
const scale = Math.max(W / iw, H / ih);
const dw = iw * scale;
const dh = ih * scale;
ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
}
function desenharFundo(ctx, W, H, bgBuf, posRk) {
let usouBg = false;
if (bgBuf) {
try {
const img = new Image();
img.src = bgBuf;
drawCover(ctx, img, W, H);
const sc = ctx.createLinearGradient(0, 0, W, H);
sc.addColorStop(0, 'rgba(8, 12, 24, 0.60)');
sc.addColorStop(1, 'rgba(12, 18, 34, 0.78)');
ctx.fillStyle = sc;
ctx.fillRect(0, 0, W, H);
usouBg = true;
} catch (_) {}
}
if (!usouBg) {
const g = ctx.createLinearGradient(0, 0, W, H);
if (posRk === 1) {
g.addColorStop(0, '#422006');
g.addColorStop(0.55, '#78350f');
g.addColorStop(1, '#1c1917');
} else {
g.addColorStop(0, '#0c2d48');
g.addColorStop(0.55, '#1e1b4b');
g.addColorStop(1, '#090d1a');
}
ctx.fillStyle = g;
ctx.fillRect(0, 0, W, H);
}
const polys = [
[[220, 0], [520, 0], [340, 260]],
[[520, 0], [860, 0], [720, 220]],
[[340, 260], [720, 220], [580, 480]],
[[640, 240], [860, 140], [860, 480]]
];
polys.forEach((pts, i) => {
ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.025)';
ctx.beginPath();
ctx.moveTo(pts[0][0], pts[0][1]);
ctx.lineTo(pts[1][0], pts[1][1]);
ctx.lineTo(pts[2][0], pts[2][1]);
ctx.closePath();
ctx.fill();
});
}

export function gerarCardPerfil(st) {
    const W = 860, H = 480;
    const cv = createCanvas(W, H);
    const ctx = cv.getContext('2d');
    const accent = st.posRk === 1 ? '#fbbf24'
        : st.posRk === 2 ? '#e2e8f0'
        : st.posRk === 3 ? '#f59e0b' : '#38bdf8';

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 28);
    ctx.clip();

    desenharFundo(ctx, W, H, st.bgBuf, st.posRk);

    ctx.fillStyle = 'rgba(8, 12, 22, 0.62)';
    ctx.fillRect(0, 0, 224, H);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(224, 0, 2, H);

    const avX = 34, avY = 42, avS = 156;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(avX, avY, avS, avS, 28);
    ctx.clip();
    let okFoto = false;
    if (st.avatarBuf) {
        try {
            const img = new Image();
            img.src = st.avatarBuf;
            ctx.drawImage(img, avX, avY, avS, avS);
            okFoto = true;
        } catch (_) {}
    }
    if (!okFoto) {
        const ag = ctx.createLinearGradient(avX, avY, avX + avS, avY + avS);
        ag.addColorStop(0, '#1e293b');
        ag.addColorStop(1, '#334155');
        ctx.fillStyle = ag;
        ctx.fillRect(avX, avY, avS, avS);
        ctx.fillStyle = accent;
        ctx.font = 'bold 72px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((st.nome[0] || '?').toUpperCase(), avX + avS / 2, avY + 104);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(avX, avY, avS, avS, 28);
    ctx.lineWidth = 4;
    ctx.strokeStyle = accent;
    ctx.stroke();

    ctx.fillStyle = st.posRk === 1 ? 'rgba(251, 191, 36, 0.25)' : 'rgba(99, 102, 241, 0.35)';
    ctx.beginPath();
    ctx.roundRect(34, 214, 156, 42, 14);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = st.posRk === 1 ? 'rgba(251, 191, 36, 0.6)' : 'rgba(129, 140, 248, 0.55)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(st.mensagens + ' msgs sem.', 112, 242);

    const corAdv = st.advs >= 2 ? '#fb7185' : st.advs === 1 ? '#fbbf24' : '#34d399';
    const sideStats = [
        { lbl: 'MENSAGENS', val: String(st.mensagens), cor: '#f8fafc', y: 294 },
        { lbl: 'DIAS ATIVOS', val: st.diasAtivos + ' dia(s)', cor: '#38bdf8', y: 356 },
        { lbl: 'ADVERTENCIAS', val: st.advs + ' / 3', cor: corAdv, y: 418 }
    ];
    sideStats.forEach(s => {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(s.lbl, 112, s.y);
        ctx.fillStyle = s.cor;
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(s.val, 112, s.y + 28);
    });

    ctx.fillStyle = 'rgba(8, 12, 22, 0.52)';
    ctx.beginPath();
    ctx.roundRect(252, 36, 112, 34, 12);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('LVL ' + st.lvl, 308, 59);

    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 8;
    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(st.posRk > 0 ? '#' + st.posRk : '#—', 826, 70);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(st.nome, 252, 120, 500);
    ctx.shadowBlur = 0;

    ctx.fillStyle = accent;
    ctx.font = 'bold 18px sans-serif';
    const proxTxt = st.proxNome ? '  •  Proximo: ' + st.proxNome : '  •  Patente maxima!';
    ctx.fillText(st.patenteNome + proxTxt, 252, 152, 570);

    const bx = 252, by = 178, bw = 574, bh = 42;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.fill();

    const pct = Math.max(0.04, Math.min(1, st.progresso));
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.clip();
    const bgBar = ctx.createLinearGradient(bx, by, bx + bw, by);
    if (st.posRk === 1) {
        bgBar.addColorStop(0, '#f59e0b');
        bgBar.addColorStop(1, '#fde047');
    } else {
        bgBar.addColorStop(0, '#38bdf8');
        bgBar.addColorStop(0.55, '#818cf8');
        bgBar.addColorStop(1, '#c084fc');
    }
    ctx.fillStyle = bgBar;
    ctx.fillRect(bx, by, Math.round(bw * pct), bh);
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(st.barLabel, bx + bw / 2, by + 27);
    ctx.shadowBlur = 0;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Total acumulado: ' + st.msgsTotal + ' msgs', 252, 246);
    if (st.tagVip) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('🏷️ ' + st.tagVip, 252, 266);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = st.ofensiva >= 3 ? '#fbbf24' : '#e2e8f0';
    ctx.fillText('Ofensiva: ' + st.ofensiva + ' dia(s)', 826, 246);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(252, 264, 574, 1.5);

    ctx.fillStyle = 'rgba(8, 12, 22, 0.56)';
    ctx.beginPath();
    ctx.roundRect(252, 282, 574, 96, 18);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CONQUISTAS DESBLOQUEADAS', 270, 306);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(st.conqIds.length + ' / ' + st.maxConq, 808, 306);

    const maxSlots = 8;
    for (let i = 0; i < maxSlots; i++) {
        const cx = 294 + i * 68;
        const cy = 345;
        const id = st.conqIds[i];
        if (id) {
            const info = BADGES[id] || { lbl: 'OK', cor: accent };
            ctx.fillStyle = info.cor;
            ctx.beginPath();
            ctx.arc(cx, cy, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
            ctx.textAlign = 'center';
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText(info.lbl, cx, cy + 4);
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.beginPath();
            ctx.arc(cx, cy, 18, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.fillStyle = 'rgba(8, 12, 22, 0.56)';
    ctx.beginPath();
    ctx.roundRect(252, 398, 574, 46, 14);
    ctx.fill();
    ctx.fillStyle = st.inscrito ? '#34d399' : '#64748b';
    ctx.beginPath();
    ctx.arc(276, 421, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(st.sorteioTexto, 294, 426, 514);

    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(1, 1, W - 2, H - 2, 28);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();

    return cv.toBuffer('image/png');
}

export async function executarPerfil(msg, chatId, partId, deps) {
    const ctxInfo = deps.extrairContextInfo(msg);
    const mencao = ctxInfo && ctxInfo.mentionedJid && ctxInfo.mentionedJid[0];
    const rawAlvo = mencao || (ctxInfo && ctxInfo.participant) || partId;
 const alvo = await resolverJidReal(deps.sock, chatId, rawAlvo);

    const rk = deps.lerRanking();
    const conq = deps.lerConquistas();
    const seg = deps.lerSeguranca();
    const dados = deps.lerDados();
    const xpDb = deps.carregarXp(deps.lerRanking);

    const ordenados = Object.values(rk.usuarios || {})
        .sort((a, b) => (b.mensagens || 0) - (a.mensagens || 0));
    const posRk = ordenados.findIndex(u => u.id === alvo) + 1;
    const regRk = rk.usuarios && rk.usuarios[alvo];
    const uXp = xpDb.usuarios && xpDb.usuarios[alvo];

    const msgsSemana = regRk ? (regRk.mensagens || 0) : 0;
    const msgsHist = (rk.historico && rk.historico[alvo]) || 0;
    const msgsXpLegado = uXp ? (uXp.msgsTotal || 0) : 0;
    const msgsTotal = Math.max(msgsSemana, msgsHist, msgsXpLegado);
    const ofensiva = (rk.ofensivas && rk.ofensivas[alvo] && rk.ofensivas[alvo].dias) || (uXp ? (uXp.ofensiva || 0) : 0);

    const pat = deps.obterPatente(msgsTotal);
    const lvl = Math.max(1, deps.PATENTES.findIndex(p => p.nome === pat.atual.nome) + 1);
    let progresso = 1;
    let barLabel = 'MAX • ' + msgsTotal + ' msgs';
    if (pat.proxima) {
        const span = Math.max(1, pat.proxima.min - pat.atual.min);
        const feito = Math.max(0, msgsTotal - pat.atual.min);
        progresso = feito / span;
        const pct = Math.min(100, Math.round(progresso * 100));
        barLabel = msgsTotal + ' / ' + pat.proxima.min + ' msgs  (' + pct + '%)';
    }

    const conqIds = (conq.usuarios && conq.usuarios[alvo] && conq.usuarios[alvo].conquistas) || [];
    const diasAtivos = (conq.dias && conq.dias[alvo] && conq.dias[alvo].length) || 0;
    const rawAdv = seg.advertencias && seg.advertencias[chatId + '_' + alvo];
    const advs = typeof rawAdv === 'number' ? rawAdv : Number((rawAdv && rawAdv.qtd) || 0);
    const maxConqAtivas = deps.CONQUISTAS.filter(k => !k.desativada).length;

    const listaS = deps.calcularParticipantesComPeso(dados);
    const regS = listaS.find(p => p.id === alvo);
    const tagVip = typeof deps.obterTagUsuarioEco === 'function' ? deps.obterTagUsuarioEco(alvo) : '';
    const sorteioTexto = regS
        ? 'Sorteio: Inscrito (' + regS.peso + 'x tickets • ' + regS.mensagens + ' msgs na rodada)'
        : 'Sorteio: Nao inscrito no ciclo atual';

    try {
        const info = await resolverPessoa(deps.sock, chatId, alvo, partId, msg, rk, conq);
        const avatarBuf = await baixarFoto(deps.sock, info.jidFoto);
        const bgBuf = deps.obterBufferRankingBg();
        const imgBuf = gerarCardPerfil({
            nome: info.nome, posRk, lvl,
            patenteNome: pat.atual.nome,
            proxNome: pat.proxima ? pat.proxima.nome : '',
            msgsTotal, ofensiva, progresso, barLabel, tagVip,
            mensagens: msgsSemana,
            diasAtivos, advs, conqIds,
            maxConq: Math.max(maxConqAtivas, conqIds.length),
            inscrito: Boolean(regS), sorteioTexto,
            avatarBuf, bgBuf
        });
        await deps.enviarSeguro(chatId, {
            image: imgBuf,
            mimetype: 'image/png',
            caption: '🪪 PERFIL DE @' + alvo.split('@')[0] + ' • ' + pat.atual.nome,
            mentions: [rawAlvo]
        });
    } catch (e) {
        deps.registrarLog('ERRO', 'Erro no !perfil v2: ' + e.message);
        await deps.enviarSeguro(chatId, { text: 'Erro ao gerar !perfil: ' + e.message });
    }
}
