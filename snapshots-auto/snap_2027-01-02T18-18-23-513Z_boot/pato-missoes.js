import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
const __dirPm = path.dirname(fileURLToPath(import.meta.url));
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const ARQ_PATO_MISSOES = path.join(__dirPm, 'pato-missoes.json');

// Catálogo calibrado com 28 missões temáticas "Os Guri" (todas 100% possíveis no dia a dia)
export const CATALOGO_MISSOES = [
    // === FÁCEIS ===
    { id: 'msgs_15', dif: 'facil', emoji: '💬', nome: 'Gameplay de CLT', desc: 'Mande 15 mensagens no grupo dos Guri hoje', tipo: 'msgs', meta: 15, premio: 6 },
    { id: 'daily_hoje', dif: 'facil', emoji: '🎁', nome: 'Presente na Chamada', desc: 'Resgate seu !daily hoje', tipo: 'daily', meta: 1, premio: 5 },
    { id: 'replies_rec_2', dif: 'facil', emoji: '🗣️', nome: 'Puxador de Assunto', desc: 'Receba 2 respostas (replies) nas suas mensagens', tipo: 'reply_recebido', meta: 2, premio: 7 },
    { id: 'replies_env_3', dif: 'facil', emoji: '↩️', nome: 'Entrosado com Os Guri', desc: 'Responda a 3 mensagens de outros membros', tipo: 'reply_enviado', meta: 3, premio: 6 },
    { id: 'mencoes_2', dif: 'facil', emoji: '📢', nome: 'Marcou Os Guri', desc: 'Mencione (@) 2 pessoas na conversa hoje', tipo: 'mencao', meta: 2, premio: 6 },
    { id: 'fig_1', dif: 'facil', emoji: '🎨', nome: 'Fábrica de Meme (Gabs)', desc: 'Crie 1 figurinha usando !fig ou !figsom', tipo: 'fig', meta: 1, premio: 7 },
    { id: 'audio_1', dif: 'facil', emoji: '🎙️', nome: 'Manda o Papo', desc: 'Mande 1 áudio no grupo hoje', tipo: 'audio', meta: 1, premio: 6 },
    { id: 'checar_eco', dif: 'facil', emoji: '🪙', nome: 'Conferindo o Corre', desc: 'Consulte seu !saldo, !perfil ou !missoes hoje', tipo: 'consulta', meta: 1, premio: 5 },
    { id: 'midia_1', dif: 'facil', emoji: '🖼️', nome: 'Olha Isso Aqui', desc: 'Mande 1 foto ou vídeo no grupo hoje', tipo: 'midia', meta: 1, premio: 6 },
    { id: 'zoeira_1', dif: 'facil', emoji: '🤡', nome: 'Modo Os Guri', desc: 'Use !qc, !qi, !tribunal ou !desaparecido hoje', tipo: 'zoeira', meta: 1, premio: 7 },
    { id: 'ranking_check', dif: 'facil', emoji: '🏆', nome: 'De Olho no Topo', desc: 'Confira o !ranking ou !pos hoje', tipo: 'ranking_check', meta: 1, premio: 5 },

    // === MÉDIAS ===
    { id: 'msgs_30', dif: 'media', emoji: '🧠', nome: 'O Homem por Trás do Massacre', desc: 'Mande 30 mensagens válidas nos Guri hoje', tipo: 'msgs', meta: 30, premio: 12 },
    { id: 'combo_rapido', dif: 'media', emoji: '⚡', nome: 'Sequência dos Guri', desc: 'Mande 5 mensagens seguidas em menos de 3 minutos', tipo: 'combo_rapido', meta: 5, premio: 13 },
    { id: 'midia_2', dif: 'media', emoji: '🎬', nome: 'Batalha de Memes', desc: 'Mande 2 fotos, GIFs ou vídeos hoje', tipo: 'midia', meta: 2, premio: 10 },
    { id: 'fig_2', dif: 'media', emoji: '🖼️', nome: 'Mestre das Figurinhas', desc: 'Crie 2 figurinhas (!fig ou !figsom) hoje', tipo: 'fig', meta: 2, premio: 12 },
    { id: 'pix_1', dif: 'media', emoji: '💸', nome: 'Apoiador dos Guri', desc: 'Faça 1 transferência com !pix para alguém', tipo: 'pix', meta: 1, premio: 12 },
    { id: 'replies_rec_4', dif: 'media', emoji: '🔥', nome: 'Assunto Rendendo', desc: 'Receba 4 respostas (replies) hoje', tipo: 'reply_recebido', meta: 4, premio: 13 },
    { id: 'audio_2', dif: 'media', emoji: '🔊', nome: 'Podcast dos Guri', desc: 'Mande 2 áudios no grupo hoje', tipo: 'audio', meta: 2, premio: 11 },
    { id: 'replies_env_6', dif: 'media', emoji: '💬', nome: 'Responde Todo Mundo', desc: 'Responda a 6 mensagens no grupo hoje', tipo: 'reply_enviado', meta: 6, premio: 11 },
    { id: 'mencoes_4', dif: 'media', emoji: '📣', nome: 'Chamando Os Guri', desc: 'Mencione (@) 4 pessoas no chat hoje', tipo: 'mencao', meta: 4, premio: 11 },
    { id: 'zoeira_2', dif: 'media', emoji: '🎭', nome: 'Combo Os Guri', desc: 'Use 2 comandos (!qc, !qi, !tribunal, !desaparecido) hoje', tipo: 'zoeira', meta: 2, premio: 12 },

    // === DIFÍCEIS ===
    { id: 'msgs_50', dif: 'dificil', emoji: '👑', nome: 'Lenda dos Guri', desc: 'Mande 50 mensagens válidas no grupo hoje', tipo: 'msgs', meta: 50, premio: 20 },
    { id: 'replies_rec_6', dif: 'dificil', emoji: '🌟', nome: 'Influenciador dos Guri', desc: 'Tenha 6 mensagens suas respondidas hoje', tipo: 'reply_recebido', meta: 6, premio: 18 },
    { id: 'replies_env_10', dif: 'dificil', emoji: '🚀', nome: 'Puxador Oficial dos Guri', desc: 'Responda a 10 mensagens de outros membros hoje', tipo: 'reply_enviado', meta: 10, premio: 18 },
    { id: 'social_3', dif: 'dificil', emoji: '🤝', nome: 'Bate-Bola dos Guri', desc: 'Interaja (responda ou marque) com 3 pessoas diferentes hoje', tipo: 'social_unicos', meta: 3, premio: 18 },
    { id: 'turnos_2', dif: 'dificil', emoji: '⏰', nome: 'Motorista de Rondônia', desc: 'Mande mensagens em 2 turnos diferentes hoje', tipo: 'turnos', meta: 2, premio: 18 },
    { id: 'midia_3', dif: 'dificil', emoji: '📸', nome: 'Galeria dos Guri', desc: 'Mande 3 fotos ou vídeos no grupo hoje', tipo: 'midia', meta: 3, premio: 17 }
];

function obterInfoTempoSP() {
    const agora = new Date();
    const dataStr = agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const hora = Number(agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }));
    let turno = 'tarde';
    if (hora >= 0 && hora < 6) turno = 'madrugada';
    else if (hora >= 6 && hora < 12) turno = 'manha';
    else if (hora >= 12 && hora < 18) turno = 'tarde';
    else turno = 'noite';
    return { dataStr, hora, turno };
}

export function lerPatoMissoes() {
    try {
        if (!fs.existsSync(ARQ_PATO_MISSOES)) {
            return { patoAtivo: null, ultimoSpawnTs: 0, ultimaMsgGrupoTs: 0, totalPatosPegos: 0, contagemMsgsPato: 0, metaMsgsPato: crypto.randomInt(150, 251), missoesUsuarios: {} };
        }
        const d = JSON.parse(fs.readFileSync(ARQ_PATO_MISSOES, 'utf8'));
        if (!d.missoesUsuarios) d.missoesUsuarios = {};
        return d;
    } catch (_) {
        return { patoAtivo: null, ultimoSpawnTs: 0, ultimaMsgGrupoTs: 0, totalPatosPegos: 0, contagemMsgsPato: 0, metaMsgsPato: crypto.randomInt(150, 251), missoesUsuarios: {} };
    }
}

export function salvarPatoMissoes(db) {
    try {
        const tmp = ARQ_PATO_MISSOES + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
        fs.renameSync(tmp, ARQ_PATO_MISSOES);
    } catch (_) {}
}

function sortear4MissoesDoDia() {
    const tiposUsados = new Set();
    const pickUnico = (arr, qtd) => {
        const copia = [...arr];
        const res = [];
        while (res.length < qtd && copia.length > 0) {
            const idx = crypto.randomInt(0, copia.length);
            const cand = copia.splice(idx, 1)[0];
            if (!tiposUsados.has(cand.tipo)) {
                tiposUsados.add(cand.tipo);
                res.push(cand);
            }
        }
        return res;
    };

    const faceis = CATALOGO_MISSOES.filter(m => m.dif === 'facil');
    const medias = CATALOGO_MISSOES.filter(m => m.dif === 'media');
    const dificeis = CATALOGO_MISSOES.filter(m => m.dif === 'dificil');

    const escolhidas = [...pickUnico(faceis, 2), ...pickUnico(medias, 1), ...pickUnico(dificeis, 1)];
    return escolhidas.map(m => ({
        id: m.id,
        emoji: m.emoji,
        nome: m.nome,
        desc: m.desc,
        tipo: m.tipo,
        meta: m.meta,
        premio: m.premio,
        progresso: 0,
        concluida: false
    }));
}

export function obterMissoesUsuarioHoje(db, jid, nome = '') {
    const { dataStr } = obterInfoTempoSP();
    if (!db.missoesUsuarios[jid] || db.missoesUsuarios[jid].data !== dataStr) {
        if (db.missoesUsuarios[jid]) {
            if (!Array.isArray(db.historicoMissoes)) db.historicoMissoes = [];
            db.historicoMissoes.push(db.missoesUsuarios[jid]);
            if (db.historicoMissoes.length > 500) db.historicoMissoes.shift();
        }
        db.missoesUsuarios[jid] = {
            id: jid,
            nome: nome || 'Membro',
            data: dataStr,
            turnosVistos: [],
            bonus4Fechado: false,
            lista: sortear4MissoesDoDia()
        };
    }
    const reg = db.missoesUsuarios[jid];
    if (nome && nome !== 'Membro') reg.nome = nome;
    if (!Array.isArray(reg.turnosVistos)) reg.turnosVistos = [];
    return reg;
}

/**
 * Atualiza progresso das 4 missões diárias de um usuário.
 * Retorna lista de missões recém-concluídas e se fechou 4/4 agora.
 */
export function registrarProgressoMissao(jid, nome, eventos = {}) {
    const db = lerPatoMissoes();
    const reg = obterMissoesUsuarioHoje(db, jid, nome);
    const { turno } = obterInfoTempoSP();

    if (eventos.msgs && !reg.turnosVistos.includes(turno)) {
        reg.turnosVistos.push(turno);
    }

    const concluidasAgora = [];
    let coinsGanhos = 0;

    for (const m of reg.lista) {
        if (m.concluida) continue;

        let inc = 0;
        if (m.tipo === 'msgs' && eventos.msgs) inc = eventos.msgs;
        else if (m.tipo === 'msgs_dia' && eventos.msgs && (turno === 'manha' || turno === 'tarde')) inc = eventos.msgs;
        else if (m.tipo === 'msgs_noite' && eventos.msgs && turno === 'noite') inc = eventos.msgs;
        else if (m.tipo === 'msgs_madrugada' && eventos.msgs && turno === 'madrugada') inc = eventos.msgs;
        else if (m.tipo === 'msgs_2x' && eventos.msgs && eventos.is2x) inc = eventos.msgs;
        else if (m.tipo === 'turnos') {
            m.progresso = Math.min(m.meta, reg.turnosVistos.length);
        }
        else if (m.tipo === 'daily' && eventos.daily) inc = 1;
        else if (m.tipo === 'reply_recebido' && eventos.replyRecebido) inc = eventos.replyRecebido;
        else if (m.tipo === 'reply_enviado' && eventos.replyEnviado) inc = eventos.replyEnviado;
        else if (m.tipo === 'mencao' && eventos.mencao) inc = eventos.mencao;
        else if (m.tipo === 'fig' && eventos.fig) inc = eventos.fig;
        else if (m.tipo === 'audio' && eventos.audio) inc = eventos.audio;
        else if (m.tipo === 'midia' && eventos.midia) inc = eventos.midia;
        else if (m.tipo === 'consulta' && eventos.consulta) inc = 1;
        else if (m.tipo === 'ressuscitar' && eventos.ressuscitar) inc = 1;
        else if (m.tipo === 'pix' && eventos.pix) inc = 1;
        else if (m.tipo === 'compra' && eventos.compra) inc = 1;
        else if (m.tipo === 'pato' && eventos.pato) inc = 1;
        else if (m.tipo === 'zoeira' && eventos.zoeira) inc = eventos.zoeira;
        else if (m.tipo === 'ranking_check' && eventos.rankingCheck) inc = 1;
        else if (m.tipo === 'combo_rapido' && eventos.msgs) {
            const agoraR = Date.now();
            if (!Array.isArray(reg.tsRapidos)) reg.tsRapidos = [];
            reg.tsRapidos = reg.tsRapidos.filter(t => agoraR - t <= 3 * 60 * 1000);
            reg.tsRapidos.push(agoraR);
            m.progresso = Math.min(m.meta, reg.tsRapidos.length);
        }
        else if (m.tipo === 'social_unicos' && Array.isArray(eventos.interagidos) && eventos.interagidos.length > 0) {
            if (!Array.isArray(reg.pessoasUnicas)) reg.pessoasUnicas = [];
            const meuNum = String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
            for (const pId of eventos.interagidos) {
                const pNum = String(pId || '').split('@')[0].split(':')[0].replace(/\D/g, '');
                const chaveSoc = pNum || pId;
                if (chaveSoc && chaveSoc !== meuNum && pId !== jid && !reg.pessoasUnicas.includes(chaveSoc)) {
                    reg.pessoasUnicas.push(chaveSoc);
                }
            }
            m.progresso = Math.min(m.meta, reg.pessoasUnicas.length);
        }

        if (inc > 0) {
            m.progresso = Math.min(m.meta, (m.progresso || 0) + inc);
        }

        if (m.progresso >= m.meta && !m.concluida) {
            m.concluida = true;
            coinsGanhos += m.premio;
            concluidasAgora.push(m);
        }
    }

    let fechouTodas4Agora = false;
    const totalConcluidas = reg.lista.filter(x => x.concluida).length;
    if (totalConcluidas === 4 && !reg.bonus4Fechado) {
        reg.bonus4Fechado = true;
        fechouTodas4Agora = true;
        coinsGanhos += 20; // Bônus por fechar 4/4!
    }

    if (coinsGanhos > 0) {
        const eco = lerEconomia();
        const uEco = garantirUsuarioEco(eco, jid, nome);
        uEco.coins += coinsGanhos;
        uEco.totalGanho = (uEco.totalGanho || 0) + coinsGanhos;
        salvarEconomia(eco);
    }

    salvarPatoMissoes(db);
    return { concluidasAgora, fechouTodas4Agora, totalConcluidas, coinsGanhos };
}

function gerarPatoRNG(grupoId) {
    // RNG criptográfico puro (0 a 99)
    const roll = crypto.randomInt(0, 100);
    let raridade = 'comum';
    let titulo = '🦆 UM PATO APARECEU NO GRUPO!';
    let msgsPremio = 15;
    let coinsPremio = 5;

    if (roll < 65) {
        raridade = 'comum';
        titulo = '🦆 *UM PATO SELVAGEM APARECEU!*';
        msgsPremio = crypto.randomInt(15, 51); // 15 a 50 msgs
        coinsPremio = crypto.randomInt(5, 11); // 5 a 10 GC
    } else if (roll < 90) {
        raridade = 'dourado';
        titulo = '🦆✨ *UM PATO DOURADO BROTOU DO NADA!*';
        msgsPremio = crypto.randomInt(51, 121); // 51 a 120 msgs
        coinsPremio = crypto.randomInt(15, 26); // 15 a 25 GC
    } else {
        raridade = 'lendario';
        titulo = '👑🦆 *PATO LENDÁRIO SUPREMO APARECEU!*';
        msgsPremio = crypto.randomInt(121, 251); // 121 a 250 msgs
        coinsPremio = crypto.randomInt(30, 51);  // 30 a 50 GC
    }

    const agora = Date.now();
    return {
        id: `pato_${agora}_${crypto.randomInt(100, 999)}`,
        grupoId,
        raridade,
        titulo,
        msgsPremio,
        coinsPremio,
        criadoEm: agora,
        expiraEm: agora + 4 * 60 * 1000 // Foge em 4 minutos se ninguém pegar
    };
}

/**
 * Tick do scheduler (rodado a cada ~1 minuto): RNG puro independente de horário ou movimento!
 */
export async function tickPegaOPato({ sockGlobal, grupoId, enviarSeguro }) {
    if (!sockGlobal || !grupoId) return;
    const db = lerPatoMissoes();
    const agora = Date.now();

    // 1. Verifica se há pato ativo que fugiu por tempo
    if (db.patoAtivo) {
        if (agora >= db.patoAtivo.expiraEm) {
            const gFuga = db.patoAtivo.grupoId || grupoId;
            db.patoAtivo = null;
            salvarPatoMissoes(db);
            await enviarSeguro(gFuga, {
                text: '💨🦆 *O pato cansou de esperar e voou embora!*'
            }).catch(() => {});
            if (estadoChuvaPatos.ativa && estadoChuvaPatos.grupoId === gFuga) {
                if (estadoChuvaPatos.timerProximo) clearTimeout(estadoChuvaPatos.timerProximo);
                estadoChuvaPatos.timerProximo = setTimeout(() => {
                    dispararProximoPatoChuva(enviarSeguro).catch(() => {});
                }, 2500);
            }
        }
        return;
    }

    // 2. Cooldown mínimo de 12 min apenas para não encavalar 2 patos no mesmo segundo, mas 100% RNG puro a qualquer hora (madrugada, manhã, tarde, noite)
    if (db.ultimoSpawnTs && agora - db.ultimoSpawnTs < 12 * 60 * 1000) return;

    // Chance pura de ~0.9% por minuto (média imprevisível de ~8 a 14 patos em 24h, podendo vir 2 seguidos ou demorar horas)
    const dadoPuro = crypto.randomInt(0, 1000);
    if (dadoPuro < 9) {
        const pato = gerarPatoRNG(grupoId);
        db.patoAtivo = pato;
        db.ultimoSpawnTs = agora;
        db.contagemMsgsPato = 0;
        db.metaMsgsPato = crypto.randomInt(150, 251);
        salvarPatoMissoes(db);

        await enviarSeguro(grupoId, {
            text: `${pato.titulo}\n\n🎯 Seja o *primeiro* a digitar *!pato* (ou *!pegar*) para capturar ele antes que fuja!\n⏳ _Ele foge em 4 minutos!_`
        }).catch(() => {});
    }
}


/**
 * Incrementa contador silencioso de mensagens do grupo.
 * Quando atingir a meta secreta (entre 150 e 250 msgs), spawna o pato sem revelar a meta e sorteia uma nova!
 */
export async function registrarMensagemPatoMetaSecreta({ sockGlobal, grupoId, enviarSeguro }) {
    if (!sockGlobal || !grupoId) return false;
    const db = lerPatoMissoes();
    const agora = Date.now();

    if (typeof db.metaMsgsPato !== 'number' || db.metaMsgsPato < 150 || db.metaMsgsPato > 250) {
        db.metaMsgsPato = crypto.randomInt(150, 251);
    }
    if (typeof db.contagemMsgsPato !== 'number') {
        db.contagemMsgsPato = 0;
    }

    // Se já tem um pato ativo na tela, não acumula até ele ser pego ou fugir
    if (db.patoAtivo && agora < db.patoAtivo.expiraEm) {
        return false;
    }

    db.contagemMsgsPato += 1;

    if (db.contagemMsgsPato >= db.metaMsgsPato) {
        const pato = gerarPatoRNG(grupoId);
        db.patoAtivo = pato;
        db.ultimoSpawnTs = agora;
        db.contagemMsgsPato = 0;
        db.metaMsgsPato = crypto.randomInt(150, 251); // Nova meta secreta entre 150 e 250
        salvarPatoMissoes(db);

        await enviarSeguro(grupoId, {
            text: `${pato.titulo}\n\n🎯 Seja o *primeiro* a digitar *!pato* (ou *!pegar*) para capturar ele antes que fuja!\n⏳ _Ele foge em 4 minutos!_`
        }).catch(() => {});
        return true;
    }

    salvarPatoMissoes(db);
    return false;
}


let estadoChuvaPatos = {
    ativa: false,
    grupoId: '',
    restantes: 0,
    total: 10,
    timerProximo: null
};

async function dispararProximoPatoChuva(enviarSeguro) {
    if (!estadoChuvaPatos.ativa || estadoChuvaPatos.restantes <= 0) {
        if (estadoChuvaPatos.ativa && estadoChuvaPatos.grupoId) {
            const gFim = estadoChuvaPatos.grupoId;
            estadoChuvaPatos.ativa = false;
            estadoChuvaPatos.grupoId = '';
            await enviarSeguro(gFim, {
                text: '🎄🦆 *FIM DA CHUVA DE 10 PATOS DE NATAL!* Todos os 10 patos passaram pelo grupo! Feliz Natal pra tropa! 🎅✨'
            }).catch(() => {});
        }
        return;
    }

    const numeroAtual = estadoChuvaPatos.total - estadoChuvaPatos.restantes + 1;
    estadoChuvaPatos.restantes -= 1;

    const db = lerPatoMissoes();
    const agoraCh = Date.now();
    const pato = {
        id: `pato_natal_${agoraCh}_${crypto.randomInt(100, 999)}`,
        grupoId: estadoChuvaPatos.grupoId,
        raridade: 'lendario',
        titulo: '🎄👑🦆 *PATO LENDÁRIO SUPREMO ESPECIAL DE NATAL (PRÊMIOS 3X)!*',
        msgsPremio: crypto.randomInt(121, 251) * 3,
        coinsPremio: crypto.randomInt(30, 51) * 3,
        criadoEm: agoraCh,
        expiraEm: agoraCh + 4 * 60 * 1000
    };
    pato.ehChuvaNatal = true;
    pato.numeroChuva = numeroAtual;
    pato.totalChuva = estadoChuvaPatos.total;
    db.patoAtivo = pato;
    db.ultimoSpawnTs = Date.now();
    salvarPatoMissoes(db);

    await enviarSeguro(estadoChuvaPatos.grupoId, {
        text: `🎄🦆 *CHUVA DE PATOS DE NATAL [${numeroAtual}/${estadoChuvaPatos.total}]!*\n${pato.titulo}\n\n🎯 Seja o *primeiro* a digitar *!pato* ou *!pegar*! _(Assim que pegarem, o próximo vem em 2,5s!)_`
    }).catch(() => {});
}

export async function iniciarChuvaDePatos(grupoId, quantidade = 10, enviarSeguro) {
    if (estadoChuvaPatos.timerProximo) {
        clearTimeout(estadoChuvaPatos.timerProximo);
        estadoChuvaPatos.timerProximo = null;
    }
    estadoChuvaPatos = {
        ativa: true,
        grupoId,
        restantes: quantidade,
        total: quantidade,
        timerProximo: null
    };
    await dispararProximoPatoChuva(enviarSeguro);
}

export async function forcarSpawnPato(grupoId, enviarSeguro) {
    const db = lerPatoMissoes();
    const pato = gerarPatoRNG(grupoId);
    db.patoAtivo = pato;
    db.ultimoSpawnTs = Date.now();
    salvarPatoMissoes(db);
    await enviarSeguro(grupoId, {
        text: `${pato.titulo}\n\n🎯 Seja o *primeiro* a digitar *!pato* (ou *!pegar*) para capturar ele antes que fuja!\n⏳ _Ele foge em 4 minutos!_`
    });
}


export async function forcarSpawnPatoLendario(grupoId, enviarSeguro) {
    const db = lerPatoMissoes();
    const agora = Date.now();
    const pato = {
        id: `pato_lend_${agora}_${crypto.randomInt(100, 999)}`,
        grupoId,
        raridade: 'lendario',
        titulo: '👑🦆 *PATO LENDÁRIO SUPREMO APARECEU!*',
        msgsPremio: crypto.randomInt(121, 251), // 121 a 250 msgs
        coinsPremio: crypto.randomInt(30, 51),  // 30 a 50 GC
        criadoEm: agora,
        expiraEm: agora + 4 * 60 * 1000
    };
    db.patoAtivo = pato;
    db.ultimoSpawnTs = agora;
    db.contagemMsgsPato = 0;
    db.metaMsgsPato = crypto.randomInt(150, 251);
    salvarPatoMissoes(db);

    await enviarSeguro(grupoId, {
        text: `${pato.titulo}\n\n🎯 Seja o *primeiro* a digitar *!pato* (ou *!pegar*) para capturar ele antes que fuja!\n⏳ _Ele foge em 4 minutos!_`
    });
}

export async function tentarCapturarPato({
    chatId, participanteId, nomeContato,
    lerRanking, salvarRanking, lerConquistas, salvarConquistas,
    darConquista, notificarNovasConquistas, enviarSeguro
}) {
    const db = lerPatoMissoes();
    const pato = db.patoAtivo;

    if (!pato || (pato.grupoId && pato.grupoId !== chatId) || Date.now() >= pato.expiraEm) {
        await enviarSeguro(chatId, { text: '🦆 Não tem nenhum pato solto no grupo agora! Fique atento que ele aparece do nada...' });
        return;
    }

    // Capturado! Limpa imediatamente para ninguém pegar duplicado
    db.patoAtivo = null;
    db.totalPatosPegos = (db.totalPatosPegos || 0) + 1;
    salvarPatoMissoes(db);

    // 1. Soma mensagens no ranking semanal + histórico de Level
    const rk = lerRanking();
    if (!rk.usuarios[participanteId]) {
        rk.usuarios[participanteId] = { id: participanteId, nome: nomeContato || 'Membro', mensagens: 0 };
    }
    rk.usuarios[participanteId].nome = nomeContato || rk.usuarios[participanteId].nome;
    rk.usuarios[participanteId].mensagens = (rk.usuarios[participanteId].mensagens || 0) + pato.msgsPremio;
    if (!rk.historico) rk.historico = {};
    rk.historico[participanteId] = (rk.historico[participanteId] || 0) + pato.msgsPremio;
    salvarRanking(rk, true);

    // 2. Soma GuriCoins
    const eco = lerEconomia();
    const uEco = garantirUsuarioEco(eco, participanteId, nomeContato);
    uEco.coins += pato.coinsPremio;
    uEco.totalGanho = (uEco.totalGanho || 0) + pato.coinsPremio;
    salvarEconomia(eco);

    // 3. Atualiza missão diária de pato e contador diário de patos
    const resMissao = registrarProgressoMissao(participanteId, nomeContato, { pato: 1 });
    const dbPatoDia = lerPatoMissoes();
    const regPatoDia = obterMissoesUsuarioHoje(dbPatoDia, participanteId, nomeContato);
    regPatoDia.patosHoje = (regPatoDia.patosHoje || 0) + 1;
    regPatoDia.patosCapturados = (regPatoDia.patosCapturados || 0) + 1;
    if (pato.raridade === 'lendario') regPatoDia.lendariosCapturados = (regPatoDia.lendariosCapturados || 0) + 1;
    salvarPatoMissoes(dbPatoDia);

    // 4. Conquistas do Pega o Pato + Mestre das Missões (se fechou 4/4)
    const novasConqs = [];
    try {
        const c = lerConquistas();
        if (darConquista(c, participanteId, 'cacador_patos')) novasConqs.push('cacador_patos');
        if (pato.raridade === 'lendario' && darConquista(c, participanteId, 'pato_lendario')) novasConqs.push('pato_lendario');
        if ((lerPatoMissoes().missoesUsuarios?.[participanteId]?.patosHoje || 0) >= 3 && darConquista(c, participanteId, 'sniper_patos')) novasConqs.push('sniper_patos');
        if (pato.ehChuvaNatal) {
            if (darConquista(c, participanteId, 'pato_anonovo_2027')) novasConqs.push('pato_anonovo_2027');
            if (darConquista(c, participanteId, 'drop_anonovo_2027')) novasConqs.push('drop_anonovo_2027');
            const _hojeP = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
            if (_hojeP === '2026-12-25' && darConquista(c, participanteId, 'natal_guri_2026')) novasConqs.push('natal_guri_2026');
        }
        if (resMissao.fechouTodas4Agora && darConquista(c, participanteId, 'mestre_missoes')) novasConqs.push('mestre_missoes');
        if (novasConqs.length > 0) salvarConquistas(c, false);
    } catch (_) {}

    const badgeRaridade = pato.raridade === 'lendario' ? '👑 LENDÁRIO' : (pato.raridade === 'dourado' ? '✨ DOURADO' : '🦆 COMUM');

    await enviarSeguro(chatId, {
        text: `🎯 *PATO CAPTURADO!* (${badgeRaridade})\n\n🏆 *Caçador:* @${participanteId.split('@')[0]}\n💬 *Prêmio Ranking:* *+${pato.msgsPremio} mensagens*\n🪙 *Prêmio Carteira:* *+${pato.coinsPremio} GuriCoins*\n💰 *Novo saldo:* *${uEco.coins} GC*`,
        mentions: [participanteId]
    });

    if (novasConqs.length > 0) {
        await notificarNovasConquistas(chatId, participanteId, novasConqs).catch(() => {});
    }
    if (estadoChuvaPatos.ativa && estadoChuvaPatos.grupoId === chatId) {
        if (estadoChuvaPatos.timerProximo) clearTimeout(estadoChuvaPatos.timerProximo);
        estadoChuvaPatos.timerProximo = setTimeout(() => {
            dispararProximoPatoChuva(enviarSeguro).catch(() => {});
        }, 2500);
    }
}

export function formatarPainelMissoes(jid, nome = '') {
    const db = lerPatoMissoes();
    const reg = obterMissoesUsuarioHoje(db, jid, nome);
    salvarPatoMissoes(db);

    const concluidas = reg.lista.filter(m => m.concluida).length;
    let txt = `📋 *MISSÕES DIÁRIAS DE ${reg.nome.toUpperCase()}* (${concluidas}/4)\n`;
    txt += `_Renova todo dia à meia-noite (Brasília)_\n\n`;

    reg.lista.forEach((m, idx) => {
        const status = m.concluida ? '✅' : '⬜';
        const barra = `[${m.progresso}/${m.meta}]`;
        txt += `${status} *${idx + 1}. ${m.emoji} ${m.nome}* — ${barra}\n`;
        txt += `   ↳ _${m.desc}_ (*+${m.premio} GC*)\n`;
    });

    txt += `\n🏅 *Bônus 4/4:* ${reg.bonus4Fechado ? '✅ *Resgatado!* (+20 GC + Conquista)' : 'Complete todas as 4 hoje para ganhar *+20 GuriCoins* + conquista *CLT Exemplar*!'}`;
    return txt;
}
