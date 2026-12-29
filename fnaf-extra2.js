import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const jogosV2Ativos = new Map();

export function temJogoV2FnafAtivo(chatId) {
    return jogosV2Ativos.get(chatId)?.tipo || '';
}

function limparJogoV2(chatId) {
    const j = jogosV2Ativos.get(chatId);
    if (!j) return;
    if (j.timer) clearTimeout(j.timer);
    if (j.intervalo) clearInterval(j.intervalo);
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
                if (deps.notificarNovasConquistas) {
                    deps.notificarNovasConquistas(chatId, jid, ganhas).catch(() => {});
                }
            }
        }
    } catch (_) {}
}

export async function processarModosV2Fnaf(params) {
    const { textoOriginal, chatId, participanteId, nomeContato, ehGrupo, autorizado, deps, msg, sock, extrairContextInfo, resolverJidReal } = params;
    if (!ehGrupo) return false;

    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();
    const sub = (partes[1] || '').toLowerCase();
    const jogo = jogosV2Ativos.get(chatId);

    if (base === '!fnaf' && ['parar', 'stop', 'encerrar', 'cancelar'].includes(sub) && jogo) {
        if (!autorizado && jogo.criador !== participanteId) {
            await deps.enviarSeguro(chatId, { text: '🔒 Apenas quem iniciou o modo ou um ADM pode encerrar!' });
            return true;
        }
        limparJogoV2(chatId);
        await deps.enviarSeguro(chatId, { text: `🛑 Modo *!fnaf ${jogo.tipo}* encerrado!` });
        return true;
    }

    // =========================================================================
    // 1. !fnaf plushtrap (FNAF 4 Hardcore — 6 passos, porta lateral e 45s!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'plushtrap') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* ativo neste chat!` });
            return true;
        }
        const st = {
            tipo: 'plushtrap',
            criador: participanteId,
            nome: nomeContato,
            distancia: 6, // 6 = cadeira | 1 = EM CIMA DO X | 0 = JUMPSCARE
            naPortaLateral: false,
            luzes: 3,
            passoAtual: 0,
            intervalo: setInterval(async () => {
                const atual = jogosV2Ativos.get(chatId);
                if (!atual || atual !== st) return;
                atual.passoAtual += 1;

                if (atual.passoAtual > 9) {
                    limparJogoV2(chatId);
                    await deps.enviarSeguro(chatId, {
                        text: `⏰💀 *TEMPO ESGOTADO (45s)!* Plushtrap escapou no escuro e atacou @${participanteId.split('@')[0]}!`,
                        mentions: [participanteId]
                    }).catch(() => {});
                    return;
                }

                // 25% de chance de se esconder na porta lateral (se acender !luz agora, ele foge para trás!)
                if (atual.distancia >= 2 && atual.distancia <= 4 && crypto.randomInt(1, 101) <= 25) {
                    atual.naPortaLateral = true;
                    await deps.enviarSeguro(chatId, {
                        text: `🔦 *Turno ${atual.passoAtual}/9* | 💡 *Lanterna:* *${atual.luzes}/3*\n🚪👀 _*RASP-RASP...* Um arranhão veio de dentro da porta lateral!_\n👉 Pense bem antes de usar *!luz*!`
                    }).catch(() => {});
                    return;
                }

                atual.naPortaLateral = false;
                const avanco = atual.distancia === 6 ? 1 : (crypto.randomInt(1, 101) <= 22 ? 0 : (atual.distancia >= 4 && crypto.randomInt(1, 101) <= 40 ? 2 : 1));
                atual.distancia -= avanco;

                if (atual.distancia <= 0) {
                    limparJogoV2(chatId);
                    await deps.enviarSeguro(chatId, {
                        text: `🐰💀 *JUMPSCARE DO PLUSHTRAP!!* Ele passou do X e pulou direto no seu rosto!\n💸 @${participanteId.split('@')[0]} perdeu o desafio!`,
                        mentions: [participanteId]
                    }).catch(() => {});
                    return;
                }

                const sons = avanco === 0
                    ? '🤫 _[Silêncio absoluto no corredor... apenas o tique-taque do relógio...]_'
                    : (avanco === 2 ? '👣💨 _*PAT-PAT!* Passos apressados ecoaram no piso de madeira!_' : '👣 _*pat...* Um passo leve no escuro..._');

                await deps.enviarSeguro(chatId, {
                    text: `🔦 *Turno ${atual.passoAtual}/9* | 💡 *Lanterna:* *${atual.luzes}/3*\n${sons}\n👉 Digite *!luz* se achar que ele pisou no *X*!`
                }).catch(() => {});
            }, 5000)
        };
        jogosV2Ativos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🐰🔦 *PLUSHTRAP — CORREDOR ESCURO FNAF 4 (HARDCORE)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `👤 *Jogador:* @${participanteId.split('@')[0]}`,
                '🪑 Plushtrap está na cadeira a *6 passos* do *X* branco no chão (limite: *45s*).',
                '💡 Você tem *3 cargas de lanterna (!luz)* — cuidado com as portas laterais e passos falsos!',
                '',
                '👉 Ouça os sons no escuro e digite *!luz* quando ele pisar no *X*!'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'plushtrap' && (base === '!luz' || (base === '!fnaf' && sub === 'luz'))) {
        if (participanteId !== jogo.criador) return false;
        jogo.luzes -= 1;

        if (!jogo.naPortaLateral && jogo.distancia === 1) {
            limparJogoV2(chatId);
            premiarV2(chatId, participanteId, nomeContato, 120, 45, ['fnaf_plushtrap_x'], deps);
            await deps.enviarSeguro(chatId, {
                text: `🎯🔦 *CRAVOU EM CIMA DO X!!* Plushtrap congelou bem na marca branca!\n⏭️ *2 horas puladas!* @${participanteId.split('@')[0]} faturou *+120 GuriCoins* e *+45 msgs*!`,
                mentions: [participanteId]
            });
            return true;
        }

        if (jogo.luzes <= 0) {
            const distFinal = jogo.distancia;
            limparJogoV2(chatId);
            await deps.enviarSeguro(chatId, {
                text: `🪫💀 *PILHAS DA LANTERNA ZERARAM!* Plushtrap estava a *${distFinal} passo(s)* do X e atacou no escuro!`,
                mentions: [participanteId]
            });
            return true;
        }

        if (jogo.naPortaLateral) {
            jogo.naPortaLateral = false;
            jogo.distancia = Math.min(6, jogo.distancia + 2);
            await deps.enviarSeguro(chatId, {
                text: `🚪💨 *ERA BLEFE NA PORTA LATERAL!* Plushtrap recuou para *${jogo.distancia} passos* do X!\n🔋 *Lanterna:* *${jogo.luzes}/3*`
            });
            return true;
        }

        await deps.enviarSeguro(chatId, {
            text: `💡 *FLASH!* Plushtrap ainda está a *${jogo.distancia} passo(s)* do X e recuou 1 casa na sombra!\n🔋 *Lanterna restante:* *${jogo.luzes}/3*`
        });
        jogo.distancia = Math.min(6, jogo.distancia + 1);
        return true;
    }

    // =========================================================================
    // 2. !fnaf conserto (Parts & Service — 6 Etapas + HandUnit Bugado + Choque!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'conserto') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* ativo neste chat!` });
            return true;
        }
        const alvoAnim = crypto.randomInt(0, 2) === 0 ? 'Funtime Freddy' : 'Withered Bonnie';
        const etapasPool = [
            { texto: 'Abra a placa torácica com cuidado', cmd: '!peito' },
            { texto: 'Remova o módulo de energia secundário', cmd: '!modulo' },
            { texto: 'Pressione o botão verde de calibração interna', cmd: '!botao' },
            { texto: 'Encaixe o sensor ocular óptico', cmd: '!olho' },
            { texto: 'Aplique um pulso elétrico controlado de contenção', cmd: '!choque' },
            { texto: '🚨 *OS OLHOS DELE ABRIRAM NO ESCURO! FIQUE IMÓVEL AGORA!*', cmd: '!imovel' },
            { texto: '⚠️ *BUG DO HANDUNIT: Ignore !botao — digite !modulo imediatamente!*', cmd: '!modulo' },
            { texto: '⚠️ *FALHA DE VOZ DO HANDUNIT: NÃO toque no !peito — digite !imovel!*', cmd: '!imovel' }
        ];
        const seq = Array.from({ length: 6 }, () => etapasPool[crypto.randomInt(0, etapasPool.length)]);
        const st = {
            tipo: 'conserto',
            criador: participanteId,
            alvoAnim,
            etapas: seq,
            idx: 0,
            timer: setTimeout(() => {
                if (jogosV2Ativos.get(chatId) === st) {
                    limparJogoV2(chatId);
                    deps.enviarSeguro(chatId, { text: `⏰💀 *TEMPO ESGOTADO!* ${alvoAnim} despertou na mesa de manutenção!` }).catch(() => {});
                }
            }, 95000)
        };
        jogosV2Ativos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                `🔧🤖 *PARTS & SERVICE: ${alvoAnim.toUpperCase()} (ETAPA 1/6)*`,
                '━━━━━━━━━━━━━━━━━━━━━━',
                `👤 *Técnico:* @${participanteId.split('@')[0]}`,
                `🎙️ *HandUnit:* _"${seq[0].texto}"_`,
                '',
                '📋 *Ferramentas:* *!peito* • *!modulo* • *!botao* • *!olho* • *!choque* • *!imovel*'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'conserto' && ['!peito', '!modulo', '!botao', '!olho', '!choque', '!imovel'].includes(base)) {
        if (participanteId !== jogo.criador) return false;
        const atualEtapa = jogo.etapas[jogo.idx];
        if (base !== atualEtapa.cmd) {
            const nomeA = jogo.alvoAnim;
            limparJogoV2(chatId);
            await deps.enviarSeguro(chatId, {
                text: `💥💀 *ERRO FATAL NA MANUTENÇÃO!* Você usou *${base}* quando o correto era *${atualEtapa.cmd}*! Jumpscare de *${nomeA}*!`,
                mentions: [participanteId]
            });
            return true;
        }

        jogo.idx += 1;
        if (jogo.idx >= jogo.etapas.length) {
            const nomeA = jogo.alvoAnim;
            limparJogoV2(chatId);
            premiarV2(chatId, participanteId, nomeContato, 95, 40, ['fnaf_mecanico_elite'], deps);
            await deps.enviarSeguro(chatId, {
                text: `🔧🏆 *MANUTENÇÃO PERFEITA (6/6)!* @${participanteId.split('@')[0]} estabilizou *${nomeA}* sem errar nada e ganhou *+95 GuriCoins* e *+40 msgs*!`,
                mentions: [participanteId]
            });
            return true;
        }

        const prox = jogo.etapas[jogo.idx];
        await deps.enviarSeguro(chatId, {
            text: `✅ *Etapa ${jogo.idx}/6 concluída!*\n🎙️ *HandUnit (${jogo.idx + 1}/6):* _"${prox.texto}"_\n👉 *!peito* • *!modulo* • *!botao* • *!olho* • *!choque* • *!imovel*`
        });
        return true;
    }

    // =========================================================================
    // 3. !fnaf pizzaria (FNAF 6 Tycoon Real — Atrações, Patrocínios e Processos!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'pizzaria') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* ativo neste chat!` });
            return true;
        }
        const st = {
            tipo: 'pizzaria',
            criador: participanteId,
            dia: 1,
            caixa: 500,
            fama: 10,
            risco: 5,
            patrocinioAtivo: false,
            timer: setTimeout(() => {
                if (jogosV2Ativos.get(chatId) === st) limparJogoV2(chatId);
            }, 4 * 60 * 1000)
        };
        jogosV2Ativos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🍕🏢 *FREDDY FAZBEAR\'S PIZZERIA SIMULATOR — SEGUNDA (DIA 1/5)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `👤 *Franqueado:* @${participanteId.split('@')[0]}`,
                '💵 *Orçamento:* *$500* | ⭐ *Fama:* *10* | ⚖️ *Risco de Processo:* *5%*',
                '',
                '🛒 *Catálogo de Atrações & Segurança:*',
                '• *!comprar patos* ($120) — _Bucket Bob & Trash Gang_ (+18 Fama | +5% Risco)',
                '• *!comprar rockstars* ($320) — _Rockstar Freddy & Banda_ (+48 Fama | +16% Risco)',
                '• *!comprar funtime* ($500) — _Music Man & El Chip_ (+85 Fama | +30% Risco)',
                '• *!comprar lefty* ($250) — _Lefty (Salvamento Beco)_ (+70 Fama | **+42% Risco**)',
                '• *!patrocinio* (+$240) — _Contrato publicitário barulhento_ (+18% Risco)',
                '• *!seguranca* ($220) — _Extintores & Laudo Sanitário_ (-30% Risco)'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'pizzaria' && ['!comprar', '!seguranca', '!patrocinio'].includes(base)) {
        if (participanteId !== jogo.criador) return false;
        const item = sub;
        let acaoDesc = '';

        if (base === '!seguranca') {
            if (jogo.caixa < 220) { await deps.enviarSeguro(chatId, { text: '❌ Orçamento insuficiente ($220)!' }); return true; }
            jogo.caixa -= 220;
            jogo.risco = Math.max(0, jogo.risco - 30);
            acaoDesc = '🛡️ Instalou sistema de segurança e laudo sanitário (-30% Risco).';
        } else if (base === '!patrocinio') {
            jogo.caixa += 240;
            jogo.risco = Math.min(95, jogo.risco + 18);
            acaoDesc = '📺 Aceitou patrocínio da *Wacky Wart Paste* (+$240 no caixa, +18% Risco pelo barulho!).';
        } else if (base === '!comprar') {
            if (item === 'patos' || item === 'barato') {
                if (jogo.caixa < 120) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $120!' }); return true; }
                jogo.caixa -= 120; jogo.fama += 18; jogo.risco += 5;
                acaoDesc = '🗑️ Comprou *Trash and the Gang* (+18 Fama, +5% Risco).';
            } else if (item === 'rockstars' || item === 'medio') {
                if (jogo.caixa < 320) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $320!' }); return true; }
                jogo.caixa -= 320; jogo.fama += 48; jogo.risco += 16;
                acaoDesc = '🎸 Montou o palco *Rockstar Freddy & Banda* (+48 Fama, +16% Risco).';
            } else if (item === 'funtime' || item === 'luxo') {
                if (jogo.caixa < 500) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $500!' }); return true; }
                jogo.caixa -= 500; jogo.fama += 85; jogo.risco += 30;
                acaoDesc = '🥁 Inaugurou *Music Man & El Chip\'s Fiesta* (+85 Fama, +30% Risco).';
            } else if (item === 'lefty') {
                if (jogo.caixa < 250) { await deps.enviarSeguro(chatId, { text: '❌ Precisa de $250!' }); return true; }
                jogo.caixa -= 250; jogo.fama += 70; jogo.risco += 42;
                acaoDesc = '🐻‍❄️⚠️ Colocou *Lefty* no palco principal (+70 Fama, +42% Risco!).';
            } else {
                await deps.enviarSeguro(chatId, { text: '🛒 Opções: *!comprar patos*, *!comprar rockstars*, *!comprar funtime* ou *!comprar lefty*!' });
                return true;
            }
        }

        const lucroDia = jogo.fama * 6;
        jogo.caixa += lucroDia;

        // Evento noturno de processo se o risco estiver elevado (> 20%)
        let eventoNoturno = '';
        if (jogo.risco > 20 && crypto.randomInt(1, 101) <= Math.floor(jogo.risco * 0.65)) {
            const multa = Math.min(jogo.caixa, crypto.randomInt(140, 290));
            jogo.caixa -= multa;
            eventoNoturno = `\n⚖️🚨 *PROCESSO DURANTE O EXPEDIENTE!* Um pai processou a Fazbear e você pagou *-$${multa}* de acordo judicial!`;
        }

        const diasNomes = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
        jogo.dia += 1;

        if (jogo.dia > 5) {
            const procFinal = crypto.randomInt(1, 101);
            const famaFinal = jogo.fama;
            const riscoFinal = jogo.risco;
            limparJogoV2(chatId);

            if (procFinal <= riscoFinal) {
                await deps.enviarSeguro(chatId, {
                    text: `⚖️💥 *FALÊNCIA NO SÁBADO!!* (${riscoFinal}% de risco acumulado)\nA vigilância sanitária interditou a pizzaria e você perdeu o certificado da Fazbear!`,
                    mentions: [participanteId]
                });
                return true;
            }

            const premioGc = Math.min(250, Math.max(50, Math.floor(famaFinal * 0.85)));
            premiarV2(chatId, participanteId, nomeContato, premioGc, 45, ['fnaf_tycoon_dono'], deps);
            await deps.enviarSeguro(chatId, {
                text: `🍕🏆 *CERTIFICADO DE CONCLUSÃO FAZBEAR (5/5 DIAS)!* @${participanteId.split('@')[0]} fechou a semana com *${famaFinal} de Fama* e sobreviveu aos processos!\n💰 Ganhou *+${premioGc} GuriCoins* e *+45 msgs*!`,
                mentions: [participanteId]
            });
            return true;
        }

        await deps.enviarSeguro(chatId, {
            text: [
                `${acaoDesc}${eventoNoturno}`,
                `📈 *Fechamento de ${diasNomes[jogo.dia - 2]}:* Bilheteria *+$${lucroDia}*`,
                `💵 *Caixa:* *$${jogo.caixa}* | ⭐ *Fama:* *${jogo.fama}* | ⚖️ *Risco:* *${jogo.risco}%*`,
                '',
                `👉 *${diasNomes[jogo.dia - 1]} (Dia ${jogo.dia}/5):* *!comprar patos* ($120) • *!comprar rockstars* ($320) • *!comprar funtime* ($500) • *!comprar lefty* ($250) • *!patrocinio* (+$240) • *!seguranca* ($220)`
            ].join('\n')
        });
        return true;
    }

    // =========================================================================
    // 4. !fnaf vigia @pessoa (1v1 12 AM → 6 AM — Câmera, Sabotagem, Blefe e Áudio!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'vigia') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* ativo neste chat!` });
            return true;
        }
        const ctxVg = extrairContextInfo ? extrairContextInfo(msg) : null;
        const rawAlvoVg = ctxVg?.mentionedJid?.[0] || ctxVg?.participant;
        if (!rawAlvoVg) {
            await deps.enviarSeguro(chatId, { text: '📹🐻 Use: *!fnaf vigia @pessoa* para jogar o Duelo 1v1 Guarda vs Animatrônico!' });
            return true;
        }
        const alvoVg = resolverJidReal ? await resolverJidReal(sock, chatId, rawAlvoVg).catch(() => rawAlvoVg) : rawAlvoVg;
        if (alvoVg === participanteId) {
            await deps.enviarSeguro(chatId, { text: '🤡 Você não pode jogar contra si mesmo!' });
            return true;
        }

        const st = {
            tipo: 'vigia',
            criador: participanteId,
            guarda: participanteId,
            animatronico: alvoVg,
            hora: 12, // 12 AM até 6 AM (6 horas)
            bateria: 100,
            audioUsado: false,
            sabotagemUsada: false,
            escolhaAnim: '',
            escolhaGuarda: '',
            timer: setTimeout(() => {
                if (jogosV2Ativos.get(chatId) === st) {
                    limparJogoV2(chatId);
                    deps.enviarSeguro(chatId, { text: '⏰ Duelo *!fnaf vigia* expirado por inatividade!' }).catch(() => {});
                }
            }, 5 * 60 * 1000)
        };
        jogosV2Ativos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '📹🔦 *DUELO VIGIA 1v1 — GUARDA vs ANIMATRÔNICO (12 AM → 6 AM)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `🔦 *Guarda Noturno:* @${participanteId.split('@')[0]} (🔋 100% bateria)`,
                `🤖 *Animatrônico:* @${alvoVg.split('@')[0]}`,
                '',
                `1️⃣ @${alvoVg.split('@')[0]}: *!atacar esquerda*, *!atacar direita*, *!atacar duto*, *!blefe <lado>* ou *!sabotar* (1x: -18% bateria)`,
                `2️⃣ @${participanteId.split('@')[0]}: *!porta esquerda*, *!porta direita*, *!porta duto*, *!esperar* (0% bateria) ou *!audio* (1x)`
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
                if (jogo.sabotagemUsada) {
                    await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou *!sabotar* nesta partida!' });
                    return true;
                }
                jogo.sabotagemUsada = true;
                jogo.bateria = Math.max(0, jogo.bateria - 18);
                await deps.enviarSeguro(chatId, { text: `⚡🤖 *SABOTAGEM NO GERADOR!* A bateria do Guarda caiu *-18%* (restante: *${jogo.bateria}%*)! Agora escolha *!atacar <lado>*!` });
                return true;
            }
            if (!['esquerda', 'direita', 'duto'].includes(sub)) {
                await deps.enviarSeguro(chatId, { text: '🤖 Escolha: *esquerda*, *direita* ou *duto*!' });
                return true;
            }
            if (base === '!blefe') {
                await deps.enviarSeguro(chatId, { text: `🔊👀 *PASSOS METÁLICOS ECOANDO PERTO DE (${sub.toUpperCase()})!*` });
                return true;
            }
            jogo.escolhaAnim = sub;
            await deps.enviarSeguro(chatId, { text: '🤖✅ *Rota de ataque travada!* Aguardando a jogada do Guarda...' });
        } else if (ehGuarda && ['!porta', '!esperar', '!audio'].includes(base)) {
            if (base === '!audio') {
                if (jogo.audioUsado) {
                    await deps.enviarSeguro(chatId, { text: '🔇 Você já gastou sua única carga de *!audio*!' });
                    return true;
                }
                jogo.audioUsado = true;
                jogo.escolhaGuarda = 'audio';
                await deps.enviarSeguro(chatId, { text: '🔊✅ *Isca de áudio tocada na sala oposta!*' });
            } else if (base === '!esperar') {
                jogo.escolhaGuarda = 'nenhuma';
                await deps.enviarSeguro(chatId, { text: `🔦✅ *Guarda economizou energia com todas as portas abertas!* (🔋 *${jogo.bateria}%*)` });
            } else {
                if (!['esquerda', 'direita', 'duto'].includes(sub)) {
                    await deps.enviarSeguro(chatId, { text: '🔦 Escolha: *!porta esquerda*, *!porta direita* ou *!porta duto*!' });
                    return true;
                }
                jogo.escolhaGuarda = sub;
                jogo.bateria -= 20;
                await deps.enviarSeguro(chatId, { text: `🚪✅ *Porta (${sub.toUpperCase()}) selada!* (🔋 Bateria: *${jogo.bateria}%*)` });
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
                const animId = jogo.animatronico;
                const guardaId = jogo.guarda;
                limparJogoV2(chatId);
                premiarV2(chatId, animId, 'Animatrônico', 100, 40, ['fnaf_vigia_mestre'], deps);
                await deps.enviarSeguro(chatId, {
                    text: `💀🚪 *JUMPSCARE ÀS ${horaTxt}!!* O Animatrônico invadiu por *${atk.toUpperCase()}* enquanto o Guarda vigiava *${def.toUpperCase()}*!\n💰 @${animId.split('@')[0]} venceu e ganhou *+100 GuriCoins* e *+40 msgs*!`,
                    mentions: [guardaId, animId]
                });
                return true;
            }

            if (jogo.bateria <= 0) {
                const animId = jogo.animatronico;
                const guardaId = jogo.guarda;
                limparJogoV2(chatId);
                premiarV2(chatId, animId, 'Animatrônico', 100, 40, ['fnaf_vigia_mestre'], deps);
                await deps.enviarSeguro(chatId, {
                    text: `🪫💀 *APAGÃO ÀS ${horaTxt}!* Freddy tocou a marcha no escuro e @${animId.split('@')[0]} pegou @${guardaId.split('@')[0]}!\n💰 Ganhou *+100 GuriCoins* e *+40 msgs*!`,
                    mentions: [animId, guardaId]
                });
                return true;
            }

            jogo.hora = jogo.hora === 12 ? 1 : jogo.hora + 1;
            if (jogo.hora >= 6) {
                const guardaId = jogo.guarda;
                limparJogoV2(chatId);
                premiarV2(chatId, guardaId, 'Guarda Noturno', 100, 40, ['fnaf_vigia_mestre'], deps);
                await deps.enviarSeguro(chatId, {
                    text: `🕕🎉 *6:00 AM! O GUARDA SOBREVIVEU À NOITE INTEIRA!* @${guardaId.split('@')[0]} bloqueou todos os ataques e ganhou *+100 GuriCoins* e *+40 msgs*!`,
                    mentions: [guardaId]
                });
                return true;
            }

            await deps.enviarSeguro(chatId, {
                text: `🛡️⏰ *${jogo.hora} AM!* O Guarda bloqueou o ataque em *${atk.toUpperCase()}*! (🔋 Bateria: *${jogo.bateria}%*)\n👉 Próxima hora: Animatrônico escolhe *!atacar* e Guarda escolhe *!porta* / *!esperar*!`
            });
        }
        return true;
    }

    // =========================================================================
    // 5. !fnaf springlock (Trajes Clássicos + !respirar + !bater + Clima Dinâmico!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'springlock') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* ativo neste chat!` });
            return true;
        }
        const trajes = ['Springbonnie', 'Fredbear', 'Circus Baby Springlock'];
        const st = {
            tipo: 'springlock',
            fase: 'lobby',
            criador: participanteId,
            jogadores: [participanteId],
            nomes: new Map([[participanteId, nomeContato]]),
            trajeMap: new Map([[participanteId, trajes[0]]]),
            riscos: new Map([[participanteId, 18]]),
            sabotagemUsada: new Set(),
            respirarUsado: new Set(),
            pote: 50,
            rodada: 1,
            timer: setTimeout(() => {
                if (jogosV2Ativos.get(chatId) === st && st.fase === 'lobby') limparJogoV2(chatId);
            }, 3 * 60 * 1000)
        };
        jogosV2Ativos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🎭💦 *TRAJE SPRINGLOCK — NÃO RESPIRE! (2 a 10 JOGADORES)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `👑 *Host:* @${participanteId.split('@')[0]} (1/10)`,
                '👉 Digite *!entrarspring* para vestir um traje e *!iniciarspring* para começar!'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'springlock' && jogo.fase === 'lobby' && base === '!entrarspring') {
        if (jogo.jogadores.includes(participanteId)) return true;
        const trajes = ['Springbonnie', 'Fredbear', 'Circus Baby Springlock'];
        const trajeEsc = trajes[jogo.jogadores.length % trajes.length];
        jogo.jogadores.push(participanteId);
        jogo.nomes.set(participanteId, nomeContato);
        jogo.trajeMap.set(participanteId, trajeEsc);
        jogo.riscos.set(participanteId, 18);
        await deps.enviarSeguro(chatId, {
            text: `🎭 @${participanteId.split('@')[0]} vestiu o traje *${trajeEsc}*! (*${jogo.jogadores.length}/10*)`,
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'springlock' && jogo.fase === 'lobby' && base === '!iniciarspring') {
        if (jogo.jogadores.length < 2) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Precisa de pelo menos *2 jogadores*!' });
            return true;
        }
        jogo.fase = 'ativo';
        jogo.escolhas = new Map();
        await deps.enviarSeguro(chatId, {
            text: [
                '🎭🌧️ *GALPÃO CHUVOSO — RODADA 1 | POTE: 50 GC*',
                '👉 Todos os vivos escolham:',
                '• *!ficar* — Arrisca mais 1 rodada (dobra o pote!)',
                '• *!sair* — Tira o traje agora e garante sua parte do pote',
                '• *!respirar* — (1x por jogo) Controla a respiração (-15% no seu risco)',
                '• *!bater @pessoa* — (1x por jogo) Bate no traje de alguém (+20% risco nele!)'
            ].join('\n')
        });
        return true;
    }

    if (jogo && jogo.tipo === 'springlock' && jogo.fase === 'ativo' && ['!ficar', '!sair', '!bater', '!respirar'].includes(base)) {
        if (!jogo.jogadores.includes(participanteId)) return false;

        if (base === '!respirar') {
            if (jogo.respirarUsado.has(participanteId)) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou *!respirar* nesta partida!' });
                return true;
            }
            jogo.respirarUsado.add(participanteId);
            jogo.riscos.set(participanteId, Math.max(8, (jogo.riscos.get(participanteId) || 18) - 15));
            await deps.enviarSeguro(chatId, {
                text: `😮‍💨🧘 @${participanteId.split('@')[0]} segurou a respiração e estabilizou as molas! Seu risco caiu para *${jogo.riscos.get(participanteId)}%*!`,
                mentions: [participanteId]
            });
            return true;
        }

        if (base === '!bater') {
            if (jogo.sabotagemUsada.has(participanteId)) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou sua sabotagem *!bater* nesta partida!' });
                return true;
            }
            const ctxB = extrairContextInfo ? extrairContextInfo(msg) : null;
            const rawAlvoB = ctxB?.mentionedJid?.[0] || ctxB?.participant;
            const alvoB = resolverJidReal ? await resolverJidReal(sock, chatId, rawAlvoB).catch(() => rawAlvoB) : rawAlvoB;
            if (!alvoB || !jogo.jogadores.includes(alvoB) || alvoB === participanteId) {
                await deps.enviarSeguro(chatId, { text: '👊 Use: *!bater @pessoa* em outro jogador vivo!' });
                return true;
            }
            jogo.sabotagemUsada.add(participanteId);
            jogo.riscos.set(alvoB, Math.min(92, (jogo.riscos.get(alvoB) || 18) + 20));
            await deps.enviarSeguro(chatId, {
                text: `👊💥 @${participanteId.split('@')[0]} deu uma pancada seca no traje de @${alvoB.split('@')[0]}! O risco dele subiu para *${jogo.riscos.get(alvoB)}%*!`,
                mentions: [participanteId, alvoB]
            });
            return true;
        }

        if (base === '!sair') {
            const ganhoSair = Math.max(15, Math.floor(jogo.pote / jogo.jogadores.length));
            jogo.jogadores = jogo.jogadores.filter(j => j !== participanteId);
            premiarV2(chatId, participanteId, nomeContato, ganhoSair, 15, [], deps);
            await deps.enviarSeguro(chatId, {
                text: `🏃✅ @${participanteId.split('@')[0]} tirou o traje a tempo e saiu vivo com *+${ganhoSair} GC*!`,
                mentions: [participanteId]
            });
            if (jogo.jogadores.length <= 1) {
                const ult = jogo.jogadores[0];
                const poteRest = jogo.pote;
                limparJogoV2(chatId);
                if (ult) {
                    premiarV2(chatId, ult, 'Sobrevivente', poteRest, 35, ['fnaf_springlock_sobrevivente'], deps);
                    await deps.enviarSeguro(chatId, {
                        text: `👑🎭 *ÚLTIMO SOBREVIVENTE!* @${ult.split('@')[0]} aguentou a pressão até o fim e levou *+${poteRest} GuriCoins* e *+35 msgs*!`,
                        mentions: [ult]
                    });
                }
            }
            return true;
        }

        if (base === '!ficar') {
            jogo.escolhas.set(participanteId, 'ficar');
            if (jogo.escolhas.size < jogo.jogadores.length) {
                await deps.enviarSeguro(chatId, { text: `🎭 @${participanteId.split('@')[0]} decidiu ficar! (*${jogo.escolhas.size}/${jogo.jogadores.length}*)`, mentions: [participanteId] });
                return true;
            }

            jogo.escolhas.clear();
            jogo.pote *= 2;
            jogo.rodada += 1;
            const estourados = [];
            const vivos = [];

            for (const jidS of jogo.jogadores) {
                const rAtual = jogo.riscos.get(jidS) || 18;
                if (crypto.randomInt(1, 101) <= rAtual) {
                    estourados.push(jidS);
                } else {
                    jogo.riscos.set(jidS, Math.min(92, rAtual + 20));
                    vivos.push(jidS);
                }
            }

            jogo.jogadores = vivos;
            if (vivos.length === 0) {
                limparJogoV2(chatId);
                await deps.enviarSeguro(chatId, { text: '💀💦 *SPRINGLOCK FAILURE GERAL!!* Todas as travas falharam ao mesmo tempo e ninguém sobreviveu!' });
                return true;
            }
            if (vivos.length === 1) {
                const camp = vivos[0];
                const poteFinal = jogo.pote;
                limparJogoV2(chatId);
                premiarV2(chatId, camp, 'Sobrevivente', poteFinal, 40, ['fnaf_springlock_sobrevivente'], deps);
                await deps.enviarSeguro(chatId, {
                    text: `👑🎭 *SOBREVIVENTE ÚNICO DO SPRINGLOCK!* @${camp.split('@')[0]} resistiu a todas as travas e faturou *+${poteFinal} GuriCoins* e *+40 msgs*!`,
                    mentions: [camp]
                });
                return true;
            }

            let climaTxt = '';
            const rngClima = crypto.randomInt(1, 101);
            if (rngClima <= 38) {
                for (const jv of vivos) jogo.riscos.set(jv, Math.min(94, (jogo.riscos.get(jv) || 18) + 15));
                climaTxt = '🌧️⚠️ *GOTEIRA NO GALPÃO!* Umidade subiu (*+15% risco* em todos os trajes)!\n';
            } else if (rngClima >= 82) {
                for (const jv of vivos) jogo.riscos.set(jv, Math.max(10, (jogo.riscos.get(jv) || 18) - 10));
                climaTxt = '🌤️ *CHUVA DEU TRÉGUA!* As molas secaram um pouco (*-10% risco*)!\n';
            }

            const txtEst = estourados.length > 0 ? `💀 *Estouraram:* ${estourados.map(j => '@' + j.split('@')[0]).join(', ')}\n` : '';
            await deps.enviarSeguro(chatId, {
                text: `${txtEst}${climaTxt}🎭 *RODADA ${jogo.rodada}* | 💰 *Pote:* *${jogo.pote} GC*\n👥 *Vivos:* ${vivos.map(j => `@${j.split('@')[0]} (${jogo.riscos.get(j)}%)`).join(', ')}\n\n👉 Digitem *!ficar*, *!sair*, *!respirar* ou *!bater @pessoa*!`,
                mentions: [...estourados, ...vivos]
            });
            return true;
        }
    }

    // =========================================================================
    // 6. !fnaf roleta (Roleta do Endoesqueleto — Pote Crescente + !inverter!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'roleta') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* ativo neste chat!` });
            return true;
        }
        const st = {
            tipo: 'roleta',
            fase: 'lobby',
            criador: participanteId,
            jogadores: [participanteId],
            turnoIdx: 0,
            sentido: 1,
            balaPos: crypto.randomInt(1, 7),
            tamborAtual: 1,
            poteRoleta: 80,
            espiou: new Set(),
            passou: new Set(),
            inverteu: new Set()
        };
        jogosV2Ativos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🎲🤖 *ROLETA DO ENDOESQUELETO (3 a 12 JOGADORES)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `👑 *Host:* @${participanteId.split('@')[0]} (1/12)`,
                '👉 Digite *!entrarroleta* para entrar e *!iniciarroleta* para começar!'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'roleta' && jogo.fase === 'lobby' && base === '!entrarroleta') {
        if (jogo.jogadores.includes(participanteId)) return true;
        jogo.jogadores.push(participanteId);
        await deps.enviarSeguro(chatId, {
            text: `🎲 @${participanteId.split('@')[0]} sentou na roda! (*${jogo.jogadores.length}/12*)`,
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'roleta' && jogo.fase === 'lobby' && base === '!iniciarroleta') {
        if (jogo.jogadores.length < 3) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Precisa de pelo menos *3 jogadores*!' });
            return true;
        }
        jogo.fase = 'ativo';
        const vez = jogo.jogadores[0];
        await deps.enviarSeguro(chatId, {
            text: `🎲🔥 *ROLETA INICIADA!* (Tambor de 6 cargas • Pote inicial: *80 GC*)\n👉 Vez de @${vez.split('@')[0]}: digite *!girar*, *!espiar* (1x), *!passar* (1x) ou *!inverter* (1x)!`,
            mentions: [vez]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'roleta' && jogo.fase === 'ativo' && ['!girar', '!espiar', '!passar', '!inverter'].includes(base)) {
        const nJog = jogo.jogadores.length;
        const atualIdx = ((jogo.turnoIdx % nJog) + nJog) % nJog;
        const atualJid = jogo.jogadores[atualIdx];
        if (participanteId !== atualJid) return false;

        if (base === '!espiar') {
            if (jogo.espiou.has(participanteId)) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou *!espiar* nesta partida!' });
                return true;
            }
            jogo.espiou.add(participanteId);
            const perigo = jogo.tamborAtual === jogo.balaPos ? '🚨 *PERIGO! A CARGA ATUAL VAI DISPARAR!*' : '✅ *Carga vazia! Pode girar tranquilo!*';
            await deps.enviarSeguro(participanteId, { text: `👁️ *ESPIADA NO TAMBOR:* ${perigo}` }).catch(() => {});
            await deps.enviarSeguro(chatId, { text: `👁️ @${participanteId.split('@')[0]} espiou o tambor no privado! Agora digite *!girar*, *!passar* ou *!inverter*!`, mentions: [participanteId] });
            return true;
        }

        if (base === '!inverter') {
            if (jogo.inverteu.has(participanteId)) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou *!inverter* nesta partida!' });
                return true;
            }
            jogo.inverteu.add(participanteId);
            jogo.sentido *= -1;
            jogo.turnoIdx = (((atualIdx + jogo.sentido) % nJog) + nJog) % nJog;
            const proxInv = jogo.jogadores[jogo.turnoIdx];
            await deps.enviarSeguro(chatId, {
                text: `🔄⚡ @${participanteId.split('@')[0]} **INVERTEU O SENTIDO DA RODA!** Agora é a vez de @${proxInv.split('@')[0]}!`,
                mentions: [participanteId, proxInv]
            });
            return true;
        }

        if (base === '!passar') {
            if (jogo.passou.has(participanteId)) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou *!passar* nesta partida!' });
                return true;
            }
            jogo.passou.add(participanteId);
            jogo.turnoIdx = (((atualIdx + jogo.sentido) % nJog) + nJog) % nJog;
            const proxJ = jogo.jogadores[jogo.turnoIdx];
            await deps.enviarSeguro(chatId, {
                text: `⏭️ @${participanteId.split('@')[0]} passou a vez para @${proxJ.split('@')[0]}!`,
                mentions: [participanteId, proxJ]
            });
            return true;
        }

        if (base === '!girar') {
            const explodiu = jogo.tamborAtual === jogo.balaPos;
            if (explodiu) {
                jogo.jogadores = jogo.jogadores.filter(j => j !== participanteId);
                jogo.balaPos = crypto.randomInt(1, 7);
                jogo.tamborAtual = 1;

                if (jogo.jogadores.length === 1) {
                    const vencR = jogo.jogadores[0];
                    const premioFinalR = jogo.poteRoleta || 120;
                    limparJogoV2(chatId);
                    premiarV2(chatId, vencR, 'Campeão da Roleta', premioFinalR, 40, ['fnaf_roleta_rei'], deps);
                    await deps.enviarSeguro(chatId, {
                        text: `💥💀 *CHOQUE ELÉTRICO!* @${participanteId.split('@')[0]} foi eliminado!\n👑🏆 *CAMPEÃO DA ROLETA:* @${vencR.split('@')[0]} sobreviveu e ganhou *+${premioFinalR} GuriCoins* e *+40 msgs*!`,
                        mentions: [participanteId, vencR]
                    });
                    return true;
                }

                const proxR = jogo.jogadores[atualIdx % jogo.jogadores.length];
                await deps.enviarSeguro(chatId, {
                    text: `💥💀 *DISPAROU!* @${participanteId.split('@')[0]} foi eliminado! Tambor recarregado!\n👉 Vez de @${proxR.split('@')[0]} (*!girar* / *!espiar* / *!passar* / *!inverter*)!`,
                    mentions: [participanteId, proxR]
                });
                return true;
            }

            jogo.tamborAtual += 1;
            jogo.poteRoleta = (jogo.poteRoleta || 80) + 30;
            jogo.turnoIdx = (((atualIdx + jogo.sentido) % nJog) + nJog) % nJog;
            const proxSafe = jogo.jogadores[jogo.turnoIdx];
            await deps.enviarSeguro(chatId, {
                text: `😮‍💨 *CLICK!* Carga vazia! @${participanteId.split('@')[0]} escapou! (💰 Prêmio acumulado: *${jogo.poteRoleta} GC*)\n👉 Vez de @${proxSafe.split('@')[0]} (*!girar* / *!espiar* / *!passar* / *!inverter*)!`,
                mentions: [participanteId, proxSafe]
            });
            return true;
        }
    }

    return false;
}
