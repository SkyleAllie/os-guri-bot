import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const LIMITES_APOSTAS_INDIVIDUAIS = {
    roleta: 1500, roulette: 1500,
    bj: 2500, blackjack: 2500, '21': 2500,
    rinha: 2500, galo: 2500,
    pvp: 5000
};
function calcularHouseEdge(aposta, multAlvo = 2) {
    const fatorValor = Math.min(0.20, (Math.max(0, aposta) / 2500) * 0.20);
    const fatorMult = Math.min(0.18, Math.max(0, (multAlvo - 1.5) * 0.025));
    return Math.min(0.38, 0.06 + fatorValor + fatorMult);
}
const mesasBlackjackGrupo = new Map(); // chave: chatId -> objeto da mesa multiplayer/solo
const desafiosPvp = new Map();         // chave: chatId_desafiadoId
const duelosPptAtivos = new Map();     // chave: jidJogador -> dueloObj
const desafiosRinha = new Map();       // chave: chatId_desafiadoId -> rinhaObj

const NAIPES = ['♠️', '♥️', '♦️', '♣️'];
const VALORES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function criarBaralhoEmbaralhado() {
    const baralho = [];
    for (const n of NAIPES) {
        for (const v of VALORES) {
            baralho.push({ v, n });
        }
    }
    for (let i = baralho.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [baralho[i], baralho[j]] = [baralho[j], baralho[i]];
    }
    return baralho;
}

function calcularPontosMao(mao) {
    let total = 0;
    let ases = 0;
    for (const c of mao) {
        if (c.v === 'A') {
            total += 11;
            ases++;
        } else if (['K', 'Q', 'J'].includes(c.v)) {
            total += 10;
        } else {
            total += Number(c.v);
        }
    }
    while (total > 21 && ases > 0) {
        total -= 10;
        ases--;
    }
    return total;
}

function formatarMao(mao, ocultarSegunda = false) {
    if (ocultarSegunda && mao.length >= 2) {
        return `[${mao[0].v}${mao[0].n}] [🎴 ??]`;
    }
    return mao.map(c => `[${c.v}${c.n}]`).join(' ');
}


function garantirGaloUsuario(u, nomeDono = 'Membro') {
    if (!u.galo || typeof u.galo !== 'object') {
        const nomesIniciais = ['Carijó', 'Indio Gigante', 'Garnizé', 'Galo de Briga', 'Pena de Aço', 'Bico Fino'];
        const baseNome = nomesIniciais[crypto.randomInt(0, nomesIniciais.length)];
        u.galo = {
            nome: `${baseNome} de ${nomeDono.split(' ')[0]}`,
            nivel: 1,
            forca: 10,
            agilidade: 10,
            resistencia: 10,
            vitorias: 0,
            derrotas: 0,
            ultimoTreinoTs: 0
        };
    }
    return u.galo;
}

function simularLutaGalos(g1, g2) {
    let hp1 = 75 + g1.resistencia * 3 + g1.nivel * 4;
    let hp2 = 75 + g2.resistencia * 3 + g2.nivel * 4;
    const rounds = [];

    for (let r = 1; r <= 5 && hp1 > 0 && hp2 > 0; r++) {
        // Turno Galo 1 -> Galo 2
        const esquiva2 = Math.min(0.28, Math.max(0.05, (g2.agilidade - g1.agilidade) * 0.015 + 0.10));
        if (Math.random() < esquiva2) {
            rounds.push(`• *Round ${r}:* 💨 *${g2.nome}* deu um salto ninja e esquivou da esporada de *${g1.nome}*!`);
        } else {
            const crit1 = Math.random() < (0.12 + g1.agilidade * 0.005);
            const dano1 = Math.max(8, Math.round((g1.forca * 1.4 + crypto.randomInt(6, 19)) * (crit1 ? 1.55 : 1)));
            hp2 = Math.max(0, hp2 - dano1);
            rounds.push(`• *Round ${r}:* ${crit1 ? '💥 *CRÍTICO!* ' : '🐓 '}*${g1.nome}* cravou a espora em *${g2.nome}* (*-${dano1} HP* | restam *${hp2}*)`);
        }
        if (hp2 <= 0) break;

        // Turno Galo 2 -> Galo 1
        const esquiva1 = Math.min(0.28, Math.max(0.05, (g1.agilidade - g2.agilidade) * 0.015 + 0.10));
        if (Math.random() < esquiva1) {
            rounds.push(`  ↳ 💨 *${g1.nome}* desviou no ar do contra-ataque de *${g2.nome}*!`);
        } else {
            const crit2 = Math.random() < (0.12 + g2.agilidade * 0.005);
            const dano2 = Math.max(8, Math.round((g2.forca * 1.4 + crypto.randomInt(6, 19)) * (crit2 ? 1.55 : 1)));
            hp1 = Math.max(0, hp1 - dano2);
            rounds.push(`  ↳ ${crit2 ? '💥 *CRÍTICO!* ' : '🥊 '}*${g2.nome}* revidou com bicada brutal (*-${dano2} HP* | restam *${hp1}*)`);
        }
    }

    const g1Venceu = hp1 >= hp2;
    return { g1Venceu, hp1, hp2, rounds };
}

function parseValorAposta(arg, saldoAtual) {
    if (!arg) return 0;
    const low = arg.toLowerCase();
    if (['tudo', 'all', 'allin'].includes(low)) return saldoAtual;
    if (['metade', 'half'].includes(low)) return Math.floor(saldoAtual / 2);
    if (/^\d+$/.test(low)) return parseInt(low, 10);
    return 0;
}

async function iniciarRodadaBlackjack(mesa, chatId, enviarSeguro) {
    if (!mesa || mesa.fase !== 'lobby') return;
    if (mesa.timerLobby) {
        clearTimeout(mesa.timerLobby);
        mesa.timerLobby = null;
    }

    mesa.fase = 'jogando';
    mesa.atualizadoEm = Date.now();
    mesa.baralho = criarBaralhoEmbaralhado();
    mesa.dealer = [mesa.baralho.pop(), mesa.baralho.pop()];

    const mencoes = [];
    const linhasJogadores = [];

    for (const j of mesa.jogadores) {
        j.mao = [mesa.baralho.pop(), mesa.baralho.pop()];
        const pts = calcularPontosMao(j.mao);
        mencoes.push(j.id);

        if (pts === 21) {
            j.status = 'blackjack';
            linhasJogadores.push(`• @${j.id.split('@')[0]} — ${formatarMao(j.mao)} *(21 NATURAL! ✨)*`);
        } else {
            j.status = 'jogando';
            linhasJogadores.push(`• @${j.id.split('@')[0]} — ${formatarMao(j.mao)} *(${pts} pts)*`);
        }
    }

    // Se todos já tiraram 21 natural de primeira, encerra direto!
    if (mesa.jogadores.every(j => j.status !== 'jogando')) {
        return await encerrarMesaBlackjack(mesa, chatId, enviarSeguro);
    }

    await enviarSeguro(chatId, {
        text: `🃏 *MESA DE BLACKJACK INICIADA!* • Aposta: *${mesa.apostaBase} GC*\n\n🤖 *Dealer:* ${formatarMao(mesa.dealer, true)}\n\n👥 *Jogadores na mesa:*\n${linhasJogadores.join('\n')}\n\n👉 Quem ainda está jogando: digite *!hit* (+1 carta), *!stand* (parar) ou *!double* (dobrar aposta)!`,
        mentions: mencoes
    });
}

async function encerrarMesaBlackjack(mesa, chatId, enviarSeguro) {
    mesasBlackjackGrupo.delete(chatId);
    if (mesa.timerLobby) {
        clearTimeout(mesa.timerLobby);
        mesa.timerLobby = null;
    }

    // Dealer puxa até ter pelo menos 17 (regra justa padrão)
    while (calcularPontosMao(mesa.dealer) < 17) {
        mesa.dealer.push(mesa.baralho.pop());
    }

    const temAmaldicoadoMesa = mesa.jogadores.some(j => j.status !== 'estourou' && typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(j.id));
    if (temAmaldicoadoMesa) {
        mesa.dealer = [{ v: 'A', n: '♠️' }, { v: 'K', n: '♠️' }];
    }
    const ptsDealer = calcularPontosMao(mesa.dealer);
    const dealerEstourou = ptsDealer > 21;

    const db = lerEconomia();
    const mencoes = [];
    const resumo = [];

    for (const j of mesa.jogadores) {
        mencoes.push(j.id);
        const u = garantirUsuarioEco(db, j.id, j.nome);
        const ptsJ = calcularPontosMao(j.mao);

        if (j.status === 'estourou' || ptsJ > 21) {
            resumo.push(`💥 @${j.id.split('@')[0]} (${ptsJ} pts): ${formatarMao(j.mao)} → *Estourou (- ${j.aposta} GC)*`);
        } else if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(j.id)) {
            resumo.push(`💀 @${j.id.split('@')[0]} (${ptsJ} pts): ${formatarMao(j.mao)} → *Perdeu (- ${j.aposta} GC)*`);
        } else if (j.status === 'blackjack') {
            if (ptsDealer === 21 && mesa.dealer.length === 2) {
                u.coins += j.aposta;
                resumo.push(`🤝 @${j.id.split('@')[0]} (21): ${formatarMao(j.mao)} → *Empate Natural (devolvido ${j.aposta} GC)*`);
            } else {
                const premio = Math.max(j.aposta + 1, Math.floor(j.aposta * 2.5));
                u.coins += premio;
                u.totalGanho = (u.totalGanho || 0) + (premio - j.aposta);
                resumo.push(`✨ @${j.id.split('@')[0]} (21 Natural): ${formatarMao(j.mao)} → *Venceu! (+${premio - j.aposta} GC)*`);
            }
        } else if (j.mao.length >= 5 && ptsJ <= 21) {
            const premio = Math.max(j.aposta + 1, Math.floor(j.aposta * 2.2));
            u.coins += premio;
            u.totalGanho = (u.totalGanho || 0) + (premio - j.aposta);
            resumo.push(`🃏⚡ @${j.id.split('@')[0]} (5 Cartas • ${ptsJ} pts): ${formatarMao(j.mao)} → *Charlie! (+${premio - j.aposta} GC)*`);
        } else if (dealerEstourou || ptsJ > ptsDealer) {
            const premio = j.aposta * 2;
            u.coins += premio;
            u.totalGanho = (u.totalGanho || 0) + j.aposta;
            resumo.push(`🏆 @${j.id.split('@')[0]} (${ptsJ} pts): ${formatarMao(j.mao)} → *Venceu! (+${j.aposta} GC)*`);
        } else if (ptsJ === ptsDealer) {
            u.coins += j.aposta;
            resumo.push(`🤝 @${j.id.split('@')[0]} (${ptsJ} pts): ${formatarMao(j.mao)} → *Empate (devolvido ${j.aposta} GC)*`);
        } else {
            resumo.push(`💀 @${j.id.split('@')[0]} (${ptsJ} pts): ${formatarMao(j.mao)} → *Perdeu (- ${j.aposta} GC)*`);
        }
    }

    salvarEconomia(db);

    await enviarSeguro(chatId, {
        text: `🃏 *BLACKJACK — RESULTADO FINAL DA MESA*\n\n🤖 *Dealer (${ptsDealer} pts${dealerEstourou ? ' • ESTOUROU!' : ''}):* ${formatarMao(mesa.dealer)}\n━━━━━━━━━━━━━━━\n${resumo.join('\n')}`,
        mentions: mencoes
    });
    return true;
}

export async function processarComandosApostas({
    textoOriginal, chatId, participanteId, nomeContato, msg,
    sock, enviarSeguro, extrairContextInfo, resolverJidReal, autorizado = false
}) {
    let partes = textoOriginal.trim().split(/\s+/);
    let base = partes[0].toLowerCase();
    const _kLim = base.replace(/^!/, '');
    global._limiteJogoAtual = LIMITES_APOSTAS_INDIVIDUAIS[_kLim] || (['!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt'].includes(base) ? LIMITES_APOSTAS_INDIVIDUAIS.pvp : 2500);
    if (base === '!bet' && partes[1]) {
        const subA = partes[1].toLowerCase();
        const subsApostas = ['bj', 'blackjack', '21', 'roleta', 'roulette', 'rinha', 'galo', 'treinargalo', 'nomegalo', 'ppt', 'coinflip', 'cf', 'duelo'];
        if (subsApostas.includes(subA)) {
            base = '!' + subA;
            partes = [base, ...partes.slice(2)];
        }
    }

    const comandosValidos = [
        '!bj', '!blackjack', '!21',
        '!entrar', '!iniciar', '!comecar',
        '!cancelar', '!cancelarbj', '!sairbj', '!fecharbj',
        '!hit', '!pedir', '!carta',
        '!stand', '!parar', '!ficar',
        '!double', '!dobrar',
        '!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt',
        '!roleta', '!roulette',
        '!rinha', '!galo', '!treinargalo', '!nomegalo', '!batizargalo',
        '!aceitar', '!recusar', '!negar'
    ];
    if (!comandosValidos.includes(base)) return false;

    const agora = Date.now();

    // Limpa mesas travadas (> 3 minutos) e desafios expirados (> 2 minutos)
    for (const [k, m] of mesasBlackjackGrupo.entries()) {
        if (agora - m.atualizadoEm > 3 * 60 * 1000) {
            if (m.timerLobby) clearTimeout(m.timerLobby);
            mesasBlackjackGrupo.delete(k);
        }
    }
    for (const [k, d] of desafiosPvp.entries()) {
        if (agora - d.criadoEm > 2 * 60 * 1000) desafiosPvp.delete(k);
    }
    const db = lerEconomia();
    const eu = garantirUsuarioEco(db, participanteId, nomeContato);

    // =========================================================================
    // 1. BLACKJACK SOLO OU MULTIPLAYER (!bj <valor>, !entrar, !iniciar, !hit, !stand, !double)
    // =========================================================================
    if (['!bj', '!blackjack', '!21'].includes(base)) {
        const mesaExistente = mesasBlackjackGrupo.get(chatId);

        if (mesaExistente) {
            if (mesaExistente.fase === 'lobby') {
                if (mesaExistente.jogadores.some(j => j.id === participanteId)) {
                    await enviarSeguro(chatId, {
                        text: `🃏 Você já está na mesa de Blackjack (*${mesaExistente.apostaBase} GC*)!\nAguardando mais jogadores entrarem com *!entrar* ou digite *!iniciar* para começar agora.`
                    });
                    return true;
                }
                if (mesaExistente.jogadores.length >= 5) {
                    await enviarSeguro(chatId, { text: '⚠️ A mesa atual já está lotada (5/5 jogadores)!' });
                    return true;
                }
                if (eu.coins < mesaExistente.apostaBase) {
                    await enviarSeguro(chatId, { text: `❌ Essa mesa é de *${mesaExistente.apostaBase} GuriCoins*, e você tem *${eu.coins} GC*.` });
                    return true;
                }

                eu.coins -= mesaExistente.apostaBase;
                salvarEconomia(db);
                mesaExistente.jogadores.push({
                    id: participanteId,
                    nome: nomeContato,
                    aposta: mesaExistente.apostaBase,
                    mao: [],
                    status: 'lobby'
                });
                mesaExistente.atualizadoEm = agora;

                await enviarSeguro(chatId, {
                    text: `🃏 *@${participanteId.split('@')[0]}* entrou na mesa de Blackjack! (*${mesaExistente.jogadores.length}/5* jogadores • *${mesaExistente.apostaBase} GC*)\n👉 Outros podem entrar com *!entrar* ou @${mesaExistente.hostId.split('@')[0]} pode digitar *!iniciar*!`,
                    mentions: [participanteId, mesaExistente.hostId]
                });
                return true;
            } else {
                await enviarSeguro(chatId, { text: '⏳ Já existe uma rodada de Blackjack rolando no grupo! Aguarde terminar para abrir outra mesa.' });
                return true;
            }
        }

        const aposta = parseValorAposta(partes[1], eu.coins);
        if (aposta < 1) {
            await enviarSeguro(chatId, {
                text: '🃏 *BLACKJACK (21) — SOLO OU MULTIPLAYER*\n\n• *!bj <valor>* — Abre uma mesa (mínimo *1 GC* ou *!bj all*)\n• *!entrar* — Outros jogadores entram na mesma mesa\n• *!iniciar* — Começa na hora (sem esperar os 25s)\n• *!cancelar* — Cancela a mesa antes ou durante o jogo e devolve as apostas\n• *!hit* / *!stand* / *!double* — Suas jogadas na rodada'
            });
            return true;
        }

        if (eu.coins < aposta) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        eu.coins -= aposta;
        salvarEconomia(db);

        const novaMesa = {
            chatId,
            hostId: participanteId,
            apostaBase: aposta,
            fase: 'lobby',
            atualizadoEm: agora,
            baralho: [],
            dealer: [],
            jogadores: [{
                id: participanteId,
                nome: nomeContato,
                aposta,
                mao: [],
                status: 'lobby'
            }],
            timerLobby: null
        };

        novaMesa.timerLobby = setTimeout(() => {
            iniciarRodadaBlackjack(novaMesa, chatId, enviarSeguro).catch(() => {});
        }, 25000);

        mesasBlackjackGrupo.set(chatId, novaMesa);

        await enviarSeguro(chatId, {
            text: `🃏 *MESA DE BLACKJACK ABERTA!* • Aposta: *${aposta} GuriCoins*\n\n👤 *Host:* @${participanteId.split('@')[0]} (1/5)\n👉 Quem quiser entrar na mesa digite *!entrar* (ou *!bj*)!\n⚡ Para jogar solo agora sem esperar, digite *!iniciar* _(inicia sozinho em 25s)_.`,
            mentions: [participanteId]
        });
        return true;
    }

    // !entrar (entra na mesa de Blackjack aberta no grupo)
    if (base === '!entrar') {
        const mesa = mesasBlackjackGrupo.get(chatId);
        if (!mesa) return false; // Deixa outros sistemas usarem !entrar se não houver mesa de BJ

        if (mesa.fase !== 'lobby') {
            await enviarSeguro(chatId, { text: '⏳ Essa mesa já começou a partida! Aguarde a próxima.' });
            return true;
        }
        if (mesa.jogadores.some(j => j.id === participanteId)) {
            await enviarSeguro(chatId, { text: '🃏 Você já está sentado nessa mesa! Digite *!iniciar* se quiser começar agora.' });
            return true;
        }
        if (mesa.jogadores.length >= 5) {
            await enviarSeguro(chatId, { text: '⚠️ A mesa já está cheia (5/5 jogadores)!' });
            return true;
        }
        if (eu.coins < mesa.apostaBase) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! A aposta da mesa é *${mesa.apostaBase} GC* e você tem *${eu.coins} GC*.` });
            return true;
        }

        eu.coins -= mesa.apostaBase;
        salvarEconomia(db);
        mesa.jogadores.push({
            id: participanteId,
            nome: nomeContato,
            aposta: mesa.apostaBase,
            mao: [],
            status: 'lobby'
        });
        mesa.atualizadoEm = agora;

        await enviarSeguro(chatId, {
            text: `🃏 *@${participanteId.split('@')[0]}* entrou na mesa de Blackjack! (*${mesa.jogadores.length}/5* jogadores • *${mesa.apostaBase} GC*)\n👉 Digite *!iniciar* para distribuir as cartas agora!`,
            mentions: [participanteId]
        });
        return true;
    }

    // !iniciar / !comecar (distribui as cartas imediatamente)
    if (['!iniciar', '!comecar'].includes(base)) {
        const mesa = mesasBlackjackGrupo.get(chatId);
        if (!mesa || mesa.fase !== 'lobby') return false;
        if (!mesa.jogadores.some(j => j.id === participanteId)) {
            await enviarSeguro(chatId, { text: '⚠️ Entre na mesa com *!entrar* primeiro!' });
            return true;
        }
        await iniciarRodadaBlackjack(mesa, chatId, enviarSeguro);
        return true;
    }

    // !cancelar / !cancelarbj / !sairbj / !fecharbj (antes ou durante a partida)
    if (['!cancelar', '!cancelarbj', '!sairbj', '!fecharbj'].includes(base)) {
        const mesa = mesasBlackjackGrupo.get(chatId);
        if (!mesa) {
            if (base === '!cancelar') return false; // Deixa outros sistemas usarem !cancelar se não houver mesa de BJ
            await enviarSeguro(chatId, { text: '🃏 Não há nenhuma mesa de Blackjack aberta no momento.' });
            return true;
        }

        const estaNaMesa = mesa.jogadores.some(j => j.id === participanteId);
        const ehHost = mesa.hostId === participanteId;

        if (!estaNaMesa && !autorizado) {
            await enviarSeguro(chatId, { text: '⚠️ Apenas quem está na mesa (ou um ADM) pode cancelar o Blackjack!' });
            return true;
        }

        // Se for mesa multiplayer em andamento e quem pediu não é o host nem ADM, remove só esse jogador devolvendo a aposta dele
        if (mesa.fase === 'jogando' && mesa.jogadores.length > 1 && !ehHost && !autorizado) {
            const idxJog = mesa.jogadores.findIndex(j => j.id === participanteId);
            const jogSaindo = mesa.jogadores[idxJog];
            mesa.jogadores.splice(idxJog, 1);
            const uDev = garantirUsuarioEco(db, jogSaindo.id, jogSaindo.nome);
            uDev.coins += jogSaindo.aposta;
            salvarEconomia(db);

            if (mesa.jogadores.every(j => j.status !== 'jogando')) {
                return await encerrarMesaBlackjack(mesa, chatId, enviarSeguro);
            }

            await enviarSeguro(chatId, {
                text: `🚪 *@${participanteId.split('@')[0]}* saiu da mesa de Blackjack e recebeu de volta *${jogSaindo.aposta} GC*.\n🃏 A partida continua para os demais jogadores!`,
                mentions: [participanteId]
            });
            return true;
        }

        // Cancela a mesa inteira (no lobby ou durante o jogo) e devolve 100% das apostas de todos
        if (mesa.timerLobby) {
            clearTimeout(mesa.timerLobby);
            mesa.timerLobby = null;
        }
        mesasBlackjackGrupo.delete(chatId);

        const mencoesDev = [];
        for (const j of mesa.jogadores) {
            const uDev = garantirUsuarioEco(db, j.id, j.nome);
            uDev.coins += j.aposta;
            mencoesDev.push(j.id);
        }
        salvarEconomia(db);

        const faseTxt = mesa.fase === 'lobby' ? 'antes de iniciar' : 'em andamento';
        await enviarSeguro(chatId, {
            text: `🚫🃏 *MESA DE BLACKJACK CANCELADA!*\n\nA partida (${faseTxt}) foi cancelada por @${participanteId.split('@')[0]}.\n💸 Todas as apostas foram *100% devolvidas*!`,
            mentions: [...new Set([participanteId, ...mencoesDev])]
        });
        return true;
    }

    // !hit / !pedir / !carta
    if (['!hit', '!pedir', '!carta'].includes(base)) {
        const mesa = mesasBlackjackGrupo.get(chatId);
        if (!mesa || mesa.fase !== 'jogando') return false;
        const jogador = mesa.jogadores.find(j => j.id === participanteId);
        if (!jogador) {
            await enviarSeguro(chatId, { text: '⚠️ Você não está participando desta mesa de Blackjack!' });
            return true;
        }
        if (jogador.status !== 'jogando') {
            await enviarSeguro(chatId, { text: '⏳ Você já encerrou sua mão nesta rodada! Aguardando os outros jogadores da mesa.' });
            return true;
        }

        jogador.mao.push(mesa.baralho.pop());
        mesa.atualizadoEm = agora;
        const pts = calcularPontosMao(jogador.mao);

        if (pts > 21) {
            jogador.status = 'estourou';
            if (mesa.jogadores.every(j => j.status !== 'jogando')) {
                return await encerrarMesaBlackjack(mesa, chatId, enviarSeguro);
            }
            await enviarSeguro(chatId, {
                text: `💥 *@${participanteId.split('@')[0]} ESTOUROU!* (${pts} pts): ${formatarMao(jogador.mao)}\n⏳ Aguardando os demais jogadores da mesa...`,
                mentions: [participanteId]
            });
            return true;
        }

        if (pts === 21) {
            jogador.status = 'parou';
            if (mesa.jogadores.every(j => j.status !== 'jogando')) {
                return await encerrarMesaBlackjack(mesa, chatId, enviarSeguro);
            }
            await enviarSeguro(chatId, {
                text: `🔥 *@${participanteId.split('@')[0]} BATEU 21!* ${formatarMao(jogador.mao)}\n⏳ Aguardando os demais jogadores da mesa...`,
                mentions: [participanteId]
            });
            return true;
        }

        await enviarSeguro(chatId, {
            text: `🃏 *@${participanteId.split('@')[0]}* puxou carta → ${formatarMao(jogador.mao)} *(${pts} pts)*\n👉 *!hit* (pedir mais) ou *!stand* (parar)`,
            mentions: [participanteId]
        });
        return true;
    }

    // !double / !dobrar
    if (['!double', '!dobrar'].includes(base)) {
        const mesa = mesasBlackjackGrupo.get(chatId);
        if (!mesa || mesa.fase !== 'jogando') return false;
        const jogador = mesa.jogadores.find(j => j.id === participanteId);
        if (!jogador || jogador.status !== 'jogando') {
            await enviarSeguro(chatId, { text: '⚠️ Você não tem uma mão ativa nesta mesa!' });
            return true;
        }
        if (jogador.mao.length > 2) {
            await enviarSeguro(chatId, { text: '⚠️ Você só pode usar *!double* antes de pedir cartas extras (com 2 cartas na mão)!' });
            return true;
        }
        if (eu.coins < jogador.aposta) {
            await enviarSeguro(chatId, { text: `❌ Você precisa de mais *${jogador.aposta} GC* na carteira para dobrar!` });
            return true;
        }

        eu.coins -= jogador.aposta;
        jogador.aposta *= 2;
        salvarEconomia(db);

        jogador.mao.push(mesa.baralho.pop());
        mesa.atualizadoEm = agora;
        const pts = calcularPontosMao(jogador.mao);
        jogador.status = pts > 21 ? 'estourou' : 'parou';

        if (mesa.jogadores.every(j => j.status !== 'jogando')) {
            return await encerrarMesaBlackjack(mesa, chatId, enviarSeguro);
        }

        await enviarSeguro(chatId, {
            text: `⚡ *@${participanteId.split('@')[0]} DOBROU!* → ${formatarMao(jogador.mao)} *(${pts} pts${pts > 21 ? ' • ESTOUROU!' : ''})*\n⏳ Aguardando os demais jogadores...`,
            mentions: [participanteId]
        });
        return true;
    }

    // !stand / !parar / !ficar
    if (['!stand', '!parar', '!ficar'].includes(base)) {
        const mesa = mesasBlackjackGrupo.get(chatId);
        if (!mesa || mesa.fase !== 'jogando') return false;
        const jogador = mesa.jogadores.find(j => j.id === participanteId);
        if (!jogador || jogador.status !== 'jogando') {
            await enviarSeguro(chatId, { text: '⚠️ Você já parou ou não está nesta mesa!' });
            return true;
        }

        jogador.status = 'parou';
        mesa.atualizadoEm = agora;

        if (mesa.jogadores.every(j => j.status !== 'jogando')) {
            return await encerrarMesaBlackjack(mesa, chatId, enviarSeguro);
        }

        await enviarSeguro(chatId, {
            text: `🛑 *@${participanteId.split('@')[0]}* parou com *${calcularPontosMao(jogador.mao)} pts*.\n⏳ Aguardando os demais jogadores da mesa...`,
            mentions: [participanteId]
        });
        return true;
    }


    // =========================================================================
    // 3. ROLETA DE CASSINO (!roleta <valor> <vermelho|preto|verde|0-36>)
    // =========================================================================
    if (['!roleta', '!roulette'].includes(base)) {
        const aposta = parseValorAposta(partes[1], eu.coins);
        const escolhaRaw = (partes[2] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        if (!partes[1] || !escolhaRaw) {
            const painelRoleta = [
                '🎡 *ROLETA DO CASSINO DOS GURI* 🎰',
                '━━━━━━━━━━━━━━━━━━━━━━',
                '💰 *Aposta:* sem limite máximo! (mín. *1 GC* ou *!roleta all vermelho*)',
                '',
                '🎨 *Apostas por Cor:*',
                '• *!roleta <valor> vermelho* 🔴 — Paga *2x*',
                '• *!roleta <valor> preto* ⚫ — Paga *2x*',
                '• 🟢 _Não pode ser verde_',
                '',
                '🎯 *Aposta em Número Exato (0 a 36):*',
                '• *!roleta <valor> 29* — Paga *14x* se cravar o número!',
                '',
                `🪙 *Seu saldo atual:* *${eu.coins} GuriCoins*`
            ].join('\n');
            await enviarSeguro(chatId, { text: painelRoleta });
            return true;
        }

        if (aposta < 1) {
            await enviarSeguro(chatId, { text: '⚠️ Valor inválido! Use por exemplo: *!roleta 50 vermelho* ou *!roleta 100 29*.' });
            return true;
        }

        if (eu.coins < aposta) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        let tipoAposta = '';
        let alvoCor = '';
        let alvoNum = -1;

        if (['vermelho', 'red', 'vm', 'v'].includes(escolhaRaw)) {
            tipoAposta = 'cor';
            alvoCor = 'vermelho';
        } else if (['preto', 'black', 'pr', 'p'].includes(escolhaRaw)) {
            tipoAposta = 'cor';
            alvoCor = 'preto';
        } else if (['verde', 'green', 'vd'].includes(escolhaRaw)) {
            tipoAposta = 'cor';
            alvoCor = 'verde';
        } else if (/^\d+$/.test(escolhaRaw)) {
            const n = parseInt(escolhaRaw, 10);
            if (n < 0 || n > 36) {
                await enviarSeguro(chatId, { text: '⚠️ Escolha um número entre *0* e *36* (ou *vermelho* / *preto*)!' });
                return true;
            }
            tipoAposta = 'numero';
            alvoNum = n;
        } else {
            await enviarSeguro(chatId, { text: '⚠️ Escolha inválida! Use *vermelho*, *preto* ou um número de *0 a 36*.' });
            return true;
        }

        // Desconta a aposta
        eu.coins -= aposta;

        // Sorteia número real da roleta europeia (0 a 36)
        let numeroSorteado = crypto.randomInt(0, 37);
        const VERMELHOS_CHK = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
        const edgeRoleta = calcularHouseEdge(aposta, tipoAposta === 'numero' ? 14 : 2);
        const corInicial = numeroSorteado === 0 ? 'verde' : (VERMELHOS_CHK.has(numeroSorteado) ? 'vermelho' : 'preto');
        const acertariaInicial = (tipoAposta === 'cor' && corInicial === alvoCor) || (tipoAposta === 'numero' && numeroSorteado === alvoNum);
        if (acertariaInicial && Math.random() < edgeRoleta) {
            for (let rTry = 0; rTry < 25; rTry++) {
                const candR = crypto.randomInt(0, 37);
                const corCandR = candR === 0 ? 'verde' : (VERMELHOS_CHK.has(candR) ? 'vermelho' : 'preto');
                if ((tipoAposta === 'cor' && corCandR !== alvoCor) || (tipoAposta === 'numero' && candR !== alvoNum)) {
                    numeroSorteado = candR;
                    break;
                }
            }
        }
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) {
            for (let t = 0; t < 50; t++) {
                const cand = crypto.randomInt(0, 37);
                const corCand = cand === 0 ? 'verde' : (VERMELHOS_CHK.has(cand) ? 'vermelho' : 'preto');
                if ((tipoAposta === 'cor' && corCand !== alvoCor) || (tipoAposta === 'numero' && cand !== alvoNum)) {
                    numeroSorteado = cand;
                    break;
                }
            }
        }
        const VERMELHOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
        const corSorteada = numeroSorteado === 0 ? 'verde' : (VERMELHOS.has(numeroSorteado) ? 'vermelho' : 'preto');
        const emojiCor = corSorteada === 'verde' ? '🟢' : (corSorteada === 'vermelho' ? '🔴' : '⚫');

        let ganhou = false;
        let multiplicador = 0;

        if (tipoAposta === 'cor' && alvoCor === corSorteada) {
            ganhou = true;
            multiplicador = corSorteada === 'verde' ? 14 : 2;
        } else if (tipoAposta === 'numero' && alvoNum === numeroSorteado) {
            ganhou = true;
            multiplicador = 14;
        }

        const tagUser = '@' + participanteId.split('@')[0];
        const descEscolha = tipoAposta === 'cor'
            ? (alvoCor === 'vermelho' ? '🔴 Vermelho' : (alvoCor === 'preto' ? '⚫ Preto' : '🟢 Verde'))
            : `🎯 Número *${alvoNum}*`;

        if (ganhou) {
            const premioTotal = aposta * multiplicador;
            const lucro = premioTotal - aposta;
            eu.coins += premioTotal;
            eu.totalGanho = (eu.totalGanho || 0) + lucro;
            salvarEconomia(db);

            const extraVerde = alvoCor === 'verde' ? '\n🤯 *MILAGRE ABSOLUTO!* ELE APOSTOU NO VERDE E CAIU NO ZERO!!' : '';
            await enviarSeguro(chatId, {
                text: [
                    '🎡✨ *ROLETA DO CASSINO — DEU GREEN!* ✨🎡',
                    '',
                    `👤 *Apostador:* ${tagUser}`,
                    `🎲 *Sua aposta:* ${descEscolha} (*${aposta} GC*)`,
                    `📍 *Bolinha parou em:* *${numeroSorteado}* ${emojiCor} (*${corSorteada.toUpperCase()}*)`,
                    extraVerde,
                    `💰 *Prêmio (${multiplicador}x):* *+${lucro} GuriCoins* de lucro!`,
                    `🪙 *Novo saldo:* *${eu.coins} GC*`
                ].filter(Boolean).join('\n'),
                mentions: [participanteId]
            });
        } else {
            salvarEconomia(db);
            if (alvoCor === 'verde') {
                await enviarSeguro(chatId, {
                    text: [
                        `🚨 *NÃO PODE SER VERDE ${tagUser} IMBECIL!* 🚨`,
                        '',
                        `📍 *Bolinha parou em:* *${numeroSorteado}* ${emojiCor} (*${corSorteada.toUpperCase()}*)`,
                        `💸 *Perdeu:* *-${aposta} GuriCoins* (tava escrito que não podia ser verde 😂)`,
                        `🪙 *Saldo restante:* *${eu.coins} GC*`
                    ].join('\n'),
                    mentions: [participanteId]
                });
            } else {
                await enviarSeguro(chatId, {
                    text: [
                        '🎡💀 *ROLETA DO CASSINO — PERDEU!*',
                        '',
                        `👤 *Apostador:* ${tagUser}`,
                        `🎲 *Sua aposta:* ${descEscolha} (*${aposta} GC*)`,
                        `📍 *Bolinha parou em:* *${numeroSorteado}* ${emojiCor} (*${corSorteada.toUpperCase()}*)`,
                        `💸 *Prejuízo:* *-${aposta} GuriCoins*`,
                        `🪙 *Saldo restante:* *${eu.coins} GC*`
                    ].join('\n'),
                    mentions: [participanteId]
                });
            }
        }
        return true;
    }


    // =========================================================================
    // 4. RINHA DE GALO DA CENTRAL (PATROCINADA PELO VININÃO)
    // =========================================================================
    if (['!nomegalo', '!batizargalo'].includes(base)) {
        const novoNome = partes.slice(1).join(' ').trim().slice(0, 28);
        if (!novoNome) {
            await enviarSeguro(chatId, { text: '🐓 Use: *!nomegalo <nome do seu galo>* (ex: *!nomegalo Carijó do Vininão*).' });
            return true;
        }
        const galo = garantirGaloUsuario(eu, nomeContato);
        galo.nome = novoNome;
        salvarEconomia(db);
        await enviarSeguro(chatId, { text: `🐓🏷️ Seu galo agora se chama *${galo.nome}*! (Use *!galo* para ver a ficha)` });
        return true;
    }

    if (base === '!treinargalo') {
        const galo = garantirGaloUsuario(eu, nomeContato);
        const cdTreino = 15 * 60 * 1000;
        if (galo.ultimoTreinoTs && agora - galo.ultimoTreinoTs < cdTreino) {
            const restMin = Math.ceil((cdTreino - (agora - galo.ultimoTreinoTs)) / 60000);
            await enviarSeguro(chatId, { text: `⏳ *${galo.nome}* está descansando no poleiro! Aguarde *${restMin} min* para treinar de novo.` });
            return true;
        }
        if (eu.coins < 15) {
            await enviarSeguro(chatId, { text: `❌ O treino na academia do Vininão custa *15 GuriCoins* e você tem *${eu.coins} GC*.` });
            return true;
        }
        eu.coins -= 15;
        galo.ultimoTreinoTs = agora;
        galo.nivel += 1;
        const attrs = ['forca', 'agilidade', 'resistencia'];
        const escolhido = attrs[crypto.randomInt(0, attrs.length)];
        galo[escolhido] += 2;
        galo.forca += 1;
        salvarEconomia(db);
        const labelAttr = escolhido === 'forca' ? '⚔️ Força (+3)' : (escolhido === 'agilidade' ? '💨 Agilidade (+2)' : '🛡️ Resistência (+2)');
        await enviarSeguro(chatId, {
            text: [
                '🐓💪 *TREINO CONCLUÍDO NO TERREIRO DO VININÃO!*',
                '',
                `🐔 *Galo:* *${galo.nome}* (Nível *${galo.nivel}*)`,
                `📈 *Evolução:* ${labelAttr}`,
                `📊 *Status:* ⚔️ ${galo.forca} | 💨 ${galo.agilidade} | 🛡️ ${galo.resistencia}`,
                `🪙 *Saldo restante:* *${eu.coins} GC*`
            ].join('\n')
        });
        return true;
    }

    if (base === '!galo') {
        const galo = garantirGaloUsuario(eu, nomeContato);
        salvarEconomia(db);
        await enviarSeguro(chatId, {
            text: [
                '🐓🏆 *FICHA DO GALO — RINHA DO VININÃO*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `🐔 *Nome:* *${galo.nome}* (Lvl *${galo.nivel}*)`,
                `👤 *Dono:* @${participanteId.split('@')[0]}`,
                `⚔️ *Força:* ${galo.forca}   |   💨 *Agilidade:* ${galo.agilidade}   |   🛡️ *Resistência:* ${galo.resistencia}`,
                `🏅 *Cartel:* *${galo.vitorias}V* / *${galo.derrotas}D*`,
                '',
                '👉 *!nomegalo <nome>* — Muda o nome do galo',
                '👉 *!treinargalo* — Treina por *15 GC* (sobe nível e status)',
                '👉 *!rinha <valor>* — Luta contra um galo do Vininão (*2x*)',
                '👉 *!rinha @pessoa <valor>* — Desafia o galo de outro membro'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (base === '!rinha') {
        const ctx = extrairContextInfo(msg) || msg?.message?.extendedTextMessage?.contextInfo || {};
        const rawAlvo = (Array.isArray(ctx.mentionedJid) && ctx.mentionedJid[0]) || ctx.participant || '';
        const tokensSemMencao = partes.slice(1).filter(p => !p.startsWith('@'));
        const valorArg = tokensSemMencao.find(p => /^\d+$/.test(p) || ['all', 'tudo', 'metade', 'half'].includes(p.toLowerCase()));
        const aposta = parseValorAposta(valorArg, eu.coins);

        if (!valorArg || aposta < 1) {
            const galo = garantirGaloUsuario(eu, nomeContato);
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: [
                    '🐓🔥 *RINHA DE GALO DA CENTRAL* 🔥🐓',
                    '_Patrocínio Oficial: Vininão Bets™_',
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    `🐔 *Seu Galo:* *${galo.nome}* (Lvl ${galo.nivel} • ${galo.vitorias}V/${galo.derrotas}D)`,
                    '',
                    '🥊 *Modos de Combate (sem limite de aposta):*',
                    '• *!rinha <valor>* — Enfrenta um galo do Vininão (paga *2x*)',
                    '• *!rinha @pessoa <valor>* — Desafia o galo de outro membro',
                    '• *!galo* — Ver ficha | *!treinargalo* — Treinar (*15 GC*) | *!nomegalo <nome>*'
                ].join('\n')
            });
            return true;
        }


        if (eu.coins < aposta) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        const meuGalo = garantirGaloUsuario(eu, nomeContato);

        // Modo PvP contra outro membro
        if (rawAlvo) {
            const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
            if (alvoId === participanteId) {
                await enviarSeguro(chatId, { text: '🤡 Seu galo não vai brigar contra ele mesmo!' });
                return true;
            }
            const alvo = garantirUsuarioEco(db, alvoId, 'Membro');
            if ((alvo.coins || 0) < aposta) {
                await enviarSeguro(chatId, { text: `❌ @${alvoId.split('@')[0]} não tem *${aposta} GuriCoins* para cobrir a rinha!`, mentions: [alvoId] });
                return true;
            }
            const galoRival = garantirGaloUsuario(alvo, alvo.nome || 'Rival');
            salvarEconomia(db);

            desafiosRinha.set(`${chatId}_${alvoId}`, {
                desafianteId: participanteId,
                desafianteNome: nomeContato,
                desafiadoId: alvoId,
                aposta,
                criadoEm: agora
            });

            await enviarSeguro(chatId, {
                text: [
                    '🐓⚔️ *DESAFIO NO TERREIRO DO VININÃO!* ⚔️🐓',
                    '',
                    `🔴 *Desafiante:* @${participanteId.split('@')[0]} com *${meuGalo.nome}* (Lvl ${meuGalo.nivel})`,
                    `🔵 *Desafiado:* @${alvoId.split('@')[0]} com *${galoRival.nome}* (Lvl ${galoRival.nivel})`,
                    `💰 *Bolsa da luta:* *${aposta} GuriCoins* cada (vencedor leva *${aposta * 2} GC*!)`,
                    '',
                    `👉 @${alvoId.split('@')[0]}, digite *!aceitar* ou *!recusar*!`
                ].join('\n'),
                mentions: [participanteId, alvoId]
            });
            return true;
        }

        // Modo Banca contra Galo do Vininão
        const rivaisVininao = [
            { nome: 'Carijó Turbinado do Vininão', nivel: meuGalo.nivel, forca: Math.max(9, meuGalo.forca + crypto.randomInt(-2, 2)), agilidade: Math.max(9, meuGalo.agilidade + crypto.randomInt(-2, 2)), resistencia: Math.max(9, meuGalo.resistencia + crypto.randomInt(-2, 2)) },
            { nome: 'Indio Gigante de Sapucaia', nivel: meuGalo.nivel, forca: Math.max(10, meuGalo.forca + crypto.randomInt(-1, 2)), agilidade: Math.max(8, meuGalo.agilidade + crypto.randomInt(-2, 1)), resistencia: Math.max(10, meuGalo.resistencia + crypto.randomInt(-1, 2)) },
            { nome: 'Garnizé Ninja do Vininão', nivel: meuGalo.nivel, forca: Math.max(8, meuGalo.forca + crypto.randomInt(-2, 1)), agilidade: Math.max(11, meuGalo.agilidade + crypto.randomInt(0, 3)), resistencia: Math.max(8, meuGalo.resistencia + crypto.randomInt(-2, 1)) }
        ];
        const galoBanca = rivaisVininao[crypto.randomInt(0, rivaisVininao.length)];

        eu.coins -= aposta;
        const resLuta = simularLutaGalos(meuGalo, galoBanca);
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) {
            resLuta.g1Venceu = false;
            resLuta.hp1 = 0;
            resLuta.hp2 = Math.max(15, resLuta.hp2);
        }

        if (resLuta.g1Venceu) {
            const premio = aposta * 2;
            eu.coins += premio;
            eu.totalGanho = (eu.totalGanho || 0) + aposta;
            meuGalo.vitorias += 1;
            meuGalo.vitoriasSeguidas = (meuGalo.vitoriasSeguidas || 0) + 1;
            if (meuGalo.vitoriasSeguidas >= 5 && typeof global.concederConquistaExterna === 'function') global.concederConquistaExterna(chatId, participanteId, 'rinha_5_seguidas').catch(() => {});
            if (meuGalo.vitorias % 3 === 0) {
                meuGalo.nivel += 1;
                meuGalo.forca += 1;
            }
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: [
                    '🐓🏆 *RINHA DO VININÃO — VITÓRIA!* 🏆🐓',
                    '',
                    `🔴 *${meuGalo.nome}* (Lvl ${meuGalo.nivel}) 🆚 🔵 *${galoBanca.nome}*`,
                    '━━━━━━━━━━━━━━━',
                    resLuta.rounds.join('\n'),
                    '━━━━━━━━━━━━━━━',
                    `🎉 *@${participanteId.split('@')[0]}* venceu a rinha e faturou *+${aposta} GuriCoins* de lucro!`,
                    `🪙 *Novo saldo:* *${eu.coins} GC* • *Cartel:* ${meuGalo.vitorias}V/${meuGalo.derrotas}D`
                ].join('\n'),
                mentions: [participanteId]
            });
        } else {
            meuGalo.derrotas += 1;
            meuGalo.vitoriasSeguidas = 0;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: [
                    '🐓💀 *RINHA DO VININÃO — NOCAUTEADO!*',
                    '',
                    `🔴 *${meuGalo.nome}* (Lvl ${meuGalo.nivel}) 🆚 🔵 *${galoBanca.nome}*`,
                    '━━━━━━━━━━━━━━━',
                    resLuta.rounds.join('\n'),
                    '━━━━━━━━━━━━━━━',
                    `💸 *@${participanteId.split('@')[0]}* perdeu *-${aposta} GuriCoins* pro Vininão!`,
                    `🪙 *Saldo restante:* *${eu.coins} GC* • *Cartel:* ${meuGalo.vitorias}V/${meuGalo.derrotas}D`
                ].join('\n'),
                mentions: [participanteId]
            });
        }
        return true;
    }

    // =========================================================================
    // 2. APOSTAS PVP JUSTAS (!apostar @pessoa <valor>, !coinflip, !ppt + !aceitar)
    // =========================================================================
    if (['!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt'].includes(base)) {
        const ctx = extrairContextInfo(msg) || msg?.message?.extendedTextMessage?.contextInfo || {};
        const rawAlvo = (Array.isArray(ctx.mentionedJid) && ctx.mentionedJid[0]) || ctx.participant || '';
        const tokensSemMencao = partes.slice(1).filter(p => !p.startsWith('@'));
        const valorArg = tokensSemMencao.find(p => /^\d+$/.test(p) || ['all', 'tudo', 'metade', 'half'].includes(p.toLowerCase()));
        const aposta = parseValorAposta(valorArg, eu.coins);
        const ehPptAmistoso = (base === '!ppt' && !valorArg);

        if (!rawAlvo && base === '!bet') {
            const extraParte2 = global._gwyfParte2Ativa
                ? '\n• *!bet roda* / *!bet moneywheel* / *!bet pinguim* / *!bet keno* / *!bet baccarat* / *!bet poker* _(Expansão GWYF)_'
                : '';
            const painelBet = [
                '🎰🎲 *CENTRAL DE APOSTAS & CASSINO (!BET)* 🪙',
                '━━━━━━━━━━━━━━━━━━━━━━',
                '🃏 *Clássicos & PvP:*',
                '• *!bj <valor>* — Blackjack 21 (solo ou mesa multiplayer com *!entrar*)',
                '• *!roleta <valor> <vermelho|preto|0-36>* — Roleta do Cassino (*2x* / *14x*)',
                '• *!rinha <valor>* / *!rinha @pessoa <valor>* — Rinha de Galo do Vininão (*!galo*)',
                '• *!bet @pessoa <valor>* (ou *!apostar*) — Cara ou Coroa 50/50',
                '• *!ppt @pessoa [valor]* — Pedra, Papel ou Tesoura (secreto na DM)',
                '',
                '🔥 *Jogos Gamble With Your Friends (use direto ou com !bet ...):*',
                '• *!crash <valor>* — Foguetinho (*!parar* antes de explodir)',
                '• *!minas <valor> [1-5]* — Campo Minado (*!abrir 1-9* e *!sacar*)',
                '• *!corrida <valor> <1-4>* — Corrida de Patos (*3.5x*)',
                '• *!slots <valor>* — Caça-Níquel (*0.5x* a *10x*)',
                '• *!plinko <valor>* — Bolinha nos pinos (*0.4x* a *15x*)',
                '• *!torre <valor>* — Dragon Tower (*!subir 1-3* e *!sacar*)',
                '• *!dados <valor>* — Street Craps (*2x*)',
                '• *!hilo <valor>* — Carta *!maior* ou *!menor* (*!sacar*)' + extraParte2,
                '',
                `🪙 *Seu saldo:* *${eu.coins} GuriCoins* (limites por jogo: Plinko *500* • Slots *600* • Crash *800* • Minas/Torre *1k* • Roleta *1.5k* • BJ/Rinha/Dados *2.5k* • PvP *5k*)`
            ].join('\n');
            await enviarSeguro(chatId, { text: painelBet });
            return true;
        }
        if (!rawAlvo || (!ehPptAmistoso && aposta < 1)) {
            const ajudaPvp = [
                '🎲 *APOSTAS DOS GURI (100% JUSTAS)* 🪙',
                '',
                '🃏 *Blackjack (Solo ou Multiplayer):*',
                '• *!bj <valor>* — Abre mesa (mín. *1 GC*) • *!entrar* para entrar • *!iniciar* para começar',
                '',
                '⚔️ *Duelo PvP (Contra outro membro):*',
                '• *!apostar @pessoa <valor>* — Cara ou Coroa 50/50 justo',
                '• *!ppt @pessoa [valor]* — Pedra, Papel ou Tesoura (escolha secreta na DM!)',
                '• *!aceitar* / *!recusar* — Responde a um desafio'
            ].join('\n');
            await enviarSeguro(chatId, { text: ajudaPvp });
            return true;
        }

        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        if (alvoId === participanteId) {
            await enviarSeguro(chatId, { text: '🤡 Você não pode apostar contra si mesmo! Use *!bj <valor>* para jogar Blackjack.' });
            return true;
        }
        if (!ehPptAmistoso && eu.coins < aposta) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        const alvo = garantirUsuarioEco(db, alvoId, 'Membro');
        if (!ehPptAmistoso && (alvo.coins || 0) < aposta) {
            await enviarSeguro(chatId, { text: `❌ @${alvoId.split('@')[0]} não tem *${aposta} GuriCoins* para cobrir essa aposta!`, mentions: [alvoId] });
            return true;
        }

        const modalidade = base === '!ppt' ? 'ppt' : 'coinflip';
        const chaveDesafio = `${chatId}_${alvoId}`;
        desafiosPvp.set(chaveDesafio, {
            desafianteId: participanteId,
            desafianteNome: nomeContato,
            desafiadoId: alvoId,
            aposta: ehPptAmistoso ? 0 : aposta,
            modalidade,
            criadoEm: agora
        });

        const nomeMod = modalidade === 'ppt' ? '✊✋✌️ Pedra, Papel ou Tesoura (secreto na DM)' : '🪙 Cara ou Coroa (50/50)';
        await enviarSeguro(chatId, {
            text: `⚔️ *DESAFIO DE APOSTA!* 🪙\n\n👤 *Desafiante:* @${participanteId.split('@')[0]}\n🎯 *Desafiado:* @${alvoId.split('@')[0]}\n🎮 *Modalidade:* ${nomeMod}\n💰 *Valor:* ${ehPptAmistoso ? '*Amistoso (0 GC)*' : `*${aposta} GuriCoins* cada`}\n\n👉 @${alvoId.split('@')[0]}, digite *!aceitar* ou *!recusar* (expira em 2 min).`,
            mentions: [participanteId, alvoId]
        });
        return true;
    }

    // !aceitar
    if (base === '!aceitar') {
        const chaveDesafio = `${chatId}_${participanteId}`;
        const rinhaPvp = desafiosRinha.get(chaveDesafio);
        if (rinhaPvp && (agora - rinhaPvp.criadoEm <= 2 * 60 * 1000)) {
            desafiosRinha.delete(chaveDesafio);
            const p1 = garantirUsuarioEco(db, rinhaPvp.desafianteId, rinhaPvp.desafianteNome);
            const p2 = eu;
            if (p1.coins < rinhaPvp.aposta || p2.coins < rinhaPvp.aposta) {
                await enviarSeguro(chatId, { text: '❌ Um dos donos não tem mais GuriCoins suficientes para cobrir a rinha!' });
                return true;
            }
            p1.coins -= rinhaPvp.aposta;
            p2.coins -= rinhaPvp.aposta;
            const g1 = garantirGaloUsuario(p1, p1.nome);
            const g2 = garantirGaloUsuario(p2, p2.nome);
            const resLuta = simularLutaGalos(g1, g2);
            if (typeof global.usuarioAmaldicoado === 'function') {
                if (global.usuarioAmaldicoado(p1.id) && !global.usuarioAmaldicoado(p2.id)) resLuta.g1Venceu = false;
                else if (global.usuarioAmaldicoado(p2.id) && !global.usuarioAmaldicoado(p1.id)) resLuta.g1Venceu = true;
            }
            const vencedor = resLuta.g1Venceu ? p1 : p2;
            const perdedor = resLuta.g1Venceu ? p2 : p1;
            const gVenc = resLuta.g1Venceu ? g1 : g2;
            const gPerd = resLuta.g1Venceu ? g2 : g1;
            vencedor.coins += rinhaPvp.aposta * 2;
            vencedor.totalGanho = (vencedor.totalGanho || 0) + rinhaPvp.aposta;
            gVenc.vitorias += 1;
            gVenc.vitoriasSeguidas = (gVenc.vitoriasSeguidas || 0) + 1;
            gPerd.derrotas += 1;
            gPerd.vitoriasSeguidas = 0;
            if (gVenc.vitoriasSeguidas >= 5 && typeof global.concederConquistaExterna === 'function') global.concederConquistaExterna(chatId, vencedor.id, 'rinha_5_seguidas').catch(() => {});
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: [
                    '🐓🔥 *RINHA PVP — TERREIRO DO VININÃO!* 🔥🐓',
                    '',
                    `🔴 *${g1.nome}* (@${p1.id.split('@')[0]}) 🆚 🔵 *${g2.nome}* (@${p2.id.split('@')[0]})`,
                    '━━━━━━━━━━━━━━━',
                    resLuta.rounds.join('\n'),
                    '━━━━━━━━━━━━━━━',
                    `🏆 *Vencedor:* *${gVenc.nome}* (@${vencedor.id.split('@')[0]}) levou *+${rinhaPvp.aposta} GuriCoins* de lucro!`
                ].join('\n'),
                mentions: [p1.id, p2.id]
            });
            return true;
        }
        const desafio = desafiosPvp.get(chaveDesafio);
        if (!desafio) {
            await enviarSeguro(chatId, { text: 'ℹ️ Você não tem nenhum desafio de aposta pendente no momento.' });
            return true;
        }

        desafiosPvp.delete(chaveDesafio);
        const p1 = garantirUsuarioEco(db, desafio.desafianteId, desafio.desafianteNome);
        const p2 = garantirUsuarioEco(db, participanteId, nomeContato);

        if (desafio.aposta > 0 && (p1.coins < desafio.aposta || p2.coins < desafio.aposta)) {
            await enviarSeguro(chatId, { text: '❌ Um dos jogadores não tem mais saldo suficiente para cobrir a aposta!' });
            return true;
        }

        if (desafio.modalidade === 'ppt') {
            const duelo = {
                id: `${Date.now()}_${Math.random()}`,
                grupoId: chatId,
                p1Id: p1.id,
                p1Nome: p1.nome,
                p2Id: p2.id,
                p2Nome: p2.nome,
                aposta: desafio.aposta,
                escolhas: {},
                expiraEm: Date.now() + 90 * 1000
            };
            duelosPptAtivos.set(p1.id, duelo);
            duelosPptAtivos.set(p2.id, duelo);

            const msgDm = (advNome) => `✊✋✌️ *DUELO PEDRA, PAPEL OU TESOURA!*\n\nVocê está duelando contra *${advNome}*${desafio.aposta > 0 ? ` valendo *${desafio.aposta} GuriCoins*` : ''}!\n\n👉 Responda aqui no privado com:\n• *pedra*\n• *papel*\n• *tesoura*\n\n⏳ _Você tem 90 segundos para escolher!_`;
            try {
                await enviarSeguro(p1.id, { text: msgDm(p2.nome) });
                await enviarSeguro(p2.id, { text: msgDm(p1.nome) });
            } catch (_) {}

            await enviarSeguro(chatId, {
                text: `✊✋✌️ *DUELO PPT INICIADO!*\n\n@${p1.id.split('@')[0]} vs @${p2.id.split('@')[0]}\n📩 *Mandei mensagem no privado de vocês dois!*\nEscolham *pedra*, *papel* ou *tesoura* lá na DM para eu revelar o vencedor aqui!`,
                mentions: [p1.id, p2.id]
            });
            return true;
        }

        // Coinflip 50/50 justo (crypto.randomInt)
        const cara = crypto.randomInt(0, 2) === 0;
        const vencedor = cara ? p1 : p2;
        const perdedor = cara ? p2 : p1;

        perdedor.coins -= desafio.aposta;
        vencedor.coins += desafio.aposta;
        vencedor.totalGanho = (vencedor.totalGanho || 0) + desafio.aposta;
        salvarEconomia(db);

        await enviarSeguro(chatId, {
            text: `🪙 *MOEDA LANÇADA! DEU ${cara ? 'CARA' : 'COROA'}!*\n\n🏆 *Vencedor:* @${vencedor.id.split('@')[0]} ganhou *+${desafio.aposta} GuriCoins* de @${perdedor.id.split('@')[0]}!\n💰 *Saldo de ${vencedor.nome}:* *${vencedor.coins} GC*`,
            mentions: [vencedor.id, perdedor.id]
        });
        return true;
    }

    // !recusar / !negar
    if (['!recusar', '!negar'].includes(base)) {
        const chaveDesafio = `${chatId}_${participanteId}`;
        const rinhaRec = desafiosRinha.get(chaveDesafio);
        if (rinhaRec) {
            desafiosRinha.delete(chaveDesafio);
            await enviarSeguro(chatId, {
                text: `🐔🏃 @${participanteId.split('@')[0]} arregou e recusou a rinha contra @${rinhaRec.desafianteId.split('@')[0]}!`,
                mentions: [participanteId, rinhaRec.desafianteId]
            });
            return true;
        }
        const desafio = desafiosPvp.get(chaveDesafio);
        if (!desafio) {
            await enviarSeguro(chatId, { text: 'ℹ️ Não há nenhum desafio pendente para recusar.' });
            return true;
        }
        desafiosPvp.delete(chaveDesafio);
        await enviarSeguro(chatId, {
            text: `🏃💨 @${participanteId.split('@')[0]} arregou e recusou a aposta de *${desafio.aposta} GuriCoins*!`,
            mentions: [participanteId]
        });
        return true;
    }

    return false;
}

export async function processarJogadaPptPrivado({ senderJid, senderAltJid, textoOriginal, enviarSeguro }) {
    const limparNum = (j) => String(j || '').split('@')[0].replace(/\D/g, '');
    const numSender = limparNum(senderJid);
    const numAlt = limparNum(senderAltJid);
    let chaveEncontrada = null;
    for (const [k] of duelosPptAtivos.entries()) {
        const nk = limparNum(k);
        if (k === senderJid || k === senderAltJid || (numSender && nk === numSender) || (numAlt && nk === numAlt)) {
            chaveEncontrada = k;
            break;
        }
    }
    if (!chaveEncontrada) return false;

    const duelo = duelosPptAtivos.get(chaveEncontrada);
    const jogadorKey = chaveEncontrada;

    if (Date.now() > duelo.expiraEm) {
        duelosPptAtivos.delete(duelo.p1Id);
        duelosPptAtivos.delete(duelo.p2Id);
        return false;
    }

    const limpo = textoOriginal.trim().toLowerCase().replace(/^!/, '');
    let jogada = '';
    if (['pedra', 'rock', '✊'].includes(limpo)) jogada = 'pedra';
    else if (['papel', 'paper', '✋'].includes(limpo)) jogada = 'papel';
    else if (['tesoura', 'scissors', '✌️'].includes(limpo)) jogada = 'tesoura';
    else return false;

    if (duelo.escolhas[jogadorKey]) {
        await enviarSeguro(senderJid, { text: `✅ Você já escolheu *${duelo.escolhas[jogadorKey].toUpperCase()}*! Aguardando seu oponente escolher...` });
        return true;
    }

    duelo.escolhas[jogadorKey] = jogada;
    const outroId = jogadorKey === duelo.p1Id ? duelo.p2Id : duelo.p1Id;

    if (!duelo.escolhas[outroId]) {
        await enviarSeguro(senderJid, { text: `🔒 Jogada *${jogada.toUpperCase()}* registrada! Aguardando o outro jogador responder no privado...` });
        return true;
    }

    duelosPptAtivos.delete(duelo.p1Id);
    duelosPptAtivos.delete(duelo.p2Id);

    const emojis = { pedra: '✊', papel: '✋', tesoura: '✌️' };
    const j1 = duelo.escolhas[duelo.p1Id];
    const j2 = duelo.escolhas[duelo.p2Id];

    await enviarSeguro(senderJid, { text: `🔒 Jogada *${jogada.toUpperCase()}* registrada! Veja o resultado lá no grupo!` });

    if (j1 === j2) {
        await enviarSeguro(duelo.grupoId, {
            text: `🤝 *EMPATE NO PEDRA, PAPEL E TESOURA!*\n\n@${duelo.p1Id.split('@')[0]}: ${emojis[j1]} *${j1.toUpperCase()}*\n@${duelo.p2Id.split('@')[0]}: ${emojis[j2]} *${j2.toUpperCase()}*\n\nNinguém perdeu GuriCoins!`,
            mentions: [duelo.p1Id, duelo.p2Id]
        });
        return true;
    }

    const p1Ganhou = (j1 === 'pedra' && j2 === 'tesoura') || (j1 === 'papel' && j2 === 'pedra') || (j1 === 'tesoura' && j2 === 'papel');
    const winId = p1Ganhou ? duelo.p1Id : duelo.p2Id;
    const loseId = p1Ganhou ? duelo.p2Id : duelo.p1Id;

    let linhaPremio = '🎉 Vitória no modo amistoso!';
    if (duelo.aposta > 0) {
        const db = lerEconomia();
        const w = garantirUsuarioEco(db, winId, '');
        const l = garantirUsuarioEco(db, loseId, '');
        if (l.coins >= duelo.aposta) {
            l.coins -= duelo.aposta;
            w.coins += duelo.aposta;
            w.totalGanho = (w.totalGanho || 0) + duelo.aposta;
            salvarEconomia(db);
            linhaPremio = `💰 *@${winId.split('@')[0]}* ganhou *+${duelo.aposta} GuriCoins*! (Novo saldo: *${w.coins} GC*)`;
        } else {
            linhaPremio = '⚠️ Um dos jogadores gastou as moedas durante o duelo — aposta anulada!';
        }
    }

    await enviarSeguro(duelo.grupoId, {
        text: `✊✋✌️ *RESULTADO DO DUELO PPT!* 🪙\n\n@${duelo.p1Id.split('@')[0]}: ${emojis[j1]} *${j1.toUpperCase()}*\n@${duelo.p2Id.split('@')[0]}: ${emojis[j2]} *${j2.toUpperCase()}*\n━━━━━━━━━━━━━━━\n🏆 *Vencedor:* @${winId.split('@')[0]}\n${linhaPremio}`,
        mentions: [duelo.p1Id, duelo.p2Id, winId]
    });
    return true;
}


export function obterPartidasAtivas() {
    const ativas = [];
    for (const [chatId, m] of mesasBlackjackGrupo.entries()) {
        ativas.push({
            tipo: 'Blackjack',
            chatId,
            jogadores: (m.jogadores || []).map(j => j.id)
        });
    }
    for (const [chave, d] of desafiosPvp.entries()) {
        const chatId = chave.split('_')[0];
        ativas.push({
            tipo: d.modalidade === 'ppt' ? 'Pedra, Papel ou Tesoura' : 'Aposta PvP',
            chatId,
            jogadores: [d.desafianteId, d.desafiadoId].filter(Boolean)
        });
    }
    for (const [, dp] of duelosPptAtivos.entries()) {
        if (dp && dp.grupoId && !ativas.some(a => a.tipo === 'PPT em andamento' && a.chatId === dp.grupoId)) {
            ativas.push({
                tipo: 'PPT em andamento',
                chatId: dp.grupoId,
                jogadores: [dp.p1Id, dp.p2Id].filter(Boolean)
            });
        }
    }
    return ativas;
}

export function reembolsarPartidasAtivas() {
    let totalReembolsado = 0;
    const db = lerEconomia();
    for (const [chatId, m] of mesasBlackjackGrupo.entries()) {
        if (m.timerLobby) clearTimeout(m.timerLobby);
        for (const j of (m.jogadores || [])) {
            const u = garantirUsuarioEco(db, j.id, j.nome);
            u.coins += Number(j.aposta) || 0;
            totalReembolsado++;
        }
    }
    mesasBlackjackGrupo.clear();
    for (const [, dp] of duelosPptAtivos.entries()) {
        if (dp && dp.aposta > 0 && !dp.reembolsado) {
            dp.reembolsado = true;
            for (const [pid, pnome] of [[dp.p1Id, dp.p1Nome], [dp.p2Id, dp.p2Nome]]) {
                if (pid) {
                    const u = garantirUsuarioEco(db, pid, pnome || '');
                    u.coins += Number(dp.aposta) || 0;
                    totalReembolsado++;
                }
            }
        }
    }
    duelosPptAtivos.clear();
    desafiosPvp.clear();
    if (totalReembolsado > 0) salvarEconomia(db);
    return totalReembolsado;
}

export function jogadorEstaNoBlackjack(chatId, jid) {
    const m = mesasBlackjackGrupo.get(chatId);
    return Boolean(m && Array.isArray(m.jogadores) && m.jogadores.some(j => j.id === jid));
}
