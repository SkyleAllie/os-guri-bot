import fs from 'fs';
import path from 'path';

const ANALYTICS_FILE = './analytics.json';
const TIMEZONE_BR = 'America/Sao_Paulo';
const DEBOUNCE_MS = 30000;
const DIAS_RETENCAO = 365;
const MAX_EVENTOS = 50000;

let cacheAnalytics = null;
let analyticsDirty = false;
let flushTimer = null;

function obterPartesBR(ts) {
    const dt = new Date(ts);
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: TIMEZONE_BR,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'short',
        hour12: false
    });
    const parts = {};
    for (const p of fmt.formatToParts(dt)) {
        parts[p.type] = p.value;
    }
    const mapaDias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hora = parseInt(parts.hour, 10) % 24;
    const diaSemana = mapaDias[parts.weekday] ?? dt.getDay();
    const data = `${parts.year}-${parts.month}-${parts.day}`;
    return { hora, diaSemana, data };
}

function escreverAtomico(arquivo, dados) {
    const abs = path.resolve(arquivo);
    const tmp = `${abs}.tmp.${process.pid}`;
    const conteudo = JSON.stringify(dados);
    fs.writeFileSync(tmp, conteudo, 'utf8');
    try {
        fs.renameSync(tmp, abs);
    } catch (e) {
        fs.copyFileSync(tmp, abs);
        try { fs.unlinkSync(tmp); } catch (_) {}
    }
}

function carregarAnalytics() {
    if (cacheAnalytics) return cacheAnalytics;

    const candidatos = [ANALYTICS_FILE, `${ANALYTICS_FILE}.bak`];
    for (const arq of candidatos) {
        if (!fs.existsSync(arq)) continue;
        try {
            const parsed = JSON.parse(fs.readFileSync(arq, 'utf8'));
            if (parsed && Array.isArray(parsed.mensagens)) {
                cacheAnalytics = {
                    mensagens: parsed.mensagens,
                    iniciadoEm: parsed.iniciadoEm || new Date().toISOString(),
                    marcosNotificados: parsed.marcosNotificados || {}
                };
                return cacheAnalytics;
            }
        } catch (e) {
            console.error(`[ANALYTICS] Falha ao ler ${arq}:`, e.message);
        }
    }

    cacheAnalytics = { mensagens: [], iniciadoEm: new Date().toISOString() };
    try {
        escreverAtomico(ANALYTICS_FILE, cacheAnalytics);
    } catch (e) {
        console.error('[ANALYTICS] Erro ao inicializar arquivo:', e.message);
    }
    return cacheAnalytics;
}

export function flushAnalytics() {
    if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
    }
    if (!analyticsDirty || !cacheAnalytics) return;

    try {
        if (fs.existsSync(ANALYTICS_FILE)) {
            try { fs.copyFileSync(ANALYTICS_FILE, `${ANALYTICS_FILE}.bak`); } catch (_) {}
        }
        escreverAtomico(ANALYTICS_FILE, cacheAnalytics);
        analyticsDirty = false;
    } catch (e) {
        console.error('[ANALYTICS] Erro ao salvar em lote:', e.message);
    }
}

function agendarFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
        flushTimer = null;
        flushAnalytics();
    }, DEBOUNCE_MS);
    if (typeof flushTimer.unref === 'function') {
        flushTimer.unref();
    }
}


export function verificarMarcoInsights10k(chatId) {
    const dados = carregarAnalytics();
    const agora = Date.now();
    const hojeBR = obterPartesBR(agora).data;
    const inicioHojeMs = new Date(`${hojeBR}T00:00:00-03:00`).getTime();
    const inicioSemanaMs = agora - (7 * 24 * 60 * 60 * 1000);

    const msgsChat = (dados.mensagens || []).filter(m => m.chatId === chatId);
    const msgsHoje = msgsChat.filter(m => m.timestamp >= inicioHojeMs);
    const msgsSemana = msgsChat.filter(m => m.timestamp >= inicioSemanaMs);

    if (!dados.marcosNotificados || typeof dados.marcosNotificados !== 'object') {
        dados.marcosNotificados = {};
    }

    const eventosMarco = [];
    const calcTop3 = (lista) => {
        const map = {};
        for (const m of lista) {
            if (!m.usuarioId) continue;
            map[m.usuarioId] = (map[m.usuarioId] || 0) + 1;
        }
        return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, qtd]) => ({ id, qtd }));
    };

    // 1. Verifica marco de 10k no período HOJE (reseta a chave por data)
    if (msgsHoje.length >= 10000) {
        const chaveHoje = `${chatId}_hoje_${hojeBR}`;
        const marcoH = Math.floor(msgsHoje.length / 10000) * 10000;
        const ultH = Number(dados.marcosNotificados[chaveHoje] || 0);
        if (marcoH > ultH) {
            dados.marcosNotificados[chaveHoje] = marcoH;
            eventosMarco.push({ periodo: 'HOJE', marco: marcoH, total: msgsHoje.length, top3: calcTop3(msgsHoje) });
        }
    }

    // 2. Verifica marco de 10k no período SEMANAL (últimos 7 dias)
    if (msgsSemana.length >= 10000) {
        const chaveSem = `${chatId}_semana`;
        const marcoS = Math.floor(msgsSemana.length / 10000) * 10000;
        const ultS = Number(dados.marcosNotificados[chaveSem] || 0);
        if (marcoS > ultS) {
            dados.marcosNotificados[chaveSem] = marcoS;
            eventosMarco.push({ periodo: 'SEMANAL (7 DIAS)', marco: marcoS, total: msgsSemana.length, top3: calcTop3(msgsSemana) });
        }
    }

    if (eventosMarco.length > 0) {
        analyticsDirty = true;
        agendarFlush();
        return eventosMarco;
    }
    return null;
}

export function registrarMensagem(chatId, usuarioId, timestamp) {
    if (!chatId || !usuarioId) return;

    const dados = carregarAnalytics();
    const tsNum = Number(timestamp);
    const tsValido = Number.isFinite(tsNum) && tsNum > 0 ? tsNum : Date.now();
    const { hora, diaSemana, data } = obterPartesBR(tsValido);

    dados.mensagens.push({
        chatId,
        usuarioId,
        timestamp: tsValido,
        hora,
        diaSemana,
        data
    });

    const limite = Date.now() - (DIAS_RETENCAO * 24 * 60 * 60 * 1000);
    if (dados.mensagens.length > MAX_EVENTOS || dados.mensagens[0]?.timestamp < limite) {
        dados.mensagens = dados.mensagens.filter(m => m.timestamp > limite);
        if (dados.mensagens.length > MAX_EVENTOS) {
            dados.mensagens = dados.mensagens.slice(-MAX_EVENTOS);
        }
    }

    analyticsDirty = true;
    agendarFlush();
}

export function obterUltimaAtividadePorChat(chatId) {
    const dados = carregarAnalytics();
    const mapa = {};
    for (const m of dados.mensagens) {
        if (m.chatId !== chatId || !m.usuarioId) continue;
        if (!mapa[m.usuarioId] || m.timestamp > mapa[m.usuarioId]) {
            mapa[m.usuarioId] = m.timestamp;
        }
    }
    return mapa;
}

export function gerarInsights(chatId, periodo = 'semana', nomesPorId = {}) {
    const dados = carregarAnalytics();
    const agora = Date.now();
    let diasFiltro;

    switch (periodo) {
        case 'hoje': diasFiltro = 1; break;
        case 'mes': diasFiltro = 30; break;
        case 'ano': diasFiltro = 365; break;
        default: diasFiltro = 7;
    }

    const hojeBR = obterPartesBR(agora).data;
    const inicioHojeMs = new Date(`${hojeBR}T00:00:00-03:00`).getTime();
    const limite = (periodo === 'hoje' && Number.isFinite(inicioHojeMs))
        ? inicioHojeMs
        : agora - (diasFiltro * 24 * 60 * 60 * 1000);
    const msgs = dados.mensagens.filter(m =>
        m.chatId === chatId && m.timestamp > limite
    );

    if (msgs.length === 0) {
        return `📊 *INSIGHTS (${periodo.toUpperCase()})*\n\nNenhuma mensagem registrada neste período.`;
    }

    const total = msgs.length;

    const horas = {};
    msgs.forEach(m => {
        const h = Number.isInteger(m.hora) ? m.hora : obterPartesBR(m.timestamp).hora;
        horas[h] = (horas[h] || 0) + 1;
    });
    const topHoras = Object.entries(horas)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([h, qtd]) => `${String(h).padStart(2, '0')}h (${qtd} msgs)`)
        .join(', ');

    const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const diasCount = {};
    msgs.forEach(m => {
        const d = Number.isInteger(m.diaSemana) ? m.diaSemana : obterPartesBR(m.timestamp).diaSemana;
        diasCount[d] = (diasCount[d] || 0) + 1;
    });
    const topDia = Object.entries(diasCount)
        .sort((a, b) => b[1] - a[1])[0];

    const usuarios = {};
    msgs.forEach(m => {
        if (!m.usuarioId) return;
        usuarios[m.usuarioId] = (usuarios[m.usuarioId] || 0) + 1;
    });
    const topUsers = Object.entries(usuarios)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([uid, qtd], i) => {
            const nome = nomesPorId[uid]?.nome || uid.split('@')[0];
            return `${i + 1}º ${nome}: ${qtd} msgs`;
        })
        .join('\n');

    const inicioRef = Math.max(limite, new Date(dados.iniciadoEm).getTime() || limite);
    const horasDecorridas = Math.max(1, (agora - inicioRef) / (60 * 60 * 1000));
    const mediaPorHora = (total / horasDecorridas).toFixed(1);

    return `📊 *INSIGHTS DO GRUPO (${periodo.toUpperCase()})* 📊

📈 *Total:* ${total} mensagens
⏰ *Picos de atividade:* ${topHoras}
📅 *Dia mais ativo:* ${dias[topDia[0]]} (${topDia[1]} msgs)
💬 *Média:* ${mediaPorHora} msgs/hora

👥 *TOP 5 ATIVOS:*
${topUsers}

_Bot coletando dados desde: ${new Date(dados.iniciadoEm).toLocaleDateString('pt-BR', { timeZone: TIMEZONE_BR })}_`;
}
