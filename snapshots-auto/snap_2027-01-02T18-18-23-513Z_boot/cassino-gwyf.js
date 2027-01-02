import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco, obterBuffsUsuarioEco } from './economia.js';

const LIMITES_JOGO_GWYF = {
    plinko: 500, pinko: 500,
    slots: 600, cacaniquel: 600,
    crash: 800, foguetinho: 800,
    minas: 1000, mines: 1000,
    torre: 1000, dragontower: 1000,
    corrida: 1200, duckrace: 1200, corridapatos: 1200,
    hilo: 1200,
    dados: 2500, craps: 2500, streetcraps: 2500,
    roda: 1000, wheel: 1000, moneywheel: 1000,
    pinguim: 1000, penguin: 1000, keno: 1000,
    baccarat: 1500, poker: 1000, '1ppoker': 1000
};
function obterLimiteJogoGwyf(baseCmd) {
    const k = String(baseCmd || '').replace(/^!/, '').toLowerCase();
    return LIMITES_JOGO_GWYF[k] || 1000;
}
const MAX_LUCRO_CASSINO = 15000;
function houseEdgeGwyf(aposta, multAlvo = 2, maxRef = 1000) {
    const fatorValor = Math.min(0.22, (Math.max(0, aposta) / Math.max(100, maxRef)) * 0.22);
    const fatorMult = Math.min(0.20, Math.max(0, (multAlvo - 1.3) * 0.03));
    return Math.min(0.42, 0.07 + fatorValor + fatorMult);
}
function limitarLucro(aposta, retornoBruto) {
    if (retornoBruto <= aposta) return retornoBruto;
    return Math.min(retornoBruto, aposta + MAX_LUCRO_CASSINO);
}
const jogosCrashAtivos = new Map();
const jogosMinasAtivos = new Map();
const jogosTorreAtivos = new Map();
const jogosHiloAtivos = new Map();

function parseApostaGwyf(arg, saldoAtual, maxJogo = 1000) {
    if (!arg) return 0;
    const low = String(arg).toLowerCase();
    let val = 0;
    if (['tudo', 'all', 'allin'].includes(low)) val = saldoAtual;
    else if (['metade', 'half'].includes(low)) val = Math.floor(saldoAtual / 2);
    else if (/^\d+$/.test(low)) val = parseInt(low, 10);
    return val > 0 ? Math.min(maxJogo, val) : 0;
}

function aplicarBonusGabs(jid, lucroBase) {
    if (lucroBase <= 0) return 0;
    try {
        const buffs = obterBuffsUsuarioEco(jid);
        if (buffs && buffs.bonusCassinoPct > 0) {
            return Math.max(1, Math.round(lucroBase * buffs.bonusCassinoPct));
        }
    } catch (_) {}
    return 0;
}

export function obterPartidasGwyfAtivas() {
    const lista = [];
    for (const [, j] of jogosCrashAtivos.entries()) lista.push({ tipo: 'Crash', chatId: j.chatId, jogadores: [j.jid] });
    for (const [, j] of jogosMinasAtivos.entries()) lista.push({ tipo: 'Campo Minado', chatId: j.chatId, jogadores: [j.jid] });
    for (const [, j] of jogosTorreAtivos.entries()) lista.push({ tipo: 'Dragon Tower', chatId: j.chatId, jogadores: [j.jid] });
    for (const [, j] of jogosHiloAtivos.entries()) lista.push({ tipo: 'HiLo', chatId: j.chatId, jogadores: [j.jid] });
    return lista;
}

export function reembolsarPartidasGwyfAtivas() {
    let qtd = 0;
    const db = lerEconomia();
    for (const [, j] of jogosCrashAtivos.entries()) {
        if (j.timer) clearInterval(j.timer);
        const u = garantirUsuarioEco(db, j.jid, j.nome);
        u.coins += j.aposta;
        qtd++;
    }
    jogosCrashAtivos.clear();
    for (const mapa of [jogosMinasAtivos, jogosTorreAtivos, jogosHiloAtivos]) {
        for (const [, j] of mapa.entries()) {
            const u = garantirUsuarioEco(db, j.jid, j.nome);
            u.coins += j.aposta;
            qtd++;
        }
        mapa.clear();
    }
    if (qtd > 0) salvarEconomia(db);
    return qtd;
}

function renderTabuleiroMinas(jogo, revelarTudo = false) {
    const nums = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
    const linhas = [];
    for (let r = 0; r < 3; r++) {
        const cols = [];
        for (let c = 0; c < 3; c++) {
            const idx = r * 3 + c;
            if (jogo.abertas.has(idx)) cols.push('💎');
            else if (revelarTudo && jogo.minas.has(idx)) cols.push('💣');
            else cols.push(nums[idx]);
        }
        linhas.push(cols.join('  '));
    }
    return linhas.join('\n');
}

export async function processarComandosGwyf({
    textoOriginal, chatId, participanteId, nomeContato, enviarSeguro
}) {
    let partes = textoOriginal.trim().split(/\s+/);
    let base = partes[0].toLowerCase();
    if (base === '!bet' && partes[1]) {
        const sub = partes[1].toLowerCase();
        const subGwyf = ['crash', 'foguetinho', 'minas', 'mines', 'corrida', 'duckrace', 'slots', 'cacaniquel', 'plinko', 'pinko', 'torre', 'dragontower', 'dados', 'craps', 'hilo', 'roda', 'wheel', 'moneywheel', 'pinguim', 'penguin', 'keno', 'baccarat', 'poker', '1ppoker'];
        if (subGwyf.includes(sub)) {
            base = '!' + sub;
            partes = [base, ...partes.slice(2)];
        }
    }

    const comandos = [
        '!cassinogwyf', '!gwyf',
        '!crash', '!foguetinho', '!parar', '!cashout',
        '!minas', '!mines', '!abrir', '!sacar',
        '!corrida', '!duckrace', '!corridapatos',
        '!slots', '!cacaniquel',
        '!plinko', '!pinko',
        '!torre', '!dragontower', '!subir',
        '!dados', '!craps', '!streetcraps',
        '!hilo', '!maior', '!menor',
        '!roda', '!wheel', '!moneywheel', '!pinguim', '!penguin', '!keno', '!baccarat', '!poker', '!1ppoker'
    ];
    if (!comandos.includes(base)) return false;

    const chaveUser = `${chatId}_${participanteId}`;
    const db = lerEconomia();
    const eu = garantirUsuarioEco(db, participanteId, nomeContato);
    const tag = '@' + participanteId.split('@')[0];

    // =========================================================================
    // EXPANSÃO PARTE 2 (LIBERADA VIA !UPDATE APLICAR)
    // =========================================================================
    if (global._gwyfParte2Ativa) {
        if (['!roda', '!wheel'].includes(base)) {
            const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
            if (aposta < 1 || eu.coins < aposta) {
                await enviarSeguro(chatId, { text: '🎡 Use: *!bet roda <valor>* (prêmios: *0x, 0.5x, 1.2x, 2x, 3x, 5x*)' });
                return true;
            }
            eu.coins -= aposta;
            const fatias = [0, 0, 0.5, 0.5, 1.2, 1.5, 2.0, 3.0, 5.0];
            const mult = fatias[crypto.randomInt(0, fatias.length)];
            const ret = Math.floor(aposta * mult);
            const lucro = ret - aposta;
            const gabs = aplicarBonusGabs(participanteId, lucro);
            eu.coins += ret + gabs;
            if (lucro + gabs > 0) eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `🎡 *WHEEL OF FORTUNE:* parou em *${mult}x*! ${tag} recebeu *${ret + gabs} GC* (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
            return true;
        }
        if (['!moneywheel'].includes(base)) {
            const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
            const cor = (partes[2] || '').toLowerCase();
            const mults = { azul: 2, verde: 3, roxo: 5, ouro: 10 };
            if (aposta < 1 || !mults[cor] || eu.coins < aposta) {
                await enviarSeguro(chatId, { text: '🎨 Use: *!bet moneywheel <valor> <azul|verde|roxo|ouro>* (2x, 3x, 5x, 10x)' });
                return true;
            }
            eu.coins -= aposta;
            const roletaCores = ['azul','azul','azul','azul','verde','verde','verde','roxo','roxo','ouro'];
            const caiu = roletaCores[crypto.randomInt(0, roletaCores.length)];
            if (caiu === cor) {
                const premio = aposta * mults[cor];
                const lucro = premio - aposta;
                const gabs = aplicarBonusGabs(participanteId, lucro);
                eu.coins += premio + gabs;
                eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
                salvarEconomia(db);
                await enviarSeguro(chatId, { text: `🎨✨ *MONEY WHEEL:* caiu *${caiu.toUpperCase()}*! ${tag} ganhou *+${lucro + gabs} GC* (${mults[cor]}x)!`, mentions: [participanteId] });
            } else {
                salvarEconomia(db);
                await enviarSeguro(chatId, { text: `🎨💀 *MONEY WHEEL:* caiu *${caiu.toUpperCase()}*! ${tag} perdeu *-${aposta} GC*.`, mentions: [participanteId] });
            }
            return true;
        }
        if (['!pinguim', '!penguin'].includes(base)) {
            const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
            const passos = partes[2] ? Math.min(6, Math.max(1, parseInt(partes[2], 10) || 1)) : 2;
            if (aposta < 1 || eu.coins < aposta) {
                await enviarSeguro(chatId, { text: '🐧 Use: *!bet pinguim <valor> <passos 1-6>* (cada passo no gelo aumenta o risco e o multiplicador!)' });
                return true;
            }
            eu.coins -= aposta;
            let vivo = true;
            for (let s = 1; s <= passos; s++) {
                if (Math.random() < (0.14 + s * 0.05)) { vivo = false; break; }
            }
            if (vivo) {
                const mult = Number((1 + passos * 0.55).toFixed(2));
                const ret = Math.floor(aposta * mult);
                const lucro = ret - aposta;
                const gabs = aplicarBonusGabs(participanteId, lucro);
                eu.coins += ret + gabs;
                eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
                salvarEconomia(db);
                await enviarSeguro(chatId, { text: `🐧❄️ *PENGUIN CROSS:* atravessou *${passos} gelos* (${mult}x)! ${tag} lucrou *+${lucro + gabs} GC*!`, mentions: [participanteId] });
            } else {
                salvarEconomia(db);
                await enviarSeguro(chatId, { text: `🐧💦 *SPLASH!* O gelo quebrou e o pinguim caiu na água! ${tag} perdeu *-${aposta} GC*.`, mentions: [participanteId] });
            }
            return true;
        }
        if (['!keno'].includes(base)) {
            const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
            const nums = partes.slice(2, 5).map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 10);
            if (aposta < 1 || nums.length < 1 || eu.coins < aposta) {
                await enviarSeguro(chatId, { text: '💎 Use: *!bet keno <valor> <n1> [n2] [n3]* (escolha até 3 números de 1 a 10!)' });
                return true;
            }
            eu.coins -= aposta;
            const diamantes = new Set();
            while (diamantes.size < 3) diamantes.add(crypto.randomInt(1, 11));
            const acertos = [...new Set(nums)].filter(n => diamantes.has(n)).length;
            const multsK = [0, 1.5, 3.5, 8.0];
            const mult = multsK[acertos] || 0;
            const ret = Math.floor(aposta * mult);
            const lucro = ret - aposta;
            const gabs = aplicarBonusGabs(participanteId, lucro);
            eu.coins += ret + gabs;
            if (lucro + gabs > 0) eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `💎 *KENO:* Diamantes em *[ ${[...diamantes].join(', ')} ]* • ${tag} acertou *${acertos}* (${mult}x) → *${ret + gabs} GC*!`, mentions: [participanteId] });
            return true;
        }
        if (['!baccarat'].includes(base)) {
            const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
            const lado = (partes[2] || 'jogador').toLowerCase();
            if (aposta < 1 || !['jogador', 'banca', 'empate'].includes(lado) || eu.coins < aposta) {
                await enviarSeguro(chatId, { text: '🎴 Use: *!bet baccarat <valor> <jogador|banca|empate>* (corrida até 9 pontos!)' });
                return true;
            }
            eu.coins -= aposta;
            const pPts = (crypto.randomInt(1, 10) + crypto.randomInt(1, 10)) % 10;
            const bPts = (crypto.randomInt(1, 10) + crypto.randomInt(1, 10)) % 10;
            const res = pPts > bPts ? 'jogador' : (bPts > pPts ? 'banca' : 'empate');
            if (res === lado) {
                const mult = lado === 'empate' ? 6 : 2;
                const ret = aposta * mult;
                const lucro = ret - aposta;
                const gabs = aplicarBonusGabs(participanteId, lucro);
                eu.coins += ret + gabs;
                eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
                salvarEconomia(db);
                await enviarSeguro(chatId, { text: `🎴✨ *BACCARAT:* Jogador *${pPts}* x Banca *${bPts}* (*${res.toUpperCase()}*)! ${tag} ganhou *+${lucro + gabs} GC*!`, mentions: [participanteId] });
            } else {
                salvarEconomia(db);
                await enviarSeguro(chatId, { text: `🎴💀 *BACCARAT:* Jogador *${pPts}* x Banca *${bPts}* (*${res.toUpperCase()}*)! ${tag} perdeu *-${aposta} GC*.`, mentions: [participanteId] });
            }
            return true;
        }
        if (['!poker', '!1ppoker'].includes(base)) {
            const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
            if (aposta < 1 || eu.coins < aposta) {
                await enviarSeguro(chatId, { text: '♠️ Use: *!bet poker <valor>* (1P Poker: Par *1.5x*, Dois Pares *2.5x*, Trinca *4x*, Quadra *10x*)' });
                return true;
            }
            eu.coins -= aposta;
            const vals = ['A','K','Q','J','10','9','8','7'];
            const mao = [0,1,2,3].map(() => vals[crypto.randomInt(0, vals.length)]);
            const contagem = {};
            mao.forEach(v => contagem[v] = (contagem[v] || 0) + 1);
            const freqs = Object.values(contagem).sort((a,b) => b - a);
            let mult = 0, nomeMao = 'Carta Alta';
            if (freqs[0] === 4) { mult = 10; nomeMao = 'Quadra!'; }
            else if (freqs[0] === 3) { mult = 4; nomeMao = 'Trinca!'; }
            else if (freqs[0] === 2 && freqs[1] === 2) { mult = 2.5; nomeMao = 'Dois Pares!'; }
            else if (freqs[0] === 2) { mult = 1.5; nomeMao = 'Um Par!'; }
            const ret = Math.floor(aposta * mult);
            const lucro = ret - aposta;
            const gabs = aplicarBonusGabs(participanteId, lucro);
            eu.coins += ret + gabs;
            if (lucro + gabs > 0) eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `♠️ *1P POKER:* [ ${mao.join(' | ')} ] → *${nomeMao}* (${mult}x)! ${tag} recebeu *${ret + gabs} GC* (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
            return true;
        }
    }


    if (['!cassinogwyf', '!gwyf'].includes(base)) {
        await enviarSeguro(chatId, {
            text: [
                '🎰🔥 *CASSINO GAMBLE WITH YOUR FRIENDS* 🔥🎰',
                '• *!crash <valor>* (*!parar*) • *!minas <valor>* (*!abrir 1-9*, *!sacar*)',
                '• *!corrida <valor> <1-4>* • *!slots <valor>* • *!plinko <valor>*',
                '• *!torre <valor>* (*!subir 1-3*, *!sacar*) • *!dados <valor>* • *!hilo <valor>* (*!maior*, *!menor*)',
                `🪙 *Seu saldo:* *${eu.coins} GuriCoins*`
            ].join('\n')
        });
        return true;
    }

    // 1. CRASH (!crash <valor> + !parar)
    if (['!parar', '!cashout'].includes(base)) {
        const jCrash = jogosCrashAtivos.get(chaveUser);
        if (!jCrash) return false;
        jogosCrashAtivos.delete(chaveUser);
        if (jCrash.timer) clearInterval(jCrash.timer);

        const premioBruto = Math.max(jCrash.aposta + 1, limitarLucro(jCrash.aposta, Math.floor(jCrash.aposta * jCrash.multAtual)));
        const lucroBase = premioBruto - jCrash.aposta;
        const extraGabs = aplicarBonusGabs(participanteId, lucroBase);
        eu.coins += premioBruto + extraGabs;
        eu.totalGanho = (eu.totalGanho || 0) + lucroBase + extraGabs;
        salvarEconomia(db);

        await enviarSeguro(chatId, {
            text: `🚀💰 *CASH OUT NO CRASH (${jCrash.multAtual.toFixed(2)}x)!*\n\n👤 *Jogador:* ${tag}\n💵 *Lucro:* *+${lucroBase + extraGabs} GuriCoins*\n💥 _(Explodiria em *${jCrash.pontoExplosao.toFixed(2)}x*)_\n🪙 *Novo saldo:* *${eu.coins} GC*`,
            mentions: [participanteId]
        });
        return true;
    }

    if (['!crash', '!foguetinho'].includes(base)) {
        if (jogosCrashAtivos.has(chaveUser)) {
            await enviarSeguro(chatId, { text: '🚀 Seu foguete já está voando! Digite *!parar* agora para sacar!' });
            return true;
        }
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '🚀 Use: *!bet crash <valor>* (ex: *!crash 50*). Digite *!parar* antes de explodir!' });
            return true;
        }
        const r = Math.random();
        const _amald = typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId);
        const pontoExplosao = _amald ? 1.01 : (r < 0.15
            ? Number((1.00 + Math.random() * 0.15).toFixed(2))
            : Number(Math.min(8.0, (1.10 / (1 - Math.random() * 0.85))).toFixed(2)));

        eu.coins -= aposta;
        salvarEconomia(db);

        const jogo = { chatId, jid: participanteId, nome: nomeContato, aposta, multAtual: 1.00, pontoExplosao, step: 0, timer: null };
        jogosCrashAtivos.set(chaveUser, jogo);

        await enviarSeguro(chatId, {
            text: `🚀🔥 *FOGUETE DECOLANDO!* (${tag} apostou *${aposta} GC*)\n📈 Multiplicador: *1.00x*\n\n👉 Digite *!parar* antes dele explodir!`,
            mentions: [participanteId]
        });

        const degraus = [1.15, 1.35, 1.60, 1.95, 2.40, 3.00, 3.80, 5.00, 6.50, 8.00];
        jogo.timer = setInterval(async () => {
            const ativo = jogosCrashAtivos.get(chaveUser);
            if (!ativo) { clearInterval(jogo.timer); return; }
            const proxMult = degraus[ativo.step] || (ativo.multAtual + 2.0);
            ativo.step += 1;
            const riscoCrashPasso = houseEdgeGwyf(ativo.aposta, proxMult) * 0.55;
            if (proxMult >= ativo.pontoExplosao || Math.random() < riscoCrashPasso) {
                if (proxMult < ativo.pontoExplosao) ativo.pontoExplosao = proxMult;
                if (proxMult <= 1.06 && typeof global.concederConquistaExterna === 'function') global.concederConquistaExterna(chatId, ativo.jid, 'secreta_crash_101').catch(() => {});
                jogosCrashAtivos.delete(chaveUser);
                clearInterval(ativo.timer);
                await enviarSeguro(chatId, {
                    text: `💥🚀 *BOOM! O FOGUETE EXPLODIU EM ${ativo.pontoExplosao.toFixed(2)}x!*\n\n💀 ${tag} demorou demais e perdeu *-${ativo.aposta} GuriCoins*!`,
                    mentions: [participanteId]
                }).catch(() => {});
                return;
            }
            ativo.multAtual = proxMult;
            await enviarSeguro(chatId, {
                text: `🚀 *Subindo:* *${proxMult.toFixed(2)}x* (Vale *${Math.floor(ativo.aposta * proxMult)} GC*) • ${tag}, digite *!parar*!`,
                mentions: [participanteId]
            }).catch(() => {});
        }, 2800);
        return true;
    }

    // 2. CAMPO MINADO / TORRE / HILO (!sacar sem valor)
    if (base === '!sacar' && !partes[1]) {
        const jMinas = jogosMinasAtivos.get(chaveUser);
        if (jMinas) {
            if (jMinas.abertas.size === 0) {
                await enviarSeguro(chatId, { text: '💣 Abra pelo menos 1 casa com *!abrir <1-9>* antes de sacar!' });
                return true;
            }
            jogosMinasAtivos.delete(chaveUser);
            const premioBruto = Math.max(jMinas.aposta + 1, limitarLucro(jMinas.aposta, Math.floor(jMinas.aposta * jMinas.mult)));
            const lucroBase = premioBruto - jMinas.aposta;
            const extraGabs = aplicarBonusGabs(participanteId, lucroBase);
            eu.coins += premioBruto + extraGabs;
            eu.totalGanho = (eu.totalGanho || 0) + lucroBase + extraGabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `💎✅ *SAQUE NO CAMPO MINADO (${jMinas.mult.toFixed(2)}x)!*\n\n${renderTabuleiroMinas(jMinas, true)}\n\n👤 ${tag} faturou *+${lucroBase + extraGabs} GuriCoins* de lucro!\n🪙 *Novo saldo:* *${eu.coins} GC*`,
                mentions: [participanteId]
            });
            return true;
        }
        const jTorre = jogosTorreAtivos.get(chaveUser);
        if (jTorre) {
            if (jTorre.andar === 0) {
                await enviarSeguro(chatId, { text: '🐉 Suba pelo menos 1 andar com *!subir <1-3>* antes de sacar!' });
                return true;
            }
            jogosTorreAtivos.delete(chaveUser);
            const premioBruto = Math.max(jTorre.aposta + 1, limitarLucro(jTorre.aposta, Math.floor(jTorre.aposta * jTorre.mult)));
            const lucroBase = premioBruto - jTorre.aposta;
            const extraGabs = aplicarBonusGabs(participanteId, lucroBase);
            eu.coins += premioBruto + extraGabs;
            eu.totalGanho = (eu.totalGanho || 0) + lucroBase + extraGabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🐉💰 *SAIU DA TORRE DO DRAGÃO (${jTorre.mult.toFixed(2)}x)!*\n\n👤 ${tag} escapou no andar *${jTorre.andar}/5* e lucrou *+${lucroBase + extraGabs} GuriCoins*!\n🪙 *Novo saldo:* *${eu.coins} GC*`,
                mentions: [participanteId]
            });
            return true;
        }
        const jHilo = jogosHiloAtivos.get(chaveUser);
        if (jHilo) {
            if (jHilo.acertos === 0) {
                await enviarSeguro(chatId, { text: '🃏 Faça pelo menos 1 jogada (*!maior* ou *!menor*) antes de sacar!' });
                return true;
            }
            jogosHiloAtivos.delete(chaveUser);
            const premioBruto = Math.max(jHilo.aposta + 1, limitarLucro(jHilo.aposta, Math.floor(jHilo.aposta * jHilo.mult)));
            const lucroBase = premioBruto - jHilo.aposta;
            const extraGabs = aplicarBonusGabs(participanteId, lucroBase);
            eu.coins += premioBruto + extraGabs;
            eu.totalGanho = (eu.totalGanho || 0) + lucroBase + extraGabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🃏💰 *SAQUE NO HILO (${jHilo.mult.toFixed(2)}x)!*\n\n👤 ${tag} encerrou com *${jHilo.acertos} acerto(s)* e lucrou *+${lucroBase + extraGabs} GuriCoins*!\n🪙 *Novo saldo:* *${eu.coins} GC*`,
                mentions: [participanteId]
            });
            return true;
        }
        return false;
    }

    if (['!minas', '!mines'].includes(base)) {
        if (jogosMinasAtivos.has(chaveUser)) {
            const jAt = jogosMinasAtivos.get(chaveUser);
            await enviarSeguro(chatId, { text: `💣 Campo Minado ativo (*${jAt.mult.toFixed(2)}x*):\n\n${renderTabuleiroMinas(jAt)}\n\n👉 *!abrir <1-9>* ou *!sacar*!` });
            return true;
        }
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        const qtdMinas = partes[2] && /^\d+$/.test(partes[2]) ? Math.min(5, Math.max(1, parseInt(partes[2], 10))) : 2;
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '💣 Use: *!bet minas <valor> [minas 1-5]* (ex: *!minas 50 2*). Abra casas com *!abrir 1-9* e saque com *!sacar*!' });
            return true;
        }
        const minasSet = new Set();
        while (minasSet.size < qtdMinas) minasSet.add(crypto.randomInt(0, 9));
        eu.coins -= aposta;
        salvarEconomia(db);
        const jogo = { chatId, jid: participanteId, nome: nomeContato, aposta, qtdMinas, minas: minasSet, abertas: new Set(), mult: 1.0 };
        jogosMinasAtivos.set(chaveUser, jogo);
        await enviarSeguro(chatId, {
            text: `💣💎 *CAMPO MINADO (${qtdMinas} bombas)* • ${tag} (*${aposta} GC*)\n\n${renderTabuleiroMinas(jogo)}\n\n👉 *!abrir <1-9>* para cavar ou *!sacar* para retirar!`,
            mentions: [participanteId]
        });
        return true;
    }

    if (base === '!abrir') {
        const jMinas = jogosMinasAtivos.get(chaveUser);
        if (!jMinas) return false;
        const casa = partes[1] && /^\d+$/.test(partes[1]) ? parseInt(partes[1], 10) - 1 : -1;
        if (casa < 0 || casa > 8 || jMinas.abertas.has(casa)) {
            await enviarSeguro(chatId, { text: '⚠️ Escolha uma casa fechada de *1 a 9*! Ex: *!abrir 5*' });
            return true;
        }
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) { jMinas.minas.add(casa); }
        const riscoMinaExtra = houseEdgeGwyf(jMinas.aposta, jMinas.mult + 0.5) * 0.5;
        if (!jMinas.minas.has(casa) && jMinas.abertas.size >= 1 && Math.random() < riscoMinaExtra) { jMinas.minas.add(casa); }
        if (jMinas.minas.has(casa)) {
            jogosMinasAtivos.delete(chaveUser);
            await enviarSeguro(chatId, {
                text: `💥💣 *CABUM! VOCÊ PISOU NUMA BOMBA!*\n\n${renderTabuleiroMinas(jMinas, true)}\n\n💀 ${tag} perdeu *-${jMinas.aposta} GuriCoins*!`,
                mentions: [participanteId]
            });
            return true;
        }
        jMinas.abertas.add(casa);
        const casasRestantes = 9 - jMinas.abertas.size;
        const segurasRestantes = casasRestantes - jMinas.qtdMinas;
        const fatorPasso = (casasRestantes + 1) / Math.max(1, segurasRestantes + 1);
        jMinas.mult = Number((jMinas.mult * fatorPasso * 0.96).toFixed(2));
        if (segurasRestantes <= 0) {
            jogosMinasAtivos.delete(chaveUser);
            const premioBruto = Math.max(jMinas.aposta + 1, limitarLucro(jMinas.aposta, Math.floor(jMinas.aposta * jMinas.mult)));
            const lucroBase = premioBruto - jMinas.aposta;
            const extraGabs = aplicarBonusGabs(participanteId, lucroBase);
            eu.coins += premioBruto + extraGabs;
            eu.totalGanho = (eu.totalGanho || 0) + lucroBase + extraGabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🏆💎 *TABULEIRO LIMPO (${jMinas.mult.toFixed(2)}x)!*\n\n${renderTabuleiroMinas(jMinas, true)}\n\n🎉 ${tag} ganhou *+${lucroBase + extraGabs} GuriCoins* de lucro!`,
                mentions: [participanteId]
            });
            return true;
        }
        await enviarSeguro(chatId, {
            text: `💎 *DIAMANTE ENCONTRADO!* (${jMinas.mult.toFixed(2)}x = *${limitarLucro(jMinas.aposta, Math.floor(jMinas.aposta * jMinas.mult))} GC*)\n\n${renderTabuleiroMinas(jMinas)}\n\n👉 *!abrir <1-9>* ou *!sacar*!`
        });
        return true;
    }

    // 3. CORRIDA DE PATOS (!corrida <valor> <1-4>)
    if (['!corrida', '!duckrace', '!corridapatos'].includes(base)) {
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        const patoEscolhido = partes[2] && /^[1-4]$/.test(partes[2]) ? parseInt(partes[2], 10) : 0;
        if (aposta < 1 || !patoEscolhido || eu.coins < aposta) {
            await enviarSeguro(chatId, {
                text: '🦆🏁 *CORRIDA DE PATOS (3.5x)*\n1️⃣ Pato Amarelo | 2️⃣ Pato de Sapucaia | 3️⃣ Pato Agiota | 4️⃣ Pato Lendário\n\n👉 Use: *!bet corrida <valor> <1-4>* (ex: *!corrida 50 1*)'
            });
            return true;
        }
        eu.coins -= aposta;
        let vencedorPato = crypto.randomInt(1, 5);
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) {
            while (vencedorPato === patoEscolhido) vencedorPato = crypto.randomInt(1, 5);
        }
        const nomesPatos = ['Pato Amarelo (YARL!)', 'Pato de Sapucaia', 'Pato Agiota', 'Pato Lendário'];
        const pistas = [1, 2, 3, 4].map(n => {
            const dist = n === vencedorPato ? 10 : crypto.randomInt(4, 9);
            return `*#${n}* ${'─'.repeat(dist)}🦆${'─'.repeat(10 - dist)}🏁${n === patoEscolhido ? ' 👈' : ''}`;
        });
        if (vencedorPato === patoEscolhido && Math.random() < houseEdgeGwyf(aposta, 3.0)) {
            vencedorPato = (patoEscolhido % 4) + 1;
        }
        if (vencedorPato === patoEscolhido) {
            const premioBruto = Math.max(aposta + 1, limitarLucro(aposta, Math.floor(aposta * 3.0)));
            const lucroBase = premioBruto - aposta;
            const extraGabs = aplicarBonusGabs(participanteId, lucroBase);
            eu.coins += premioBruto + extraGabs;
            eu.totalGanho = (eu.totalGanho || 0) + lucroBase + extraGabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🦆🏆 *CORRIDA DE PATOS — VENCEU!*\n\n${pistas.join('\n')}\n\n🥇 *Campeão:* #${vencedorPato} (*${nomesPatos[vencedorPato - 1]}*)\n💰 ${tag} faturou *+${lucroBase + extraGabs} GC*! (Saldo: *${eu.coins} GC*)`,
                mentions: [participanteId]
            });
        } else {
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🦆💨 *CORRIDA DE PATOS — PERDEU!*\n\n${pistas.join('\n')}\n\n🥇 *Campeão:* #${vencedorPato} (*${nomesPatos[vencedorPato - 1]}*)\n💸 ${tag} perdeu *-${aposta} GC*! (Saldo: *${eu.coins} GC*)`,
                mentions: [participanteId]
            });
        }
        return true;
    }

    // 4. SLOTS (!slots <valor>)
    if (['!slots', '!cacaniquel'].includes(base)) {
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '🎰 Use: *!bet slots <valor>* (👁️ 0.5x | ☥ 1.5x | 🪲 2.5x | 🪷 3.5x | 7️⃣ 10x)' });
            return true;
        }
        const simbolos = [
            { sym: '👁️', mult: 0.5, peso: 34 },
            { sym: '☥',  mult: 1.5, peso: 28 },
            { sym: '🪲', mult: 2.5, peso: 20 },
            { sym: '🪷', mult: 3.5, peso: 13 },
            { sym: '7️⃣', mult: 10.0, peso: 5 }
        ];
        const girar = () => {
            let r = crypto.randomInt(0, 100);
            for (const s of simbolos) { if (r < s.peso) return s; r -= s.peso; }
            return simbolos[0];
        };
        let r1 = girar(), r2 = girar(), r3 = girar();
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) {
            r1 = { sym: '👁️', mult: 0.5 }; r2 = { sym: '☥', mult: 1.5 }; r3 = { sym: '🪲', mult: 2.5 };
        }
        eu.coins -= aposta;
        let multTotal = 0;
        if (r1.sym === r2.sym && r2.sym === r3.sym) multTotal = r1.mult * 2;
        else if (r1.sym === r2.sym || r2.sym === r3.sym || r1.sym === r3.sym) {
            const par = r1.sym === r2.sym ? r1 : (r2.sym === r3.sym ? r2 : r1);
            multTotal = par.mult;
        }
        const visor = `🎰 ┃ [ ${r1.sym} ] ┃ [ ${r2.sym} ] ┃ [ ${r3.sym} ] ┃ 🎰`;
        if (multTotal > 0) {
            const retorno = Math.max(1, Math.floor(aposta * multTotal));
            const lucro = retorno - aposta;
            const gabs = aplicarBonusGabs(participanteId, lucro);
            eu.coins += retorno + gabs;
            if (lucro + gabs > 0) eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `${visor}\n\n✨ ${tag} bateu *${multTotal.toFixed(1)}x* e recebeu *+${retorno + gabs} GC*! (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
        } else {
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `${visor}\n\n💀 Nada alinhou! ${tag} perdeu *-${aposta} GC*. (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
        }
        return true;
    }

    // 5. PLINKO (!plinko <valor>) — Pirâmide binomial real e balanceada
    if (['!plinko', '!pinko'].includes(base)) {
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '🔮 Use: *!bet plinko <valor>* (Canaletas: *8x | 3.5x | 1.8x | 0.8x | 0.3x | 0.8x | 1.8x | 3.5x | 8x*)' });
            return true;
        }
        eu.coins -= aposta;
        // 8 passos binomiais reais (direitas = 0..8; centro=4 é o mais comum, pontas=0 ou 8 são raras ~0.4%)
        let direitas = 0;
        const caminho = [];
        for (let i = 0; i < 8; i++) {
            const foiDireita = crypto.randomInt(0, 2) === 1;
            if (foiDireita) direitas++;
            caminho.push(foiDireita ? '↘️' : '↙️');
        }
        const canaletas = [8.0, 3.5, 1.8, 0.8, 0.3, 0.8, 1.8, 3.5, 8.0];
        if ((direitas <= 1 || direitas >= 7) && Math.random() < houseEdgeGwyf(aposta, canaletas[direitas])) {
            direitas = direitas < 4 ? direitas + 1 : direitas - 1;
        }
        const mult = (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) ? 0.3 : canaletas[direitas];
        const retornoBruto = Math.floor(aposta * mult);
        const retorno = limitarLucro(aposta, retornoBruto);
        const lucro = retorno - aposta;
        const gabs = aplicarBonusGabs(participanteId, lucro);
        eu.coins += retorno + gabs;
        if (lucro + gabs > 0) eu.totalGanho = (eu.totalGanho || 0) + lucro + gabs;
        salvarEconomia(db);
        if (mult >= 8.0 && typeof global.concederConquistaExterna === 'function') global.concederConquistaExterna(chatId, participanteId, 'secreta_plinko_8x').catch(() => {});
        if (eu.coins <= 0 && (eu.banco || 0) <= 0 && typeof global.concederConquistaExterna === 'function') global.concederConquistaExterna(chatId, participanteId, 'cassino_falido').catch(() => {});
        await enviarSeguro(chatId, {
            text: `🔮 *PLINKO:* ${caminho.join(' ')} → Canaleta *${mult}x*!\n💰 ${tag} recebeu *${retorno + gabs} GC*! (Saldo: *${eu.coins} GC*)`,
            mentions: [participanteId]
        });
        return true;
    }

    // 6. DRAGON TOWER (!torre <valor> + !subir <1-3>)
    if (['!torre', '!dragontower'].includes(base)) {
        if (jogosTorreAtivos.has(chaveUser)) {
            await enviarSeguro(chatId, { text: '🐉 Você já está na Torre do Dragão! Use *!subir <1-3>* ou *!sacar*!' });
            return true;
        }
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '🐉 Use: *!bet torre <valor>*. Suba portas *1, 2 ou 3* com *!subir <1-3>*!' });
            return true;
        }
        eu.coins -= aposta;
        salvarEconomia(db);
        jogosTorreAtivos.set(chaveUser, { chatId, jid: participanteId, nome: nomeContato, aposta, andar: 0, mult: 1.0 });
        await enviarSeguro(chatId, {
            text: `🐉🏰 *TORRE DO DRAGÃO (5 ANDARES)* • ${tag} (*${aposta} GC*)\nAndar *1/5* — Escolha: 🚪 *1* | 🚪 *2* | 🚪 *3* (*!subir 1-3*)`,
            mentions: [participanteId]
        });
        return true;
    }

    if (base === '!subir') {
        const jTorre = jogosTorreAtivos.get(chaveUser);
        if (!jTorre) return false;
        const porta = partes[1] && /^[1-3]$/.test(partes[1]) ? parseInt(partes[1], 10) : 0;
        if (!porta) {
            await enviarSeguro(chatId, { text: '⚠️ Escolha a porta *1, 2 ou 3*! Ex: *!subir 2*' });
            return true;
        }
        const riscoTorreExtra = houseEdgeGwyf(jTorre.aposta, jTorre.mult + 0.7) * 0.5;
        if ((typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) || porta === crypto.randomInt(1, 4) || Math.random() < riscoTorreExtra) {
            jogosTorreAtivos.delete(chaveUser);
            await enviarSeguro(chatId, { text: `👁️🔥 *OLHO DO DRAGÃO NA PORTA ${porta}!* ${tag} perdeu *-${jTorre.aposta} GC*!`, mentions: [participanteId] });
            return true;
        }
        jTorre.andar += 1;
        const multsAndar = [1.35, 1.85, 2.50, 3.60, 5.50];
        jTorre.mult = multsAndar[jTorre.andar - 1] || 8.00;
        if (jTorre.andar >= 5) {
            jogosTorreAtivos.delete(chaveUser);
            const premioBruto = limitarLucro(jTorre.aposta, Math.floor(jTorre.aposta * jTorre.mult));
            const lucroBase = premioBruto - jTorre.aposta;
            const gabs = aplicarBonusGabs(participanteId, lucroBase);
            eu.coins += premioBruto + gabs;
            eu.totalGanho = (eu.totalGanho || 0) + lucroBase + gabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `👑🐉 *TOPO DA TORRE (${jTorre.mult.toFixed(2)}x)!* ${tag} ganhou *+${lucroBase + gabs} GC* de lucro! (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
            return true;
        }
        await enviarSeguro(chatId, { text: `✅ *Porta segura!* Andar *${jTorre.andar}/5* (*${jTorre.mult.toFixed(2)}x* = *${limitarLucro(jTorre.aposta, Math.floor(jTorre.aposta * jTorre.mult))} GC*) • *!subir <1-3>* ou *!sacar*!` });
        return true;
    }

    // 7. STREET CRAPS (!dados <valor>)
    if (['!dados', '!craps', '!streetcraps'].includes(base)) {
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '🎲 Use: *!bet dados <valor>* (7 ou 11 ganha 2x na hora; 2, 3, 12 perde; outro número vira seu Ponto!)' });
            return true;
        }
        eu.coins -= aposta;
        const rolar = () => { const d1 = crypto.randomInt(1, 7), d2 = crypto.randomInt(1, 7); return { d1, d2, soma: d1 + d2 }; };
        let l1 = rolar();
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) {
            l1 = { d1: 1, d2: 1, soma: 2 };
        }
        const hist = [`🎲 *1º Lance:* [${l1.d1}]+[${l1.d2}] = *${l1.soma}*`];
        let venceu = false;
        if (l1.soma === 7 || l1.soma === 11) { venceu = true; hist.push('✨ *Natural! Vitória imediata!*'); }
        else if ([2, 3, 12].includes(l1.soma)) { venceu = false; hist.push('💀 *Craps!*'); }
        else {
            const ponto = l1.soma;
            hist.push(`🎯 *Ponto:* *${ponto}*`);
            for (let t = 2; t <= 12; t++) {
                const lx = rolar();
                hist.push(`• Lance ${t}: [${lx.d1}]+[${lx.d2}] = *${lx.soma}*`);
                if (lx.soma === ponto) { venceu = true; break; }
                if (lx.soma === 7) { venceu = false; break; }
                if (t === 12) { venceu = true; break; }
            }
        }
        if (venceu) {
            const gabs = aplicarBonusGabs(participanteId, aposta);
            eu.coins += aposta * 2 + gabs;
            eu.totalGanho = (eu.totalGanho || 0) + aposta + gabs;
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `🎲🏆 *STREET CRAPS — VENCEU!*\n${hist.join('\n')}\n💰 ${tag} ganhou *+${aposta + gabs} GC*! (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
        } else {
            salvarEconomia(db);
            await enviarSeguro(chatId, { text: `🎲💀 *STREET CRAPS — PERDEU!*\n${hist.join('\n')}\n💸 ${tag} perdeu *-${aposta} GC*! (Saldo: *${eu.coins} GC*)`, mentions: [participanteId] });
        }
        return true;
    }

    // 8. HILO (!hilo <valor> + !maior / !menor)
    if (base === '!hilo') {
        if (jogosHiloAtivos.has(chaveUser)) {
            const jH = jogosHiloAtivos.get(chaveUser);
            await enviarSeguro(chatId, { text: `🃏 Carta atual: *[${jH.cartaAtual.label}]* (*${jH.mult.toFixed(2)}x*) • *!maior*, *!menor* ou *!sacar*!` });
            return true;
        }
        const aposta = parseApostaGwyf(partes[1], eu.coins, obterLimiteJogoGwyf(base));
        if (aposta < 1 || eu.coins < aposta) {
            await enviarSeguro(chatId, { text: '🃏 Use: *!bet hilo <valor>*. Depois escolha *!maior* ou *!menor*!' });
            return true;
        }
        const sortearCarta = () => {
            const v = crypto.randomInt(2, 15);
            const naipes = ['♠️', '♥️', '♦️', '♣️'];
            const nomes = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
            return { v, label: `${nomes[v] || v}${naipes[crypto.randomInt(0, 4)]}` };
        };
        eu.coins -= aposta;
        salvarEconomia(db);
        const cartaInicial = sortearCarta();
        jogosHiloAtivos.set(chaveUser, { chatId, jid: participanteId, nome: nomeContato, aposta, cartaAtual: cartaInicial, mult: 1.0, acertos: 0, sortearCarta });
        await enviarSeguro(chatId, { text: `🃏⬆️⬇️ *HILO!* • ${tag} (*${aposta} GC*)\n🎴 *Carta atual:* *[${cartaInicial.label}]*\n👉 A próxima será *!maior* ou *!menor*?`, mentions: [participanteId] });
        return true;
    }

    if (['!maior', '!menor'].includes(base)) {
        const jH = jogosHiloAtivos.get(chaveUser);
        if (!jH) return false;
        const nova = jH.sortearCarta();
        const ant = jH.cartaAtual;
        if (nova.v === ant.v) {
            jH.cartaAtual = nova;
            await enviarSeguro(chatId, { text: `🤝 *Empate!* Saiu *[${nova.label}]*. Escolha: *!maior*, *!menor* ou *!sacar*!` });
            return true;
        }
        let acertou = base === '!maior' ? (nova.v > ant.v) : (nova.v < ant.v);
        if (acertou && Math.random() < houseEdgeGwyf(jH.aposta, jH.mult * 1.45) * 0.6) {
            acertou = false;
            nova.v = base === '!maior' ? Math.max(2, ant.v - 1) : Math.min(14, ant.v + 1);
            nova.label = `${nova.v}♠️`;
        }
        if (typeof global.usuarioAmaldicoado === 'function' && global.usuarioAmaldicoado(participanteId)) {
            acertou = false;
            nova.v = base === '!maior' ? Math.max(2, ant.v - 1) : Math.min(14, ant.v + 1);
            nova.label = `${nova.v}♠️`;
        }
        if (!acertou) {
            jogosHiloAtivos.delete(chaveUser);
            await enviarSeguro(chatId, { text: `💀🃏 *ERROU NO HILO!* Saiu *[${nova.label}]* (anterior: *[${ant.label}]*). ${tag} perdeu *-${jH.aposta} GC*!`, mentions: [participanteId] });
            return true;
        }
        jH.cartaAtual = nova;
        jH.acertos += 1;
        jH.mult = Number((jH.mult * 1.45).toFixed(2));
        await enviarSeguro(chatId, { text: `✅🃏 *ACERTOU!* Saiu *[${nova.label}]* (*${jH.mult.toFixed(2)}x* = *${Math.floor(jH.aposta * jH.mult)} GC*) • *!maior*, *!menor* ou *!sacar*!` });
        return true;
    }

    return false;
}

export function jogadorEstaNoGwyf(chatId, jid) {
    const k = `${chatId}_${jid}`;
    return jogosCrashAtivos.has(k) || jogosMinasAtivos.has(k) || jogosTorreAtivos.has(k) || jogosHiloAtivos.has(k);
}
