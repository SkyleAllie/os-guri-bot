import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirEco = path.dirname(fileURLToPath(import.meta.url));

const ARQ_ECONOMIA = path.join(__dirEco, 'economia.json');

export const ITENS_LOJA = [
    // --- ITENS FUNCIONAIS ---
    {
        id: 1,
        chave: 'boost_2x',
        categoria: 'funcional',
        emoji: '⚡',
        nome: 'Boost 2x Mensagens (30 min)',
        preco: 60,
        desc: 'Dobra suas mensagens no ranking semanal por 30 minutos'
    },
    {
        id: 2,
        chave: 'escudo_roubo',
        categoria: 'funcional',
        emoji: '🛡️',
        nome: 'Escudo Anti-Roubo (24h)',
        preco: 45,
        desc: 'Protege suas GuriCoins contra tentativas de roubo por 24 horas'
    },
    {
        id: 3,
        chave: 'tag_perfil',
        categoria: 'funcional',
        emoji: '🏷️',
        nome: 'Título / Tag Personalizada no !perfil',
        preco: 120,
        desc: 'Libera !settag <texto> para exibir seu selo VIP no card do !perfil'
    },

    // --- ITENS COLECIONÁVEIS & RELÍQUIAS DOS GURI ---
    {
        id: 4,
        chave: 'existe',
        categoria: 'colecionavel',
        emoji: '🌫️',
        nome: 'existe.',
        preco: 15,
        desc: '(existe.)'
    },
    {
        id: 5,
        chave: 'fone_buscar',
        categoria: 'colecionavel',
        emoji: '🎧',
        nome: 'Um fone de ouvido pra buscar',
        preco: 35,
        desc: '(beleza meu rei, só vou buscar o fone aqui na outra casa)'
    },
    {
        id: 6,
        chave: 'touca_fujinuma',
        categoria: 'colecionavel',
        emoji: '🧣',
        nome: 'A touca do Fujinuma',
        preco: 75,
        desc: '(ta fedida pra caralho mas pelo menos da pra comprar)'
    },
    {
        id: 7,
        chave: 'lobo_estimacao',
        categoria: 'colecionavel',
        emoji: '🐺',
        nome: 'Um lobo de estimação',
        preco: 110,
        desc: '(Não faz nada, mas fica te encarando suspeito na rodada)'
    },
    {
        id: 8,
        chave: 'tunel_mamar',
        categoria: 'colecionavel',
        emoji: '🕳️',
        nome: 'Um túnel pra mamar',
        preco: 150,
        desc: '(Engenharia subterrânea de altíssimo nível)'
    },
    {
        id: 9,
        chave: 'cerebro_gabs',
        categoria: 'colecionavel',
        emoji: '🧠',
        nome: 'O cérebro do Gabs',
        preco: 200,
        desc: '(MUITA INTELIGÊNCIA)'
    },
    {
        id: 10,
        chave: 'passagem_rondonia',
        categoria: 'colecionavel',
        emoji: '🚌',
        nome: 'Uma passagem pra Rondônia',
        preco: 260,
        desc: '(Só de ida. Boa viagem, motorista)'
    },
    {
        id: 11,
        chave: '29_folguinhos',
        categoria: 'colecionavel',
        emoji: '🔥',
        nome: '29 folguinhos',
        preco: 320,
        desc: '(29.)'
    },
    {
        id: 12,
        chave: 'mamada_core',
        categoria: 'colecionavel',
        emoji: '💋',
        nome: 'Mamada do Core',
        preco: 450,
        desc: '(Item proibido em 14 países, disponível apenas para a elite)'
    },
    {
        id: 13,
        chave: 'o_jerry',
        categoria: 'colecionavel',
        emoji: '🐭',
        nome: 'O Jerry',
        preco: 600,
        desc: '(Ele simplesmente é o Jerry. Respeite)'
    },
    {
        id: 14,
        chave: 'mae_razor',
        categoria: 'colecionavel',
        emoji: '👑',
        nome: 'A mãe do Razor',
        preco: 1000,
        desc: '(era pra ser de graça mas nao pode)'
    }
];

function hojeBrasilia() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

function ontemBrasilia() {
    return new Date(Date.now() - 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

export function lerEconomia() {
    try {
        if (!fs.existsSync(ARQ_ECONOMIA)) return { usuarios: {} };
        const data = JSON.parse(fs.readFileSync(ARQ_ECONOMIA, 'utf8'));
        if (!data || typeof data !== 'object') return { usuarios: {} };
        if (!data.usuarios) data.usuarios = {};
        return data;
    } catch (_) {
        return { usuarios: {} };
    }
}

export function salvarEconomia(db) {
    try {
        const tmp = ARQ_ECONOMIA + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
        fs.renameSync(tmp, ARQ_ECONOMIA);
    } catch (_) {}
}

export function garantirUsuarioEco(db, jid, nome = '') {
    if (!db.usuarios[jid]) {
        db.usuarios[jid] = {
            id: jid,
            nome: nome || 'Membro',
            coins: 0,
            totalGanho: 0,
            msgsProgresso: 0,
            ultimoMsgTs: 0,
            ultimoDaily: '',
            streakDaily: 0,
            boost2xAte: 0,
            escudoAte: 0,
            tagDesbloqueada: false,
            tagPersonalizada: '',
            ultimoRouboTs: 0,
            inventario: {}
        };
    }
    const u = db.usuarios[jid];
    if (nome && nome !== 'Membro') u.nome = nome;
    if (!u.inventario) u.inventario = {};
    if (typeof u.coins !== 'number') u.coins = 0;
    if (typeof u.msgsProgresso !== 'number') u.msgsProgresso = 0;
    return u;
}

/**
 * Registra mensagem contabilizada (respeitando anti-flood de 5s) e dá 1 GuriCoin a cada 10 msgs silenciosamente.
 */
export function registrarMensagemGuriCoin(jid, nome = '') {
    const db = lerEconomia();
    const u = garantirUsuarioEco(db, jid, nome);
    u.ultimoMsgTs = Date.now();
    u.msgsProgresso = (u.msgsProgresso || 0) + 1;
    if (u.msgsProgresso >= 10) {
        const ganhas = Math.floor(u.msgsProgresso / 10);
        u.msgsProgresso = u.msgsProgresso % 10;
        const divMsg = atualizarDividaUsuario(u, Date.now());
        if (divMsg && divMsg.saldo > 0) {
            const abatido = Math.min(divMsg.saldo, ganhas);
            divMsg.saldo -= abatido;
            const sobra = ganhas - abatido;
            u.coins += sobra;
            if (divMsg.saldo <= 0) u.divida = null;
        } else {
            u.coins += ganhas;
        }
        u.totalGanho = (u.totalGanho || 0) + ganhas;
    }
    salvarEconomia(db);
    return true;
}

export function usuarioTemBoost2xAtivo(jid) {
    const db = lerEconomia();
    const u = db.usuarios?.[jid];
    return Boolean(u && u.boost2xAte && Date.now() < u.boost2xAte);
}

export function obterTagUsuarioEco(jid) {
    const db = lerEconomia();
    const u = db.usuarios?.[jid];
    if (u && u.tagDesbloqueada && u.tagPersonalizada) {
        return String(u.tagPersonalizada).trim();
    }
    return '';
}


// === SISTEMA DE EMPRÉSTIMO & AGIOTA (JUROS ALTOS) ===
export function atualizarDividaUsuario(u, agora = Date.now()) {
    if (!u || !u.divida || u.divida.saldo <= 0) {
        u.divida = null;
        return null;
    }
    const d = u.divida;
    const cicloMs = 12 * 60 * 60 * 1000; // +15% de juros a cada 12 horas
    const ciclosPassados = Math.floor((agora - d.ultimoJurosTs) / cicloMs);
    if (ciclosPassados > 0) {
        for (let i = 0; i < ciclosPassados; i++) {
            d.saldo = Math.ceil(d.saldo * 1.15);
        }
        d.ultimoJurosTs += ciclosPassados * cicloMs;
    }
    return d;
}

export function usuarioEstaEndividado(jid) {
    const db = lerEconomia();
    const u = db.usuarios?.[jid];
    if (!u) return false;
    const d = atualizarDividaUsuario(u);
    salvarEconomia(db);
    return Boolean(d && d.saldo > 0);
}

export async function tickCobrancaAgiota({ sockGlobal, grupoId, lerRanking, salvarRanking, enviarSeguro }) {
    if (!sockGlobal || !grupoId) return;
    const db = lerEconomia();
    const agora = Date.now();
    let mudou = false;

    for (const u of Object.values(db.usuarios || {})) {
        const d = atualizarDividaUsuario(u, agora);
        if (!d) continue;
        mudou = true;

        // Prazo máximo de 48h estourado -> Calote!
        if (agora >= d.vencimentoTs) {
            const valorCalote = d.saldo;
            const confiscadoCarteira = u.coins || 0;
            u.coins = 0;
            u.boost2xAte = 0;
            u.escudoAte = 0;

            // Confisca 1 item colecionável do inventário se tiver
            let itemConfiscadoTxt = '';
            const chavesInv = Object.keys(u.inventario || {}).filter(k => (u.inventario[k] || 0) > 0);
            if (chavesInv.length > 0) {
                const kAlvo = chavesInv[Math.floor(Math.random() * chavesInv.length)];
                u.inventario[kAlvo] -= 1;
                if (u.inventario[kAlvo] <= 0) delete u.inventario[kAlvo];
                const infoIt = ITENS_LOJA.find(i => i.chave === kAlvo);
                itemConfiscadoTxt = infoIt ? `\n🎒 *Bem penhorado:* ${infoIt.emoji} ${infoIt.nome}` : '';
            }

            // Desconta 50 mensagens do ranking semanal como multa de calote
            let multaMsgsTxt = '';
            try {
                const rk = lerRanking();
                if (rk.usuarios?.[u.id] && (rk.usuarios[u.id].mensagens || 0) > 0) {
                    const desc = Math.min(50, rk.usuarios[u.id].mensagens);
                    rk.usuarios[u.id].mensagens -= desc;
                    salvarRanking(rk, true);
                    multaMsgsTxt = `\n📉 *Multa no Ranking:* -${desc} mensagens`;
                }
            } catch (_) {}

            u.divida = null;

            await enviarSeguro(grupoId, {
                text: `🦈🚨 *COBRANÇA DO AGIOTA — CALOTE!*\n\n👤 *Devedor:* @${u.id.split('@')[0]}\n💸 *Dívida vencida:* *${valorCalote} GuriCoins*\n🏦 *Confiscado da carteira:* *${confiscadoCarteira} GC*${itemConfiscadoTxt}${multaMsgsTxt}\n\n_Da próxima vez pague o empréstimo antes das 48h!_`,
                mentions: [u.id]
            }).catch(() => {});
        }
    }

    if (mudou) salvarEconomia(db);
}

export function formatarTempoRestante(ms) {
    const segs = Math.max(1, Math.ceil(ms / 1000));
    const h = Math.floor(segs / 3600);
    const m = Math.floor((segs % 3600) / 60);
    const s = segs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
}

export async function processarComandosEconomia({
    cmd, textoOriginal, chatId, participanteId, nomeContato, msg,
    sock, enviarSeguro, extrairContextInfo, resolverJidReal, cooldownPublico, autorizado
}) {
    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();

    const comandosEco = [
        '!saldo', '!carteira', '!gc', '!coins', '!guricoins',
        '!daily', '!diario',
        '!ricacos', '!topcoins', '!topgc',
        '!pix', '!transferir', '!pagar',
        '!roubar', '!assaltar',
        '!loja', '!shop', '!lojinha',
        '!comprar', '!buy',
        '!inventario', '!inv', '!mochila',
        '!settag', '!tag', '!titulo',
        '!eco', '!economia',
        '!addgc', '!darcoins', '!tirargc', '!removercoins', '!setgc',
        '!emprestimo', '!emprestar', '!agiota', '!divida', '!pagardivida', '!quitar'
    ];
    if (!comandosEco.includes(base)) return false;

    const agora = Date.now();
    const cdKey = `${chatId}_${participanteId}_eco`;
    if (!autorizado && agora - (cooldownPublico.get(cdKey) || 0) < 3000) return true;
    cooldownPublico.set(cdKey, agora);

    const db = lerEconomia();
    const eu = garantirUsuarioEco(db, participanteId, nomeContato);

    // 0) !eco ajuda / !economia ajuda / !loja ajuda
    if (['!eco', '!economia'].includes(base) || (['!loja', '!lojinha'].includes(base) && ['ajuda', 'help', 'info'].includes((partes[1] || '').toLowerCase()))) {
        const txtAjuda = [
            '🪙 *CENTRAL DE ECONOMIA, LOJA, JOGOS & EVENTOS* 🪙',
            '',
            '💰 *GURICOINS & CARTEIRA*',
            '• *!daily* / *!diario* — Resgata moedas diárias (+ bônus de streak)',
            '• *!saldo* / *!carteira* — Vê seu saldo, streak e efeitos ativos',
            '• *!ricacos* — Top 10 mais ricos em GuriCoins',
            '• *!pix @pessoa <valor>* — Transfere GuriCoins para alguém',
            '• *!roubar @pessoa* — Tenta roubar moedas (cuidado com o Escudo!)',
            '_Ganhe +1 GuriCoin silencioso a cada 10 mensagens contabilizadas!_',
            '',
            '🦈 *AGIOTA (EMPRÉSTIMO COM JUROS)*',
            '• *!emprestimo <valor>* — Pega de 10 a 300 GC (+45% juros + 15%/12h)',
            '• *!divida* / *!agiota* — Vê saldo devedor e prazo de 48h',
            '• *!quitar [valor]* — Paga ou abate sua dívida',
            '',
            '🏪 *LOJINHA & TAG VIP*',
            '• *!loja* — Vantagens (Boost 2x, Escudo, Tag) e relíquias dos Guri',
            '• *!comprar <número>* — Compra um item da loja',
            '• *!inventario* — Mostra seus itens comprados e ativos',
            '• *!settag <texto>* — Define sua Tag VIP no !perfil (após comprar item 3)',
            '',
            '🎲 *JOGOS JUSTOS (SOLO, MULTIPLAYER & PVP)*',
            '• *!bj <valor>* — Mesa de Blackjack (*!entrar*, *!iniciar*, *!cancelar*, *!hit*, *!stand*, *!double*)',
            '• *!apostar @pessoa <valor>* — Duelo Cara ou Coroa 50/50 justo',
            '• *!ppt @pessoa [valor]* — Pedra, Papel ou Tesoura (escolha secreta na DM!)',
            '• *!aceitar* / *!recusar* — Responde a um desafio de duelo',
            '',
            '🦆 *PEGA O PATO & MISSÕES DIÁRIAS*',
            '• *!pato* / *!pegar* — Captura o pato quando aparecer (15 a 250 msgs + GC)',
            '• *!patos* — Vê as probabilidades (Comum, Dourado e Lendário)',
            '• *!missoes* — Vê suas 4 missões diárias (feche 4/4 para ganhar conquista!)'
        ].join('\n');
        await enviarSeguro(chatId, { text: txtAjuda });
        return true;
    }

    // Admin: !addgc / !tirargc / !setgc @usuario <valor>
    if (['!addgc', '!darcoins', '!tirargc', '!removercoins', '!setgc'].includes(base)) {
        if (!autorizado) {
            await enviarSeguro(chatId, { text: '🔒 Comando exclusivo para administradores do bot.' });
            return true;
        }
        const ctx = extrairContextInfo(msg);
        const rawAlvo = ctx?.mentionedJid?.[0] || ctx?.participant;
        const valorStr = partes.find(p => /^\d+$/.test(p));
        const valor = valorStr ? parseInt(valorStr, 10) : -1;
        if (!rawAlvo || valor < 0) {
            await enviarSeguro(chatId, { text: '⚙️ Use: *!addgc @pessoa <valor>*, *!tirargc @pessoa <valor>* ou *!setgc @pessoa <valor>*.' });
            return true;
        }
        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        const alvo = garantirUsuarioEco(db, alvoId, 'Membro');
        if (['!addgc', '!darcoins'].includes(base)) {
            alvo.coins += valor;
            alvo.totalGanho = (alvo.totalGanho || 0) + valor;
        } else if (['!tirargc', '!removercoins'].includes(base)) {
            alvo.coins = Math.max(0, alvo.coins - valor);
        } else {
            alvo.coins = valor;
        }
        salvarEconomia(db);
        await enviarSeguro(chatId, {
            text: `✅ *GURICOINS ATUALIZADAS!* 🪙\n\n👤 *Membro:* @${alvoId.split('@')[0]}\n🏦 *Novo saldo:* *${alvo.coins} GuriCoins*`,
            mentions: [alvoId]
        });
        return true;
    }

    // Empréstimo com Agiota (!emprestimo <valor>)
    if (['!emprestimo', '!emprestar'].includes(base)) {
        const divAtual = atualizarDividaUsuario(eu, agora);
        if (divAtual && divAtual.saldo > 0) {
            await enviarSeguro(chatId, {
                text: `🦈 *O AGIOTA RECUSOU!*\nVocê já tem uma dívida ativa de *${divAtual.saldo} GuriCoins* (vence em *${formatarTempoRestante(divAtual.vencimentoTs - agora)}*).\nUse *!quitar* para pagar antes de pedir outro!`
            });
            return true;
        }

        const valor = partes[1] && /^\d+$/.test(partes[1]) ? parseInt(partes[1], 10) : 0;
        if (valor < 10 || valor > 300) {
            await enviarSeguro(chatId, {
                text: [
                    '🦈 *AGIOTA DOS GURI — EMPRÉSTIMO* 💸',
                    '',
                    '• *Valor permitido:* de *10* a *300 GuriCoins*',
                    '• *Taxa inicial:* *+45%* na hora que pegar',
                    '• *Juros compostos:* *+15%* a cada *12 horas*',
                    '• *Prazo máximo:* *48 horas* (calote zera carteira, penhora item e tira 50 msgs do ranking!)',
                    '',
                    '👉 Use: *!emprestimo <valor>* (ex: *!emprestimo 100*)'
                ].join('\n')
            });
            return true;
        }

        const totalComJuros = Math.ceil(valor * 1.45); // +45% de juros já na saída!
        eu.coins += valor;
        eu.divida = {
            principal: valor,
            saldo: totalComJuros,
            criadoEm: agora,
            ultimoJurosTs: agora,
            vencimentoTs: agora + 48 * 60 * 60 * 1000
        };
        salvarEconomia(db);

        await enviarSeguro(chatId, {
            text: `🦈🤝 *EMPRÉSTIMO APROVADO PELO AGIOTA!*\n\n💵 *Você recebeu:* *+${valor} GuriCoins*\n📈 *Juros iniciais (+45%):* você já está devendo *${totalComJuros} GuriCoins*\n⚠️ *Juros compostos:* +15% a cada 12h\n⏳ *Prazo fatal:* 48 horas\n🏦 *Seu saldo agora:* *${eu.coins} GC*\n\n_Use !divida para acompanhar ou !quitar [valor] para pagar._`
        });
        return true;
    }

    // Consultar dívida (!divida / !agiota)
    if (['!divida', '!agiota'].includes(base)) {
        const divAtual = atualizarDividaUsuario(eu, agora);
        salvarEconomia(db);
        if (!divAtual || divAtual.saldo <= 0) {
            await enviarSeguro(chatId, { text: '✅ *Nome limpo na praça!* Você não deve nada ao Agiota. (Use *!emprestimo <valor>* se precisar de GuriCoins)' });
            return true;
        }
        const proxJurosMs = (12 * 60 * 60 * 1000) - ((agora - divAtual.ultimoJurosTs) % (12 * 60 * 60 * 1000));
        await enviarSeguro(chatId, {
            text: `🦈📋 *EXTRATO DO AGIOTA*\n\n💵 *Valor emprestado:* ${divAtual.principal} GC\n💣 *Dívida atual com juros:* *${divAtual.saldo} GuriCoins*\n📈 *Próximo aumento (+15%):* em *${formatarTempoRestante(proxJurosMs)}*\n⏳ *Vencimento final (calote):* em *${formatarTempoRestante(divAtual.vencimentoTs - agora)}*\n💰 *Seu saldo na carteira:* *${eu.coins} GC*\n\n👉 Pague com *!quitar* (tudo) ou *!quitar <valor>*.`
        });
        return true;
    }

    // Pagar / quitar dívida (!quitar / !pagardivida [valor])
    if (['!quitar', '!pagardivida'].includes(base)) {
        const divAtual = atualizarDividaUsuario(eu, agora);
        if (!divAtual || divAtual.saldo <= 0) {
            await enviarSeguro(chatId, { text: '✅ Você não tem nenhuma dívida ativa para pagar!' });
            return true;
        }
        if (eu.coins <= 0) {
            await enviarSeguro(chatId, { text: `❌ Sua carteira está zerada (*0 GC*)! Você ainda deve *${divAtual.saldo} GuriCoins*.` });
            return true;
        }

        const argVal = partes[1] && /^\d+$/.test(partes[1]) ? parseInt(partes[1], 10) : divAtual.saldo;
        const pagar = Math.min(eu.coins, divAtual.saldo, Math.max(1, argVal));
        eu.coins -= pagar;
        divAtual.saldo -= pagar;

        if (divAtual.saldo <= 0) {
            eu.divida = null;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🎉🦈 *DÍVIDA 100% QUITADA!*\n\n💸 *Pago agora:* *${pagar} GuriCoins*\n✅ Seu nome está limpo novamente!\n🏦 *Saldo restante:* *${eu.coins} GC*`
            });
        } else {
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `💸 *ABATIMENTO DE DÍVIDA!*\n\n✅ *Pago:* *${pagar} GuriCoins*\n💣 *Ainda falta pagar:* *${divAtual.saldo} GuriCoins*\n🏦 *Saldo na carteira:* *${eu.coins} GC*`
            });
        }
        return true;
    }

    // 1) !saldo / !carteira / !gc
    if (['!saldo', '!carteira', '!gc', '!coins', '!guricoins'].includes(base)) {
        const ctx = extrairContextInfo(msg);
        const rawAlvo = ctx?.mentionedJid?.[0] || ctx?.participant || participanteId;
        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        const alvo = garantirUsuarioEco(db, alvoId, alvoId === participanteId ? nomeContato : 'Membro');
        salvarEconomia(db);

        const ativos = [];
        if (alvo.boost2xAte && agora < alvo.boost2xAte) {
            ativos.push(`⚡ *Boost 2x:* ativo (${formatarTempoRestante(alvo.boost2xAte - agora)})`);
        }
        if (alvo.escudoAte && agora < alvo.escudoAte) {
            ativos.push(`🛡️ *Escudo Anti-Roubo:* ativo (${formatarTempoRestante(alvo.escudoAte - agora)})`);
        }
        if (alvo.tagDesbloqueada) {
            ativos.push(`🏷️ *Tag VIP:* ${alvo.tagPersonalizada ? `"${alvo.tagPersonalizada}"` : '_Liberada (use !settag <texto>)_'}`);
        }

        const totalItens = Object.values(alvo.inventario || {}).reduce((acc, q) => acc + Number(q || 0), 0);
        const faltaMsgs = 10 - (alvo.msgsProgresso || 0);

        let txt = `🪙 *CARTEIRA DE ${alvo.nome.toUpperCase()}*\n\n`;
        txt += `💰 *Saldo:* *${alvo.coins} GuriCoins*\n`;
        txt += `💬 *Próxima moeda:* faltam *${faltaMsgs} msg(s)* contabilizadas\n`;
        txt += `🔥 *Streak Daily:* ${alvo.streakDaily || 0} dia(s)\n`;
        txt += `🎒 *Coleção:* ${totalItens} item(ns) no !inventario\n`;
        if (ativos.length > 0) {
            txt += `\n✨ *Efeitos & Vantagens Ativas:*\n${ativos.join('\n')}\n`;
        }
        txt += `\n_Use !daily, !loja, !pix ou !ricacos._`;

        await enviarSeguro(chatId, { text: txt });
        return true;
    }

    // 2) !daily / !diario
    if (['!daily', '!diario'].includes(base)) {
        const hoje = hojeBrasilia();
        if (eu.ultimoDaily === hoje) {
            await enviarSeguro(chatId, {
                text: `⏳ *@${participanteId.split('@')[0]}*, você já resgatou suas *GuriCoins* de hoje!\nVolte amanhã para continuar seu streak de *🔥 ${eu.streakDaily || 1} dia(s)*.`,
                mentions: [participanteId]
            });
            return true;
        }

        const ontem = ontemBrasilia();
        eu.streakDaily = (eu.ultimoDaily === ontem) ? (eu.streakDaily || 0) + 1 : 1;
        eu.ultimoDaily = hoje;

        const baseRecompensa = 15;
        const bonusStreak = Math.min(15, Math.max(0, (eu.streakDaily - 1) * 2));
        const totalGanho = baseRecompensa + bonusStreak;

        const divDaily = atualizarDividaUsuario(eu, agora);
        let avisoConfisco = '';
        if (divDaily && divDaily.saldo > 0) {
            const penhora = Math.min(divDaily.saldo, Math.ceil(totalGanho * 0.5));
            divDaily.saldo -= penhora;
            eu.coins += (totalGanho - penhora);
            if (divDaily.saldo <= 0) {
                eu.divida = null;
                avisoConfisco = `\n🦈 *Agiota confiscou ${penhora} GC* e sua dívida foi *100% QUITADA!*`;
            } else {
                avisoConfisco = `\n🦈 *Agiota confiscou ${penhora} GC* do seu daily! (Restam *${divDaily.saldo} GC* de dívida)`;
            }
        } else {
            eu.coins += totalGanho;
        }
        eu.totalGanho = (eu.totalGanho || 0) + totalGanho;
        salvarEconomia(db);

        await enviarSeguro(chatId, {
            text: `🎁 *DAILY RESGATADO!* 🪙\n\n👤 *Membro:* @${participanteId.split('@')[0]}\n💵 *Base:* +${baseRecompensa} GuriCoins\n🔥 *Bônus Streak (${eu.streakDaily}d):* +${bonusStreak} GuriCoins\n━━━━━━━━━━━━━━━\n💰 *Total recebido:* *+${totalGanho} GuriCoins*\n🏦 *Saldo atual:* *${eu.coins} GuriCoins*${avisoConfisco}`,
            mentions: [participanteId]
        });
        return true;
    }

    // 3) !ricacos / !topcoins
    if (['!ricacos', '!topcoins', '!topgc'].includes(base)) {
        const lista = Object.values(db.usuarios || {})
            .filter(u => (u.coins || 0) > 0)
            .sort((a, b) => (b.coins || 0) - (a.coins || 0))
            .slice(0, 10);

        if (lista.length === 0) {
            await enviarSeguro(chatId, { text: '🏦 *TOP RICAÇOS (GURICOINS)*\n\nNinguém tem GuriCoins ainda! Use *!daily* ou mande mensagens no grupo.' });
            return true;
        }

        const medalhas = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
        let txt = '🏦 *TOP 10 RICAÇOS — GURICOINS* 🪙\n\n';
        lista.forEach((u, i) => {
            const tag = (u.tagDesbloqueada && u.tagPersonalizada) ? ` [${u.tagPersonalizada}]` : '';
            txt += `${medalhas[i]} *${u.nome}*${tag} — *${u.coins} GC*\n`;
        });
        txt += '\n_Ganhe 1 GC a cada 10 msgs contabilizadas ou no !daily._';
        await enviarSeguro(chatId, { text: txt });
        return true;
    }

    // 4) !pix @usuario <valor>
    if (['!pix', '!transferir', '!pagar'].includes(base)) {
        const divPix = atualizarDividaUsuario(eu, agora);
        if (divPix && divPix.saldo > 0) {
            await enviarSeguro(chatId, { text: `🦈 *BLOQUEADO PELO AGIOTA!*\nVocê está devendo *${divPix.saldo} GuriCoins*! Quite sua dívida com *!quitar* antes de transferir moedas.` });
            return true;
        }
        const ctx = extrairContextInfo(msg);
        const rawAlvo = ctx?.mentionedJid?.[0] || ctx?.participant;
        const valorStr = partes.find(p => /^\d+$/.test(p));
        const valor = valorStr ? parseInt(valorStr, 10) : 0;

        if (!rawAlvo || valor <= 0) {
            await enviarSeguro(chatId, { text: '💸 *COMO FAZER PIX:*\nUse *!pix @usuario <valor>* (ou responda a mensagem da pessoa com *!pix <valor>*).' });
            return true;
        }

        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        if (alvoId === participanteId) {
            await enviarSeguro(chatId, { text: '🤔 Você não pode fazer Pix para si mesmo!' });
            return true;
        }
        if (eu.coins < valor) {
            await enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${eu.coins} GuriCoins*.` });
            return true;
        }

        const alvo = garantirUsuarioEco(db, alvoId, 'Membro');
        eu.coins -= valor;
        alvo.coins += valor;
        salvarEconomia(db);

        await enviarSeguro(chatId, {
            text: `💸 *PIX REALIZADO COM SUCESSO!* 🪙\n\n📤 *De:* @${participanteId.split('@')[0]}\n📥 *Para:* @${alvoId.split('@')[0]}\n💰 *Valor:* *${valor} GuriCoins*\n🏦 *Seu novo saldo:* *${eu.coins} GC*`,
            mentions: [participanteId, alvoId]
        });
        return true;
    }

    // 5) !roubar @usuario (testa o Escudo Anti-Roubo!)
    if (['!roubar', '!assaltar'].includes(base)) {
        const ctx = extrairContextInfo(msg);
        const rawAlvo = ctx?.mentionedJid?.[0] || ctx?.participant;
        if (!rawAlvo) {
            await enviarSeguro(chatId, { text: '🥷 Marque ou responda alguém para tentar roubar: *!roubar @usuario*' });
            return true;
        }
        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        if (alvoId === participanteId) {
            await enviarSeguro(chatId, { text: '🤡 Vai roubar a própria carteira?' });
            return true;
        }

        const cdRoubo = 2 * 60 * 60 * 1000; // 2 horas
        if (eu.ultimoRouboTs && agora - eu.ultimoRouboTs < cdRoubo) {
            await enviarSeguro(chatId, {
                text: `⏳ A polícia tá na cola! Aguarde *${formatarTempoRestante(cdRoubo - (agora - eu.ultimoRouboTs))}* para tentar roubar de novo.`
            });
            return true;
        }

        const alvo = garantirUsuarioEco(db, alvoId, 'Membro');
        if ((alvo.coins || 0) < 10) {
            await enviarSeguro(chatId, { text: '🥲 Essa pessoa tá lisa (menos de 10 GuriCoins), nem vale o risco!' });
            return true;
        }

        eu.ultimoRouboTs = agora;

        // Verifica Escudo Anti-Roubo
        if (alvo.escudoAte && agora < alvo.escudoAte) {
            const multa = Math.min(eu.coins, 10);
            eu.coins -= multa;
            alvo.coins += multa;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🛡️ *ROUBO BLOQUEADO PELO ESCUDO!*\n\n@${alvoId.split('@')[0]} estava com o *Escudo Anti-Roubo* ativado!\n🚔 @${participanteId.split('@')[0]} se deu mal e pagou *${multa} GuriCoins* de indenização!`,
                mentions: [participanteId, alvoId]
            });
            return true;
        }

        // 45% de chance de sucesso
        if (Math.random() < 0.45) {
            const maxRoubo = Math.min(25, Math.max(3, Math.floor(alvo.coins * 0.2)));
            const roubado = Math.floor(Math.random() * (maxRoubo - 2)) + 3;
            alvo.coins -= roubado;
            eu.coins += roubado;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🥷 *ASSALTO CONCLUÍDO!* 💰\n\n@${participanteId.split('@')[0]} passou a mão em *${roubado} GuriCoins* de @${alvoId.split('@')[0]}!\n_Dica: compre o 🛡️ Escudo Anti-Roubo na !loja._`,
                mentions: [participanteId, alvoId]
            });
        } else {
            const multa = Math.min(eu.coins, 8);
            eu.coins -= multa;
            salvarEconomia(db);
            await enviarSeguro(chatId, {
                text: `🚨 *DEU RUIM NO ASSALTO!*\n\n@${participanteId.split('@')[0]} tropeçou na fuga e perdeu *${multa} GuriCoins*!`,
                mentions: [participanteId]
            });
        }
        return true;
    }

    // 6) !loja / !lojinha
    if (['!loja', '!shop', '!lojinha'].includes(base)) {
        const funcionais = ITENS_LOJA.filter(i => i.categoria === 'funcional');
        const colecionaveis = ITENS_LOJA.filter(i => i.categoria === 'colecionavel');

        let txt = `🏪 *LOJINHA DOS GURI* 🪙\n`;
        txt += `💰 *Seu saldo:* *${eu.coins} GuriCoins*\n\n`;
        txt += `⚡ *VANTAGENS & PODERES:*\n`;
        for (const it of funcionais) {
            txt += `*${it.id}.* ${it.emoji} *${it.nome}* — *${it.preco} GC*\n   ↳ _${it.desc}_\n`;
        }
        txt += `\n🎭 *RELÍQUIAS & ITENS DOS GURI:*\n`;
        for (const it of colecionaveis) {
            txt += `*${it.id}.* ${it.emoji} *${it.nome}* — *${it.preco} GC*\n   ↳ _${it.desc}_\n`;
        }
        txt += `\n🛒 *Para comprar:* digite *!comprar <número>* (ex: *!comprar 4*)\n🎒 *Ver seus itens:* *!inventario*`;

        await enviarSeguro(chatId, { text: txt });
        return true;
    }

    // 7) !comprar <id ou nome>
    if (['!comprar', '!buy'].includes(base)) {
        const arg = partes.slice(1).join(' ').trim().toLowerCase();
        if (!arg) {
            await enviarSeguro(chatId, { text: '🛒 Informe o número ou nome do item! Ex: *!comprar 1* (veja os números na *!loja*).' });
            return true;
        }

        const numId = parseInt(arg, 10);
        const item = !isNaN(numId)
            ? ITENS_LOJA.find(i => i.id === numId)
            : ITENS_LOJA.find(i => i.nome.toLowerCase().includes(arg) || i.chave.includes(arg));

        if (!item) {
            await enviarSeguro(chatId, { text: '❌ Item não encontrado na *!loja*. Digite *!loja* para ver os números disponíveis.' });
            return true;
        }

        if (eu.coins < item.preco) {
            await enviarSeguro(chatId, {
                text: `❌ *GuriCoins insuficientes!*\n${item.emoji} *${item.nome}* custa *${item.preco} GC*, e você tem *${eu.coins} GC*.`
            });
            return true;
        }

        if (item.chave === 'tag_perfil' && eu.tagDesbloqueada) {
            await enviarSeguro(chatId, { text: '🏷️ Você já comprou a *Tag Personalizada*! Use *!settag <seu título>* para alterar quando quiser.' });
            return true;
        }

        eu.coins -= item.preco;

        let msgExtra = '';
        if (item.chave === 'boost_2x') {
            const baseTempo = (eu.boost2xAte && eu.boost2xAte > agora) ? eu.boost2xAte : agora;
            eu.boost2xAte = baseTempo + 30 * 60 * 1000;
            msgExtra = `\n⚡ *Boost 2x ativado!* Suas mensagens valem o dobro por *${formatarTempoRestante(eu.boost2xAte - agora)}*.`;
        } else if (item.chave === 'escudo_roubo') {
            const baseTempo = (eu.escudoAte && eu.escudoAte > agora) ? eu.escudoAte : agora;
            eu.escudoAte = baseTempo + 24 * 60 * 60 * 1000;
            msgExtra = `\n🛡️ *Escudo ativado!* Você está protegido contra roubos por *${formatarTempoRestante(eu.escudoAte - agora)}*.`;
        } else if (item.chave === 'tag_perfil') {
            eu.tagDesbloqueada = true;
            msgExtra = `\n🏷️ *Tag liberada!* Agora digite *!settag <seu título>* (ex: *!settag Rei da Resenha*) para colocar no seu *!perfil*.`;
        } else {
            eu.inventario[item.chave] = (eu.inventario[item.chave] || 0) + 1;
            msgExtra = `\n🎒 Item guardado no seu *!inventario*!`;
        }

        salvarEconomia(db);

        await enviarSeguro(chatId, {
            text: `✅ *COMPRA REALIZADA!* 🎉\n\n🛍️ *Item:* ${item.emoji} *${item.nome}*\n↳ _${item.desc}_\n💸 *Pago:* *${item.preco} GuriCoins*\n💰 *Saldo restante:* *${eu.coins} GC*${msgExtra}`
        });
        return true;
    }

    // 8) !inventario / !mochila
    if (['!inventario', '!inv', '!mochila'].includes(base)) {
        const ctx = extrairContextInfo(msg);
        const rawAlvo = ctx?.mentionedJid?.[0] || ctx?.participant || participanteId;
        const alvoId = await resolverJidReal(sock, chatId, rawAlvo).catch(() => rawAlvo);
        const alvo = garantirUsuarioEco(db, alvoId, alvoId === participanteId ? nomeContato : 'Membro');

        const linhas = [];
        for (const it of ITENS_LOJA.filter(i => i.categoria === 'colecionavel')) {
            const qtd = alvo.inventario?.[it.chave] || 0;
            if (qtd > 0) {
                linhas.push(`${it.emoji} *${it.nome}* (x${qtd})\n   ↳ _${it.desc}_`);
            }
        }

        const vantagens = [];
        if (alvo.boost2xAte && agora < alvo.boost2xAte) vantagens.push(`⚡ Boost 2x (${formatarTempoRestante(alvo.boost2xAte - agora)})`);
        if (alvo.escudoAte && agora < alvo.escudoAte) vantagens.push(`🛡️ Escudo Anti-Roubo (${formatarTempoRestante(alvo.escudoAte - agora)})`);
        if (alvo.tagDesbloqueada) vantagens.push(`🏷️ Tag VIP: ${alvo.tagPersonalizada || 'Sem texto (!settag)'}`);

        let txt = `🎒 *INVENTÁRIO DE ${alvo.nome.toUpperCase()}*\n\n`;
        if (vantagens.length > 0) {
            txt += `✨ *Vantagens:* ${vantagens.join(' • ')}\n\n`;
        }
        if (linhas.length === 0) {
            txt += `_A mochila está vazia! Compre relíquias na *!loja* com suas GuriCoins._`;
        } else {
            txt += `🏆 *Relíquias & Itens Colecionáveis:*\n${linhas.join('\n')}`;
        }

        await enviarSeguro(chatId, { text: txt });
        return true;
    }

    // 9) !settag <texto>
    if (['!settag', '!tag', '!titulo'].includes(base)) {
        if (!eu.tagDesbloqueada) {
            await enviarSeguro(chatId, { text: '🔒 Você ainda não possui a *Tag Personalizada*! Compre o item *3* na *!loja* (120 GuriCoins).' });
            return true;
        }
        const novaTag = partes.slice(1).join(' ').trim();
        if (!novaTag) {
            await enviarSeguro(chatId, { text: '🏷️ Digite o texto da sua tag! Ex: *!settag Lenda da Call* (máx. 22 caracteres).' });
            return true;
        }
        if (novaTag.length > 22) {
            await enviarSeguro(chatId, { text: '⚠️ A tag pode ter no máximo *22 caracteres*!' });
            return true;
        }
        eu.tagPersonalizada = novaTag;
        salvarEconomia(db);
        await enviarSeguro(chatId, { text: `✅ Tag personalizada atualizada para: *[${novaTag}]*!\nVeja como ficou no seu *!perfil*.` });
        return true;
    }

    return false;
}
