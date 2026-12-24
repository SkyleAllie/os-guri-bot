import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const mesasBlackjack = new Map(); // chave: chatId_participanteId
const desafiosPvp = new Map();    // chave: chatId_desafiadoId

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

export async function processarComandosApostas({
    textoOriginal, chatId, participanteId, nomeContato, msg,
    sock, enviarSeguro, extrairContextInfo, resolverJidReal
}) {
    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();

    const comandosValidos = [
        '!bj', '!blackjack', '!21',
        '!hit', '!pedir', '!carta',
        '!stand', '!parar', '!ficar',
        '!double', '!dobrar',
        '!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt',
        '!aceitar', '!recusar', '!negar'
    ];
    if (!comandosValidos.includes(base)) return false;

    const agora = Date.now();

    // Limpa mesas e desafios expirados (> 3 minutos)
    for (const [k, m] of mesasBlackjack.entries()) {
        if (agora - m.criadoEm > 3 * 60 * 1000) mesasBlackjack.delete(k);
    }
    for (const [k, d] of desafiosPvp.entries()) {
        if (agora - d.criadoEm > 2 * 60 * 1000) desafiosPvp.delete(k);
    }

    const db = lerEconomia();
    const eu = garantirUsuarioEco(db, participanteId, nomeContato);
    const chaveMesa = `${chatId}_${participanteId}`;

    // =========================================================================
    // 1. BLACKJACK SOLO (!bj <valor>, !hit, !stand, !double)
    // =========================================================================
    if (['!bj', '!blackjack', '!21'].includes(base)) {
        if (mesasBlackjack.has(chaveMesa)) {
            const m = mesasBlackjack.get(chaveMesa);
            await enviarSeguro(chatId, {
                text: `🃏 *Você já tem uma mesa de Blackjack aberta!*\n\n🧑 *Sua mão (${calcularPontosMao(m.jogador)}):* ${formatarMao(m.jogador)}\n🤖 *Dealer:* ${formatarMao(m.dealer, true)}\n\nDigite *!hit* (pedir carta), *!stand* (parar) ou *!double* (dobrar aposta).`
            });
            return true;
        }

        const aposta = parseValorAposta(partes[1], eu.coins);
        if (aposta < 5) {
            await enviarSeguro(chatId, { text: '🃏 *BLACKJACK (21) — MODO SOLO*\n\nUse *!bj <valor>* (mínimo *5 GuriCoins* ou *!bj all*).\nEx: *!bj 20*' });
            return true;
        }
        if (aposta > 500) {
            await enviarSeguro(chatId, { text: '⚠️ A aposta máxima por rodada no Blackjack é de *500 GuriCoins*!' });
            return true;
        }
        if (eu.coins < aposta) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        // Desconta aposta na entrada
        eu.coins -= aposta;
        salvarEconomia(db);

        const baralho = criarBaralhoEmbaralhado();
        const jogador = [baralho.pop(), baralho.pop()];
        const dealer = [baralho.pop(), baralho.pop()];

        const ptsJogador = calcularPontosMao(jogador);
        const ptsDealer = calcularPontosMao(dealer);

        // Blackjack Natural (21 logo nas 2 primeiras cartas -> paga 2.5x!)
        if (ptsJogador === 21) {
            if (ptsDealer === 21) {
                eu.coins += aposta;
                salvarEconomia(db);
                await enviarSeguro(chatId, {
                    text: `🃏 *BLACKJACK — EMPATE NATURAL!*\n\n🧑 *Você (21):* ${formatarMao(jogador)}\n🤖 *Dealer (21):* ${formatarMao(dealer)}\n\n🤝 Ambos tiraram 21 de primeira! Sua aposta de *${aposta} GC* foi devolvida.`
                });
            } else {
                const premio = Math.floor(aposta * 2.5);
                eu.coins += premio;
                eu.totalGanho = (eu.totalGanho || 0) + (premio - aposta);
                salvarEconomia(db);
                await enviarSeguro(chatId, {
                    text: `🃏✨ *BLACKJACK NATURAL! (21 DE PRIMEIRA!)*\n\n🧑 *Você (21):* ${formatarMao(jogador)}\n🤖 *Dealer (${ptsDealer}):* ${formatarMao(dealer)}\n\n🎉 Você ganhou *${premio} GuriCoins* (lucro de *+${premio - aposta} GC*)!\n💰 *Saldo atual:* *${eu.coins} GC*`
                });
            }
            return true;
        }

        mesasBlackjack.set(chaveMesa, {
            baralho,
            jogador,
            dealer,
            aposta,
            criadoEm: agora
        });

        await enviarSeguro(chatId, {
            text: `🃏 *BLACKJACK INICIADO* • Aposta: *${aposta} GC*\n\n🧑 *Sua mão (${ptsJogador}):* ${formatarMao(jogador)}\n🤖 *Dealer:* ${formatarMao(dealer, true)}\n\n👉 *!hit* — Pedir +1 carta\n👉 *!stand* — Parar e passar pro Dealer\n👉 *!double* — Dobrar aposta (1 carta final)`
        });
        return true;
    }

    // !hit / !pedir / !carta
    if (['!hit', '!pedir', '!carta'].includes(base)) {
        const mesa = mesasBlackjack.get(chaveMesa);
        if (!mesa) {
            await enviarSeguro(chatId, { text: '🃏 Você não tem nenhuma partida de Blackjack ativa! Comece com *!bj <valor>*.' });
            return true;
        }

        mesa.jogador.push(mesa.baralho.pop());
        mesa.criadoEm = agora;
        const pts = calcularPontosMao(mesa.jogador);

        if (pts > 21) {
            mesasBlackjack.delete(chaveMesa);
            await enviarSeguro(chatId, {
                text: `💥 *ESTOUROU! (${pts} pontos)*\n\n🧑 *Sua mão (${pts}):* ${formatarMao(mesa.jogador)}\n🤖 *Dealer (${calcularPontosMao(mesa.dealer)}):* ${formatarMao(mesa.dealer)}\n\n💸 Você perdeu *${mesa.aposta} GuriCoins*!\n💰 *Saldo atual:* *${eu.coins} GC*`
            });
            return true;
        }

        if (pts === 21) {
            // Bateu 21 exato, passa automaticamente para o turno do Dealer
            return await finalizarTurnoDealer(mesa, chaveMesa, chatId, eu, db, enviarSeguro);
        }

        await enviarSeguro(chatId, {
            text: `🃏 *CARTA PUXADA!* • Aposta: *${mesa.aposta} GC*\n\n🧑 *Sua mão (${pts}):* ${formatarMao(mesa.jogador)}\n🤖 *Dealer:* ${formatarMao(mesa.dealer, true)}\n\n👉 *!hit* (pedir carta) ou *!stand* (parar)`
        });
        return true;
    }

    // !double / !dobrar
    if (['!double', '!dobrar'].includes(base)) {
        const mesa = mesasBlackjack.get(chaveMesa);
        if (!mesa) {
            await enviarSeguro(chatId, { text: '🃏 Você não tem nenhuma partida de Blackjack ativa! Comece com *!bj <valor>*.' });
            return true;
        }
        if (mesa.jogador.length > 2) {
            await enviarSeguro(chatId, { text: '⚠️ Você só pode usar *!double* antes de pedir cartas extras (com 2 cartas na mão)!' });
            return true;
        }
        if (eu.coins < mesa.aposta) {
            await enviarSeguro(chatId, { text: `❌ Você precisa de mais *${mesa.aposta} GC* na carteira para dobrar a aposta!` });
            return true;
        }

        eu.coins -= mesa.aposta;
        mesa.aposta *= 2;
        salvarEconomia(db);

        mesa.jogador.push(mesa.baralho.pop());
        const pts = calcularPontosMao(mesa.jogador);

        if (pts > 21) {
            mesasBlackjack.delete(chaveMesa);
            await enviarSeguro(chatId, {
                text: `💥 *DOBROU E ESTOUROU! (${pts} pontos)*\n\n🧑 *Sua mão (${pts}):* ${formatarMao(mesa.jogador)}\n🤖 *Dealer (${calcularPontosMao(mesa.dealer)}):* ${formatarMao(mesa.dealer)}\n\n💸 Você perdeu *${mesa.aposta} GuriCoins*!\n💰 *Saldo atual:* *${eu.coins} GC*`
            });
            return true;
        }

        return await finalizarTurnoDealer(mesa, chaveMesa, chatId, eu, db, enviarSeguro);
    }

    // !stand / !parar / !ficar
    if (['!stand', '!parar', '!ficar'].includes(base)) {
        const mesa = mesasBlackjack.get(chaveMesa);
        if (!mesa) {
            await enviarSeguro(chatId, { text: '🃏 Você não tem nenhuma partida de Blackjack ativa! Comece com *!bj <valor>*.' });
            return true;
        }
        return await finalizarTurnoDealer(mesa, chaveMesa, chatId, eu, db, enviarSeguro);
    }

    // =========================================================================
    // 2. APOSTAS PVP ESTILO LORITTA (!apostar @pessoa <valor>, !coinflip, !ppt)
    // =========================================================================
    if (['!apostar', '!bet', '!duelo', '!coinflip', '!cf', '!ppt'].includes(base)) {
        const ctx = extrairContextInfo(msg);
        const rawAlvo = ctx?.mentionedJid?.[0] || ctx?.participant;
        const valorArg = partes.find(p => /^\d+$/.test(p) || ['all', 'tudo', 'metade', 'half'].includes(p.toLowerCase()));
        const aposta = parseValorAposta(valorArg, eu.coins);

        if (!rawAlvo || aposta < 5) {
            const ajudaPvp = [
                '🎲 *APOSTAS DOS GURI (ESTILO LORITTA)* 🪙',
                '',
                '🃏 *Modo Solo (Contra o Bot):*',
                '• *!bj <valor>* — Blackjack (21) justo (*!hit*, *!stand*, *!double*)',
                '',
                '⚔️ *Modo Duelo PvP (Contra outro membro):*',
                '• *!apostar @pessoa <valor>* — Cara ou Coroa 50/50',
                '• *!ppt @pessoa <valor>* — Pedra, Papel ou Tesoura',
                '• *!aceitar* / *!recusar* — Responde a um desafio'
            ].join('\n');
            await enviarSeguro(chatId, { text: ajudaPvp });
            return true;
        }

        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        if (alvoId === participanteId) {
            await enviarSeguro(chatId, { text: '🤡 Você não pode apostar contra si mesmo! Use *!bj <valor>* para jogar solo.' });
            return true;
        }
        if (eu.coins < aposta) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        const alvo = garantirUsuarioEco(db, alvoId, 'Membro');
        if ((alvo.coins || 0) < aposta) {
            await enviarSeguro(chatId, { text: `❌ @${alvoId.split('@')[0]} não tem *${aposta} GuriCoins* para cobrir essa aposta!`, mentions: [alvoId] });
            return true;
        }

        const modalidade = base === '!ppt' ? 'ppt' : 'coinflip';
        const chaveDesafio = `${chatId}_${alvoId}`;
        desafiosPvp.set(chaveDesafio, {
            desafianteId: participanteId,
            desafianteNome: nomeContato,
            desafiadoId: alvoId,
            aposta,
            modalidade,
            criadoEm: agora
        });

        const nomeMod = modalidade === 'ppt' ? '✊✋✌️ Pedra, Papel ou Tesoura' : '🪙 Cara ou Coroa (50/50)';
        await enviarSeguro(chatId, {
            text: `⚔️ *DESAFIO DE APOSTA!* 🪙\n\n👤 *Desafiante:* @${participanteId.split('@')[0]}\n🎯 *Desafiado:* @${alvoId.split('@')[0]}\n🎮 *Modalidade:* ${nomeMod}\n💰 *Valor:* *${aposta} GuriCoins* cada\n\n👉 @${alvoId.split('@')[0]}, digite *!aceitar* ou *!recusar* (expira em 2 min).`,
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

        if (p1.coins < desafio.aposta || p2.coins < desafio.aposta) {
            await enviarSeguro(chatId, { text: '❌ Um dos jogadores não tem mais saldo suficiente para cobrir a aposta!' });
            return true;
        }

        if (desafio.modalidade === 'ppt') {
            const opcoes = [
                { nome: 'Pedra', emoji: '✊' },
                { nome: 'Papel', emoji: '✋' },
                { nome: 'Tesoura', emoji: '✌️' }
            ];
            let i1 = crypto.randomInt(0, 3);
            let i2 = crypto.randomInt(0, 3);
            // Evita empate eterno re-rolando 1x se der igual
            if (i1 === i2) i2 = crypto.randomInt(0, 3);

            if (i1 === i2) {
                await enviarSeguro(chatId, {
                    text: `🤝 *EMPATE NO PEDRA, PAPEL E TESOURA!*\n\n@${p1.id.split('@')[0]}: ${opcoes[i1].emoji} ${opcoes[i1].nome}\n@${p2.id.split('@')[0]}: ${opcoes[i2].emoji} ${opcoes[i2].nome}\n\nNinguém perdeu GuriCoins!`,
                    mentions: [p1.id, p2.id]
                });
                return true;
            }

            const p1Venceu = (i1 === 0 && i2 === 2) || (i1 === 1 && i2 === 0) || (i1 === 2 && i2 === 1);
            const vencedor = p1Venceu ? p1 : p2;
            const perdedor = p1Venceu ? p2 : p1;

            perdedor.coins -= desafio.aposta;
            vencedor.coins += desafio.aposta;
            vencedor.totalGanho = (vencedor.totalGanho || 0) + desafio.aposta;
            salvarEconomia(db);

            await enviarSeguro(chatId, {
                text: `✊✋✌️ *RESULTADO DO DUELO PPT!* 🪙\n\n@${p1.id.split('@')[0]}: ${opcoes[i1].emoji} *${opcoes[i1].nome}*\n@${p2.id.split('@')[0]}: ${opcoes[i2].emoji} *${opcoes[i2].nome}*\n━━━━━━━━━━━━━━━\n🏆 *Vencedor:* @${vencedor.id.split('@')[0]} levou *+${desafio.aposta} GuriCoins*!\n💰 *Novo saldo:* *${vencedor.coins} GC*`,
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

async function finalizarTurnoDealer(mesa, chaveMesa, chatId, eu, db, enviarSeguro) {
    mesasBlackjack.delete(chaveMesa);

    // Regra clássica justa de cassino: Dealer puxa até ter pelo menos 17
    while (calcularPontosMao(mesa.dealer) < 17) {
        mesa.dealer.push(mesa.baralho.pop());
    }

    const ptsJogador = calcularPontosMao(mesa.jogador);
    const ptsDealer = calcularPontosMao(mesa.dealer);

    let resultadoTitulo = '';
    let detalhePremio = '';

    if (ptsDealer > 21 || ptsJogador > ptsDealer) {
        const premioTotal = mesa.aposta * 2;
        eu.coins += premioTotal;
        eu.totalGanho = (eu.totalGanho || 0) + mesa.aposta;
        resultadoTitulo = ptsDealer > 21 ? '🎉 *DEALER ESTOUROU! VOCÊ VENCEU!*' : '🏆 *VOCÊ VENCEU O DEALER!*';
        detalhePremio = `💰 *Ganhou:* *+${mesa.aposta} GuriCoins* (recebeu *${premioTotal} GC*)\n🏦 *Saldo atual:* *${eu.coins} GC*`;
    } else if (ptsJogador === ptsDealer) {
        eu.coins += mesa.aposta;
        resultadoTitulo = '🤝 *EMPATE (PUSH)!*';
        detalhePremio = `🔄 Sua aposta de *${mesa.aposta} GuriCoins* foi devolvida.\n🏦 *Saldo atual:* *${eu.coins} GC*`;
    } else {
        resultadoTitulo = '💀 *DEALER VENCEU!*';
        detalhePremio = `💸 *Perdeu:* *-${mesa.aposta} GuriCoins*\n🏦 *Saldo atual:* *${eu.coins} GC*`;
    }

    salvarEconomia(db);

    await enviarSeguro(chatId, {
        text: `🃏 *BLACKJACK — RESULTADO*\n\n🧑 *Sua mão (${ptsJogador}):* ${formatarMao(mesa.jogador)}\n🤖 *Dealer (${ptsDealer}):* ${formatarMao(mesa.dealer)}\n━━━━━━━━━━━━━━━\n${resultadoTitulo}\n${detalhePremio}`
    });
    return true;
}
