import fs from 'fs';

const ARQ_XP = './xp.json';
const ARQ_HALL = './hall.json';
const COOLDOWN_XP_MS = 3000;
const cdMapa = new Map();
let cacheXp = null;
let cacheHall = null;
let sujoXp = false;
let timerXp = null;

export const PATENTES = [
    { min: 0, nome: 'Ovo Fragil' },
    { min: 25, nome: 'Cerebro Lisinho' },
    { min: 100, nome: 'Gameplay de CLT' },
    { min: 250, nome: 'Barrado no Aeroporto' },
    { min: 500, nome: 'Escola dos Guri' },
    { min: 900, nome: 'Suspeito de Lycans' },
    { min: 1500, nome: 'Sobrevivente da Reaper' },
    { min: 2300, nome: 'Motorista de Rondonia' },
    { min: 3500, nome: 'Nao Tilta' },
    { min: 5000, nome: 'Lenda dos Guri' }
];

function dataSP(offsetDias = 0) {
    const dt = new Date(Date.now() + offsetDias * 86400000);
    return dt.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

export function chaveSemanaSP() {
    const p = dataSP(0).split('-');
    const d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
    const dia = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dia);
    const ini = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const sem = Math.ceil((((d - ini) / 86400000) + 1) / 7);
    return d.getUTCFullYear() + '-W' + String(sem).padStart(2, '0');
}

function escrever(arq, obj) {
    const tmp = arq + '.tmp.' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
    try { fs.renameSync(tmp, arq); }
    catch (_) {
        fs.copyFileSync(tmp, arq);
        try { fs.unlinkSync(tmp); } catch (_2) {}
    }
}

export function carregarHall() {
    if (cacheHall) return cacheHall;
    try {
        if (fs.existsSync(ARQ_HALL)) {
            const p = JSON.parse(fs.readFileSync(ARQ_HALL, 'utf8'));
            if (p && Array.isArray(p.temporadas)) { cacheHall = p; return cacheHall; }
        }
    } catch (_) {}
    cacheHall = { temporadas: [] };
    escrever(ARQ_HALL, cacheHall);
    return cacheHall;
}

export function carregarXp(lerRankingFn) {
    if (cacheXp) return cacheXp;
    try {
        if (fs.existsSync(ARQ_XP)) {
            const p = JSON.parse(fs.readFileSync(ARQ_XP, 'utf8'));
            if (p && p.usuarios) { cacheXp = p; return cacheXp; }
        }
    } catch (_) {}
    const usuarios = {};
    try {
        const rk = lerRankingFn ? lerRankingFn() : { usuarios: {} };
        for (const [id, u] of Object.entries(rk.usuarios || {})) {
            const m = Number((u && u.mensagens) || 0);
            usuarios[id] = {
                id, nome: (u && u.nome) || 'Membro',
                xpSemana: 0, xpTotal: m, msgsTotal: m,
                ultimoDia: '', ofensiva: 0
            };
        }
    } catch (_) {}
    cacheXp = { semanaAtual: chaveSemanaSP(), usuarios };
    escrever(ARQ_XP, cacheXp);
    return cacheXp;
}

export function flushXp() {
    if (timerXp) { clearTimeout(timerXp); timerXp = null; }
    if (!sujoXp || !cacheXp) return;
    try { escrever(ARQ_XP, cacheXp); sujoXp = false; } catch (_) {}
}

function agendarFlush() {
    if (timerXp) return;
    timerXp = setTimeout(() => { timerXp = null; flushXp(); }, 10000);
    if (timerXp.unref) timerXp.unref();
}

export function obterPatente(xpTotal) {
    const val = Number(xpTotal || 0);
    let atual = PATENTES[0];
    let proxima = null;
    for (let i = 0; i < PATENTES.length; i++) {
        if (val >= PATENTES[i].min) {
            atual = PATENTES[i];
            proxima = PATENTES[i + 1] || null;
        }
    }
    return { atual, proxima };
}

export function registrarXpMsg(chatId, userId, nome, baseMsg, horaDourada, lerRankingFn, semAntiFlood = false) {
    const d = carregarXp(lerRankingFn);
    if (!d.usuarios[userId]) {
        d.usuarios[userId] = {
            id: userId, nome: nome || 'Membro',
            xpSemana: 0, xpTotal: 0, msgsTotal: 0,
            ultimoDia: '', ofensiva: 0
        };
    }
    const u = d.usuarios[userId];
    if (nome) u.nome = nome;
    u.msgsTotal += 1;
 u.msgsSemana = (u.msgsSemana || 0) + 1;

    const hoje = dataSP(0);
    const ontem = dataSP(-1);
    const primeiraDoDia = u.ultimoDia !== hoje;
    let ganho = 0;

    if (primeiraDoDia) {
        u.ofensiva = (u.ultimoDia === ontem) ? (u.ofensiva || 0) + 1 : 1;
        u.ultimoDia = hoje;
        ganho += 5;
        if (u.ofensiva >= 3) ganho += 3;
    }

    const agora = Date.now();
    const k = chatId + '_' + userId;
    const ult = cdMapa.get(k) || 0;
    if (semAntiFlood || primeiraDoDia || agora - ult >= COOLDOWN_XP_MS) {
        if (!semAntiFlood) cdMapa.set(k, agora);
        const ehMidia = Boolean(baseMsg && (
            baseMsg.imageMessage || baseMsg.videoMessage
            || baseMsg.audioMessage || baseMsg.stickerMessage || baseMsg.lottieStickerMessage
        ));
        const base = ehMidia ? 2 : 1;
        ganho += horaDourada ? base * 2 : base;
    }

    if (ganho > 0) {
        u.xpSemana += ganho;
        u.xpTotal += ganho;
    }
    sujoXp = true;
    agendarFlush();
    return ganho;
}

export function listaRankingSemanal(lerRankingFn) {
    const d = carregarXp(lerRankingFn);
    return Object.values(d.usuarios || {})
        .filter(u => (u.xpSemana || 0) > 0)
        .sort((a, b) => (b.xpSemana || 0) - (a.xpSemana || 0))
        .map(u => {
            const p = obterPatente(u.xpTotal);
            return {
                id: u.id,
                nome: (u.nome || 'Membro').slice(0, 18) + ' • ' + p.atual.nome + ' • ' + (u.msgsSemana || 0) + ' msgs',
                mensagens: u.xpSemana || 0
            };
        });
}

export function fecharSemana(lerRankingFn, forcar = false) {
    const d = carregarXp(lerRankingFn);
    const atual = chaveSemanaSP();
    if (!forcar && d.semanaAtual === atual) return null;

    const top3 = Object.values(d.usuarios || {})
        .filter(u => (u.xpSemana || 0) > 0)
        .sort((a, b) => (b.xpSemana || 0) - (a.xpSemana || 0))
        .slice(0, 3)
        .map(u => ({ id: u.id, nome: u.nome || 'Membro', xp: u.xpSemana || 0 }));

    const semanaEnc = d.semanaAtual;
    if (top3.length > 0) {
        const h = carregarHall();
        h.temporadas.push({ semana: semanaEnc, encerradaEm: dataSP(0), top3 });
        escrever(ARQ_HALL, h);
    }

    for (const u of Object.values(d.usuarios || {})) { u.xpSemana = 0; u.msgsSemana = 0; }
    d.semanaAtual = atual;
    escrever(ARQ_XP, d);
    sujoXp = false;

    if (top3.length === 0) return null;
    const med = ['🥇', '🥈', '🥉'];
    let txt = '🏆 *FIM DA TEMPORADA (' + semanaEnc + ')!* 🏆\n\n';
    txt += '*Novos nomes no Hall da Fama:*\n';
    const mencoes = [];
    top3.forEach((p, i) => {
        txt += med[i] + ' @' + p.id.split('@')[0] + ' (' + p.nome + ') — *' + p.xp + ' XP*\n';
        mencoes.push(p.id);
    });
    txt += '\n_Placar semanal zerado! Nova temporada (' + atual + ') valendo agora!_';
    return { text: txt, mentions: mencoes };
}

export function formatarHall() {
    const h = carregarHall();
    if (!h.temporadas.length) {
        return '🏆 *HALL DA FAMA*\n\nAinda nao fechou nenhuma semana! A primeira termina na proxima segunda-feira.';
    }
    const med = ['🥇', '🥈', '🥉'];
    let txt = '🏆 *HALL DA FAMA • OS GURI* 🏆\n\n';
    h.temporadas.slice(-8).reverse().forEach(t => {
        txt += '📅 *Semana ' + t.semana + '*\n';
        t.top3.forEach((p, i) => {
            txt += med[i] + ' ' + p.nome + ' — ' + p.xp + ' XP\n';
        });
        txt += '\n';
    });
    return txt.trim();
}

export function formatarXpUsuario(userId, nomePadrao, lerRankingFn) {
    const d = carregarXp(lerRankingFn);
    const u = d.usuarios[userId];
    const xpSem = u ? (u.xpSemana || 0) : 0;
    const xpTot = u ? (u.xpTotal || 0) : 0;
    const ofen = u ? (u.ofensiva || 0) : 0;
    const nome = (u && u.nome) || nomePadrao || 'Membro';
    const pat = obterPatente(xpTot);
    const prox = pat.proxima
        ? 'Faltam *' + (pat.proxima.min - xpTot) + ' XP* para *' + pat.proxima.nome + '*'
        : 'Patente maxima alcancada!';
    return '⭐ *XP DE @' + userId.split('@')[0] + '* (' + nome + ')\n\n'
        + '• *Patente:* ' + pat.atual.nome + '\n'
        + '• *XP da Semana:* ' + xpSem + ' XP\n'
        + '• *XP Historico:* ' + xpTot + ' XP\n'
        + '• *Ofensiva:* ' + ofen + ' dia(s) seguido(s)\n'
        + '• ' + prox + '\n\n'
        + '_Texto: 1 XP | Midia/audio/fig: 2 XP | 1a msg do dia: +5 XP (anti-flood 3s)_';
}

export function iniciarSemana(lerRankingFn) {
 const d = carregarXp(lerRankingFn);
 const atual = chaveSemanaSP();
 for (const u of Object.values(d.usuarios || {})) {
 u.xpSemana = 0;
 u.msgsSemana = 0;
 }
 d.semanaAtual = atual;
 escrever(ARQ_XP, d);
 sujoXp = false;
 const linhas = [
 '🚀 NOVA SEMANA DO RANKING INICIADA! 🚀',
 '',
 'Temporada ' + atual + ' valendo agora!',
 'Todo mundo do zero — Top 3 vai pro Hall da Fama!',
 '',
 '• Texto: 1 XP | Midia/audio/fig: 2 XP',
 '• 1a msg do dia: +5 XP (anti-flood 3s)',
 '• Use !ranking, !xp e !campeoes!'
 ];
 return { text: linhas.join(String.fromCharCode(10)) };
}

export function resetarXpUsuario(idsAlvo, lerRankingFn) {
    const xp = carregarXp(lerRankingFn);
    const lista = Array.isArray(idsAlvo) ? idsAlvo : [idsAlvo];
    const normSet = new Set(lista.map(id => (id || '').replace(/:\d+(?=@)/, '')).filter(Boolean));
    let removeu = false;
    for (const key of Object.keys(xp.usuarios || {})) {
        const kNorm = key.replace(/:\d+(?=@)/, '');
        const uId = xp.usuarios[key]?.id ? xp.usuarios[key].id.replace(/:\d+(?=@)/, '') : '';
        if (normSet.has(kNorm) || (uId && normSet.has(uId))) {
            delete xp.usuarios[key];
            removeu = true;
        }
    }
    if (removeu) {
        sujoXp = true;
        flushXp();
    }
    return removeu;
}

export function alterarXpUsuario(userId, delta, nomePadrao, lerRankingFn) {
    const xp = carregarXp(lerRankingFn);
    const idNorm = (userId || '').replace(/:\d+(?=@)/, '');
    if (!idNorm) return { deltaAplicado: 0, novoXpTotal: 0 };
    let chave = Object.keys(xp.usuarios || {}).find(k => k.replace(/:\d+(?=@)/, '') === idNorm) || idNorm;
    if (!xp.usuarios[chave]) {
        xp.usuarios[chave] = {
            id: chave, nome: nomePadrao || 'Membro',
            xpSemana: 0, xpTotal: 0, msgsTotal: 0, ultimoDia: '', ofensiva: 0, msgsSemana: 0
        };
    }
    const u = xp.usuarios[chave];
    if (nomePadrao && nomePadrao !== 'Participante') u.nome = nomePadrao;
    const d = Number(delta) || 0;
    let aplicado = d;
    if (d < 0) {
        const atualTot = Number(u.xpTotal || 0);
        const perda = Math.min(atualTot, Math.abs(d));
        u.xpTotal = Math.max(0, atualTot - perda);
        u.xpSemana = Math.max(0, Number(u.xpSemana || 0) - perda);
        aplicado = -perda;
    } else if (d > 0) {
        u.xpTotal = Number(u.xpTotal || 0) + d;
        u.xpSemana = Number(u.xpSemana || 0) + d;
    }
    sujoXp = true;
    flushXp();
    return { deltaAplicado: aplicado, novoXpTotal: u.xpTotal };
}
