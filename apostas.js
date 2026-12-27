import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const mesasBlackjackGrupo = new Map(); // chave: chatId -> objeto da mesa multiplayer/solo
const desafiosPvp = new Map();         // chave: chatId_desafiadoId
const duelosPptAtivos = new Map();     // chave: jidJogador -> dueloObj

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
    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();

    const comandosValidos = [
        '!bj', '!blackjack', '!21',
        '!entrar', '!iniciar', '!comecar',
        '!cancelar', '!cancelarbj', '!sairbj', '!fecharbj',
        '!hit', '!pedir', '!carta',
        '!stand', '!parar', '!ficar',
        '!double', '!dobrar',
        '!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt',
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
        if (aposta > 500) {
            await enviarSeguro(chatId, { text: '⚠️ A aposta máxima por mesa no Blackjack é de *500 GuriCoins*!' });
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
        if (!mesa || mesa.fase !== 'jogando') {
            await enviarSeguro(chatId, { text: '🃏 Não há nenhuma partida de Blackjack em andamento agora! Abra uma com *!bj <valor>*.' });
            return true;
        }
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
        if (!mesa || mesa.fase !== 'jogando') {
            await enviarSeguro(chatId, { text: '🃏 Não há nenhuma partida de Blackjack em andamento agora!' });
            return true;
        }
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
        if (!mesa || mesa.fase !== 'jogando') {
            await enviarSeguro(chatId, { text: '🃏 Não há nenhuma partida de Blackjack em andamento agora!' });
            return true;
        }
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
    // 2. APOSTAS PVP JUSTAS (!apostar @pessoa <valor>, !coinflip, !ppt + !aceitar)
    // =========================================================================
    if (['!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt'].includes(base)) {
        const ctx = extrairContextInfo(msg) || msg?.message?.extendedTextMessage?.contextInfo || {};
        const rawAlvo = (Array.isArray(ctx.mentionedJid) && ctx.mentionedJid[0]) || ctx.participant || '';
        const tokensSemMencao = partes.slice(1).filter(p => !p.startsWith('@'));
        const valorArg = tokensSemMencao.find(p => /^\d+$/.test(p) || ['all', 'tudo', 'metade', 'half'].includes(p.toLowerCase()));
        const aposta = parseValorAposta(valorArg, eu.coins);
        const ehPptAmistoso = (base === '!ppt' && !valorArg);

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
        if (!ehPptAmistoso && aposta > 1000) {
            await enviarSeguro(chatId, { text: '⚠️ O limite máximo por duelo PvP é de *1.000 GuriCoins*!' });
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
    for (const [jid, dp] of duelosPptAtivos.entries()) {
        if (dp && dp.chatId && !ativas.some(a => a.tipo === 'PPT em andamento' && a.chatId === dp.chatId)) {
            ativas.push({
                tipo: 'PPT em andamento',
                chatId: dp.chatId,
                jogadores: [dp.p1?.id, dp.p2?.id].filter(Boolean)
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
            for (const p of [dp.p1, dp.p2]) {
                if (p && p.id) {
                    const u = garantirUsuarioEco(db, p.id, p.nome);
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
