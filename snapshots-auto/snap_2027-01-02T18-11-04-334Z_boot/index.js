import { prepareWAMessageMedia as _figPrepareMedia, generateWAMessageFromContent as _figGenMessage, getMediaKeys as _figGetMediaKeys, proto as _figProto } from '@whiskeysockets/baileys';
import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, downloadMediaMessage } from '@whiskeysockets/baileys';
import pino from 'pino';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { exec, execFile, spawn } from 'child_process';
import crypto from 'crypto';
import qrcode from 'qrcode-terminal';
import { createCanvas, Image } from '@napi-rs/canvas';
import 'dotenv/config';
import { registrarMensagem, gerarInsights, flushAnalytics, obterUltimaAtividadePorChat, verificarMarcoInsights10k } from './analytics.js';
import { resolverJidReal } from './jid.js';
import { executarPerfil, gerarCardPerfil } from './perfil.js';
import { registrarMensagemGuriCoin, usuarioTemBoost2xAtivo, obterTagUsuarioEco, obterCustomizacaoPerfilEco, lerEconomia, salvarEconomia, garantirUsuarioEco, processarComandosEconomia, tickCobrancaAgiota } from './economia.js';
import { processarComandosApostas, processarJogadaPptPrivado, obterPartidasAtivas, reembolsarPartidasAtivas, jogadorEstaNoBlackjack } from './apostas.js';
import { processarComandosFnaf, obterPartidasFnafAtivas } from './fnaf.js';
import { processarModosV2Fnaf } from './fnaf-extra2.js';
import { processarComandosGwyf, obterPartidasGwyfAtivas, reembolsarPartidasGwyfAtivas, jogadorEstaNoGwyf } from './cassino-gwyf.js';
import { lerPatoMissoes, salvarPatoMissoes, registrarProgressoMissao, tickPegaOPato, registrarMensagemPatoMetaSecreta, forcarSpawnPato, forcarSpawnPatoLendario, iniciarChuvaDePatos, tentarCapturarPato, formatarPainelMissoes } from './pato-missoes.js';
import {carregarXp, obterPatente, PATENTES, alterarXpUsuario } from './xp.js';
import { registrarXpMsg, listaRankingSemanal, fecharSemana, iniciarSemana, formatarHall, formatarXpUsuario, flushXp, resetarXpUsuario } from './xp.js';
import { executarDesaparecido } from './desaparecido.js';
import { executarQc } from './qc.js';
import { executarTribunal, processarComandoTribunal, processarPvTribunal } from './tribunal.js';

import { executarQi } from './qi.js';
import { iniciarBackupUltraAutomatico, criarSnapshotCompleto, listarSnapshots, restaurarSnapshot } from './backup-auto.js';
import { registrarRotasPainel, processarComandoCustom } from './painel-api.js';


// === INJETOR DE EXIF WHATSAPP PARA WEBP ===
function _injetarExifFigurinha(webpBuf, packName = 'Os Guri Bot', author = 'Resenha') {
    try {
        if (!Buffer.isBuffer(webpBuf) || webpBuf.length < 12) return webpBuf;
        if (webpBuf.toString('ascii', 0, 4) !== 'RIFF' || webpBuf.toString('ascii', 8, 12) !== 'WEBP') return webpBuf;

        const json = JSON.stringify({
            'sticker-pack-id': 'com.osguri.bot.stickers',
            'sticker-pack-name': packName,
            'sticker-pack-publisher': author,
            'emojis': ['🔊', '🔥']
        });
        const jsonBuf = Buffer.from(json, 'utf8');
        const exifHeader = Buffer.from([
            0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00,
            0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
            0x00, 0x00, 0x16, 0x00, 0x00, 0x00
        ]);
        exifHeader.writeUInt32LE(jsonBuf.length, 14);
        const exifPayload = Buffer.concat([exifHeader, jsonBuf]);
        const pad = exifPayload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);

        const exifChunkHeader = Buffer.alloc(8);
        exifChunkHeader.write('EXIF', 0, 4, 'ascii');
        exifChunkHeader.writeUInt32LE(exifPayload.length, 4);

        const chunks = [];
        let pos = 12;
        let hasVP8X = false;
        let hasAlpha = false;
        let vp8xIdx = -1;

        while (pos + 8 <= webpBuf.length) {
            const fourcc = webpBuf.toString('ascii', pos, pos + 4);
            const size = webpBuf.readUInt32LE(pos + 4);
            const paddedSize = size + (size % 2);
            const end = Math.min(webpBuf.length, pos + 8 + paddedSize);
            if (fourcc !== 'EXIF') {
                if (fourcc === 'VP8X') {
                    hasVP8X = true;
                    vp8xIdx = chunks.length;
                } else if (fourcc === 'ALPH' || fourcc === 'VP8L') {
                    hasAlpha = true;
                }
                chunks.push(Buffer.from(webpBuf.subarray(pos, end)));
            }
            pos += 8 + paddedSize;
        }

        if (hasVP8X && vp8xIdx >= 0 && chunks[vp8xIdx].length >= 12) {
            chunks[vp8xIdx][8] = chunks[vp8xIdx][8] | 0x08;
        } else if (!hasVP8X) {
            const vp8x = Buffer.alloc(18);
            vp8x.write('VP8X', 0, 4, 'ascii');
            vp8x.writeUInt32LE(10, 4);
            vp8x[8] = 0x08 | (hasAlpha ? 0x10 : 0x00);
            vp8x[12] = 0xFF; vp8x[13] = 0x01; vp8x[14] = 0x00;
            vp8x[15] = 0xFF; vp8x[16] = 0x01; vp8x[17] = 0x00;
            chunks.unshift(vp8x);
        }

        chunks.push(exifChunkHeader, exifPayload, pad);
        const body = Buffer.concat(chunks);
        const riffHeader = Buffer.alloc(12);
        riffHeader.write('RIFF', 0, 4, 'ascii');
        riffHeader.writeUInt32LE(4 + body.length, 4);
        riffHeader.write('WEBP', 8, 4, 'ascii');

        return Buffer.concat([riffHeader, body]);
    } catch (_) {
        return webpBuf;
    }
}

// === FIGURINHA NATIVA COM SOM (PROTOBUF 134 -> 1 -> 26 -> 26) ===
import { createCipheriv as _figCreateCipheriv, createHash as _figCreateHash, createHmac as _figCreateHmac, timingSafeEqual as _figTimingSafeEqual } from 'node:crypto';

const _FIELD_STICKER = 26;
const _FIELD_STICKER_AUDIO = 26;
const _FIELD_SOUND_WRAPPER = 134;
const _FIELD_FUTURE_PROOF_MESSAGE = 1;
const _SIDECAR_CHUNK = 64 * 1024;
const _SOUND_STICKER_BYTES = Symbol.for('bot-figurinha-som.wrapper');

function _figVarint(value) {
    const bytes = [];
    do {
        let byte = value % 128;
        value = Math.floor(value / 128);
        if (value) byte |= 0x80;
        bytes.push(byte);
    } while (value);
    return Buffer.from(bytes);
}

function _figLengthField(field, payload) {
    return Buffer.concat([_figVarint(field * 8 + 2), _figVarint(payload.length), payload]);
}

function _buildSoundStickerWrapper(sticker, audio) {
    const stickerBytes = Buffer.concat([
        _figProto.Message.StickerMessage.encode(sticker).finish(),
        _figLengthField(_FIELD_STICKER_AUDIO, _figProto.Message.AudioMessage.encode(audio).finish()),
    ]);
    const innerMessage = _figLengthField(_FIELD_STICKER, stickerBytes);
    return _figLengthField(_FIELD_FUTURE_PROOF_MESSAGE, innerMessage);
}

let _soundStickerEncoderInstalled = false;
function _installSoundStickerEncoder() {
    if (_soundStickerEncoderInstalled) return;
    const original = _figProto.Message.encode;
    _figProto.Message.encode = function encode(message, writer) {
        const wrapper = message?.[_SOUND_STICKER_BYTES];
        if (!wrapper) return original.call(_figProto.Message, message, writer);
        const { stickerMessage: _visibleOnlyToBaileys, ...rest } = message;
        const out = original.call(_figProto.Message, rest, writer);
        out.uint32(_FIELD_SOUND_WRAPPER * 8 + 2).bytes(wrapper);
        return out;
    };
    _soundStickerEncoderInstalled = true;
}

async function _createAudioStreamingSidecar(audioBuf, mediaKey, fileEncSha256) {
    const { iv, cipherKey, macKey } = await _figGetMediaKeys(Buffer.from(mediaKey), 'audio');
    if (!iv || !cipherKey || !macKey) throw new Error('Falha ao derivar chaves do áudio.');
    const cipher = _figCreateCipheriv('aes-256-cbc', cipherKey, iv);
    const encrypted = Buffer.concat([cipher.update(audioBuf), cipher.final()]);
    const mac = _figCreateHmac('sha256', macKey).update(iv).update(encrypted).digest().subarray(0, 10);
    const hash = _figCreateHash('sha256').update(encrypted).update(mac).digest();
    if (hash.length !== fileEncSha256.length || !_figTimingSafeEqual(hash, Buffer.from(fileEncSha256))) {
        throw new Error('Hash do áudio cifrado não confere.');
    }
    const parts = [];
    for (let start = 0; start < encrypted.length; start += _SIDECAR_CHUNK) {
        const previous = start === 0 ? iv : encrypted.subarray(start - 16, start);
        const chunk = encrypted.subarray(start, start + _SIDECAR_CHUNK);
        parts.push(_figCreateHmac('sha256', macKey).update(previous).update(chunk).digest().subarray(0, 10));
    }
    return Buffer.concat(parts);
}

async function _enviarFigurinhaComSomNativa(socket, jid, stickerBuf, audioBuf, duracaoSegundos, quotedMsg) {
    if (!socket?.user?.id) throw new Error('Socket ainda não autenticado.');
    const uploadOpts = { upload: socket.waUploadToServer, mediaUploadTimeoutMs: 60000 };

    const [visual, sound] = await Promise.all([
        _figPrepareMedia({ sticker: stickerBuf, isAnimated: true, width: 512, height: 512 }, uploadOpts),
        _figPrepareMedia({ audio: audioBuf, mimetype: 'audio/ogg; codecs=opus', seconds: 1 }, uploadOpts)
    ]);

    if (!visual.stickerMessage) throw new Error('Falha ao preparar visual da figurinha.');
    const audioMessage = sound.audioMessage;
    if (!audioMessage?.mediaKey || !audioMessage.fileEncSha256) throw new Error('Falha ao preparar áudio da figurinha.');

    audioMessage.streamingSidecar = await _createAudioStreamingSidecar(audioBuf, audioMessage.mediaKey, audioMessage.fileEncSha256);
    audioMessage.seconds = Math.max(1, Math.min(30, Math.ceil(duracaoSegundos || 1)));

    const message = _figGenMessage(jid, visual, { userJid: socket.user.id, quoted: quotedMsg });
    const content = message.message;
    if (!content?.stickerMessage || !message.key?.id) throw new Error('Falha ao montar envelope da figurinha com som.');

    content.stickerMessage.isAnimated = true;
    content[_SOUND_STICKER_BYTES] = _buildSoundStickerWrapper(content.stickerMessage, audioMessage);
    _installSoundStickerEncoder();

    await socket.relayMessage(jid, content, { messageId: message.key.id });
    return message.key.id;
}





const ARQUIVO_DB = './sorteio.json';
const ARQUIVO_RANKING = './ranking.json';
const ARQUIVO_SEGURANCA = './seguranca.json';
const ARQUIVO_RANKING_BG = './ranking-bg.png';
const ARQUIVO_RANKING_CONFIG = './ranking-config.json';
const ARQUIVO_CONQUISTAS = './conquistas.json';
const PASTA_LOGS = './logs';
const SESSAO_DIR = path.resolve('./sessao_auth');

const SENHA_PAINEL = process.env.SENHA_PAINEL || '29';
const ADMINS_BOT = (process.env.NUMEROS_ADMINS || '')
    .split(',')
    .map(n => n.replace(/\D/g, '').trim())
    .filter(Boolean);

const INTERVALO_RANKING_MIN = 90;
const VERSAO_WA_FALLBACK = [2, 3000, 1015901412];
const FLUSH_INTERVAL_MS = 10000;
const MAX_MEDIA_FIG_BYTES = 15 * 1024 * 1024;
const confirmacaoReset = new Map();
const estadoResenha = { falantes: new Map(), ultimoInicio: 0 };
const cooldownReplyPar = new Map();
const cooldownUltrapassagem = new Map();
const relampagoGanhos = new Map();
const relampagoSpammers = new Set();
const spamTracker = new Map();
let timerRelampago = null;

function prepararListaRankingComDeltas(rk, atualizarSnapshot = false) {
    const prev = rk.posicoesAnteriores || {};
    const ordenados = Object.values(rk.usuarios || {})
        .filter(u => (u.mensagens || 0) > 0)
        .sort((a, b) => (b.mensagens || 0) - (a.mensagens || 0));
    const temAnterior = Object.keys(prev).length > 0;
    const novoSnapshot = {};
    const comDelta = ordenados.map((u, idx) => {
        const posAtual = idx + 1;
        novoSnapshot[u.id] = posAtual;
        let deltaPos = 0;
        let ehNovo = false;
        if (temAnterior) {
            if (prev[u.id] === undefined || prev[u.id] > 10) ehNovo = posAtual <= 10;
            else deltaPos = prev[u.id] - posAtual;
        }
        const ehRei = posAtual === 1 && rk.bountyLiderId === u.id;
        return { ...u, deltaPos, ehNovo, ehRei };
    });
    if (atualizarSnapshot) {
        rk.posicoesAnteriores = novoSnapshot;
        salvarRanking(rk, true);
    }
    return comDelta;
}

function gerarLegendaCompetitiva(lista) {
    if (!lista || lista.length < 2) return '_Top 10 mais ativos do grupo_';
    const linhas = [];
    const p1 = lista[0], p2 = lista[1];
    if (p1 && p2) {
        const dif1 = (p1.mensagens || 0) - (p2.mensagens || 0);
        if (dif1 <= 20) linhas.push(`🚨 *ALERTA NO TRONO!* *${p2.nome}* tá colado a *${dif1} msgs* de derrubar *${p1.nome}* e levar +25 msgs!`);
        else if (dif1 <= 120) linhas.push(`⚔️ *DISPUTA PELO 1º:* *${p2.nome}* precisa de *${dif1} msgs* pra derrubar *${p1.nome}* (Bounty +25 msgs)!`);
        else linhas.push(`👑 *${p1.nome}* segura a coroa com *${dif1} msgs* de folga — quem derrubar leva *+25 msgs*!`);
    }
    if (lista.length >= 4) {
        const p3 = lista[2], p4 = lista[3];
        const dif3 = (p3.mensagens || 0) - (p4.mensagens || 0);
        if (dif3 <= 80) linhas.push(`🔥 *PÓDIO (3x) EM RISCO:* *${p4.nome}* está a apenas *${dif3} msgs* de tomar o 3º lugar de *${p3.nome}*!`);
    }
    if (lista.length >= 11) {
        const p10 = lista[9], p11 = lista[10];
        const dif10 = (p10.mensagens || 0) - (p11.mensagens || 0);
        if (dif10 <= 70) linhas.push(`💀 *BEIRA DA DEGOLA:* *${p11.nome}* (11º) tá a *${dif10} msgs* de expulsar *${p10.nome}* do Top 10!`);
    }
    return linhas.length ? linhas.join('\n') : '_Disputa aberta no Top 10!';
}

async function finalizarHoraRelampago(manual = false) {
    if (timerRelampago) { clearTimeout(timerRelampago); timerRelampago = null; }
    const dados = lerDados();
    const chatAlvo = dados.relampagoGrupoId || lerRanking().grupoId || dados.grupoId;
    if (!dados.relampagoAte) return false;
    dados.relampagoAte = 0;
    dados.relampagoGrupoId = '';
    salvarDados(dados, true);
    relampagoGanhos.clear();
    relampagoSpammers.clear();
    spamTracker.clear();
    if (chatAlvo && sockGlobal) {
        await enviarSeguro(chatAlvo, {
            text: manual
                ? '🔒 *HORA RELÂMPAGO ENCERRADA!* Os pontos voltaram ao normal.'
                : '⚡ *HORA RELÂMPAGO ENCERRADA!* O tempo acabou — pontos voltaram a 1x.'
        });
    }
    return true;
}
let timerUltimoAto = null;

function limparTimerUltimoAto() {
    if (timerUltimoAto) { clearTimeout(timerUltimoAto); timerUltimoAto = null; }
}

async function finalizarUltimoAto(motivoManual = false) {
    limparTimerUltimoAto();
    const dados = lerDados();
    const chatAlvo = dados.ultimoAtoGrupoId || dados.grupoId || lerRanking().grupoId;
    if (!dados.ultimoAtoAte) return false;
    dados.ultimoAtoAte = 0;
    dados.ultimoAtoGrupoId = '';
    salvarDados(dados, true);
    try { flushCachesPendentes(); } catch (_) {}
    if (chatAlvo && sockGlobal) {
        await enviarSeguro(chatAlvo, {
            text: motivoManual
                ? '🔒 *ÚLTIMO ATO ENCERRADO MANUALMENTE!*\n\nAnti-flood voltou, figurinhas pararam de contar e os pontos voltaram ao normal.'
                : '🔥 *ÚLTIMO ATO ENCERRADO!* 🔥\n\nOs 3 minutos de caos acabaram! Anti-flood voltou, figurinhas não contam mais e os pontos voltaram ao normal.'
        });
    }
    return true;
}

if (!fs.existsSync(PASTA_LOGS)) fs.mkdirSync(PASTA_LOGS, { recursive: true });

function registrarLog(categoria, detalhe) {
    try {
        const agoraStr = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        const dataHoje = agoraStr.split(' ')[0];
        const arquivo = `${PASTA_LOGS}/bot-${dataHoje}.log`;
        fs.appendFileSync(arquivo, `[${agoraStr}] [${categoria}] ${detalhe}\n`, 'utf8');
    } catch (e) {}
}

process.on('unhandledRejection', (err) => {
    const msg = err?.stack || err?.message || String(err);
    console.error('[ERRO NÃO TRATADO - PROMISE]', msg);
    registrarLog('ERRO', `unhandledRejection: ${msg}`);
});

process.on('uncaughtException', (err) => {
    const msg = err?.stack || err?.message || String(err);
    console.error('[EXCEÇÃO NÃO CAPTURADA]', msg);
    registrarLog('ERRO', `uncaughtException: ${msg}`);
});

export const CONQUISTAS = [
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
    { id: 'adv', nome: '⚠️ Irresponsável', desc: 'Toma uma advertência', desativada: true },
    { id: 'seq_3dias', nome: '🔥 Sequência Insana', desc: 'Manda mensagem em 3 dias seguidos', secreta: true },
    { id: 'artista_fig', nome: '🎨 Artista', desc: 'Cria a primeira figurinha usando !fig ou !figsom', secreta: true },
    { id: 'velocista', nome: '⚡ Velocista', desc: 'Primeiro a garantir vaga após abrir o sorteio', secreta: true },
    { id: 'sobrevivente', nome: '💀 Sobrevivente', desc: 'Fica por um triz com 2/3 advertências', secreta: true, desativada: true },
    { id: 'tagarela_2000', nome: '🎙️ Tagarela Supremo', desc: 'Atinge 2.000 mensagens no grupo', secreta: true },
    { id: 'na_trave', nome: '🥅 Na Trave!', desc: 'Ficou em 11º lugar no fechamento semanal de segunda-feira' },
    { id: 'derrubou_rei', nome: '👑 Derrubou o Rei', desc: 'Ultrapassou o 1º lugar do ranking (Caça ao Líder)' },
    { id: 'endoidou_prof', nome: '🎓 Endoidou o Professor', desc: 'Fez 10 pessoas diferentes responderem suas mensagens no mesmo dia' },
    { id: 'gameplay_clt', nome: '👷 Gameplay de CLT', desc: 'Mandou mensagem nos 3 turnos do mesmo dia (manhã, tarde e noite)' },
    { id: 'cacador_patos', nome: '🦆 Caçador de Patos', desc: 'Capturou seu primeiro pato no evento Pega o Pato' },
    { id: 'pato_lendario', nome: '👑🦆 Rei do Lago', desc: 'Capturou um Pato Lendário Supremo no RNG' },
    { id: 'mestre_missoes', nome: '📋 CLT Exemplar', desc: 'Completou todas as 4 missões diárias no mesmo dia' },
    { id: 'elon_mosca', nome: '🚀 Elon Mosca', desc: 'Assumiu o 1º lugar dos mais ricos em GuriCoins da Central' },
    { id: 'fnaf_facil', nome: '🐻 Vigia Noturno', desc: 'Venceu o Quiz de FNAF no modo Fácil' },
    { id: 'fnaf_normal', nome: '🍕 Especialista da Fazbear', desc: 'Venceu o Quiz de FNAF no modo Normal' },
    { id: 'fnaf_dificil', nome: '🟣 Mestre da Lore (Afton)', desc: 'Venceu o Quiz de FNAF no modo Difícil' },
    { id: 'fnaf_maratona', nome: '👑 Sobrevivente da Noite 6', desc: 'Venceu a Maratona de 10 perguntas do Quiz de FNAF' },
    { id: 'fnaf_infinito', nome: '♾️ Sobrevivente Infinito', desc: 'Venceu uma sessão do Modo Infinito do Quiz da Lore de FNAF' },
    { id: 'fnaf_inf_top3', nome: '🥉 Guarda da Noite Infinita', desc: 'Entrou no Top 3 do Ranking do FNAF Infinito' },
    { id: 'fnaf_inf_top1', nome: '👑 Lenda da Fazbear (Top 1 Infinito)', desc: 'Assumiu o 1º lugar do Ranking do FNAF Infinito' },
    { id: 'fnaf_streak_20', nome: '🧠🟣 Teórico do Core', desc: 'Acertou 20 perguntas seguidas sem errar no !fnaf infinito' },
    { id: 'fnaf_10_vitorias', nome: '📼👻 Sobrevivente das 6 AM', desc: 'Venceu 10 partidas do Quiz de FNAF' },
    { id: 'fnaf_100_acertos', nome: '🍕🔪 Colecionador de Remnant', desc: 'Alcançou 100 acertos acumulados no !fnaf top' },
    { id: 'fnaf_salvage_win', nome: '🔧🤖 Técnico do Beco', desc: 'Concluiu um Salvamento no Beco em !fnaf salvage' },
    { id: 'fnaf_salvage_perfeito', nome: '💼🔥 Salvamento Perfeito (5/5)', desc: 'Sobreviveu às 5 fitas seguidas no !fnaf salvage' },
    { id: 'fnaf_enigma_mestre', nome: '🧩🔍 Detetive da Lore', desc: 'Acertou um desafio no !fnaf enigma' },
    { id: 'fnaf_caixa_6am', nome: '🎵🎁 Guardião da Puppet', desc: 'Chegou às 6 AM mantendo a corda em !fnaf caixa' },
    { id: 'fnaf_ucn_duelista', nome: '⚔️🐻 Campeão 50/20 (UCN)', desc: 'Venceu um duelo 1v1 no !fnaf ucn' },
    { id: 'fnaf_detetive_mimic', nome: '🕵️✅ Caçador do Mimic', desc: 'Desmascarou o impostor em !fnaf impostor' },
    { id: 'fnaf_mimic_mestre', nome: '🤖🎭 Mestre do Disfarce (The Mimic)', desc: 'Enganou todo o grupo como impostor em !fnaf impostor' },
    { id: 'fnaf_plushtrap_x', nome: '🐰🔦 Reflexo no X', desc: 'Flagrou o Plushtrap exatamente em cima do X em !fnaf plushtrap' },
    { id: 'fnaf_mecanico_elite', nome: '🔧⚡ Engenheiro da Fazbear', desc: 'Concluiu a manutenção perfeita em !fnaf conserto' },
    { id: 'fnaf_tycoon_dono', nome: '🍕👑 Magnata da Pizzaria', desc: 'Fechou 5 dias de lucro sem processos em !fnaf pizzaria' },
    { id: 'fnaf_vigia_mestre', nome: '📹🛡️ Mestre da Vigilância', desc: 'Venceu um duelo psicológico 1v1 em !fnaf vigia' },
    { id: 'fnaf_springlock_sobrevivente', nome: '🎭💦 Sangue Frio (Springlock)', desc: 'Sobreviveu ao traje Springlock em !fnaf springlock' },
    { id: 'fnaf_roleta_rei', nome: '🎲💀 Rei da Roleta', desc: 'Foi o último vivo em !fnaf roleta' },
    { id: 'virada_2027', nome: '🎆🥂 Feliz 2027!', desc: 'Celebrou a chegada de 2027 no evento de Ano Novo do grupo' },
    { id: 'drop_anonovo_2027', nome: '🎁✨ Pegou o Drop de Ano Novo', desc: 'Abriu um Baú da Virada ou pegou um Pato no Drop de Ano Novo 2027' },
    { id: 'champanhe_2027', nome: '🍾👑 Estourando Champanhe', desc: 'Tirou o Baú Dourado Imperial no Drop de Ano Novo 2027' },
    { id: 'pato_anonovo_2027', nome: '🦆🎆 Caçador da Virada', desc: 'Capturou um Pato durante a Chuva de Ano Novo 2027' },
    { id: 'primeiro_2027', nome: '⏰🕛 Primeiro Segundo de 2027', desc: 'Foi o primeiro do grupo a dar !brinde2027 no evento de Ano Novo' },
    { id: 'veterano_2026_2027', nome: '🎊🔥 Veterano 2026 → 2027', desc: 'Tinha conquistas em 2026 e celebrou a virada para 2027' },
    { id: 'cassino_falido', nome: '💀💸 Falido Oficial', desc: 'Zerou a carteira e o banco apostando no cassino' },
    { id: 'agiota_vip', nome: '🦈🏦 Cliente VIP do Agiota', desc: 'Quitou um empréstimo com o Agiota' },
    { id: 'rinha_5_seguidas', nome: '🐓👑 Galo de Briga Imbatível', desc: 'Venceu 5 rinhas seguidas no !rinha' },
    { id: 'sniper_patos', nome: '🦆🔫 Sniper de Patos', desc: 'Capturou 3 patos no mesmo dia' },
    { id: 'pix_generoso', nome: '🎁🤝 Mão Aberta', desc: 'Fez um !pix de 500 GC ou mais para outro membro' },
    { id: 'secreta_its_me', nome: '👁️🖤 IT\'S ME', desc: '??? (Mistério absoluto da Fazbear)', secreta: true, ultraSecreta: true },
    { id: 'secreta_1987', nome: '🐻📞 A Mordida de 87', desc: '??? (Mistério absoluto da Fazbear)', secreta: true, ultraSecreta: true },
    { id: 'secreta_plinko_8x', nome: '🔮🍀 Mão Santa do Plinko', desc: '??? (Mistério absoluto do Cassino)', secreta: true, ultraSecreta: true },
    { id: 'secreta_crash_101', nome: '🚀💥 Explodiu na Cara', desc: '??? (Mistério absoluto do Cassino)', secreta: true, ultraSecreta: true }
];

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

function lerJsonComRecuperacao(arquivo, criarPadrao) {
    const candidatos = [arquivo, `${arquivo}.bak`, `${arquivo}.bak.1`, `${arquivo}.bak.2`];
    for (const arq of candidatos) {
        if (!fs.existsSync(arq)) continue;
        try {
            const raw = fs.readFileSync(arq, 'utf8');
            if (!raw.trim()) continue;
            const parsed = JSON.parse(raw);
            if (arq !== arquivo) {
                registrarLog('RECUPERACAO', `${arquivo} corrompido; restaurado a partir de ${arq}`);
                escreverJsonSeguro(arquivo, parsed);
            }
            return parsed;
        } catch (e) {
            registrarLog('ERRO', `Falha ao ler ${arq}: ${e.message}`);
        }
    }

    const padrao = criarPadrao();
    escreverJsonSeguro(arquivo, padrao);
    return padrao;
}

function escreverJsonSeguro(arquivo, dados) {
    try {
        if (fs.existsSync(arquivo)) {
            if (fs.existsSync(`${arquivo}.bak.2`)) fs.unlinkSync(`${arquivo}.bak.2`);
            if (fs.existsSync(`${arquivo}.bak.1`)) fs.copyFileSync(`${arquivo}.bak.1`, `${arquivo}.bak.2`);
            if (fs.existsSync(`${arquivo}.bak`)) fs.copyFileSync(`${arquivo}.bak`, `${arquivo}.bak.1`);
            fs.copyFileSync(arquivo, `${arquivo}.bak`);
        }
        const tmp = `${arquivo}.tmp.${process.pid}`;
        fs.writeFileSync(tmp, JSON.stringify(dados, null, 2), 'utf8');
        try {
            fs.renameSync(tmp, arquivo);
        } catch (e) {
            fs.copyFileSync(tmp, arquivo);
            try { fs.unlinkSync(tmp); } catch (_) {}
        }
    } catch (e) {
        registrarLog('ERRO', `Falha ao salvar ${arquivo}: ${e.message}`);
    }
}

let cacheConquistas = null;
let conquistasDirty = false;

let cacheRanking = null;
let rankingDirty = false;

let cacheDados = null;
let dadosDirty = false;

let cacheSeguranca = null;
let cacheRankingConfig = null;
let cacheRankingBgBuffer = undefined;

function flushCachesPendentes() {
    if (rankingDirty && cacheRanking) {
        escreverJsonSeguro(ARQUIVO_RANKING, cacheRanking);
        rankingDirty = false;
    }
    if (dadosDirty && cacheDados) {
        escreverJsonSeguro(ARQUIVO_DB, cacheDados);
        dadosDirty = false;
    }
    if (conquistasDirty && cacheConquistas) {
        escreverJsonSeguro(ARQUIVO_CONQUISTAS, cacheConquistas);
        conquistasDirty = false;
    }
}

function flushTudo() {
    flushCachesPendentes();
    flushAnalytics();
    flushXp();
}

const flushInterval = setInterval(flushCachesPendentes, FLUSH_INTERVAL_MS);
if (typeof flushInterval.unref === 'function') flushInterval.unref();

function lerConquistas() {
    if (!cacheConquistas) {
        const c = lerJsonComRecuperacao(ARQUIVO_CONQUISTAS, () => ({ usuarios: {}, dias: {} }));
        if (!c.usuarios || typeof c.usuarios !== 'object') c.usuarios = {};
        if (!c.dias || typeof c.dias !== 'object') c.dias = {};
        cacheConquistas = c;
    }
    return cacheConquistas;
}

function salvarConquistas(c, imediato = false) {
    cacheConquistas = c;
    if (imediato) {
        escreverJsonSeguro(ARQUIVO_CONQUISTAS, c);
        conquistasDirty = false;
    } else {
        conquistasDirty = true;
    }
}

export function darConquista(c, userId, conquistaId) {
    if (!c.usuarios[userId]) c.usuarios[userId] = { conquistas: [] };
    if (!Array.isArray(c.usuarios[userId].conquistas)) c.usuarios[userId].conquistas = [];
    if (!c.usuarios[userId].conquistas.includes(conquistaId)) {
        c.usuarios[userId].conquistas.push(conquistaId);
        return true;
    }
    return false;
}

export function temSequenciaConsecutiva(diasArray, tamanho = 3) {
    if (!Array.isArray(diasArray) || diasArray.length < tamanho) return false;
    const diasUnicos = [...new Set(diasArray)]
        .map(d => Math.floor(Date.parse(`${d}T00:00:00Z`) / 86400000))
        .filter(n => Number.isFinite(n))
        .sort((a, b) => a - b);

    let seq = 1;
    for (let i = 1; i < diasUnicos.length; i++) {
        if (diasUnicos[i] === diasUnicos[i - 1] + 1) {
            seq += 1;
            if (seq >= tamanho) return true;
        } else {
            seq = 1;
        }
    }
    return false;
}

function verificarConquistasMensagem(userId, nome, totalMsgs, horaAtual, extras = {}) {
            const c = lerConquistas();
    if (!c.usuarios[userId]) c.usuarios[userId] = { conquistas: [] };
    c.usuarios[userId].nome = nome || c.usuarios[userId].nome || 'Participante';
    const novas = [];

    if (totalMsgs >= 1 && darConquista(c, userId, 'primeira_msg')) novas.push('primeira_msg');
    if (totalMsgs >= 100 && darConquista(c, userId, '100_msgs')) novas.push('100_msgs');
    if (totalMsgs >= 500 && darConquista(c, userId, '500_msgs')) novas.push('500_msgs');
    if (totalMsgs >= 1000 && darConquista(c, userId, '1000_msgs')) novas.push('1000_msgs');
    if (totalMsgs >= 2000 && darConquista(c, userId, 'tagarela_2000')) novas.push('tagarela_2000');
    if (horaAtual >= 0 && horaAtual < 5 && darConquista(c, userId, 'madrugador')) novas.push('madrugador');

    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    if (!c.dias[userId]) c.dias[userId] = [];
    if (!c.dias[userId].includes(hoje)) {
        c.dias[userId].push(hoje);
        if (c.dias[userId].length >= 7 && darConquista(c, userId, 'ativo_7dias')) novas.push('ativo_7dias');
        const d1 = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        const d2 = new Date(Date.now() - 2 * 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        if (c.dias[userId].includes(d1) && c.dias[userId].includes(d2) && darConquista(c, userId, 'seq_3dias')) novas.push('seq_3dias');
    }

    // Turnos do dia (Gameplay de CLT: manha 6-11, tarde 12-17, noite 18-23)
    if (!c.turnosDia) c.turnosDia = {};
    if (!c.turnosDia[userId] || c.turnosDia[userId].dia !== hoje) c.turnosDia[userId] = { dia: hoje, turnos: [] };
    const turno = horaAtual >= 6 && horaAtual < 12 ? 'm' : (horaAtual >= 12 && horaAtual < 18 ? 't' : (horaAtual >= 18 ? 'n' : ''));
    if (turno && !c.turnosDia[userId].turnos.includes(turno)) {
        c.turnosDia[userId].turnos.push(turno);
        if (c.turnosDia[userId].turnos.length >= 3 && darConquista(c, userId, 'gameplay_clt')) novas.push('gameplay_clt');
    }

    if (extras.autorRespondido && extras.remetenteId && extras.autorRespondido !== extras.remetenteId) {
        if (!c.repliesDia) c.repliesDia = {};
        const aut = extras.autorRespondido;
        if (!c.repliesDia[aut] || c.repliesDia[aut].dia !== hoje) c.repliesDia[aut] = { dia: hoje, quem: [] };
        if (!c.repliesDia[aut].quem.includes(extras.remetenteId)) {
            c.repliesDia[aut].quem.push(extras.remetenteId);
            if (c.repliesDia[aut].quem.length >= 10 && darConquista(c, aut, 'endoidou_prof')) {
                extras.novasAutor = ['endoidou_prof'];
            }
        }
    }

    salvarConquistas(c, false);
    return novas;
}
function verificarConquistasRanking() {
    const rk = lerRanking();
    const lista = Object.values(rk.usuarios || {}).sort((a, b) => b.mensagens - a.mensagens);
    if (lista.length === 0) return {};

    const c = lerConquistas();
    const novas = {};
    if (lista[0] && darConquista(c, lista[0].id, 'top1')) {
        novas[lista[0].id] = ['top1'];
    }
    lista.slice(0, 3).forEach(p => {
        if (darConquista(c, p.id, 'top3')) {
            if (!novas[p.id]) novas[p.id] = [];
            novas[p.id].push('top3');
        }
    });

    if (Object.keys(novas).length > 0) {
        salvarConquistas(c, false);
    }
    return novas;
}

async function notificarNovasConquistas(chatId, userId, ids) {
    if (!ids || ids.length === 0) return;
    for (const nid of ids) {
        const def = CONQUISTAS.find(c => c.id === nid);
        if (!def) continue;
        const prefixoSecreta = def.secreta ? '🤫 *CONQUISTA SECRETA DESBLOQUEADA!*' : '🏆 *NOVA CONQUISTA!*';
        await enviarSeguro(chatId, {
            text: `${prefixoSecreta}\n\n@${userId.split('@')[0]} desbloqueou: *${def.nome}*\n_${def.desc}_`,
            mentions: [userId]
        });
    }
}

function lerRankingConfig() {
    if (!cacheRankingConfig) {
        const cfg = lerJsonComRecuperacao(ARQUIVO_RANKING_CONFIG, () => ({ ...RANKING_CORES_PADRAO }));
        cacheRankingConfig = { ...RANKING_CORES_PADRAO, ...cfg };
    }
    return cacheRankingConfig;
}

function sanitizarCor(valor, fallback) {
    if (typeof valor !== 'string') return fallback;
    const v = valor.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) {
        return v;
    }
    return fallback;
}

function clampNumero(valor, min, max, fallback) {
    const n = Number(valor);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
}

function salvarRankingConfig(cfg) {
    const atual = lerRankingConfig();
    const body = cfg || {};
    const merged = {
        ...RANKING_CORES_PADRAO,
        ...atual,
        fundoInicio: sanitizarCor(body.fundoInicio, atual.fundoInicio),
        fundoFim: sanitizarCor(body.fundoFim, atual.fundoFim),
        corTitulo: sanitizarCor(body.corTitulo, atual.corTitulo),
        corSubtitulo: sanitizarCor(body.corSubtitulo, atual.corSubtitulo),
        corNome: sanitizarCor(body.corNome, atual.corNome),
        corMsgs: sanitizarCor(body.corMsgs, atual.corMsgs),
        corPosicao: sanitizarCor(body.corPosicao, atual.corPosicao),
        corPosicaoTop1: sanitizarCor(body.corPosicaoTop1, atual.corPosicaoTop1),
        corPosicaoTop2: sanitizarCor(body.corPosicaoTop2, atual.corPosicaoTop2),
        corPosicaoTop3: sanitizarCor(body.corPosicaoTop3, atual.corPosicaoTop3),
        corRodape: sanitizarCor(body.corRodape, atual.corRodape),
        corCard: sanitizarCor(body.corCard, atual.corCard),
        corCardTop3: sanitizarCor(body.corCardTop3, atual.corCardTop3),
        corBordaTop1: sanitizarCor(body.corBordaTop1, atual.corBordaTop1),
        corBordaTop2: sanitizarCor(body.corBordaTop2, atual.corBordaTop2),
        corBordaTop3: sanitizarCor(body.corBordaTop3, atual.corBordaTop3),
        corBordaNormal: sanitizarCor(body.corBordaNormal, atual.corBordaNormal),
        fonteTitulo: clampNumero(body.fonteTitulo, 10, 64, atual.fonteTitulo),
        fonteSubtitulo: clampNumero(body.fonteSubtitulo, 10, 48, atual.fonteSubtitulo),
        fonteNome: clampNumero(body.fonteNome, 10, 48, atual.fonteNome),
        fonteMsgs: clampNumero(body.fonteMsgs, 10, 48, atual.fonteMsgs),
        fontePosicao: clampNumero(body.fontePosicao, 10, 64, atual.fontePosicao),
        fonteRodape: clampNumero(body.fonteRodape, 8, 36, atual.fonteRodape),
        largura: clampNumero(body.largura, 400, 1600, atual.largura),
        altura: clampNumero(body.altura, 400, 2000, atual.altura),
        alturaLinha: clampNumero(body.alturaLinha, 30, 150, atual.alturaLinha)
    };
    cacheRankingConfig = merged;
    escreverJsonSeguro(ARQUIVO_RANKING_CONFIG, merged);
}

function obterBufferRankingBg() {
    if (cacheRankingBgBuffer !== undefined) return cacheRankingBgBuffer;
    if (!fs.existsSync(ARQUIVO_RANKING_BG)) {
        cacheRankingBgBuffer = null;
        return null;
    }
    try {
        cacheRankingBgBuffer = fs.readFileSync(ARQUIVO_RANKING_BG);
    } catch (e) {
        registrarLog('ERRO', `Falha ao ler ${ARQUIVO_RANKING_BG}: ${e.message}`);
        cacheRankingBgBuffer = null;
    }
    return cacheRankingBgBuffer;
}

function ehImagemValidaBuffer(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 8) return false;
    const ehPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
    const ehJpg = buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
    return ehPng || ehJpg;
}

const TERMOS_BLOQUEADOS = [
    'porno', 'pornô', 'porn', 'xvideos', 'xnxx', 'pornhub', 'redtube', 'xhamster',
    'onlyfans', 'privacy.com.br', 'gore', 'esquartejamento', 'decapitacao', 'decapitação',
    'necrofilia', 'zoofilia', 'pedofilia', 'cp ', 'hentai', 'nudes vazados', 'pack +18',
    'sexo explicito', 'sexo explícito', 'brazzers', 'erome'
];

const REDES_SOCIAIS_LIBERADAS = [
    'instagram.com', 'tiktok.com', 'youtube.com', 'youtu.be',
    'x.com', 'twitter.com', 'facebook.com', 'fb.watch',
    'twitch.tv', 'clips.twitch.tv', 'spotify.com',
    'pinterest.com', 'pin.it', 'kwai.com', 'kwai-video.com'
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

function extrairMensagemBase(msg) {
    let cur = msg?.message || null;
    for (let i = 0; i < 6 && cur; i++) {
        if (cur.ephemeralMessage?.message) cur = cur.ephemeralMessage.message;
        else if (cur.viewOnceMessage?.message) cur = cur.viewOnceMessage.message;
        else if (cur.viewOnceMessageV2?.message) cur = cur.viewOnceMessageV2.message;
        else if (cur.viewOnceMessageV2Extension?.message) cur = cur.viewOnceMessageV2Extension.message;
        else if (cur.documentWithCaptionMessage?.message) cur = cur.documentWithCaptionMessage.message;
        else if (cur.deviceSentMessage?.message) cur = cur.deviceSentMessage.message;
        else if (cur.editedMessage?.message) cur = cur.editedMessage.message;
        else break;
    }
    return cur;
}

function unwrapObjetoMensagem(m) {
    return m?.ephemeralMessage?.message
        || m?.viewOnceMessage?.message
        || m?.viewOnceMessageV2?.message
        || m?.documentWithCaptionMessage?.message
        || m?.deviceSentMessage?.message
        || m
        || null;
}

function extrairTexto(msg) {
    const m = extrairMensagemBase(msg);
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

function extrairContextInfo(msg) {
    const m = extrairMensagemBase(msg);
    if (!m) return null;
    return (
        m.extendedTextMessage?.contextInfo ||
        m.imageMessage?.contextInfo ||
        m.videoMessage?.contextInfo ||
        m.documentMessage?.contextInfo ||
        m.audioMessage?.contextInfo ||
        m.stickerMessage?.contextInfo ||
        null
    );
}

function extrairNumeroLimpo(jid) {
    if (!jid || typeof jid !== 'string') return '';
    return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
}

function ehAdminAutorizado(msg) {
    if (msg?.key?.fromMe) return true;

    let extras = [];
    try {
        const seg = lerSeguranca();
        if (Array.isArray(seg?.adminsExtras)) extras = seg.adminsExtras;
    } catch (_) {}

    const todosAdmins = [...ADMINS_BOT, ...extras];
    if (todosAdmins.length === 0) return false;

    const chatId = msg?.key?.remoteJid || '';
    const ehGrupo = chatId.endsWith('@g.us');
    const candidatos = ehGrupo
        ? [msg.key.participant, msg.key.participantAlt]
        : [msg.key.remoteJid, msg.key.remoteJidAlt];

    return candidatos
        .filter(Boolean)
        .some(id => {
            const num = extrairNumeroLimpo(id);
            return num.length > 0 && todosAdmins.includes(num);
        });
}

function lerSeguranca() {
    if (!cacheSeguranca) {
        const seg = lerJsonComRecuperacao(ARQUIVO_SEGURANCA, () => ({
            antilink: true,
            antinsfw: true,
            advertencias: {},
            vinculosAdms: {},
            blacklist: []
        }));
        if (!seg.advertencias || typeof seg.advertencias !== 'object') seg.advertencias = {};
        if (!seg.vinculosAdms || typeof seg.vinculosAdms !== 'object') seg.vinculosAdms = {};
        if (!Array.isArray(seg.blacklist)) seg.blacklist = [];
        if (!Array.isArray(seg.gruposMutados)) seg.gruposMutados = [];
        if (!Array.isArray(seg.comandosMutados)) seg.comandosMutados = [];
        if (!seg.proibidosApostar || typeof seg.proibidosApostar !== 'object') seg.proibidosApostar = {};
        if (typeof seg.antilink !== 'boolean') seg.antilink = true;
        if (typeof seg.antinsfw !== 'boolean') seg.antinsfw = true;
        cacheSeguranca = seg;
    }
    return cacheSeguranca;
}

function salvarSeguranca(seg) {
    cacheSeguranca = seg;
    escreverJsonSeguro(ARQUIVO_SEGURANCA, seg);
}

function resolverGrupoModeracao(chatId) {
    try {
        const seg = lerSeguranca();
        if (seg.vinculosAdms && seg.vinculosAdms[chatId]) {
            return seg.vinculosAdms[chatId];
        }
    } catch (e) {}
    return chatId;
}

function normalizarJid(jid) {
    return (jid || '').replace(/:\d+(?=@)/, '');
}

function ehMensagemReal(msg) {
    if (!msg || msg.messageStubType) return false;
    const m = extrairMensagemBase(msg);
    if (!m) return false;
    if (m.reactionMessage || m.encReactionMessage || m.protocolMessage || m.pollUpdateMessage || m.pinInChatMessage || m.keepInChatMessage || m.bcallMessage) {
        return false;
    }
    return Boolean(
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage ||
        m.videoMessage ||
        m.audioMessage ||
        m.documentMessage
    );
}

function lerRegistroAdv(valor) {
    if (typeof valor === 'number') {
        return {
            qtd: valor,
            nome: '',
            motivos: valor > 0 ? ['Sem motivo registrado'] : []
        };
    }
    if (valor && typeof valor === 'object') {
        const qtd = Number(valor.qtd) || 0;
        const motivos = Array.isArray(valor.motivos)
            ? valor.motivos.filter(Boolean)
            : (valor.motivo ? [String(valor.motivo)] : []);
        return { qtd, nome: valor.nome || '', motivos };
    }
    return { qtd: 0, nome: '', motivos: [] };
}

async function resolverUsuarioCompleto(alvoId, grupoId, metaCache = null) {
    const ids = new Set();
    let nomeMeta = '';
    if (!alvoId) return { ids: [], nome: '' };
    const limpo = normalizarJid(alvoId);
    const numAlvo = extrairNumeroLimpo(limpo);
    ids.add(alvoId);
    ids.add(limpo);
    try {
        const lidMap = sockGlobal?.signalRepository?.lidMapping;
        if (lidMap) {
            if (limpo.endsWith('@lid')) {
                const pn = await lidMap.getPNForLID(limpo);
                if (pn) ids.add(normalizarJid(pn));
            } else if (limpo.endsWith('@s.whatsapp.net')) {
                const lid = await lidMap.getLIDForPN(limpo);
                if (lid) ids.add(normalizarJid(lid));
            }
        }
    } catch (e) {}
    try {
        const meta = metaCache || (sockGlobal && grupoId?.endsWith('@g.us') ? await sockGlobal.groupMetadata(grupoId) : null);
        if (meta) {
            for (const p of (meta.participants || [])) {
                const candidatos = [p.id, p.lid, p.phoneNumber].filter(Boolean).map(normalizarJid);
                if (candidatos.some(c => ids.has(c) || c === limpo || (numAlvo && extrairNumeroLimpo(c) === numAlvo))) {
                    candidatos.forEach(c => ids.add(c));
                    if (!nomeMeta) nomeMeta = p.notify || p.name || p.verifiedName || '';
                }
            }
        }
    } catch (e) {}
    return { ids: [...ids], nome: nomeMeta };
}

async function resolverIdsUsuario(alvoId, grupoId) {
    const res = await resolverUsuarioCompleto(alvoId, grupoId);
    return res.ids;
}

function obterNomeUsuario(alvoId, idsAlternativos = [], fallbackNome = '') {
    if (fallbackNome && fallbackNome !== 'Participante') return fallbackNome;
    const candidatos = [...new Set([normalizarJid(alvoId), ...idsAlternativos.map(normalizarJid)].filter(Boolean))];
    const nums = new Set(candidatos.map(id => extrairNumeroLimpo(id)).filter(Boolean));
    const bate = (id) => {
        const norm = normalizarJid(id);
        if (candidatos.includes(norm)) return true;
        const n = extrairNumeroLimpo(norm);
        return Boolean(n && nums.has(n));
    };
    try {
        const rk = lerRanking();
        for (const id of candidatos) {
            if (rk.usuarios?.[id]?.nome && rk.usuarios[id].nome !== 'Participante') return rk.usuarios[id].nome;
        }
        for (const u of Object.values(rk.usuarios || {})) {
            if (u?.id && bate(u.id) && u.nome && u.nome !== 'Participante') return u.nome;
        }
    } catch (e) {}
    try {
        const c = lerConquistas();
        for (const id of candidatos) {
            if (c.usuarios?.[id]?.nome && c.usuarios[id].nome !== 'Participante') return c.usuarios[id].nome;
        }
        for (const [uid, u] of Object.entries(c.usuarios || {})) {
            if (bate(uid) && u?.nome && u.nome !== 'Participante') return u.nome;
        }
    } catch (e) {}
    try {
        const dados = lerDados();
        for (const p of (dados.participantes || [])) {
            if (p?.id && bate(p.id) && p.nome && p.nome !== 'Participante') return p.nome;
        }
    } catch (e) {}
    return '';
}

function formatarRotuloSemMarcacao(jid, nome = '', todosIds = []) {
    if (nome && nome !== 'Participante') return `*${nome}*`;
    const pnJid = [jid, ...todosIds].map(normalizarJid).find(id => id.endsWith('@s.whatsapp.net'));
    if (pnJid) {
        const num = extrairNumeroLimpo(pnJid);
        if (num) return `*+${num}*`;
    }
    return `*${mascararNumero(normalizarJid(jid))}*`;
}

async function aplicarAdvertencia(chatId, alvoId, motivo, chatResposta = null, quantidade = 1, nomeFallback = '') {
    const responderEm = chatResposta || chatId;
    const alvoNorm = normalizarJid(alvoId);
    const { ids: todosIds, nome: nomeMeta } = await resolverUsuarioCompleto(alvoNorm, chatId);
    const numsAlvo = todosIds.map(id => extrairNumeroLimpo(id)).filter(Boolean);
    const nomeResolvido = obterNomeUsuario(alvoNorm, todosIds, nomeFallback || nomeMeta);

    registrarLog('MODERACAO', `Advertencia (${quantidade}x) aplicada em ${alvoNorm} no grupo ${chatId} | Motivo: ${motivo}`);
    const seg = lerSeguranca();
    const prefixo = `${chatId}_`;

    const chavesExistentes = Object.keys(seg.advertencias).filter(k => {
        if (!k.startsWith(prefixo)) return false;
        const resto = normalizarJid(k.slice(prefixo.length));
        const restoNum = extrairNumeroLimpo(resto);
        return todosIds.includes(resto) || (restoNum && numsAlvo.includes(restoNum));
    });

    const chave = chavesExistentes[0] || `${prefixo}${alvoNorm}`;
    let atual = 0;
    let motivosAcumulados = [];
    let nomeSalvo = nomeResolvido;

    for (const k of chavesExistentes) {
        const reg = lerRegistroAdv(seg.advertencias[k]);
        atual += reg.qtd;
        motivosAcumulados.push(...reg.motivos);
        if (!nomeSalvo && reg.nome) nomeSalvo = reg.nome;
        if (k !== chave) delete seg.advertencias[k];
    }

    const totalAdv = atual + quantidade;
    const motivoLimpo = (motivo || 'Quebra das regras do grupo').trim();
    motivosAcumulados.push(motivoLimpo);

    seg.advertencias[chave] = {
        qtd: totalAdv,
        nome: nomeSalvo || '',
        motivos: motivosAcumulados
    };

    // Conquistas adv e sobrevivente desativadas (legado mantido para quem ja pegou)

    const rotulo = formatarRotuloSemMarcacao(alvoNorm, nomeSalvo, todosIds);

    if (totalAdv >= 3) {
        await enviarSeguro(responderEm, {
            text: `🚫 ${rotulo} atingiu *${totalAdv}/3* advertências!\n📌 *Último motivo:* ${motivoLimpo}\n👋 Removendo do grupo...`
        });

        let removido = false;
        let erroMsg = '';
        if (sockGlobal && chatId.endsWith('@g.us')) {
            const tentativasJid = [...new Set([
                ...todosIds,
                alvoNorm.endsWith('@lid') ? alvoNorm.replace('@lid', '@s.whatsapp.net') : null
            ].filter(Boolean))];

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
            registrarLog('MODERACAO', `Membro ${alvoNorm} removido do grupo ${chatId} por 3/3 advertencias`);
        } else {
            seg.advertencias[chave] = { qtd: 3, nome: nomeSalvo || '', motivos: motivosAcumulados };
            salvarSeguranca(seg);
            registrarLog('MODERACAO', `FALHA ao remover ${alvoNorm} do grupo ${chatId}: ${erroMsg}`);
            await enviarSeguro(responderEm, {
                text: `⚠️ Não consegui remover ${rotulo} automaticamente.\n*Motivo técnico:* ${erroMsg}\n_A advertência ficou em 3/3. Verifique se o bot é Admin do grupo e remova manualmente se precisar._`
            });
        }
    } else {
        salvarSeguranca(seg);
        await enviarSeguro(responderEm, {
            text: `⚠️ *ADVERTÊNCIA (${totalAdv}/3)* para ${rotulo}\n📌 *Motivo:* ${motivoLimpo}\n_Com 3 advertências você será removido automaticamente._`
        });
    }
}

// === SISTEMA DE SUGESTÕES DOS MEMBROS (!sugerir / !sugestoes / !setsugestoes) ===
const ARQ_SUGESTOES = './sugestoes.json';
function lerSugestoes() {
    try {
        if (fs.existsSync(ARQ_SUGESTOES)) {
            const parsed = JSON.parse(fs.readFileSync(ARQ_SUGESTOES, 'utf8'));
            return {
                grupoDestino: parsed.grupoDestino || '',
                grupoEnquetes: parsed.grupoEnquetes || '',
                lista: Array.isArray(parsed.lista) ? parsed.lista : []
            };
        }
    } catch (_) {}
    return { grupoDestino: '', grupoEnquetes: '', lista: [] };
}
function salvarSugestoes(db) {
    try {
        const tmp = ARQ_SUGESTOES + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
        fs.renameSync(tmp, ARQ_SUGESTOES);
    } catch (_) {}
}

function lerDados() {
    if (!cacheDados) {
        const d = lerJsonComRecuperacao(ARQUIVO_DB, () => ({
            aberto: false,
            silencioso: false,
            horaDouradaAte: 0,
            aguardandoVelocista: false,
            grupoId: '',
            participantes: []
        }));
        if (!Array.isArray(d.participantes)) d.participantes = [];
        if (typeof d.aberto !== 'boolean') d.aberto = false;
        if (typeof d.silencioso !== 'boolean') d.silencioso = false;
        if (typeof d.horaDouradaAte !== 'number') d.horaDouradaAte = 0;
        if (typeof d.aguardandoVelocista !== 'boolean') d.aguardandoVelocista = false;
        if (typeof d.grupoId !== 'string') d.grupoId = '';
        cacheDados = d;
    }
    return cacheDados;
}

function salvarDados(dados, imediato = false) {
    cacheDados = dados;
    if (imediato) {
        escreverJsonSeguro(ARQUIVO_DB, dados);
        dadosDirty = false;
    } else {
        dadosDirty = true;
    }
}

function calcularParticipantesComPeso(dados) {
    dados = {
        ...dados,
        participantes: (dados.participantes || []).filter(p =>
            p.forcado || (p.qtdMsgs !== undefined ? p.qtdMsgs >= 2 : (p.mensagens || 0) >= 2)
        )
    };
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

function lerRanking() {
    if (!cacheRanking) {
        const rk = lerJsonComRecuperacao(ARQUIVO_RANKING, () => ({
            ativo: false,
            grupoId: '',
            horaInicio: 8,
            horaFim: 23,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            ultimoSlotEnviado: '',
            usuarios: {}
        }));
        if (!rk.usuarios || typeof rk.usuarios !== 'object') rk.usuarios = {};
        if (!Array.isArray(rk.diasAtivos)) rk.diasAtivos = [0, 1, 2, 3, 4, 5, 6];
        if (typeof rk.horaInicio !== 'number') rk.horaInicio = 8;
        if (typeof rk.horaFim !== 'number') rk.horaFim = 23;
        cacheRanking = rk;
    }
    return cacheRanking;
}

function salvarRanking(rk, imediato = false) {
    cacheRanking = rk;
    if (imediato) {
        escreverJsonSeguro(ARQUIVO_RANKING, rk);
        rankingDirty = false;
    } else {
        rankingDirty = true;
    }
}

function gerarImagemRanking(usuarios, tituloExtra = '') {
    const cfg = lerRankingConfig();
    const ordenadosAll = [...usuarios].sort((a, b) => (b.mensagens || 0) - (a.mensagens || 0));
    const lista = ordenadosAll.slice(0, 10);

    const W = cfg.largura;
    const H = cfg.altura;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    let usouImagem = false;
    const bgBuffer = obterBufferRankingBg();
    if (bgBuffer) {
        try {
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
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(0, 0, W, H);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = cfg.corTitulo;
    ctx.font = `bold ${cfg.fonteTitulo}px sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.92)'; ctx.shadowBlur = 10;
 ctx.fillText('OS GURI • RANKING DE ATIVIDADE', W / 2, 56);

    ctx.fillStyle = cfg.corSubtitulo;
    ctx.font = `${cfg.fonteSubtitulo}px sans-serif`;
    ctx.fillText(tituloExtra ? tituloExtra : 'Top 10 mais ativos do grupo', W / 2, 84);
 ctx.shadowBlur = 0;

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

        ctx.fillStyle = i < 3 ? cfg.corCardTop3 : cfg.corCard;
        ctx.beginPath();
        ctx.roundRect(40, y, W - 80, linhaAltura - 10, 16);
        ctx.fill();

        ctx.fillStyle = i < 3 ? coresBorda[i] : cfg.corBordaNormal;
        ctx.beginPath();
        ctx.roundRect(40, y, 6, linhaAltura - 10, 3);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = i < 3 ? coresPos[i] : cfg.corPosicao;
        ctx.font = `bold ${cfg.fontePosicao}px sans-serif`;
        ctx.fillText(String(i + 1), 70, y + 42);

        ctx.fillStyle = cfg.corNome;
        ctx.font = `bold ${cfg.fonteNome}px sans-serif`;
        const nSplit = String(u.nome || 'Sem nome').split(' • ');
        const nomeP = nSplit[0].slice(0, 22);
        const nomeExibCard = (i === 0 || u.ehRei) ? ('👑 ' + nomeP) : nomeP;

        const acima = i > 0 ? ordenadosAll[i - 1] : null;
        const abaixo = ordenadosAll[i + 1] || null;
        const difAcima = acima ? Math.max(0, (acima.mensagens || 0) - (u.mensagens || 0)) : 0;
        const difAbaixo = abaixo ? Math.max(0, (u.mensagens || 0) - (abaixo.mensagens || 0)) : 9999;

        let movTxt = '';
        let movCor = '#94a3b8';
        if (u.ehNovo) { movTxt = '🆕 NO TOP 10'; movCor = '#fbbf24'; }
        else if (typeof u.deltaPos === 'number' && u.deltaPos > 0) { movTxt = `▲ +${u.deltaPos} POS`; movCor = '#10b981'; }
        else if (typeof u.deltaPos === 'number' && u.deltaPos < 0) { movTxt = `▼ ${u.deltaPos} POS`; movCor = '#f43f5e'; }

        let tensaoTxt = '';
        let tensaoCor = '#94a3b8';
        if (i === 0) {
            if (abaixo && difAbaixo <= 40) { tensaoTxt = `⚠️ A ${difAbaixo} MSGS DE CAIR!`; tensaoCor = '#f43f5e'; }
            else if (u.ehRei) { tensaoTxt = 'BOUNTY +25 MSGS SE CAIR'; tensaoCor = '#fbbf24'; }
        } else if (i === 1 && difAcima <= 120) {
            tensaoTxt = `⚔️ CAÇANDO O 1º (-${difAcima} msgs)`; tensaoCor = '#38bdf8';
        } else if (i === 2 && abaixo && difAbaixo <= 70) {
            tensaoTxt = `🔥 PÓDIO AMEAÇADO (+${difAbaixo} pro 4º)`; tensaoCor = '#fb923c';
        } else if (i === 3 && difAcima <= 80) {
            tensaoTxt = `🎯 A ${difAcima} MSGS DO TOP 3 (3x)`; tensaoCor = '#38bdf8';
        } else if (i === 9 && abaixo && difAbaixo <= 70) {
            tensaoTxt = `💀 CORDA BAMBA (+${difAbaixo} pro 11º)`; tensaoCor = '#f43f5e';
        } else if (difAcima > 0 && difAcima <= 25) {
            tensaoTxt = `⚡ A ${difAcima} MSGS DO ${i}º`; tensaoCor = '#cbd5e1';
        }

        const temSub = Boolean(movTxt || tensaoTxt);
        ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
        if (temSub) {
            ctx.fillText(nomeExibCard, 130, y + 29, W - 300);
            ctx.font = 'bold 12px sans-serif';
            if (movTxt && tensaoTxt) {
                ctx.fillStyle = movCor;
                const subLinha = `${movTxt} • ${tensaoTxt}`;
                ctx.fillText(subLinha, 130, y + 49, W - 300);
            } else {
                ctx.fillStyle = movTxt ? movCor : tensaoCor;
                ctx.fillText(movTxt || tensaoTxt, 130, y + 49, W - 300);
            }
        } else {
            ctx.fillText(nomeExibCard, 130, y + 39, W - 300);
        }
        ctx.shadowBlur = 0;

        ctx.textAlign = 'right';
        ctx.fillStyle = cfg.corMsgs;
        ctx.font = `bold ${cfg.fonteMsgs}px sans-serif`;
        const unidRk = String(tituloExtra || '').includes('XP') ? ' XP' : ' msgs'; ctx.fillText(u.mensagens + unidRk, W - 70, y + 42);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = cfg.corRodape;
    ctx.font = `${cfg.fonteRodape}px sans-serif`;
    const agora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    ctx.fillText(`Atualizado em ${agora} • Contagem 24h`, W / 2, H - 30);

    return canvas.toBuffer('image/png');
}

export function gerarImagemPerfil(stats) {
    const cfg = lerRankingConfig();
    const W = 720;
    const H = 480;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    let usouImagem = false;
    const bgBuffer = obterBufferRankingBg();
    if (bgBuffer) {
        try {
            const img = new Image();
            img.src = bgBuffer;
            ctx.drawImage(img, 0, 0, W, H);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(0, 0, W, H);
            usouImagem = true;
        } catch (e) {}
    }

    if (!usouImagem) {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, cfg.fundoInicio);
        grad.addColorStop(1, cfg.fundoFim);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        const glow = ctx.createRadialGradient(W / 2, 60, 20, W / 2, 60, 420);
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(32, 32, W - 64, H - 64, 24);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = cfg.corTitulo;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = cfg.corSubtitulo;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('OS GURI • FICHA DO MEMBRO', 60, 74);

    ctx.fillStyle = cfg.corNome;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(String(stats.nome || 'Participante').slice(0, 26), 60, 114);

    ctx.fillStyle = cfg.corTitulo;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(stats.subtituloRank || 'Sem posição no ranking ainda', 60, 144);

    const caixas = [
        { label: 'MENSAGENS', valor: String(stats.mensagens), cor: cfg.corMsgs },
        { label: 'DIAS ATIVOS', valor: `${stats.diasAtivos} dia(s)`, cor: '#10b981' },
        { label: 'CONQUISTAS', valor: `${stats.totalConquistas}/${stats.maxConquistas}`, cor: '#fbbf24' },
        { label: 'ADVERTÊNCIAS', valor: `${stats.advs}/3`, cor: stats.advs >= 2 ? '#f43f5e' : '#cbd5e1' }
    ];

    const boxW = 285;
    const boxH = 92;
    caixas.forEach((cxItem, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 60 + col * (boxW + 30);
        const y = 175 + row * (boxH + 18);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.roundRect(x, y, boxW, boxH, 16);
        ctx.fill();

        ctx.fillStyle = cxItem.cor;
        ctx.beginPath();
        ctx.roundRect(x, y, 6, boxH, 3);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = cfg.corSubtitulo;
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(cxItem.label, x + 20, y + 30);

        ctx.fillStyle = cfg.corNome;
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(cxItem.valor, x + 20, y + 70);
    });

    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.roundRect(60, 396, W - 120, 34, 10);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = cfg.corTitulo;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(stats.sorteioTexto || 'Sorteio: não inscrito no ciclo atual', W / 2, 418);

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
    if (!jid) return 'Desconhecido';
    const num = jid.split('@')[0];
    if (jid.endsWith('@lid')) return 'ID-' + num.slice(-5);
    if (num.length < 8) return num;
    return num.slice(0, 4) + '****' + num.slice(-4);
}

let sockGlobal = null;
let botConectado = false;
let urlTunelAtual = null;
let cloudflaredProc = null;
const cooldownPublico = new Map();

async function enviarSeguro(jid, conteudo) {
    try {
        if (sockGlobal && jid) {
            await sockGlobal.sendMessage(jid, typeof conteudo === 'string' ? { text: conteudo } : conteudo);
        }
    } catch (e) {
        console.error('Aviso ao enviar mensagem:', e.message);
    }
}

function obterHoraSPPartes(date = new Date()) {
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'short',
        hour12: false
    });
    const parts = {};
    for (const p of fmt.formatToParts(date)) {
        parts[p.type] = p.value;
    }
    const mapaDias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hora = parseInt(parts.hour, 10) % 24;
    const minuto = parseInt(parts.minute, 10);
    const diaSemana = mapaDias[parts.weekday] ?? date.getDay();
    const dataStr = `${parts.year}-${parts.month}-${parts.day}`;
    return { hora, minuto, diaSemana, dataStr };
}

let filaConversaoFig = Promise.resolve();

function executarFfmpeg(args, timeoutMs = 45000) {
    return new Promise((resolve, reject) => {
        execFile('ffmpeg', args, { timeout: timeoutMs }, (err, stdout, stderr) => {
            if (err) {
                reject(new Error(stderr || err.message));
            } else {
                resolve();
            }
        });
    });
}

function localizarMidiaParaFigurinha(msg) {
    const desembrulhar = (m) => {
        let cur = m;
        for (let i = 0; i < 6 && cur; i++) {
            if (cur.ephemeralMessage?.message) cur = cur.ephemeralMessage.message;
            else if (cur.viewOnceMessage?.message) cur = cur.viewOnceMessage.message;
            else if (cur.viewOnceMessageV2?.message) cur = cur.viewOnceMessageV2.message;
            else if (cur.viewOnceMessageV2Extension?.message) cur = cur.viewOnceMessageV2Extension.message;
            else if (cur.documentWithCaptionMessage?.message) cur = cur.documentWithCaptionMessage.message;
            else break;
        }
        return cur;
    };

    const base = desembrulhar(extrairMensagemBase(msg) || msg?.message);
    if (base?.imageMessage) {
        return { tipo: 'imagem', mediaObj: base.imageMessage, msgDownload: { key: msg.key, message: base } };
    }
    if (base?.videoMessage) {
        return { tipo: 'video', mediaObj: base.videoMessage, msgDownload: { key: msg.key, message: base } };
    }

    const ctx = extrairContextInfo(msg) || base?.extendedTextMessage?.contextInfo || base?.imageMessage?.contextInfo || base?.videoMessage?.contextInfo;
    const quotedRaw = desembrulhar(unwrapObjetoMensagem(ctx?.quotedMessage) || ctx?.quotedMessage);
    if (!quotedRaw) return null;

    const qDownload = {
        key: {
            remoteJid: msg.key.remoteJid,
            id: ctx.stanzaId,
            participant: ctx.participant
        },
        message: quotedRaw
    };

    if (quotedRaw?.imageMessage) {
        return { tipo: 'imagem', mediaObj: quotedRaw.imageMessage, msgDownload: qDownload };
    }
    if (quotedRaw?.videoMessage) {
        return { tipo: 'video', mediaObj: quotedRaw.videoMessage, msgDownload: qDownload };
    }
    if (quotedRaw?.stickerMessage) {
        return { tipo: quotedRaw.stickerMessage.isAnimated ? 'video' : 'imagem', mediaObj: quotedRaw.stickerMessage, msgDownload: qDownload, ehFigurinha: true };
    }
    return null;
}

function obterTamanhoArquivo(mediaObj) {
    const raw = mediaObj?.fileLength;
    if (typeof raw === 'number') return raw;
    if (raw && typeof raw.toNumber === 'function') return raw.toNumber();
    return Number(raw || 0);
}

async function processarPedidoFigurinha(msg, chatId, participanteId, comSom = false) {
    const alvoMidia = localizarMidiaParaFigurinha(msg);
    if (!alvoMidia) {
        await enviarSeguro(chatId, {
            text: `🎨 *COMO FAZER FIGURINHA*\n\n• Mande ou responda uma *foto, GIF ou vídeo* com *!fig*\n• Mande ou responda um *vídeo com áudio* usando *!figsom* (ou *!fs*) para criar figurinha animada com som!`
        });
        return;
    }

    const tamanhoBytes = obterTamanhoArquivo(alvoMidia.mediaObj);
    const limiteMax = typeof MAX_MEDIA_FIG_BYTES !== 'undefined' ? MAX_MEDIA_FIG_BYTES : 16 * 1024 * 1024;
    if (tamanhoBytes > limiteMax) {
        await enviarSeguro(chatId, { text: '⚠️ Arquivo muito grande! Envie foto ou vídeo de até *15 MB*.' });
        return;
    }

    await enviarSeguro(chatId, { react: { text: '⏳', key: msg.key } });

    const uid = `${Date.now()}_${process.pid}_${Math.floor(Math.random() * 1000)}`;
    const ext = alvoMidia.ehFigurinha ? 'webp' : (alvoMidia.tipo === 'imagem' ? 'jpg' : 'mp4');
    const tempIn = `./temp_fig_in_${uid}.${ext}`;
    const tempWebp = `./temp_fig_out_${uid}.webp`;
    const tempOgg = `./temp_fig_aud_${uid}.ogg`;

    try {
        const buffer = await downloadMediaMessage(
            alvoMidia.msgDownload,
            'buffer',
            {},
            {
                logger: pino({ level: 'silent' }),
                reuploadRequest: sockGlobal.updateMediaMessage
            }
        );

        if (!buffer || buffer.length === 0) {
            throw new Error('Mídia vazia ao baixar do WhatsApp.');
        }

        fs.writeFileSync(tempIn, buffer);

        const duracaoOrig = Number(alvoMidia.mediaObj?.seconds || 8);
        const duracaoAlvo = comSom ? Math.min(30, Math.max(1, duracaoOrig)) : Math.min(8, Math.max(1, duracaoOrig));

        // Filtro limpo que corrige Aspect Ratio (setsar=1) e evita figurinha esticada/bugada
        const filtroImagem = 'scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,setsar=1,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p';

        if (alvoMidia.ehFigurinha && !comSom && buffer.length <= 490 * 1024) {
            fs.writeFileSync(tempWebp, buffer);
        } else if (alvoMidia.tipo === 'imagem' && !comSom) {
            for (const qImg of [80, 55, 35, 20]) {
                await executarFfmpeg([
                    '-y', '-i', tempIn,
                    '-vf', filtroImagem,
                    '-vcodec', 'libwebp', '-lossless', '0', '-q:v', String(qImg), '-preset', 'picture', '-an',
                    tempWebp
                ], 30000);
                if (fs.existsSync(tempWebp) && fs.statSync(tempWebp).size <= 95 * 1024) break;
            }
        } else if (alvoMidia.tipo === 'imagem' && comSom) {
            await executarFfmpeg([
                '-y', '-loop', '1', '-t', '2', '-i', tempIn,
                '-vf', `fps=4,${filtroImagem}`,
                '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '60', '-loop', '0', '-preset', 'picture', '-an',
                tempWebp
            ], 30000);
        } else {
            const limiteWebp = comSom ? 950 * 1024 : 490 * 1024;
            const tentativas = comSom
                ? [
                    { t: String(duracaoAlvo), fps: 12, q: 58 },
                    { t: String(Math.min(duracaoAlvo, 15)), fps: 10, q: 42 },
                    { t: String(Math.min(duracaoAlvo, 10)), fps: 8, q: 32 }
                  ]
                : [
                    { t: '6', fps: 12, q: 60 },
                    { t: '4', fps: 10, q: 42 },
                    { t: '3', fps: 8, q: 30 },
                    { t: '2.5', fps: 7, q: 22 }
                  ];

            for (const cfg of tentativas) {
                const filtroVideo = `fps=${cfg.fps},scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,setsar=1,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p`;
                await executarFfmpeg([
                    '-y', '-t', cfg.t, '-i', tempIn,
                    '-vf', filtroVideo,
                    '-fps_mode', 'cfr',
                    '-vcodec', 'libwebp', '-lossless', '0', '-q:v', String(cfg.q), '-loop', '0', '-preset', 'default', '-an',
                    tempWebp
                ], 45000);
                if (fs.existsSync(tempWebp) && fs.statSync(tempWebp).size <= limiteWebp) break;
            }
        }

        if (!fs.existsSync(tempWebp) || fs.statSync(tempWebp).size === 0) {
            throw new Error('FFmpeg não gerou o arquivo WebP.');
        }

        const webpBuffer = _injetarExifFigurinha(fs.readFileSync(tempWebp), 'Os Guri Bot', 'Resenha');
        let saiuComSom = false;
        let motivoSemSom = '';

        if (comSom) {
            // Extração oficial com aresample=async=1:first_pts=0 e -map_metadata -1 (corrige "Não é possível reproduzir o som")
            const fadeOutSt = Math.max(0.1, duracaoAlvo - 0.14).toFixed(2);
            const filtroAudioOficial = `aresample=async=1:first_pts=0,afade=t=in:d=0.02,afade=t=out:st=${fadeOutSt}:d=0.12`;
            const codecsAudio = [
                ['-af', filtroAudioOficial, '-c:a', 'libopus', '-b:a', '64k', '-application', 'audio', '-map_metadata', '-1'],
                ['-af', filtroAudioOficial, '-c:a', 'opus', '-strict', '-2', '-b:a', '64k', '-map_metadata', '-1']
            ];
            for (const cArgs of codecsAudio) {
                try {
                    if (fs.existsSync(tempOgg)) fs.unlinkSync(tempOgg);
                    await executarFfmpeg([
                        '-y', '-t', String(duracaoAlvo), '-i', tempIn,
                        '-map', '0:a:0', '-vn',
                        ...cArgs,
                        '-ar', '48000', '-ac', '1',
                        '-f', 'ogg',
                        tempOgg
                    ], 30000);
                    if (fs.existsSync(tempOgg) && fs.statSync(tempOgg).size > 500) break;
                } catch (errCod) {
                    motivoSemSom = errCod.message;
                }
            }

            if (fs.existsSync(tempOgg) && fs.statSync(tempOgg).size > 500) {
                try {
                    const audBuffer = fs.readFileSync(tempOgg);
                    await _enviarFigurinhaComSomNativa(sockGlobal, chatId, webpBuffer, audBuffer, duracaoAlvo, msg);
                    saiuComSom = true;
                } catch (errEnv) {
                    motivoSemSom = errEnv.message;
                    registrarLog('AVISO', `Falha envio figurinha nativa com som: ${errEnv.message}`);
                }
            } else if (!motivoSemSom) {
                motivoSemSom = 'O vídeo não possui faixa de áudio.';
            }
        }

        if (!saiuComSom) {
            await sockGlobal.sendMessage(chatId, { sticker: webpBuffer }, { quoted: msg });
            if (comSom) {
                const detalhe = motivoSemSom ? ` _(${motivoSemSom.split('\n').pop().slice(0, 90)})_` : '';
                await enviarSeguro(chatId, { text: `ℹ️ Figurinha enviada sem som.${detalhe}` });
            }
        }

        await enviarSeguro(chatId, { react: { text: saiuComSom ? '🔊' : '✅', key: msg.key } });

        try {
            const c = lerConquistas();
            registrarProgressoMissao(participanteId, '', { fig: 1 });
            if (darConquista(c, participanteId, 'artista_fig')) {
                salvarConquistas(c, false);
                await notificarNovasConquistas(chatId, participanteId, ['artista_fig']);
            }
        } catch (_) {}
    } catch (e) {
        registrarLog('ERRO', `Erro ao gerar figurinha: ${e.message}`);
        await enviarSeguro(chatId, { react: { text: '❌', key: msg.key } });
        await enviarSeguro(chatId, { text: `❌ Não consegui criar a figurinha: ${e.message}` });
    } finally {
        for (const f of [tempIn, tempWebp, tempOgg]) {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
        }
    }
}

let isSchedulerRunning = false;

const schedulerInterval = setInterval(async () => {
    if (isSchedulerRunning) return;
    isSchedulerRunning = true;

    try {
        const agoraMs = Date.now();
        try {
            const _dPato = lerDados();
            const _grupoAlvoPato = _dPato.grupoPatoId || lerRanking().grupoId || _dPato.grupoId;
            if (_grupoAlvoPato && sockGlobal) {
                await tickPegaOPato({ sockGlobal, grupoId: _grupoAlvoPato, enviarSeguro });
            }
        } catch (ePt) { registrarLog("ERRO", "Tick Pega o Pato: " + ePt.message); }
        for (const [k, ts] of cooldownPublico.entries()) {
            if (agoraMs - ts > 60000) cooldownPublico.delete(k);
        }

        const dados = lerDados();
        if (dados.anoNovo2027Ate && agoraMs >= dados.anoNovo2027Ate) {
            const chatFim2027 = dados.anoNovo2027GrupoId || dados.grupoId || lerRanking().grupoId;
            dados.anoNovo2027Ate = 0;
            dados.bau2027Ate = 0;
            salvarDados(dados);
            if (chatFim2027 && sockGlobal) {
                await enviarSeguro(chatFim2027, {
                    text: '🎆⏰ *FIM DO MULTIPLICADOR 5X DE ANO NOVO 2027!*\nOs 15 minutos da virada acabaram e a contagem voltou ao normal (*1x*). Feliz 2027! 🥂✨'
                }).catch(() => {});
            }
        }
        if (dados.ultimoAtoAte && agoraMs >= dados.ultimoAtoAte) {
            await finalizarUltimoAto(false);
        }
        if (dados.modoResenhaAte && agoraMs >= dados.modoResenhaAte) {
            const chatResenhaFim = dados.modoResenhaGrupoId || dados.grupoResenhaId || dados.grupoId || lerRanking().grupoId;
            dados.modoResenhaAte = 0;
            if ('modoResenhaGrupoId' in dados) delete dados.modoResenhaGrupoId;
            salvarDados(dados);
            if (chatResenhaFim && sockGlobal) {
                await enviarSeguro(chatResenhaFim, {
                    text: '🍻 *MODO RESENHA ENCERRADO!*\n\nO tempo do *2x mensagens* acabou! A contagem do ranking voltou ao normal (*1x* por mensagem).',
                }).catch(() => {});
            }
        }

        // Reset automatico de segunda-feira desativado (agora 100% manual via !resetrankings)
        if (dados.horaDouradaAte && agoraMs > dados.horaDouradaAte) {
            dados.horaDouradaAte = 0;
            salvarDados(dados, true);
            if (dados.grupoId && sockGlobal) {
                await enviarSeguro(dados.grupoId, { text: '⏰ *A Hora Dourada encerrou!* Os pontos voltaram ao normal.' });
            }
        }

        try {
            const novasRank = lerRanking().rankingsFechados ? {} : verificarConquistasRanking();
            const chatRank = dados.grupoRankingExtraId || lerRanking().grupoId || dados.grupoId;
            if (chatRank && sockGlobal && novasRank && Object.keys(novasRank).length > 0) {
                for (const [uid, listaIds] of Object.entries(novasRank)) {
                    await notificarNovasConquistas(chatRank, uid, listaIds);
                }
            }
        } catch (e) {
            registrarLog('ERRO', `Conquistas ranking: ${e.message}`);
        }

        const rk = lerRanking();
        if (!rk.ativo || rk.rankingsFechados || !rk.grupoId || !sockGlobal) return;

        const { hora, minuto, diaSemana, dataStr } = obterHoraSPPartes();
        if (minuto !== 0 && minuto !== 30) return;

        const minutosDoDia = hora * 60 + minuto;
        if (minutosDoDia % INTERVALO_RANKING_MIN !== 0) return;

        if (!rk.diasAtivos.includes(diaSemana)) return;

        const dentroDoHorario = rk.horaInicio <= rk.horaFim
            ? (hora >= rk.horaInicio && hora <= rk.horaFim)
            : (hora >= rk.horaInicio || hora <= rk.horaFim);

        if (!dentroDoHorario) return;

        const slotAtual = `${dataStr}-${hora}:${minuto}`;
        if (rk.ultimoSlotEnviado === slotAtual) return;

        rk.ultimoSlotEnviado = slotAtual;
        salvarRanking(rk, true);

        const horaFormatada = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
        try {
            const usuarios = Object.values(rk.usuarios || {});
            if (usuarios.length > 0) {
                const listaComDelta = prepararListaRankingComDeltas(rk, true);
                const buffer = gerarImagemRanking(listaComDelta, `Atualizado ${horaFormatada}`);
                const legendaComp = gerarLegendaCompetitiva(listaComDelta);
                const _destinoRkAuto = lerDados().grupoRankingExtraId || rk.grupoId;
                await enviarSeguro(_destinoRkAuto, {
                    image: buffer,
                    mimetype: 'image/png',
                    caption: `📊 *RANKING DE ATIVIDADE (${horaFormatada})*\n${legendaComp}`
                });
            } else {
                const payload = gerarMensagemRanking(rk, `(${horaFormatada})`);
                await enviarSeguro(lerDados().grupoRankingExtraId || rk.grupoId, payload);
            }
        } catch (e) {
            registrarLog('ERRO', `Falha ao gerar imagem do ranking automatico: ${e.message}`);
            const payload = gerarMensagemRanking(rk, `(${horaFormatada})`);
            await enviarSeguro(rk.grupoId, payload);
        }
    } catch (e) {
        registrarLog('ERRO', `Erro no agendador: ${e.message}`);
    } finally {
        isSchedulerRunning = false;
    }
}, 15000);


let _autoCommitRodando = false;
function executarAutoCommitGit(motivo = 'auto') {
    if (_autoCommitRodando) return;
    _autoCommitRodando = true;
    try {
        exec('git status --porcelain', { cwd: process.cwd() }, (err, stdout) => {
            if (err || !stdout || !stdout.trim()) {
                _autoCommitRodando = false;
                return;
            }
            const agoraBr = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
            const msgCommit = `Auto-backup (${motivo}) - ${agoraBr}`;
            exec(`git add -A && git commit -m "${msgCommit}" && (git push origin HEAD 2>/dev/null || true)`, { cwd: process.cwd() }, () => {
                _autoCommitRodando = false;
            });
        });
    } catch (_) {
        _autoCommitRodando = false;
    }
}
const autoCommitInterval = setInterval(() => executarAutoCommitGit('15min'), 15 * 60 * 1000);
if (autoCommitInterval.unref) autoCommitInterval.unref();

async function reiniciarComAvisoSeJogando(origem = 'sistema') {
    const ativas = [...(typeof obterPartidasAtivas === 'function' ? obterPartidasAtivas() : []), ...(typeof obterPartidasFnafAtivas === 'function' ? obterPartidasFnafAtivas() : [])];
    if (ativas.length > 0 && sockGlobal) {
        const porChat = new Map();
        for (const p of ativas) {
            if (!p.chatId) continue;
            if (!porChat.has(p.chatId)) porChat.set(p.chatId, { tipos: new Set(), mencoes: new Set() });
            const reg = porChat.get(p.chatId);
            reg.tipos.add(p.tipo);
            (p.jogadores || []).forEach(j => reg.mencoes.add(j));
        }
        for (const [cId, info] of porChat.entries()) {
            const listaM = Array.from(info.mencoes);
            const tags = listaM.map(j => '@' + j.split('@')[0]).join(' ');
            const jogosTxt = Array.from(info.tipos).join(', ');
            await enviarSeguro(cId, {
                text: `⚠️🔄 *REINÍCIO EM 10 SEGUNDOS!*

🎮 Partida ativa detectada (*${jogosTxt}*): ${tags}
⏳ Concluam a jogada agora — se não terminar a tempo, todas as apostas serão *100% devolvidas automaticamente*!`,
                mentions: listaM
            }).catch(() => {});
        }
        await new Promise(r => setTimeout(r, 10000));
    }
    try { reembolsarPartidasAtivas(); } catch (_) {}
    try { try { reembolsarPartidasAtivas(); } catch (_) {}
        flushTudo();
        try { executarAutoCommitGit('shutdown'); } catch (_) {} } catch (_) {}
    try { executarAutoCommitGit('restart'); } catch (_) {}
    setTimeout(() => {
        exec('pm2 restart meu-bot', () => process.exit(0));
    }, 1200);
    return ativas.length;
}

try { global._gwyfParte2Ativa = Boolean(lerDados().gwyfParte2Ativa); } catch (_) { global._gwyfParte2Ativa = false; }

let _ultimaUrlCf = '';
let _falhasCfSeguidas = 0;
function monitorarCloudflaredAuto() {
    try {
        const logPath = path.join(process.cwd(), 'cloudflared.log');
        if (!fs.existsSync(logPath)) return;
        const conteudo = fs.readFileSync(logPath, 'utf8');
        const matches = conteudo.match(/https:\/\/[a-z0-9.-]+\.(?:trycloudflare\.com|lhr\.life|localhost\.run)/g);
        const urlAtual = matches && matches.length > 0 ? matches[matches.length - 1] : '';
        if (urlAtual && urlAtual !== _ultimaUrlCf) {
            _ultimaUrlCf = urlAtual;
            global._urlCloudflaredAtual = urlAtual;
            try {
                const cfgPath = path.join(process.cwd(), 'bot-config.json');
                const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
                cfg.urlPainelPublico = urlAtual;
                fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
            } catch (_) {}
            registrarLog('TUNEL', 'Novo link Cloudflare detectado automaticamente: ' + urlAtual);
        }
        if (urlAtual) {
            fetch(urlAtual + '/perfil', { signal: AbortSignal.timeout(5000) })
                .then(r => {
                    if (r.ok) _falhasCfSeguidas = 0;
                    else _falhasCfSeguidas++;
                })
                .catch(() => {
                    _falhasCfSeguidas++;
                    if (_falhasCfSeguidas >= 3) {
                        _falhasCfSeguidas = 0;
                        exec('pm2 restart cloudflared || pm2 start cloudflared --name cloudflared --output ~/meu-bot/cloudflared.log --error ~/meu-bot/cloudflared.log -- tunnel --url http://localhost:3000', () => {});
                    }
                });
        }
    } catch (_) {}
}
setTimeout(monitorarCloudflaredAuto, 3000);
const _cfWatcherInt = setInterval(monitorarCloudflaredAuto, 15000);
if (_cfWatcherInt.unref) _cfWatcherInt.unref();


global.usuarioAmaldicoado = function(jid) {
    try {
        if (!jid) return false;
        const seg = lerSeguranca();
        if (!seg.amaldicoados) return false;
        const num = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
        const reg = seg.amaldicoados[jid] || (num ? seg.amaldicoados[num] : null);
        if (!reg) return false;
        const ate = Number(reg.ate || 0);
        if (ate > 0 && Date.now() >= ate) {
            delete seg.amaldicoados[jid];
            if (num) delete seg.amaldicoados[num];
            salvarSeguranca(seg);
            return false;
        }
        return true;
    } catch (_) { return false; }
};

iniciarBackupUltraAutomatico();

global.concederConquistaExterna = async function(chatId, userId, conqId) {
    try {
        if (!userId || !conqId) return false;
        const c = lerConquistas();
        if (darConquista(c, userId, conqId)) {
            salvarConquistas(c, true);
            const _destinoConq = chatId || lerRanking().grupoId || lerDados().grupoId;
            if (_destinoConq && sockGlobal) {
                await notificarNovasConquistas(_destinoConq, userId, [conqId]);
            }
            return true;
        }
    } catch (_) {}
    return false;
};


global._autoSyncConqCache = new Map();
async function sincronizarConquistasAutomaticasUsuario(chatId, userId, nome = '') {
    try {
        if (!chatId || !userId) return;
        const agoraSc = Date.now();
        if (agoraSc - (global._autoSyncConqCache.get(userId) || 0) < 60000) return;
        global._autoSyncConqCache.set(userId, agoraSc);

        const c = lerConquistas();
        const ganhasAgora = [];
        const addIf = (cid) => { if (darConquista(c, userId, cid)) ganhasAgora.push(cid); };

        const rk = lerRanking();
        const xp = carregarXp(lerRanking);
        const uXp = xp.usuarios?.[userId] || {};
        const uRk = rk.usuarios?.[userId] || {};
        const msgs = Math.max(Number(uXp.msgsTotal || 0), Number(uRk.mensagens || 0), Number(rk.historico?.[userId] || 0));
        if (msgs >= 1) addIf('primeira_msg');
        if (msgs >= 100) addIf('100_msgs');
        if (msgs >= 500) addIf('500_msgs');
        if (msgs >= 1000) addIf('1000_msgs');
        if (msgs >= 2000) addIf('tagarela_2000');

        const ofMax = Math.max(Number(uXp.ofensiva || 0), Number(rk.ofensivas?.[userId]?.dias || 0));
        if ((c.dias?.[userId] || []).length >= 7 || ofMax >= 7) addIf('ativo_7dias');
        if (ofMax >= 3) addIf('seq_3dias');
        if ((rk.madrugada?.[userId] || 0) >= 1) addIf('madrugador');

        const eco = lerEconomia();
        const uEco = eco.usuarios?.[userId];
        if (uEco) {
            if (Number(uEco.maiorPix || 0) >= 500) addIf('pix_generoso');
            if ((uEco.coins || 0) === 0 && (uEco.banco || 0) === 0 && (uEco.totalGanho || 0) > 0) addIf('cassino_falido');
        }

        const pm = lerPatoMissoes();
        const uPm = pm.missoesUsuarios?.[userId];
        if (uPm) {
            if ((uPm.patosCapturados || 0) >= 1 || (uPm.patosHoje || 0) >= 1) addIf('cacador_patos');
            if ((uPm.lendariosCapturados || 0) >= 1) addIf('pato_lendario');
            if ((uPm.patosHoje || 0) >= 3) addIf('sniper_patos');
            if ((uPm.missoesCompletasHoje || 0) >= 4) addIf('mestre_missoes');
        }

        if (ganhasAgora.length > 0) {
            salvarConquistas(c, true);
            await notificarNovasConquistas(chatId, userId, ganhasAgora);
        }
    } catch (_) {}
}


async function despacharAvisosConquistasPendentes(grupoOficial) {
    try {
        if (!sockGlobal || !grupoOficial) return;
        const meta = await sockGlobal.groupMetadata(grupoOficial).catch(() => null);
        if (!meta || !Array.isArray(meta.participants)) return;

        // 1. Mapa oficial 100% exato @lid -> @s.whatsapp.net + conjunto de membros reais do grupo
        const mapaLidOficial = new Map();
        const membrosOficiais = new Set();
        const mapaNomeOficial = new Map();

        for (const p of meta.participants) {
            const ph = (p.phoneNumber && p.phoneNumber.endsWith('@s.whatsapp.net') ? p.phoneNumber : '')
                || (p.id && p.id.endsWith('@s.whatsapp.net') ? p.id : '')
                || (p.jid && p.jid.endsWith('@s.whatsapp.net') ? p.jid : '');
            if (ph) {
                membrosOficiais.add(ph);
                if (p.lid) mapaLidOficial.set(p.lid, ph);
                if (p.id && p.id.endsWith('@lid')) mapaLidOficial.set(p.id, ph);
            }
        }

        for (const arq of ['economia.json', 'ranking.json', 'xp.json', 'conquistas.json']) {
            if (!fs.existsSync(arq)) continue;
            try {
                const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
                for (const [jid, u] of Object.entries(d.usuarios || {})) {
                    const real = mapaLidOficial.get(jid) || jid;
                    if (membrosOficiais.has(real) && u?.nome) {
                        mapaNomeOficial.set(String(u.nome).trim().toLowerCase(), real);
                    }
                }
            } catch (_) {}
        }

        const resolverMembroGrupo = (rawJid, nomeHint = '') => {
            if (!rawJid && !nomeHint) return '';
            let cand = mapaLidOficial.get(rawJid) || rawJid;
            if (!membrosOficiais.has(cand) && nomeHint) {
                cand = mapaNomeOficial.get(String(nomeHint).trim().toLowerCase()) || cand;
            }
            return membrosOficiais.has(cand) ? cand : '';
        };

        const c = lerConquistas();
        const ganhasPorMembro = {};
        const darSeFalta = (rawJid, cid, nomeHint = '') => {
            const jid = resolverMembroGrupo(rawJid, nomeHint);
            if (!jid || !cid) return;
            if (darConquista(c, jid, cid)) {
                if (!ganhasPorMembro[jid]) ganhasPorMembro[jid] = [];
                if (!ganhasPorMembro[jid].includes(cid)) ganhasPorMembro[jid].push(cid);
            }
        };

        // 2. Migra conquistas presas em @lid para o @s.whatsapp.net oficial do membro
        for (const [jidKey, reg] of Object.entries(c.usuarios || {})) {
            if (jidKey.endsWith('@lid') && Array.isArray(reg?.conquistas)) {
                for (const cid of reg.conquistas) darSeFalta(jidKey, cid, reg.nome || '');
            }
        }

        // 3. Varre todos os logs históricos convertendo @lid pelo mapa oficial do WhatsApp
        if (fs.existsSync('logs')) {
            for (const arqLog of fs.readdirSync('logs').filter(f => f.endsWith('.log')).sort()) {
                const linhasLog = fs.readFileSync(`logs/${arqLog}`, 'utf8').split('\n');
                for (const linha of linhasLog) {
                    const mCmd = linha.match(/\[COMANDO\]\s+(.+?)\s+\((\d+@(?:lid|s\.whatsapp\.net))\)\s+executou\s+"([^"]+)"/);
                    if (mCmd) {
                        const nome = mCmd[1].trim();
                        const jid = mCmd[2].trim();
                        const cmdStr = mCmd[3].trim();
                        const base = cmdStr.split(/\s+/)[0].toLowerCase();

                        darSeFalta(jid, 'primeira_msg', nome);
                        if (['!fig', '!figsom', '!figurinha', '!sticker', '!s'].includes(base)) darSeFalta(jid, 'artista_fig', nome);
                        if (['!pix', '!transferir', '!pagar'].includes(base)) {
                            const numPix = cmdStr.split(/\s+/).find(p => /^\d+$/.test(p));
                            if (numPix && parseInt(numPix, 10) >= 500) darSeFalta(jid, 'pix_generoso', nome);
                        }
                        if (['!quitar', '!pagardivida'].includes(base)) darSeFalta(jid, 'agiota_vip', nome);
                        if (['!entrar', '!participar', '!vaga'].includes(base)) darSeFalta(jid, 'participante', nome);
                    }
                    const mSort = linha.match(/\[SORTEIO\]\s+Resultado anunciado\s+\|\s+Ganhadores:\s+(.+)$/);
                    if (mSort) {
                        for (const ng of mSort[1].split(',').map(s => s.trim()).filter(Boolean)) {
                            darSeFalta('', 'sortudo', ng);
                            darSeFalta('', 'participante', ng);
                        }
                    }
                }
            }
        }

        // 4. Varre snapshots-auto/ do economia.json para transferências >= 500 GC
        if (fs.existsSync('snapshots-auto')) {
            const snaps = fs.readdirSync('snapshots-auto').filter(d => d.startsWith('snap_')).sort();
            for (let i = 1; i < snaps.length; i++) {
                const fAnt = `snapshots-auto/${snaps[i - 1]}/economia.json`;
                const fDep = `snapshots-auto/${snaps[i]}/economia.json`;
                if (!fs.existsSync(fAnt) || !fs.existsSync(fDep)) continue;
                try {
                    const uAnt = JSON.parse(fs.readFileSync(fAnt, 'utf8')).usuarios || {};
                    const uDep = JSON.parse(fs.readFileSync(fDep, 'utf8')).usuarios || {};
                    const pagadores = [];
                    let houveRec = false;
                    for (const [jid, dObj] of Object.entries(uDep)) {
                        const aObj = uAnt[jid];
                        if (!aObj || !dObj) continue;
                        const diff = ((dObj.coins || 0) + (dObj.banco || 0)) - ((aObj.coins || 0) + (aObj.banco || 0));
                        if (diff <= -500) pagadores.push({ jid, nome: dObj.nome || '' });
                        if (diff >= 500) houveRec = true;
                    }
                    if (houveRec) {
                        for (const p of pagadores) darSeFalta(p.jid, 'pix_generoso', p.nome);
                    }
                } catch (_) {}
            }
        }

        // 5. Varre xp.json, ranking.json, economia.json, pato-missoes.json e fnaf-recordes.json
        const xpData = carregarXp(lerRanking);
        const rkData = lerRanking();
        for (const jid of new Set([...Object.keys(xpData.usuarios || {}), ...Object.keys(rkData.usuarios || {}), ...Object.keys(rkData.historico || {})])) {
            const uXp = xpData.usuarios?.[jid] || {};
            const uRk = rkData.usuarios?.[jid] || {};
            const nome = uXp.nome || uRk.nome || '';
            const msgs = Math.max(Number(uXp.msgsTotal || 0), Number(uRk.mensagens || 0), Number(rkData.historico?.[jid] || 0));
            if (msgs >= 1) darSeFalta(jid, 'primeira_msg', nome);
            if (msgs >= 100) darSeFalta(jid, '100_msgs', nome);
            if (msgs >= 500) darSeFalta(jid, '500_msgs', nome);
            if (msgs >= 1000) darSeFalta(jid, '1000_msgs', nome);
            if (msgs >= 2000) darSeFalta(jid, 'tagarela_2000', nome);
            const ofMax = Math.max(Number(uXp.ofensiva || 0), Number(rkData.ofensivas?.[jid]?.dias || 0));
            if ((c.dias?.[jid] || []).length >= 7 || ofMax >= 7) darSeFalta(jid, 'ativo_7dias', nome);
            if (ofMax >= 3) darSeFalta(jid, 'seq_3dias', nome);
            if ((rkData.madrugada?.[jid] || 0) >= 1) darSeFalta(jid, 'madrugador', nome);
        }

        const ecoData = lerEconomia();
        const ricos = Object.values(ecoData.usuarios || {})
            .filter(u => u && u.id)
            .map(u => ({ id: u.id, nome: u.nome || '', pat: (u.coins || 0) + (u.banco || 0) }))
            .filter(u => u.pat > 0)
            .sort((a, b) => b.pat - a.pat);
        if (ricos[0]) darSeFalta(ricos[0].id, 'elon_mosca', ricos[0].nome);
        for (const [jid, u] of Object.entries(ecoData.usuarios || {})) {
            if (!u) continue;
            if (Number(u.maiorPix || 0) >= 500) darSeFalta(jid, 'pix_generoso', u.nome || '');
            if ((u.coins || 0) === 0 && (u.banco || 0) === 0 && (u.totalGanho || 0) > 0) darSeFalta(jid, 'cassino_falido', u.nome || '');
        }

        const pmData = lerPatoMissoes();
        for (const [jid, u] of Object.entries(pmData.missoesUsuarios || {})) {
            if (!u) continue;
            if ((u.patosCapturados || 0) >= 1 || (u.patosHoje || 0) >= 1) darSeFalta(jid, 'cacador_patos', u.nome || '');
            if ((u.lendariosCapturados || 0) >= 1) darSeFalta(jid, 'pato_lendario', u.nome || '');
            if ((u.patosHoje || 0) >= 3) darSeFalta(jid, 'sniper_patos', u.nome || '');
            if ((u.missoesCompletasHoje || 0) >= 4) darSeFalta(jid, 'mestre_missoes', u.nome || '');
        }

        if (fs.existsSync('fnaf-recordes.json')) {
            const fRec = JSON.parse(fs.readFileSync('fnaf-recordes.json', 'utf8'));
            const fOrd = Object.values(fRec).filter(u => u && (u.recorde || 0) > 0).sort((a, b) => (b.recorde - a.recorde) || (b.totalAcertos - a.totalAcertos));
            fOrd.forEach((u, idxF) => {
                darSeFalta(u.id, 'fnaf_infinito', u.nome || '');
                if (idxF < 3) darSeFalta(u.id, 'fnaf_inf_top3', u.nome || '');
                if (idxF === 0) darSeFalta(u.id, 'fnaf_inf_top1', u.nome || '');
                if ((u.recorde || 0) >= 20) darSeFalta(u.id, 'fnaf_streak_20', u.nome || '');
                if ((u.vitorias || 0) >= 10) darSeFalta(u.id, 'fnaf_10_vitorias', u.nome || '');
                if ((u.totalAcertos || 0) >= 100) darSeFalta(u.id, 'fnaf_100_acertos', u.nome || '');
            });
        }

        const entradas = Object.entries(ganhasPorMembro).filter(([, arr]) => arr.length > 0);
        if (entradas.length > 0) {
            salvarConquistas(c, true);
            const linhas = ['🏆✨ *CONQUISTAS RECUPERADAS & SINCRONIZADAS!* ✨🏆', '━━━━━━━━━━━━━━━━━━━━━━', ''];
            const mencoes = [];
            for (const [jid, cids] of entradas) {
                const nomesC = cids.map(id => CONQUISTAS.find(k => k.id === id)?.nome || id).join(', ');
                linhas.push(`• @${jid.split('@')[0]}: ${nomesC}`);
                mencoes.push(jid);
            }
            await enviarSeguro(grupoOficial, { text: linhas.join('\n'), mentions: mencoes });
        }
    } catch (e) {
        registrarLog('ERRO', 'Auditoria de conquistas: ' + e.message);
    }
}

const app = express();
app.use(express.json({ limit: '50mb' }));

const tentativasAuthPorIp = new Map();
const AUTH_JANELA_MS = 5 * 60 * 1000;
const AUTH_MAX_FALHAS = 10;

function compararSenhaSegura(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const hashA = crypto.createHash('sha256').update(a).digest();
    const hashB = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(hashA, hashB);
}

function ipBloqueadoPorRateLimit(ip) {
    const agora = Date.now();
    const reg = tentativasAuthPorIp.get(ip);
    if (!reg) return false;
    if (agora > reg.resetEm) {
        tentativasAuthPorIp.delete(ip);
        return false;
    }
    return reg.falhas >= AUTH_MAX_FALHAS;
}

function registrarFalhaAuth(ip) {
    const agora = Date.now();
    const reg = tentativasAuthPorIp.get(ip);
    if (!reg || agora > reg.resetEm) {
        tentativasAuthPorIp.set(ip, { falhas: 1, resetEm: agora + AUTH_JANELA_MS });
    } else {
        reg.falhas += 1;
    }
    if (tentativasAuthPorIp.size > 500) {
        for (const [k, v] of tentativasAuthPorIp.entries()) {
            if (agora > v.resetEm) tentativasAuthPorIp.delete(k);
        }
    }
}

function verificarSenha(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    if (ipBloqueadoPorRateLimit(ip)) {
        return res.status(429).json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' });
    }
    const senha = req.headers['x-senha'] || req.query.senha;
    if (!compararSenhaSegura(String(senha || ''), SENHA_PAINEL)) {
        registrarFalhaAuth(ip);
        return res.status(401).json({ erro: 'Senha incorreta!' });
    }
    next();
}

app.use(express.static('public'));

app.get('/api/health', (req, res) => {
    res.json({
        ok: true,
        uptime: Math.floor(process.uptime()),
        connected: botConectado
    });
});

app.post('/api/login', (req, res) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    if (ipBloqueadoPorRateLimit(ip)) {
        return res.status(429).json({ erro: 'Muitas tentativas. Aguarde 5 minutos.' });
    }
    if (compararSenhaSegura(String(req.body?.senha || ''), SENHA_PAINEL)) {
        tentativasAuthPorIp.delete(ip);
        return res.json({ ok: true });
    }
    registrarFalhaAuth(ip);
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

app.get('/api/ranking-bg', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const buf = obterBufferRankingBg();
    if (!buf) return res.status(404).json({ erro: 'Sem imagem de fundo' });
    const ehJpg = buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
    res.set('Content-Type', ehJpg ? 'image/jpeg' : 'image/png');
    res.send(buf);
});

app.post('/api/ranking-bg', verificarSenha, (req, res) => {
    try {
        const { imageBase64 } = req.body || {};
        if (!imageBase64 || typeof imageBase64 !== 'string') {
            return res.status(400).json({ erro: 'imageBase64 obrigatório' });
        }
        const base64Limpo = imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
        const buffer = Buffer.from(base64Limpo, 'base64');
        if (buffer.length > 8 * 1024 * 1024) {
            return res.status(400).json({ erro: 'Imagem muito grande (máx 8MB)' });
        }
        if (!ehImagemValidaBuffer(buffer)) {
            return res.status(400).json({ erro: 'Formato inválido. Envie apenas PNG ou JPG válido.' });
        }
        fs.writeFileSync(ARQUIVO_RANKING_BG, buffer);
        cacheRankingBgBuffer = buffer;
        registrarLog('RANKING', `Imagem de fundo atualizada (${buffer.length} bytes)`);
        res.json({ ok: true, tamanho: buffer.length });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.delete('/api/ranking-bg', verificarSenha, (req, res) => {
    try {
        if (fs.existsSync(ARQUIVO_RANKING_BG)) fs.unlinkSync(ARQUIVO_RANKING_BG);
        cacheRankingBgBuffer = null;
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
        res.json({ ok: true, config: lerRankingConfig() });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

app.post('/api/ranking-config/reset', verificarSenha, (req, res) => {
    try {
        cacheRankingConfig = { ...RANKING_CORES_PADRAO };
        escreverJsonSeguro(ARQUIVO_RANKING_CONFIG, cacheRankingConfig);
        res.json({ ok: true, config: cacheRankingConfig });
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
    dados.aberto = Boolean(req.body?.aberto);
    dados.silencioso = Boolean(req.body?.silencioso);
    if (dados.aberto && !estavaAberto) {
        dados.aguardandoVelocista = true;
    } else if (!dados.aberto) {
        dados.aguardandoVelocista = false;
    }
    salvarDados(dados, true);

    if (sockGlobal) {
        if (dados.aberto && !dados.silencioso) {
            await enviarSeguro(dados.grupoId, { text: '🎲 *SORTEIO ABERTO!*\nQualquer mensagem enviada aqui no grupo agora já garante sua vaga! _(Top 3 = 3x, Top 4-10 = 2x chances)_' });
        } else if (!dados.aberto && estavaAberto) {
            await enviarSeguro(dados.grupoId, gerarResumoFechamento(dados));
        }
    }
    res.json({ ok: true });
});

let ultimoSorteioAuditoria = null;

function hmacRandomUint32(seedHex, label) {
    const h = crypto.createHmac('sha256', seedHex).update(label).digest();
    return h.readUInt32BE(0);
}

function seededUniformInt(seedHex, scope, max) {
    if (max <= 1) return 0;
    const limit = Math.floor(0x100000000 / max) * max;
    let counter = 0;
    while (true) {
        const val = hmacRandomUint32(seedHex, `${scope}:${counter++}`);
        if (val < limit) return val % max;
    }
}

function seededShuffle(seedHex, scope, lista) {
    const arr = [...lista];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = seededUniformInt(seedHex, `${scope}:${i}`, i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

app.post('/api/iniciar-giro', verificarSenha, async (req, res) => {
    const { titulo, qtd } = req.body || {};
    const vagas = Math.max(1, Math.min(20, parseInt(qtd, 10) || 1));
    const dados = lerDados();
    const lista = calcularParticipantesComPeso(dados).sort((a, b) => String(a.id).localeCompare(String(b.id)));

    if (lista.length < vagas) {
        return res.status(400).json({ ok: false, erro: 'Participantes insuficientes na fila!' });
    }

    const ticketsBase = [];
    for (const p of lista) {
        const peso = Math.max(1, Number(p.peso) || 1);
        for (let k = 0; k < peso; k++) ticketsBase.push({ ...p });
    }

    const urnaCanonical = JSON.stringify(ticketsBase.map(t => t.id));
    const urnaHash = crypto.createHash('sha256').update(urnaCanonical).digest('hex');
    const seedSecreta = crypto.randomBytes(32).toString('hex');
    const nonce = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const hashCompromisso = crypto.createHash('sha256').update(`${seedSecreta}|${urnaHash}|${nonce}`).digest('hex');

    const urnaEmbaralhada = seededShuffle(seedSecreta, 'shuffle', ticketsBase);
    const indiceAlvo = seededUniformInt(seedSecreta, 'winner:0', urnaEmbaralhada.length);
    const primeiro = urnaEmbaralhada[indiceAlvo];
    const ganhadores = [primeiro];

    let restantes = urnaEmbaralhada.filter(p => p.id !== primeiro.id);
    let step = 1;
    while (ganhadores.length < vagas && restantes.length > 0) {
        const idx = seededUniformInt(seedSecreta, `winner:${step++}`, restantes.length);
        const escolhido = restantes[idx];
        ganhadores.push(escolhido);
        restantes = restantes.filter(p => p.id !== escolhido.id);
    }

    ultimoSorteioAuditoria = {
        seedSecreta,
        hashCompromisso,
        urnaHash,
        nonce,
        indiceAlvo,
        ganhadores,
        totalParticipantes: lista.length,
        totalTickets: ticketsBase.length,
        titulo: titulo || '',
        vagas
    };

    registrarLog('AUDITORIA', `Giro PF iniciado | Hash: ${hashCompromisso} | UrnaHash: ${urnaHash} | Nonce: ${nonce} | Seed: ${seedSecreta}`);
    registrarLog('SORTEIO', `Giro iniciado | Premio: ${titulo || 'N/A'} | Vagas: ${vagas} | Ganhadores: ${ganhadores.map(g => g.nome).join(', ')}`);

    if (sockGlobal && dados.grupoId) {
        const msgAviso = `🎡 *GIRANDO A ROLETA AGORA!*\n`
            + `${titulo ? `🎁 *Prêmio:* ${titulo}\n` : ''}`
            + `🏆 *Vagas:* ${vagas}\n`
            + `👥 *Urna:* ${lista.length} inscritos (${ticketsBase.length} tickets)\n`
            + `🔒 *Hash SHA-256 (Compromisso):*\n\`${hashCompromisso}\`\n`
            + `📋 *Hash da Urna:* \`${urnaHash.slice(0, 16)}\`\n`
            + `🔢 *Nonce:* \`${nonce}\`\n\n`
            + `_A seed secreta será revelada com o vídeo oficial para auditoria!_`;
        await enviarSeguro(dados.grupoId, { text: msgAviso });
    }

    res.json({
        ok: true,
        hashCompromisso,
        urnaHash,
        nonce,
        indiceAlvo,
        ganhadores,
        urnaEmbaralhada
    });
});
app.post('/api/limpar', verificarSenha, (req, res) => {
    const dados = lerDados();
    dados.participantes = [];
    dados.horaDouradaAte = 0;
    dados.aguardandoVelocista = false;
    salvarDados(dados, true);
    res.json({ ok: true });
});

app.post('/api/anunciar', verificarSenha, async (req, res) => {
    const { ganhadores: ganhReq, titulo, removerGanhadores, videoBase64 } = req.body || {};
    const aud = ultimoSorteioAuditoria;
    const ganhadores = (aud && Array.isArray(aud.ganhadores) && aud.ganhadores.length > 0) ? aud.ganhadores : ganhReq;

    if (!Array.isArray(ganhadores) || ganhadores.length === 0) {
        return res.status(400).json({ erro: 'Lista de ganhadores inválida ou vazia.' });
    }

    registrarLog('SORTEIO', `Resultado anunciado | Ganhadores: ${ganhadores.map(g => g?.nome || 'N/A').join(', ')}`);
    const dados = lerDados();

    if (!sockGlobal || !dados.grupoId) {
        return res.status(400).json({ erro: 'Nenhum grupo vinculado! Mande !abrir dentro do grupo primeiro.' });
    }

    const listaCompleta = calcularParticipantesComPeso(dados);
    const totalTickets = listaCompleta.reduce((acc, p) => acc + p.peso, 0);
    const horaBR = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

    let texto = `🎉 *RESULTADO OFICIAL DO SORTEIO${titulo ? ': ' + String(titulo).toUpperCase() : ''}* 🎉\n\n`;
    const mencoes = [];

    ganhadores.forEach((g, idx) => {
        if (!g?.id) return;
        const numLimpo = String(g.id).split('@')[0];
        const tagBonus = g.peso === 3 ? ' 🥇_(3x)_' : (g.peso === 2 ? ' ⚡_(2x)_' : '');
        texto += `🏆 *${idx + 1}º Lugar:* @${numLimpo} (${g.nome || 'Participante'})${tagBonus}\n`;
        mencoes.push(g.id);
    });

    texto += `\n📋 *Comprovante da Urna:*\n`;
    texto += `• *Data/Hora:* ${horaBR}\n`;
    texto += `• *Participantes:* ${aud ? aud.totalParticipantes : listaCompleta.length} (${aud ? aud.totalTickets : totalTickets} tickets)\n`;

    if (aud) {
        texto += `\n🔐 *Auditoria Provably Fair (SHA-256):*\n`;
        texto += `• *Hash Inicial:* \`${aud.hashCompromisso}\`\n`;
        texto += `• *Seed Revelada:* \`${aud.seedSecreta}\`\n`;
        texto += `• *Hash da Urna:* \`${aud.urnaHash}\`\n`;
        texto += `• *Nonce:* \`${aud.nonce}\`\n`;
        texto += `_Confira: SHA256(seed|urnaHash|nonce) = Hash Inicial_\n`;
    }

    texto += `\nParabéns aos vencedores! 🥳`;

    const ehMp4Entrada = typeof videoBase64 === 'string' && videoBase64.startsWith('data:video/mp4');
    const tempIn = `./temp_${Date.now()}_${process.pid}.${ehMp4Entrada ? 'mp4' : 'webm'}`;
    const tempMp4 = `./temp_${Date.now()}_${process.pid}_final.mp4`;
    let videoEnviado = false;
    let motivoVideo = '';
    let tamanhoVideoBytes = 0;

    try {
        if (videoBase64 && typeof videoBase64 === 'string') {
            const base64Limpo = videoBase64.includes(',') ? videoBase64.split(',')[1] : videoBase64;
            const bufIn = Buffer.from(base64Limpo, 'base64');
            if (bufIn.length < 1024) {
                throw new Error(`Vídeo gravado vazio/muito pequeno (${bufIn.length} bytes)`);
            }
            fs.writeFileSync(tempIn, bufIn);

            await new Promise((resolve, reject) => {
                execFile(
                    'ffmpeg',
                    ['-y', '-i', tempIn, '-an', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-r', '24', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tempMp4],
                    { timeout: 120000, maxBuffer: 10 * 1024 * 1024 },
                    (err, stdout, stderr) => {
                        if (err) reject(new Error(`${err.message} | ${String(stderr || '').slice(-200)}`));
                        else resolve();
                    }
                );
            });

            const bufferMp4 = fs.readFileSync(tempMp4);
            tamanhoVideoBytes = bufferMp4.length;
            try { fs.writeFileSync('./ultimo_sorteio.mp4', bufferMp4); } catch (_) {}

            let erroEnvio = null;
            for (let tent = 1; tent <= 2; tent++) {
                try {
                    await sockGlobal.sendMessage(dados.grupoId, {
                        video: bufferMp4,
                        mimetype: 'video/mp4',
                        caption: texto,
                        mentions: mencoes
                    });
                    videoEnviado = true;
                    erroEnvio = null;
                    break;
                } catch (eSend) {
                    erroEnvio = eSend;
                    registrarLog('ERRO', `Tentativa ${tent} envio video MP4 falhou: ${eSend.message}`);
                    if (tent < 2) await new Promise(r => setTimeout(r, 2500));
                }
            }
            if (!videoEnviado && erroEnvio) throw erroEnvio;
        } else {
            motivoVideo = 'Navegador não enviou videoBase64.';
            await enviarSeguro(dados.grupoId, { text: texto, mentions: mencoes });
        }
    } catch (err) {
        motivoVideo = err.message || String(err);
        console.error('Erro video MP4:', motivoVideo);
        registrarLog('ERRO', `Falha no envio do video MP4: ${motivoVideo}`);
        await enviarSeguro(dados.grupoId, { text: texto, mentions: mencoes });
    } finally {
        try { if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn); } catch (_) {}
        try { if (fs.existsSync(tempMp4)) fs.unlinkSync(tempMp4); } catch (_) {}
    }

    ultimoSorteioAuditoria = null;

    try {
        const c = lerConquistas();
        ganhadores.forEach(g => { if (g?.id) darConquista(c, g.id, 'sortudo'); });
        dados.participantes.forEach(p => { if (p?.id) darConquista(c, p.id, 'participante'); });
        salvarConquistas(c, true);
    } catch (e) {
        registrarLog('ERRO', `Conquistas anunciar: ${e.message}`);
    }

    if (removerGanhadores) {
        const idsRemover = ganhadores.map(g => g?.id).filter(Boolean);
        dados.participantes = dados.participantes.filter(p => !idsRemover.includes(p.id));
        salvarDados(dados, true);
    }

    res.json({ ok: true, videoEnviado, motivoVideo, tamanhoVideoBytes });
});

const httpServer = registrarRotasPainel(app, verificarSenha, {
    getSock: () => sockGlobal,
    enviarSeguro, lerDados, salvarDados,
    lerRanking, salvarRanking,
    lerRankingConfig, salvarRankingConfig, RANKING_CORES_PADRAO,
    lerSeguranca, salvarSeguranca,
    lerRegistroAdv: typeof lerRegistroAdv === 'function' ? lerRegistroAdv : undefined,
    obterNomeUsuario: typeof obterNomeUsuario === 'function' ? obterNomeUsuario : undefined,
    mascararNumero, normalizarJid,
    lerConquistas, salvarConquistas, darConquista, CONQUISTAS, notificarNovasConquistas,
    gerarImagemRanking, carregarXp, iniciarSemana, listaRankingSemanal, obterPatente,
    flushCachesPendentes,
    limparTimerUltimoAto: typeof limparTimerUltimoAto === 'function' ? limparTimerUltimoAto : undefined,
    finalizarUltimoAto: typeof finalizarUltimoAto === 'function' ? finalizarUltimoAto : undefined,
    registrarLog, TERMOS_BLOQUEADOS, temLinkProibido, PASTA_LOGS, resolverJidReal
});

app.all('/api/perfil-preview', express.json({ limit: '8mb' }), (req, res) => {
    try {
        const q = req.method === 'POST' ? (req.body || {}) : (req.query || {});
        let bgBuf = null;
        if (q.bgBase64 && typeof q.bgBase64 === 'string' && q.bgBase64.includes(',')) {
            bgBuf = Buffer.from(q.bgBase64.split(',')[1], 'base64');
        }
        let stickerBuf = null;
        if (q.stickerBase64 && typeof q.stickerBase64 === 'string' && q.stickerBase64.includes(',')) {
            stickerBuf = Buffer.from(q.stickerBase64.split(',')[1], 'base64');
        }
        const png = gerarCardPerfil({
            nome: String(q.nome || 'Membro dos Guri').slice(0, 22),
            posRk: 1, lvl: 12,
            patenteNome: 'Lenda da Central', proxNome: 'Supremo dos Guri',
            msgsTotal: 1840, ofensiva: 9, progresso: 0.74, barLabel: '1840 / 2500 msgs (74%)',
            tagVip: String(q.tag || 'VIP OS GURI').slice(0, 22),
            corTexto: String(q.cor || ''),
            corNome: String(q.corNome || ''),
            corBarra: String(q.corBarra || ''),
            corBorda: String(q.corBorda || ''),
            opacidadeFundo: typeof q.opacidade === 'number' ? q.opacidade : 0.45,
            tema: String(q.tema || 'padrao'),
            layout: String(q.layout || 'classico'),
            bio: String(q.bio || '').slice(0, 55),
            moldura: String(q.moldura || 'quadrada'),
            mensagens: 412, diasAtivos: 18, advs: 0,
            conqIds: Array.isArray(q.conquistas) && q.conquistas.length ? q.conquistas : ['top1', '1000_msgs', 'cacador_patos', 'pato_lendario', 'sortudo'],
            totalConqUser: 14, vitrineCustom: true, maxConq: 25,
            inscrito: true, sorteioTexto: 'Sorteio: Inscrito (3x tickets • 412 msgs)',
            avatarBuf: null, bgBuf, stickerBuf,
            stickerX: typeof q.stickerX === 'number' ? q.stickerX : 740,
            stickerY: typeof q.stickerY === 'number' ? q.stickerY : 336,
            stickerSize: Number(q.stickerSize) || 96
        });
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-store');
        res.send(png);
    } catch (e) { res.status(500).send(e.message); }
});

app.post('/api/salvar-preset-perfil', express.json({ limit: '8mb' }), (req, res) => {
    try {
        if (!fs.existsSync('./perfis-presets')) fs.mkdirSync('./perfis-presets', { recursive: true });
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let cod = '';
        for (let i = 0; i < 5; i++) cod += chars[Math.floor(Math.random() * chars.length)];
        fs.writeFileSync(`./perfis-presets/${cod}.json`, JSON.stringify(req.body || {}));
        res.json({ ok: true, codigo: cod });
    } catch (e) { res.status(500).json({ ok: false, erro: e.message }); }
});

const tokensPerfilWeb = new Map();
function gerarTokenPerfilWeb(jid, nome) {
    const num = String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    tokensPerfilWeb.set(code, { jid, num, nome: nome || num, exp: Date.now() + 30 * 60 * 1000 });
    return code;
}

app.get('/pacote-poppy', (req, res) => { if (fs.existsSync('pacote-poppy-ia.txt')) res.download('pacote-poppy-ia.txt'); else res.status(404).send('Arquivo não encontrado'); });

app.get('/api/perfil-sessao', (req, res) => {
    try {
        const tk = String(req.query.token || "").toUpperCase().trim();
        const sess = tokensPerfilWeb.get(tk);
        if (!sess || sess.exp < Date.now()) {
            return res.status(401).json({ ok: false, erro: "Sessão expirada. Mande !editarperfil no grupo para pegar um link novo!" });
        }
        const db = lerEconomia();
        const rk = lerRanking();
        const cq = lerConquistas();
        const uEco = Object.values(db.usuarios || {}).find(x => String(x?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "") === sess.num) || {};
        const uRk = Object.values(rk.usuarios || {}).find(x => String(x?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "") === sess.num) || {};
        const uCq = Object.values(cq.usuarios || {}).find(x => String(x?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "") === sess.num) || {};
        const idsDesbloqueadas = Array.isArray(uCq.conquistas) ? uCq.conquistas : [];
        const conquistasReais = CONQUISTAS
            .filter(c => idsDesbloqueadas.includes(c.id))
            .map(c => ({ id: c.id, nome: c.nome, emoji: c.emoji || "🏅" }));

        let bgBase64 = "";
        if (uEco.fundoArquivo && fs.existsSync("./perfis-bg/" + uEco.fundoArquivo)) {
            bgBase64 = "data:image/jpeg;base64," + fs.readFileSync("./perfis-bg/" + uEco.fundoArquivo).toString("base64");
        }

        const stickersSalvos = [];
        if (Array.isArray(uEco.stickersLista)) {
            for (const sItem of uEco.stickersLista) {
                if (sItem && sItem.arquivo && fs.existsSync(sItem.arquivo)) {
                    stickersSalvos.push({
                        base64: "data:image/png;base64," + fs.readFileSync(sItem.arquivo).toString("base64"),
                        x: Number(sItem.x ?? 680),
                        y: Number(sItem.y ?? 280),
                        w: Number(sItem.w || sItem.size || 100),
                        h: Number(sItem.h || sItem.size || 100),
                        rot: Number(sItem.rot || 0)
                    });
                }
            }
        }

        res.json({
            ok: true,
            nome: uRk.nome || sess.nome,
            num: sess.num,
            coins: Number(uEco.coins) || 0,
            msgs: Number(uRk.mensagens) || 0,
            conquistasReais,
            config: {
                layout: uEco.layoutPerfil || "limpo",
                tema: uEco.temaPerfil || "padrao",
                moldura: uEco.molduraPerfil || "quadrada",
                bio: uEco.bioPerfil || "",
                corNome: uEco.corPerfilNome || "",
                corBarra: uEco.corPerfilBarra || "",
                corBorda: uEco.corPerfilBorda || "",
                opacidade: typeof uEco.opacidadeFundo === "number" ? uEco.opacidadeFundo : 0.30,
                bgZoom: Number(uEco.bgZoom) || 1,
                bgOffX: Number(uEco.bgOffX) || 0,
                bgOffY: Number(uEco.bgOffY) || 0,
                bgBase64,
                stickers: stickersSalvos,
                conquistas: Array.isArray(uEco.vitrineConquistas) ? uEco.vitrineConquistas : []
            }
        });
    } catch (e) { res.status(500).json({ ok: false, erro: e.message }); }
});

app.get('/api/perfil-membros', (req, res) => {
    try {
        const db = lerEconomia();
        const rk = lerRanking();
        const mapa = new Map();
        Object.values(rk.usuarios || {}).forEach(u => {
            const num = String(u?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "");
            if (num) mapa.set(num, { id: u.id, num, nome: u.nome || num });
        });
        Object.values(db.usuarios || {}).forEach(u => {
            const num = String(u?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "");
            if (num && !mapa.has(num)) mapa.set(num, { id: u.id, num, nome: u.nome || num });
        });
        res.json({ ok: true, membros: Array.from(mapa.values()) });
    } catch (e) { res.status(500).json({ ok: false, erro: e.message }); }
});

app.post('/api/aplicar-perfil-direto', express.json({ limit: '8mb' }), (req, res) => {
    try {
        const pData = req.body || {};
        const sessTk = pData.token ? tokensPerfilWeb.get(String(pData.token).toUpperCase().trim()) : null;
        if (pData.token && (!sessTk || sessTk.exp < Date.now())) return res.status(401).json({ ok: false, erro: "Código expirado! Mande !editarperfil no grupo." });
        const alvoRaw = sessTk ? sessTk.num : String(pData.alvo || "").trim();
        const numU = alvoRaw.split("@")[0].split(":")[0].replace(/\D/g, "");
        if (!numU || numU.length < 6) {
            return res.status(400).json({ ok: false, erro: "Selecione seu perfil ou digite seu número com DDD!" });
        }
        const db = lerEconomia();
        let eu = Object.values(db.usuarios || {}).find(x => String(x?.id || "").split("@")[0].split(":")[0].replace(/\D/g, "") === numU);
        if (!eu) {
            const jidNovo = numU + "@s.whatsapp.net";
            eu = garantirUsuarioEco(db, jidNovo, pData.nome || numU);
        }
        if (pData.layout) eu.layoutPerfil = pData.layout;
        if (pData.tema) eu.temaPerfil = pData.tema;
        if (pData.moldura) eu.molduraPerfil = pData.moldura;
        if (typeof pData.bio === "string") eu.bioPerfil = pData.bio.slice(0, 55);
        if (typeof pData.corNome === "string") eu.corPerfilNome = pData.corNome;
        if (typeof pData.corBarra === "string") eu.corPerfilBarra = pData.corBarra;
        if (typeof pData.corBorda === "string") eu.corPerfilBorda = pData.corBorda;
        if (typeof pData.opacidade === "number") eu.opacidadeFundo = pData.opacidade;
        if (typeof pData.bgZoom === "number") eu.bgZoom = pData.bgZoom;
        if (typeof pData.bgOffX === "number") eu.bgOffX = pData.bgOffX;
        if (typeof pData.bgOffY === "number") eu.bgOffY = pData.bgOffY;
        if (Array.isArray(pData.conquistas)) eu.vitrineConquistas = pData.conquistas.slice(0, 8);

        if (Array.isArray(pData.stickers)) {
            if (!fs.existsSync("./perfis-stickers")) fs.mkdirSync("./perfis-stickers", { recursive: true });
            const novaLista = [];
            pData.stickers.slice(0, 6).forEach((sItem, i) => {
                if (sItem && sItem.base64 && sItem.base64.includes(",")) {
                    const arq = `./perfis-stickers/${numU}_${i}.png`;
                    fs.writeFileSync(arq, Buffer.from(sItem.base64.split(",")[1], "base64"));
                    novaLista.push({ arquivo: arq, x: Math.round(Number(sItem.x ?? 680)), y: Math.round(Number(sItem.y ?? 280)), w: Math.round(Number(sItem.w || sItem.size || 100)), h: Math.round(Number(sItem.h || sItem.size || 100)), rot: Math.round(Number(sItem.rot || 0)) });
                }
            });
            eu.stickersLista = novaLista;
        }
        if (pData.bgBase64 && pData.bgBase64.includes(",")) {
            if (!fs.existsSync("./perfis-bg")) fs.mkdirSync("./perfis-bg", { recursive: true });
            fs.writeFileSync(`./perfis-bg/${numU}.jpg`, Buffer.from(pData.bgBase64.split(",")[1], "base64"));
            eu.fundoArquivo = `${numU}.jpg`;
        }
        salvarEconomia(db);
        res.json({ ok: true });
    } catch (e) { res.status(500).json({ ok: false, erro: e.message }); }
});

app.post('/api/reiniciar-seguro', async (req, res) => {
    const ip = String(req.ip || req.socket?.remoteAddress || '');
    if (!ip.includes('127.0.0.1') && !ip.includes('::1') && !ip.includes('localhost')) {
        return res.status(403).json({ ok: false });
    }
    const qtdAtivas = (typeof obterPartidasAtivas === 'function' ? obterPartidasAtivas() : []).length;
    res.json({ ok: true, avisou: qtdAtivas > 0, partidasAtivas: qtdAtivas });
    reiniciarComAvisoSeJogando('ssh').catch(() => {});
});

app.get('/perfil', (req, res) => { res.sendFile(process.cwd() + '/studio_perfil.html'); });

const expressServer = app.listen(3000, '0.0.0.0', () => {
    console.log('Painel seguro rodando na porta 3000');
});

expressServer.on('error', (err) => {
    console.error('[EXPRESS] Erro no servidor HTTP:', err.message);
    registrarLog('ERRO', `Express listen error: ${err.message}`);
});

async function safeAuthState(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(dir);
    let saveQueue = Promise.resolve();

    const safeSave = () => {
        saveQueue = saveQueue.then(async () => {
            try {
                await saveCreds();
            } catch (e) {
                if (e.code === 'ENOENT' && e.syscall === 'rename') {
                    console.log('[AUTH] Fallback: Usando copy+delete para salvar credenciais');
                    const tmpFile = path.join(dir, 'creds.json.tmp');
                    const finalFile = path.join(dir, 'creds.json');
                    if (fs.existsSync(tmpFile)) {
                        fs.copyFileSync(tmpFile, finalFile);
                        try { fs.unlinkSync(tmpFile); } catch (_) {}
                    }
                } else {
                    registrarLog('ERRO', `Erro ao salvar credenciais: ${e.message}`);
                }
            }
        });
        return saveQueue;
    };

    return { state, saveCreds: safeSave };
}

let isReconnecting = false;
let reconnectTimer = null;
let reconnectAttempts = 0;
let sockAtual = null;

function encerrarSocketAnterior(sock) {
    if (!sock) return;
    try { sock.ev.removeAllListeners(); } catch (_) {}
    try { sock.end(undefined); } catch (_) {}
    try { sock.ws?.close(); } catch (_) {}
}

function agendarReconexao(motivo) {
    if (isReconnecting) return;
    isReconnecting = true;
    reconnectAttempts += 1;

    const baseMs = 3000 * Math.pow(2, Math.min(reconnectAttempts - 1, 4));
    const delayMs = Math.min(60000, baseMs) + Math.floor(Math.random() * 1500);

    console.log(`[STATUS] ⏳ Reconectando em ${(delayMs / 1000).toFixed(1)}s (tentativa #${reconnectAttempts}, motivo: ${motivo})...`);
    registrarLog('CONEXAO', `Agendando reconexao #${reconnectAttempts} em ${delayMs}ms | Motivo: ${motivo}`);

    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        isReconnecting = false;
        iniciarBot().catch(err => {
            console.error('[INIT] Erro ao reiniciar bot:', err.message);
            registrarLog('ERRO', `Falha em iniciarBot: ${err.message}`);
            agendarReconexao('erro_init');
        });
    }, delayMs);
}

async function iniciarBot() {
    if (sockAtual) {
        encerrarSocketAnterior(sockAtual);
        sockAtual = null;
    }

    console.log('[INIT] Carregando credenciais...');
    const { state, saveCreds } = await safeAuthState(SESSAO_DIR);

    let version = VERSAO_WA_FALLBACK;
    try {
        const latest = await fetchLatestBaileysVersion();
        if (latest?.version) version = latest.version;
    } catch (e) {
        console.log('[INIT] Falha ao buscar versão online, usando fallback:', version, '|', e.message);
    }

    const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        auth: state,
 keepAliveIntervalMs: 15000,
 defaultQueryTimeoutMs: 15000,
 connectTimeoutMs: 30000
    });

    sockAtual = sock;
    sockGlobal = sock;

    sock.ws.on('CB:call', () => {});

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        if (sock !== sockAtual) return;
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('\n========================================');
            console.log('[QR CODE] ESCANEIE COM SEU WHATSAPP:');
            try {
                qrcode.generate(qr, { small: true });
            } catch (e) {
                console.log('QR Code (texto):', qr);
            }
            console.log('========================================\n');
        }

        if (connection === 'connecting') {
            botConectado = false;
            console.log('[STATUS] 🔄 Conectando ao WhatsApp...');
        } else if (connection === 'open') {
            botConectado = true;
            reconnectAttempts = 0;
            isReconnecting = false;
            if (reconnectTimer) {
                clearTimeout(reconnectTimer);
                reconnectTimer = null;
            }
            console.log('[STATUS] ✅ Bot conectado com sucesso!');
            setTimeout(async () => {
                try {
                    const fAv = './aviso_pie_conq.json';
                    if (!fs.existsSync(fAv) || !sockGlobal) return;
                    const dadosAv = JSON.parse(fs.readFileSync(fAv, 'utf8'));
                    fs.unlinkSync(fAv);
                    const nomesListados = (dadosAv.ids || []).map(id => {
                        const obj = CONQUISTAS.find(c => c.id === id);
                        return `• ${obj ? obj.nome : id}`;
                    }).join('\n');
                    await enviarSeguro(dadosAv.grupo, {
                        text: [
                            '🏆✨ *CONQUISTAS DESBLOQUEADAS!* ✨🏆',
                            '━━━━━━━━━━━━━━━━━━━━━━',
                            `👤 *Jogador:* @${dadosAv.jid.split('@')[0]}`,
                            '',
                            nomesListados
                        ].join('\n'),
                        mentions: [dadosAv.jid]
                    });
                } catch (_) {}
            }, 4000);
            registrarLog('CONEXAO', 'Bot conectado aos servidores do WhatsApp');
        } else if (connection === 'close') {
            botConectado = false;
            const error = lastDisconnect?.error;
            const reason = error?.output?.statusCode;
            const message = error?.message || 'Sem mensagem';

            console.log(`[STATUS] ❌ Conexão fechada. Código: ${reason} | Erro: ${message}`);

            if (reason === DisconnectReason.loggedOut) {
                console.log('[ERRO] Sessão desconectada (loggedOut). Apague sessao_auth e escaneie o QR novamente.');
                registrarLog('CONEXAO', 'Sessao encerrada (loggedOut)');
                return;
            }

            encerrarSocketAnterior(sock);
            if (sockAtual === sock) sockAtual = null;
            if (sockGlobal === sock) sockGlobal = null;
            agendarReconexao(String(reason || message));
        }
    });

    let filaProcessamento = Promise.resolve();

    sock.ev.on('messages.upsert', ({ messages, type }) => {
        if (sock !== sockAtual) return;
        if (type && type !== 'notify') return;

        for (const msg of messages) {
            if (!msg?.message) continue;
            const ts = Number(msg.messageTimestamp || 0);
            if (ts && (Date.now() / 1000 - ts) > 120) continue;

            filaProcessamento = filaProcessamento
                .then(() => processarMensagem(msg))
                .catch(err => {
                    console.error('Erro ao processar mensagem:', err.stack || err.message);
                    registrarLog('ERRO', `processarMensagem: ${err.message}`);
                });
        }
    });

    async function processarMensagem(msg) {
        const chatId = msg?.key?.remoteJid;
        if (!chatId || chatId === 'status@broadcast') return;

        const texto = extrairTexto(msg);
        const cmd = texto.toLowerCase().trim();
        const ehGrupo = chatId.endsWith('@g.us');
        const destino = chatId;
        const autorizado = ehAdminAutorizado(msg);

        const participanteId = ehGrupo
            ? (msg.key.participantAlt || msg.key.participant)
            : (msg.key.remoteJidAlt || chatId);
        const nomeContato = msg.pushName || 'Participante';
        if (ehGrupo && participanteId) { sincronizarConquistasAutomaticasUsuario(chatId, participanteId, nomeContato).catch(() => {}); }
        if (ehGrupo && participanteId && texto) {
            const _txtSecFn = texto.trim().toUpperCase().replace(/[’‘]/g, "'");
            if (_txtSecFn === "IT'S ME" || _txtSecFn === "ITS ME" || _txtSecFn === "1987") {
                try {
                    const _ativasFn = obterPartidasFnafAtivas();
                    if (_ativasFn.some(p => p.chatId === chatId)) {
                        const _idSecFn = _txtSecFn === "1987" ? 'secreta_1987' : 'secreta_its_me';
                        global.concederConquistaExterna(chatId, participanteId, _idSecFn).catch(() => {});
                    }
                } catch (_) {}
            }
        }
        /* BLOQUEIO_APOSTAS_REHAB */
        if (participanteId && texto.trim().startsWith('!')) {
            try {
                const _cmdAp = texto.trim().split(/\s+/)[0].toLowerCase();
                const _cmdsCassino = new Set([
                    '!bj', '!blackjack', '!21', '!entrar', '!iniciar', '!comecar',
                    '!hit', '!pedir', '!carta', '!stand', '!parar', '!ficar', '!double', '!dobrar',
                    '!apostar', '!bet', '!duelo', '!coinflip', '!cf',
                    '!ppt', '!aceitar', '!emprestimo', '!agiota'
                ]);
                if (_cmdsCassino.has(_cmdAp)) {
                    const _segAp = lerSeguranca();
                    const _numAp = String(participanteId).split('@')[0].split(':')[0].replace(/\D/g, '');
                    const _regBan = _segAp.proibidosApostar?.[participanteId] || (_numAp ? _segAp.proibidosApostar?.[_numAp] : null);
                    if (_regBan) {
                        const _ate = Number(_regBan.ate || 0);
                        if (_ate > 0 && Date.now() >= _ate) {
                            delete _segAp.proibidosApostar[participanteId];
                            if (_numAp) delete _segAp.proibidosApostar[_numAp];
                            salvarSeguranca(_segAp);
                        } else {
                            const _tempoTxt = _ate > 0 ? ` por mais *${Math.ceil((_ate - Date.now()) / 60000)} minuto(s)*` : ' por tempo indeterminado';
                            await enviarSeguro(chatId, {
                                text: `🎰🚫 *ACESSO AO CASSINO BLOQUEADO!*\n\n@${participanteId.split('@')[0]}, os ADMs te colocaram na *Clínica de Reabilitação de Apostadores*${_tempoTxt}!\nVai trabalhar no *!daily* ou pegar pato que dá mais futuro. 😂`,
                                mentions: [participanteId]
                            });
                            return;
                        }
                    }
                }
            } catch (_) {}
        }

        const _forcarTesteMute = texto.trim().toLowerCase().startsWith("!testarmute ");
        if (ehGrupo && (!autorizado || _forcarTesteMute)) {
            try {
                const _segMut = lerSeguranca();
                const _txtMut = (extrairTexto(msg) || '').trim().replace(/^!testarmute\s+/i, '');
                if (_txtMut.startsWith('!')) {
                    const _cmdMut = _txtMut.split(/\s+/)[0].toLowerCase();
                    const _gruposTotalBloq = Array.isArray(_segMut.gruposNaoSuportados) ? _segMut.gruposNaoSuportados : [];
                    if (_gruposTotalBloq.includes(chatId)) {
                        await enviarSeguro(chatId, {
                                text: '⚠️ Grupo/Canal não suportado para este comando! Entre em https://chat.whatsapp.com/HHJKCQBQoAWFQ3msX50esO?s=cl&p=a&iam=2'
                        });
                        return;
                    }
                    if (Array.isArray(_segMut.gruposMutados) && _segMut.gruposMutados.includes(chatId)) {
                        const _mutados = Array.isArray(_segMut.comandosMutados) ? _segMut.comandosMutados : [];
                        if (_mutados.includes(_cmdMut)) {
                            await enviarSeguro(chatId, {
                                text: '⚠️ Grupo/Canal não suportado para este comando! Entre em https://chat.whatsapp.com/HHJKCQBQoAWFQ3msX50esO?s=cl&p=a&iam=2'
                            });
                            return;
                        }
                    }
                }
            } catch (_) {}
        }

        const dadosUA = lerDados();
        const noUltimoAtoPre = Boolean(dadosUA.ultimoAtoAte && Date.now() < dadosUA.ultimoAtoAte && (!dadosUA.ultimoAtoGrupoId || dadosUA.ultimoAtoGrupoId === chatId));
        if (ehGrupo && !msg.key.fromMe && participanteId && ehMensagemReal(msg) && !noUltimoAtoPre) {
            registrarMensagem(chatId, participanteId, Number(msg.messageTimestamp || 0) * 1000);
            try {
                const _marcos10k = verificarMarcoInsights10k(chatId);
                if (Array.isArray(_marcos10k) && _marcos10k.length > 0) {
                    const _rk10 = lerRanking();
                    const _med = ['🥇', '🥈', '🥉'];
                    for (const _mItem of _marcos10k) {
                        const _linhasTop = _mItem.top3.map((item, i) => {
                            const _nomeU = _rk10.usuarios?.[item.id]?.nome || `@${item.id.split('@')[0]}`;
                            return `${_med[i]} *${_nomeU}* — *${item.qtd.toLocaleString('pt-BR')} msgs*`;
                        });
                        await enviarSeguro(chatId, {
                            text: `📊🔥 *INSIGHTS ${_mItem.periodo} BATEU ${_mItem.marco.toLocaleString('pt-BR')} MENSAGENS!* 🔥📊\n\nO grupo atingiu *${_mItem.total.toLocaleString('pt-BR')} msgs* no período *${_mItem.periodo}*!\n\n🏆 *Top 3 que mais puxaram o chat:*\n${_linhasTop.join('\n')}\n\n_Use !insights ${_mItem.periodo === 'HOJE' ? 'hoje' : 'semana'} para ver o relatório completo!_`,
                            mentions: _mItem.top3.map(x => x.id)
                        }).catch(() => {});
                    }
                }
            } catch (_) {}
        }

        if (ehGrupo && !autorizado && !msg.key.fromMe && participanteId) {
            const seg = lerSeguranca();

            if (seg.antinsfw && texto) {
                const achouProibido = TERMOS_BLOQUEADOS.some(termo => cmd.includes(termo));
                if (achouProibido) {
                    try { await sock.sendMessage(chatId, { delete: msg.key }); } catch (e) {}
                    await aplicarAdvertencia(chatId, participanteId, 'Conteúdo impróprio (Gore / +18) bloqueado pelo filtro.', null, 1, nomeContato);
                    return;
                }
            }

            if (seg.antilink && texto && temLinkProibido(texto)) {
                try { await sock.sendMessage(chatId, { delete: msg.key }); } catch (e) {}
                await aplicarAdvertencia(chatId, participanteId, 'Link externo não permitido (apenas links de redes sociais são liberados).', null, 1, nomeContato);
                return;
            }
        }

        
        if (ehGrupo && await processarComandoCustom(msg, chatId, participanteId, cmd, autorizado, { enviarSeguro, registrarLog })) {
            return;
        }
        // Contabiliza missão diária 'Modo Os Guri' (!qc, !tribunal, !qi, !desaparecido)
        if (ehGrupo && participanteId && (
            cmd === '!qc' || cmd.startsWith('!qc ') ||
            cmd === '!tribunal' || cmd.startsWith('!tribunal ') ||
            cmd === '!qi' || cmd.startsWith('!qi ') ||
            cmd === '!cerebrolisinho' || cmd.startsWith('!cerebrolisinho ') ||
            cmd === '!desaparecido' || cmd.startsWith('!desaparecido ')
        )) {
            try {
                const _resZ = registrarProgressoMissao(participanteId, nomeContato, { zoeira: 1 });
                if (_resZ && _resZ.coinsGanhos > 0) {
                    const _ecoZ = lerEconomia();
                    const _uZ = garantirUsuarioEco(_ecoZ, participanteId, nomeContato);
                    _uZ.coins += _resZ.coinsGanhos;
                    _uZ.totalGanho = (_uZ.totalGanho || 0) + _resZ.coinsGanhos;
                    salvarEconomia(_ecoZ);
                    const _nomesZ = (_resZ.concluidasAgora || []).map(m => `${m.emoji} *${m.nome}* (+${m.premio} GC)`).join(', ');
                    await enviarSeguro(chatId, {
                        text: `📋✅ *@${participanteId.split('@')[0]}* concluiu missão: ${_nomesZ}!`,
                        mentions: [participanteId]
                    });
                }
            } catch (_) {}
        }

        if (ehGrupo && (cmd === '!qc' || cmd.startsWith('!qc '))) {
 const aQ = Date.now();
 const kQ = chatId + '_' + participanteId + '_qc';
 const uQ = cooldownPublico.get(kQ) || 0;
 if (!autorizado && aQ - uQ < 10000) return;
 cooldownPublico.set(kQ, aQ);
 const dQ = {
 sock, enviarSeguro, extrairContextInfo,
 unwrapObjetoMensagem, lerRanking, lerConquistas,
 registrarLog
 };
 filaConversaoFig = filaConversaoFig
 .then(() => executarQc(msg, chatId, participanteId, dQ))
 .catch(e => registrarLog('ERRO', 'Fila qc: ' + e.message));
 return;
 }
 if (ehGrupo && (cmd === '!tribunal' || cmd.startsWith('!tribunal '))) {
            const aT = Date.now();
            const kT = chatId + '_tribunal';
            const uT = cooldownPublico.get(kT) || 0;
            if (!autorizado && aT - uT < 15000) return;
            cooldownPublico.set(kT, aT);
            const dT = {
                sock, enviarSeguro, extrairContextInfo, extrairTexto,
                lerRanking, lerConquistas, alterarXpUsuario,
                resolverJidReal, resolverUsuarioCompleto, obterNomeUsuario, normalizarJid, registrarLog
            };
            await executarTribunal(msg, chatId, participanteId, texto, dT);
            return;
        }
        if (ehGrupo) {
            const dTAtivo = {
                sock, enviarSeguro, extrairContextInfo, extrairTexto,
                lerRanking, lerConquistas, alterarXpUsuario,
                resolverJidReal, resolverUsuarioCompleto, obterNomeUsuario, normalizarJid, registrarLog
            };
            if (await processarComandoTribunal(msg, chatId, participanteId, cmd, texto, autorizado, dTAtivo)) {
                return;
            }
        }
        if ((cmd === '!pararanonovo' || cmd === '!encerraranonovo') && autorizado) {
            const dP27 = lerDados();
            dP27.anoNovo2027Ate = 0;
            dP27.bau2027Ate = 0;
            salvarDados(dP27);
            await enviarSeguro(chatId, { text: '🛑🎆 *DROP DE ANO NOVO 2027 ENCERRADO PELO ADMIN!* Contagem voltou ao normal (1x).' });
            return;
        }

        if (cmd === '!brinde2027' || cmd === '!feliz2027') {
            const dBr = lerDados();
            if (!dBr.anoNovo2027Ate || Date.now() > dBr.anoNovo2027Ate) {
                await enviarSeguro(chatId, { text: '🥂 O evento de Ano Novo 2027 não está ativo agora! Peça pro ADM mandar *!dropanonovo*.' });
                return;
            }
            if (!Array.isArray(dBr.brinde2027Ids)) dBr.brinde2027Ids = [];
            if (dBr.brinde2027Ids.includes(participanteId)) {
                await enviarSeguro(chatId, { text: '🥂 Você já fez seu brinde de 2027!' });
                return;
            }
            dBr.brinde2027Ids.push(participanteId);
            const foiPrimeiro = !dBr.primeiro2027Pegou;
            if (foiPrimeiro) dBr.primeiro2027Pegou = true;
            salvarDados(dBr);

            const dbEcoBr = lerEconomia();
            const uBr = garantirUsuarioEco(dbEcoBr, participanteId, nomeContato);
            uBr.coins += 200;
            uBr.totalGanho = (uBr.totalGanho || 0) + 200;
            salvarEconomia(dbEcoBr);

            const rkBr = lerRanking();
            if (!rkBr.rankingsFechados) {
                if (!rkBr.usuarios[participanteId]) rkBr.usuarios[participanteId] = { id: participanteId, nome: nomeContato, mensagens: 0 };
                rkBr.usuarios[participanteId].mensagens += 45;
                salvarRanking(rkBr, true);
            }

            const cBr = lerConquistas();
            const jaTinhaAntes = (cBr.usuarios?.[participanteId]?.conquistas || []).length > 0;
            const novasBr = [];
            if (darConquista(cBr, participanteId, 'virada_2027')) novasBr.push('virada_2027');
            if (foiPrimeiro && darConquista(cBr, participanteId, 'primeiro_2027')) novasBr.push('primeiro_2027');
            if (jaTinhaAntes && darConquista(cBr, participanteId, 'veterano_2026_2027')) novasBr.push('veterano_2026_2027');
            if (novasBr.length > 0) {
                salvarConquistas(cBr, true);
                await notificarNovasConquistas(chatId, participanteId, novasBr);
            }

            await enviarSeguro(chatId, {
                text: `🥂🎆 *FELIZ 2027, @${participanteId.split('@')[0]}!* ${foiPrimeiro ? '*(PRIMEIRO DO GRUPO A BRINDAR! ⏰)*' : ''}\n💰 *+200 GuriCoins* • 📊 *+45 msgs no ranking*!`,
                mentions: [participanteId]
            });
            return;
        }

        if (cmd === '!bau2027' || cmd === '!baú2027') {
            const dB27 = lerDados();
            if (!dB27.bau2027Ate || Date.now() > dB27.bau2027Ate) {
                await enviarSeguro(chatId, { text: '🎁 Nenhum Baú da Virada 2027 aberto agora! Peça pro ADM mandar *!dropanonovo*.' });
                return;
            }
            if (!dB27.bau2027Contagem) dB27.bau2027Contagem = {};
            const qtdB = Number(dB27.bau2027Contagem[participanteId] || 0);
            if (qtdB >= 3) {
                await enviarSeguro(chatId, { text: '✅ Você já abriu todos os *3 Baús da Virada 2027*!' });
                return;
            }
            dB27.bau2027Contagem[participanteId] = qtdB + 1;
            salvarDados(dB27);

            const rngB = crypto.randomInt(1, 101);
            let tierTxt = '🎁 *BAÚ DA VIRADA*';
            let premioGcB = crypto.randomInt(120, 321);
            let premioMsgsB = 20;
            let tirouDourado = false;

            if (rngB <= 12) {
                tierTxt = '👑✨ *BAÚ DOURADO IMPERIAL 2027!*';
                premioGcB = crypto.randomInt(750, 1101);
                premioMsgsB = 60;
                tirouDourado = true;
            } else if (rngB <= 40) {
                tierTxt = '🎆🥈 *BAÚ PRATEADO DE FOGOS!*';
                premioGcB = crypto.randomInt(321, 601);
                premioMsgsB = 35;
            }

            const dbEcoB = lerEconomia();
            const uEcoB = garantirUsuarioEco(dbEcoB, participanteId, nomeContato);
            uEcoB.coins += premioGcB;
            uEcoB.totalGanho = (uEcoB.totalGanho || 0) + premioGcB;
            salvarEconomia(dbEcoB);

            const rkB = lerRanking();
            if (!rkB.rankingsFechados) {
                if (!rkB.usuarios[participanteId]) rkB.usuarios[participanteId] = { id: participanteId, nome: nomeContato, mensagens: 0 };
                rkB.usuarios[participanteId].mensagens += premioMsgsB;
                salvarRanking(rkB, true);
            }

            const cB27 = lerConquistas();
            const novasB27 = [];
            if (darConquista(cB27, participanteId, 'virada_2027')) novasB27.push('virada_2027');
            if (darConquista(cB27, participanteId, 'drop_anonovo_2027')) novasB27.push('drop_anonovo_2027');
            if (tirouDourado && darConquista(cB27, participanteId, 'champanhe_2027')) novasB27.push('champanhe_2027');
            if (novasB27.length > 0) {
                salvarConquistas(cB27, true);
                await notificarNovasConquistas(chatId, participanteId, novasB27);
            }

            await enviarSeguro(chatId, {
                text: `${tierTxt} *(#${qtdB + 1}/3)*\n👤 *@${participanteId.split('@')[0]}* ganhou *+${premioGcB} GuriCoins* + *+${premioMsgsB} msgs*!\n💰 *Novo saldo:* *${uEcoB.coins} GC*`,
                mentions: [participanteId]
            });
            return;
        }

        if (!ehGrupo) {
            if (await processarModosV2Fnaf({ textoOriginal: texto, chatId, participanteId, nomeContato, ehGrupo: false, autorizado, msg, sock, extrairContextInfo, resolverJidReal, deps: { enviarSeguro, lerRanking, salvarRanking, lerConquistas, salvarConquistas, darConquista, notificarNovasConquistas } })) return;
            const dTPv = { sock, resolverUsuarioCompleto, lerRanking, lerConquistas, obterNomeUsuario };
            if (await processarPvTribunal(chatId, participanteId, cmd, dTPv)) {
                return;
            }
        }
 if (ehGrupo && (cmd === '!qi' || cmd.startsWith('!qi ') || cmd === '!cerebrolisinho' || cmd.startsWith('!cerebrolisinho '))) {
 const aQi = Date.now();
 const kQi = chatId + '_' + participanteId + '_qi';
 const uQi = cooldownPublico.get(kQi) || 0;
 if (!autorizado && aQi - uQi < 8000) return;
 cooldownPublico.set(kQi, aQi);
 const dQi = {
 sock, extrairContextInfo, unwrapObjetoMensagem,
 lerRanking, lerConquistas
 };
 await executarQi(msg, chatId, participanteId, dQi);
 return;
 }
 if (ehGrupo && (cmd === '!desaparecido' || cmd.startsWith('!desaparecido '))) {
 const aDs = Date.now();
 const kDs = chatId + '_desaparecido';
 const uDs = cooldownPublico.get(kDs) || 0;
 if (!autorizado && aDs - uDs < 15000) return;
 cooldownPublico.set(kDs, aDs);
 const dDs = {
 sock, enviarSeguro, extrairContextInfo, lerRanking,
 lerConquistas, obterUltimaAtividadePorChat, registrarLog
 };
 await executarDesaparecido(msg, chatId, participanteId, dDs);
 return;
 }
 
        if (ehGrupo && (cmd === '!reset' || cmd === '!resetar' || cmd === '!reset cancelar')) {
            const agoraR = Date.now();
            const jidRealR = await resolverJidReal(sock, chatId, participanteId).catch(() => participanteId);
            const { ids: idsR } = await resolverUsuarioCompleto(jidRealR || participanteId, chatId);
            const todosIdsR = [...new Set([participanteId, jidRealR, ...idsR].map(normalizarJid).filter(Boolean))];
            const idsSetR = new Set(todosIdsR);
            const chaveConfirmR = `${chatId}_${normalizarJid(jidRealR || participanteId)}`;

            if (cmd === '!reset cancelar') {
                if (confirmacaoReset.delete(chaveConfirmR)) {
                    await enviarSeguro(chatId, { text: '✅ Reset cancelado. Seus pontos e conquistas continuam intactos.' });
                } else {
                    await enviarSeguro(chatId, { text: 'ℹ️ Você não tem nenhum pedido de reset pendente.' });
                }
                return;
            }

            const rkR = lerRanking();
            const cR = lerConquistas();
            const xpR = carregarXp(lerRanking);
            const dadosR = lerDados();

            const pendente = confirmacaoReset.get(chaveConfirmR);
            if (pendente && (agoraR - pendente.ts) <= 60000) {
                confirmacaoReset.delete(chaveConfirmR);

                let mudouRk = false;
                for (const k of Object.keys(rkR.usuarios || {})) {
                    const uId = normalizarJid(rkR.usuarios[k]?.id || k);
                    if (idsSetR.has(normalizarJid(k)) || idsSetR.has(uId)) { delete rkR.usuarios[k]; mudouRk = true; }
                }
                for (const sub of ['historico', 'ofensivas', 'madrugada', 'repliesRecebidos']) {
                    for (const k of Object.keys(rkR[sub] || {})) {
                        if (idsSetR.has(normalizarJid(k))) { delete rkR[sub][k]; mudouRk = true; }
                    }
                }
                if (mudouRk) salvarRanking(rkR, true);

                resetarXpUsuario(todosIdsR, lerRanking);

                let mudouC = false;
                for (const k of Object.keys(cR.usuarios || {})) {
                    if (idsSetR.has(normalizarJid(k))) { delete cR.usuarios[k]; mudouC = true; }
                }
                for (const k of Object.keys(cR.dias || {})) {
                    if (idsSetR.has(normalizarJid(k))) { delete cR.dias[k]; mudouC = true; }
                }
                if (mudouC) salvarConquistas(cR, true);

                const antesSort = (dadosR.participantes || []).length;
                dadosR.participantes = (dadosR.participantes || []).filter(p => p.forcado || !idsSetR.has(normalizarJid(p.id)));
                if (dadosR.participantes.length !== antesSort) salvarDados(dadosR, true);

                registrarLog('RESET', `${nomeContato} (${chaveConfirmR}) resetou os proprios dados`);
                await enviarSeguro(chatId, {
                    text: `🧹 *TUDO RESETADO COM SUCESSO!*\n\n*${nomeContato}*, seu ranking, mensagens, level/patente, ofensiva, conquistas, dias ativos e sorteio foram zerados.\n_Para recomeçar do zero, é só voltar a conversar no grupo!_`
                });
                return;
            }

            // Primeira etapa: calcula resumo do que a pessoa vai perder
            let msgsRk = 0;
            for (const [k, u] of Object.entries(rkR.usuarios || {})) {
                if (idsSetR.has(normalizarJid(k)) || idsSetR.has(normalizarJid(u?.id))) msgsRk += Number(u?.mensagens || 0);
            }
            let msgsHist = 0, ofensivaMax = 0;
            for (const k of Object.keys(rkR.historico || {})) {
                if (idsSetR.has(normalizarJid(k))) msgsHist = Math.max(msgsHist, Number(rkR.historico[k] || 0));
            }
            for (const k of Object.keys(rkR.ofensivas || {})) {
                if (idsSetR.has(normalizarJid(k))) ofensivaMax = Math.max(ofensivaMax, Number(rkR.ofensivas[k]?.dias || 0));
            }
            const msgsTotNivel = Math.max(msgsRk, msgsHist);
            let conqQtd = 0, diasQtd = 0;
            for (const [k, u] of Object.entries(cR.usuarios || {})) {
                if (idsSetR.has(normalizarJid(k))) conqQtd = Math.max(conqQtd, (u?.conquistas || []).length);
            }
            for (const [k, arr] of Object.entries(cR.dias || {})) {
                if (idsSetR.has(normalizarJid(k)) && Array.isArray(arr)) diasQtd = Math.max(diasQtd, arr.length);
            }
            const sortEntry = (dadosR.participantes || []).find(p => idsSetR.has(normalizarJid(p.id)));
            const msgsSort = Number(sortEntry?.mensagens || 0);

            if (msgsTotNivel === 0 && conqQtd === 0 && diasQtd === 0 && msgsSort === 0) {
                await enviarSeguro(chatId, { text: `ℹ️ *${nomeContato}*, você já está zerado — não há nada para resetar.` });
                return;
            }

            const pat = obterPatente(msgsTotNivel);
            const lvlReset = Math.max(1, PATENTES.findIndex(p => p.nome === pat?.atual?.nome) + 1);
            confirmacaoReset.set(chaveConfirmR, { ts: agoraR });
            await enviarSeguro(chatId, {
                text: `⚠️ *TEM CERTEZA QUE DESEJA RESETAR TUDO?* ⚠️\n\n*${nomeContato}*, você vai perder permanentemente:\n📊 *Ranking:* ${msgsRk} msg(s)\n🏅 *Level / Patente:* LVL ${lvlReset} (${pat?.atual?.nome || 'Ovo Fragil'}) • ${msgsTotNivel} msgs totais • Ofensiva: ${ofensivaMax} dia(s)\n🏆 *Conquistas:* ${conqQtd} conquista(s) • ${diasQtd} dia(s) ativo(s)${msgsSort > 0 ? `\n🎟️ *Sorteio atual:* ${msgsSort} msg(s)` : ''}\n\n🚨 *Isso NÃO tem volta!* _(Advertências não são apagadas.)_\n👉 Mande *!reset* novamente em até *60 segundos* para confirmar, ou *!reset cancelar*.`
            });
            return;
        }
        if (ehGrupo && (cmd === '!pos' || cmd === '!meurank' || cmd === '!minhaposicao')) {
            const aP = Date.now(), kP = `${chatId}_${participanteId}_pos`;
            if (!autorizado && aP - (cooldownPublico.get(kP) || 0) < 10000) return;
            cooldownPublico.set(kP, aP);
            const rkP = lerRanking();
            const listaP = Object.values(rkP.usuarios || {}).filter(u => (u.mensagens || 0) > 0).sort((a, b) => b.mensagens - a.mensagens);
            const idxP = listaP.findIndex(u => normalizarJid(u.id) === normalizarJid(participanteId));
            if (idxP === -1) {
                await enviarSeguro(chatId, { text: `📊 *${nomeContato}*, você ainda não pontuou no ranking desta semana.` });
                return;
            }
            const euP = listaP[idxP];
            const faltamAcima = idxP > 0 ? Math.max(1, listaP[idxP - 1].mensagens - euP.mensagens + 1) : 0;
            const faltamTop10 = idxP >= 10 && listaP[9] ? Math.max(1, listaP[9].mensagens - euP.mensagens + 1) : 0;
            const faltamTop3 = idxP >= 3 && listaP[2] ? Math.max(1, listaP[2].mensagens - euP.mensagens + 1) : 0;
            const ofP = rkP.ofensivas?.[normalizarJid(participanteId)]?.dias || 0;
            let msgPos = `📊 *${euP.nome}* está em *${idxP + 1}º lugar* de ${listaP.length} (*${euP.mensagens} msgs*${ofP ? ` • 🔥 ${ofP}d seguidos` : ''})`;
            if (idxP === 0) msgPos += `\n👑 Você é o *Líder atual*!${rkP.bountyLiderId === euP.id ? ' (Recompensa na cabeça: +25 msgs)' : ''}`;
            else {
                msgPos += `\n• Faltam *${faltamAcima} msgs* para passar o ${idxP}º (*${listaP[idxP - 1].nome}*)`;
                if (faltamTop10 > 0) msgPos += `\n• Faltam *${faltamTop10} msgs* pro Top 10`;
                if (faltamTop3 > 0) msgPos += `\n• Faltam *${faltamTop3} msgs* pro Top 3 (3x no sorteio)`;
            }
            await enviarSeguro(chatId, { text: msgPos });
            return;
        }

        if (ehGrupo && (cmd === '!placares' || cmd === '!subrankings')) {
            const aPl = Date.now(), kPl = `${chatId}_placares`;
            if (!autorizado && aPl - (cooldownPublico.get(kPl) || 0) < 15000) return;
            cooldownPublico.set(kPl, aPl);
            const rkPl = lerRanking();
            const nomeDe = (id) => rkPl.usuarios?.[id]?.nome || obterNomeUsuario(id) || mascararNumero(id);
            const topMad = Object.entries(rkPl.madrugada || {}).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
            const topRep = Object.entries(rkPl.repliesRecebidos || {}).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
            const topOf = Object.entries(rkPl.ofensivas || {}).filter(([, o]) => (o?.dias || 0) > 0).sort((a, b) => b[1].dias - a[1].dias).slice(0, 5);
            const fmt = (arr, suf) => arr.length ? arr.map(([id, v], i) => `${i + 1}. ${nomeDe(id)} — *${typeof v === 'object' ? v.dias : v}* ${suf}`).join('\n') : '_Ninguém ainda_';
            await enviarSeguro(chatId, {
                text: `🏆 *SUB-RANKINGS DOS GURI* 🏆\n\n🌙 *REI DA MADRUGADA (00h–05h)*\n${fmt(topMad, 'msgs')}\n\n💬 *MAIS RESPONDIDOS (Replies)*\n${fmt(topRep, 'respostas')}\n\n🔥 *MAIOR OFENSIVA (Dias Seguidos)*\n${fmt(topOf, 'dia(s)')}`
            });
            return;
        }

        if (ehGrupo && (cmd === '!sincronizar' || cmd === '!sincconquistas') && autorizado) {
            await enviarSeguro(chatId, { text: '🔄🔍 *Sincronizando todas as conquistas dos membros deste grupo...*' });
            await despacharAvisosConquistasPendentes(chatId);
            return;
        }

        if (ehGrupo && (cmd === '!pegarpix' || cmd === '!pegarconquista' || cmd === '!resgatarconquista')) {
            const ctxPg = extrairContextInfo(msg);
            const qMsg = ctxPg?.quotedMessage;
            const textoCitado = String(
                qMsg?.conversation ||
                qMsg?.extendedTextMessage?.text ||
                qMsg?.imageMessage?.caption ||
                ''
            );

            if (!textoCitado || !textoCitado.includes('PIX REALIZADO COM SUCESSO')) {
                await enviarSeguro(chatId, {
                    text: '🧾 Para provar o Pix antigo, *responda (dê reply)* na mensagem do bot que diz *"PIX REALIZADO COM SUCESSO"* usando *!pegarpix*!'
                });
                return;
            }

            const mVal = textoCitado.match(/Valor:\*?\s*\*?(\d+)\s*GuriCoins/i);
            const valCitado = mVal ? parseInt(mVal[1], 10) : 0;
            if (valCitado < 500) {
                await enviarSeguro(chatId, { text: `❌ Esse Pix foi de *${valCitado} GC* — precisa ser de pelo menos *500 GuriCoins*!` });
                return;
            }

            const numUsuario = String(participanteId).split('@')[0].replace(/\D/g, '');
            const mencoesCitadas = Array.isArray(ctxPg?.mentionedJid) ? ctxPg.mentionedJid : [];
            const ehRemetente = (numUsuario && textoCitado.includes(numUsuario)) || mencoesCitadas[0] === participanteId;
            if (!ehRemetente) {
                await enviarSeguro(chatId, { text: '❌ Esse comprovante de Pix não foi enviado por você!' });
                return;
            }

            const cPg = lerConquistas();
            if (darConquista(cPg, participanteId, 'pix_generoso')) {
                salvarConquistas(cPg, true);
                await notificarNovasConquistas(chatId, participanteId, ['pix_generoso']);
            } else {
                await enviarSeguro(chatId, { text: 'ℹ️ Você já possui a conquista *🎁🤝 Mão Aberta*!' });
            }
            return;
        }

        if (ehGrupo && (cmd === '!dropanonovo' || cmd === '!virada2027' || cmd === '!anonovo2027') && autorizado) {
            const agora27 = Date.now();
            const d27 = lerDados();
            d27.anoNovo2027Ate = agora27 + 15 * 60 * 1000;
            d27.anoNovo2027GrupoId = chatId;
            d27.anoNovo2027Ganhos = {};
            d27.bau2027Ate = agora27 + 15 * 60 * 1000;
            d27.bau2027Contagem = {};
            d27.brinde2027Ids = [];
            d27.primeiro2027Pegou = false;
            salvarDados(d27);

            const todos27 = (await sock.groupMetadata(chatId).catch(() => ({ participants: [] }))).participants.map(p => p.id);
            await enviarSeguro(chatId, {
                text: [
                    '🎆🥂✨ *HIPER DROP DE ANO NOVO 2027 ATIVADO!* ✨🥂🎆',
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    '🔥 *MULTIPLICADOR 5X DE MENSAGENS POR 15 MINUTOS!* _(com anti-flood equilibrado)_',
                    '🎁 *3 BAÚS DA VIRADA:* Digite *!bau2027* até *3 vezes* (prêmios de *120 a 1.100 GC* + msgs!)',
                    '🥂 *BRINDE DA MEIA-NOITE:* Digite *!brinde2027* para ganhar *+200 GC*, *+45 msgs* e conquistas exclusivas de 2027!',
                    '🦆 *CHUVA DE 7 PATOS DA VIRADA:* Fique atento para pegar com *!pato*!'
                ].join('\n'),
                mentions: todos27
            });

            setTimeout(() => {
                iniciarChuvaDePatos(chatId, 7, enviarSeguro).catch(() => {});
            }, 2500);
            return;
        }

        if (ehGrupo && (cmd === '!patos' || cmd === '!pato info' || cmd === '!pato chances' || cmd === '!pato tabela')) {
            const _dbPInfo = lerPatoMissoes();
            const _totalPegos = _dbPInfo.totalPatosPegos || 0;
            const _txtPatoInfo = [
                '🦆 *EVENTO PEGA O PATO — PROBABILIDADES & PRÊMIOS* 🦆',
                '',
                '📊 *Chances de Raridade:*',
                '• 🦆 *Pato Comum (65%)* → +15 a 50 msgs • +5 a 10 GC',
                '• 🦆✨ *Pato Dourado (25%)* → +51 a 120 msgs • +15 a 25 GC',
                '• 👑🦆 *Pato Lendário (10%)* → +121 a 250 msgs • +30 a 50 GC',
                '',
                '⚡ *Como funciona:*',
                '• Aparece de surpresa a qualquer hora (RNG puro 24h + atividade do grupo)',
                '• O primeiro a digitar *!pato* ou *!pegar* em até *4 min* leva tudo!',
                `🏆 *Total já capturados no grupo:* *${_totalPegos} pato(s)*`
            ].join('\n');
            await enviarSeguro(chatId, { text: _txtPatoInfo });
            return;
        }

        if (ehGrupo && (cmd === '!pato' || cmd === '!pegar' || cmd === '!pegarpato')) {
            const _gpPato = lerDados().grupoPatoId;
            if (_gpPato && _gpPato !== chatId) {
                await enviarSeguro(chatId, { text: '🦆 Os patos foram transferidos para o chat de eventos/resenha! Use *!pato* lá.' });
                return;
            }
            await tentarCapturarPato({
                chatId, participanteId, nomeContato,
                lerRanking, salvarRanking, lerConquistas, salvarConquistas,
                darConquista, notificarNovasConquistas, enviarSeguro
            });
            return;
        }

        if (ehGrupo && cmd === '!forcarpato' && autorizado) {
            await forcarSpawnPato(chatId, enviarSeguro);
            return;
        }

        if (ehGrupo && (cmd === '!forcarpatolendario' || cmd === '!patolendario') && autorizado) {
            await forcarSpawnPatoLendario(chatId, enviarSeguro);
            return;
        }

        if (ehGrupo && (cmd === '!missoes' || cmd === '!missao' || cmd === '!missões' || cmd === '!missão')) {
            registrarProgressoMissao(participanteId, nomeContato, { consulta: 1 });
            const painelM = formatarPainelMissoes(participanteId, nomeContato);
            await enviarSeguro(chatId, { text: painelM });
            return;
        }


        if (ehGrupo) {
            const _textoEco = typeof texto !== 'undefined' ? texto : (typeof body !== 'undefined' ? body : cmd);
            const _baseEco = _textoEco.trim().split(/\s+/)[0].toLowerCase();
            const _apostaTratada = await processarComandosApostas({
                textoOriginal: _textoEco,
                chatId, participanteId, nomeContato, msg,
                sock, enviarSeguro, extrairContextInfo, resolverJidReal, autorizado
            });
            if (_apostaTratada) return;

            if (['!editarperfil', '!meuperfil', '!estudioperfil'].includes(cmd)) {
                const jidRealEd = await resolverJidReal(sock, chatId, participanteId);
                const tk = gerarTokenPerfilWeb(jidRealEd, nomeContato);
                let baseUrl = (typeof urlTunelAtual !== 'undefined' && urlTunelAtual) ? urlTunelAtual : '';
                if (!baseUrl) {
                    try {
                        for (const fLog of ['cloudflared.log', 'tunnel.log', '/data/data/com.termux/files/home/.pm2/logs/tunel-bot-error.log', '/data/data/com.termux/files/home/.pm2/logs/cloudflared-error.log', '/data/data/com.termux/files/home/.pm2/logs/cloudflared-out.log']) {
                            if (fs.existsSync(fLog)) {
                                const m = fs.readFileSync(fLog, 'utf8').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/gi);
                                if (m && m.length) { baseUrl = m[m.length - 1]; break; }
                            }
                        }
                    } catch (_) {}
                }
                if (!baseUrl) baseUrl = 'http://localhost:3000';
                const destinoDm = (jidRealEd && jidRealEd.endsWith('@s.whatsapp.net')) ? jidRealEd : participanteId;
                await enviarSeguro(destinoDm, {
                    text: [
                        `🎨 *ESTÚDIO PRIVADO DO SEU !PERFIL*`,
                        '',
                        `🔗 *Abra seu link já conectado na sua conta:*`,
                        `${baseUrl}/perfil?token=${tk}`,
                        '',
                        `🔑 *Código de acesso:* *${tk}*`,
                        '_(Pessoal e intransferível • Válido por 30 minutos)_'
                    ].join('\n')
                });
                await enviarSeguro(chatId, {
                    text: `📩 @${String(participanteId).split('@')[0]}, enviei o link privado do Estúdio de Perfil no seu PV!`,
                    mentions: [participanteId]
                });
                return;
            }
            // Roteador contextual blindado: evita qualquer colisão de !parar, !sacar, !abrir, etc.
            const _baseAcaoCtx = texto.trim().split(/\s+/)[0].toLowerCase();
            if (['_parar_dummy', '!parar', '!cashout'].includes(_baseAcaoCtx)) {
                if (jogadorEstaNoGwyf(chatId, participanteId)) {
                    if (await processarComandosGwyf({ textoOriginal: texto, chatId, participanteId, nomeContato, enviarSeguro })) return;
                }
                if (jogadorEstaNoBlackjack(chatId, participanteId)) {
                    if (await processarComandosApostas({ textoOriginal: texto, chatId, participanteId, nomeContato, msg, sock, enviarSeguro, extrairContextInfo, resolverJidReal, autorizado })) return;
                }
            }
            const _gwyfTratado = await processarComandosGwyf({
                textoOriginal: texto, chatId, participanteId, nomeContato, enviarSeguro
            });
            if (_gwyfTratado) return;

            const _fnafTratado = await processarComandosFnaf({
                cmd, textoOriginal: texto, chatId, participanteId, nomeContato, ehGrupo, autorizado, msg, sock, extrairContextInfo, resolverJidReal,
                deps: { enviarSeguro, lerRanking, salvarRanking, lerConquistas, salvarConquistas, darConquista, notificarNovasConquistas }
            });
            if (_fnafTratado) return;

            const _ecoTratado = await processarComandosEconomia({
                cmd, textoOriginal: _textoEco,
                chatId, participanteId, nomeContato, msg,
                sock, enviarSeguro, extrairContextInfo, resolverJidReal, cooldownPublico, autorizado
            });
            if (_ecoTratado) {
                try {
                    const _evMissao = {};
                    if (['!daily', '!diario'].includes(_baseEco)) _evMissao.daily = 1;
                    else if (['!pix', '!transferir', '!pagar'].includes(_baseEco)) _evMissao.pix = 1;
                    else if (['!comprar', '!buy'].includes(_baseEco)) _evMissao.compra = 1;
                    else if (['!saldo', '!carteira', '!gc', '!coins', '!guricoins'].includes(_baseEco)) _evMissao.consulta = 1;
                    if (Object.keys(_evMissao).length > 0) {
                        const _rEcoM = registrarProgressoMissao(participanteId, nomeContato, _evMissao);
                        if (_rEcoM.fechouTodas4Agora) {
                            const _cEm = lerConquistas();
                            if (darConquista(_cEm, participanteId, 'mestre_missoes')) {
                                salvarConquistas(_cEm, false);
                                await notificarNovasConquistas(chatId, participanteId, ['mestre_missoes']).catch(() => {});
                            }
                        }
                    }
                } catch (_) {}
                return;
            }
        }

        if (ehGrupo && (cmd === '!patente' || cmd.startsWith('!patente ') || cmd === '!level' || cmd === '!nivel' || cmd === '!lvl')) {
            const aLv = Date.now(), kLv = `${chatId}_${participanteId}_lvl`;
            if (!autorizado && aLv - (cooldownPublico.get(kLv) || 0) < 8000) return;
            cooldownPublico.set(kLv, aLv);
            const ctxLv = extrairContextInfo(msg);
            const rawAlvoLv = ctxLv?.mentionedJid?.[0] || ctxLv?.participant || participanteId;
            const alvoLv = await resolverJidReal(sock, chatId, rawAlvoLv).catch(() => rawAlvoLv);
            const rkLv = lerRanking();
            const xpLeg = carregarXp(lerRanking);
            const semLv = rkLv.usuarios?.[alvoLv]?.mensagens || 0;
            const histLv = rkLv.historico?.[alvoLv] || 0;
            const legLv = xpLeg.usuarios?.[alvoLv]?.msgsTotal || 0;
            const totLv = Math.max(semLv, histLv, legLv);
            const ofLv = rkLv.ofensivas?.[alvoLv]?.dias || 0;
            const patLv = obterPatente(totLv);
            const lvlNum = Math.max(1, PATENTES.findIndex(p => p.nome === patLv.atual.nome) + 1);
            const nomeLv = rkLv.usuarios?.[alvoLv]?.nome || obterNomeUsuario(alvoLv) || (alvoLv === participanteId ? nomeContato : 'Membro');
            const proxTxt = patLv.proxima ? `Faltam *${Math.max(1, patLv.proxima.min - totLv)} msgs* para *LVL ${lvlNum + 1} (${patLv.proxima.nome})*` : '*Level máximo alcançado!* 👑';
            await enviarSeguro(chatId, {
                text: `🏅 *LEVEL DE ${nomeLv}*\n\n• *Level:* LVL ${lvlNum} — *${patLv.atual.nome}*\n• *Msgs na semana:* ${semLv}\n• *Total acumulado:* ${totLv} msgs\n• *Ofensiva:* 🔥 ${ofLv} dia(s)\n• ${proxTxt}`
            });
            return;
        }

        if (ehGrupo && (cmd === '!xp' || cmd.startsWith('!xp '))) {
            await enviarSeguro(chatId, { text: 'ℹ️ O XP foi substituído por *Mensagens e Levels*! Use *!level* (ou *!patente*), *!perfil*, *!pos*, *!placares* e *!ranking*.' });
            return;
        }
        if (ehGrupo && (cmd === '!campeoes' || cmd === '!hall' || cmd === '!halldafama')) {
            const aH = Date.now(), kH = chatId + '_hall';
            if (!autorizado && aH - (cooldownPublico.get(kH) || 0) < 12000) return;
            cooldownPublico.set(kH, aH);
            await enviarSeguro(chatId, { text: 'ℹ️ O sistema de XP/Hall foi desativado — acompanhe o *Ranking de Mensagens* com *!ranking*, *!pos* e *!placares*!' });
            return;
        }
        if (ehGrupo && autorizado && (cmd === '!iniciarsemana' || cmd === '!novasemana')) {
 await enviarSeguro(chatId, iniciarSemana(lerRanking));
 return;
 }
 if (ehGrupo && autorizado && cmd === '!fecharsemana') {
            const avM = /* fechamento semanal automatico desativado */ (() => {})(lerRanking, true);
            await enviarSeguro(chatId, avM || { text: 'Ninguem pontuou ainda nesta semana.' });
            return;
        }
        const _cmdFigBase = cmd.split(/\s+/)[0];
        if (ehGrupo && (_cmdFigBase === '!fig' || _cmdFigBase === '!sticker' || _cmdFigBase === '!f' || _cmdFigBase === '!s' || _cmdFigBase === '!figsom' || _cmdFigBase === '!som' || _cmdFigBase === '!fs')) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(`${chatId}_${participanteId}_fig`) || 0;
            if (!autorizado && agora - ultimoUso < 10000) {
                await enviarSeguro(chatId, { text: '⏳ Aguarde 10 segundos antes de pedir outra figurinha.' });
                return;
            }
            cooldownPublico.set(`${chatId}_${participanteId}_fig`, agora);

            const comSom = (_cmdFigBase === '!figsom' || _cmdFigBase === '!som' || _cmdFigBase === '!fs');
            filaConversaoFig = filaConversaoFig
                .then(() => processarPedidoFigurinha(msg, chatId, participanteId, comSom))
                .catch(err => registrarLog('ERRO', `Fila figurinha: ${err.message}`));
            return;
        }

        if (ehGrupo && (cmd === '!perfil' || cmd === '!card' || cmd.startsWith('!perfil ') || cmd.startsWith('!card '))) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(chatId + '_perfil') || 0;
            if (!autorizado && agora - ultimoUso < 8000) return;
            cooldownPublico.set(chatId + '_perfil', agora);
            const dPf = {
                sock, enviarSeguro, extrairContextInfo, lerRanking,
                lerConquistas, lerSeguranca, lerDados,
                calcularParticipantesComPeso, obterBufferRankingBg,
                carregarXp, obterPatente, PATENTES, CONQUISTAS, registrarLog, obterCustomizacaoPerfilEco, fsSync: fs
            };
            await executarPerfil(msg, chatId, participanteId, dPf);
            return;
        }

        if (ehGrupo && (cmd === '!conquistas' || cmd === '!conquista' || cmd.startsWith('!conquistas ') || cmd.startsWith('!conquista '))) {
            const partes = cmd.split(/\s+/);
            const sub = partes[1] || '';
            const contextInfo = extrairContextInfo(msg);
            const rawAlvoC = contextInfo?.mentionedJid?.[0] || contextInfo?.participant || participanteId;
 const alvoId = await resolverJidReal(sock, chatId, rawAlvoC);
            const c = lerConquistas();

            if (sub === 'todas' || sub === 'lista' || sub === 'all') {
                const jaDesbloqueadas = c.usuarios[participanteId]?.conquistas || [];
                const linhas = CONQUISTAS.filter(k => !k.desativada && !k.ocultaLista).map((k, i) => {
                    if (k.secreta && !jaDesbloqueadas.includes(k.id)) {
                        return `${i + 1}. 🔒 *???* — _Conquista secreta_`;
                    }
                    return `${i + 1}. ${k.nome} — ${k.ultraSecreta ? '🔒 _Segredo permanente (não revelado)_' : k.desc}${k.secreta ? ' _(secreta)_' : ''}`;
                }).join('\n');
                await enviarSeguro(chatId, { text: `🏆 *CONQUISTAS DISPONÍVEIS* (${CONQUISTAS.filter(k => !k.desativada && !k.ocultaLista).length})\n\n${linhas}\n\n_Use !conquistas para ver as suas._` });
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
                linhas.push(`💬 Mensagens: *${msgs}* (Gurizinho: 100, Guri: 500, Gurizão: 1000, Tagarela: 2000)`);
                linhas.push(`📅 Dias ativos: *${dias}* (Sequência: 3 dias seguidos, Fiel: 7 dias)`);
                linhas.push(`🏆 Conquistas: *${jaTem.length}/${CONQUISTAS.filter(k => !k.desativada).length}*`);
                await enviarSeguro(chatId, { text: `📈 *PROGRESSO DE ${nome}*\n\n${linhas.join('\n')}`, mentions: alvoId === participanteId ? [] : [alvoId] });
                return;
            }

            if (sub === 'help' || sub === 'ajuda' || sub === '?') {
                await enviarSeguro(chatId, {
                    text: `🏆 *COMANDOS DE CONQUISTAS*\n\n• *!conquistas* — suas conquistas\n• *!conquistas @pessoa* — conquistas da pessoa\n• *!conquistas todas* — lista todas (secretas ficam ocultas até desbloquear)\n• *!conquistas top* — top 10 com mais conquistas\n• *!conquistas dias* — progresso do "Fiel" (7 dias)\n• *!conquistas progresso* — seu progresso (msgs/dias/conquistas)\n• *!resetconquistas @pessoa* — (admin) zera as da pessoa\n• *!resetconquistas all* — (admin) zera todas`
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
                return def ? `• ${def.nome}${def.secreta ? ' 🤫' : ''}` : `• ${id}`;
            }).join('\n');
            await enviarSeguro(chatId, {
                text: `🏆 *CONQUISTAS DE ${nomeAlvo}* (${reg.conquistas.length}/${CONQUISTAS.filter(k => !k.desativada).length})\n\n${linhas}`,
                mentions: alvoId === participanteId ? [] : [alvoId]
            });
            return;
        }

        // Comando público: !sugerir <texto> / !sugestao <texto>
        // Comandos públicos de Sugestões: !sugerir (Bot), !sugestaocentral (Central/Insta/Grupo) e !sugestaoawards (Categorias Awards)
        if (ehGrupo && (
            cmd === '!sugerir' || cmd.startsWith('!sugerir ') || cmd === '!sugestao' || cmd.startsWith('!sugestao ') || cmd === '!sugestão' || cmd.startsWith('!sugestão ') ||
            cmd === '!sugestaocentral' || cmd.startsWith('!sugestaocentral ') || cmd === '!sugestãocentral' || cmd.startsWith('!sugestãocentral ') || cmd === '!sugerircentral' || cmd.startsWith('!sugerircentral ') ||
            cmd === '!sugestaoawards' || cmd.startsWith('!sugestaoawards ') || cmd === '!sugestãoawards' || cmd.startsWith('!sugestãoawards ') || cmd === '!sugerirawards' || cmd.startsWith('!sugerirawards ') || cmd === '!awards' || cmd.startsWith('!awards ')
        )) {
            let tipoSug = 'bot';
            let tituloTipo = '🤖 BOT DOS GURI';
            let exemploUso = '!sugerir adicionar duelo de dado no !eco';

            if (/^!(sugestaocentral|sugestãocentral|sugerircentral)(\s|$)/i.test(cmd)) {
                tipoSug = 'central';
                tituloTipo = '🏛️ CENTRAL DOS GURI (Grupo / Insta / Perfil)';
                exemploUso = '!sugestaocentral fazer um quadro semanal no Instagram da Central';
            } else if (/^!(sugestaoawards|sugestãoawards|sugerirawards|awards)(\s|$)/i.test(cmd)) {
                tipoSug = 'awards';
                tituloTipo = '🏆 OS GURI AWARDS (Categoria)';
                exemploUso = '!sugestaoawards Categoria: Maior Sumido do Ano';
            }

            const ideia = texto.replace(/^!(sugerir|sugestao|sugestão|sugestaocentral|sugestãocentral|sugerircentral|sugestaoawards|sugestãoawards|sugerirawards|awards)\s*/i, '').trim();
            if (ideia.length < 3) {
                await enviarSeguro(chatId, {
                    text: [
                        `💡 *COMO ENVIAR SUGESTÃO — ${tituloTipo}:*`,
                        `Ex: _${exemploUso}_`,
                        '',
                        '📌 *Canais disponíveis:*',
                        '• *!sugerir <ideia>* — Comandos e funções do Bot',
                        '• *!sugestaocentral <ideia>* — Grupo, Instagram e Perfil da Central',
                        '• *!sugestaoawards <categoria>* — Sugestões de categorias pro Os Guri Awards'
                    ].join('\n')
                });
                return;
            }

            const dbSug = lerSugestoes();
            const proxNum = dbSug.lista.length > 0 ? Math.max(...dbSug.lista.map(s => s.num || 0)) + 1 : 1;
            const dataHoraBR = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
            const novaSug = {
                num: proxNum,
                tipo: tipoSug,
                autorId: participanteId,
                autorNome: nomeContato,
                grupoOrigem: chatId,
                texto: ideia,
                data: dataHoraBR,
                status: 'pendente'
            };
            dbSug.lista.push(novaSug);
            salvarSugestoes(dbSug);

            await enviarSeguro(chatId, {
                text: `💡✅ *SUGESTÃO #${proxNum} REGISTRADA! (${tituloTipo})*\n\n👤 *Autor:* ${nomeContato}\n📝 *Ideia:* _"${ideia}"\n\nValeu pela moral! Já foi enviada para a central de testes dos ADMs.`
            });

            if (dbSug.grupoDestino && dbSug.grupoDestino !== chatId) {
                await enviarSeguro(dbSug.grupoDestino, {
                    text: `📥💡 *NOVA SUGESTÃO #${proxNum} — [${tituloTipo}]*\n\n👤 *De:* ${nomeContato} (@${participanteId.split('@')[0]})\n🕒 *Data:* ${dataHoraBR}\n📝 *Conteúdo:* ${ideia}\n\n_Use !sugestoes (ou !sugestoes ${tipoSug}) para listar._`,
                    mentions: [participanteId]
                }).catch(() => {});
            }
            return;
        }

        // Comando Admin: !setenquetes [nº ou chatId] (define o grupo destino das enquetes de sugestão)
        if ((cmd === '!setenquetes' || cmd.startsWith('!setenquetes ') || cmd === '!setenquete' || cmd.startsWith('!setenquete ')) && autorizado) {
            const argE = texto.replace(/^!(setenquetes|setenquete)\s*/i, '').trim();
            const dbSug = lerSugestoes();
            let alvoEId = (!argE && ehGrupo) ? chatId : (argE.includes('@g.us') ? argE : '');
            let nomeAlvoE = '';
            if (!alvoEId && /^\d+$/.test(argE)) {
                const allChats = await sock.groupFetchAllParticipating().catch(() => ({}));
                const listaG = [];
                for (const g of Object.values(allChats || {})) {
                    let n = g.subject || '';
                    if (!n) { try { n = (await sock.groupMetadata(g.id))?.subject || ''; } catch (_) {} }
                    listaG.push({ id: g.id, nome: n || 'Grupo sem nome' });
                }
                listaG.sort((a, b) => a.nome.localeCompare(b.nome));
                const esc = listaG[parseInt(argE, 10) - 1];
                if (esc) { alvoEId = esc.id; nomeAlvoE = esc.nome; }
            }
            if (!alvoEId) {
                await enviarSeguro(destino, { text: '⚠️ Use *!setenquetes* dentro do grupo desejado ou *!setenquetes <nº do !grupos>* (ex: *!setenquetes 2*).' });
                return;
            }
            dbSug.grupoEnquetes = alvoEId;
            salvarSugestoes(dbSug);
            await enviarSeguro(destino, {
                text: `🗳️✅ *GRUPO DE ENQUETES VINCULADO!*\nAgora todas as enquetes criadas com *!enquetesugestao <n>* serão enviadas e fixadas em: *${nomeAlvoE || alvoEId}*!`
            });
            return;
        }

        // Comando Admin: !setsugestoes (vincula a Central de Teste)
        if (ehGrupo && cmd === '!setsugestoes' && autorizado) {
            const dbSug = lerSugestoes();
            dbSug.grupoDestino = chatId;
            salvarSugestoes(dbSug);
            await enviarSeguro(chatId, {
                text: '📥✅ *CENTRAL DE SUGESTÕES VINCULADA!*\nTodas as sugestões (*!sugerir*, *!sugestaocentral* e *!sugestaoawards*) cairão automaticamente neste grupo!'
            });
            return;
        }

        // Comando Admin: !check <n> (Aprova como próxima da fila e avisa no grupo)
        // Comando Admin: !enquetesugestao <n> / !votarsugestao <n> (Manda enquete pública no grupo oficial e fixa!)
        if ((cmd.startsWith('!enquetesugestao ') || cmd.startsWith('!votarsugestao ') || cmd.startsWith('!sugestoes enquete ')) && autorizado) {
            const argsEnq = cmd.replace(/^!(enquetesugestao|votarsugestao|sugestoes enquete)\s*/i, '').trim().split(/\s+/);
            const numEnq = parseInt(argsEnq[0], 10);
            const argGrupoEnq = (argsEnq[1] || '').trim();
            const dbS = lerSugestoes();
            const itS = dbS.lista.find(s => s.num === numEnq);
            if (!itS) {
                await enviarSeguro(destino, { text: '⚠️ Sugestão não encontrada. Ex: *!enquetesugestao 4* ou *!enquetesugestao 4 2*' });
                return;
            }
            let grupoEnq = '';
            if (argGrupoEnq.includes('@g.us')) {
                grupoEnq = argGrupoEnq;
            } else if (/^\d+$/.test(argGrupoEnq)) {
                const allChats = await sock.groupFetchAllParticipating().catch(() => ({}));
                const listaG = [];
                for (const g of Object.values(allChats || {})) {
                    let n = g.subject || '';
                    if (!n) { try { n = (await sock.groupMetadata(g.id))?.subject || ''; } catch (_) {} }
                    listaG.push({ id: g.id, nome: n || 'Grupo sem nome' });
                }
                listaG.sort((a, b) => a.nome.localeCompare(b.nome));
                grupoEnq = listaG[parseInt(argGrupoEnq, 10) - 1]?.id || '';
            }
            if (!grupoEnq) grupoEnq = dbS.grupoEnquetes || itS.grupoOrigem || lerRanking().grupoId || lerDados().grupoId;
            if (!grupoEnq) {
                await enviarSeguro(destino, { text: '⚠️ Grupo oficial não encontrado para enviar a enquete.' });
                return;
            }
            const labelTipo = itS.tipo === 'awards' ? '🏆 OS GURI AWARDS' : (itS.tipo === 'central' ? '🏛️ CENTRAL DOS GURI' : '🤖 BOT DOS GURI');
            const textoLimpoIdeia = String(itS.texto || '').replace(/\s+/g, ' ').trim().slice(0, 210);
            const perguntaEnquete = `🗳️ [${labelTipo}] Sugestão #${numEnq} (de ${itS.autorNome}): "${textoLimpoIdeia}" — Vocês aprovam?`;

            try {
                const msgEnq = await sock.sendMessage(grupoEnq, {
                    poll: {
                        name: perguntaEnquete,
                        values: ['✅ Sim, aprovar e fazer!', '❌ Não, deixar de fora'],
                        selectableCount: 1
                    }
                });
                itS.status = 'votacao';
                salvarSugestoes(dbS);

                // Tenta fixar a enquete no topo do grupo por 24h (86400s)
                let fixou = false;
                if (msgEnq?.key) {
                    try {
                        await sock.sendMessage(grupoEnq, {
                            pin: msgEnq.key,
                            type: 1,
                            time: 86400
                        });
                        fixou = true;
                    } catch (_) {}
                }

                await enviarSeguro(destino, {
                    text: `🗳️✅ Enquete pública da Sugestão *#${numEnq}* enviada no grupo${fixou ? ' e *fixada no topo por 24h*' : ' _(lembre de dar ADM ao bot se quiser que ele fixe sozinho)_'}!`
                });
            } catch (errEnq) {
                await enviarSeguro(destino, { text: '❌ Erro ao criar enquete no grupo: ' + errEnq.message });
            }
            return;
        }

        if (cmd.startsWith('!check ') && autorizado) {
            const nChk = parseInt(cmd.replace('!check ', '').trim(), 10);
            const dbS = lerSugestoes();
            const itS = dbS.lista.find(s => s.num === nChk);
            if (!itS) { await enviarSeguro(destino, { text: '⚠️ Sugestão não encontrada. Ex: *!check 1*' }); return; }
            itS.status = 'aprovada';
            salvarSugestoes(dbS);
            const labelTipo = itS.tipo === 'awards' ? 'OS GURI AWARDS' : (itS.tipo === 'central' ? 'CENTRAL DOS GURI' : 'BOT DOS GURI');
            await enviarSeguro(destino, { text: `🔥✅ Sugestão *#${nChk}* [${labelTipo}] aprovada como *PRÓXIMA DA FILA* e avisada no grupo!` });
            const grupoAviso = itS.grupoOrigem || lerRanking().grupoId || lerDados().grupoId;
            if (grupoAviso) {
                await enviarSeguro(grupoAviso, {
                    text: `🔥💡 *SUGESTÃO APROVADA (${labelTipo})! (PRÓXIMA DA FILA)*\n\n👤 *Autor:* @${(itS.autorId || '').split('@')[0]}\n📝 *Sugestão #${nChk}:* _"${itS.texto}"\n\n🛠️ A ideia foi aprovada pelos ADMs e é a *próxima que vai ser feita*!`,
                    mentions: itS.autorId ? [itS.autorId] : []
                }).catch(() => {});
            }
            return;
        }

        // Comando Admin: !concluir <n> (Marca como já feita/implementada)
        if (cmd.startsWith('!concluir ') && autorizado) {
            const nConc = parseInt(cmd.replace('!concluir ', '').trim(), 10);
            const dbS = lerSugestoes();
            const itS = dbS.lista.find(s => s.num === nConc);
            if (!itS) { await enviarSeguro(destino, { text: '⚠️ Sugestão não encontrada. Ex: *!concluir 1*' }); return; }
            itS.status = 'concluida';
            salvarSugestoes(dbS);
            const labelTipo = itS.tipo === 'awards' ? 'OS GURI AWARDS' : (itS.tipo === 'central' ? 'CENTRAL DOS GURI' : 'BOT DOS GURI');
            await enviarSeguro(destino, { text: `🚀☑️ Sugestão *#${nConc}* [${labelTipo}] marcada como *CONCLUÍDA*!` });
            const grupoAviso = itS.grupoOrigem || lerRanking().grupoId || lerDados().grupoId;
            if (grupoAviso) {
                await enviarSeguro(grupoAviso, {
                    text: `🚀✅ *SUGESTÃO #${nConc} (${labelTipo}) CONCLUÍDA!*\n\n👤 *Ideia de:* @${(itS.autorId || '').split('@')[0]}\n📝 _"${itS.texto}"\n\nJá foi colocada em prática!`,
                    mentions: itS.autorId ? [itS.autorId] : []
                }).catch(() => {});
            }
            return;
        }

        // Comando Admin: !apagarsugestao 1 2 5 (Exclui múltiplos silenciosamente)
        if ((cmd.startsWith('!apagarsugestao ') || cmd.startsWith('!excluirsugestao ') || cmd.startsWith('!delsugestao ')) && autorizado) {
            const numsApagar = texto.replace(/^!(apagarsugestao|excluirsugestao|delsugestao)\s*/i, '').split(/[\s,;]+/).map(x => parseInt(x.trim(), 10)).filter(n => !isNaN(n));
            if (numsApagar.length === 0) { await enviarSeguro(destino, { text: '🗑️ Informe os números para excluir. Ex: *!apagarsugestao 1 3 4*' }); return; }
            const dbS = lerSugestoes();
            const antes = dbS.lista.length;
            dbS.lista = dbS.lista.filter(s => !numsApagar.includes(s.num));
            salvarSugestoes(dbS);
            await enviarSeguro(destino, { text: `🗑️ *${antes - dbS.lista.length}* sugestão(ões) excluída(s) permanentemente! (${numsApagar.map(n => '#' + n).join(', ')})` });
            return;
        }

        // Comando Admin: !aprovadas / !checks [bot|central|awards] (Só aprovadas com !check e ainda não concluídas)
        if ((cmd === '!aprovadas' || cmd.startsWith('!aprovadas ') || cmd === '!checks' || cmd.startsWith('!checks ') || cmd === '!pendentescheck') && autorizado) {
            const dbSug = lerSugestoes();
            const argCat = (texto.trim().split(/\s+/)[1] || '').toLowerCase();
            let aprovadas = dbSug.lista.filter(s => s.status === 'aprovada');
            let filtroTitulo = 'TODAS';
            if (['bot', 'central', 'awards'].includes(argCat)) {
                aprovadas = aprovadas.filter(s => (s.tipo || 'bot') === argCat);
                filtroTitulo = argCat.toUpperCase();
            }
            if (aprovadas.length === 0) {
                await enviarSeguro(destino, { text: `✅ *Nenhuma sugestão aprovada (!check) pendente de conclusão (${filtroTitulo}) no momento!*` });
                return;
            }
            const linhasApr = aprovadas.map(s => {
                const catTag = s.tipo === 'awards' ? '🏆 *[AWARDS]*' : (s.tipo === 'central' ? '🏛️ *[CENTRAL]*' : '🤖 *[BOT]*');
                return `*#${s.num}* ${catTag} 🔥 *(APROVADA)* • *${s.autorNome}* (${s.data}):\n   ↳ _${s.texto}_`;
            });
            await enviarSeguro(destino, {
                text: `🔥✅ *APROVADAS COM !CHECK (PENDENTES) — ${filtroTitulo} (${aprovadas.length})*\n\n${linhasApr.join('\n\n')}\n\n━━━━━━━━━━━━━━━\n• *!concluir <n>* — Marca como concluída e tira desta lista\n• *!aprovadas bot* / *central* / *awards* — Filtra por categoria`
            });
            return;
        }

        // Comando Admin: !sugestoes [bot|central|awards | aprovar <n> | concluir <n> | apagar <n1 n2...> | limpar]
        if ((cmd === '!sugestoes' || cmd.startsWith('!sugestoes ') || cmd === '!sugestões' || cmd.startsWith('!sugestões ') || cmd === '!versugestoes') && autorizado) {
            const dbSug = lerSugestoes();
            const argsSug = texto.trim().split(/\s+/).slice(1);
            const subSug = (argsSug[0] || '').toLowerCase();

            if (['aprovar', 'check', 'proxima'].includes(subSug)) {
                const numAlvo = parseInt(argsSug[1], 10);
                const item = dbSug.lista.find(s => s.num === numAlvo);
                if (!item) { await enviarSeguro(destino, { text: '⚠️ Use: *!check 1* ou *!sugestoes aprovar 1*' }); return; }
                item.status = 'aprovada';
                salvarSugestoes(dbSug);
                const labelTipo = item.tipo === 'awards' ? 'OS GURI AWARDS' : (item.tipo === 'central' ? 'CENTRAL DOS GURI' : 'BOT DOS GURI');
                await enviarSeguro(destino, { text: `🔥✅ Sugestão *#${numAlvo}* [${labelTipo}] aprovada como *PRÓXIMA DA FILA*!` });
                const grupoAviso = item.grupoOrigem || lerRanking().grupoId || lerDados().grupoId;
                if (grupoAviso) {
                    await enviarSeguro(grupoAviso, {
                        text: `🔥💡 *SUGESTÃO APROVADA (${labelTipo})! (PRÓXIMA DA FILA)*\n\n👤 *Autor:* @${(item.autorId || '').split('@')[0]}\n📝 *Sugestão #${numAlvo}:* _"${item.texto}"\n\n🛠️ A ideia foi aprovada pelos ADMs e é a *próxima que vai ser feita*!`,
                        mentions: item.autorId ? [item.autorId] : []
                    }).catch(() => {});
                }
                return;
            }

            if (['concluir', 'ok', 'feito'].includes(subSug)) {
                const numAlvo = parseInt(argsSug[1], 10);
                const item = dbSug.lista.find(s => s.num === numAlvo);
                if (!item) { await enviarSeguro(destino, { text: '⚠️ Use: *!concluir 1* ou *!sugestoes concluir 1*' }); return; }
                item.status = 'concluida';
                salvarSugestoes(dbSug);
                const labelTipo = item.tipo === 'awards' ? 'OS GURI AWARDS' : (item.tipo === 'central' ? 'CENTRAL DOS GURI' : 'BOT DOS GURI');
                await enviarSeguro(destino, { text: `🚀☑️ Sugestão *#${numAlvo}* [${labelTipo}] marcada como *CONCLUÍDA*!` });
                const grupoAviso = item.grupoOrigem || lerRanking().grupoId || lerDados().grupoId;
                if (grupoAviso) {
                    await enviarSeguro(grupoAviso, {
                        text: `🚀✅ *SUGESTÃO #${numAlvo} (${labelTipo}) CONCLUÍDA!*\n\n👤 *Ideia de:* @${(item.autorId || '').split('@')[0]}\n📝 _"${item.texto}"\n\nJá foi colocada em prática!`,
                        mentions: item.autorId ? [item.autorId] : []
                    }).catch(() => {});
                }
                return;
            }

            if (['apagar', 'excluir', 'del', 'remover', 'rm'].includes(subSug)) {
                const nums = argsSug.slice(1).join(' ').split(/[\s,;]+/).map(x => parseInt(x.trim(), 10)).filter(n => !isNaN(n));
                if (nums.length === 0) { await enviarSeguro(destino, { text: '🗑️ Use: *!sugestoes apagar 2 3 5*' }); return; }
                const antes = dbSug.lista.length;
                dbSug.lista = dbSug.lista.filter(s => !nums.includes(s.num));
                salvarSugestoes(dbSug);
                await enviarSeguro(destino, { text: `🗑️ *${antes - dbSug.lista.length}* sugestão(ões) excluída(s)! (${nums.map(n => '#' + n).join(', ')})` });
                return;
            }

            if (subSug === 'limpar') {
                const antes = dbSug.lista.length;
                dbSug.lista = dbSug.lista.filter(s => s.status !== 'concluida');
                salvarSugestoes(dbSug);
                await enviarSeguro(destino, { text: `🧹 *${antes - dbSug.lista.length}* sugestão(ões) concluída(s) removida(s)!` });
                return;
            }

            let ativas = dbSug.lista.filter(s => s.status !== 'concluida');
            let filtroTitulo = 'TODAS';
            if (['aprovadas', 'aprovada', 'checks', 'checkadas'].includes(subSug)) {
                ativas = ativas.filter(s => s.status === 'aprovada');
                filtroTitulo = 'APROVADAS (!CHECK)';
            } else if (['bot', 'central', 'awards'].includes(subSug)) {
                ativas = ativas.filter(s => (s.tipo || 'bot') === subSug);
                filtroTitulo = subSug.toUpperCase();
            }

            if (ativas.length === 0) {
                await enviarSeguro(destino, {
                    text: `📭 *Nenhuma sugestão (${filtroTitulo}) pendente ou aprovada no momento!*\n${dbSug.grupoDestino ? '✅ Central de Teste vinculada.' : '⚠️ Mande *!setsugestoes* na Central de Teste.'}`
                });
                return;
            }

            const linhasSug = ativas.map(s => {
                const catTag = s.tipo === 'awards' ? '🏆 *[AWARDS]*' : (s.tipo === 'central' ? '🏛️ *[CENTRAL]*' : '🤖 *[BOT]*');
                const stTag = s.status === 'aprovada' ? '🔥 *(PRÓXIMA)*' : (s.status === 'votacao' ? '🗳️ *(EM VOTAÇÃO)*' : '⏳ *(PENDENTE)*');
                return `*#${s.num}* ${catTag} ${stTag} • *${s.autorNome}* (${s.data}):\n   ↳ _${s.texto}_`;
            });
            await enviarSeguro(destino, {
                text: `📋💡 *FILA DE SUGESTÕES — ${filtroTitulo} (${ativas.length})*\n\n${linhasSug.join('\n\n')}\n\n━━━━━━━━━━━━━━━\n• *!sugestoes bot* / *central* / *awards* — Filtra por categoria\n• *!setenquetes [nº]* — Define o grupo onde caem as enquetes\n• *!enquetesugestao <n> [nº_grupo]* — Manda enquete fixada\n• *!aprovadas* — Lista só as aprovadas (!check) não concluídas\n• *!check <n>* — Aprova (próxima da fila) | *!concluir <n>* — Conclui\n• *!sugestoes apagar <n1 n2...>* — Exclui várias zoeiras`
            });
            return;
        }

        if (ehGrupo && (cmd === '!menu' || cmd === '!comandos')) {
            const menuPublico = [
                "🤖 *OS GURI BOT — MENU PÚBLICO* 🤖",
                "━━━━━━━━━━━━━━━━━━━━━━",
                "",
                "🪪 *PERFIL & PERSONALIZAÇÃO*",
                "• *!perfil [@pessoa]* / *!card* — Ficha visual completa",
                "• *!editarperfil* / *!meuperfil* / *!estudioperfil* — Estúdio Web no PV",
                "• *!set* — Lista todos os comandos *!set...*",
                "",
                "📊 *RANKING, LEVELS & INSIGHTS*",
                "• *!ranking* / *!top* / *!ranking total* — Placar semanal e geral",
                "• *!pos* / *!level* / *!patente* / *!xp* — Posição, nível e XP",
                "• *!placares* / *!campeoes* — Madrugada, ofensiva e hall",
                "• *!top sumidos* — Top 10 mais sumidos",
                "• *!insights [hoje|semana|mes|ano]* — Estatísticas do grupo",
                "",
                "🪙 *ECONOMIA, LOJA, JOGOS & PATO*",
                "• *!eco* — Central completa da Economia e Jogos",
                "• *!daily* / *!saldo* / *!loja* / *!emprestimo* / *!resgatar*",
                "• *!bet* — Central completa do Cassino (13+ jogos, PvP, Roleta, BJ, Rinha e GWYF)\n• *!fnaf* — Minigame Quiz de FNAF (Fácil, Normal e Difícil)",
                "• *!pato* / *!patos* / *!missoes* — Caça aos patos e missões",
                "",
                "🎉 *ZOEIRA, FIGURINHAS & SUGESTÕES*",
                "• *!fig* / *!figsom* — Figurinha normal ou com áudio",
                "• *!qc* — Transforma mensagem respondida em figurinha",
                "• *!tribunal @pessoa motivo* — Julgamento em enquete",
                "• *!qi* / *!cerebrolisinho* / *!desaparecido [@pessoa]*",
                "• *!sugerir* / *!sugestaocentral* / *!sugestaoawards*",
                "",
                "🏆 *CONQUISTAS & SORTEIO*",
                "• *!conquistas* / *!conquistas todas* / *!conquistas top* / *!conquistas dias* / *!conquistas progresso*",
                "• *!meuticket* / *!participantes* / *!reset*",
                "",
                "━━━━━━━━━━━━━━━━━━━━━━",
                "💡 _Use *!set* para personalização e *!menuadm* para admin._"
            ].join("\n");
            await enviarSeguro(chatId, { text: menuPublico });
            return;
        }

        if (cmd === '!set' || cmd === '!sets' || cmd === '!ajuda set') {
            const listaSet = [
                "⚙️🎨 *GUIA DE COMANDOS !SET* 🎨⚙️",
                "━━━━━━━━━━━━━━━━━━━━━━",
                "",
                "🪪 *PERSONALIZAR SEU !PERFIL (PÚBLICO)*",
                "• *!editarperfil* — Estúdio visual no site (link no PV)",
                "• *!setlayout <tipo>* — _limpo, banner, arcade, revista, minimal_",
                "• *!settema <guri>* — _souzones, guinas, core, gabs, juh, matei, fuji, razor, padrao_",
                "• *!setmoldura <tipo>* — _quadrada, redonda, hex, neon_",
                "• *!setfundo* — Envie/responda foto (*!setfundo limpar*)",
                "• *!setopacidade <0-85>* — Escurecimento do fundo",
                "• *!setsticker* — Responda figurinha (*!setsticker limpar*)",
                "• *!setbio <frase>* — Frase \"Sobre mim\" (*!setbio limpar*)",
                "• *!settag <texto>* — Título VIP (item da *!loja*)",
                "• *!setconquistas <n1 n2...>* — Conquistas exibidas no card",
                "• *!setcor <cor>* / *!setcornome <cor>* / *!setcorbarra <cor>* / *!setcorborda <cor>* / *!setcortag <cor>*",
                "",
                "🛡️ *CONFIGURAÇÃO DE GRUPOS & BOT (ADMIN)*",
                "• *!setgruporanking [nº|padrao]* — Ranking/ultrapassagens em outro chat",
                "• *!setgruporesenha [nº|padrao]* — Avisos do Modo Resenha em outro chat",
                "• *!setgrupopato [nº|padrao]* — Patos e capturas em outro chat",
                "• *!setenquetes [nº]* / *!setsugestoes* — Chats de enquetes e sugestões",
                "• *!settemabg <tema>* — Define fundo oficial de um tema",
                "• *!setgc @pessoa <valor>* — Define saldo exato de GuriCoins"
            ].join("\n");
            await enviarSeguro(destino, { text: listaSet });
            return;
        }

        if (ehGrupo && (cmd === '!insights' || cmd.startsWith('!insights ') || cmd === '!analytics' || cmd.startsWith('!analytics '))) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(`${chatId}_insights`) || 0;
            if (!autorizado && agora - ultimoUso < 15000) return;
            cooldownPublico.set(`${chatId}_insights`, agora);

            const args = cmd.split(/\s+/);
            const periodo = args.includes('hoje') ? 'hoje' :
                            args.includes('mes') ? 'mes' :
                            args.includes('ano') ? 'ano' : 'semana';
            const rk = lerRanking();
            const relatorio = gerarInsights(chatId, periodo, rk.usuarios || {});
            await enviarSeguro(chatId, { text: relatorio });
            return;
        }

        if (ehGrupo && (cmd === '!top sumidos' || cmd === '!topsumidos' || cmd === '!top fantasmas' || cmd === '!sumidos')) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(`${chatId}_topsumidos`) || 0;
            if (!autorizado && agora - ultimoUso < 15000) return;
            cooldownPublico.set(`${chatId}_topsumidos`, agora);

            const rk = lerRanking();
            const c = lerConquistas();
            const ultimaAtiv = obterUltimaAtividadePorChat(chatId);

            const mapaMembros = new Map();
            for (const [id, u] of Object.entries(rk.usuarios || {})) {
                mapaMembros.set(id, {
                    id,
                    nome: u.nome || 'Participante',
                    mensagens: u.mensagens || 0,
                    ultimoTs: ultimaAtiv[id] || 0
                });
            }
            for (const [id, u] of Object.entries(c.usuarios || {})) {
                if (!mapaMembros.has(id)) {
                    mapaMembros.set(id, {
                        id,
                        nome: u.nome || 'Participante',
                        mensagens: 0,
                        ultimoTs: ultimaAtiv[id] || 0
                    });
                }
            }

            const lista = Array.from(mapaMembros.values())
                .sort((a, b) => {
                    if (a.ultimoTs !== b.ultimoTs) return a.ultimoTs - b.ultimoTs;
                    return a.mensagens - b.mensagens;
                })
                .slice(0, 10);

            if (lista.length === 0) {
                await enviarSeguro(chatId, { text: '👻 *TOP SUMIDOS*\nAinda não há membros suficientes registrados.' });
                return;
            }

            let txt = `👻 *TOP 10 MAIS SUMIDOS DO GRUPO* 👻\n\n`;
            lista.forEach((m, i) => {
                let statusTempo;
                if (m.ultimoTs > 0) {
                    const horas = Math.floor((agora - m.ultimoTs) / 3600000);
                    if (horas >= 24) {
                        statusTempo = `há ${Math.floor(horas / 24)} dia(s)`;
                    } else if (horas >= 1) {
                        statusTempo = `há ${horas}h`;
                    } else {
                        statusTempo = `há menos de 1h`;
                    }
                } else {
                    statusTempo = `sem msg recente (${m.mensagens} no ciclo)`;
                }
                txt += `${i + 1}. ${m.nome} — _${statusTempo}_\n`;
            });
            txt += `\n_Quem aparecer aqui precisa dar sinal de vida no chat!_ 👀`;
            await enviarSeguro(chatId, { text: txt });
            return;
        }

        if (ehGrupo && (cmd === '!ranking' || cmd === '!top' || cmd === '!pos')) { try { registrarProgressoMissao(participanteId, nomeContato, { rankingCheck: 1 }); } catch (_) {} }
        if (ehGrupo && (cmd === '!ranking' || cmd === '!top' || cmd === '!top10' || cmd === '!ranking total' || cmd === '!top total')) {
            const agora = Date.now();
            const ultimoUso = cooldownPublico.get(`${chatId}_ranking`) || 0;
            if (!autorizado && agora - ultimoUso < 15000) return;
            cooldownPublico.set(`${chatId}_ranking`, agora);

            const rk = lerRanking();
            try {
                const usuarios = Object.values(rk.usuarios || {});
                if (usuarios.length === 0) {
                    await enviarSeguro(chatId, { text: '📊 *RANKING DE ATIVIDADE*\nAinda não há mensagens contabilizadas neste ciclo.' });
                    return;
                }
                const temSnap = rk.posicoesAnteriores && Object.keys(rk.posicoesAnteriores).length > 0;
                const listaComDelta = prepararListaRankingComDeltas(rk, !temSnap);
                const buffer = gerarImagemRanking(listaComDelta, 'Top 10 mais ativos do grupo');
                const legendaComp = gerarLegendaCompetitiva(listaComDelta);
                await enviarSeguro(chatId, {
                    image: buffer,
                    mimetype: 'image/png',
                    caption: `📊 *RANKING DE ATIVIDADE*\n${legendaComp}`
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
            if (!autorizado && agora - ultimoUso < 12000) return;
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

            if (cmd === '!addadm' || cmd.startsWith('!addadm ')) {
                const ctxA = extrairContextInfo(msg);
                const rawAlvoA = ctxA?.mentionedJid?.[0] || ctxA?.participant;
                const argNumA = cmd.replace('!addadm', '').replace(/\D/g, '');
                const jidAlvoA = rawAlvoA ? await resolverJidReal(sock, chatId, rawAlvoA).catch(() => rawAlvoA) : '';
                const numFinalA = extrairNumeroLimpo(jidAlvoA) || argNumA;
                if (!numFinalA) {
                    await enviarSeguro(destino, { text: '👑 Use *!addadm @pessoa* (ou responda a mensagem dela) para torná-la ADM total do bot!' });
                    return;
                }
                const segA = lerSeguranca();
                if (!Array.isArray(segA.adminsExtras)) segA.adminsExtras = [];
                if (!segA.adminsExtras.includes(numFinalA)) segA.adminsExtras.push(numFinalA);
                salvarSeguranca();
                await enviarSeguro(destino, {
                    text: `👑✅ *@${numFinalA}* agora é *ADM total do bot*! (Tem acesso ao !menuadm, !adv e todos os comandos)`,
                    mentions: jidAlvoA ? [jidAlvoA] : []
                });
                return;
            }

            if (cmd === '!remadm' || cmd.startsWith('!remadm ')) {
                const ctxR = extrairContextInfo(msg);
                const rawAlvoR = ctxR?.mentionedJid?.[0] || ctxR?.participant;
                const argNumR = cmd.replace('!remadm', '').replace(/\D/g, '');
                const jidAlvoR = rawAlvoR ? await resolverJidReal(sock, chatId, rawAlvoR).catch(() => rawAlvoR) : '';
                const numFinalR = extrairNumeroLimpo(jidAlvoR) || argNumR;
                const segR = lerSeguranca();
                if (Array.isArray(segR.adminsExtras) && numFinalR) {
                    segR.adminsExtras = segR.adminsExtras.filter(n => n !== numFinalR);
                    salvarSeguranca();
                }
                await enviarSeguro(destino, { text: `✅ Número *${numFinalR || '(não informado)'}* removido dos ADMs extras do bot.` });
                return;
            }

            /* MUTARGRUPO_GLOBAL */
            if (cmd === '!mutargrupo' || cmd.startsWith('!mutargrupo ') || cmd === '!bloqueargrupo' || cmd.startsWith('!bloqueargrupo ')) {
                const argG = texto.replace(/^!(mutargrupo|bloqueargrupo)\s*/i, '').trim();
                const segG = lerSeguranca();
                if (!Array.isArray(segG.gruposMutados)) segG.gruposMutados = [];
                let alvoGId = (!argG && ehGrupo) ? chatId : (argG.includes('@g.us') ? argG : '');
                let nomeAlvoG = '';
                if (!alvoGId && /^\d+$/.test(argG)) {
                    const allChats = await sock.groupFetchAllParticipating().catch(() => ({}));
                    const listaG = [];
                    for (const g of Object.values(allChats || {})) {
                        let n = g.subject || '';
                        if (!n) { try { n = (await sock.groupMetadata(g.id))?.subject || ''; } catch (_) {} }
                        listaG.push({ id: g.id, nome: n || 'Grupo sem nome' });
                    }
                    listaG.sort((a, b) => a.nome.localeCompare(b.nome));
                    const escolhido = listaG[parseInt(argG, 10) - 1];
                    if (escolhido) { alvoGId = escolhido.id; nomeAlvoG = escolhido.nome; }
                }
                if (!alvoGId) {
                    await enviarSeguro(destino, { text: '⚠️ Use *!grupos* para ver o número e mande *!mutargrupo <número>* (ou mande *!mutargrupo* direto dentro do grupo alvo).' });
                    return;
                }
                if (!segG.gruposMutados.includes(alvoGId)) {
                    segG.gruposMutados.push(alvoGId);
                    salvarSeguranca(segG);
                }
                await enviarSeguro(destino, {
                    text: `🔇✅ *Filtro seletivo ATIVADO* no grupo *${nomeAlvoG || alvoGId}*!\n_(Os comandos bloqueados em *!comandosmutados* agora redirecionam para o grupo oficial; Pato e Jogos continuam livres!)_`
                });
                return;
            }

            if (cmd === '!desmutargrupo' || cmd.startsWith('!desmutargrupo ') || cmd === '!liberargrupo' || cmd.startsWith('!liberargrupo ')) {
                const argG = texto.replace(/^!(desmutargrupo|liberargrupo)\s*/i, '').trim();
                const segG = lerSeguranca();
                if (!Array.isArray(segG.gruposMutados)) segG.gruposMutados = [];
                let alvoGId = (!argG && ehGrupo) ? chatId : (argG.includes('@g.us') ? argG : '');
                let nomeAlvoG = '';
                if (!alvoGId && /^\d+$/.test(argG)) {
                    const allChats = await sock.groupFetchAllParticipating().catch(() => ({}));
                    const listaG = [];
                    for (const g of Object.values(allChats || {})) {
                        let n = g.subject || '';
                        if (!n) { try { n = (await sock.groupMetadata(g.id))?.subject || ''; } catch (_) {} }
                        listaG.push({ id: g.id, nome: n || 'Grupo sem nome' });
                    }
                    listaG.sort((a, b) => a.nome.localeCompare(b.nome));
                    const escolhido = listaG[parseInt(argG, 10) - 1];
                    if (escolhido) { alvoGId = escolhido.id; nomeAlvoG = escolhido.nome; }
                }
                if (!alvoGId) { await enviarSeguro(destino, { text: '⚠️ Use *!desmutargrupo <nº ou id>*.' }); return; }
                segG.gruposMutados = segG.gruposMutados.filter(id => id !== alvoGId);
                salvarSeguranca(segG);
                await enviarSeguro(destino, { text: `🟢✅ *Filtro seletivo REMOVIDO* do grupo *${nomeAlvoG || alvoGId}*!` });
                return;
            }

                        // Proíbe um viciado de apostar (!proibiraposta @pessoa [minutos])
            if ((cmd === '!proibiraposta' || cmd.startsWith('!proibiraposta ') || cmd === '!banaposta' || cmd.startsWith('!banaposta ') || cmd === '!rehab' || cmd.startsWith('!rehab '))) {
                const ctxAp = extrairContextInfo(msg);
                const rawAlvoAp = ctxAp?.mentionedJid?.[0] || ctxAp?.participant;
                if (!rawAlvoAp) {
                    await enviarSeguro(destino, { text: '🎰🚫 Marque ou responda o viciado!\nEx: *!proibiraposta @pessoa* (indeterminado) ou *!proibiraposta @pessoa 60* (por 60 min)' });
                    return;
                }
                const alvoIdAp = await resolverJidReal(sock, chatId, rawAlvoAp);
                const numLimpoAp = String(alvoIdAp).split('@')[0].split(':')[0].replace(/\D/g, '');
                const argsAp = texto.trim().split(/\s+/);
                const minsAp = argsAp.map(x => parseInt(x, 10)).find(n => !isNaN(n) && n > 0 && n < 100000) || 0;
                const ateTs = minsAp > 0 ? Date.now() + minsAp * 60 * 1000 : 0;

                const segAp = lerSeguranca();
                if (!segAp.proibidosApostar || typeof segAp.proibidosApostar !== 'object') segAp.proibidosApostar = {};
                const registro = { id: alvoIdAp, ate: ateTs, criadoEm: Date.now() };
                segAp.proibidosApostar[alvoIdAp] = registro;
                if (numLimpoAp) segAp.proibidosApostar[numLimpoAp] = registro;
                salvarSeguranca(segAp);

                await enviarSeguro(destino, {
                    text: `🎰🔒 *@${alvoIdAp.split('@')[0]}* foi internado na *Rehab de Apostas*${minsAp > 0 ? ` por *${minsAp} minutos*` : ' por tempo indeterminado'}!\n_(Bloqueado de !bj, !apostar, !ppt e !emprestimo.)_`,
                    mentions: [rawAlvoAp]
                });
                return;
            }

            // Libera a pessoa para voltar a apostar (!liberaraposta @pessoa)
            if ((cmd === '!liberaraposta' || cmd.startsWith('!liberaraposta ') || cmd === '!unbanaposta' || cmd.startsWith('!unbanaposta '))) {
                const ctxAp = extrairContextInfo(msg);
                const rawAlvoAp = ctxAp?.mentionedJid?.[0] || ctxAp?.participant;
                if (!rawAlvoAp) {
                    await enviarSeguro(destino, { text: '🎰🔓 Marque ou responda a pessoa para liberar! Ex: *!liberaraposta @pessoa*' });
                    return;
                }
                const alvoIdAp = await resolverJidReal(sock, chatId, rawAlvoAp);
                const numLimpoAp = String(alvoIdAp).split('@')[0].split(':')[0].replace(/\D/g, '');
                const segAp = lerSeguranca();
                if (segAp.proibidosApostar) {
                    delete segAp.proibidosApostar[alvoIdAp];
                    delete segAp.proibidosApostar[rawAlvoAp];
                    if (numLimpoAp) delete segAp.proibidosApostar[numLimpoAp];
                    salvarSeguranca(segAp);
                }
                await enviarSeguro(destino, {
                    text: `🎰🔓 *@${alvoIdAp.split('@')[0]}* recebeu alta da Rehab e já pode voltar a apostar!`,
                    mentions: [rawAlvoAp]
                });
                return;
            }

            if (cmd === '!menuadm' || cmd === '!menu adm' || cmd === '!menuadmin' || cmd === '!ajuda') {
                const menuTexto = [
                    "🛡️ *OS GURI BOT — MENU ADMIN* 🛡️",
                    "━━━━━━━━━━━━━━━━━━━━━━",
                    "",
                    "📌 *ROTEAMENTO DE CHATS (!SET)*",
                    "• *!setgruporanking [nº|padrao]* / *!setgruporesenha [nº|padrao]* / *!setgrupopato [nº|padrao]*",
                    "• *!setenquetes [nº]* / *!setsugestoes* / *!settemabg <tema>*",
                    "• *!set* — Ver lista completa de todos os *!set...*",
                    "",
                    "📊 *RANKING & EVENTOS DE MENSAGENS*",
                    "• *!fecharrankings* / *!abrirrankings* / *!resetrankings* / *!zerarranking*",
                    "• *!iniciarsemana* / *!fecharsemana* / *!rankingteste*",
                    "• *!horarelampago <min>* / *!fecharrelampago* / *!ultimoato* / *!fecharultimoato*",
                    "• *!ativarranking* / *!desativarranking* / *!horarioranking 08 23* / *!diasranking 0,1,2,3,4,5,6*",
                    "",
                    "🦆 *ECONOMIA, PATOS & CONQUISTAS*",
                    "• *!forcarpato* / *!forcarpatolendario* / *!abrirbau*",
                    "• *!dropnatal* / *!megadropnatal* — Eventos especiais",
                    "• *!addgc* / *!tirargc* / *!setgc @pessoa <valor>*",
                    "• *!rehab @pessoa* / *!liberaraposta @pessoa* — Bloqueia/libera apostas\n• *!amaldicoar @pessoa [min]* / *!desamaldicoar @pessoa* / *!amaldicoados* — Maldição 100% derrota",
                    "• *!darconquista* / *!tirarconquista @pessoa <id>* / *!resetconquistas [@pessoa|all]*",
                    "",
                    "🎲 *SORTEIOS & PAINEL WEB*",
                    "• *!abrir* / *!abrirsilencioso* / *!fechar*",
                    "• *!horadourada <min>* / *!fechardourada*",
                    "• *!desclassificar @pessoa* / *!blacklist [list|add|remove] @pessoa*",
                    "• *!forcar2x* / *!forcar3x* / *!forcar1x* / *!removerforcado* / *!listarforcados*",
                    "• *!link* / *!fecharlink* — Painel web",
                    "",
                    "📋 *SUGESTÕES & MODERAÇÃO*",
                    "• *!sugestoes [bot|central|awards]* / *!aprovadas* / *!check <n>* / *!concluir <n>* / *!apagarsugestao <n>*",
                    "• *!enquetesugestao <n>*",
                    "• *!adv* / *!adv2* / *!tiraradv* / *!advs*",
                    "• *!antilink on/off* / *!antinsfw on/off*",
                    "• *!mutargrupo* / *!desmutargrupo* / *!mutarcmd* / *!liberarcmd* / *!comandosmutados*",
                    "• *!addadm* / *!remadm @pessoa* / *!adms* / *!grupos* / *!desvincular*",
                    "",
                    "⚙️ *SERVIDOR*",
                    "• *!update* / *!reiniciar* / *!statusbot* / *!status* / *!logs* / *!atualizar* / *!backup [salvar|ultimo|limpar]*"
                ].join("\n");
                await enviarSeguro(destino, { text: menuTexto });
                return;
            }

            if (cmd === '!amaldicoar' || cmd.startsWith('!amaldicoar ') || cmd === '!maldicao' || cmd.startsWith('!maldicao ')) {
                const ctxM = extrairContextInfo(msg);
                const rawAlvo = ctxM?.mentionedJid?.[0] || ctxM?.participant;
                const partesM = texto.trim().split(/\s+/).slice(1);
                const numMinStr = partesM.find(p => /^\d{1,5}$/.test(p));
                const numTelStr = partesM.find(p => /^\d{10,15}$/.test(p));
                const alvoId = rawAlvo
                    ? await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo)
                    : (numTelStr ? `${numTelStr}@s.whatsapp.net` : '');

                if (!alvoId) {
                    await enviarSeguro(destino, { text: '🧿 Use: *!amaldicoar @usuario [minutos]* (ex: *!amaldicoar @fulano 30* ou sem minutos para durar até tirar).' });
                    return;
                }
                const minutos = numMinStr ? Math.max(1, parseInt(numMinStr, 10)) : 0;
                const seg = lerSeguranca();
                if (!seg.amaldicoados) seg.amaldicoados = {};
                const numLimpo = String(alvoId).split('@')[0].split(':')[0].replace(/\D/g, '');
                const payload = {
                    ate: minutos > 0 ? Date.now() + minutos * 60000 : 0,
                    por: participanteId,
                    em: Date.now()
                };
                seg.amaldicoados[alvoId] = payload;
                if (numLimpo) seg.amaldicoados[numLimpo] = payload;
                salvarSeguranca(seg);

                const tempoTxt = minutos > 0 ? `por *${minutos} minuto(s)*` : '*por tempo indeterminado*';
                await enviarSeguro(destino, {
                    text: `🧿💀 *MALDIÇÃO APLICADA EM SILÊNCIO!*\n\n🎯 *Alvo:* @${alvoId.split('@')[0]}\n⏳ *Duração:* ${tempoTxt}\n🎰 _Vai perder 100% de qualquer jogo de aposta que tentar jogar!_`,
                    mentions: [alvoId]
                });
                return;
            }

            if (cmd === '!desamaldicoar' || cmd.startsWith('!desamaldicoar ') || cmd === '!tirarmaldicao' || cmd.startsWith('!tirarmaldicao ')) {
                const ctxM = extrairContextInfo(msg);
                const rawAlvo = ctxM?.mentionedJid?.[0] || ctxM?.participant;
                const numTelStr = texto.trim().split(/\s+/).slice(1).find(p => /^\d{10,15}$/.test(p));
                const alvoId = rawAlvo
                    ? await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo)
                    : (numTelStr ? `${numTelStr}@s.whatsapp.net` : '');
                if (!alvoId) {
                    await enviarSeguro(destino, { text: '✨ Use: *!desamaldicoar @usuario*' });
                    return;
                }
                const seg = lerSeguranca();
                if (seg.amaldicoados) {
                    const numLimpo = String(alvoId).split('@')[0].split(':')[0].replace(/\D/g, '');
                    delete seg.amaldicoados[alvoId];
                    if (numLimpo) delete seg.amaldicoados[numLimpo];
                    salvarSeguranca(seg);
                }
                await enviarSeguro(destino, {
                    text: `✨🧿 *MALDIÇÃO REMOVIDA!* @${alvoId.split('@')[0]} voltou a ter sorte normal nos jogos.`,
                    mentions: [alvoId]
                });
                return;
            }

            if (cmd === '!amaldicoados' || cmd === '!maldicoes') {
                const seg = lerSeguranca();
                const chaves = Object.keys(seg.amaldicoados || {}).filter(k => k.includes('@'));
                if (chaves.length === 0) {
                    await enviarSeguro(destino, { text: '🧿 Ninguém está amaldiçoado no momento.' });
                    return;
                }
                const linhas = chaves.map(id => {
                    const reg = seg.amaldicoados[id];
                    const t = reg?.ate > 0 ? `(restam ${Math.max(1, Math.ceil((reg.ate - Date.now()) / 60000))} min)` : '(permanente)';
                    return `• @${id.split('@')[0]} ${t}`;
                });
                await enviarSeguro(destino, {
                    text: `🧿💀 *LISTA DE AMALDIÇOADOS:*\n\n${linhas.join('\n')}`,
                    mentions: chaves
                });
                return;
            }

            if (cmd === '!update' || cmd.startsWith('!update ')) {
                const argUp = texto.trim().split(/\s+/).slice(1).join(' ').toLowerCase();
                const dUp = lerDados();
                if (argUp === 'aplicar' || argUp === '1' || argUp === 'gwyf' || argUp === 'instalar') {
                    dUp.gwyfParte2Ativa = true;
                    global._gwyfParte2Ativa = true;
                    salvarDados(dUp, true);
                    if (fs.existsSync('sugestoes.json')) {
                        const sg = JSON.parse(fs.readFileSync('sugestoes.json', 'utf8'));
                        (sg.lista || []).forEach(s => {
                            if (String(s.texto || '').includes('Pacote 2 GWYF')) {
                                s.concluida = true;
                                s.status = 'concluida';
                            }
                        });
                        fs.writeFileSync('sugestoes.json', JSON.stringify(sg, null, 2));
                    }
                    await enviarSeguro(destino, {
                        text: [
                            '🚀✅ *UPDATE APLICADO COM SUCESSO!*',
                            '',
                            '🎰 *Expansão GWYF — Pacote 2 (6 Novos Jogos) ATIVADA no !bet:*',
                            '• *!bet roda <valor>* — Wheel of Fortune',
                            '• *!bet moneywheel <valor> <cor>* — Money Wheel (até 10x)',
                            '• *!bet pinguim <valor> <passos>* — Penguin Cross',
                            '• *!bet keno <valor> <n1 n2 n3>* — Keno',
                            '• *!bet baccarat <valor> <lado>* — Baccarat',
                            '• *!bet poker <valor>* — 1P Poker'
                        ].join('\n')
                    });
                    return;
                }
                const stPacote2 = dUp.gwyfParte2Ativa ? '✅ *INSTALADO*' : '⏳ *PRONTO PARA APLICAR*';
                await enviarSeguro(destino, {
                    text: [
                        '📦⚙️ *CENTRAL DE UPDATES PROGRAMADOS*',
                        '━━━━━━━━━━━━━━━━━━━━━━',
                        `*1.* 🎰 *Expansão Cassino GWYF (6 jogos restantes)* — ${stPacote2}`,
                        '   ↳ _Wheel of Fortune, Money Wheel, Penguin Cross, Keno, Baccarat e 1P Poker_',
                        '',
                        dUp.gwyfParte2Ativa
                            ? '✅ Todos os updates programados já foram aplicados!'
                            : '👉 Digite *!update aplicar* para liberar essa expansão agora mesmo!'
                    ].join('\n')
                });
                return;
            }

            if (cmd === '!reiniciar' || cmd === '!restart') {
                const ativas = obterPartidasAtivas();
                if (ativas.length === 0) {
                    await enviarSeguro(destino, { text: '🔄 Reiniciando o bot agora (nenhuma partida ativa no momento)...' });
                } else {
                    await enviarSeguro(destino, { text: `⏳ Partida ativa detectada (*${ativas.length}*) — avisando os jogadores e reiniciando em *10 segundos*...` });
                }
                reiniciarComAvisoSeJogando('admin').catch(() => {});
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
                const totalAdvs = Object.values(seg.advertencias || {}).filter(v => lerRegistroAdv(v).qtd > 0).length;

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
                    const tempRaw = parseInt(linhasBat[1], 10);
                    const temp = !isNaN(tempRaw) ? `${(tempRaw / 10).toFixed(1)}°C` : 'N/A';
                    const estadoBat = linhasBat[2] || 'N/A';

                    let ramTotal = '?';
                    let ramLivre = '?';
                    try {
                        const memInfo = fs.readFileSync('/proc/meminfo', 'utf8');
                        const totalMatch = memInfo.match(/MemTotal:\s+(\d+)/);
                        const availMatch = memInfo.match(/MemAvailable:\s+(\d+)/);
                        ramTotal = totalMatch ? (parseInt(totalMatch[1], 10) / 1024 / 1024).toFixed(2) : '?';
                        ramLivre = availMatch ? (parseInt(availMatch[1], 10) / 1024 / 1024).toFixed(2) : '?';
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
                if (urlTunelAtual && cloudflaredProc && !cloudflaredProc.killed) {
                    await enviarSeguro(destino, { text: `🌐 *Túnel já está ativo:*\n${urlTunelAtual}\n\n🔑 Senha: \`${SENHA_PAINEL}\`` });
                    return;
                }
                urlTunelAtual = null;
                await enviarSeguro(destino, { text: '⏳ Gerando link seguro da Cloudflare...' });

                exec('pkill -9 cloudflared 2>/dev/null; rm -f tunel.log', () => {
                    const proc = spawn('cloudflared', ['tunnel', '--url', 'http://localhost:3000', '--protocol', 'http2', '--edge-ip-version', '4'], {
                        stdio: ['ignore', 'pipe', 'pipe']
                    });
                    cloudflaredProc = proc;
                    let respondido = false;
                    let bufferLog = '';

                    const checarSaida = async (chunk) => {
                        const txt = chunk.toString();
                        bufferLog += txt;
                        try { fs.appendFileSync('tunel.log', txt); } catch (_) {}
                        if (respondido) return;
                        const match = bufferLog.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
                        if (match) {
                            respondido = true;
                            urlTunelAtual = match[0];
                            await enviarSeguro(destino, { text: `✅ *Link pronto:*\n${urlTunelAtual}\n\n🔑 Senha: \`${SENHA_PAINEL}\`\n_(Mande !fecharlink quando terminar)_` });
                        }
                    };

                    proc.stdout.on('data', checarSaida);
                    proc.stderr.on('data', checarSaida);
                    proc.on('exit', () => {
                        if (cloudflaredProc === proc) {
                            cloudflaredProc = null;
                            urlTunelAtual = null;
                        }
                    });
                    proc.on('error', async (err) => {
                        if (!respondido) {
                            respondido = true;
                            await enviarSeguro(destino, { text: `❌ Erro ao iniciar cloudflared: ${err.message}` });
                        }
                    });

                    setTimeout(async () => {
                        if (!respondido) {
                            respondido = true;
                            await enviarSeguro(destino, { text: '❌ Tempo esgotado ao gerar o link. Tente !link novamente.' });
                        }
                    }, 20000);
                });
                return;
            }

            if (cmd === '!fecharlink') {
                if (cloudflaredProc) {
                    try { cloudflaredProc.kill('SIGKILL'); } catch (_) {}
                    cloudflaredProc = null;
                }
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
                        flushTudo();
                        await enviarSeguro(destino, { text: `🚀 *Atualizado com sucesso!*\nReiniciando o bot...` });
                        setTimeout(() => process.exit(0), 1000);
                    }
                });
                return;
            }

            if (ehGrupo && (cmd.startsWith('!adms') || cmd.startsWith('!vincularadms') || cmd.startsWith('!vincular'))) {
                const partes = cmd.split(/\s+/);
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

            // Libera 1 ou mais comandos no grupo mutado (!liberarcomando !qi !desaparecido)
            // Mapa de categorias para mutar/liberar em lote ou individualmente
            const CATEGORIAS_CMDS = {
                economia: ['!eco', '!daily', '!diario', '!saldo', '!carteira', '!gc', '!coins', '!guricoins', '!ricacos', '!pix', '!roubar', '!loja', '!comprar', '!inventario', '!banco', '!cofre', '!depositar', '!guardar', '!sacar', '!retirar', '!emprestimo', '!divida', '!agiota', '!quitar'],
                jogos: ['!bj', '!blackjack', '!21', '!entrar', '!iniciar', '!comecar', '!cancelar', '!cancelarbj', '!sairbj', '!fecharbj', '!hit', '!pedir', '!carta', '!stand', '!parar', '!ficar', '!double', '!dobrar', '!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt', '!aceitar', '!recusar'],
                ranking: ['!ranking', '!top', '!pos', '!placares', '!level', '!patente', '!xp', '!campeoes', '!insights'],
                perfil: ['!perfil', '!setfundo', '!fundoperfil', '!setcor', '!setcortag', '!settag', '!setconquistas', '!vitrine'],
                missoes: ['!missoes', '!missões', '!missao', '!missão'],
                pato: ['!pato', '!pegar', '!pegarpato', '!patos'],
                tribunal: ['!tribunal'],
                figurinhas: ['!fig', '!figsom', '!qc'],
                zoeira: ['!qi', '!cerebrolisinho', '!desaparecido'],
                sorteio: ['!meuticket', '!participantes'],
                conquistas: ['!conquistas', '!conquista'],
                sugestoes: ['!sugerir', '!sugestao', '!sugestão', '!sugestaocentral', '!sugestaoawards', '!awards']
            };

            const expandirAlvosCmd = (tokens) => {
                const res = new Set();
                for (const tk of tokens) {
                    const low = tk.trim().toLowerCase();
                    if (!low) continue;
                    if (low === 'todos' || low === 'all') {
                        Object.values(CATEGORIAS_CMDS).flat().forEach(c => res.add(c));
                    } else if (CATEGORIAS_CMDS[low]) {
                        CATEGORIAS_CMDS[low].forEach(c => res.add(c));
                    } else {
                        res.add(low.startsWith('!') ? low : '!' + low);
                    }
                }
                return [...res];
            };

            // Muta/bloqueia comandos no grupo silenciado (por categoria ou comando individual)
            if (cmd === '!mutarcmd' || cmd.startsWith('!mutarcmd ') || cmd === '!bloquearcomando' || cmd.startsWith('!bloquearcomando ')) {
                const tokens = texto.replace(/^!(mutarcmd|bloquearcomando)\s*/i, '').trim().split(/[\s,;]+/).filter(Boolean);
                if (tokens.length === 0) {
                    await enviarSeguro(destino, {
                        text: `🚫 *MUTAR COMANDOS NO GRUPO SILENCIADO*\n\n• *Por categoria:* _!mutarcmd economia ranking perfil missoes_\n• *Individual:* _!mutarcmd !loja !daily !insights_\n• *Categorias:* ${Object.keys(CATEGORIAS_CMDS).join(', ')}`
                    });
                    return;
                }
                const alvos = expandirAlvosCmd(tokens);
                const segM = lerSeguranca();
                if (!Array.isArray(segM.comandosMutados)) segM.comandosMutados = [];
                for (const c of alvos) {
                    if (!segM.comandosMutados.includes(c)) segM.comandosMutados.push(c);
                }
                salvarSeguranca(segM);
                await enviarSeguro(destino, {
                    text: `🔴✅ *${alvos.length} comando(s) mutado(s) no grupo silenciado!*\n${alvos.join('  •  ')}`
                });
                return;
            }

            // Libera/reativa comandos no grupo silenciado (por categoria ou comando individual)
            if (cmd === '!liberarcmd' || cmd.startsWith('!liberarcmd ') || cmd === '!liberarcomando' || cmd.startsWith('!liberarcomando ')) {
                const tokens = texto.replace(/^!(liberarcmd|liberarcomando)\s*/i, '').trim().split(/[\s,;]+/).filter(Boolean);
                if (tokens.length === 0) {
                    await enviarSeguro(destino, {
                        text: `🟢 *LIBERAR COMANDOS NO GRUPO SILENCIADO*\n\n• *Por categoria:* _!liberarcmd jogos pato tribunal_\n• *Individual:* _!liberarcmd !qi !fig_\n• *Liberar tudo:* _!liberarcmd todos_`
                    });
                    return;
                }
                const alvos = expandirAlvosCmd(tokens);
                const segM = lerSeguranca();
                if (!Array.isArray(segM.comandosMutados)) segM.comandosMutados = [];
                segM.comandosMutados = segM.comandosMutados.filter(c => !alvos.includes(c));
                salvarSeguranca(segM);
                await enviarSeguro(destino, {
                    text: `🟢✅ *${alvos.length} comando(s) liberado(s) de volta!*\n${alvos.join('  •  ')}`
                });
                return;
            }

            // Mostra o painel completo por categoria (o que está liberado vs o que está mutado)
            if (cmd === '!comandosmutados' || cmd === '!cmdsliberados' || cmd === '!painelcomandos') {
                const segM = lerSeguranca();
                const mutadosSet = new Set(Array.isArray(segM.comandosMutados) ? segM.comandosMutados : []);
                const blocosCat = Object.entries(CATEGORIAS_CMDS).map(([cat, lista]) => {
                    const qtdMut = lista.filter(c => mutadosSet.has(c)).length;
                    const statusCat = qtdMut === 0 ? '🟢 TODOS LIBERADOS' : (qtdMut === lista.length ? '🔴 TODOS MUTADOS' : `🟡 ${lista.length - qtdMut}/${lista.length} LIBERADOS`);
                    const itensFmt = lista.map(c => mutadosSet.has(c) ? `~${c}~` : c).join(' ');
                    return `*${cat.toUpperCase()}* (${statusCat}):\n   ${itensFmt}`;
                });
                const extrasMut = [...mutadosSet].filter(c => !Object.values(CATEGORIAS_CMDS).flat().includes(c));
                if (extrasMut.length > 0) {
                    blocosCat.push(`*OUTROS MUTADOS:*\n   ${extrasMut.join(' ')}`);
                }
                await enviarSeguro(destino, {
                    text: `🎛️📋 *PAINEL DE COMANDOS (GRUPO MUTADO)*\n_(Riscados = mutados | Normais = liberados)_\n\n${blocosCat.join('\n\n')}\n\n━━━━━━━━━━━━━━━\n• *!mutarcmd <categoria ou !cmd>* — Muta\n• *!liberarcmd <categoria ou !cmd>* — Libera`
                });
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

            if (cmd === '!grupos' || cmd === '!listargrupos') {
                try {
                    const segG = lerSeguranca();
                    if (!Array.isArray(segG.gruposMutados)) segG.gruposMutados = [];
                    const allChats = await sock.groupFetchAllParticipating();
                    const listaBruta = Object.values(allChats || {});
                    const listaG = [];
                    for (const g of listaBruta) {
                        let nomeG = g.subject || '';
                        if (!nomeG) {
                            try {
                                const metaG = await sock.groupMetadata(g.id);
                                nomeG = metaG?.subject || '';
                            } catch (_) {}
                        }
                        listaG.push({ id: g.id, nome: nomeG || 'Grupo sem nome' });
                    }
                    listaG.sort((a, b) => a.nome.localeCompare(b.nome));
                    if (listaG.length === 0) {
                        await enviarSeguro(destino, { text: '📭 O bot não está em nenhum grupo no momento.' });
                        return;
                    }
                    const linhasG = listaG.map((g, i) => {
                        const mut = segG.gruposMutados.includes(g.id);
                        const st = mut ? '🔇 *FILTRO SELETIVO ATIVO*' : '🟢 *Tudo Liberado*';
                        return `*${i + 1}.* *${g.nome}* — ${st}\n   🆔 \`${g.id}\``;
                    });
                    await enviarSeguro(destino, {
                        text: `📋🏘️ *GRUPOS DO BOT (${listaG.length})*\n\n${linhasG.join('\n\n')}\n\n━━━━━━━━━━━━━━━\n• *!mutargrupo <nº ou id>* — Ativa o filtro seletivo nesse grupo\n• *!desmutargrupo <nº ou id>* — Libera tudo de volta`
                    });
                } catch (eG) {
                    await enviarSeguro(destino, { text: '❌ Erro ao listar grupos: ' + eG.message });
                }
                return;
            }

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
                    .map(([chave, val]) => [chave, lerRegistroAdv(val)])
                    .filter(([chave, reg]) => chave.startsWith(prefixo) && reg.qtd > 0);

                if (entradas.length === 0) {
                    await enviarSeguro(chatId, { text: '✅ *Nenhuma advertência ativa no momento!* Ficha limpa.' });
                    return;
                }

                let metaCache = null;
                try {
                    if (sockGlobal && grupoAlvo.endsWith('@g.us')) {
                        metaCache = await sockGlobal.groupMetadata(grupoAlvo);
                    }
                } catch (e) {}

                let listaTxt = `⚠️ *LISTA DE ADVERTÊNCIAS ATIVAS* ⚠️\n\n`;
                let atualizouNome = false;
                for (let i = 0; i < entradas.length; i++) {
                    const [chave, reg] = entradas[i];
                    const userJid = normalizarJid(chave.slice(prefixo.length));
                    const { ids: todosIds, nome: nomeMeta } = await resolverUsuarioCompleto(userJid, grupoAlvo, metaCache);
                    const nomeExib = reg.nome || obterNomeUsuario(userJid, todosIds, nomeMeta);
                    if (!reg.nome && nomeExib) {
                        seg.advertencias[chave] = { qtd: reg.qtd, nome: nomeExib, motivos: reg.motivos };
                        atualizouNome = true;
                    }
                    const rotulo = formatarRotuloSemMarcacao(userJid, nomeExib, todosIds);
                    const motivosTxt = reg.motivos.length > 0
                        ? reg.motivos.map((m, idx) => reg.motivos.length > 1 ? `${idx + 1}) ${m}` : m).join(' | ')
                        : 'Sem motivo registrado';
                    listaTxt += `${i + 1}. ${rotulo} — *${reg.qtd}/3* advertência(s)\n   📌 *Motivo:* ${motivosTxt}\n`;
                }
                if (atualizouNome) salvarSeguranca(seg);
                listaTxt += `\n_Para remover sem marcar, responda a mensagem ou use !tiraradv <nº da lista> (ex: !tiraradv 1)._`;
                await enviarSeguro(chatId, { text: listaTxt });
                return;
            }

            if (ehGrupo && (cmd.startsWith('!adv') || cmd.startsWith('!duplo') || cmd.startsWith('!tiraradv'))) {
                const contextInfo = extrairContextInfo(msg);
                const grupoAlvo = resolverGrupoModeracao(chatId);
                let alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;

                if (cmd.startsWith('!tiraradv')) {
                    const seg = lerSeguranca();
                    const prefixo = `${grupoAlvo}_`;
                    const argSemCmd = texto.replace(/^!tiraradv\s*/i, '').trim();

                    if (!alvoId) {
                        const numDigitado = argSemCmd.match(/\d{10,15}/)?.[0];
                        if (numDigitado) {
                            alvoId = `${numDigitado}@s.whatsapp.net`;
                        } else {
                            const idxMatch = argSemCmd.match(/^\d{1,3}\b/)?.[0];
                            if (idxMatch) {
                                const idx = parseInt(idxMatch, 10) - 1;
                                const entradasAtivas = Object.entries(seg.advertencias)
                                    .filter(([chave, val]) => chave.startsWith(prefixo) && lerRegistroAdv(val).qtd > 0);
                                if (entradasAtivas[idx]) {
                                    alvoId = entradasAtivas[idx][0].slice(prefixo.length);
                                }
                            }
                        }
                    }

                    if (!alvoId) {
                        await enviarSeguro(chatId, { text: '⚠️ Responda a mensagem da pessoa, informe o número ou use o índice do `!advs` (ex: `!tiraradv 1`).' });
                        return;
                    }

                    const alvoNorm = normalizarJid(alvoId);
                    const todosIds = await resolverIdsUsuario(alvoNorm, grupoAlvo);
                    const numsAlvo = todosIds.map(id => extrairNumeroLimpo(id)).filter(Boolean);

                    const chavesEncontradas = Object.keys(seg.advertencias).filter(k => {
                        if (!k.startsWith(prefixo)) return false;
                        const resto = normalizarJid(k.slice(prefixo.length));
                        const restoNum = extrairNumeroLimpo(resto);
                        return todosIds.includes(resto) || (restoNum && numsAlvo.includes(restoNum));
                    });

                    const zerarTudo = /\b(tudo|all|zerar)\b/i.test(cmd);
                    let restante = 0;
                    let nomeSalvo = '';

                    if (chavesEncontradas.length > 0) {
                        const chavePrincipal = chavesEncontradas[0];
                        let atual = 0;
                        let motivosAcumulados = [];

                        for (const k of chavesEncontradas) {
                            const reg = lerRegistroAdv(seg.advertencias[k]);
                            atual += reg.qtd;
                            motivosAcumulados.push(...reg.motivos);
                            if (!nomeSalvo && reg.nome) nomeSalvo = reg.nome;
                            delete seg.advertencias[k];
                        }

                        restante = zerarTudo ? 0 : Math.max(0, atual - 1);
                        if (!zerarTudo && motivosAcumulados.length > 0) {
                            motivosAcumulados.pop();
                        }

                        if (restante > 0) {
                            seg.advertencias[chavePrincipal] = {
                                qtd: restante,
                                nome: nomeSalvo || '',
                                motivos: motivosAcumulados
                            };
                        }
                        salvarSeguranca(seg);
                    }

                    const rotulo = formatarRotuloSemMarcacao(alvoNorm, nomeSalvo || obterNomeUsuario(alvoNorm, todosIds), todosIds);
                    await enviarSeguro(chatId, {
                        text: restante === 0
                            ? `✅ Advertência removida de ${rotulo}. Ficha limpa (*0/3*) e removido de \`!advs\`.`
                            : `✅ 1 advertência removida de ${rotulo}. Agora possui *${restante}/3*.`
                    });
                    return;
                }

                if (!alvoId) {
                    const numDigitado = texto.replace(/^!(adv2|duplo|adv)\s*/i, '').match(/\d{10,15}/)?.[0];
                    if (numDigitado) alvoId = `${numDigitado}@s.whatsapp.net`;
                }

                if (!alvoId) {
                    await enviarSeguro(chatId, { text: '⚠️ Responda a mensagem da pessoa (ou informe o número) para usar `!adv` ou `!adv2`.' });
                    return;
                }

                if (cmd.startsWith('!adv2') || cmd.startsWith('!duplo')) {
                    const motivo = texto.replace(/^!(adv2|duplo)\s*/i, '').replace(/@\d+/g, '').trim() || 'Infração grave (dupla advertência)';
                    await aplicarAdvertencia(grupoAlvo, alvoId, motivo, chatId, 2);
                    return;
                }

                const motivo = texto.replace(/^!adv\s*/i, '').replace(/@\d+/g, '').trim() || 'Quebra das regras do grupo';
                await aplicarAdvertencia(grupoAlvo, alvoId, motivo, chatId, 1);
                return;
            }

            if (ehGrupo && cmd.startsWith('!desclassificar')) {
                const contextInfo = extrairContextInfo(msg);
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
                salvarDados(dados, true);
                const numLimpo = alvoId.split('@')[0];
                await enviarSeguro(chatId, {
                    text: `🚫 @${numLimpo} foi *desclassificado* do sorteio atual.`,
                    mentions: [alvoId]
                });
                return;
            }

            if (ehGrupo && (cmd.startsWith('!blacklist') || cmd.startsWith('!bl'))) {
                const seg = lerSeguranca();
                const partes = cmd.split(/\s+/);
                const sub = partes[1] || '';
                const contextInfo = extrairContextInfo(msg);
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
                    const dados = lerDados();
                    dados.participantes = dados.participantes.filter(p => p.id !== alvoId);
                    salvarDados(dados, true);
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

            if (cmd.startsWith('!resetconquistas')) {
                const partes = cmd.split(/\s+/);
                const sub = partes[1] || '';
                if (sub === 'all' || sub === 'tudo') {
                    salvarConquistas({ usuarios: {}, dias: {} }, true);
                    await enviarSeguro(destino, { text: '🧹 *Conquistas de TODOS zeradas!*' });
                    return;
                }
                const contextInfo = extrairContextInfo(msg);
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                if (!alvoId) {
                    await enviarSeguro(destino, { text: '⚠️ Use: *!resetconquistas @pessoa* ou *!resetconquistas all*.' });
                    return;
                }
                const c = lerConquistas();
                if (c.usuarios[alvoId]) {
                    delete c.usuarios[alvoId];
                    salvarConquistas(c, true);
                    await enviarSeguro(destino, { text: `🧹 Conquistas de @${alvoId.split('@')[0]} zeradas.`, mentions: [alvoId] });
                } else {
                    await enviarSeguro(destino, { text: 'ℹ️ Esse membro não tem conquistas.' });
                }
                return;
            }

            if (ehGrupo && (cmd.startsWith('!forcar2x') || cmd.startsWith('!forcar3x') || cmd.startsWith('!forcar1x'))) {
                const contextInfo = extrairContextInfo(msg);
                const alvoId = contextInfo?.mentionedJid?.[0] || contextInfo?.participant;
                if (!alvoId) {
                    await enviarSeguro(chatId, { text: '⚠️ Marque @pessoa ou responda a mensagem: *!forcar2x @pessoa*.' });
                    return;
                }
                const pesoForcado = cmd.startsWith('!forcar3x') ? 3 : (cmd.startsWith('!forcar2x') ? 2 : 1);
                const dados = lerDados();
                const rk = lerRanking();
                if (!dados.grupoId) dados.grupoId = chatId;
                const existente = dados.participantes.find(p => p.id === alvoId);
                if (existente) {
                    existente.forcado = true;
                    existente.pesoForcado = pesoForcado;
                } else {
                    const nomeAlvo = rk.usuarios?.[alvoId]?.nome || `@${alvoId.split('@')[0]}`;
                    dados.participantes.push({
                        id: alvoId,
                        nome: nomeAlvo,
                        mensagens: 1,
                        forcado: true,
                        pesoForcado
                    });
                }
                salvarDados(dados, true);
                const numLimpo = alvoId.split('@')[0];
                await enviarSeguro(chatId, {
                    text: `🎯 @${numLimpo} *forçado com peso ${pesoForcado}x* no sorteio atual! _(mesmo sem falar)_`,
                    mentions: [alvoId]
                });
                return;
            }

            if (ehGrupo && cmd.startsWith('!removerforcado')) {
                const contextInfo = extrairContextInfo(msg);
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
                salvarDados(dados, true);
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

            if (cmd.startsWith('!backup')) {
                const partes = cmd.split(/\s+/);
                const sub = partes[1] || '';
                const alvo = partes[2] || '';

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

                if (sub === 'salvar' || sub === 'save') {
                    const ts = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(/[-: ]/g, '').slice(0, 15);
                    const nome = `index.js.bak.${ts}`;
                    fs.copyFileSync('index.js', nome);
                    await enviarSeguro(destino, { text: `✅ Backup criado: \`${nome}\`` });
                    return;
                }

                if (sub === 'limpar' || sub === 'clean') {
                    const files = fs.readdirSync('.').filter(f => f.startsWith('index.js.bak.')).sort().reverse();
                    const remover = files.slice(5);
                    remover.forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
                    await enviarSeguro(destino, { text: `🧹 ${remover.length} backup(s) antigo(s) removido(s). Mantidos os 5 mais recentes.` });
                    return;
                }

                if (sub === 'ultimo' || sub === 'last' || sub === 'restore' || sub === 'restaurar' || /^\d/.test(sub)) {
                    let arquivo = null;
                    if (sub === 'ultimo' || sub === 'last') {
                        const files = fs.readdirSync('.').filter(f => f.startsWith('index.js.bak.')).sort().reverse();
                        arquivo = files[0];
                    } else if (sub === 'restore' || sub === 'restaurar') {
                        if (!alvo) { await enviarSeguro(destino, { text: '⚠️ Use: *!backup restore <timestamp>* ou *!backup ultimo*.' }); return; }
                        arquivo = 'index.js.bak.' + alvo;
                    } else {
                        arquivo = 'index.js.bak.' + sub;
                    }

                    if (!arquivo || !/^index\.js\.bak\.[a-zA-Z0-9._-]+$/.test(arquivo) || !fs.existsSync(arquivo)) {
                        await enviarSeguro(destino, { text: `⚠️ Backup não encontrado ou inválido: \`${arquivo || '(nenhum)'}\`` });
                        return;
                    }

                    const ok = await new Promise((resolve) => {
                        execFile('node', ['--check', arquivo], (err) => resolve(!err));
                    });
                    if (!ok) {
                        await enviarSeguro(destino, { text: `⚠️ O backup \`${arquivo}\` tem erro de sintaxe. Não vou restaurar.` });
                        return;
                    }

                    const tsAtual = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(/[-: ]/g, '').slice(0, 15);
                    fs.copyFileSync('index.js', `index.js.bak.${tsAtual}`);
                    fs.copyFileSync(arquivo, 'index.js');

                    flushTudo();
                    await enviarSeguro(destino, { text: `✅ Backup restaurado: \`${arquivo}\`\n♻️ Reiniciando o bot...` });
                    setTimeout(() => process.exit(0), 1500);
                    return;
                }

                await enviarSeguro(destino, { text: '⚠️ Use: *!backup* (lista), *!backup ultimo*, *!backup <timestamp>*, *!backup salvar*, *!backup limpar*.' });
                return;
            }

            if (cmd === '!rankingteste') {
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

            if (cmd.startsWith('!addmsgs ') || cmd.startsWith('!darmsgs ') || cmd.startsWith('!tirarmsgs ') || cmd.startsWith('!removermsgs ') || cmd.startsWith('!setmsgs ')) {
                const ctxMs = extrairContextInfo(msg);
                const rawMs = ctxMs?.mentionedJid?.[0] || ctxMs?.participant;
                const numMsStr = texto.trim().split(/\s+/).slice(1).find(p => /^\d+$/.test(p));
                const qtdMs = numMsStr ? parseInt(numMsStr, 10) : -1;

                if (!rawMs || qtdMs < 0) {
                    await enviarSeguro(destino, {
                        text: '📊 *COMO AJUSTAR MENSAGENS (ADMIN):*\n• *!addmsgs @pessoa 2067* — Adiciona mensagens\n• *!tirarmsgs @pessoa 500* — Remove mensagens\n• *!setmsgs @pessoa 2067* — Define valor exato'
                    });
                    return;
                }

                const alvoMs = await resolverJidReal(sock, chatId, rawMs).catch(() => rawMs);
                const rkMs = lerRanking();
                if (!rkMs.usuarios) rkMs.usuarios = {};
                if (!rkMs.historico) rkMs.historico = {};
                const nomeAlvoMs = rkMs.usuarios[alvoMs]?.nome || obterNomeUsuario(alvoMs) || alvoMs.split('@')[0];
                if (!rkMs.usuarios[alvoMs]) rkMs.usuarios[alvoMs] = { id: alvoMs, nome: nomeAlvoMs, mensagens: 0 };

                const isAdd = cmd.startsWith('!addmsgs ') || cmd.startsWith('!darmsgs ');
                const isSub = cmd.startsWith('!tirarmsgs ') || cmd.startsWith('!removermsgs ');

                const semAtual = Number(rkMs.usuarios[alvoMs].mensagens || 0);
                const histAtual = Number(rkMs.historico[alvoMs] || semAtual);

                let novoSem = semAtual;
                let novoHist = histAtual;
                if (isAdd) {
                    novoSem = semAtual + qtdMs;
                    novoHist = histAtual + qtdMs;
                } else if (isSub) {
                    novoSem = Math.max(0, semAtual - qtdMs);
                    novoHist = Math.max(0, histAtual - qtdMs);
                } else {
                    novoSem = qtdMs;
                    novoHist = qtdMs;
                }

                rkMs.usuarios[alvoMs].mensagens = novoSem;
                rkMs.historico[alvoMs] = novoHist;
                salvarRanking(rkMs, true);

                // Atualiza também no xp.json para refletir no !level e !perfil
                try {
                    const xpFile = './xp.json';
                    const xpObj = fs.existsSync(xpFile) ? JSON.parse(fs.readFileSync(xpFile, 'utf8')) : { usuarios: {} };
                    if (!xpObj.usuarios) xpObj.usuarios = {};
                    if (!xpObj.usuarios[alvoMs]) xpObj.usuarios[alvoMs] = { id: alvoMs, nome: nomeAlvoMs, xpSemana: 0, xpTotal: 0, msgsTotal: 0, mensagensSemana: 0 };
                    xpObj.usuarios[alvoMs].mensagensSemana = novoSem;
                    xpObj.usuarios[alvoMs].msgsTotal = Math.max(novoHist, isAdd ? Number(xpObj.usuarios[alvoMs].msgsTotal || 0) + qtdMs : novoHist);
                    fs.writeFileSync(xpFile, JSON.stringify(xpObj, null, 2));
                } catch (_) {}

                // Entrega conquistas de marco de mensagens se atingiu
                try {
                    const cMs = lerConquistas();
                    const novMs = [];
                    if (novoHist >= 1 && darConquista(cMs, alvoMs, 'primeira_msg')) novMs.push('primeira_msg');
                    if (novoHist >= 100 && darConquista(cMs, alvoMs, '100_msgs')) novMs.push('100_msgs');
                    if (novoHist >= 500 && darConquista(cMs, alvoMs, '500_msgs')) novMs.push('500_msgs');
                    if (novoHist >= 1000 && darConquista(cMs, alvoMs, '1000_msgs')) novMs.push('1000_msgs');
                    if (novoHist >= 2000 && darConquista(cMs, alvoMs, 'tagarela_2000')) novMs.push('tagarela_2000');
                    if (novMs.length > 0) {
                        salvarConquistas(cMs, true);
                        await notificarNovasConquistas(chatId, alvoMs, novMs);
                    }
                } catch (_) {}

                await enviarSeguro(chatId, {
                    text: [
                        '📊✅ *MENSAGENS AJUSTADAS PELO ADMIN!*',
                        `👤 *Membro:* @${alvoMs.split('@')[0]}`,
                        `💬 *Ranking Semanal:* *${novoSem} msgs*`,
                        `📈 *Total Acumulado:* *${novoHist} msgs*`
                    ].join('\n'),
                    mentions: [alvoMs]
                });
                return;
            }

            if (cmd === '!dariza' || cmd.startsWith('!dariza ')) {
                const ctxIz = extrairContextInfo(msg);
                const rawIz = ctxIz?.mentionedJid?.[0] || ctxIz?.participant;
                if (!rawIz) {
                    await enviarSeguro(destino, { text: '👑🐻 Use: *!dariza @Iza* (ou responda uma mensagem dela) para entregar a conquista exclusiva *Sobrevivente do Modo 50/20 (681)*!' });
                    return;
                }
                const alvoIz = await resolverJidReal(sock, chatId, rawIz).catch(() => rawIz);
                const cIz = lerConquistas();
                darConquista(cIz, alvoIz, 'iza_681_lenda');
                darConquista(cIz, alvoIz, 'fnaf_infinito');
                darConquista(cIz, alvoIz, 'fnaf_inf_top3');
                darConquista(cIz, alvoIz, 'fnaf_inf_top1');
                darConquista(cIz, alvoIz, 'fnaf_100_acertos');
                salvarConquistas(cIz, true);

                try {
                    const recFile = './fnaf-recordes.json';
                    const recObj = fs.existsSync(recFile) ? JSON.parse(fs.readFileSync(recFile, 'utf8')) : {};
                    recObj[alvoIz] = {
                        id: alvoIz,
                        nome: 'Iza (Sobrevivente 50/20)',
                        recorde: 681,
                        totalAcertos: Math.max(681, Number(recObj[alvoIz]?.totalAcertos || 0)),
                        partidas: Math.max(1, Number(recObj[alvoIz]?.partidas || 0)),
                        vitorias: Math.max(1, Number(recObj[alvoIz]?.vitorias || 0)),
                        em: Date.now()
                    };
                    fs.writeFileSync(recFile, JSON.stringify(recObj, null, 2));
                } catch (_) {}

                await enviarSeguro(chatId, {
                    text: [
                        '👑🐻🚨 *CONQUISTA MÍTICA ÚNICA DESBLOQUEADA!* 🚨🐻👑',
                        '━━━━━━━━━━━━━━━━━━━━━━',
                        `🏆 *Portadora:* @${alvoIz.split('@')[0]}`,
                        '🎖️ *Conquista:* *Sobrevivente do Modo 50/20 (681)*',
                        '📼 *Feito Histórico:* *681 perguntas sobrevividas no Modo Infinito*',
                        '',
                        '✨ *PASSIVAS MÍTICAS ATIVADAS PARA SEMPRE:*',
                        '• 💬 *2x Mensagens* permanentes no Ranking!',
                        '• 🪙 *2x GuriCoins* permanentes!',
                        '• 👑🐻 *Título Dourado Exclusivo* no *!perfil*!'
                    ].join('\n'),
                    mentions: [alvoIz]
                });
                return;
            }

            if (cmd === '!tirarconquista' || cmd.startsWith('!tirarconquista ') || cmd === '!removerconquista' || cmd.startsWith('!removerconquista ')) {
                const ctxTc = extrairContextInfo(msg);
                const rawAlvoTc = ctxTc?.mentionedJid?.[0] || ctxTc?.participant;
                const partesTc = texto.trim().split(/\s+/).slice(1).filter(p => !p.startsWith('@'));
                const buscaTc = (partesTc.join(' ') || '').toLowerCase().trim();
                if (!rawAlvoTc || !buscaTc) {
                    await enviarSeguro(destino, { text: '🗑️ Use: *!tirarconquista @pessoa <id_ou_numero>* (veja os números em *!darconquista*).' });
                    return;
                }
                const numTc = parseInt(buscaTc, 10);
                const conqTc = (!isNaN(numTc) && String(numTc) === buscaTc && CONQUISTAS[numTc - 1])
                    ? CONQUISTAS[numTc - 1]
                    : CONQUISTAS.find(k => k.id.toLowerCase() === buscaTc || k.nome.toLowerCase().includes(buscaTc));
                if (!conqTc) {
                    await enviarSeguro(destino, { text: `⚠️ Conquista "${buscaTc}" não encontrada.` });
                    return;
                }
                const alvoTc = await resolverJidReal(sock, chatId, rawAlvoTc).catch(() => rawAlvoTc);
                const cTc = lerConquistas();
                if (cTc.usuarios?.[alvoTc]?.conquistas) {
                    cTc.usuarios[alvoTc].conquistas = cTc.usuarios[alvoTc].conquistas.filter(id => id !== conqTc.id);
                    salvarConquistas(cTc, true);
                }
                await enviarSeguro(destino, { text: `🗑️ Conquista *${conqTc.nome}* removida de @${alvoTc.split('@')[0]}.`, mentions: [alvoTc] });
                return;
            }

            if (cmd === '!darconquista' || cmd.startsWith('!darconquista ')) {
                const ctxDc = extrairContextInfo(msg);
                const rawAlvoDc = ctxDc?.mentionedJid?.[0] || ctxDc?.participant;
                const partesDc = texto.trim().split(/\s+/).slice(1).filter(p => !p.startsWith('@'));
                const buscaDc = (partesDc.join(' ') || '').toLowerCase().trim();

                if (!rawAlvoDc || !buscaDc) {
                    const _diaAtualConq = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
                    const listaConqAtivas = CONQUISTAS.filter(k => !k.desativada);
                    const listaIds = listaConqAtivas.map((k, i) => `${i + 1}. *${k.id}* — ${k.nome}`).join('\n');
                    await enviarSeguro(destino, {
                        text: `🏆 *DAR CONQUISTA MANUAL*\nUse: *!darconquista @pessoa <id_ou_numero>* _(ou responda a msg)_\n\n${listaIds}`
                    });
                    return;
                }

                let conqAchada = null;
                const numIdx = parseInt(buscaDc, 10);
                const _diaAtualDc = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
                const ativasDc = CONQUISTAS.filter(k => k.id !== 'natal_guri_2026' || _diaAtualDc === '2026-12-25');
                if (!isNaN(numIdx) && String(numIdx) === buscaDc && ativasDc[numIdx - 1]) {
                    conqAchada = ativasDc[numIdx - 1];
                } else {
                    conqAchada = ativasDc.find(k => k.id.toLowerCase() === buscaDc || k.nome.toLowerCase().includes(buscaDc));
                }

                if (!conqAchada) {
                    await enviarSeguro(destino, { text: `⚠️ Conquista "${buscaDc}" não encontrada. Mande *!darconquista* para ver os IDs.` });
                    return;
                }

                const alvoDc = await resolverJidReal(sock, chatId, rawAlvoDc).catch(() => rawAlvoDc);
                const cDc = lerConquistas();
                const deu = darConquista(cDc, alvoDc, conqAchada.id);
                salvarConquistas(cDc, true);
                if (deu) {
                    await notificarNovasConquistas(chatId, alvoDc, [conqAchada.id]);
                    registrarLog('CONQUISTA', `Admin deu ${conqAchada.id} manualmente para ${alvoDc}`);
                } else {
                    await enviarSeguro(destino, { text: `ℹ️ Essa pessoa já possui a conquista *${conqAchada.nome}*.` });
                }
                return;
            }

            if (ehGrupo && (cmd === '!ultimoato' || cmd === '!ultimo_ato')) {
                const rkUa = lerRanking();
                if (rkUa.rankingsFechados) {
                    await enviarSeguro(chatId, { text: '⚠️ Os rankings estão fechados! Use *!abrirrankings* primeiro antes de iniciar o Último Ato.' });
                    return;
                }
                const dadosUa = lerDados();
                if (dadosUa.ultimoAtoAte && Date.now() < dadosUa.ultimoAtoAte) {
                    const restUa = Math.ceil((dadosUa.ultimoAtoAte - Date.now()) / 1000);
                    await enviarSeguro(chatId, { text: `🔥 O *Último Ato* já está ativo (restam *${restUa}s*)! Use *!fecharultimoato* para encerrar.` });
                    return;
                }
                limparTimerUltimoAto();
                dadosUa.ultimoAtoAte = Date.now() + 3 * 60 * 1000;
                dadosUa.ultimoAtoGrupoId = chatId;
                if (!dadosUa.grupoId) dadosUa.grupoId = chatId;
                if (!rkUa.grupoId) { rkUa.grupoId = chatId; salvarRanking(rkUa, true); }
                salvarDados(dadosUa, true);

                timerUltimoAto = setTimeout(() => {
                    finalizarUltimoAto(false).catch(e => registrarLog('ERRO', 'Timer ultimoato: ' + e.message));
                }, 3 * 60 * 1000);
                if (timerUltimoAto.unref) timerUltimoAto.unref();

                await enviarSeguro(chatId, {
                    text: '🔥⚡ *ÚLTIMO ATO INICIADO — 3 MINUTOS DE CAOS!* ⚡🔥\n\nDurante os próximos *3 minutos*:\n• 💬 *Spam liberado* (sem anti-flood!)\n• 🎨 *Figurinhas estão contando!*\n• ✨ *2x Mensagens* em tudo!\n• 📊 *Não polui o !insights*\n\n_Valendo AGORA! (Admin fecha antes com !fecharultimoato)_'
                });
                registrarLog('EVENTO', `Ultimo Ato (3 min) iniciado em ${chatId}`);
                return;
            }

            if (cmd === '!fecharultimoato' || cmd === '!fimultimoato' || cmd === '!pararultimoato') {
                const fechou = await finalizarUltimoAto(true);
                if (!fechou) {
                    await enviarSeguro(destino, { text: 'ℹ️ O Último Ato não está ativo no momento.' });
                }
                return;
            }

            if (cmd === '!fecharrankings' || cmd === '!fecharranking' || cmd === '!fechartodoranking') {
                const rkFr = lerRanking();
                rkFr.rankingsFechados = true;
                salvarRanking(rkFr, true);
                const dFr = lerDados();
                if (dFr.ultimoAtoAte) {
                    limparTimerUltimoAto();
                    dFr.ultimoAtoAte = 0;
                    dFr.ultimoAtoGrupoId = '';
                    salvarDados(dFr, true);
                }
                try { flushCachesPendentes(); } catch (_) {}
                await enviarSeguro(destino, {
                    text: '🔒 *O RANKING DE MENSAGENS FOI FECHADOS!* 🔒\n\nA contagem do ranking está *100% encerrada*.\n_Mensagens enviadas a partir de agora não contam mais nada! (Use !abrirrankings para reabrir)_'
                });
                registrarLog('RANKING', 'Rankings fechados pelo admin');
                return;
            }

            if (cmd === '!abrirrankings' || cmd === '!abrirranking') {
                const rkAr = lerRanking();
                rkAr.rankingsFechados = false;
                if (ehGrupo && !rkAr.grupoId) rkAr.grupoId = chatId;
                salvarRanking(rkAr, true);
                await enviarSeguro(destino, {
                    text: '🟢 *O RANKING DE MENSAGENS FOI REABERTOS!* 🟢\n\nA contagem do ranking voltou a valer normalmente!'
                });
                registrarLog('RANKING', 'Rankings reabertos pelo admin');
                return;
            }

            if (cmd === '!resetrankings' || cmd === '!zerarrankings' || cmd === '!resetranking') {
                const rkRr = lerRanking();
                rkRr.usuarios = {};
                rkRr.rankingsFechados = false;
                salvarRanking(rkRr, true);
                iniciarSemana(lerRanking);
                await enviarSeguro(destino, {
                    text: '🧹 *O RANKING DE MENSAGENS FOI RESETADOS!*\n\nPlacar semanal e sub-rankings zerados (e abertos!).'
                });
                registrarLog('RANKING', 'Reset manual dos dois rankings executado');
                return;
            }

            if (cmd === '!darconquista' || cmd.startsWith('!darconquista ')) {
                const ctxDc = extrairContextInfo(msg);
                const rawAlvoDc = ctxDc?.mentionedJid?.[0] || ctxDc?.participant;
                const partesDc = texto.trim().split(/\s+/).slice(1).filter(p => !p.startsWith('@'));
                const buscaDc = (partesDc.join(' ') || '').toLowerCase().trim();

                if (!rawAlvoDc || !buscaDc) {
                    const listaIds = CONQUISTAS.map((k, i) => `${i + 1}. *${k.id}* — ${k.nome}`).join('\n');
                    await enviarSeguro(destino, {
                        text: `🏆 *DAR CONQUISTA MANUAL*\nUse: *!darconquista @pessoa <id_ou_numero>* _(ou responda a msg)_\n\n${listaIds}`
                    });
                    return;
                }

                let conqAchada = null;
                const numIdx = parseInt(buscaDc, 10);
                if (!isNaN(numIdx) && String(numIdx) === buscaDc && CONQUISTAS[numIdx - 1]) {
                    conqAchada = CONQUISTAS[numIdx - 1];
                } else {
                    conqAchada = CONQUISTAS.find(k => k.id.toLowerCase() === buscaDc || k.nome.toLowerCase().includes(buscaDc));
                }

                if (!conqAchada) {
                    await enviarSeguro(destino, { text: `⚠️ Conquista "${buscaDc}" não encontrada. Mande *!darconquista* para ver os IDs.` });
                    return;
                }

                const alvoDc = await resolverJidReal(sock, chatId, rawAlvoDc).catch(() => rawAlvoDc);
                const cDc = lerConquistas();
                const deu = darConquista(cDc, alvoDc, conqAchada.id);
                salvarConquistas(cDc, true);
                if (deu) {
                    await notificarNovasConquistas(chatId, alvoDc, [conqAchada.id]);
                    registrarLog('CONQUISTA', `Admin deu ${conqAchada.id} manualmente para ${alvoDc}`);
                } else {
                    await enviarSeguro(destino, { text: `ℹ️ Essa pessoa já possui a conquista *${conqAchada.nome}*.` });
                }
                return;
            }

            if (cmd === '!setgruporanking' || cmd.startsWith('!setgruporanking ')) {
                const argRk = texto.trim().split(/\s+/).slice(1).join(' ').trim();
                const dRk = lerDados();
                if (argRk.toLowerCase() === 'desativar' || argRk.toLowerCase() === 'remover' || argRk.toLowerCase() === 'padrao') {
                    delete dRk.grupoRankingExtraId;
                    salvarDados(dRk, true);
                    await enviarSeguro(destino, { text: '✅ Envio espelhado do ranking no grupo secundário desativado!' });
                    return;
                }
                let alvoRkG = '';
                if (argRk.includes('@g.us')) alvoRkG = argRk;
                else if (/^\d+$/.test(argRk)) {
                    const gm = await sock.groupFetchAllParticipating();
                    const esc = Object.values(gm || {})[parseInt(argRk, 10) - 1];
                    if (esc) alvoRkG = esc.id;
                } else if (ehGrupo) alvoRkG = chatId;
                if (!alvoRkG) {
                    await enviarSeguro(destino, { text: '⚠️ Mande *!setgruporanking* dentro do outro chat, ou use *!setgruporanking <nº>* (veja em *!grupos*).' });
                    return;
                }
                dRk.grupoRankingExtraId = alvoRkG;
                salvarDados(dRk, true);
                let nomeRkG = alvoRkG;
                try { const m = await sock.groupMetadata(alvoRkG); if (m?.subject) nomeRkG = m.subject; } catch (_) {}
                await enviarSeguro(destino, { text: `✅ *📊 ESPELHO DO RANKING ATIVADO!*\nAs mensagens continuam contando no grupo principal, mas o *ranking de hora em hora* e as *mudanças de posição* agora também serão enviados em:\n📌 *${nomeRkG}*` });
                return;
            }

            if (cmd === '!setgrupopato' || cmd.startsWith('!setgrupopato ') || cmd === '!setgruporesenha' || cmd.startsWith('!setgruporesenha ')) {
                const ehPatoCmd = cmd.startsWith('!setgrupopato');
                const argG = texto.trim().split(/\s+/).slice(1).join(' ').trim();
                const dSet = lerDados();
                if (argG.toLowerCase() === 'padrao' || argG.toLowerCase() === 'reset') {
                    if (ehPatoCmd) delete dSet.grupoPatoId;
                    else delete dSet.grupoResenhaId;
                    salvarDados(dSet, true);
                    await enviarSeguro(destino, { text: `✅ *${ehPatoCmd ? 'Pega o Pato' : 'Modo Resenha'}* voltou para o grupo principal padrão!` });
                    return;
                }
                let novoChatAlvo = '';
                if (argG.includes('@g.us')) {
                    novoChatAlvo = argG;
                } else if (/^\d+$/.test(argG)) {
                    const gruposMapa = await sock.groupFetchAllParticipating();
                    const listaG = Object.values(gruposMapa || {});
                    const esc = listaG[parseInt(argG, 10) - 1];
                    if (esc) novoChatAlvo = esc.id;
                } else if (ehGrupo) {
                    novoChatAlvo = chatId;
                }
                if (!novoChatAlvo) {
                    await enviarSeguro(destino, { text: `⚠️ Mande *${ehPatoCmd ? '!setgrupopato' : '!setgruporesenha'}* dentro do chat desejado, ou passe o número da lista de *!grupos* (ex: *${ehPatoCmd ? '!setgrupopato 2' : '!setgruporesenha 2'}*).` });
                    return;
                }
                if (ehPatoCmd) dSet.grupoPatoId = novoChatAlvo;
                else dSet.grupoResenhaId = novoChatAlvo;
                salvarDados(dSet, true);
                let nomeNovoChat = novoChatAlvo;
                try { const mG = await sock.groupMetadata(novoChatAlvo); if (mG?.subject) nomeNovoChat = mG.subject; } catch (_) {}
                await enviarSeguro(destino, {
                    text: `✅ *${ehPatoCmd ? '🦆 PEGA O PATO' : '🔥 MODO RESENHA'}* transferido para:\n📌 *${nomeNovoChat}* (${novoChatAlvo})\n\n_(Use *${ehPatoCmd ? '!setgrupopato padrao' : '!setgruporesenha padrao'}* para voltar ao principal)_ `
                });
                return;
            }

            if (cmd === '!ultimoato' || cmd.startsWith('!ultimoato ') || cmd === '!ultimo_ato') {
                const rkUa = lerRanking();
                if (rkUa.rankingsFechados) {
                    await enviarSeguro(destino, { text: '⚠️ Os rankings estão fechados! Use *!abrirrankings* primeiro antes de iniciar o Último Ato.' });
                    return;
                }
                const dadosUa = lerDados();
                if (dadosUa.ultimoAtoAte && Date.now() < dadosUa.ultimoAtoAte) {
                    const restUa = Math.ceil((dadosUa.ultimoAtoAte - Date.now()) / 1000);
                    await enviarSeguro(destino, { text: `🔥 O *Último Ato* já está ativo (restam *${restUa}s*)! Use *!fecharultimoato* para encerrar.` });
                    return;
                }
                const partesUa = texto.trim().split(/\s+/).slice(1);
                const argChatUa = partesUa.find(p => p.includes('@g.us'));
                const forcarAqui = partesUa.some(p => p.toLowerCase() === 'aqui');
                const chatAlvoUa = argChatUa || (ehGrupo ? chatId : '');

                if (!chatAlvoUa) {
                    await enviarSeguro(destino, { text: '⚠️ Mande *!ultimoato* dentro do grupinho do Último Ato, ou use *!ultimoato <chatId@g.us>* (veja os IDs com *!grupos*).' });
                    return;
                }
                if (rkUa.grupoId && chatAlvoUa === rkUa.grupoId && !forcarAqui) {
                    await enviarSeguro(destino, {
                        text: '🛡️ *Proteção do chat geral!* Esse é o grupo principal.\n👉 Crie/entre no grupinho separado e mande *!ultimoato* lá dentro (ou mande *!ultimoato <chatId@g.us>* daqui).\n_(Se quiser mesmo liberar caos no geral, mande *!ultimoato aqui*)_'
                    });
                    return;
                }

                limparTimerUltimoAto();
                dadosUa.ultimoAtoAte = Date.now() + 3 * 60 * 1000;
                dadosUa.ultimoAtoGrupoId = chatAlvoUa;
                if (!dadosUa.grupoId && rkUa.grupoId) dadosUa.grupoId = rkUa.grupoId;
                salvarDados(dadosUa, true);

                timerUltimoAto = setTimeout(() => {
                    finalizarUltimoAto(false).catch(e => registrarLog('ERRO', 'Timer ultimoato: ' + e.message));
                }, 3 * 60 * 1000);
                if (timerUltimoAto.unref) timerUltimoAto.unref();

                await enviarSeguro(chatAlvoUa, {
                    text: '🔥⚡ *ÚLTIMO ATO INICIADO — 3 MINUTOS DE CAOS!* ⚡🔥\n\nDurante os próximos *3 minutos* aqui neste grupo:\n• 💬 *Spam liberado* (sem anti-flood!)\n• 🎨 *Figurinhas estão contando!*\n• ✨ *2x Mensagens* direto pro ranking oficial!\n• 📊 *Não polui o !insights*\n\n_Valendo AGORA! (Admin fecha antes com !fecharultimoato)_'
                });
                if (chatAlvoUa !== destino) {
                    await enviarSeguro(destino, { text: `🔥 *Último Ato iniciado por 3 minutos* no grupo \`${chatAlvoUa}\`!` });
                }
                registrarLog('EVENTO', `Ultimo Ato (3 min) iniciado em ${chatAlvoUa}`);
                return;
            }

            if (cmd === '!fecharultimoato' || cmd === '!fimultimoato' || cmd === '!pararultimoato') {
                const fechou = await finalizarUltimoAto(true);
                if (!fechou) {
                    await enviarSeguro(destino, { text: 'ℹ️ O Último Ato não está ativo no momento.' });
                }
                return;
            }

            if (cmd === '!fecharrankings' || cmd === '!fecharranking' || cmd === '!fechartodoranking') {
                const rkFr = lerRanking();
                rkFr.rankingsFechados = true;
                salvarRanking(rkFr, true);
                const dFr = lerDados();
                if (dFr.ultimoAtoAte) {
                    limparTimerUltimoAto();
                    dFr.ultimoAtoAte = 0;
                    dFr.ultimoAtoGrupoId = '';
                    salvarDados(dFr, true);
                }
                try { flushCachesPendentes(); } catch (_) {}
                await enviarSeguro(destino, {
                    text: '🔒 *O RANKING DE MENSAGENS FOI FECHADOS!* 🔒\n\nA contagem do ranking está *100% encerrada*.\n_Mensagens enviadas a partir de agora não contam mais nada! (Use !abrirrankings para reabrir)_'
                });
                registrarLog('RANKING', 'Rankings fechados pelo admin');
                return;
            }

            if (cmd === '!abrirrankings' || cmd === '!abrirranking') {
                const rkAr = lerRanking();
                rkAr.rankingsFechados = false;
                if (ehGrupo && !rkAr.grupoId) rkAr.grupoId = chatId;
                salvarRanking(rkAr, true);
                await enviarSeguro(destino, {
                    text: '🟢 *O RANKING DE MENSAGENS FOI REABERTOS!* 🟢\n\nA contagem do ranking voltou a valer normalmente!'
                });
                registrarLog('RANKING', 'Rankings reabertos pelo admin');
                return;
            }

            if (cmd === '!resetrankings' || cmd === '!zerarrankings' || cmd === '!resetranking') {
                const rkRr = lerRanking();
                rkRr.usuarios = {};
                rkRr.rankingsFechados = false;
                salvarRanking(rkRr, true);
                iniciarSemana(lerRanking);
                await enviarSeguro(destino, {
                    text: '🧹 *O RANKING DE MENSAGENS FOI RESETADOS!*\n\nPlacar semanal e sub-rankings zerados (e abertos!).'
                });
                registrarLog('RANKING', 'Reset manual dos dois rankings executado');
                return;
            }

            if (cmd === '!rankingalerta on' || cmd === '!rankingalerta off') {
                const rkAl = lerRanking();
                rkAl.rankingImgUltrapassagem = cmd.endsWith('on');
                salvarRanking(rkAl, true);
                await enviarSeguro(destino, {
                    text: rkAl.rankingImgUltrapassagem
                        ? '🔔 *Alerta visual de ultrapassagem ATIVADO!* Toda vez que alguém conquistar nova vaga no Top 10, mando o card do ranking.'
                        : '🔕 *Alerta visual de ultrapassagem DESATIVADO.*'
                });
                return;
            }

            if (cmd === '!zerarranking') {
                const rk = lerRanking();
                rk.usuarios = {};
                salvarRanking(rk, true);
                await enviarSeguro(destino, { text: '🧹 *Placar do ranking zerado!* Nova contagem iniciada.' });
                return;
            }

            if (cmd.startsWith('!horarioranking')) {
                const partes = cmd.split(/\s+/);
                const ini = parseInt(partes[1], 10);
                const fim = parseInt(partes[2], 10);
                if (isNaN(ini) || isNaN(fim) || ini < 0 || ini > 23 || fim < 0 || fim > 23) {
                    await enviarSeguro(destino, { text: '⚠️ Use: *!horarioranking 08 23* (hora de início e hora final, de 0 a 23).' });
                    return;
                }
                const rk = lerRanking();
                rk.horaInicio = ini;
                rk.horaFim = fim;
                salvarRanking(rk, true);
                await enviarSeguro(destino, { text: `⏰ *Horário do ranking atualizado!*\nVai enviar de 1h30 em 1h30 das *${String(ini).padStart(2, '0')}:00* até *${String(fim).padStart(2, '0')}:30*.` });
                return;
            }

            if (cmd.startsWith('!diasranking')) {
                const partes = cmd.split(/\s+/);
                if (!partes[1]) {
                    await enviarSeguro(destino, { text: '⚠️ Use: *!diasranking 0,1,2,3,4,5,6*\n_(0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sáb)_' });
                    return;
                }
                const dias = partes[1].split(',').map(d => parseInt(d.trim(), 10)).filter(d => d >= 0 && d <= 6);
                const rk = lerRanking();
                rk.diasAtivos = dias;
                salvarRanking(rk, true);
                const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                await enviarSeguro(destino, { text: `📅 *Dias ativos do ranking:* ${dias.map(d => nomesDias[d]).join(', ')}` });
                return;
            }

            if (ehGrupo) {
                if (cmd === '!ativarranking') {
                    const rk = lerRanking();
                    rk.ativo = true;
                    rk.grupoId = chatId;
                    salvarRanking(rk, true);
                    await enviarSeguro(chatId, { text: `📊 *Ranking automático ativado neste grupo!*\n⏰ Envio a cada 1h30 das *${String(rk.horaInicio).padStart(2, '0')}:00* às *${String(rk.horaFim).padStart(2, '0')}:30*.` });
                    return;
                }

                if (cmd === '!desativarranking') {
                    const rk = lerRanking();
                    rk.ativo = false;
                    salvarRanking(rk, true);
                    await enviarSeguro(chatId, { text: '⏸️ *Envio automático do ranking pausado.*' });
                    return;
                }

                if (cmd === '!horarelampago' || cmd.startsWith('!horarelampago ')) {
                    const rkHr = lerRanking();
                    if (rkHr.rankingsFechados) {
                        await enviarSeguro(chatId, { text: '⚠️ Os rankings estão fechados! Use *!abrirrankings* primeiro.' });
                        return;
                    }
                    const minsHr = Math.max(1, Math.min(60, parseInt(cmd.trim().split(/\s+/)[1], 10) || 10));
                    const dHr = lerDados();
                    if (timerRelampago) { clearTimeout(timerRelampago); timerRelampago = null; }
                    relampagoGanhos.clear();
                    relampagoSpammers.clear();
                    spamTracker.clear();
                    dHr.relampagoAte = Date.now() + minsHr * 60 * 1000;
                    dHr.relampagoGrupoId = chatId;
                    salvarDados(dHr, true);
                    timerRelampago = setTimeout(() => { finalizarHoraRelampago(false).catch(() => {}); }, minsHr * 60 * 1000);
                    if (timerRelampago.unref) timerRelampago.unref();
                    await enviarSeguro(chatId, {
                        text: `⚡ *HORA RELÂMPAGO ATIVADA POR ${minsHr} MINUTOS!* ⚡\n\n• Qualquer mensagem normal (texto, legenda ou reply) vale *2x mensagens* no ranking!\n• 🚨 *Anti-Spammer ligado:* quem spammar perde tudo o que ganhou na rodada!`
                    });
                    return;
                }

                if (cmd === '!fecharrelampago' || cmd === '!pararrelampago') {
                    const fechouHr = await finalizarHoraRelampago(true);
                    if (!fechouHr) await enviarSeguro(chatId, { text: 'ℹ️ A Hora Relâmpago não está ativa.' });
                    return;
                }

                if (cmd.startsWith('!horadourada')) {
                    const dados = lerDados();
                    const mins = Math.max(1, Math.min(360, parseInt(cmd.split(/\s+/)[1], 10) || 30));
                    const sorteioAberto = dados.aberto && dados.grupoId === chatId;
                    dados.horaDouradaAte = Date.now() + mins * 60 * 1000;
                    if (!dados.grupoId) dados.grupoId = chatId;
                    salvarDados(dados, true);
                    await enviarSeguro(chatId, {
                        text: `🌟 *HORA DOURADA ATIVADA POR ${mins} MINUTOS!* 🌟\n\nDurante esse tempo, *cada mensagem enviada no chat vale por 2x pontos* no ranking e no sorteio! Bora subir no Top 10! ⚡🔥${sorteioAberto ? '' : '\n\n_ℹ️ O sorteio está fechado, então os 2x estão valendo para o ranking._'}`
                    });
                    return;
                }

                if (cmd === '!fechardourada') {
                    const dados = lerDados();
                    dados.horaDouradaAte = 0;
                    salvarDados(dados, true);
                    await enviarSeguro(chatId, { text: '🔒 *Hora Dourada encerrada manualmente.*' });
                    return;
                }

                if (cmd === '!abrir') {
                    const dados = lerDados();
                    dados.aberto = true;
                    dados.silencioso = false;
                    dados.aguardandoVelocista = true;
                    dados.grupoId = chatId;
                    salvarDados(dados, true);
                    await enviarSeguro(chatId, { text: '🎲 *SORTEIO ABERTO!*\nQualquer mensagem enviada aqui no grupo agora já garante sua vaga! _(Top 3 = 3x, Top 4-10 = 2x chances)_' });
                    return;
                }

                if (cmd === '!abrirsilencioso') {
                    const dados = lerDados();
                    dados.aberto = true;
                    dados.silencioso = true;
                    dados.aguardandoVelocista = true;
                    dados.grupoId = chatId;
                    salvarDados(dados, true);
                    await enviarSeguro(chatId, { react: { text: '🤫', key: msg.key } });
                    return;
                }

                if (cmd === '!fechar') {
                    const dados = lerDados();
                    dados.aberto = false;
                    dados.silencioso = false;
                    dados.horaDouradaAte = 0;
                    dados.aguardandoVelocista = false;
                    salvarDados(dados, true);
                    await enviarSeguro(chatId, gerarResumoFechamento(dados));
                    return;
                }
            }
            return;
        }

        if (ehGrupo && !msg.key.fromMe && participanteId) {
            const dados = lerDados();
            const naHoraDourada = Boolean(dados.horaDouradaAte && Date.now() < dados.horaDouradaAte);
            const pontosMsg = naHoraDourada ? 2 : 1;

            const conteudoMsg = extrairMensagemBase(msg);
            const ehFigurinha = Boolean(
                conteudoMsg?.stickerMessage ||
                conteudoMsg?.lottieStickerMessage ||
                conteudoMsg?.stickerPackMessage
            );
            const ehNaoMensagem = Boolean(
                conteudoMsg?.reactionMessage ||
                conteudoMsg?.encReactionMessage ||
                conteudoMsg?.protocolMessage ||
                conteudoMsg?.senderKeyDistributionMessage ||
                conteudoMsg?.pollUpdateMessage ||
                conteudoMsg?.pinInChatMessage ||
                conteudoMsg?.keepInChatMessage
            );
            const noUltimoAto = Boolean(dados.ultimoAtoAte && Date.now() < dados.ultimoAtoAte && (!dados.ultimoAtoGrupoId || dados.ultimoAtoGrupoId === chatId));
            const pontosRk = (naHoraDourada || noUltimoAto) ? 2 : 1;
            const ehMensagemRanking = Boolean(
                (noUltimoAto || !ehFigurinha) &&
                !ehNaoMensagem &&
                (
                    conteudoMsg?.conversation ||
                    conteudoMsg?.extendedTextMessage?.text ||
                    conteudoMsg?.imageMessage?.caption ||
                    conteudoMsg?.videoMessage?.caption ||
                    conteudoMsg?.documentMessage?.caption ||
                    (noUltimoAto && (ehFigurinha || conteudoMsg?.imageMessage || conteudoMsg?.videoMessage || conteudoMsg?.audioMessage || conteudoMsg?.documentMessage))
                )
            );
            const naRelampago = Boolean(dados.relampagoAte && Date.now() < dados.relampagoAte && (!dados.relampagoGrupoId || dados.relampagoGrupoId === chatId));
            const noModoResenha = Boolean(dados.modoResenhaAte && Date.now() < dados.modoResenhaAte);
            const rk = lerRanking();
            const chatContaNoRanking = (rk.grupoId === chatId) || noUltimoAto;

            // Contabiliza áudio, foto e vídeo sem legenda nas missões diárias (mesmo quando não entram no ranking de texto)
            const _midiaSemLegendaMissao = !ehNaoMensagem && !ehMensagemRanking && !msg.key.fromMe && Boolean(conteudoMsg?.audioMessage || conteudoMsg?.imageMessage || conteudoMsg?.videoMessage);
            if (chatContaNoRanking && _midiaSemLegendaMissao) {
                try {
                    const _resMid = registrarProgressoMissao(participanteId, nomeContato, {
                        audio: conteudoMsg?.audioMessage ? 1 : 0,
                        midia: (conteudoMsg?.imageMessage || conteudoMsg?.videoMessage) ? 1 : 0
                    });
                    if (_resMid.fechouTodas4Agora) {
                        const _cMid = lerConquistas();
                        if (darConquista(_cMid, participanteId, 'mestre_missoes')) {
                            salvarConquistas(_cMid, false);
                            await notificarNovasConquistas(chatId, participanteId, ['mestre_missoes']).catch(() => {});
                        }
                    }
                } catch (_) {}
            }

            if (!rk.rankingsFechados && chatContaNoRanking && ehMensagemRanking) {
                const agoraMsC = Date.now();
                const partNormC = normalizarJid(participanteId);
                if (!rk.usuarios[participanteId]) {
                    rk.usuarios[participanteId] = { id: participanteId, nome: nomeContato, mensagens: 0 };
                }
                rk.usuarios[participanteId].nome = nomeContato || rk.usuarios[participanteId].nome;

                // Snapshot Top 3 antes desta mensagem (para alerta de ultrapassagem & Bounty)
                const top10Antes = Object.values(rk.usuarios)
                    .filter(u => (u.mensagens || 0) > 0)
                    .sort((a, b) => b.mensagens - a.mensagens)
                    .slice(0, 10);
                const top3Antes = top10Antes.slice(0, 3);
                const liderAntes = top3Antes[0];
                if (liderAntes && liderAntes.mensagens >= 30 && !rk.bountyLiderId) {
                    rk.bountyLiderId = liderAntes.id;
                }

                // Detector de Spammer durante Hora Relampago
                let bloqueadoSpammer = false;
                if (naRelampago && !noUltimoAto) {
                    if (relampagoSpammers.has(partNormC)) {
                        bloqueadoSpammer = true;
                    } else {
                        const tr = spamTracker.get(partNormC) || { ts: [], ultTexto: '', rep: 0 };
                        tr.ts = tr.ts.filter(t => agoraMsC - t <= 6000);
                        tr.ts.push(agoraMsC);
                        const txtLow = texto.toLowerCase().trim();
                        if (txtLow && txtLow === tr.ultTexto) tr.rep++;
                        else { tr.ultTexto = txtLow; tr.rep = 1; }
                        spamTracker.set(partNormC, tr);

                        const lixoTeclado = /(.)\1{7,}/.test(txtLow);
                        if (tr.ts.length >= 5 || tr.rep >= 3 || lixoTeclado) {
                            bloqueadoSpammer = true;
                            relampagoSpammers.add(partNormC);
                            const ganhoRodada = relampagoGanhos.get(partNormC) || 0;
                            if (ganhoRodada > 0) {
                                rk.usuarios[participanteId].mensagens = Math.max(0, (rk.usuarios[participanteId].mensagens || 0) - ganhoRodada);
                                relampagoGanhos.set(partNormC, 0);
                            }
                            await enviarSeguro(chatId, {
                                text: `🚨 *SPAMMER DETECTADO NA HORA RELÂMPAGO!*\n*${nomeContato}* tentou farmar no spam e perdeu *${ganhoRodada} msg(s)* contabilizadas nesta rodada!`
                            });
                        }
                    }
                }

                // Anti-flood global do ranking: 1 mensagem contabilizada a cada 15 segundos por pessoa (exceto no Último Ato)
                if (!global._antiFloodRkMap) global._antiFloodRkMap = new Map();
                const ultContagemRk = global._antiFloodRkMap.get(partNormC) || 0;
                const dentroCooldownFlood = !noUltimoAto && (agoraMsC - ultContagemRk < 15000);
                const msgMuitoCurtaSpam = !noUltimoAto && texto.trim().length <= 1 && !conteudoMsg?.imageMessage && !conteudoMsg?.videoMessage && !conteudoMsg?.audioMessage;

                if (!bloqueadoSpammer && !dentroCooldownFlood && !msgMuitoCurtaSpam) {
                    global._antiFloodRkMap.set(partNormC, agoraMsC);
                    const temBoostPessoal = usuarioTemBoost2xAtivo(participanteId);
                    const noAnoNovo5x = Boolean(dados.anoNovo2027Ate && agoraMsC < dados.anoNovo2027Ate);
                    if (!dados.anoNovo2027Ganhos) dados.anoNovo2027Ganhos = {};
                    const ganho27Atual = Number(dados.anoNovo2027Ganhos[partNormC] || 0);
                    const pode5x = noAnoNovo5x && ganho27Atual < 1200 && texto.trim().length >= 3;
                    const multAtivo = pode5x ? 5 : ((naHoraDourada || noUltimoAto || naRelampago || noModoResenha || temBoostPessoal) ? 2 : 1);
                    if (pode5x) {
                        dados.anoNovo2027Ganhos[partNormC] = ganho27Atual + 5;
                        salvarDados(dados, false);
                    }
                    rk.usuarios[participanteId].mensagens += multAtivo;
                    try { registrarMensagemGuriCoin(participanteId, nomeContato); } catch (_) {}
                    try {
                        await registrarMensagemPatoMetaSecreta({ sockGlobal: sock, grupoId: chatId, enviarSeguro });
                        const _dbPm = lerPatoMissoes();
                        const _ressuscitou = Boolean(_dbPm.ultimaMsgGrupoTs && (Date.now() - _dbPm.ultimaMsgGrupoTs >= 10 * 60 * 1000));
                        _dbPm.ultimaMsgGrupoTs = Date.now();
                        salvarPatoMissoes(_dbPm);
                        const _baseM = extrairMensagemBase(msg) || msg?.message || {};
                        const _ctxM = extrairContextInfo(msg);
                        const _temAudio = Boolean(_baseM.audioMessage);
                        const _temMidia = Boolean(_baseM.imageMessage || _baseM.videoMessage);
                        const _temMencao = Array.isArray(_ctxM?.mentionedJid) && _ctxM.mentionedJid.length > 0 ? 1 : 0;
                        const _temReply = _ctxM?.stanzaId ? 1 : 0;
                        const _resM = registrarProgressoMissao(participanteId, nomeContato, {
                            msgs: 1,
                            is2x: multAtivo > 1,
                            ressuscitar: _ressuscitou ? 1 : 0,
                            audio: _temAudio ? 1 : 0,
                            midia: _temMidia ? 1 : 0,
                            mencao: _temMencao,
                            replyEnviado: _temReply,
                            interagidos: [...(Array.isArray(_ctxM?.mentionedJid) ? _ctxM.mentionedJid : []), ...(_ctxM?.participant ? [_ctxM.participant] : [])]
                        });
                        if (_ctxM?.participant && _ctxM.participant !== participanteId) {
                            const _autorResp = await resolverJidReal(sock, chatId, _ctxM.participant).catch(() => _ctxM.participant);
                            const _resAutor = registrarProgressoMissao(_autorResp, '', { replyRecebido: 1 });
                            if (_resAutor.fechouTodas4Agora) {
                                const _cA = lerConquistas();
                                if (darConquista(_cA, _autorResp, 'mestre_missoes')) {
                                    salvarConquistas(_cA, false);
                                    await notificarNovasConquistas(chatId, _autorResp, ['mestre_missoes']).catch(() => {});
                                }
                            }
                        }
                        if (_resM.fechouTodas4Agora) {
                            const _cM = lerConquistas();
                            if (darConquista(_cM, participanteId, 'mestre_missoes')) {
                                salvarConquistas(_cM, false);
                                await notificarNovasConquistas(chatId, participanteId, ['mestre_missoes']).catch(() => {});
                            }
                        }
                    } catch (_) {}
                    if (!rk.historico) rk.historico = {};
                    rk.historico[participanteId] = Math.max(rk.historico[participanteId] || 0, rk.usuarios[participanteId].mensagens - multAtivo) + multAtivo;
                    if (naRelampago) {
                        relampagoGanhos.set(partNormC, (relampagoGanhos.get(partNormC) || 0) + multAtivo);
                    }

                    // Madrugada (00h-05h) e Ofensiva em dias seguidos (sem XP!)
                    const { hora, dataStr: hojeStr } = obterHoraSPPartes();
                    if (hora >= 0 && hora < 5) {
                        if (!rk.madrugada) rk.madrugada = {};
                        rk.madrugada[partNormC] = (rk.madrugada[partNormC] || 0) + 1;
                    }
                    if (!rk.ofensivas) rk.ofensivas = {};
                    const ofU = rk.ofensivas[partNormC] || { dias: 0, ultimoDia: '' };
                    if (ofU.ultimoDia !== hojeStr) {
                        const ontemStr = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
                        ofU.dias = (ofU.ultimoDia === ontemStr) ? (ofU.dias || 0) + 1 : 1;
                        ofU.ultimoDia = hojeStr;
                        rk.ofensivas[partNormC] = ofU;
                    }

                    // Bonus de Reply (+1 msg para quem recebeu resposta real, anti-farm 30s)
                    let autorRespReal = '';
                    try {
                        const ctxRep = extrairContextInfo(msg);
                        const rawAutor = ctxRep?.participant;
                        if (rawAutor) {
                            const resAutor = await resolverJidReal(sock, chatId, rawAutor).catch(() => rawAutor);
                            const normAutor = normalizarJid(resAutor);
                            if (normAutor && normAutor !== partNormC) {
                                autorRespReal = normAutor;
                                const kPar = `${partNormC}_${normAutor}`;
                                if (agoraMsC - (cooldownReplyPar.get(kPar) || 0) >= 30000) {
                                    cooldownReplyPar.set(kPar, agoraMsC);
                                    const chaveAut = Object.keys(rk.usuarios).find(k => normalizarJid(k) === normAutor) || normAutor;
                                    if (rk.usuarios[chaveAut]) {
                                        rk.usuarios[chaveAut].mensagens += 1;
                                        if (!rk.repliesRecebidos) rk.repliesRecebidos = {};
                                        rk.repliesRecebidos[normAutor] = (rk.repliesRecebidos[normAutor] || 0) + 1;
                                    }
                                }
                            }
                        }
                    } catch (_) {}

                    // Detector de Modo Resenha (4+ pessoas em 2 min -> 5 min de 2x, trava de 30 min desde o inicio!)
                    const ultimoInicioRes = Math.max(estadoResenha.ultimoInicio || 0, Number(dados.modoResenhaUltimoInicio || 0));
                    if (rk.grupoId === chatId && !noModoResenha && !noUltimoAto && !naRelampago && (agoraMsC - ultimoInicioRes >= 30 * 60 * 1000)) {
                        estadoResenha.falantes.set(partNormC, agoraMsC);
                        for (const [uidR, tR] of estadoResenha.falantes.entries()) {
                            if (agoraMsC - tR > 120000) estadoResenha.falantes.delete(uidR);
                        }
                        if (estadoResenha.falantes.size >= 4) {
                            estadoResenha.falantes.clear();
                            estadoResenha.ultimoInicio = agoraMsC;
                            dados.modoResenhaUltimoInicio = agoraMsC;
                            const _chatAvisoResenha = dados.grupoResenhaId || chatId;
                            dados.modoResenhaAte = agoraMsC + 5 * 60 * 1000;
                            dados.modoResenhaGrupoId = _chatAvisoResenha;
                            salvarDados(dados, true);
                            await enviarSeguro(_chatAvisoResenha, {
                                text: '🔥💬 *MODO RESENHA ATIVADO (5 MINUTOS)!*\nA galera entrou no papo — todas as mensagens reais valem *2x no ranking* agora!\n_Próximo só daqui a 30 minutos._'
                            });
                        }
                    }


                    // === DISPUTA ACIRRADA NO RANKING (Bounty Progressivo + Alerta "Na Cola!" + Zona de Corte Top 10) ===
                    const _top10Disputa = Object.values(rk.usuarios)
                        .filter(u => (u.mensagens || 0) > 0)
                        .sort((a, b) => b.mensagens - a.mensagens)
                        .slice(0, 10);
                    const top3Depois = _top10Disputa.slice(0, 3);

                    // Acumula Bounty no líder atual conforme ele defende o trono (até +75 msgs + 25 GC)
                    if (top3Depois[0] && rk.bountyLiderId === top3Depois[0].id) {
                        rk.bountyValor = Math.min(75, Math.max(25, (rk.bountyValor || 25) + (multAtivo > 1 ? 2 : 1)));
                    } else if (top3Depois[0] && top3Depois[0].mensagens >= 20 && !rk.bountyLiderId) {
                        rk.bountyLiderId = top3Depois[0].id;
                        rk.bountyValor = 25;
                    }

                    // 1. Ultrapassagem no 1º Lugar (Derrubou o Rei + Bounty acumulado em Msgs & GuriCoins!)
                    if (top3Depois[0] && liderAntes && top3Depois[0].id !== liderAntes.id && liderAntes.mensagens >= 15) {
                        if (rk.bountyLiderId && rk.bountyLiderId !== top3Depois[0].id) {
                            const premioBountyMsgs = Math.min(75, Math.max(25, rk.bountyValor || 25));
                            const premioBountyGc = 25;
                            top3Depois[0].mensagens += premioBountyMsgs;
                            rk.bountyLiderId = top3Depois[0].id;
                            rk.bountyValor = 25;
                            try {
                                const { lerEconomia, salvarEconomia, garantirUsuarioEco } = await import('./economia.js');
                                const _ecoB = lerEconomia();
                                const _uB = garantirUsuarioEco(_ecoB, top3Depois[0].id, top3Depois[0].nome);
                                _uB.coins += premioBountyGc;
                                _uB.totalGanho = (_uB.totalGanho || 0) + premioBountyGc;
                                salvarEconomia(_ecoB);
                            } catch (_) {}
                            try {
                                const cB = lerConquistas();
                                if (darConquista(cB, top3Depois[0].id, 'derrubou_rei')) {
                                    salvarConquistas(cB, false);
                                    await notificarNovasConquistas(dados.grupoRankingExtraId || chatId, top3Depois[0].id, ['derrubou_rei']);
                                }
                            } catch (_) {}
                            await enviarSeguro(dados.grupoRankingExtraId || chatId, {
                                text: `👑⚔️ *DERRUBOU O REI!*\n\n*${top3Depois[0].nome}* destronou *${liderAntes.nome}*, assumiu o *1º LUGAR* e faturou a recompensa acumulada:\n🔥 *+${premioBountyMsgs} mensagens* de Bounty\n🪙 *+${premioBountyGc} GuriCoins* na carteira!\n\n_Agora a cabeça de ${top3Depois[0].nome} vale Bounty!_`,
                                mentions: [top3Depois[0].id, liderAntes.id]
                            });
                        } else if (agoraMsC - (cooldownUltrapassagem.get('pos1') || 0) >= 120000) {
                            cooldownUltrapassagem.set('pos1', agoraMsC);
                            const _txtTop1 = `👑 *ULTRAPASSAGEM NO TOPO!* *${top3Depois[0].nome}* tomou o *1º lugar* de *${liderAntes.nome}*!`; await enviarSeguro(dados.grupoRankingExtraId || chatId, { text: _txtTop1 });
                        }
                    } else {
                        // 2. Ultrapassagens no 2º e 3º lugar (Pódio)
                        for (let pIdx = 1; pIdx <= 2; pIdx++) {
                            const ant = top3Antes[pIdx], dep = top3Depois[pIdx];
                            if (ant && dep && dep.id !== ant.id && ant.mensagens >= 15 && dep.id === participanteId) {
                                const kUl = `pos${pIdx + 1}`;
                                if (agoraMsC - (cooldownUltrapassagem.get(kUl) || 0) >= 120000) {
                                    cooldownUltrapassagem.set(kUl, agoraMsC);
                                    const _txtPod = `⚡ *BRIGA NO PÓDIO!* *${dep.nome}* tomou o *${pIdx + 1}º lugar* de *${ant.nome}*!`; await enviarSeguro(dados.grupoRankingExtraId || chatId, { text: _txtPod });
                                }
                            }
                        }

                        // 3. Alerta de Perseguição ("NA COLA!"): quando 2º ou 3º encosta a <= 10 msgs do rival acima
                        for (let pIdx = 1; pIdx <= 2; pIdx++) {
                            const perseguidor = top3Depois[pIdx];
                            const alvoAcima = top3Depois[pIdx - 1];
                            if (perseguidor && alvoAcima && perseguidor.id === participanteId && alvoAcima.mensagens >= 20) {
                                const diff = alvoAcima.mensagens - perseguidor.mensagens;
                                const kCola = `cola_${pIdx}_${perseguidor.id}_${alvoAcima.id}`;
                                if (diff > 0 && diff <= 10 && (agoraMsC - (cooldownUltrapassagem.get(kCola) || 0) >= 600000)) {
                                    cooldownUltrapassagem.set(kCola, agoraMsC);
                                    const extraBounty = pIdx === 1 && rk.bountyLiderId === alvoAcima.id ? ` (Bounty atual: *+${rk.bountyValor || 25} msgs* + *25 GC*)` : '';
                                    await enviarSeguro(dados.grupoRankingExtraId || chatId, {
                                        text: `🔥👀 *NA COLA!* *${perseguidor.nome}* está a apenas *${diff} msg(s)* de roubar o *${pIdx}º lugar* de *${alvoAcima.nome}*!${extraBounty}`
                                    });
                                }
                            }
                        }

                        // 4. Zona de Corte do Top 10: avisa quando alguém entra no Top 10 e derruba o 10º colocado
                        const decimoAntes = top10Antes[9];
                        const decimoDepois = _top10Disputa[9];
                        const entrouNoTop10 = decimoDepois && decimoDepois.id === participanteId && !top10Antes.some(u => u.id === participanteId);
                        if (entrouNoTop10 && decimoAntes && decimoAntes.id !== participanteId && decimoAntes.mensagens >= 15) {
                            if (agoraMsC - (cooldownUltrapassagem.get('top10_corte') || 0) >= 180000) {
                                cooldownUltrapassagem.set('top10_corte', agoraMsC);
                                await enviarSeguro(dados.grupoRankingExtraId || chatId, {
                                    text: `🚪💥 *ZONA DE CORTE DO TOP 10!* *${decimoDepois.nome}* entrou no *Top 10* e jogou *${decimoAntes.nome}* para 11º (Na Trave)!`
                                });
                            }
                        }
                    }

                    const todosDep = Object.values(rk.usuarios).filter(u => (u.mensagens || 0) > 0).sort((a, b) => b.mensagens - a.mensagens);
                    const top10Depois = todosDep.slice(0, 10);

                    // Verifica se participanteId ou autorRespReal subiu e tomou uma nova vaga no Top 10
                    let conquistaPosIdx = -1;
                    let quemSubiu = null;
                    let quemCaiu = null;
                    for (let pIdx = 0; pIdx < top10Depois.length; pIdx++) {
                        const dep = top10Depois[pIdx];
                        const ant = top10Antes[pIdx];
                        const atuouAgora = dep.id === participanteId || (autorRespReal && normalizarJid(dep.id) === autorRespReal);
                        if (!atuouAgora) continue;
                        if (ant && dep.id !== ant.id && (ant.mensagens || 0) >= 15) {
                            const idxAntesDele = top10Antes.findIndex(x => x.id === dep.id);
                            if (idxAntesDele === -1 || idxAntesDele > pIdx) {
                                conquistaPosIdx = pIdx;
                                quemSubiu = dep;
                                quemCaiu = ant;
                                break;
                            }
                        }
                    }

                    let enviouImgUltrap = false;
                    if (conquistaPosIdx >= 0 && quemSubiu && quemCaiu && rk.rankingImgUltrapassagem !== false && !noUltimoAto && rk.grupoId === chatId) {
                        const cdKeyImg = conquistaPosIdx <= 2 ? 'img_top3' : 'img_top10';
                        const cdMsImg = conquistaPosIdx <= 2 ? 120000 : 300000;
                        if (agoraMsC - (cooldownUltrapassagem.get(cdKeyImg) || 0) >= cdMsImg) {
                            cooldownUltrapassagem.set(cdKeyImg, agoraMsC);
                            try {
                                const listaComDeltaU = prepararListaRankingComDeltas(rk, true);
                                const tituloU = conquistaPosIdx === 0
                                    ? `👑 NOVO 1º LUGAR: ${quemSubiu.nome}`
                                    : `🔥 NOVO ${conquistaPosIdx + 1}º LUGAR: ${quemSubiu.nome}`;
                                const bufU = gerarImagemRanking(listaComDeltaU, tituloU);
                                const legU = gerarLegendaCompetitiva(listaComDeltaU);
                                const destaqueU = conquistaPosIdx === 0
                                    ? `👑 *NOVO LÍDER!* *${quemSubiu.nome}* assumiu o *1º lugar* (passou *${quemCaiu.nome}*)!`
                                    : (conquistaPosIdx <= 2
                                        ? `🚨 *NOVO ${conquistaPosIdx + 1}º LUGAR!* *${quemSubiu.nome}* tomou a vaga do Top 3 de *${quemCaiu.nome}*!`
                                        : `⚡ *SUBIU NO TOP 10!* *${quemSubiu.nome}* assumiu o *${conquistaPosIdx + 1}º lugar* (passou *${quemCaiu.nome}*)!`);
                                const _destUltrap = dados.grupoRankingExtraId || chatId;
                                await enviarSeguro(_destUltrap, {
                                    image: bufU,
                                    mimetype: 'image/png',
                                    caption: `${destaqueU}\n\n${legU}`
                                });
                                enviouImgUltrap = true;
                            } catch (eImgU) {
                                registrarLog('ERRO', 'Img ultrapassagem: ' + eImgU.message);
                            }
                        }
                    }

                    if (!enviouImgUltrap) {
                        if (todosDep[0] && todosDep[1] && todosDep[1].id === participanteId && todosDep[0].mensagens >= 20) {
                            const difL = todosDep[0].mensagens - todosDep[1].mensagens;
                            if (difL > 0 && difL <= 10 && agoraMsC - (cooldownUltrapassagem.get('encostou_pos1') || 0) >= 600000) {
                                cooldownUltrapassagem.set('encostou_pos1', agoraMsC);
                                await enviarSeguro(dados.grupoRankingExtraId || chatId, { text: `🚨 *PRESSÃO NO TRONO!* *${todosDep[1].nome}* encostou — faltam só *${difL} msgs* pra derrubar *${todosDep[0].nome}* e roubar +25 msgs!` });
                            }
                        }
                        if (todosDep[2] && todosDep[3] && todosDep[3].id === participanteId && todosDep[2].mensagens >= 20) {
                            const difP = todosDep[2].mensagens - todosDep[3].mensagens;
                            if (difP > 0 && difP <= 10 && agoraMsC - (cooldownUltrapassagem.get('encostou_pos3') || 0) >= 600000) {
                                cooldownUltrapassagem.set('encostou_pos3', agoraMsC);
                                await enviarSeguro(dados.grupoRankingExtraId || chatId, { text: `🔥 *PÓDIO AMEAÇADO!* *${todosDep[3].nome}* tá a apenas *${difP} msgs* de tomar o 3º lugar (3x no sorteio) de *${todosDep[2].nome}*!` });
                            }
                        }
                    }

                    salvarRanking(rk, false);

                    try {
                        const _destConqAuto = dados.grupoRankingExtraId || chatId;
                        const extrasConq = { autorRespondido: autorRespReal, remetenteId: partNormC, novasAutor: [] };
                        const novas = verificarConquistasMensagem(participanteId, nomeContato, rk.usuarios[participanteId].mensagens, hora, extrasConq);
                        await notificarNovasConquistas(_destConqAuto, participanteId, novas);
                        if (extrasConq.novasAutor.length > 0 && autorRespReal) {
                            await notificarNovasConquistas(_destConqAuto, autorRespReal, extrasConq.novasAutor);
                        }
                    } catch (e) {
                        registrarLog('ERRO', `Conquistas: ${e.message}`);
                    }
                }
            }

            if (dados.aberto && dados.grupoId === chatId && ehMensagemReal(msg)) {
                if (dados.aguardandoVelocista) {
                    dados.aguardandoVelocista = false;
                    salvarDados(dados, true);
                    try {
                        const c = lerConquistas();
                        if (darConquista(c, participanteId, 'velocista')) {
                            salvarConquistas(c, false);
                            await notificarNovasConquistas(chatId, participanteId, ['velocista']);
                        }
                    } catch (_) {}
                }

                const partNorm = normalizarJid(participanteId);
                const existente = dados.participantes.find(p => normalizarJid(p.id) === partNorm);

                if (existente) {
                    existente.qtdMsgs = (existente.qtdMsgs !== undefined ? existente.qtdMsgs : (existente.mensagens || 1)) + 1;
                    existente.mensagens = (existente.mensagens || 1) + pontosMsg;
                    existente.nome = nomeContato || existente.nome;
                    if (!existente.reagido && existente.qtdMsgs >= 2) {
                        existente.reagido = true;
                        salvarDados(dados, true);
                        await enviarSeguro(chatId, { react: { text: naHoraDourada ? '⚡' : '🎟️', key: msg.key } });
                    } else {
                        salvarDados(dados, false);
                    }
                } else {
                    dados.participantes.push({
                        id: participanteId,
                        nome: nomeContato,
                        mensagens: pontosMsg,
                        qtdMsgs: 1,
                        reagido: false
                    });
                    salvarDados(dados, false);
                }
            }
        }
    }
}

function encerrarGraciosamente(sinal) {
    console.log(`[SHUTDOWN] Recebido ${sinal}, salvando caches em disco...`);
    try {
        clearInterval(schedulerInterval);
        clearInterval(flushInterval);
        flushTudo();
        if (cloudflaredProc) {
            try { cloudflaredProc.kill('SIGKILL'); } catch (_) {}
        }
        encerrarSocketAnterior(sockAtual);
        httpServer.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 2000).unref();
    } catch (e) {
        process.exit(1);
    }
}

if (process.env.BOT_TEST_MODE !== '1') {
    process.on('SIGINT', () => encerrarGraciosamente('SIGINT'));
    process.on('SIGTERM', () => encerrarGraciosamente('SIGTERM'));

    iniciarBot().catch((err) => {
        console.error('[INIT] Falha inicial:', err.message);
        registrarLog('ERRO', `Falha inicial em iniciarBot: ${err.message}`);
        agendarReconexao('falha_inicial');
    });
}
