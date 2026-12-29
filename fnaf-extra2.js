import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const jogosV2Ativos = new Map();
const dueloVigiaPorJogador = new Map();

export function temJogoV2FnafAtivo(chatId) {
    return jogosV2Ativos.get(chatId)?.tipo || '';
}

function limparJogoV2(chatId) {
    const j = jogosV2Ativos.get(chatId);
    if (!j) return;
    if (j.timer) clearTimeout(j.timer);
    if (j.intervalo) clearInterval(j.intervalo);
    if (j.guarda) dueloVigiaPorJogador.delete(j.guarda);
    if (j.animatronico) dueloVigiaPorJogador.delete(j.animatronico);
    jogosV2Ativos.delete(chatId);
}

function premiarV2(chatId, jid, nome, coins, msgs, conqIds = [], deps) {
    try {
        if (coins > 0) {
            const db = lerEconomia();
            const u = garantirUsuarioEco(db, jid, nome);
            u.coins = (u.coins || 0) + coins;
            u.totalGanho = (u.totalGanho || 0) + coins;
            salvarEconomia(db);
        }
        if (msgs > 0 && deps?.lerRanking && deps?.salvarRanking) {
            const rk = deps.lerRanking();
            if (!rk.rankingsFechados) {
                if (!rk.usuarios[jid]) rk.usuarios[jid] = { id: jid, nome: nome || 'Jogador', mensagens: 0 };
                rk.usuarios[jid].mensagens = (rk.usuarios[jid].mensagens || 0) + msgs;
                deps.salvarRanking(rk, true);
            }
        }
        if (conqIds.length > 0 && deps?.lerConquistas && deps?.darConquista && deps?.salvarConquistas) {
            const c = deps.lerConquistas();
            const ganhas = [];
            for (const cid of conqIds) {
                if (deps.darConquista(c, jid, cid)) ganhas.push(cid);
            }
            if (ganhas.length > 0) {
                deps.salvarConquistas(c, true);
                if (deps.notificarNovasConquistas) deps.notificarNovasConquistas(chatId, jid, ganhas).catch(() => {});
            }
        }
    } catch (_) {}
}

export async function processarModosV2Fnaf(params) {
    const { textoOriginal, chatId: rawChatId, participanteId, nomeContato, ehGrupo, autorizado, deps, msg, sock, extrairContextInfo, resolverJidReal } = params;
    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();
    const sub = (partes[1] || '').toLowerCase();
    const chatId = (!ehGrupo && dueloVigiaPorJogador.has(participanteId)) ? dueloVigiaPorJogador.get(participanteId) : rawChatId;
    if (!ehGrupo && chatId === rawChatId) return false;
    const jogo = jogosV2Ativos.get(chatId);

    if (base === '!fnaf' && ['regras', 'como', 'ajuda'].includes(sub)) {
        const m = (partes[2] || '').toLowerCase();
        const guias = {
            vigia: '📹 *!FNAF VIGIA @PESSOA (1v1):* 6h (12 AM → 6 AM). Guarda vence sobrevivendo com bateria > 0%. Animatrônico vence atacando porta aberta ou zerando bateria.\n• *Animatrônico (mande no PV do bot!):* `!atacar esquerda|direita|duto`, `!blefe <lado>`, `!sabotar` (1x).\n• *Guarda (mande no PV do bot!):* `!porta esquerda|direita|duto` (-20%), `!esperar` (0%), `!audio` (1x).',
            pizzaria: '🍕 *!FNAF PIZZARIA (5 DIAS):* Compre atrações (`!comprar patos|rockstars|funtime|lefty`), ganhe lucro diário (Fama × $6), use `!patrocinio` (+$240, +18% risco) e `!seguranca` ($220, -30% risco) para não falir com processos!',
            plushtrap: '🐰 *!FNAF PLUSHTRAP (SOLO):* Começa a 6 passos do X (45s). Ouça os sons a cada 5s e digite `!luz` (máx 3x) exatamente quando ele pisar no X!',
            conserto: '🔧 *!FNAF CONSERTO (SOLO):* Obedeça às 6 ordens (`!peito`, `!modulo`, `!botao`, `!olho`, `!choque`, `!imovel`) — atenção aos bugs do HandUnit!',
            springlock: '🎭 *!FNAF SPRINGLOCK (2–10 JOGADORES):* Use `!ficar` (dobra pote), `!sair` (sai vivo), `!respirar` (1x: -15% risco) ou `!bater @pessoa` (1x: +20% risco no rival)!',
            roleta: '🎲 *!FNAF ROLETA (3–12 JOGADORES):* Tambor de 6 cargas. Na sua vez use `!girar`, `!espiar` (1x no PV), `!passar` (1x) ou `!inverter` (1x).'
        };
        await deps.enviarSeguro(chatId, { text: guias[m] || '📖 Use *!fnaf regras <modo>* (`vigia`, `pizzaria`, `plushtrap`, `conserto`, `springlock`, `roleta`)' });
        return true;
    }

    if (base === '!fnaf' && ['parar', 'stop', 'encerrar'].includes(sub) && jogo) {
        if (!autorizado && jogo.criador !== participanteId) return true;
        limparJogoV2(chatId);
        await deps.enviarSeguro(chatId, { text: `🛑 Modo *!fnaf ${jogo.tipo}* encerrado!` });
        return true;
    }
    // 1. PLUSHTRAP
    if (base === '!fnaf' && sub === 'plushtrap') {
        if (jogo) return true;
        const st = {
            tipo: 'plushtrap', criador: participanteId, distancia: 6, naPortaLateral: false, luzes: 3, passoAtual: 0,
            intervalo: setInterval(async () => {
                const atual = jogosV2Ativos.get(chatId);
                if (!atual || atual !== st) return;
                atual.passoAtual += 1;
                if (atual.passoAtual > 9) {
                    limparJogoV2(chatId);
                    await deps.enviarSeguro(chatId, { text: `⏰💀 *TEMPO ESGOTADO!* Plushtrap atacou @${participanteId.split('@')[0]}!`, mentions: [participanteId] }).catch(() => {});
                    return;
                }
                if (atual.distancia >= 2 && atual.distancia <= 4 && crypto.randomInt(1, 101) <= 25) {
                    atual.naPortaLateral = true;
                    await deps.enviarSeguro(chatId, { text: `🔦 *Turno ${atual.passoAtual}/9* | 💡 *Lanterna:* *${atual.luzes}/3*\n🚪👀 _Arranhão na porta lateral (se usar !luz agora, ele recua)!_` }).catch(() => {});
                    return;
                }
                atual.naPortaLateral = false;
                const avanco = atual.distancia === 6 ? 1 : (crypto.randomInt(1, 101) <= 22 ? 0 : (atual.distancia >= 4 && crypto.randomInt(1, 101) <= 40 ? 2 : 1));
                atual.distancia -= avanco;
                if (atual.distancia <= 0) {
                    limparJogoV2(chatId);
                    await deps.enviarSeguro(chatId, { text: `🐰💀 *JUMPSCARE DO PLUSHTRAP!!* @${participanteId.split('@')[0]} perdeu!`, mentions: [participanteId] }).catch(() => {});
                    return;
                }
                const sons = avanco === 0 ? '🤫 _Silêncio no corredor..._' : (avanco === 2 ? '👣💨 _*PAT-PAT!* 2 passos rápidos!_' : '👣 _*pat...* 1 passo no escuro..._');
                await deps.enviarSeguro(chatId, { text: `🔦 *Turno ${atual.passoAtual}/9* | 💡 *Lanterna:* *${atual.luzes}/3*\n${sons}\n👉 Digite *!luz* se ele pisou no *X*!` }).catch(() => {});
            }, 5000)
        };
        jogosV2Ativos.set(chatId, st);
        await deps.enviarSeguro(chatId, { text: `🐰🔦 *PLUSHTRAP — PARE NO X! (SOLO)*\n👤 @${participanteId.split('@')[0]}, ele começa a *6 passos* do *X* (45s). Ouça os passos e digite *!luz* (3 cargas) na hora exata!`, mentions: [participanteId] });
        return true;
    }

    if (jogo && jogo.tipo === 'plushtrap' && (base === '!luz' || (base === '!fnaf' && sub === 'luz'))) {
        if (participanteId !== jogo.criador) return false;
        jogo.luzes -= 1;
        if (!jogo.naPortaLateral && jogo.distancia === 1) {
            limparJogoV2(chatId);
            premiarV2(chatId, participanteId, nomeContato, 120, 45, ['fnaf_plushtrap_x'], deps);
            await deps.enviarSeguro(chatId, { text: `🎯🔦 *CRAVOU EM CIMA DO X!!* @${participanteId.split('@')[0]} ganhou *+120 GuriCoins* e *+45 msgs*!`, mentions: [participanteId] });
            return true;
        }
        if (jogo.luzes <= 0) {
            limparJogoV2(chatId);
            await deps.enviarSeguro(chatId, { text: `🪫💀 *LANTERNA ZEROU!* Plushtrap atacou no escuro!`, mentions: [participanteId] });
            return true;
        }
        jogo.naPortaLateral = false;
        jogo.distancia = Math.min(6, jogo.distancia + 1);
        await deps.enviarSeguro(chatId, { text: `💡 *FLASH!* Ele recuou para *${jogo.distancia} passo(s)* do X! (🔋 *${jogo.luzes}/3*)` });
        return true;
    }

    // 2. CONSERTO
    if (base === '!fnaf' && sub === 'conserto') {
        if (jogo) return true;
        const alvoAnim = crypto.randomInt(0, 2) === 0 ? 'Funtime Freddy' : 'Withered Bonnie';
        const pool = [
            { texto: 'Abra a placa torácica', cmd: '!peito' },
            { texto: 'Remova o módulo azul', cmd: '!modulo' },
            { texto: 'Aperte o botão verde', cmd: '!botao' },
            { texto: 'Encaixe o sensor ocular', cmd: '!olho' },
            { texto: 'Aplique pulso elétrico', cmd: '!choque' },
            { texto: '🚨 *OLHOS ABRIRAM! FIQUE IMÓVEL (!imovel)!*', cmd: '!imovel' },
            { texto: '⚠️ *BUG HANDUNIT: Ignore !botao, digite !modulo!*', cmd: '!modulo' }
        ];
        const seq = Array.from({ length: 6 }, () => pool[crypto.randomInt(0, pool.length)]);
        jogosV2Ativos.set(chatId, { tipo: 'conserto', criador: participanteId, alvoAnim, etapas: seq, idx: 0, timer: setTimeout(() => { if (jogosV2Ativos.get(chatId)?.tipo === 'conserto') limparJogoV2(chatId); }, 95000) });
        await deps.enviarSeguro(chatId, { text: `🔧🤖 *PARTS & SERVICE: ${alvoAnim.toUpperCase()} (1/6)*\n👤 @${participanteId.split('@')[0]} • Obedeça às 6 ordens!\n🎙️ *Ordem 1/6:* _"${seq[0].texto}"_\n📋 *!peito* • *!modulo* • *!botao* • *!olho* • *!choque* • *!imovel*`, mentions: [participanteId] });
        return true;
    }

    if (jogo && jogo.tipo === 'conserto' && ['!peito', '!modulo', '!botao', '!olho', '!choque', '!imovel'].includes(base)) {
        if (participanteId !== jogo.criador) return false;
        if (base !== jogo.etapas[jogo.idx].cmd) {
            limparJogoV2(chatId);
            await deps.enviarSeguro(chatId, { text: `💥💀 *ERRO NO CONSERTO!* Jumpscare!`, mentions: [participanteId] });
            return true;
        }
        jogo.idx += 1;
        if (jogo.idx >= jogo.etapas.length) {
            limparJogoV2(chatId);
            premiarV2(chatId, participanteId, nomeContato, 95, 40, ['fnaf_mecanico_elite'], deps);
            await deps.enviarSeguro(chatId, { text: `🔧🏆 *MANUTENÇÃO PERFEITA (6/6)!* @${participanteId.split('@')[0]} ganhou *+95 GuriCoins* e *+40 msgs*!`, mentions: [participanteId] });
            return true;
        }
        await deps.enviarSeguro(chatId, { text: `✅ *Etapa ${jogo.idx}/6 OK!*\n🎙️ *Ordem ${jogo.idx + 1}/6:* _"${jogo.etapas[jogo.idx].texto}"_` });
        return true;
    }

    // 3. PIZZARIA TYCOON
    if (base === '!fnaf' && sub === 'pizzaria') {
        if (jogo) return true;
        jogosV2Ativos.set(chatId, { tipo: 'pizzaria', criador: participanteId, dia: 1, caixa: 500, fama: 10, risco: 5, timer: setTimeout(() => { if (jogosV2Ativos.get(chatId)?.tipo === 'pizzaria') limparJogoV2(chatId); }, 240000) });
        await deps.enviarSeguro(chatId, {
            text: [
                '🍕🏢 *FAZBEAR PIZZERIA SIMULATOR — SEGUNDA (DIA 1/5)*',
                `👤 @${participanteId.split('@')[0]} | 💵 *$500* | ⭐ *Fama 10* | ⚖️ *Risco 5%*`,
                '🎯 *Como jogar:* 1 ação/dia por 5 dias (Lucro diário = Fama × $6). Evite falir com processos!',
                '• *!comprar patos* ($120: +18 Fama, +5% Risco)',
                '• *!comprar rockstars* ($320: +48 Fama, +16% Risco)',
                '• *!comprar funtime* ($500: +85 Fama, +30% Risco)',
                '• *!comprar lefty* ($250: +70 Fama, +42% Risco)',
                '• *!patrocinio* (+$240, +18% Risco) • *!seguranca* ($220, -30% Risco)'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'pizzaria' && ['!comprar', '!seguranca', '!patrocinio'].includes(base)) {
        if (participanteId !== jogo.criador) return false;
        if (base === '!seguranca') {
            if (jogo.caixa < 220) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $220!' }); return true; }
            jogo.caixa -= 220; jogo.risco = Math.max(0, jogo.risco - 30);
        } else if (base === '!patrocinio') {
            jogo.caixa += 240; jogo.risco = Math.min(95, jogo.risco + 18);
        } else if (sub === 'patos' || sub === 'barato') {
            if (jogo.caixa < 120) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $120!' }); return true; }
            jogo.caixa -= 120; jogo.fama += 18; jogo.risco += 5;
        } else if (sub === 'rockstars' || sub === 'medio') {
            if (jogo.caixa < 320) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $320!' }); return true; }
            jogo.caixa -= 320; jogo.fama += 48; jogo.risco += 16;
        } else if (sub === 'funtime' || sub === 'luxo') {
            if (jogo.caixa < 500) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $500!' }); return true; }
            jogo.caixa -= 500; jogo.fama += 85; jogo.risco += 30;
        } else if (sub === 'lefty') {
            if (jogo.caixa < 250) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $250!' }); return true; }
            jogo.caixa -= 250; jogo.fama += 70; jogo.risco += 42;
        } else {
            await deps.enviarSeguro(chatId, { text: '🛒 Use: *!comprar patos*, *rockstars*, *funtime* ou *lefty*!' });
            return true;
        }

        jogo.caixa += jogo.fama * 6;
        let multaTxt = '';
        if (jogo.risco > 20 && crypto.randomInt(1, 101) <= Math.floor(jogo.risco * 0.6)) {
            const m = Math.min(jogo.caixa, crypto.randomInt(140, 260));
            jogo.caixa -= m;
            multaTxt = `\n⚖️🚨 *PROCESSO!* Pagou *-$${m}* de acordo!`;
        }
        jogo.dia += 1;
        if (jogo.dia > 5) {
            const fFama = jogo.fama; const fRisco = jogo.risco;
            limparJogoV2(chatId);
            if (crypto.randomInt(1, 101) <= fRisco) {
                await deps.enviarSeguro(chatId, { text: `⚖️💥 *FALÊNCIA NO SÁBADO!* (${fRisco}% de risco) A Fazbear fechou sua filial!`, mentions: [participanteId] });
                return true;
            }
            const gc = Math.min(250, Math.max(50, Math.floor(fFama * 0.85)));
            premiarV2(chatId, participanteId, nomeContato, gc, 45, ['fnaf_tycoon_dono'], deps);
            await deps.enviarSeguro(chatId, { text: `🍕🏆 *SUCESSO NA FRANQUIA (5/5)!* @${participanteId.split('@')[0]} fechou com *${fFama} Fama* e ganhou *+${gc} GuriCoins* e *+45 msgs*!`, mentions: [participanteId] });
            return true;
        }
        await deps.enviarSeguro(chatId, { text: `📈 *Dia ${jogo.dia}/5* | 💵 *$${jogo.caixa}* | ⭐ *Fama ${jogo.fama}* | ⚖️ *Risco ${jogo.risco}%*${multaTxt}\n👉 *!comprar patos|rockstars|funtime|lefty* • *!patrocinio* • *!seguranca*` });
        return true;
    }
    // 4. VIGIA 1v1 (Guarda vs Animatrônico com jogadas secretas no PV!)
    if (base === '!fnaf' && sub === 'vigia') {
        if (jogo) return true;
        const ctxVg = extrairContextInfo ? extrairContextInfo(msg) : null;
        const rawAlvoVg = ctxVg?.mentionedJid?.[0] || ctxVg?.participant;
        if (!rawAlvoVg) {
            await deps.enviarSeguro(chatId, { text: '📹🐻 Use: *!fnaf vigia @pessoa* para iniciar o Duelo 1v1 (Guarda vs Animatrônico)!' });
            return true;
        }
        const alvoVg = resolverJidReal ? await resolverJidReal(sock, chatId, rawAlvoVg).catch(() => rawAlvoVg) : rawAlvoVg;
        if (alvoVg === participanteId) {
            await deps.enviarSeguro(chatId, { text: '🤡 Você não pode jogar contra si mesmo!' });
            return true;
        }
        const st = {
            tipo: 'vigia', criador: participanteId, guarda: participanteId, animatronico: alvoVg,
            hora: 12, bateria: 100, audioUsado: false, sabotagemUsada: false, escolhaAnim: '', escolhaGuarda: '',
            timer: setTimeout(() => { if (jogosV2Ativos.get(chatId) === st) limparJogoV2(chatId); }, 360000)
        };
        jogosV2Ativos.set(chatId, st);
        dueloVigiaPorJogador.set(participanteId, chatId);
        dueloVigiaPorJogador.set(alvoVg, chatId);

        await deps.enviarSeguro(alvoVg, {
            text: '🤖🔪 *VOCÊ É O ANIMATRÔNICO (!FNAF VIGIA)*\n🎯 Invada uma entrada aberta antes das 6 AM!\n👉 Mande AQUI no privado (ou no grupo):\n• *!atacar esquerda* | *!atacar direita* | *!atacar duto*\n• *!blefe esquerda|direita|duto* (barulho falso no grupo)\n• *!sabotar* (1x: drena -18% bateria)'
        }).catch(() => {});

        await deps.enviarSeguro(participanteId, {
            text: '🔦📹 *VOCÊ É O GUARDA NOTURNO (!FNAF VIGIA)*\n🎯 Sobreviva de *12 AM até 6 AM* com bateria > 0%!\n👉 Mande AQUI no privado (ou no grupo):\n• *!porta esquerda* | *!porta direita* | *!porta duto* (-20% bateria)\n• *!esperar* (0% bateria — ótimo contra blefe!)\n• *!audio* (1x: distrai qualquer ataque na hora)'
        }).catch(() => {});

        await deps.enviarSeguro(chatId, {
            text: [
                '📹🔦 *DUELO VIGIA 1v1: GUARDA vs ANIMATRÔNICO (12 AM → 6 AM)*',
                `🔦 *Guarda:* @${participanteId.split('@')[0]} (🔋 100%) | 🤖 *Animatrônico:* @${alvoVg.split('@')[0]}`,
                '📖 *Como jogar:* O Guarda precisa fechar a *mesma entrada* que o Animatrônico atacar (ou economizar bateria com *!esperar* se for blefe) até as 6 AM!',
                '🤫 *Mandem suas jogadas secretas no PRIVADO do bot* (ou aqui no grupo)!'
            ].join('\n'),
            mentions: [participanteId, alvoVg]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'vigia' && ['!atacar', '!blefe', '!sabotar', '!porta', '!esperar', '!audio'].includes(base)) {
        const partRealV = resolverJidReal ? await resolverJidReal(sock, chatId, participanteId).catch(() => participanteId) : participanteId;
        const ehAnim = participanteId === jogo.animatronico || partRealV === jogo.animatronico;
        const ehGuarda = participanteId === jogo.guarda || partRealV === jogo.guarda;

        if (ehAnim && ['!atacar', '!blefe', '!sabotar'].includes(base)) {
            if (base === '!sabotar') {
                if (jogo.sabotagemUsada) { await deps.enviarSeguro(rawChatId, { text: '⚠️ Já usou *!sabotar*!' }); return true; }
                jogo.sabotagemUsada = true;
                jogo.bateria = Math.max(0, jogo.bateria - 18);
                await deps.enviarSeguro(chatId, { text: `⚡🤖 *SABOTAGEM NO GERADOR!* Bateria do Guarda caiu *-18%* (restante: *${jogo.bateria}%*)!` });
                return true;
            }
            if (!['esquerda', 'direita', 'duto'].includes(sub)) { await deps.enviarSeguro(rawChatId, { text: '🤖 Use: *esquerda*, *direita* ou *duto*!' }); return true; }
            if (base === '!blefe') {
                await deps.enviarSeguro(chatId, { text: `🔊👀 *PASSOS METÁLICOS PERTO DE (${sub.toUpperCase()})!*` });
                return true;
            }
            jogo.escolhaAnim = sub;
            await deps.enviarSeguro(rawChatId, { text: `🤖✅ Ataque secreto travado em *${sub.toUpperCase()}*!` });
        } else if (ehGuarda && ['!porta', '!esperar', '!audio'].includes(base)) {
            if (base === '!audio') {
                if (jogo.audioUsado) { await deps.enviarSeguro(rawChatId, { text: '🔇 Já usou *!audio*!' }); return true; }
                jogo.audioUsado = true;
                jogo.escolhaGuarda = 'audio';
                await deps.enviarSeguro(rawChatId, { text: '🔊✅ Isca de áudio ativada!' });
            } else if (base === '!esperar') {
                jogo.escolhaGuarda = 'nenhuma';
                await deps.enviarSeguro(rawChatId, { text: '🔦✅ Você escolheu *ESPERAR* (0% bateria)!' });
            } else {
                if (!['esquerda', 'direita', 'duto'].includes(sub)) { await deps.enviarSeguro(rawChatId, { text: '🔦 Use: *esquerda*, *direita* ou *duto*!' }); return true; }
                jogo.escolhaGuarda = sub;
                jogo.bateria -= 20;
                await deps.enviarSeguro(rawChatId, { text: `🚪✅ Porta *${sub.toUpperCase()}* fechada! (🔋 *${jogo.bateria}%*)` });
            }
        } else {
            return false;
        }

        if (jogo.escolhaAnim && jogo.escolhaGuarda) {
            const atk = jogo.escolhaAnim;
            const def = jogo.escolhaGuarda;
            jogo.escolhaAnim = '';
            jogo.escolhaGuarda = '';
            const horaTxt = jogo.hora === 12 ? '12 AM' : `${jogo.hora} AM`;

            if (def !== 'audio' && atk !== def) {
                const animId = jogo.animatronico; const guardaId = jogo.guarda;
                limparJogoV2(chatId);
                premiarV2(chatId, animId, 'Animatrônico', 100, 40, ['fnaf_vigia_mestre'], deps);
                await deps.enviarSeguro(chatId, { text: `💀🚪 *JUMPSCARE ÀS ${horaTxt}!!* Atacou por *${atk.toUpperCase()}* enquanto o Guarda vigiou *${def.toUpperCase()}*!\n🏆 @${animId.split('@')[0]} venceu @${guardaId.split('@')[0]} (*+100 GC* + *+40 msgs*)!`, mentions: [animId, guardaId] });
                return true;
            }
            if (jogo.bateria <= 0) {
                const animId = jogo.animatronico; const guardaId = jogo.guarda;
                limparJogoV2(chatId);
                premiarV2(chatId, animId, 'Animatrônico', 100, 40, ['fnaf_vigia_mestre'], deps);
                await deps.enviarSeguro(chatId, { text: `🪫💀 *APAGÃO ÀS ${horaTxt}!* Bateria zerou! 🏆 @${animId.split('@')[0]} venceu (*+100 GC* + *+40 msgs*)!`, mentions: [animId, guardaId] });
                return true;
            }
            jogo.hora = jogo.hora === 12 ? 1 : jogo.hora + 1;
            if (jogo.hora >= 6) {
                const guardaId = jogo.guarda;
                limparJogoV2(chatId);
                premiarV2(chatId, guardaId, 'Guarda Noturno', 100, 40, ['fnaf_vigia_mestre'], deps);
                await deps.enviarSeguro(chatId, { text: `🕕🎉 *6:00 AM! O GUARDA SOBREVIVEU!* @${guardaId.split('@')[0]} venceu e ganhou *+100 GuriCoins* e *+40 msgs*!`, mentions: [guardaId] });
                return true;
            }
            await deps.enviarSeguro(chatId, { text: `🛡️⏰ *${horaTxt} SOBREVIVIDA → AGORA SÃO ${jogo.hora} AM!* (🔋 Bateria: *${jogo.bateria}%*)\n👉 Mandem as jogadas de *${jogo.hora} AM*!` });
        }
        return true;
    }

    // 5. SPRINGLOCK (2 a 10 jogadores)
    if (base === '!fnaf' && sub === 'springlock') {
        if (jogo) return true;
        jogosV2Ativos.set(chatId, { tipo: 'springlock', fase: 'lobby', criador: participanteId, jogadores: [participanteId], riscos: new Map([[participanteId, 18]]), sabotagemUsada: new Set(), respirarUsado: new Set(), pote: 50, rodada: 1, timer: setTimeout(() => { if (jogosV2Ativos.get(chatId)?.fase === 'lobby') limparJogoV2(chatId); }, 180000) });
        await deps.enviarSeguro(chatId, { text: `🎭💦 *TRAJE SPRINGLOCK (2–10 JOGADORES)*\n🎯 *Como jogar:* A cada rodada o pote dobra, mas o risco da trava falhar sobe! Use *!sair* para garantir sua parte ou sobreviva até o fim!\n👑 *Host:* @${participanteId.split('@')[0]} (1/10) • Digite *!entrarspring* e *!iniciarspring*!`, mentions: [participanteId] });
        return true;
    }

    if (jogo && jogo.tipo === 'springlock' && jogo.fase === 'lobby' && base === '!entrarspring') {
        if (!jogo.jogadores.includes(participanteId)) {
            jogo.jogadores.push(participanteId);
            jogo.riscos.set(participanteId, 18);
            await deps.enviarSeguro(chatId, { text: `🎭 @${participanteId.split('@')[0]} vestiu um traje Springlock! (*${jogo.jogadores.length}/10*)`, mentions: [participanteId] });
        }
        return true;
    }

    if (jogo && jogo.tipo === 'springlock' && jogo.fase === 'lobby' && base === '!iniciarspring') {
        if (jogo.jogadores.length < 2) { await deps.enviarSeguro(chatId, { text: '⚠️ Precisa de pelo menos *2 jogadores*!' }); return true; }
        jogo.fase = 'ativo';
        jogo.escolhas = new Map();
        await deps.enviarSeguro(chatId, { text: '🎭🌧️ *RODADA 1 — POTE: 50 GC*\n👉 Digitem *!ficar* (dobrar), *!sair* (garantir), *!respirar* (1x: -15% risco) ou *!bater @pessoa* (1x: +20% risco no rival)!' });
        return true;
    }

    if (jogo && jogo.tipo === 'springlock' && jogo.fase === 'ativo' && ['!ficar', '!sair', '!bater', '!respirar'].includes(base)) {
        if (!jogo.jogadores.includes(participanteId)) return false;
        if (base === '!respirar') {
            if (jogo.respirarUsado.has(participanteId)) return true;
            jogo.respirarUsado.add(participanteId);
            jogo.riscos.set(participanteId, Math.max(8, (jogo.riscos.get(participanteId) || 18) - 15));
            await deps.enviarSeguro(chatId, { text: `😮‍💨 @${participanteId.split('@')[0]} segurou a respiração! Risco caiu para *${jogo.riscos.get(participanteId)}%*!`, mentions: [participanteId] });
            return true;
        }
        if (base === '!bater') {
            if (jogo.sabotagemUsada.has(participanteId)) return true;
            const ctxB = extrairContextInfo ? extrairContextInfo(msg) : null;
            const rawB = ctxB?.mentionedJid?.[0] || ctxB?.participant;
            const alvoB = resolverJidReal ? await resolverJidReal(sock, chatId, rawB).catch(() => rawB) : rawB;
            if (!alvoB || !jogo.jogadores.includes(alvoB) || alvoB === participanteId) return true;
            jogo.sabotagemUsada.add(participanteId);
            jogo.riscos.set(alvoB, Math.min(92, (jogo.riscos.get(alvoB) || 18) + 20));
            await deps.enviarSeguro(chatId, { text: `👊💥 @${participanteId.split('@')[0]} bateu no traje de @${alvoB.split('@')[0]} (*${jogo.riscos.get(alvoB)}%* risco)!`, mentions: [participanteId, alvoB] });
            return true;
        }
        if (base === '!sair') {
            const ganhoS = Math.max(15, Math.floor(jogo.pote / jogo.jogadores.length));
            jogo.jogadores = jogo.jogadores.filter(j => j !== participanteId);
            premiarV2(chatId, participanteId, nomeContato, ganhoS, 15, [], deps);
            await deps.enviarSeguro(chatId, { text: `🏃✅ @${participanteId.split('@')[0]} saiu vivo com *+${ganhoS} GC*!`, mentions: [participanteId] });
            if (jogo.jogadores.length <= 1) {
                const ult = jogo.jogadores[0]; const poteR = jogo.pote;
                limparJogoV2(chatId);
                if (ult) {
                    premiarV2(chatId, ult, 'Sobrevivente', poteR, 35, ['fnaf_springlock_sobrevivente'], deps);
                    await deps.enviarSeguro(chatId, { text: `👑🎭 *ÚLTIMO SOBREVIVENTE!* @${ult.split('@')[0]} levou *+${poteR} GC* e *+35 msgs*!`, mentions: [ult] });
                }
            }
            return true;
        }
        if (base === '!ficar') {
            jogo.escolhas.set(participanteId, 'ficar');
            if (jogo.escolhas.size < jogo.jogadores.length) {
                await deps.enviarSeguro(chatId, { text: `🎭 @${participanteId.split('@')[0]} ficou! (*${jogo.escolhas.size}/${jogo.jogadores.length}*)`, mentions: [participanteId] });
                return true;
            }
            jogo.escolhas.clear();
            jogo.pote *= 2;
            jogo.rodada += 1;
            const est = []; const vivos = [];
            for (const jS of jogo.jogadores) {
                const r = jogo.riscos.get(jS) || 18;
                if (crypto.randomInt(1, 101) <= r) est.push(jS);
                else { jogo.riscos.set(jS, Math.min(92, r + 20)); vivos.push(jS); }
            }
            jogo.jogadores = vivos;
            if (vivos.length === 0) { limparJogoV2(chatId); await deps.enviarSeguro(chatId, { text: '💀💦 *SPRINGLOCK FAILURE GERAL!!* Ninguém sobreviveu!' }); return true; }
            if (vivos.length === 1) {
                const camp = vivos[0]; const pF = jogo.pote;
                limparJogoV2(chatId);
                premiarV2(chatId, camp, 'Sobrevivente', pF, 40, ['fnaf_springlock_sobrevivente'], deps);
                await deps.enviarSeguro(chatId, { text: `👑🎭 *SOBREVIVENTE ÚNICO!* @${camp.split('@')[0]} faturou *+${pF} GC* e *+40 msgs*!`, mentions: [camp] });
                return true;
            }
            const rngC = crypto.randomInt(1, 101);
            let clima = '';
            if (rngC <= 38) { for (const jv of vivos) jogo.riscos.set(jv, Math.min(94, (jogo.riscos.get(jv) || 18) + 15)); clima = '🌧️ *GOTEIRA!* (+15% risco geral)\n'; }
            await deps.enviarSeguro(chatId, { text: `${est.length ? '💀 *Estouraram:* ' + est.map(j => '@' + j.split('@')[0]).join(', ') + '\n' : ''}${clima}🎭 *RODADA ${jogo.rodada}* | 💰 *Pote:* *${jogo.pote} GC*\n👥 *Vivos:* ${vivos.map(j => `@${j.split('@')[0]} (${jogo.riscos.get(j)}%)`).join(', ')}`, mentions: [...est, ...vivos] });
            return true;
        }
    }

    // 6. ROLETA DO ENDOESQUELETO (3 a 12 jogadores)
    if (base === '!fnaf' && sub === 'roleta') {
        if (jogo) return true;
        jogosV2Ativos.set(chatId, { tipo: 'roleta', fase: 'lobby', criador: participanteId, jogadores: [participanteId], turnoIdx: 0, sentido: 1, balaPos: crypto.randomInt(1, 7), tamborAtual: 1, poteRoleta: 80, espiou: new Set(), passou: new Set(), inverteu: new Set() });
        await deps.enviarSeguro(chatId, { text: `🎲🤖 *ROLETA DO ENDOESQUELETO (3–12 JOGADORES)*\n🎯 *Como jogar:* Tambor de 6 cargas — sobreviva até ser o último vivo! Use *!girar*, *!espiar* (1x PV), *!passar* (1x) ou *!inverter* (1x).\n👑 *Host:* @${participanteId.split('@')[0]} (1/12) • Digite *!entrarroleta* e *!iniciarroleta*!`, mentions: [participanteId] });
        return true;
    }

    if (jogo && jogo.tipo === 'roleta' && jogo.fase === 'lobby' && base === '!entrarroleta') {
        if (!jogo.jogadores.includes(participanteId)) {
            jogo.jogadores.push(participanteId);
            await deps.enviarSeguro(chatId, { text: `🎲 @${participanteId.split('@')[0]} entrou na roda! (*${jogo.jogadores.length}/12*)`, mentions: [participanteId] });
        }
        return true;
    }

    if (jogo && jogo.tipo === 'roleta' && jogo.fase === 'lobby' && base === '!iniciarroleta') {
        if (jogo.jogadores.length < 3) { await deps.enviarSeguro(chatId, { text: '⚠️ Precisa de pelo menos *3 jogadores*!' }); return true; }
        jogo.fase = 'ativo';
        await deps.enviarSeguro(chatId, { text: `🎲🔥 *ROLETA INICIADA!* (Pote: *80 GC*)\n👉 Vez de @${jogo.jogadores[0].split('@')[0]}: *!girar*, *!espiar*, *!passar* ou *!inverter*!`, mentions: [jogo.jogadores[0]] });
        return true;
    }

    if (jogo && jogo.tipo === 'roleta' && jogo.fase === 'ativo' && ['!girar', '!espiar', '!passar', '!inverter'].includes(base)) {
        const nJ = jogo.jogadores.length;
        const aIdx = ((jogo.turnoIdx % nJ) + nJ) % nJ;
        if (participanteId !== jogo.jogadores[aIdx]) return false;

        if (base === '!espiar') {
            if (jogo.espiou.has(participanteId)) return true;
            jogo.espiou.add(participanteId);
            await deps.enviarSeguro(participanteId, { text: jogo.tamborAtual === jogo.balaPos ? '🚨 *PERIGO! A CARGA ATUAL VAI DISPARAR!*' : '✅ *Carga vazia! Pode girar tranquilo!*' }).catch(() => {});
            await deps.enviarSeguro(chatId, { text: `👁️ @${participanteId.split('@')[0]} espiou o tambor no PV! Agora digite *!girar*, *!passar* ou *!inverter*!`, mentions: [participanteId] });
            return true;
        }
        if (base === '!inverter') {
            if (jogo.inverteu.has(participanteId)) return true;
            jogo.inverteu.add(participanteId);
            jogo.sentido *= -1;
            jogo.turnoIdx = (((aIdx + jogo.sentido) % nJ) + nJ) % nJ;
            const pInv = jogo.jogadores[jogo.turnoIdx];
            await deps.enviarSeguro(chatId, { text: `🔄⚡ @${participanteId.split('@')[0]} inverteu o sentido! Vez de @${pInv.split('@')[0]}!`, mentions: [participanteId, pInv] });
            return true;
        }
        if (base === '!passar') {
            if (jogo.passou.has(participanteId)) return true;
            jogo.passou.add(participanteId);
            jogo.turnoIdx = (((aIdx + jogo.sentido) % nJ) + nJ) % nJ;
            const pPas = jogo.jogadores[jogo.turnoIdx];
            await deps.enviarSeguro(chatId, { text: `⏭️ @${participanteId.split('@')[0]} passou a vez para @${pPas.split('@')[0]}!`, mentions: [participanteId, pPas] });
            return true;
        }
        if (base === '!girar') {
            if (jogo.tamborAtual === jogo.balaPos) {
                jogo.jogadores = jogo.jogadores.filter(j => j !== participanteId);
                jogo.balaPos = crypto.randomInt(1, 7);
                jogo.tamborAtual = 1;
                if (jogo.jogadores.length === 1) {
                    const vencR = jogo.jogadores[0]; const pFinal = jogo.poteRoleta || 120;
                    limparJogoV2(chatId);
                    premiarV2(chatId, vencR, 'Campeão da Roleta', pFinal, 40, ['fnaf_roleta_rei'], deps);
                    await deps.enviarSeguro(chatId, { text: `💥💀 @${participanteId.split('@')[0]} foi eliminado!\n👑🏆 *CAMPEÃO DA ROLETA:* @${vencR.split('@')[0]} ganhou *+${pFinal} GC* e *+40 msgs*!`, mentions: [participanteId, vencR] });
                    return true;
                }
                const proxR = jogo.jogadores[aIdx % jogo.jogadores.length];
                await deps.enviarSeguro(chatId, { text: `💥💀 *DISPAROU!* @${participanteId.split('@')[0]} eliminado! Vez de @${proxR.split('@')[0]}!`, mentions: [participanteId, proxR] });
                return true;
            }
            jogo.tamborAtual += 1;
            jogo.poteRoleta = (jogo.poteRoleta || 80) + 30;
            jogo.turnoIdx = (((aIdx + jogo.sentido) % nJ) + nJ) % nJ;
            const proxS = jogo.jogadores[jogo.turnoIdx];
            await deps.enviarSeguro(chatId, { text: `😮‍💨 *CLICK!* Carga vazia! (💰 Pote: *${jogo.poteRoleta} GC*)\n👉 Vez de @${proxS.split('@')[0]}!`, mentions: [proxS] });
            return true;
        }
    }

    return false;
}
