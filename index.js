let reconnectAttempts = 0;
import qrcode from 'qrcode-terminal';
import { registrarMensagem, gerarInsights } from './analytics.js';
process.on("unhandledRejection", (err) => { console.error("[ERRO FATAL]", err); process.exit(1); });

// Wrapper seguro para evitar bug de rename no Android/Termux
async function safeAuthState(dir) {
    const { state, saveCreds } = await useMultiFileAuthState(dir);
    
    // Sobrescreve saveCreds com versão segura
    const originalSave = saveCreds;
    const safeSave = async () => {
        try {
            await originalSave();
        } catch (e) {
            if (e.code === 'ENOENT' && e.syscall === 'rename') {
                console.log('[AUTH] Fallback: Usando copy+delete para salvar credenciais');
                // Tenta salvar manualmente se o rename falhar
                const fs = await import('fs');
                const path = await import('path');
                const tmpFile = path.join(dir, 'creds.json.tmp');
                const finalFile = path.join(dir, 'creds.json');
                if (fs.existsSync(tmpFile)) {
                    fs.copyFileSync(tmpFile, finalFile);
                    fs.unlinkSync(tmpFile);
                }
            } else {
                throw e;
            }
        }
    };
    
    return { state, saveCreds: safeSave };
}

import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import pino from 'pino';
import express from 'express';
import fs from 'fs';
import { exec } from 'child_process';
import crypto from 'crypto';
import { createCanvas, Image } from '@napi-rs/canvas';
import 'dotenv/config';

const ARQUIVO_DB = './sorteio.json';
const ARQUIVO_RANKING = './ranking.json';
const ARQUIVO_SEGURANCA = './seguranca.json';
const ARQUIVO_RANKING_BG = './ranking-bg.png';
const ARQUIVO_RANKING_CONFIG = './ranking-config.json';
const ARQUIVO_CONQUISTAS = './conquistas.json';

const CONQUISTAS = [
    { id: 'primeira_msg', nome: '🐣 Se chocou', desc: 'Manda a primeira mensagem no grupo' },
    { id: '100_msgs', nome: '💬 Gurizinho', desc: 'Manda 100 mensagens' },
    { id: '500_msgs', nome: '🗣️ Guri', desc: 'Manda 500 mensagens' },
    { id: '1000_msgs', nome: '📢 Gurizão', desc: 'Manda 1000 mensagens' },
    { id: 'top3', nome: '🥉 Desocupado', desc: 'Entra no Top 3 do ranking' },
    { id: 'top1', nome: '👑 Mamador de Túnel', desc: 'Fica em 1º no ranking' },
    { id: 'sortudo', nome: '🍀 Apostou na Blaze', desc: 'Ganha um sorteio' },
    { id: 'participante', nome: '🎟️ Raridade k k k k', desc: 'Entra em um sorteio' },
    { id: 'madrugador', nome: '🌙 Vagabundo.', desc: 'Manda mensagem entre 00h e 05h' },
    { id: 'ativo_7dias', nome: '📅 Guri do Grêmio Vambora', desc: 'Manda mensagem em 7 dias diferentes' },
    { id: 'adv', nome: '⚠️ Irresponsável', desc: 'Toma uma advertência' }
];

function lerConquistas() {
    if (!fs.existsSync(ARQUIVO_CONQUISTAS)) {
        fs.writeFileSync(ARQUIVO_CONQUISTAS, JSON.stringify({ usuarios: {}, dias: {} }, null, 2));
    }
    try {
        const c = JSON.parse(fs.readFileSync(ARQUIVO_CONQUISTAS, 'utf8'));
        if (!c.usuarios) c.usuarios = {};
        if (!c.dias) c.dias = {};
        return c;
    } catch (e) {
        return { usuarios: {}, dias: {} };
    }
}

function salvarConquistas(c) {
    escreverJsonSeguro(ARQUIVO_CONQUISTAS, c);
}

function darConquista(c, userId, conquistaId) {
    if (!c.usuarios[userId]) c.usuarios[userId] = { conquistas: [] };
    if (!c.usuarios[userId].conquistas.includes(conquistaId)) {
        c.usuarios[userId].conquistas.push(conquistaId);
        return true;
    }
    return false;
}

function verificarConquistasMensagem(userId, nome, totalMsgs, horaAtual) {
    const c = lerConquistas();
    if (!c.usuarios[userId]) c.usuarios[userId] = { conquistas: [] };
    c.usuarios[userId].nome = nome || c.usuarios[userId].nome || 'Participante';
    const novas = [];

    if (totalMsgs === 1 && darConquista(c, userId, 'primeira_msg')) novas.push('primeira_msg');
    if (totalMsgs >= 100 && darConquista(c, userId, '100_msgs')) novas.push('100_msgs');
    if (totalMsgs >= 500 && darConquista(c, userId, '500_msgs')) novas.push('500_msgs');
    if (totalMsgs >= 1000 && darConquista(c, userId, '1000_msgs')) novas.push('1000_msgs');
    if (horaAtual >= 0 && horaAtual < 5 && darConquista(c, userId, 'madrugador')) novas.push('madrugador');

    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    if (!c.dias[userId]) c.dias[userId] = [];
    if (!c.dias[userId].includes(hoje)) {
        c.dias[userId].push(hoje);
        if (c.dias[userId].length >= 7 && darConquista(c, userId, 'ativo_7dias')) novas.push('ativo_7dias');
    }

    salvarConquistas(c);
    return novas;
}

function verificarConquistasRanking() {
    const rk = lerRanking();
    const lista = Object.values(rk.usuarios || {}).sort((a, b) => b.mensagens - a.mensagens);
    const c = lerConquistas();
    const novas = {};
    if (lista[0]) {
        if (darConquista(c, lista[0].id, 'top1')) novas[lista[0].id] = ['top1'];
    }
    lista.slice(0, 3).forEach(p => {
        if (darConquista(c, p.id, 'top3')) {
            if (!novas[p.id]) novas[p.id] = [];
            novas[p.id].push('top3');
        }
    });
    salvarConquistas(c);
    return novas;
}

const RANKING_CORES_PADRAO = {
    fundoInicio: '#0b1220',
    fundoFim: '#111a2e',
    corTitulo: '#38bdf8',
    corSubtitulo: '#94a3b8',
    corNome: '#f8fafc',
    corMsgs: '#38bdf8',
    corPosicao: '#38bdf8',
    corPosicaoTop1: '#fbbf24',
    corPosicaoTop2: '#cbd5e1',
    corPosicaoTop3: '#d97706',
    corRodape: '#64748b',
    corCard: 'rgba(255, 255, 255, 0.04)',
    corCardTop3: 'rgba(251, 191, 36, 0.08)',
    corBordaTop1: '#fbbf24',
    corBordaTop2: '#cbd5e1',
    corBordaTop3: '#d97706',
    corBordaNormal: '#38bdf8',
    fonteTitulo: 22,
    fonteSubtitulo: 16,
    fonteNome: 20,
    fonteMsgs: 22,
    fontePosicao: 28,
    fonteRodape: 14,
    largura: 720,
    altura: 880,
    alturaLinha: 68
};

function lerRankingConfig() {
    if (!fs.existsSync(ARQUIVO_RANKING_CONFIG)) {
        fs.writeFileSync(ARQUIVO_RANKING_CONFIG, JSON.stringify(RANKING_CORES_PADRAO, null, 2));
        return { ...RANKING_CORES_PADRAO };
    }
    try {
        const cfg = JSON.parse(fs.readFileSync(ARQUIVO_RANKING_CONFIG, 'utf8'));
        return { ...RANKING_CORES_PADRAO, ...cfg };
    } catch (e) {
        return { ...RANKING_CORES_PADRAO };
    }
}

function salvarRankingConfig(cfg) {
    const merged = { ...RANKING_CORES_PADRAO, ...cfg };
    fs.writeFileSync(ARQUIVO_RANKING_CONFIG, JSON.stringify(merged, null, 2));
}
const SENHA_PAINEL = process.env.SENHA_PAINEL || '29';

const ADMINS_BOT = process.env.NUMEROS_ADMINS ? process.env.NUMEROS_ADMINS.split(',').map(n => n.trim()) : [];

// Intervalo do ranking automático: 90 minutos (1h30)
const INTERVALO_RANKING_MIN = 90;

// ================= LOGS LOCAIS SILENCIOSOS =================
const PASTA_LOGS = './logs';
if (!fs.existsSync(PASTA_LOGS)) fs.mkdirSync(PASTA_LOGS, { recursive: true });

function registrarLog(categoria, detalhe) {
    try {
        const agoraStr = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        const dataHoje = agoraStr.split(' ')[0];
        const arquivo = `${PASTA_LOGS}/bot-${dataHoje}.log`;
        fs.appendFileSync(arquivo, `[${agoraStr}] [${categoria}] ${detalhe}\n`, 'utf8');
    } catch (e) {}
}

const TERMOS_BLOQUEADOS = [
    'porno', 'pornô', 'porn', 'xvideos', 'xnxx', 'pornhub', 'redtube', 'xhamster',
    'onlyfans', 'privacy.com.br', 'gore', 'esquartejamento', 'decapitacao', 'decapitação',
    'necrofilia', 'zoofilia', 'pedofilia', 'cp ', 'hentai', 'nudes vazados', 'pack +18',
    'sexo explicito', 'sexo explícito', 'brazzers', 'erome'
];

const REDES_SOCIAIS_LIBERADAS = [
    'instagram.com', 'tiktok.com', 'tiktok.com', 'tiktok.com',
    'youtube.com', 'youtu.be', 'youtube.com',
    'x.com', 'twitter.com',
    'facebook.com', 'fb.watch',
    'twitch.tv', 'clips.twitch.tv',
    'spotify.com', 'spotify.com',
    'pinterest.com', 'pin.it',
    'kwai.com', 'kwai-video.com'
];

const REGEX_URLS = /(?:https?:\/\/|www\.)[^\s]+|(?:chat\.whatsapp\.com|wa\.me|t\.me|discord\.gg|bit\.ly|tinyurl\.com)\/[^\s]*/gi;

function temLinkProibido(texto) {
    const urlsEncontradas = texto.match(REGEX_URLS);
    if (!urlsEncontradas) return false;

    for (const rawUrl of urlsEncontradas) {
        try {
            const urlCompleta = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
            const hostname = new URL(urlCompleta).hostname.toLowerCase().replace(/^www\./, '');
            const ehRedeSocial = REDES_SOCIAIS_LIBERADAS.some(
                dom => hostname === dom || hostname.endsWith('.' + dom)
            );
            if (!ehRedeSocial) return true;
        } catch (e) {
            return true;
        }
    }
    return false;
}

function extrairTexto(msg) {
    const m = msg.message?.ephemeralMessage?.message
        || msg.message?.viewOnceMessage?.message
        || msg.message?.deviceSentMessage?.message
        || msg.message;
    if (!m) return '';
    return (
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        m.documentMessage?.caption ||
        ''
    ).trim();
}

function ehAdminAutorizado(msg) {
    if (msg.key.fromMe) return true;
    const ids = [
        msg.key.remoteJid,
        msg.key.remoteJidAlt,
        msg.key.participant,
        msg.key.participantAlt
    ].filter(Boolean);
    return ids.some(id => ADMINS_BOT.some(adm => id.startsWith(adm)));
}

// ================= BACKUP SEGURO DOS JSONs =================
function escreverJsonSeguro(arquivo, dados) {
    try {
        if (fs.existsSync(arquivo)) {
            // Backup rotativo: .bak.2 <- .bak.1 <- .bak
            if (fs.existsSync(`${arquivo}.bak.2`)) fs.unlinkSync(`${arquivo}.bak.2`);
            if (fs.existsSync(`${arquivo}.bak.1`)) fs.copyFileSync(`${arquivo}.bak.1`, `${arquivo}.bak.2`);
            if (fs.existsSync(`${arquivo}.bak`)) fs.copyFileSync(`${arquivo}.bak`, `${arquivo}.bak.1`);
            fs.copyFileSync(arquivo, `${arquivo}.bak`);
        }
        fs.writeFileSync(arquivo, JSON.stringify(dados, null, 2));
    } catch (e) {
        registrarLog('ERRO', `Falha ao salvar ${arquivo}: ${e.message}`);
    }
}

// ================= BANCO DE SEGURANÇA =================
function lerSeguranca() {
    if (!fs.existsSync(ARQUIVO_SEGURANCA)) {
        fs.writeFileSync(ARQUIVO_SEGURANCA, JSON.stringify({
            antilink: true,
            antinsfw: true,
            advertencias: {},
            vinculosAdms: {},
            blacklist: []
        }, null, 2));
    }
    let seg = {};
    try {
        seg = JSON.parse(fs.readFileSync(ARQUIVO_SEGURANCA, 'utf8'));
    } catch (e) {
        registrarLog('ERRO', `seguranca.json corrompido, recriando: ${e.message}`);
        seg = {};
    }
    if (!seg.advertencias) seg.advertencias = {};
    if (!seg.vinculosAdms) seg.vinculosAdms = {};
    if (!Array.isArray(seg.blacklist)) seg.blacklist = [];
    if (typeof seg.antilink !== 'boolean') seg.antilink = true;
    if (typeof seg.antinsfw !== 'boolean') seg.antinsfw = true;
    return seg;
}

function salvarSeguranca(seg) {
    escreverJsonSeguro(ARQUIVO_SEGURANCA, seg);
}

// Resolve em qual grupo a moderacao opera.
// Se o chat atual tem vinculo em vinculosAdms (grupo de admins), usa o grupo alvo.
// Senao, opera no proprio chatId.
function resolverGrupoModeracao(chatId) {
    try {
        const seg = lerSeguranca();
        if (seg.vinculosAdms && seg.vinculosAdms[chatId]) {
            return seg.vinculosAdms[chatId];
        }
    } catch (e) {}
    return chatId;
}

async function aplicarAdvertencia(chatId, alvoId, motivo, chatResposta = null, quantidade = 1) {
    const responderEm = chatResposta || chatId;
    registrarLog('MODERACAO', `Advertencia (${quantidade}x) aplicada em ${alvoId} no grupo ${chatId} | Motivo: ${motivo}`);
    const seg = lerSeguranca();
    const chave = `${chatId}_${alvoId}`;
    seg.advertencias[chave] = (seg.advertencias[chave] || 0) + quantidade;
    try {
        const c = lerConquistas();
        if (darConquista(c, alvoId, 'adv')) salvarConquistas(c);
    } catch (e) {}
    const totalAdv = seg.advertencias[chave];
    const numLimpo = alvoId.split('@')[0];

    if (totalAdv >= 3) {
        // Tenta remover ANTES de apagar a advertencia.
        // Se a remocao falhar, mantem em 3/3 para o admin tentar de novo.
        await enviarSeguro(responderEm, {
            text: `🚫 *@${numLimpo} atingiu ${totalAdv}/3 advertências!*\n📌 *Último motivo:* ${motivo}\n👋 Removendo do grupo...`,
            mentions: [alvoId]
        });

        let removido = false;
        let erroMsg = '';
        if (sockGlobal && chatId.endsWith('@g.us')) {
            const tentativasJid = [alvoId];
            if (alvoId.endsWith('@lid')) {
                tentativasJid.push(alvoId.replace('@lid', '@s.whatsapp.net'));
            }
            for (const jid of tentativasJid) {
                try {
                    await sockGlobal.groupParticipantsUpdate(chatId, [jid], 'remove');
                    removido = true;
                    break;
                } catch (e) {
                    erroMsg = e.message || String(e);
                }
            }
        } else {
            erroMsg = 'Socket global indisponivel ou chatId nao e grupo @g.us';
        }

        if (removido) {
            delete seg.advertencias[chave];
            salvarSeguranca(seg);
            registrarLog('MODERACAO', `Membro ${alvoId} removido do grupo ${chatId} por 3/3 advertencias`);
        } else {
            seg.advertencias[chave] = 3;
            salvarSeguranca(seg);
            registrarLog('MODERACAO', `FALHA ao remover ${alvoId} do grupo ${chatId}: ${erroMsg}`);
            await enviarSeguro(responderEm, {
                text: `⚠️ Não consegui remover @${numLimpo} automaticamente.\n*Motivo técnico:* ${erroMsg}\n_A advertência ficou em 3/3. Verifique se o bot é Admin do grupo e remova manualmente se precisar._`,
                mentions: [alvoId]
            });
        }
    } else {
        salvarSeguranca(seg);
        await enviarSeguro(responderEm, {
            text: `⚠️ *ADVERTÊNCIA (${totalAdv}/3)* para @${numLimpo}\n📌 *Motivo:* ${motivo}\n_Com 3 advertências você será removido automaticamente._`,
            mentions: [alvoId]
        });
    }
}

// ================= BANCO DO SORTEIO =================
function lerDados() {
    if (!fs.existsSync(ARQUIVO_DB)) {
        fs.writeFileSync(ARQUIVO_DB, JSON.stringify({
            aberto: false,
            silencioso: false,
            horaDouradaAte: 0,
            grupoId: '',
            participantes: []
        }, null, 2));
    }
    try {
        return JSON.parse(fs.readFileSync(ARQUIVO_DB, 'utf8'));
    } catch (e) {
        registrarLog('ERRO', `sorteio.json corrompido, recriando: ${e.message}`);
        const padrao = { aberto: false, silencioso: false, horaDouradaAte: 0, grupoId: '', participantes: [] };
        fs.writeFileSync(ARQUIVO_DB, JSON.stringify(padrao, null, 2));
        return padrao;
    }
}

function salvarDados(dados) {
    escreverJsonSeguro(ARQUIVO_DB, dados);
}

// Pesos: Top 3 = 3x, Top 4-10 = 2x, demais = 1x
function calcularParticipantesComPeso(dados) {
    let blacklist = [];
    try { blacklist = lerSeguranca().blacklist || []; } catch (e) {}
    const participantesPermitidos = dados.participantes.filter(p => !blacklist.includes(p.id));
    const ordenadosPorMsgs = [...participantesPermitidos].sort((a, b) => (b.mensagens || 1) - (a.mensagens || 1));
    const top3Ids = new Set(ordenadosPorMsgs.slice(0, 3).filter(p => (p.mensagens || 1) >= 2).map(p => p.id));
    const top10Ids = new Set(ordenadosPorMsgs.slice(0, 10).filter(p => (p.mensagens || 1) >= 2).map(p => p.id));

    return participantesPermitidos.map(p => {
        const ehTop3 = top3Ids.has(p.id);
        const ehTop10 = top10Ids.has(p.id);
        const peso = ehTop3 ? 3 : (ehTop10 ? 2 : 1);
        const pesoFinal = p.forcado ? (p.pesoForcado || 2) : peso;
        return {
            id: p.id,
            nome: p.nome,
            mensagens: p.mensagens || 1,
            ehTop3: p.forcado ? false : ehTop3,
            ehTop10: p.forcado ? false : ehTop10,
            forcado: Boolean(p.forcado),
            peso: pesoFinal,
            numeroMascarado: mascararNumero(p.id)
        };
    });
}

function gerarResumoFechamento(dados) {
    const lista = calcularParticipantesComPeso(dados);
    const totalTickets = lista.reduce((acc, p) => acc + p.peso, 0);
    const top3 = lista.filter(p => p.peso === 3).sort((a, b) => b.mensagens - a.mensagens);
    const top10 = lista.filter(p => p.peso === 2).sort((a, b) => b.mensagens - a.mensagens);

    let texto = `🔒 *INSCRIÇÕES ENCERRADAS!*\n\n`;
    texto += `👥 *Participantes únicos:* ${lista.length}\n`;
    texto += `🎟️ *Total de tickets na urna:* ${totalTickets}\n`;

    const mencoes = [];
    if (top3.length > 0) {
        texto += `\n🥇 *TOP 3 — 3x CHANCES NA ROLETA:*\n`;
        top3.forEach((p, i) => {
            const num = p.id.split('@')[0];
            texto += `${i + 1}. @${num} (${p.nome}) — *${p.mensagens} msgs*\n`;
            mencoes.push(p.id);
        });
    }
    if (top10.length > 0) {
        texto += `\n⚡ *TOP 4-10 — 2x CHANCES NA ROLETA:*\n`;
        top10.forEach((p, i) => {
            const num = p.id.split('@')[0];
            texto += `${i + 4}. @${num} (${p.nome}) — *${p.mensagens} msgs*\n`;
            mencoes.push(p.id);
        });
    }
    if (top3.length === 0 && top10.length === 0) {
        texto += `\n_Todos os participantes estão com 1x chance igual._\n`;
    }

    texto += `\n🎡 _Preparando a roleta oficial..._`;
    return { text: texto, mentions: mencoes };
}

// ================= BANCO DO RANKING =================
function lerRanking() {
    if (!fs.existsSync(ARQUIVO_RANKING)) {
        fs.writeFileSync(ARQUIVO_RANKING, JSON.stringify({
            ativo: false,
            grupoId: '',
            horaInicio: 8,
            horaFim: 23,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            ultimoSlotEnviado: '',
            usuarios: {}
        }, null, 2));
    }
    try {
        return JSON.parse(fs.readFileSync(ARQUIVO_RANKING, 'utf8'));
    } catch (e) {
        registrarLog('ERRO', `ranking.json corrompido, recriando: ${e.message}`);
        const padrao = { ativo: false, grupoId: '', horaInicio: 8, horaFim: 23, diasAtivos: [0,1,2,3,4,5,6], ultimoSlotEnviado: '', usuarios: {} };
        fs.writeFileSync(ARQUIVO_RANKING, JSON.stringify(padrao, null, 2));
        return padrao;
    }
}

function salvarRanking(rk) {
    escreverJsonSeguro(ARQUIVO_RANKING, rk);
}

// Gera o ranking SEM marcações: apenas nome, sem @ e sem mentions
function gerarImagemRanking(usuarios, tituloExtra = '') {
    const cfg = lerRankingConfig();
    const lista = [...usuarios]
        .sort((a, b) => b.mensagens - a.mensagens)
        .slice(0, 10);

    const W = cfg.largura;
    const H = cfg.altura;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // Fundo: imagem se existir; senao gradiente
    let usouImagem = false;
    if (fs.existsSync(ARQUIVO_RANKING_BG)) {
        try {
            const bgBuffer = fs.readFileSync(ARQUIVO_RANKING_BG);
            const img = new Image();
            img.src = bgBuffer;
            ctx.drawImage(img, 0, 0, W, H);
            usouImagem = true;
        } catch (e) {
            registrarLog('ERRO', `Falha ao carregar imagem de fundo: ${e.message}`);
        }
    }

    if (!usouImagem) {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, cfg.fundoInicio);
        grad.addColorStop(1, cfg.fundoFim);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        const glow = ctx.createRadialGradient(W / 2, 80, 20, W / 2, 80, 500);
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
    } else {
        // leve escurecimento apenas atras dos cards/titulo para legibilidade
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(0, 0, W, H);
    }

    // Titulo
    ctx.textAlign = 'center';
    ctx.fillStyle = cfg.corTitulo;
    ctx.font = `bold ${cfg.fonteTitulo}px sans-serif`;
    ctx.fillText('OS GURI • RANKING DE ATIVIDADE', W / 2, 56);

    ctx.fillStyle = cfg.corSubtitulo;
    ctx.font = `${cfg.fonteSubtitulo}px sans-serif`;
    ctx.fillText(tituloExtra ? tituloExtra : 'Top 10 mais ativos do grupo', W / 2, 84);

    if (lista.length === 0) {
        ctx.fillStyle = cfg.corNome;
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText('Nenhuma mensagem contabilizada', W / 2, H / 2);
        ctx.fillStyle = cfg.corSubtitulo;
        ctx.font = '16px sans-serif';
        ctx.fillText('O placar comeca quando alguem manda mensagem no grupo', W / 2, H / 2 + 34);
        return canvas.toBuffer('image/png');
    }

    const coresPos = [cfg.corPosicaoTop1, cfg.corPosicaoTop2, cfg.corPosicaoTop3];
    const coresBorda = [cfg.corBordaTop1, cfg.corBordaTop2, cfg.corBordaTop3];
    const inicioY = 130;
    const linhaAltura = cfg.alturaLinha;

    lista.forEach((u, i) => {
        const y = inicioY + i * linhaAltura;

        // Card
        ctx.fillStyle = i < 3 ? cfg.corCardTop3 : cfg.corCard;
        ctx.beginPath();
        ctx.roundRect(40, y, W - 80, linhaAltura - 10, 16);
        ctx.fill();

        // Borda lateral
        ctx.fillStyle = i < 3 ? coresBorda[i] : cfg.corBordaNormal;
        ctx.beginPath();
        ctx.roundRect(40, y, 6, linhaAltura - 10, 3);
        ctx.fill();

        // Posicao
        ctx.textAlign = 'left';
        ctx.fillStyle = i < 3 ? coresPos[i] : cfg.corPosicao;
        ctx.font = `bold ${cfg.fontePosicao}px sans-serif`;
        ctx.fillText(String(i + 1), 70, y + 42);

        // Nome
        ctx.fillStyle = cfg.corNome;
        ctx.font = `bold ${cfg.fonteNome}px sans-serif`;
        const nome = (u.nome || 'Sem nome').slice(0, 28);
        ctx.fillText(nome, 130, y + 32);

        // Msgs
        ctx.textAlign = 'right';
        ctx.fillStyle = cfg.corMsgs;
        ctx.font = `bold ${cfg.fonteMsgs}px sans-serif`;
        ctx.fillText(`${u.mensagens} msgs`, W - 70, y + 42);
    });

    // Rodape
    ctx.textAlign = 'center';
    ctx.fillStyle = cfg.corRodape;
    ctx.font = `${cfg.fonteRodape}px sans-serif`;
    const agora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    ctx.fillText(`Atualizado em ${agora} • Contagem 24h`, W / 2, H - 30);

    return canvas.toBuffer('image/png');
}

function gerarMensagemRanking(rk, tituloExtra = '') {
    const lista = Object.values(rk.usuarios)
        .sort((a, b) => b.mensagens - a.mensagens)
        .slice(0, 10);

    if (lista.length === 0) {
        return '📊 *RANKING DE ATIVIDADE*\nAinda não há mensagens contabilizadas neste ciclo.';
    }

    const medalhas = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
    let texto = `📊 *TOP MAIS ATIVOS DO GRUPO${tituloExtra ? ' ' + tituloExtra : ''}* 📊\n\n`;

    lista.forEach((u, idx) => {
        texto += `${medalhas[idx]} ${u.nome} — *${u.mensagens}* msgs\n`;
    });

    texto += `\n_Contagem ativa 24h • Atualizado a cada 1h30_`;
    return { text: texto, mentions: [] };
}

function mascararNumero(jid) {
    const num = jid.split('@')[0];
    if (jid.endsWith('@lid')) return 'ID-' + num.slice(-5);
    if (num.length < 8) return num;
    return num.slice(0, 4) + '****' + num.slice(-4);
}

let sockGlobal = null;
let urlTunelAtual = null;
const cooldownPublico = new Map();

async function enviarSeguro(jid, conteudo) {
    try {
        if (sockGlobal) await sockGlobal.sendMessage(jid, typeof conteudo === 'string' ? { text: conteudo } : conteudo);
    } catch (e) {
        console.error('Aviso ao enviar mensagem:', e.message);
    }
}

// ================= AGENDADOR DO RANKING + HORA DOURADA =================
setInterval(async () => {
    const agoraStr = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
    const agora = new Date(agoraStr);

    // 1. Checa se a Hora Dourada expirou
    const dados = lerDados();
    if (dados.horaDouradaAte && Date.now() > dados.horaDouradaAte) {
        dados.horaDouradaAte = 0;
        salvarDados(dados);
        if (dados.grupoId && sockGlobal) {
            await enviarSeguro(dados.grupoId, { text: '⏰ *A Hora Dourada encerrou!* Os pontos voltaram ao normal.' });
        }
    }

    // 1.5. Verifica conquistas de ranking (top1/top3) a cada ciclo
    try {
        const novasRank = verificarConquistasRanking();
        const chatRank = (lerRanking().grupoId) || (lerDados().grupoId);
        if (chatRank && sockGlobal && novasRank && Object.keys(novasRank).length > 0) {
            for (const [uid, listaIds] of Object.entries(novasRank)) {
                for (const nid of listaIds) {
                    const def = CONQUISTAS.find(c => c.id === nid);
                    if (def) {
                        await enviarSeguro(chatRank, {
                            text: `🏆 *NOVA CONQUISTA!*\n\n@${uid.split('@')[0]} desbloqueou: *${def.nome}*\n_${def.desc}_`,
                            mentions: [uid]
                        });
                    }
                }
            }
        }
    } catch (e) { registrarLog('ERRO', `Conquistas ranking: ${e.message}`); }

    // 2. Checa disparo do Ranking a cada 90 min (1h30)
    const rk = lerRanking();
    if (!rk.ativo || !rk.grupoId || !sockGlobal) return;

    const hora = agora.getHours();
    const minuto = agora.getMinutes();
    const diaSemana = agora.getDay();

    if (minuto !== 0) return;
    const minutosDoDia = hora * 60 + minuto;
    if (minutosDoDia % INTERVALO_RANKING_MIN !== 0) return;

    if (!rk.diasAtivos.includes(diaSemana)) return;

    const dentroDoHorario = rk.horaInicio <= rk.horaFim
        ? (hora >= rk.horaInicio && hora <= rk.horaFim)
        : (hora >= rk.horaInicio || hora <= rk.horaFim);

    if (!dentroDoHorario) return;

    const slotAtual = `${agora.toDateString()}-${hora}:${minuto}`;
    if (rk.ultimoSlotEnviado === slotAtual) return;

    rk.ultimoSlotEnviado = slotAtual;
    salvarRanking(rk);

    const horaFormatada = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
    try {
        const usuarios = Object.values(rk.usuarios || {});
        if (usuarios.length > 0) {
            const buffer = gerarImagemRanking(usuarios, `Atualizado ${horaFormatada}`);
            await enviarSeguro(rk.grupoId, {
                image: buffer,
                mimetype: 'image/png',
                caption: `📊 *RANKING DE ATIVIDADE (${horaFormatada})*\n_Top 10 mais ativos do grupo_`
            });
        } else {
            const payload = gerarMensagemRanking(rk, `(${horaFormatada})`);
            await enviarSeguro(rk.grupoId, payload);
        }
    } catch (e) {
        registrarLog('ERRO', `Falha ao gerar imagem do ranking automatico: ${e.message}`);
        const payload = gerarMensagemRanking(rk, `(${horaFormatada})`);
        await enviarSeguro(rk.grupoId, payload);
    }
}, 15000);

// ================= SERVIDOR WEB COM SENHA =================
const app = express();
app.use(express.json({ limit: '25mb' }));

function verificarSenha(req, res, next) {
    const senha = req.headers['x-senha'] || req.query.senha;
    if (senha !== SENHA_PAINEL) {
        return res.status(401).json({ erro: 'Senha incorreta!' });
    }
    next();
}

app.use(express.static('public'));

app.post('/api/login', (req, res) => {
    if (req.body.senha === SENHA_PAINEL) return res.json({ ok: true });
    return res.status(401).json({ erro: 'Senha inválida' });
});

app.get('/api/ranking', verificarSenha, (req, res) => {
    const rk = lerRanking();
    const lista = Object.values(rk.usuarios || {})
        .sort((a, b) => b.mensagens - a.mensagens)
        .slice(0, 10)
        .map((u, i) => ({
            posicao: i + 1,
            nome: u.nome || 'Sem nome',
            mensagens: u.mensagens,
            numeroMascarado: mascararNumero(u.id)
        }));
    res.json({
        ativo: Boolean(rk.ativo),
        grupoConectado: Boolean(rk.grupoId),
        horaInicio: rk.horaInicio,
        horaFim: rk.horaFim,
        totalUsuarios: Object.keys(rk.usuarios || {}).length,
        top: lista
    });
});

app.get('/api/ranking-bg', verificarSenha, (req, res) => {
    // Sem senha: a imagem de fundo e publica (o <img> do preview precisa carregar)
    if (!fs.existsSync(ARQUIVO_RANKING_BG)) return res.status(404).json({ erro: 'Sem imagem de fundo' });
    res.set('Content-Type', 'image/png');
    res.send(fs.readFileSync(ARQUIVO_RANKING_BG));
});

app.post('/api/ranking-bg', verificarSenha, (req, res) => {
    try {
        const { imageBase64 } = req.body || {};
        if (!imageBase64 || typeof imageBase64 !== 'string') {
            return res.status(400).json({ erro: 'imageBase64 obrigatorio' });
        }
        const base64Limpo = imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
        const buffer = Buffer.from(base64Limpo, 'base64');
        if (buffer.length > 8 * 1024 * 1024) {
            return res.status(400).json({ erro: 'Imagem muito grande (max 8MB)' });
        }
        fs.writeFileSync(ARQUIVO_RANKING_BG, buffer);
        registrarLog('RANKING', `Imagem de fundo atualizada (${buffer.length} bytes)`);
        res.json({ ok: true, tamanho: buffer.length });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.delete('/api/ranking-bg', verificarSenha, (req, res) => {
    try {
        if (fs.existsSync(ARQUIVO_RANKING_BG)) fs.unlinkSync(ARQUIVO_RANKING_BG);
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.get('/api/ranking-config', verificarSenha, (req, res) => {
    res.json(lerRankingConfig());
});

app.post('/api/ranking-config', verificarSenha, (req, res) => {
    try {
        salvarRankingConfig(req.body || {});
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.post('/api/ranking-config/reset', verificarSenha, (req, res) => {
    try {
        salvarRankingConfig(RANKING_CORES_PADRAO);
        res.json({ ok: true, config: RANKING_CORES_PADRAO });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.get('/api/ranking-preview', verificarSenha, async (req, res) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    try {
        const rk = lerRanking();
        let usuarios = Object.values(rk.usuarios || {});
        if (usuarios.length === 0) {
            usuarios = [
                { id: '5511999990001@s.whatsapp.net', nome: 'Carlos Silva', mensagens: 187 },
                { id: '5511999990002@s.whatsapp.net', nome: 'Marina Souza', mensagens: 142 },
                { id: '5511999990003@s.whatsapp.net', nome: 'Pedro Oliveira', mensagens: 118 },
                { id: '5511999990004@s.whatsapp.net', nome: 'Juliana Costa', mensagens: 96 },
                { id: '5511999990005@s.whatsapp.net', nome: 'Rafael Almeida', mensagens: 74 },
                { id: '5511999990006@s.whatsapp.net', nome: 'Beatriz Lima', mensagens: 63 },
                { id: '5511999990007@s.whatsapp.net', nome: 'Lucas Ferreira', mensagens: 51 },
                { id: '5511999990008@s.whatsapp.net', nome: 'Camila Rocha', mensagens: 42 },
                { id: '5511999990009@s.whatsapp.net', nome: 'Bruno Martins', mensagens: 35 },
                { id: '5511999990010@s.whatsapp.net', nome: 'Amanda Nogueira', mensagens: 29 }
            ];
        }
        const buffer = gerarImagemRanking(usuarios);
        res.set('Content-Type', 'image/png');
        res.send(buffer);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.get('/api/conquistas', verificarSenha, (req, res) => {
    const c = lerConquistas();
    const lista = Object.entries(c.usuarios || {})
        .map(([id, u]) => ({ id, nome: u.nome || 'Participante', total: (u.conquistas || []).length, conquistas: u.conquistas || [] }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 20);
    res.json({ total: Object.keys(c.usuarios || {}).length, top: lista });
});

app.get('/api/dados', verificarSenha, (req, res) => {
    const dados = lerDados();
    const listaSegura = calcularParticipantesComPeso(dados);

    res.json({
        aberto: dados.aberto,
        silencioso: Boolean(dados.silencioso),
        horaDouradaAtiva: Boolean(dados.horaDouradaAte && Date.now() < dados.horaDouradaAte),
        grupoConectado: Boolean(dados.grupoId),
        participantes: listaSegura
    });
});

app.post('/api/status', verificarSenha, async (req, res) => {
    const dados = lerDados();
    if (!dados.grupoId) return res.status(400).json({ erro: 'Mande !abrir ou !abrirsilencioso no grupo primeiro!' });
    const estavaAberto = dados.aberto;
    dados.aberto = Boolean(req.body.aberto);
    dados.silencioso = Boolean(req.body.silencioso);
    salvarDados(dados);

    if (sockGlobal) {
        if (dados.aberto && !dados.silencioso) {
            await enviarSeguro(dados.grupoId, { text: '🎲 *SORTEIO ABERTO!*\nQualquer mensagem enviada aqui no grupo agora já garante sua vaga! _(Top 3 = 3x, Top 4-10 = 2x chances)_' });
        } else if (!dados.aberto && estavaAberto) {
            await enviarSeguro(dados.grupoId, gerarResumoFechamento(dados));
        }
    }
    res.json({ ok: true });
});

app.post('/api/iniciar-giro', verificarSenha, async (req, res) => {
    registrarLog('SORTEIO', `Giro iniciado | Premio: ${req.body.titulo || 'N/A'} | Vagas: ${req.body.qtd || 1}`);
    const dados = lerDados();
    const { titulo, qtd } = req.body;

    if (sockGlobal && dados.grupoId) {
        // Hash de auditoria: SHA-256 da urna embaralhada + timestamp
        // O cliente gera a mesma urna (mesma semente? nao — a urna e gerada no cliente).
        // Aqui geramos um hash do estado atual dos participantes + timestamp para prova de existencia.
        const snapshot = JSON.stringify({
            participantes: calcularParticipantesComPeso(dados).map(p => ({ id: p.id, peso: p.peso })),
            timestamp: Date.now(),
            titulo: titulo || ''
        });
        const hashAuditoria = crypto.createHash('sha256').update(snapshot).digest('hex').slice(0, 16);

        const msgAviso = `🎡 *GIRANDO A ROLETA AGORA!*\n`
            + `${titulo ? `🎁 *Prêmio:* ${titulo}\n` : ''}`
            + `🏆 *Vagas:* ${qtd || 1}\n`
            + `🔒 *Hash de auditoria:* \`${hashAuditoria}\`\n\n`
            + `_Aguarde o vídeo oficial com o resultado..._`;
        await enviarSeguro(dados.grupoId, { text: msgAviso });
        registrarLog('AUDITORIA', `Giro iniciado | Hash: ${hashAuditoria} | Snapshot: ${snapshot}`);
    }

    res.json({ ok: true });
});

app.post('/api/limpar', verificarSenha, (req, res) => {
    const dados = lerDados();
    dados.participantes = [];
    dados.horaDouradaAte = 0;
    salvarDados(dados);
    res.json({ ok: true });
});

app.post('/api/anunciar', verificarSenha, async (req, res) => {
    registrarLog('SORTEIO', `Resultado anunciado | Ganhadores: ${(req.body.ganhadores || []).map(g => g.nome).join(', ')}`);
    const { ganhadores, titulo, removerGanhadores, videoBase64 } = req.body;
    const dados = lerDados();

    if (!sockGlobal || !dados.grupoId) {
        return res.status(400).json({ erro: 'Nenhum grupo vinculado! Mande !abrir dentro do grupo primeiro.' });
    }

    const listaCompleta = calcularParticipantesComPeso(dados);
    const totalTickets = listaCompleta.reduce((acc, p) => acc + p.peso, 0);
    const horaBR = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

    let texto = `🎉 *RESULTADO OFICIAL DO SORTEIO${titulo ? ': ' + titulo.toUpperCase() : ''}* 🎉\n\n`;
    const mencoes = [];

    ganhadores.forEach((g, idx) => {
        const numLimpo = g.id.split('@')[0];
        const tagBonus = g.peso === 3 ? ' 🥇_(3x)_' : (g.peso === 2 ? ' ⚡_(2x)_' : '');
        texto += `🏆 *${idx + 1}º Lugar:* @${numLimpo} (${g.nome})${tagBonus}\n`;
        mencoes.push(g.id);
    });

    texto += `\n📋 *Comprovante da Urna:*\n`;
    texto += `• *Data/Hora:* ${horaBR}\n`;
    texto += `• *Participantes:* ${listaCompleta.length} (${totalTickets} tickets na roleta)\n`;
    texto += `\nParabéns aos vencedores! 🥳`;

    try {
        if (videoBase64) {
            const base64Limpo = videoBase64.replace(/^data:video\/[^;]+;base64,/, '');
            const tempWebm = `./temp_${Date.now()}.webm`;
            const tempMp4 = `./temp_${Date.now()}.mp4`;
            fs.writeFileSync(tempWebm, Buffer.from(base64Limpo, 'base64'));

            await new Promise((resolve, reject) => {
                exec(`ffmpeg -y -i ${tempWebm} -c:v libx264 -preset ultrafast -pix_fmt yuv420p -movflags +faststart ${tempMp4}`, (err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });

            const bufferMp4 = fs.readFileSync(tempMp4);
            await sockGlobal.sendMessage(dados.grupoId, {
                video: bufferMp4,
                mimetype: 'video/mp4',
                caption: texto,
                mentions: mencoes
            });

            try { fs.unlinkSync(tempWebm); fs.unlinkSync(tempMp4); } catch (e) {}
        } else {
            await enviarSeguro(dados.grupoId, { text: texto, mentions: mencoes });
        }
    } catch (err) {
        console.error('Erro video MP4:', err.message);
        await enviarSeguro(dados.grupoId, { text: texto, mentions: mencoes });
    }

    try {
        const c = lerConquistas();
        ganhadores.forEach(g => { darConquista(c, g.id, 'sortudo'); });
        dados.participantes.forEach(p => { darConquista(c, p.id, 'participante'); });
        salvarConquistas(c);
    } catch (e) { registrarLog('ERRO', `Conquistas anunciar: ${e.message}`); }

    if (removerGanhadores) {
        const idsRemover = ganhadores.map(g => g.id);
        dados.participantes = dados.participantes.filter(p => !idsRemover.includes(p.id));
        salvarDados(dados);
    }

    res.json({ ok: true });
});

app.listen(3000, '0.0.0.0', () => {
    console.log('Painel seguro rodando na porta 3000');
});

// ================= BOT WHATSAPP =================
async function iniciarBot() {
    console.log('[INIT] Função iniciarBot chamada');
    reconnectAttempts = 0; // Reseta contador ao iniciar manualmente
    console.log('[INIT] Chamando safeAuthState...');
    const { state, saveCreds } = await safeAuthState('/data/data/com.termux/files/home/meu-bot/sessao_auth');
    console.log('[INIT] AuthState carregado com sucesso');
    // Versão fixa para evitar falha de rede na inicialização (v2.3000.1015901412 é estável)

    console.log('[INIT] Criando socket Baileys...');
    let version; try { const { fetchLatestBaileysVersion } = await import("@whiskeysockets/baileys"); const latest = await fetchLatestBaileysVersion(); version = latest.version; } catch (e) { console.log("[INIT] Falha ao buscar versão:", e.message); }
    console.log('[INIT] Usando versão fixa:', version);
    
    const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        auth: state,
        printQRInTerminal: true // Força QR no terminal se falhar visualmente
    });

    sockGlobal = sock;
    
    console.log('[EVENTS] Registrando eventos...');
    
    // Captura erros de socket brutos
    sock.ws.on('CB:call', () => {}); // Ignora chamadas
    
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\n========================================');
            console.log('[QR CODE] ESCANEIE COM SEU WHATSAPP:');
            try { 
                qrcode.generate(qr, { small: true }); 
            } catch(e) { 
                console.log('QR Code (texto):', qr); 
            }
            console.log('========================================\n');
        }
        
        if (connection === 'connecting') {
            console.log('[STATUS] 🔄 Tentando conectar ao WhatsApp...');
        } else if (connection === 'open') {
            console.log('[STATUS] ✅ SUCESSO! Bot conectado.');
            registrarLog('CONEXAO', 'Bot conectado');
        } else if (connection === 'close') {
            const error = lastDisconnect?.error;
            const reason = error?.output?.statusCode;
            const message = error?.message || 'Sem mensagem';
            
            console.log(`[STATUS] ❌ Falha na conexão.`);
            console.log(`[DEBUG] Motivo (Código): ${reason}`);
            console.log(`[DEBUG] Mensagem de Erro: ${message}`);
            
            if (reason !== DisconnectReason.loggedOut) {
                console.log('[STATUS] ⏳ Reconectando em 10 segundos...');
                setTimeout(iniciarBot, 10000);
            } else {
                console.log('[ERRO] Sessão expirada. Reinicie o bot.');
            }
        }
    });

    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('[QR CODE] Escaneie agora:');
            // Aqui normalmente usamos qrcode-terminal, mas vamos simplificar
            qrcode.generate(qr, { small: true });
        }
        
        if (connection === 'close') {
            const deveReconectar = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (deveReconectar) iniciarBot();
        } else if (connection === 'open') {
            registrarLog('CONEXAO', 'Bot conectado aos servidores do WhatsApp');
        } else if (connection === 'connecting') {
        }
    });

    // Fila serial: garante que cada mensagem termine antes da proxima comecar
    let filaProcessamento = Promise.resolve();

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        // So processa mensagens novas (notify). 'append' e historico/sync.
        if (type && type !== 'notify') return;

        for (const msg of messages) {
            if (!msg?.message) continue;
            // Ignora mensagens antigas (mais de 2 min) para nao contar backlog offline
            const ts = Number(msg.messageTimestamp || 0);
            if (ts && (Date.now() / 1000 - ts) > 120) continue;

            filaProcessamento = filaProcessamento
                .then(() => processarMensagem(msg))
                .catch(err => console.error('Erro ao processar mensagem:', err.message));
        }
    });

    async function processarMensagem(msg) {
        const texto = extrairTexto(msg);
        const cmd = texto.toLowerCase().trim();
        const chatId = msg.key.remoteJid;
        const ehGrupo = chatId.endsWith('@g.us');
        const destino = chatId;
        const autorizado = ehAdminAutorizado(msg);

        const participanteId = ehGrupo
            ? (msg.key.participantAlt || msg.key.participant)
            : (msg.key.remoteJidAlt || chatId);
        const nomeContato = msg.pushName || 'Participante';

        // Registra mensagem para analytics (apenas grupos, não do bot)
        if (ehGrupo && !msg.key.fromMe) {
            registrarMensagem(chatId, participanteId, Number(msg.messageTimestamp || 0) * 1000);
        }

        // ================= MODERAÇÃO AUTOMÁTICA EM GRUPOS =================
        if (ehGrupo && !autorizado && !msg.key.fromMe && participanteId) {
            const seg = lerSeguranca();

            if (seg.antinsfw && texto) {
                const achouProibido = TERMOS_BLOQUEADOS.some(termo => cmd.includes(termo));
                if (achouProibido) {
                    try { await sock.sendMessage(chatId, { delete: msg.key }); } catch (e) {}
                    await aplicarAdvertencia(chatId, participanteId, 'Conteúdo impróprio (Gore / +18) bloqueado pelo filtro.');
                    return;
                }
            }

            if (seg.antilink && texto && temLinkProibido(texto)) {
                try { await sock.sendMessage(chatId, { delete: msg.key }); } catch (e) {}
                await aplicarAdvertencia(chatId, participanteId, 'Link externo não permitido (apenas links de redes sociais são liberados).');
                return;
            }
        }

        // ================= COMANDOS PÚBLICOS DOS MEMBROS (!meuticket / !participantes) =================
        // ================= COMANDO PÚBLICO: !conquistas =================
        if (ehGrupo && (cmd === '!conquistas' || cmd === '!conquista' || cmd.startsWith('!conquistas ') || cmd.startsWith('!conquista '))) {
            const partes = cmd.split(' ');
            const sub = partes[1] || '';
            const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
            const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant || participanteId;
            const c = lerConquistas();

            if (sub === 'todas' || sub === 'lista' || sub === 'all') {
                const linhas = CONQUISTAS.map((k, i) => `${i + 1}. ${k.nome} — ${k.desc}`).join('\n');
                await enviarSeguro(chatId, { text: `🏆 *CONQUISTAS DISPONÍVEIS* (${CONQUISTAS.length})\n\n${linhas}\n\n_Use !conquistas para ver as suas._` });
                return;
            }

            if (sub === 'top' || sub === 'ranking') {
                const lista = Object.entries(c.usuarios || {})
                    .map(([id, u]) => ({ id, nome: u.nome || 'Participante', total: (u.conquistas || []).length }))
                    .sort((a, b) => b.total - a.total)
                    .slice(0, 10);
                if (lista.length === 0) {
                    await enviarSeguro(chatId, { text: '🏆 *RANKING DE CONQUISTAS*\nAinda ninguém tem conquistas.' });
                    return;
                }
                const medalhas = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
                let txt = `🏆 *TOP 10 CONQUISTAS* 🏆\n\n`;
                const mencoes = [];
                lista.forEach((u, i) => {
                    txt += `${medalhas[i]} ${u.nome} — *${u.total}* conquista(s)\n`;
                    mencoes.push(u.id);
                });
                await enviarSeguro(chatId, { text: txt, mentions: mencoes });
                return;
            }

            if (sub === 'dias' || sub === 'dias7' || sub === 'fiel') {
                const dias = c.dias || {};
                const lista = Object.entries(dias)
                    .map(([id, arr]) => ({ id, nome: c.usuarios[id]?.nome || 'Participante', total: arr.length }))
                    .sort((a, b) => b.total - a.total)
                    .slice(0, 15);
                if (lista.length === 0) {
                    await enviarSeguro(chatId, { text: '📅 *DIAS ATIVOS*\nAinda ninguém tem dias registrados.' });
                    return;
                }
                let txt = `📅 *DIAS ATIVOS (para a conquista "Guri do Grêmio Vambora")*\n\n`;
                lista.forEach((u, i) => {
                    const falta = Math.max(0, 7 - u.total);
                    txt += `${i + 1}. ${u.nome} — *${u.total}* dia(s)${falta > 0 ? ` (faltam ${falta})` : ' ✅'}\n`;
                });
                txt += `\n_Mande mensagem em 7 dias diferentes para ganhar a conquista._`;
                await enviarSeguro(chatId, { text: txt });
                return;
            }

            if (sub === 'progresso' || sub === 'progress') {
                const rk = lerRanking();
                const u = rk.usuarios?.[alvoId];
                const nome = u?.nome || 'Participante';
                const msgs = u?.mensagens || 0;
                const dias = (c.dias?.[alvoId] || []).length;
                const jaTem = c.usuarios[alvoId]?.conquistas || [];
                const linhas = [];
                linhas.push(`💬 Mensagens: *${msgs}* (Gurizinho: 100, Guri: 500, Gurizão: 1000)`);
                linhas.push(`📅 Dias ativos: *${dias}* (Fiel: 7 dias)`);
                linhas.push(`🏆 Conquistas: *${jaTem.length}*`);
                await enviarSeguro(chatId, { text: `📈 *PROGRESSO DE ${nome}*\n\n${linhas.join('\n')}`, mentions: alvoId === participanteId ? [] : [alvoId] });
                return;
            }

            if (sub === 'help' || sub === 'ajuda' || sub === '?') {
                await enviarSeguro(chatId, {
                    text: `🏆 *COMANDOS DE CONQUISTAS*\n\n• *!conquistas* — suas conquistas\n• *!conquistas @pessoa* — conquistas da pessoa\n• *!conquistas todas* — lista todas as conquistas\n• *!conquistas top* — top 10 com mais conquistas\n• *!conquistas dias* — progresso do "Fiel" (7 dias)\n• *!conquistas progresso* — seu progresso (msgs/dias/conquistas)\n• *!resetconquistas @pessoa* — (admin) zera as da pessoa\n• *!resetconquistas all* — (admin) zera todas`
                });
                return;
            }

            const reg = c.usuarios[alvoId];
            const nomeAlvo = alvoId === participanteId ? 'Você' : `@${alvoId.split('@')[0]}`;
            if (!reg || !reg.conquistas || reg.conquistas.length === 0) {
                await enviarSeguro(chatId, {
                    text: `🏆 *CONQUISTAS DE ${nomeAlvo}*\n\nNenhuma conquista ainda. Bora mandar mensagem! 🚀\n\n_Use !conquistas todas para ver o que dá pra ganhar._`,
                    mentions: alvoId === participanteId ? [] : [alvoId]
                });
                return;
            }
            const linhas = reg.conquistas.map(id => {
                const def = CONQUISTAS.find(k => k.id === id);
                return def ? `• ${def.nome}` : `• ${id}`;
            }).join('\n');
            await enviarSeguro(chatId, {
                text: `🏆 *CONQUISTAS DE ${nomeAlvo}* (${reg.conquistas.length}/${CONQUISTAS.length})\n\n${linhas}`,
                mentions: alvoId === participanteId ? [] : [alvoId]
            });
            return;
        }

        // ================= COMANDO PÚBLICO: !menu =================
        console.log('[DEBUG MENU] cmd:', cmd, '| ehGrupo:', ehGrupo, '| chatId:', chatId);
        if (ehGrupo && (cmd === '!menu' || cmd === '!comandos')) {
            const menuPublico = `🤖 *OS GURI BOT — MENU PÚBLICO* 🤖

📊 *RANKING*
• *!ranking* — Top 10 mais ativos (com imagem)
• *!top* / *!top10* — Atalhos para o ranking

🏆 *CONQUISTAS*
• *!conquistas* — Suas conquistas
• *!conquistas @pessoa* — Conquistas da pessoa
• *!conquistas top* — Top 10 com mais conquistas
• *!conquistas todas* — Lista todas as conquistas
• *!conquistas dias* — Progresso do "Fiel" (7 dias)
• *!conquistas progresso* — Seu progresso
• *!conquistas help* — Ajuda das conquistas

🎟️ *SORTEIO*
• *!meuticket* — Sua vaga, posição e bônus
• *!participantes* — Lista os inscritos

_Use !menuadm para ver comandos de admin._`;
            await enviarSeguro(chatId, { text: menuPublico });
            return;
        }

        // ================= COMANDO PÚBLICO: !insights =================
        if (ehGrupo && (cmd === '!insights' || cmd === '!analytics')) {
            const args = texto.toLowerCase().split(' ');
            const periodo = args.includes('hoje') ? 'hoje' : 
                           args.includes('mes') ? 'mes' : 
                           args.includes('ano') ? 'ano' : 'semana';
            const relatorio = gerarInsights(chatId, periodo);
            await enviarSeguro(chatId, { text: relatorio });
            return;
        }

        // ================= COMANDO PÚBLICO: !ranking =================
        if (ehGrupo && (cmd === '!ranking' || cmd === '!top' || cmd === '!top10')) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(`${chatId}_ranking`) || 0;
            if (!autorizado && agora - ultimoUso < 15000) return; // anti-flood 15s
            cooldownPublico.set(`${chatId}_ranking`, agora);

            const rk = lerRanking();
            try {
                const usuarios = Object.values(rk.usuarios || {});
                if (usuarios.length === 0) {
                    await enviarSeguro(chatId, { text: '📊 *RANKING DE ATIVIDADE*\nAinda não há mensagens contabilizadas neste ciclo.' });
                    return;
                }
                const buffer = gerarImagemRanking(usuarios, 'Top 10 mais ativos do grupo');
                await enviarSeguro(chatId, {
                    image: buffer,
                    mimetype: 'image/png',
                    caption: '📊 *RANKING DE ATIVIDADE*\n_Top 10 mais ativos do grupo_'
                });
            } catch (e) {
                registrarLog('ERRO', `Falha ao gerar imagem do ranking: ${e.message}`);
                await enviarSeguro(chatId, gerarMensagemRanking(rk));
            }
            return;
        }

        if (ehGrupo && (cmd === '!meuticket' || cmd === '!minhavaga' || cmd === '!participantes')) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(`${chatId}_${cmd}`) || 0;
            if (!autorizado && agora - ultimoUso < 12000) return; // Anti-flood de 12s no grupo
            cooldownPublico.set(`${chatId}_${cmd}`, agora);

            const dados = lerDados();
            if (dados.grupoId !== chatId || dados.participantes.length === 0) {
                await enviarSeguro(chatId, { text: 'ℹ️ Ainda não há participantes inscritos no sorteio atual.' });
                return;
            }

            const listaComPeso = calcularParticipantesComPeso(dados);

            if (cmd === '!participantes') {
                const totalTickets = listaComPeso.reduce((acc, p) => acc + p.peso, 0);
                let txt = `📋 *INSCRITOS NO SORTEIO (${listaComPeso.length} pessoas • ${totalTickets} tickets)*\n\n`;
                listaComPeso.slice(0, 60).forEach((p, i) => {
                    const selo = p.peso === 3 ? ' 🥇3x' : (p.peso === 2 ? ' ⚡2x' : '');
                    txt += `${i + 1}. ${p.nome}${selo}\n`;
                });
                if (listaComPeso.length > 60) txt += `_...e mais ${listaComPeso.length - 60} participantes._\n`;
                txt += `\n_Use !meuticket para ver sua posição e quantas msgs faltam pro bônus!_`;
                await enviarSeguro(chatId, { text: txt });
                return;
            }

            // Comando !meuticket
            const meuRegistro = listaComPeso.find(p => p.id === participanteId);
            if (!meuRegistro) {
                await enviarSeguro(chatId, {
                    text: `🎟️ @${participanteId.split('@')[0]}, você ainda *não está na lista*! Mande uma mensagem no chat para entrar.`,
                    mentions: [participanteId]
                });
                return;
            }

            const ordenados = [...listaComPeso].sort((a, b) => b.mensagens - a.mensagens);
            const posicao = ordenados.findIndex(p => p.id === participanteId) + 1;

            let statusBonus = '';
            if (meuRegistro.peso === 3) {
                statusBonus = '🥇 *BÔNUS ATIVO (3x Tickets — Top 3 mais ativos)*';
            } else if (meuRegistro.peso === 2) {
                statusBonus = '⚡ *BÔNUS ATIVO (2x Tickets — Top 4-10 mais ativos)*';
            } else {
                statusBonus = '🎟️ *1x Ticket* _(suba no ranking pra ganhar 2x ou 3x chances!)_';
            }

            const respTicket = `🎫 *STATUS DE @${participanteId.split('@')[0]}*\n\n`
                + `• *Status:* ${statusBonus}\n`
                + `• *Mensagens na rodada:* ${meuRegistro.mensagens}\n`
                + `• *Posição de atividade:* #${posicao} de ${listaComPeso.length}`;

            await enviarSeguro(chatId, { text: respTicket, mentions: [participanteId] });
            return;
        }

        // ================= COMANDOS RESTRITOS AOS ADMINS AUTORIZADOS =================
        if (cmd.startsWith('!')) {
            if (!autorizado) return;
            registrarLog('COMANDO', `${nomeContato} (${participanteId}) executou "${texto}" em ${chatId}`);

            if (cmd === '!logs') {
                const agoraStr = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });
                const arquivo = `${PASTA_LOGS}/bot-${agoraStr.split(' ')[0]}.log`;
                if (!fs.existsSync(arquivo)) {
                    await enviarSeguro(destino, { text: 'ℹ️ Nenhum log registrado hoje ainda.' });
                    return;
                }
                const linhas = fs.readFileSync(arquivo, 'utf8').trim().split('\n').slice(-15).join('\n');
                await enviarSeguro(destino, { text: `📋 *Últimos 15 registros locais:*\n\n\`\`\`${linhas}\`\`\`` });
                return;
            }

            if (cmd === '!ping') {
                await enviarSeguro(destino, { text: 'folginho' });
                return;
            }

            if (cmd === '!menuadm' || cmd === '!menu adm' || cmd === '!menuadmin' || cmd === '!ajuda') {
                const menuTexto = `🤖 *OS GURI BOT — MENU ADMIN* 🤖

🎲 *SORTEIOS & ROLETA*
• *!abrir* — Abre inscrições anunciando no grupo
• *!abrirsilencioso* — Abre inscrições sem mandar texto
• *!fechar* — Fecha inscrições e mostra resumo
• *!horadourada 30* — Ativa bônus 2x instantâneo por X min
• *!fechardourada* — Encerra a Hora Dourada antes do prazo
• *!link* — Gera link seguro do painel + senha
• *!fecharlink* — Derruba o link externo na hora

👥 *COMANDOS DOS MEMBROS*
• *!meuticket* — Mostra vaga, posição e bônus atual
• *!participantes* — Lista todos os inscritos na urna
• *!ranking* — Mostra o Top 10 mais ativos (com imagem)
• *!menu* — Menu público (mostrar para os membros)
• *!conquistas* — Suas conquistas
• *!conquistas @pessoa* — Conquistas da pessoa
• *!conquistas todas* — Lista todas as conquistas disponíveis
• *!conquistas top* — Top 10 com mais conquistas
• *!conquistas dias* — Progresso do "Fiel" (7 dias)
• *!conquistas progresso* — Seu progresso (msgs/dias/conquistas)
• *!conquistas help* — Ajuda dos comandos

📊 *RANKING DE ATIVIDADE (24H)*
• *!ativarranking* — Liga placar de 1h30 em 1h30 no grupo
• *!desativarranking* — Pausa o envio automático
• *!rankingteste* — Preview da imagem do ranking (não polui o grupo)
• *!horarioranking 08 23* — Define janela de envio (pausa madrugada)
• *!diasranking 0,1,2,3,4,5,6* — Define dias ativos (0=Dom..6=Sáb)
• *!zerarranking* — Zera o placar da temporada

🛡️ *SEGURANÇA & MODERAÇÃO*
• *!antilink on/off* — Bloqueia links externos (libera redes sociais)
• *!antinsfw on/off* — Bloqueia termos gore / +18
• *!adv motivo* — Dá advertência (3/3 = ban automático)
• *!adv2 motivo* — Dá DUPLA advertência (infração grave)
• *!tiraradv* — Remove 1 advertência
• *!advs* — Lista quem tem advertências ativas
• *!adms <chatId>* — Vincula este grupo de admins a um grupo alvo
• *!grupos* — Lista os grupos que o bot participa (pra copiar o chatId)
• *!desvincular* — Remove o vínculo do grupo de admins

⚙️ *SERVIDOR INFINIX*
• *!statusbot* — Estado do sorteio, ranking, segurança e filtros
• *!status* — Bateria, temperatura, RAM livre e uptime
• *!logs* — Últimos 15 registros locais do dia
• *!atualizar* — Puxa novidades do GitHub e reinicia
• *!forcar2x @pessoa* — Força peso 2x no sorteio (mesmo sem falar)
• *!forcar3x @pessoa* — Força peso 3x
• *!removerforcado @pessoa* — Remove do sorteio
• *!listarforcados* — Lista quem foi forçado
• *!backup* — Lista backups do index.js
• *!backup ultimo* — Restaura o backup mais recente
• *!backup <timestamp>* — Restaura um backup específico
• *!backup salvar* — Cria um backup manual
• *!backup limpar* — Remove backups antigos (mantém 5)`;
                await enviarSeguro(destino, { text: menuTexto });
                return;
            }

            if (cmd === '!statusbot' || cmd === '!config' || cmd === '!sist') {
                const dados = lerDados();
                const rk = lerRanking();
                const seg = lerSeguranca();

                const listaSorteio = calcularParticipantesComPeso(dados);
                const totalTickets = listaSorteio.reduce((acc, p) => acc + p.peso, 0);
                const douradaRestante = (dados.horaDouradaAte && Date.now() < dados.horaDouradaAte)
                    ? `Ativa (restam ${Math.ceil((dados.horaDouradaAte - Date.now()) / 60000)} min)`
                    : 'Desativada';

                const estadoSorteio = !dados.aberto
                    ? '🔴 Fechado'
                    : (dados.silencioso ? '🤫 Aberto (Silencioso)' : '🟢 Aberto');

                const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                const diasTxt = (rk.diasAtivos || []).map(d => nomesDias[d]).join(', ');
                const totalUsersRk = Object.keys(rk.usuarios || {}).length;

                const totalAdvs = Object.values(seg.advertencias || {}).filter(q => q > 0).length;

                const resp = `⚙️ *STATUS DOS SISTEMAS • OS GURI BOT* ⚙️

🎲 *SORTEIO*
• *Estado:* ${estadoSorteio}
• *Urna:* ${listaSorteio.length} inscritos (${totalTickets} tickets)
• *Hora Dourada (2x pts):* ${douradaRestante}
• *Grupo vinculado:* ${dados.grupoId ? '✅ Sim' : '⚠️ Nenhum'}

📊 *RANKING AUTOMÁTICO*
• *Estado:* ${rk.ativo ? '🟢 Ativo (1h30 em 1h30)' : '🔴 Pausado'}
• *Janela:* ${String(rk.horaInicio).padStart(2, '0')}:00 às ${String(rk.horaFim).padStart(2, '0')}:30
• *Dias:* ${diasTxt || 'Nenhum'}
• *Contabilizados:* ${totalUsersRk} membros

🛡️ *SEGURANÇA*
• *Anti-Link (Redes liberadas):* ${seg.antilink ? '🟢 Ligado' : '🔴 Desligado'}
• *Filtro Gore / +18:* ${seg.antinsfw ? '🟢 Ligado' : '🔴 Desligado'}
• *Advertências ativas:* ${totalAdvs} membro(s)

🌐 *PAINEL EXTERNO*
• *Túnel Cloudflare:* ${urlTunelAtual ? '🟢 Aberto' : '🔒 Fechado'}`;

                await enviarSeguro(destino, { text: resp });
                return;
            }

            if (cmd === '!status') {
                exec('cat /sys/class/power_supply/battery/capacity /sys/class/power_supply/battery/temp /sys/class/power_supply/battery/status 2>/dev/null', async (err, stdout) => {
                    const linhasBat = (stdout || '').trim().split('\n');
                    const nivel = linhasBat[0] ? `${linhasBat[0]}%` : 'N/A';
                    const tempRaw = parseInt(linhasBat[1]);
                    const temp = !isNaN(tempRaw) ? `${(tempRaw / 10).toFixed(1)}°C` : 'N/A';
                    const estadoBat = linhasBat[2] || 'N/A';

                    let ramTotal = '?';
                    let ramLivre = '?';
                    try {
                        const memInfo = fs.readFileSync('/proc/meminfo', 'utf8');
                        const totalMatch = memInfo.match(/MemTotal:\s+(\d+)/);
                        const availMatch = memInfo.match(/MemAvailable:\s+(\d+)/);
                        ramTotal = totalMatch ? (parseInt(totalMatch[1]) / 1024 / 1024).toFixed(2) : '?';
                        ramLivre = availMatch ? (parseInt(availMatch[1]) / 1024 / 1024).toFixed(2) : '?';
                    } catch (e) {}

                    const segs = Math.floor(process.uptime());
                    const horas = Math.floor(segs / 3600);
                    const mins = Math.floor((segs % 3600) / 60);

                    const statusMsg = `📱 *STATUS DO SERVIDOR (INFINIX HOT 11S)* 📱

🔋 *Bateria:* ${nivel} (${estadoBat})
🌡️ *Temperatura:* ${temp}
🧠 *RAM Livre:* ${ramLivre} GB / ${ramTotal} GB
⏱️ *Bot Online há:* ${horas}h ${mins}min
🌐 *Painel Web:* ${urlTunelAtual ? 'Online (Túnel Ativo)' : 'Apenas Rede Local'}`;
                    await enviarSeguro(destino, { text: statusMsg });
                });
                return;
            }

            if (cmd === '!link') {
                if (urlTunelAtual) {
                    await enviarSeguro(destino, { text: `🌐 *Túnel já está ativo:*\n${urlTunelAtual}\n\n🔑 Senha: \`${SENHA_PAINEL}\`` });
                    return;
                }
                await enviarSeguro(destino, { text: '⏳ Gerando link seguro da Cloudflare...' });
                exec('pkill -9 cloudflared 2>/dev/null; rm -f tunel.log; nohup cloudflared tunnel --url http://localhost:3000 --protocol http2 --edge-ip-version 4 > tunel.log 2>&1 &');

                let tentativas = 0;
                const checar = setInterval(async () => {
                    tentativas++;
                    if (fs.existsSync('tunel.log')) {
                        const log = fs.readFileSync('tunel.log', 'utf8');
                        const match = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
                        if (match) {
                            clearInterval(checar);
                            urlTunelAtual = match[0];
                            await enviarSeguro(destino, { text: `✅ *Link pronto:*\n${urlTunelAtual}\n\n🔑 Senha: \`${SENHA_PAINEL}\`\n_(Mande !fecharlink quando terminar)_` });
                            return;
                        }
                    }
                    if (tentativas >= 20) {
                        clearInterval(checar);
                        await enviarSeguro(destino, { text: '❌ Tempo esgotado ao gerar o link. Tente !link novamente.' });
                    }
                }, 1000);
                return;
            }

            if (cmd === '!fecharlink') {
                exec('pkill -9 cloudflared 2>/dev/null; rm -f tunel.log');
                urlTunelAtual = null;
                await enviarSeguro(destino, { text: '🔒 *Link externo desligado com sucesso!*' });
                return;
            }

            if (cmd === '!atualizar') {
                await enviarSeguro(destino, { text: '🔄 Buscando atualizações no GitHub...' });
                exec('git pull origin main && npm install --omit=dev', async (err, stdout) => {
                    if (err) {
                        await enviarSeguro(destino, { text: `❌ Erro ao atualizar:\n${err.message}` });
                        return;
                    }
                    if (stdout.includes('Already up to date.')) {
                        await enviarSeguro(destino, { text: '✅ O bot já está na versão mais recente!' });
                    } else {
                        await enviarSeguro(destino, { text: `🚀 *Atualizado com sucesso!*\nReiniciando o bot...` });
                        setTimeout(() => process.exit(0), 1000);
                    }
                });
                return;
            }

            // ---- VINCULO GRUPO DE ADMS -> GRUPO ALVO ----
            if (ehGrupo && (cmd.startsWith('!adms') || cmd.startsWith('!vincularadms') || cmd.startsWith('!vincular'))) {
                const partes = cmd.split(' ');
                const alvoVinc = partes[1] ? partes[1].trim() : '';
                if (!alvoVinc || !alvoVinc.includes('@g.us')) {
                    await enviarSeguro(chatId, { text: '⚠️ Use: *!adms <chatIdDoGrupoAlvo>*\nExemplo: *!adms 1234567890@g.us*\n_(Use !grupos para ver os chatIds)_' });
                    return;
                }
                const seg = lerSeguranca();
                seg.vinculosAdms[chatId] = alvoVinc;
                salvarSeguranca(seg);
                await enviarSeguro(chatId, { text: `✅ *Vínculo criado!*\nEste grupo de admins agora consulta as advertências de:\n${alvoVinc}` });
                return;
            }

            if (ehGrupo && (cmd === '!desvincular' || cmd === '!desvincularadms')) {
                const seg = lerSeguranca();
                if (seg.vinculosAdms[chatId]) {
                    delete seg.vinculosAdms[chatId];
                    salvarSeguranca(seg);
                    await enviarSeguro(chatId, { text: '🔓 *Vínculo removido.* Este grupo voltou a consultar as próprias advertências.' });
                } else {
                    await enviarSeguro(chatId, { text: 'ℹ️ Este grupo não tem vínculo ativo.' });
                }
                return;
            }

            if (ehGrupo && (cmd === '!grupos' || cmd === '!listargrupos')) {
                try {
                    const grupos = await sockGlobal.groupFetchAllParticipating();
                    const linhas = Object.entries(grupos).map(([id, meta]) => {
                        return `• ${meta.subject || '(sem nome)'}\n  \`${id}\``;
                    });
                    if (linhas.length === 0) {
                        await enviarSeguro(chatId, { text: 'ℹ️ Nenhum grupo encontrado.' });
                        return;
                    }
                    const txt = `📋 *GRUPOS QUE O BOT PARTICIPA*\n\n${linhas.join('\n')}`;
                    await enviarSeguro(chatId, { text: txt });
                } catch (e) {
                    await enviarSeguro(chatId, { text: `⚠️ Erro ao listar grupos: ${e.message}` });
                }
                return;
            }

            // ---- COMANDOS DE SEGURANÇA ----
            if (cmd === '!antilink on' || cmd === '!antilink off') {
                const seg = lerSeguranca();
                seg.antilink = cmd.endsWith('on');
                salvarSeguranca(seg);
                await enviarSeguro(destino, {
                    text: seg.antilink
                        ? '🛡️ *Anti-Link ATIVADO!* Links de redes sociais seguem liberados, mas links externos/convites serão apagados.'
                        : '🔓 *Anti-Link DESATIVADO.* Todos os links estão liberados.'
                });
                return;
            }

            if (cmd === '!antinsfw on' || cmd === '!antinsfw off') {
                const seg = lerSeguranca();
                seg.antinsfw = cmd.endsWith('on');
                salvarSeguranca(seg);
                await enviarSeguro(destino, { text: seg.antinsfw ? '🔞 *Filtro Anti-Gore / +18 ATIVADO!*' : '🔓 *Filtro Anti-Gore / +18 DESATIVADO.*' });
                return;
            }

            if (ehGrupo && (cmd === '!advs' || cmd === '!advertencias' || cmd === '!listaadv')) {
                const seg = lerSeguranca();
                const grupoAlvo = resolverGrupoModeracao(chatId);
                const prefixo = `${grupoAlvo}_`;
                const entradas = Object.entries(seg.advertencias)
                    .filter(([chave, qtd]) => chave.startsWith(prefixo) && qtd > 0);

                if (entradas.length === 0) {
                    await enviarSeguro(chatId, { text: '✅ *Nenhuma advertência ativa no momento!* Ficha limpa.' });
                    return;
                }

                let listaTxt = `⚠️ *LISTA DE ADVERTÊNCIAS ATIVAS* ⚠️\n\n`;
                const mencoes = [];
                entradas.forEach(([chave, qtd], i) => {
                    const userJid = chave.replace(prefixo, '');
                    const numLimpo = userJid.split('@')[0];
                    listaTxt += `${i + 1}. @${numLimpo} — *${qtd}/3* advertência(s)\n`;
                    mencoes.push(userJid);
                });
                listaTxt += `\n_Use !tiraradv @pessoa para remover ou !adv @pessoa para adicionar._`;
                await enviarSeguro(chatId, { text: listaTxt, mentions: mencoes });
                return;
            }

            if (ehGrupo && (cmd.startsWith('!adv') || cmd.startsWith('!tiraradv'))) {
                const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                const grupoAlvo = resolverGrupoModeracao(chatId);

                if (!alvoId) {
                    await enviarSeguro(chatId, { text: '⚠️ Responda a mensagem da pessoa ou marque `@pessoa` para usar `!adv`, `!adv2` ou `!tiraradv`.' });
                    return;
                }

                if (cmd.startsWith('!tiraradv')) {
                    const seg = lerSeguranca();
                    const prefixo = `${grupoAlvo}_`;
                    const alvoNum = alvoId.split('@')[0];
                    const chaveExata = `${prefixo}${alvoId}`;
                    const chaveAlternativa = Object.keys(seg.advertencias).find(k => k.startsWith(prefixo) && k.includes(alvoNum));
                    const chaveFinal = seg.advertencias[chaveExata] ? chaveExata : (chaveAlternativa || chaveExata);

                    seg.advertencias[chaveFinal] = Math.max(0, (seg.advertencias[chaveFinal] || 0) - 1);
                    if (seg.advertencias[chaveFinal] === 0) delete seg.advertencias[chaveFinal];
                    salvarSeguranca(seg);

                    const restante = seg.advertencias[chaveFinal] || 0;
                    await enviarSeguro(chatId, {
                        text: `✅ Advertência removida de @${alvoNum}. Agora possui *${restante}/3*.`,
                        mentions: [alvoId]
                    });
                    return;
                }

                // !adv2 / !duplo -> 2 advertencias de uma vez
                if (cmd.startsWith('!adv2') || cmd.startsWith('!duplo')) {
                    const motivo = texto.replace(/^!(adv2|duplo)\s*/i, '').replace(/@\d+/g, '').trim() || 'Infração grave (dupla advertência)';
                    await aplicarAdvertencia(grupoAlvo, alvoId, motivo, chatId, 2);
                    return;
                }

                // !adv normal -> 1 advertencia
                const motivo = texto.replace(/^!adv\s*/i, '').replace(/@\d+/g, '').trim() || 'Quebra das regras do grupo';
                await aplicarAdvertencia(grupoAlvo, alvoId, motivo, chatId, 1);
                return;
            }

            // ---- DESCLASSIFICAR / BLACKLIST ----
            if (ehGrupo && cmd.startsWith('!desclassificar')) {
                const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                if (!alvoId) {
                    await enviarSeguro(chatId, { text: '⚠️ Responda a mensagem da pessoa ou marque `@pessoa` para usar `!desclassificar`.' });
                    return;
                }
                const dados = lerDados();
                const antes = dados.participantes.length;
                dados.participantes = dados.participantes.filter(p => p.id !== alvoId);
                if (dados.participantes.length === antes) {
                    await enviarSeguro(chatId, { text: 'ℹ️ Essa pessoa não está inscrita no sorteio atual.' });
                    return;
                }
                salvarDados(dados);
                const numLimpo = alvoId.split('@')[0];
                await enviarSeguro(chatId, {
                    text: `🚫 @${numLimpo} foi *desclassificado* do sorteio atual.`,
                    mentions: [alvoId]
                });
                return;
            }

            if (ehGrupo && (cmd.startsWith('!blacklist') || cmd.startsWith('!bl'))) {
                const seg = lerSeguranca();
                const partes = cmd.split(' ');
                const sub = partes[1] || '';
                const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;

                if (sub === 'list' || sub === 'lista' || cmd === '!blacklist' || cmd === '!bl') {
                    if (seg.blacklist.length === 0) {
                        await enviarSeguro(chatId, { text: '✅ *Blacklist vazia.* Ninguém bloqueado.' });
                        return;
                    }
                    const linhas = seg.blacklist.map((jid, i) => `${i + 1}. @${jid.split('@')[0]}`).join('\n');
                    await enviarSeguro(chatId, {
                        text: `🚫 *BLACKLIST DO SORTEIO* (${seg.blacklist.length})\n\n${linhas}`,
                        mentions: seg.blacklist
                    });
                    return;
                }

                if (sub === 'add' || sub === 'adicionar' || sub === 'on') {
                    if (!alvoId) {
                        await enviarSeguro(chatId, { text: '⚠️ Marque `@pessoa` ou responda a mensagem para adicionar à blacklist.' });
                        return;
                    }
                    if (seg.blacklist.includes(alvoId)) {
                        await enviarSeguro(chatId, { text: `ℹ️ @${alvoId.split('@')[0]} já está na blacklist.`, mentions: [alvoId] });
                        return;
                    }
                    seg.blacklist.push(alvoId);
                    salvarSeguranca(seg);
                    // Remove da urna atual tambem
                    const dados = lerDados();
                    dados.participantes = dados.participantes.filter(p => p.id !== alvoId);
                    salvarDados(dados);
                    await enviarSeguro(chatId, {
                        text: `🚫 @${alvoId.split('@')[0]} adicionado à *blacklist*. Não poderá mais participar dos sorteios.`,
                        mentions: [alvoId]
                    });
                    return;
                }

                if (sub === 'remove' || sub === 'remover' || sub === 'off') {
                    if (!alvoId) {
                        await enviarSeguro(chatId, { text: '⚠️ Marque `@pessoa` ou responda a mensagem para remover da blacklist.' });
                        return;
                    }
                    const idx = seg.blacklist.indexOf(alvoId);
                    if (idx === -1) {
                        await enviarSeguro(chatId, { text: `ℹ️ @${alvoId.split('@')[0]} não está na blacklist.`, mentions: [alvoId] });
                        return;
                    }
                    seg.blacklist.splice(idx, 1);
                    salvarSeguranca(seg);
                    await enviarSeguro(chatId, {
                        text: `✅ @${alvoId.split('@')[0]} removido da blacklist.`,
                        mentions: [alvoId]
                    });
                    return;
                }

                await enviarSeguro(chatId, { text: '⚠️ Use: *!blacklist list*, *!blacklist add @pessoa* ou *!blacklist remove @pessoa*.' });
                return;
            }

            // ---- RESET CONQUISTAS (admin) ----
            if (cmd.startsWith('!resetconquistas')) {
                const partes = cmd.split(' ');
                const sub = partes[1] || '';
                if (sub === 'all' || sub === 'tudo') {
                    salvarConquistas({ usuarios: {}, dias: {} });
                    await enviarSeguro(destino, { text: '🧹 *Conquistas de TODOS zeradas!*' });
                    return;
                }
                const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                if (!alvoId) {
                    await enviarSeguro(destino, { text: '⚠️ Use: *!resetconquistas @pessoa* ou *!resetconquistas all*.' });
                    return;
                }
                const c = lerConquistas();
                if (c.usuarios[alvoId]) {
                    delete c.usuarios[alvoId];
                    salvarConquistas(c);
                    await enviarSeguro(destino, { text: `🧹 Conquistas de @${alvoId.split('@')[0]} zeradas.`, mentions: [alvoId] });
                } else {
                    await enviarSeguro(destino, { text: 'ℹ️ Esse membro não tem conquistas.' });
                }
                return;
            }

            // ---- FORCAR PESO (admin, temporario) ----
            if (ehGrupo && (cmd.startsWith('!forcar2x') || cmd.startsWith('!forcar3x') || cmd.startsWith('!forcar1x'))) {
                const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                if (!alvoId) {
                    await enviarSeguro(chatId, { text: '⚠️ Marque @pessoa ou responda a mensagem: *!forcar2x @pessoa*.' });
                    return;
                }
                const pesoForcado = cmd.startsWith('!forcar3x') ? 3 : (cmd.startsWith('!forcar2x') ? 2 : 1);
                const dados = lerDados();
                if (!dados.grupoId) dados.grupoId = chatId;
                const existente = dados.participantes.find(p => p.id === alvoId);
                if (existente) {
                    existente.forcado = true;
                    existente.pesoForcado = pesoForcado;
                } else {
                    dados.participantes.push({
                        id: alvoId,
                        nome: msg.pushName || 'Forçado',
                        mensagens: 1,
                        forcado: true,
                        pesoForcado
                    });
                }
                salvarDados(dados);
                const numLimpo = alvoId.split('@')[0];
                await enviarSeguro(chatId, {
                    text: `🎯 @${numLimpo} *forçado com peso ${pesoForcado}x* no sorteio atual! (mesmo sem falar)_`,
                    mentions: [alvoId]
                });
                return;
            }

            if (ehGrupo && cmd.startsWith('!removerforcado')) {
                const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                if (!alvoId) {
                    await enviarSeguro(chatId, { text: '⚠️ Marque @pessoa ou responda a mensagem: *!removerforcado @pessoa*.' });
                    return;
                }
                const dados = lerDados();
                const antes = dados.participantes.length;
                dados.participantes = dados.participantes.filter(p => p.id !== alvoId);
                if (dados.participantes.length === antes) {
                    await enviarSeguro(chatId, { text: 'ℹ️ Essa pessoa não está no sorteio.' });
                    return;
                }
                salvarDados(dados);
                await enviarSeguro(chatId, {
                    text: `🚫 @${alvoId.split('@')[0]} removido do sorteio.`,
                    mentions: [alvoId]
                });
                return;
            }

            if (ehGrupo && cmd === '!listarforcados') {
                const dados = lerDados();
                const forcados = dados.participantes.filter(p => p.forcado);
                if (forcados.length === 0) {
                    await enviarSeguro(chatId, { text: 'ℹ️ Nenhum participante forçado no sorteio atual.' });
                    return;
                }
                const linhas = forcados.map((p, i) => `${i + 1}. @${p.id.split('@')[0]} — peso ${p.pesoForcado}x`).join('\n');
                await enviarSeguro(chatId, {
                    text: `🎯 *PARTICIPANTES FORÇADOS* (${forcados.length})\n\n${linhas}`,
                    mentions: forcados.map(p => p.id)
                });
                return;
            }

            // ---- BACKUP / RESTORE (admin) ----
            if (cmd.startsWith('!backup')) {
                const partes = cmd.split(' ');
                const sub = partes[1] || '';
                const alvo = partes[2] || '';

                // Lista backups
                if (!sub || sub === 'list' || sub === 'lista') {
                    const files = fs.readdirSync('.').filter(f => f.startsWith('index.js.bak.')).sort().reverse();
                    if (files.length === 0) {
                        await enviarSeguro(destino, { text: 'ℹ️ Nenhum backup encontrado.' });
                        return;
                    }
                    const linhas = files.slice(0, 15).map((f, i) => {
                        const stat = fs.statSync(f);
                        const data = new Date(stat.mtime).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
                        const kb = (stat.size / 1024).toFixed(1);
                        return `${i + 1}. \`${f}\` — ${data} (${kb} KB)`;
                    }).join('\n');
                    await enviarSeguro(destino, { text: `📦 *BACKUPS DISPONÍVEIS* (${files.length})\n\n${linhas}\n\n_Use !backup <timestamp> para restaurar._` });
                    return;
                }

                // Cria backup manual
                if (sub === 'salvar' || sub === 'save') {
                    const ts = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(/[-: ]/g, '').slice(0, 15);
                    const nome = `index.js.bak.${ts}`;
                    fs.copyFileSync('index.js', nome);
                    await enviarSeguro(destino, { text: `✅ Backup criado: \`${nome}\`` });
                    return;
                }

                // Limpa backups antigos (mantém 5 mais recentes)
                if (sub === 'limpar' || sub === 'clean') {
                    const files = fs.readdirSync('.').filter(f => f.startsWith('index.js.bak.')).sort().reverse();
                    const remover = files.slice(5);
                    remover.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
                    await enviarSeguro(destino, { text: `🧹 ${remover.length} backup(s) antigo(s) removido(s). Mantidos os 5 mais recentes.` });
                    return;
                }

                // Restaura backup específico
                if (sub === 'ultimo' || sub === 'last' || sub === 'restore' || sub === 'restaurar' || /^\d/.test(sub)) {
                    let arquivo = null;
                    if (sub === 'ultimo' || sub === 'last') {
                        const files = fs.readdirSync('.').filter(f => f.startsWith('index.js.bak.')).sort().reverse();
                        arquivo = files[0];
                    } else if (sub === 'restore' || sub === 'restaurar') {
                        const ts = alvo;
                        if (!ts) { await enviarSeguro(destino, { text: '⚠️ Use: *!backup restore <timestamp>* ou *!backup ultimo*.' }); return; }
                        arquivo = 'index.js.bak.' + ts;
                    } else {
                        arquivo = 'index.js.bak.' + sub;
                    }

                    if (!arquivo || !fs.existsSync(arquivo)) {
                        await enviarSeguro(destino, { text: `⚠️ Backup não encontrado: \`${arquivo || '(nenhum)'}\`` });
                        return;
                    }

                    // Valida sintaxe do backup antes de restaurar
                    const { exec } = await import('child_process');
                    const ok = await new Promise((resolve) => {
                        exec(`node --check ${arquivo}`, (err) => resolve(!err));
                    });
                    if (!ok) {
                        await enviarSeguro(destino, { text: `⚠️ O backup \`${arquivo}\` tem erro de sintaxe. Não vou restaurar.` });
                        return;
                    }

                    // Faz backup do atual antes de sobrescrever
                    const tsAtual = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(/[-: ]/g, '').slice(0, 15);
                    fs.copyFileSync('index.js', `index.js.bak.${tsAtual}`);
                    fs.copyFileSync(arquivo, 'index.js');

                    await enviarSeguro(destino, { text: `✅ Backup restaurado: \`${arquivo}\`\n♻️ Reiniciando o bot...` });
                    setTimeout(() => process.exit(0), 1500);
                    return;
                }

                await enviarSeguro(destino, { text: '⚠️ Use: *!backup* (lista), *!backup ultimo*, *!backup <timestamp>*, *!backup salvar*, *!backup limpar*.' });
                return;
            }

            // ---- COMANDOS DO RANKING ----
            // !ranking agora é público (ver bloco acima)

            if (cmd === '!rankingteste') {
                // Usa dados reais se existirem; senao, gera fake para preview
                const rk = lerRanking();
                let usuarios = Object.values(rk.usuarios || {});
                let fake = false;
                if (usuarios.length === 0) {
                    fake = true;
                    usuarios = [
                        { id: '5511999990001@s.whatsapp.net', nome: 'Carlos Silva', mensagens: 187 },
                        { id: '5511999990002@s.whatsapp.net', nome: 'Marina Souza', mensagens: 142 },
                        { id: '5511999990003@s.whatsapp.net', nome: 'Pedro Oliveira', mensagens: 118 },
                        { id: '5511999990004@s.whatsapp.net', nome: 'Juliana Costa', mensagens: 96 },
                        { id: '5511999990005@s.whatsapp.net', nome: 'Rafael Almeida', mensagens: 74 },
                        { id: '5511999990006@s.whatsapp.net', nome: 'Beatriz Lima', mensagens: 63 },
                        { id: '5511999990007@s.whatsapp.net', nome: 'Lucas Ferreira', mensagens: 51 },
                        { id: '5511999990008@s.whatsapp.net', nome: 'Camila Rocha', mensagens: 42 },
                        { id: '5511999990009@s.whatsapp.net', nome: 'Bruno Martins', mensagens: 35 },
                        { id: '5511999990010@s.whatsapp.net', nome: 'Amanda Nogueira', mensagens: 29 }
                    ];
                }
                try {
                    const buffer = gerarImagemRanking(usuarios, fake ? 'PREVIEW (dados fake)' : 'TESTE (dados reais)');
                    await enviarSeguro(destino, {
                        image: buffer,
                        mimetype: 'image/png',
                        caption: fake
                            ? '📊 *RANKING DE ATIVIDADE — PREVIEW*\n_Dados fake para você ver como vai ficar._'
                            : '📊 *RANKING DE ATIVIDADE — TESTE*\n_Dados reais do ranking atual._'
                    });
                } catch (e) {
                    registrarLog('ERRO', `Falha ao gerar imagem do ranking teste: ${e.message}`);
                    await enviarSeguro(destino, { text: `⚠️ Falha ao gerar imagem: ${e.message}` });
                }
                return;
            }

            if (cmd === '!zerarranking') {
                const rk = lerRanking();
                rk.usuarios = {};
                salvarRanking(rk);
                await enviarSeguro(destino, { text: '🧹 *Placar do ranking zerado!* Nova contagem iniciada.' });
                return;
            }

            if (cmd.startsWith('!horarioranking')) {
                const partes = cmd.split(' ');
                const ini = parseInt(partes[1]);
                const fim = parseInt(partes[2]);
                if (isNaN(ini) || isNaN(fim) || ini < 0 || ini > 23 || fim < 0 || fim > 23) {
                    await enviarSeguro(destino, { text: '⚠️ Use: *!horarioranking 08 23* (hora de início e hora final, de 0 a 23).' });
                    return;
                }
                const rk = lerRanking();
                rk.horaInicio = ini;
                rk.horaFim = fim;
                salvarRanking(rk);
                await enviarSeguro(destino, { text: `⏰ *Horário do ranking atualizado!*\nVai enviar de 1h30 em 1h30 das *${String(ini).padStart(2, '0')}:00* até *${String(fim).padStart(2, '0')}:30*.` });
                return;
            }

            if (cmd.startsWith('!diasranking')) {
                const partes = cmd.split(' ');
                if (!partes[1]) {
                    await enviarSeguro(destino, { text: '⚠️ Use: *!diasranking 0,1,2,3,4,5,6*\n_(0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sáb)_' });
                    return;
                }
                const dias = partes[1].split(',').map(d => parseInt(d.trim())).filter(d => d >= 0 && d <= 6);
                const rk = lerRanking();
                rk.diasAtivos = dias;
                salvarRanking(rk);
                const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                await enviarSeguro(destino, { text: `📅 *Dias ativos do ranking:* ${dias.map(d => nomesDias[d]).join(', ')}` });
                return;
            }

            if (ehGrupo) {
                if (cmd === '!ativarranking') {
                    const rk = lerRanking();
                    rk.ativo = true;
                    rk.grupoId = chatId;
                    salvarRanking(rk);
                    await enviarSeguro(chatId, { text: `📊 *Ranking automático ativado neste grupo!*\n⏰ Envio a cada 1h30 das *${String(rk.horaInicio).padStart(2, '0')}:00* às *${String(rk.horaFim).padStart(2, '0')}:30*.` });
                    return;
                }

                if (cmd === '!desativarranking') {
                    const rk = lerRanking();
                    rk.ativo = false;
                    salvarRanking(rk);
                    await enviarSeguro(chatId, { text: '⏸️ *Envio automático do ranking pausado.*' });
                    return;
                }

                // ---- HORA DOURADA (2x pontos no ranking) ----
                if (cmd.startsWith('!horadourada')) {
                    const dados = lerDados();
                    if (!dados.aberto || dados.grupoId !== chatId) {
                        await enviarSeguro(chatId, { text: '⚠️ Abra o sorteio primeiro (`!abrir` ou `!abrirsilencioso`) antes de ativar a Hora Dourada!' });
                        return;
                    }
                    const mins = parseInt(cmd.split(' ')[1]) || 30;
                    dados.horaDouradaAte = Date.now() + mins * 60 * 1000;
                    salvarDados(dados);
                    await enviarSeguro(chatId, {
                        text: `🌟 *HORA DOURADA ATIVADA POR ${mins} MINUTOS!* 🌟\n\nDurante esse tempo, *cada mensagem enviada no chat vale por 2x pontos* na corrida pelo Top 10! Bora subir no ranking! ⚡🔥`
                    });
                    return;
                }

                if (cmd === '!fechardourada') {
                    const dados = lerDados();
                    dados.horaDouradaAte = 0;
                    salvarDados(dados);
                    await enviarSeguro(chatId, { text: '🔒 *Hora Dourada encerrada manualmente.*' });
                    return;
                }

                // ---- CONTROLES DO SORTEIO ----
                if (cmd === '!abrir') {
                    const dados = lerDados();
                    dados.aberto = true;
                    dados.silencioso = false;
                    dados.grupoId = chatId;
                    salvarDados(dados);
                    await enviarSeguro(chatId, { text: '🎲 *SORTEIO ABERTO!*\nQualquer mensagem enviada aqui no grupo agora já garante sua vaga! _(Top 3 = 3x, Top 4-10 = 2x chances)_' });
                    return;
                }
                if (cmd === '!abrirsilencioso') {
                    const dados = lerDados();
                    dados.aberto = true;
                    dados.silencioso = true;
                    dados.grupoId = chatId;
                    salvarDados(dados);
                    await enviarSeguro(chatId, { react: { text: '🤫', key: msg.key } });
                    return;
                }
                if (cmd === '!fechar') {
                    const dados = lerDados();
                    dados.aberto = false;
                    dados.silencioso = false;
                    dados.horaDouradaAte = 0;
                    salvarDados(dados);
                    await enviarSeguro(chatId, gerarResumoFechamento(dados));
                    return;
                }
            }
            return;
        }

        // ================= CONTAGEM CONTÍNUA NO GRUPO (RANKING + SORTEIO) =================
        if (ehGrupo && !msg.key.fromMe && participanteId) {
            const rk = lerRanking();
            if (rk.grupoId === chatId) {
                if (!rk.usuarios[participanteId]) {
                    rk.usuarios[participanteId] = { id: participanteId, nome: nomeContato, mensagens: 0 };
                }
                rk.usuarios[participanteId].mensagens += 1;
                rk.usuarios[participanteId].nome = nomeContato || rk.usuarios[participanteId].nome;
                salvarRanking(rk);

                try {
                    const horaSP = parseInt(new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }));
                    const novas = verificarConquistasMensagem(participanteId, nomeContato, rk.usuarios[participanteId].mensagens, horaSP);
                    for (const nid of novas) {
                        const def = CONQUISTAS.find(c => c.id === nid);
                        if (def) {
                            await enviarSeguro(chatId, {
                                text: `🏆 *NOVA CONQUISTA!*\n\n@${participanteId.split('@')[0]} desbloqueou: *${def.nome}*\n_${def.desc}_`,
                                mentions: [participanteId]
                            });
                        }
                    }
                } catch (e) { registrarLog('ERRO', `Conquistas: ${e.message}`); }
            }

            const dados = lerDados();
            if (dados.aberto && dados.grupoId === chatId) {
                const naHoraDourada = Boolean(dados.horaDouradaAte && Date.now() < dados.horaDouradaAte);
                const pontosMsg = naHoraDourada ? 2 : 1;
                const existente = dados.participantes.find(p => p.id === participanteId);

                if (existente) {
                    existente.mensagens = (existente.mensagens || 1) + pontosMsg;
                    existente.nome = nomeContato || existente.nome;
                    salvarDados(dados);
                } else {
                    dados.participantes.push({
                        id: participanteId,
                        nome: nomeContato,
                        mensagens: pontosMsg
                    });
                    salvarDados(dados);
                    await enviarSeguro(chatId, { react: { text: naHoraDourada ? '⚡' : '🎟️', key: msg.key } });
                }
            }
        }
    }
}

iniciarBot();
// teste auto-commit 1797699610
// teste auto-commit 1797699756
