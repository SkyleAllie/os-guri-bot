import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const jogosExtrasAtivos = new Map();

const BANCO_ENIGMAS_FNAF = [
    {
        resposta: 'SPRINGTRAP',
        aliases: ['SPRINGTRAP', 'WILLIAM AFTON'],
        dica: '_ _ R _ _ G T R _ P',
        pistas: [
            'Sobreviveu a trinta anos lacrado atrás de uma parede falsa após uma falha fatal de umidade.',
            'Seu endoesqueleto humanoide possui restos orgânicos fundidos a um traje híbrido dourado esverdeado.',
            'É o único animatrônico real dentro da atração de terror Fazbear\'s Fright (FNAF 3).'
        ]
    },
    {
        resposta: 'PUPPET',
        aliases: ['PUPPET', 'THE PUPPET', 'MARIONETTE', 'CHARLIE'],
        dica: '_ U _ _ E _',
        pistas: [
            'Foi construída originalmente com pulseiras codificadas por cores para vigiar uma única criança.',
            'Concedeu a segunda chance às almas perdidas no minigame "Give Gifts, Give Life".',
            'Dorme dentro de uma caixa de presente gigante ao som de "My Grandfather\'s Clock".'
        ]
    },
    {
        resposta: 'GOLDEN FREDDY',
        aliases: ['GOLDEN FREDDY', 'FREDBEAR', 'CASSIDY'],
        dica: 'G _ L _ E N   F _ E _ D _',
        pistas: [
            'Não possui capacidade de andar pelo mapa; manifesta-se como alucinação acompanhada de "IT\'S ME".',
            'Representa "Aquele Que Você Não Deveria Ter Matado" na Ultimate Custom Night.',
            'Urso dourado caído no chão do escritório com olhos vazios.'
        ]
    },
    {
        resposta: 'ENNARD',
        aliases: ['ENNARD'],
        dica: 'E _ N _ R _',
        pistas: [
            'Nasceu da fusão de quatro máquinas subterrâneas para usar um humano como disfarce externo.',
            'Após apodrecer o corpo hospedeiro, fugiu pelos esgotos vomitado na calçada.',
            'Usa uma máscara branca de palhaço com nariz vermelho e chapéu festivo.'
        ]
    },
    {
        resposta: 'THE MIMIC',
        aliases: ['THE MIMIC', 'MIMIC'],
        dica: 'T _ E   M _ M _ C',
        pistas: [
            'Foi programado originalmente por Edwin Murray para entreter seu filho David antes de aprender violência.',
            'Ficou selado no subsolo profundo do Pizzaplex pelo sistema de segurança M.X.E.S.',
            'Imitou a voz de Gregory pelo walkie-talkie para atrair Cassie na DLC Ruin.'
        ]
    },
    {
        resposta: 'CIRCUS BABY',
        aliases: ['CIRCUS BABY', 'BABY', 'ELIZABETH'],
        dica: 'C _ R _ U S   B _ B _',
        pistas: [
            'Contava mentalmente quantas crianças estavam na sala até restar apenas uma diante dela.',
            'Mudou a cor de seus olhos de azul para verde após um trágico acidente com sorvete.',
            'É possuída pela alma de Elizabeth Afton.'
        ]
    },
    {
        resposta: 'HENRY EMILY',
        aliases: ['HENRY EMILY', 'HENRY'],
        dica: 'H _ N _ Y   E _ I _ Y',
        pistas: [
            'Criou a armadilha labiríntica de temperatura extrema para encerrar a maldição da família Afton.',
            'Gravou o discurso final "Connection Terminated" enquanto o restaurante queimava.',
            'Cofundador da Fazbear Entertainment e pai de Charlotte.'
        ]
    },
    {
        resposta: 'MICHAEL AFTON',
        aliases: ['MICHAEL AFTON', 'MICHAEL', 'MIKE SCHMIDT'],
        dica: 'M _ C _ A _ L   A _ T _ N',
        pistas: [
            'Trabalhou sob nomes falsos em diversas filiais para desfazer os crimes de seu próprio pai.',
            'Sua pele ficou roxa após ser esvaziado na Scooping Room, mas continuou vivo graças ao Remnant.',
            'Irmão mais velho que causou acidentalmente a Mordida de 83.'
        ]
    },
    {
        resposta: 'SHADOW BONNIE',
        aliases: ['SHADOW BONNIE', 'RWQFSFASXC'],
        dica: 'S _ A _ O W   B _ N _ I _',
        pistas: [
            'Seu nome oficial nos arquivos do jogo é uma sequência aleatória de teclas: RWQFSFASXC.',
            'Silhueta completamente negra com dentes e olhos brancos brilhantes que trava o jogo se encarada.',
            'Versão sombria do Toy Bonnie que aparece no escritório de FNAF 2.'
        ]
    },
    {
        resposta: 'NIGHTMARIONNE',
        aliases: ['NIGHTMARIONNE'],
        dica: 'N _ G _ T _ A _ I _ N _ E',
        pistas: [
            'Estampa o ícone oficial da Ultimate Custom Night e representa o reflexo sombrio da morte.',
            'Possui tentáculos negros e costelas expostas no lugar do corpo fino da Puppet.',
            'Aparece nos cantos da tela na UCN se o cursor do mouse passar por cima dele.'
        ]
    },
    {
        resposta: 'LEFTY',
        aliases: ['LEFTY'],
        dica: 'L _ F _ Y',
        pistas: [
            'Seu nome é na verdade uma sigla: Lure Encapsulate Fuse Transport & Extract.',
            'Emite uma frequência de áudio constante para manter seu passageiro interno adormecido.',
            'Urso preto sem olho esquerdo com estrela amarela, disponível para salvamento em FNAF 6.'
        ]
    },
    {
        resposta: 'MANGLE',
        aliases: ['MANGLE', 'THE MANGLE', 'TOY FOXY'],
        dica: 'M _ N _ L _',
        pistas: [
            'Os funcionários desistiram de consertar sua estrutura e a transformaram em atração de montar e desmontar.',
            'Emite estática de rádio distorcida e ataca pendurada no teto do escritório.',
            'Possui uma segunda cabeça de endoesqueleto no ombro.'
        ]
    },
    {
        resposta: 'VANNY',
        aliases: ['VANNY', 'VANESSA'],
        dica: 'V _ N _ Y',
        pistas: [
            'Costurou seu próprio traje branco de coelho após ter a mente corrompida pelo vírus Glitchtrap.',
            'Distorce a visão do jogador com estática vermelha quando se aproxima no Pizzaplex.',
            'Seguidora humana de William Afton em Security Breach.'
        ]
    },
    {
        resposta: 'CASSIDY',
        aliases: ['CASSIDY'],
        dica: 'C _ S _ I _ Y',
        pistas: [
            'Seu nome foi descoberto através de um quebra-cabeça numérico no livro Survival Logbook.',
            'Recusa-se a descansar mesmo após o incêndio de FNAF 6, mantendo Afton preso em um pesadelo eterno.',
            'A alma vingativa por trás de Golden Freddy.'
        ]
    }
];

const DESAFIOS_UCN = [
    { alerta: '🚪 *FOXY CORRENDO NO CORREDOR ESQUERDO!*', cmd: '!fechar' },
    { alerta: '🎵 *CAIXA DA PUPPET ZERANDO!*', cmd: '!musica' },
    { alerta: '🎭 *WITHERED BONNIE ENTROU NA SALA!*', cmd: '!mascara' },
    { alerta: '🔦 *NIGHTMARE FREDBEAR NA PORTA!*', cmd: '!lanterna' },
    { alerta: '👁️ *NIGHTMARIONNE SURGIU NO CANTO!*', cmd: '!desviar' },
    { alerta: '🎣 *OLD MAN CONSEQUENCES PEDIU UM PEIXE!*', cmd: '!pescar' },
    { alerta: '🥁 *MUSIC MAN BATENDO OS PRATOS ATRÁS DE VOCÊ!*', cmd: '!silencio' },
    { alerta: '📺 *POP-UP DO EL CHIP BLOQUEANDO A TELA!*', cmd: '!pularad' },
    { alerta: '🐻 *HELPY CAIU DA MESA!*', cmd: '!cutucar' },
    { alerta: '⚡ *SCRAP BABY MEXEU NA SALA DE SALVAMENTO!*', cmd: '!choque' },
    { alerta: '📷 *TOY CHICA DETECTADA NA CAM 01!*', cmd: '!cam01' },
    { alerta: '📷 *BALLORA DANÇANDO NA CAM 04!*', cmd: '!cam04' },
    { alerta: '📷 *FUNTIME FOXY VAI DAR O SHOW NA CAM 06!*', cmd: '!cam06' },
    { alerta: '🌡️ *TEMPERATURA DA SALA PASSOU DE 100°F!*', cmd: '!ventilador' }
];

const PERSONAGENS_IMPOSTOR = [
    'Freddy Fazbear', 'Bonnie', 'Chica', 'Foxy', 'Golden Freddy',
    'Springtrap', 'Puppet', 'Balloon Boy', 'Circus Baby', 'Ballora',
    'Funtime Freddy', 'Ennard', 'William Afton', 'Michael Afton',
    'Henry Emily', 'Vanny', 'Glamrock Freddy', 'Roxy', 'Monty', 'DJ Music Man',
    'Mangle', 'Nightmarionne', 'Lefty', 'The Mimic'
];

const ANIMATRONICOS_SALVAGE = [
    { nome: 'Molten Freddy', emoji: '🍝🐻' },
    { nome: 'Scraptrap (William Afton)', emoji: '🐰💀' },
    { nome: 'Scrap Baby', emoji: '🤡✂️' },
    { nome: 'Lefty', emoji: '🐻‍❄️⚡' }
];

const FALAS_HENRY = [
    '📼 _"Beginning audio prompt in 3... 2... 1..."_',
    '📼 _"Documenting results... Observe qualquer movimento ocular."_',
    '📼 _"Lembre-se de sua responsabilidade com a Fazbear Entertainment."_',
    '📼 _"O animatrônico parece estar reagindo à frequência..."_'
];

function limparJogoExtra(chatId) {
    const j = jogosExtrasAtivos.get(chatId);
    if (!j) return;
    if (j.timer) clearTimeout(j.timer);
    if (j.intervalo) clearInterval(j.intervalo);
    jogosExtrasAtivos.delete(chatId);
}

function darRecompensaFnaf(chatId, jid, nome, coins, msgs, conqIds = [], deps) {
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

export function temJogoExtraFnafAtivo(chatId) { return jogosExtrasAtivos.get(chatId)?.tipo || ""; }
export function obterModosExtrasFnafAtivos() {
    const arr = [];
    for (const [chatId, j] of jogosExtrasAtivos.entries()) {
        arr.push({ tipo: `FNAF ${j.tipo}`, chatId, jogadores: j.jogadores || [] });
    }
    return arr;
}

export async function processarModosExtrasFnaf(params) {
    const { textoOriginal, chatId, participanteId, nomeContato, ehGrupo, autorizado, deps, msg, sock, extrairContextInfo, resolverJidReal } = params;
    if (!ehGrupo) return false;

    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();
    const sub = (partes[1] || '').toLowerCase();
    const jogo = jogosExtrasAtivos.get(chatId);

    if (base === '!fnaf' && ['parar', 'stop', 'encerrar', 'cancelar'].includes(sub) && jogo) {
        if (!autorizado && jogo.criador !== participanteId) {
            await deps.enviarSeguro(chatId, { text: '🔒 Apenas quem iniciou o modo ou um ADM pode encerrar!' });
            return true;
        }
        limparJogoExtra(chatId);
        await deps.enviarSeguro(chatId, { text: `🛑 Modo *!fnaf ${jogo.tipo}* encerrado!` });
        return true;
    }

    // =========================================================================
    // MODO 1: !fnaf salvage [aposta] (Salvamento no Beco — FNAF 6)
    // =========================================================================
    if (base === '!fnaf' && sub === 'salvage') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* rolando neste chat! Use *!fnaf parar* para encerrar.` });
            return true;
        }
        const apostaStr = partes.slice(2).find(p => /^\d+$/.test(p));
        const apostaInicial = apostaStr ? Math.min(1000, Math.max(10, parseInt(apostaStr, 10))) : 0;

        if (apostaInicial > 0) {
            const db = lerEconomia();
            const u = garantirUsuarioEco(db, participanteId, nomeContato);
            if (u.coins < apostaInicial) {
                await deps.enviarSeguro(chatId, { text: `❌ Saldo insuficiente! Você tem *${u.coins} GC* para apostar *${apostaInicial} GC*.` });
                return true;
            }
            u.coins -= apostaInicial;
            salvarEconomia(db);
        }

        const valorBase = apostaInicial > 0 ? apostaInicial : 30;
        const anim = ANIMATRONICOS_SALVAGE[crypto.randomInt(0, ANIMATRONICOS_SALVAGE.length)];
        const st = {
            tipo: 'salvage',
            criador: participanteId,
            nomeJogador: nomeContato,
            jogadores: [participanteId],
            anim,
            rodada: 1,
            maxRodadas: 5,
            premioAtual: valorBase,
            choquesRestantes: 3,
            agitacao: 20,
            timer: setTimeout(() => {
                if (jogosExtrasAtivos.get(chatId) === st) {
                    limparJogoExtra(chatId);
                    deps.enviarSeguro(chatId, { text: `⏰ O tempo do Salvamento de *${anim.nome}* acabou!` }).catch(() => {});
                }
            }, 3 * 60 * 1000)
        };
        jogosExtrasAtivos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                `${anim.emoji} *SALVAMENTO NO BECO (FNAF 6) — FITA 1/5*`,
                '━━━━━━━━━━━━━━━━━━━━━━',
                FALAS_HENRY[0],
                `👤 *Técnico:* @${participanteId.split('@')[0]}`,
                `🤖 *Alvo:* *${anim.nome}* — _Postura: imóvel na cadeira_`,
                `💰 *Valor da Peça:* *${valorBase} GC* | ⚡ *Choques:* *3/3* | 💢 *Risco:* *20%*`,
                '',
                '👉 Escolha sua ação:',
                `• *!continuar* — Toca a fita (dobra para *${valorBase * 2} GC*, mas aumenta o risco!)`,
                '• *!choque* — Aplica taser (reduz o risco sem gastar fita, máx 3x)',
                `• *!coletar* — Encerra agora e embolsa *${valorBase} GC* garantidos!`
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'salvage' && ['!continuar', '!choque', '!coletar', '!fnaf'].includes(base)) {
        const acao = base === '!fnaf' ? sub : base.replace('!', '');
        if (!['continuar', 'choque', 'coletar'].includes(acao)) return false;
        if (participanteId !== jogo.criador) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Apenas @${jogo.criador.split('@')[0]} está fazendo esse salvamento!`, mentions: [jogo.criador] });
            return true;
        }

        if (acao === 'coletar') {
            const ganho = jogo.premioAtual;
            limparJogoExtra(chatId);
            darRecompensaFnaf(chatId, participanteId, nomeContato, ganho, 15, ['fnaf_salvage_win'], deps);
            await deps.enviarSeguro(chatId, {
                text: `💼✅ *SALVAMENTO CONCLUÍDO!* @${participanteId.split('@')[0]} selou *${jogo.anim.nome}* em segurança e embolsou *+${ganho} GuriCoins* e *+15 msgs*!`,
                mentions: [participanteId]
            });
            return true;
        }

        if (acao === 'choque') {
            if (jogo.choquesRestantes <= 0) {
                await deps.enviarSeguro(chatId, { text: '🪫 *Sem cargas de taser!* Escolha *!continuar* ou *!coletar*!' });
                return true;
            }
            jogo.choquesRestantes -= 1;
            jogo.agitacao = Math.max(8, jogo.agitacao - 45);
            await deps.enviarSeguro(chatId, {
                text: `⚡🤖 *ZAP!* Choque aplicado em *${jogo.anim.nome}*!\n💢 *Risco caiu para:* *${jogo.agitacao}%* | ⚡ *Choques:* *${jogo.choquesRestantes}/3* | 💰 *Prêmio:* *${jogo.premioAtual} GC*\n\n👉 Digite *!continuar* ou *!coletar*!`
            });
            return true;
        }

        if (acao === 'continuar') {
            const rolagem = crypto.randomInt(1, 101);
            if (rolagem <= jogo.agitacao) {
                const animNome = jogo.anim.nome;
                const riscoFinal = jogo.agitacao;
                limparJogoExtra(chatId);
                await deps.enviarSeguro(chatId, {
                    text: `💀🔊 *JUMPSCARE!!* *${animNome}* avançou na mesa durante a fita (${riscoFinal}% de risco)!\n💸 @${participanteId.split('@')[0]} perdeu toda a peça do salvamento!`,
                    mentions: [participanteId]
                });
                return true;
            }

            jogo.premioAtual *= 2;
            jogo.rodada += 1;
            jogo.agitacao = Math.min(90, jogo.agitacao + crypto.randomInt(26, 40));

            if (jogo.rodada > jogo.maxRodadas) {
                const ganhoMax = jogo.premioAtual;
                limparJogoExtra(chatId);
                darRecompensaFnaf(chatId, participanteId, nomeContato, ganhoMax, 45, ['fnaf_salvage_win', 'fnaf_salvage_perfeito'], deps);
                await deps.enviarSeguro(chatId, {
                    text: `🏆🔥 *SALVAMENTO PERFEITO (5/5)!* @${participanteId.split('@')[0]} sobreviveu às 5 fitas de *${jogo.anim.nome}* e faturou *+${ganhoMax} GuriCoins* + *+45 msgs*!`,
                    mentions: [participanteId]
                });
                return true;
            }

            const falaH = FALAS_HENRY[Math.min(FALAS_HENRY.length - 1, jogo.rodada - 1)];
            const postura = jogo.agitacao >= 65
                ? '⚠️ _Olhos fixos em você e mandíbula aberta!_'
                : (jogo.agitacao >= 40 ? '👀 _Cabeça inclinou lentamente para frente..._' : '🤖 _Leve espasmo nos dedos metálicos._');

            await deps.enviarSeguro(chatId, {
                text: [
                    `${jogo.anim.emoji} *FITA ${jogo.rodada - 1}/5 CONCLUÍDA!*`,
                    falaH,
                    postura,
                    `💰 *Valor dobrado para:* *${jogo.premioAtual} GC*`,
                    `💢 *Risco de ataque:* *${jogo.agitacao}%* | ⚡ *Choques:* *${jogo.choquesRestantes}/3*`,
                    `📋 *Próxima fita:* *${jogo.rodada}/5*`,
                    '',
                    '👉 Digite *!continuar* (dobrar), *!choque* (acalmar) ou *!coletar* (garantir)!'
                ].join('\n')
            });
            return true;
        }
    }

    // =========================================================================
    // MODO 2: !fnaf enigma (Pistas progressivas sem letras na 1ª pista)
    // =========================================================================
    if (base === '!fnaf' && sub === 'enigma') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* rolando neste chat!` });
            return true;
        }
        const item = BANCO_ENIGMAS_FNAF[crypto.randomInt(0, BANCO_ENIGMAS_FNAF.length)];
        const st = {
            tipo: 'enigma',
            criador: participanteId,
            jogadores: [participanteId],
            item,
            pistaAtual: 1,
            intervalo: setInterval(async () => {
                const atual = jogosExtrasAtivos.get(chatId);
                if (!atual || atual !== st) return;
                if (atual.pistaAtual < 3) {
                    atual.pistaAtual += 1;
                    const linhaLetras = atual.pistaAtual >= 2 ? `\n🔤 *Padrão de letras:* \`${atual.item.dica}\`` : '';
                    await deps.enviarSeguro(chatId, {
                        text: `🧩💡 *PISTA ${atual.pistaAtual}/3 DO ENIGMA:*\n_${atual.item.pistas[atual.pistaAtual - 1]}_${linhaLetras}\n\n👉 Responda com *!palpite <nome>*!`
                    }).catch(() => {});
                } else {
                    const resp = atual.item.resposta;
                    limparJogoExtra(chatId);
                    await deps.enviarSeguro(chatId, {
                        text: `⏰ *TEMPO ESGOTADO NO ENIGMA!* Ninguém descobriu. A resposta era: *${resp}*!`
                    }).catch(() => {});
                }
            }, 22000)
        };
        jogosExtrasAtivos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🧩🐻 *ENIGMA PROFUNDO DA LORE — PISTA 1/3*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `🔍 *Pista 1 (Difícil):* _${item.pistas[0]}_`,
                '🔒 _As letras só são reveladas na Pista 2!_',
                '',
                '👉 Quem descobrir primeiro digita: *!palpite <nome>*\n💰 *Prêmio:* *80 GC* (1ª pista) • *50 GC* (2ª) • *30 GC* (3ª)!'
            ].join('\n')
        });
        return true;
    }

    if (jogo && jogo.tipo === 'enigma' && (base === '!palpite' || (base === '!fnaf' && sub === 'palpite'))) {
        const chuteRaw = base === '!fnaf' ? partes.slice(2).join(' ') : partes.slice(1).join(' ');
        const chute = chuteRaw.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!chute) return false;
        if (jogo.item.aliases.includes(chute)) {
            const pIdx = jogo.pistaAtual;
            const premioGc = pIdx === 1 ? 80 : (pIdx === 2 ? 50 : 30);
            const premioMsgs = pIdx === 1 ? 35 : 20;
            const resp = jogo.item.resposta;
            limparJogoExtra(chatId);
            darRecompensaFnaf(chatId, participanteId, nomeContato, premioGc, premioMsgs, ['fnaf_enigma_mestre'], deps);
            await deps.enviarSeguro(chatId, {
                text: `🎉🧩 *ACERTOU NA PISTA ${pIdx}/3!* @${participanteId.split('@')[0]} decifrou *${resp}*!\n💰 Ganhou *+${premioGc} GuriCoins* e *+${premioMsgs} msgs*!`,
                mentions: [participanteId]
            });
        } else {
            await deps.enviarSeguro(chatId, {
                text: `❌ @${participanteId.split('@')[0]}, *${chute}* está incorreto!`,
                mentions: [participanteId]
            });
        }
        return true;
    }

    // =========================================================================
    // MODO 3: !fnaf caixa (Caixa + Bateria + Bônus MVP!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'caixa') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* rolando neste chat!` });
            return true;
        }
        const st = {
            tipo: 'caixa',
            criador: participanteId,
            jogadores: [participanteId],
            hora: 12,
            corda: 80,
            bateria: 100,
            mvpJid: participanteId,
            sabotagem: null,
            participantes: new Map([[participanteId, nomeContato]]),
            intervalo: setInterval(async () => {
                const atual = jogosExtrasAtivos.get(chatId);
                if (!atual || atual !== st) return;

                if (atual.sabotagem === 'foxy') {
                    atual.corda -= 55;
                    atual.sabotagem = null;
                } else {
                    atual.corda -= 40;
                }
                atual.bateria -= 12;

                if (atual.corda <= 0 || atual.bateria <= 0) {
                    const motivo = atual.bateria <= 0 ? 'A BATERIA ACABOU E O FREDDY TOCOU NO ESCURO' : 'A CAIXA DA PUPPET ZEROU';
                    limparJogoExtra(chatId);
                    await deps.enviarSeguro(chatId, {
                        text: `🎵💀 *${motivo} ÀS ${atual.hora === 12 ? '12 AM' : atual.hora + ' AM'}!!*\nJumpscare no grupo inteiro!`
                    }).catch(() => {});
                    return;
                }

                atual.hora = atual.hora === 12 ? 1 : atual.hora + 1;
                if (atual.hora >= 6) {
                    const listaVenc = [...atual.participantes.entries()];
                    const mvpId = atual.mvpJid;
                    limparJogoExtra(chatId);
                    for (const [jidV, nomeV] of listaVenc) {
                        const extraMvp = jidV === mvpId ? 30 : 0;
                        darRecompensaFnaf(chatId, jidV, nomeV, 65 + extraMvp, 30, ['fnaf_caixa_6am'], deps);
                    }
                    await deps.enviarSeguro(chatId, {
                        text: `🕕🎉 *6:00 AM! VOCÊS SOBREVIVERAM À NOITE DA PUPPET!*\n👥 *Equipe:* ${listaVenc.map(([id]) => '@' + id.split('@')[0]).join(', ')}\n🏅 *MVP Salvamento Crítico:* @${mvpId.split('@')[0]} (*+30 GC bônus!*)\n💰 Todos ganharam *+65 GC* e *+30 msgs*!`,
                        mentions: listaVenc.map(([id]) => id)
                    }).catch(() => {});
                    return;
                }

                let alertaSab = '👉 Digite *!corda* (+28%, cuidado para não passar de 90% e quebrar a mola!)';
                const rngSab = crypto.randomInt(1, 101);
                if (rngSab <= 35) {
                    atual.sabotagem = 'bb';
                    alertaSab = '🎈 *BALLOON BOY ROUBOU AS PILHAS!* O *!corda* está travado até alguém digitar *!pilha*!';
                } else if (rngSab <= 65) {
                    atual.sabotagem = 'foxy';
                    alertaSab = '🦊 *FOXY NO CORREDOR!* Alguém digite *!flash* (-10% bateria) agora senão ele arranca *-55%* da caixa!';
                }

                await deps.enviarSeguro(chatId, {
                    text: `🎵⏰ *${atual.hora} AM* | Corda: *${atual.corda}%* | 🔋 Bateria: *${atual.bateria}%* ${atual.corda <= 35 ? '🚨 *PERIGO!*' : ''}\n${alertaSab}`
                }).catch(() => {});
            }, 11000)
        };
        jogosExtrasAtivos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🎵🎁 *CAIXA DE MÚSICA DA PUPPET — MODO HARDCORE*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                '🕛 *Hora:* *12 AM* até *6 AM* | 🎵 *Corda:* *80%* | 🔋 *Bateria:* *100%*',
                '',
                '📋 *Comandos da Equipe:*',
                '• *!corda* — Sobe *+28%* (se usar acima de *90%*, quebra a mola e cai *-25%*! Se salvar abaixo de *20%*, vira **MVP +30 GC**!)',
                '• *!pilha* — Expulsa o Balloon Boy',
                '• *!flash* — Espanta o Foxy do corredor (*-10%* bateria)'
            ].join('\n')
        });
        return true;
    }

    if (jogo && jogo.tipo === 'caixa') {
        if (base === '!pilha' || (base === '!fnaf' && sub === 'pilha')) {
            jogo.participantes.set(participanteId, nomeContato);
            if (jogo.sabotagem === 'bb') {
                jogo.sabotagem = null;
                await deps.enviarSeguro(chatId, { text: `🔋✅ @${participanteId.split('@')[0]} trocou as pilhas! *!corda* liberado!`, mentions: [participanteId] });
            } else {
                await deps.enviarSeguro(chatId, { text: '🔋 As pilhas já estão normais! Use *!corda*!' });
            }
            return true;
        }
        if (base === '!flash' || (base === '!fnaf' && sub === 'flash')) {
            jogo.participantes.set(participanteId, nomeContato);
            jogo.bateria = Math.max(0, jogo.bateria - 10);
            if (jogo.sabotagem === 'foxy') {
                jogo.sabotagem = null;
                await deps.enviarSeguro(chatId, { text: `🔦🦊 @${participanteId.split('@')[0]} cegou o Foxy! (🔋 Bateria: *${jogo.bateria}%*)`, mentions: [participanteId] });
            } else {
                await deps.enviarSeguro(chatId, { text: `🔦 Corredor vazio — gastou *-10%* de bateria à toa! (🔋 *${jogo.bateria}%*)` });
            }
            return true;
        }
        if (base === '!corda' || (base === '!fnaf' && sub === 'corda')) {
            jogo.participantes.set(participanteId, nomeContato);
            if (jogo.sabotagem === 'bb') {
                await deps.enviarSeguro(chatId, { text: '🎈🚫 *TRAVADO PELO BALLOON BOY!* Digite *!pilha* primeiro!' });
                return true;
            }
            if (jogo.corda > 90) {
                jogo.corda -= 25;
                await deps.enviarSeguro(chatId, { text: `💥🔧 @${participanteId.split('@')[0]} forçou a mola acima de 90%! Corda caiu para *${jogo.corda}%*!`, mentions: [participanteId] });
                return true;
            }
            const eraCritico = jogo.corda <= 20;
            if (eraCritico) jogo.mvpJid = participanteId;
            jogo.corda = Math.min(100, jogo.corda + 28);
            await deps.enviarSeguro(chatId, {
                text: `🔄🎵 @${participanteId.split('@')[0]} deu corda! Nível: *${jogo.corda}%*${eraCritico ? ' 🏅 *(SALVAMENTO CRÍTICO — MVP ATUAL!)*' : ''}`,
                mentions: [participanteId]
            });
            return true;
        }
    }

    // =========================================================================
    // MODO 4: !fnaf ucn @pessoa [aposta] (Duelo 1v1 + Câmeras + Ataque Dee Dee)
    // =========================================================================
    if (base === '!fnaf' && sub === 'ucn') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* rolando neste chat!` });
            return true;
        }
        const ctxU = extrairContextInfo ? extrairContextInfo(msg) : null;
        const rawAlvoU = ctxU?.mentionedJid?.[0] || ctxU?.participant;
        const valStrU = partes.slice(2).find(p => /^\d+$/.test(p));
        const apostaU = valStrU ? Math.min(2500, Math.max(0, parseInt(valStrU, 10))) : 0;

        if (!rawAlvoU) {
            await deps.enviarSeguro(chatId, { text: '⚔️🐻 Use: *!fnaf ucn @pessoa [aposta_gc]* para desafiar alguém no Duelo 1v1 (Modo 50/20)!' });
            return true;
        }
        const alvoU = resolverJidReal ? await resolverJidReal(sock, chatId, rawAlvoU).catch(() => rawAlvoU) : rawAlvoU;
        if (alvoU === participanteId) {
            await deps.enviarSeguro(chatId, { text: '🤡 Você não pode desafiar a si mesmo!' });
            return true;
        }

        const st = {
            tipo: 'ucn',
            fase: 'convite',
            criador: participanteId,
            nomeCriador: nomeContato,
            desafiado: alvoU,
            jogadores: [participanteId, alvoU],
            aposta: apostaU,
            vidas: { [participanteId]: 5, [alvoU]: 5 },
            combo: { [participanteId]: 0, [alvoU]: 0 },
            desafioAtual: null,
            ultimoCmd: '',
            timer: setTimeout(() => {
                if (jogosExtrasAtivos.get(chatId) === st && st.fase === 'convite') {
                    limparJogoExtra(chatId);
                    deps.enviarSeguro(chatId, { text: '⏰ Convite do Duelo UCN expirado!' }).catch(() => {});
                }
            }, 60000)
        };
        jogosExtrasAtivos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '⚔️🐻 *DESAFIO UCN 1v1 — MODO 50/20 (5 VIDAS)!*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `🥊 *Desafiante:* @${participanteId.split('@')[0]}`,
                `🎯 *Desafiado:* @${alvoU.split('@')[0]}`,
                `🪙 *Aposta:* *${apostaU > 0 ? apostaU + ' GC' : 'Amistoso (+60 GC do bot)'}*`,
                '',
                `👉 @${alvoU.split('@')[0]}, digite *!aceitarucn* em até 60s para começar!`
            ].join('\n'),
            mentions: [participanteId, alvoU]
        });
        return true;
    }

    const sortearDesafioUcn = (stObj) => {
        const pool = DESAFIOS_UCN.filter(d => d.cmd !== stObj.ultimoCmd);
        const escolhido = pool[crypto.randomInt(0, pool.length)];
        stObj.ultimoCmd = escolhido.cmd;
        stObj.desafioAtual = escolhido;
        return escolhido;
    };

    if (jogo && jogo.tipo === 'ucn' && jogo.fase === 'convite' && (base === '!aceitarucn' || (base === '!fnaf' && sub === 'aceitar'))) {
        const partRealU = resolverJidReal ? await resolverJidReal(sock, chatId, participanteId).catch(() => participanteId) : participanteId;
        if (participanteId !== jogo.desafiado && partRealU !== jogo.desafiado) return false;
        if (jogo.aposta > 0) {
            const db = lerEconomia();
            const u1 = garantirUsuarioEco(db, jogo.criador, jogo.nomeCriador);
            const u2 = garantirUsuarioEco(db, jogo.desafiado, nomeContato);
            if (u1.coins < jogo.aposta || u2.coins < jogo.aposta) {
                limparJogoExtra(chatId);
                await deps.enviarSeguro(chatId, { text: '❌ Um dos jogadores não tem GuriCoins suficientes para cobrir a aposta!' });
                return true;
            }
            u1.coins -= jogo.aposta;
            u2.coins -= jogo.aposta;
            salvarEconomia(db);
        }
        if (jogo.timer) clearTimeout(jogo.timer);
        jogo.fase = 'batalha';
        jogo.nomeDesafiado = nomeContato;
        const ref = sortearDesafioUcn(jogo);

        await deps.enviarSeguro(chatId, {
            text: `⚔️🔥 *DUELO 50/20 INICIADO! (14 MECÂNICAS + CÂMERAS)*\n❤️ *Vidas:* @${jogo.criador.split('@')[0]} (5) vs @${jogo.desafiado.split('@')[0]} (5)\n\n🚨 ${ref.alerta}\n👉 O primeiro dos dois a digitar *${ref.cmd}* vence a rodada!`,
            mentions: [jogo.criador, jogo.desafiado]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'ucn' && jogo.fase === 'batalha' && jogo.desafioAtual && base === jogo.desafioAtual.cmd) {
        const partRealB = resolverJidReal ? await resolverJidReal(sock, chatId, participanteId).catch(() => participanteId) : participanteId;
        const jogadorUcn = (participanteId === jogo.criador || partRealB === jogo.criador) ? jogo.criador : ((participanteId === jogo.desafiado || partRealB === jogo.desafiado) ? jogo.desafiado : '');
        if (!jogadorUcn) return false;
        const oponente = jogadorUcn === jogo.criador ? jogo.desafiado : jogo.criador;
        jogo.combo[jogadorUcn] = (jogo.combo[jogadorUcn] || 0) + 1;
        jogo.combo[oponente] = 0;

        const danoDeeDee = jogo.combo[jogadorUcn] >= 3 ? 2 : 1;
        jogo.vidas[oponente] = Math.max(0, jogo.vidas[oponente] - danoDeeDee);

        if (jogo.vidas[oponente] <= 0) {
            const premioVenc = jogo.aposta > 0 ? jogo.aposta * 2 : 60;
            limparJogoExtra(chatId);
            darRecompensaFnaf(chatId, participanteId, nomeContato, premioVenc, 35, ['fnaf_ucn_duelista'], deps);
            await deps.enviarSeguro(chatId, {
                text: `🏆⚔️ *VITÓRIA NO DUELO 50/20!* @${participanteId.split('@')[0]} sobreviveu e derrotou @${oponente.split('@')[0]}!\n💰 Levou *+${premioVenc} GuriCoins* e *+35 msgs*!`,
                mentions: [participanteId, oponente]
            });
            return true;
        }

        const proxRef = sortearDesafioUcn(jogo);
        const msgCombo = danoDeeDee === 2 ? '\n🎶🧚 *COMBO 3X — DEE DEE INVOCADA!* (-2 vidas no oponente!)' : '';
        await deps.enviarSeguro(chatId, {
            text: `⚡ @${participanteId.split('@')[0]} reagiu mais rápido! (-${danoDeeDee} vida para @${oponente.split('@')[0]})${msgCombo}\n❤️ *Placar:* @${jogo.criador.split('@')[0]} (${jogo.vidas[jogo.criador]}) vs @${jogo.desafiado.split('@')[0]} (${jogo.vidas[jogo.desafiado]})\n\n🚨 ${proxRef.alerta}\n👉 Digite *${proxRef.cmd}*!`,
            mentions: [jogo.criador, jogo.desafiado]
        });
        return true;
    }

    // =========================================================================
    // MODO 5: !fnaf impostor (Ordem de dicas + !votarfnaf 100% funcional por @, nº ou reply!)
    // =========================================================================
    if (base === '!fnaf' && sub === 'impostor') {
        if (jogo) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe um modo *!fnaf ${jogo.tipo}* rolando neste chat!` });
            return true;
        }
        const st = {
            tipo: 'impostor',
            fase: 'lobby',
            criador: participanteId,
            jogadores: [participanteId],
            nomes: new Map([[participanteId, nomeContato]]),
            impostor: '',
            palavra: '',
            votos: new Map(),
            timer: setTimeout(() => {
                if (jogosExtrasAtivos.get(chatId) === st && st.fase === 'lobby') {
                    limparJogoExtra(chatId);
                    deps.enviarSeguro(chatId, { text: '⏰ Lobby de *!fnaf impostor* expirado!' }).catch(() => {});
                }
            }, 3 * 60 * 1000)
        };
        jogosExtrasAtivos.set(chatId, st);

        await deps.enviarSeguro(chatId, {
            text: [
                '🕵️🤖 *QUEM É THE MIMIC? (3 a 10 JOGADORES)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `👑 *Host:* @${participanteId.split('@')[0]} (1/10 jogadores)`,
                '',
                '👉 Digite *!entrarfnaf* para entrar no lobby (mínimo *3 jogadores*)!',
                '👉 Quando todos entrarem, o Host digita *!iniciarfnaf*!'
            ].join('\n'),
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'impostor' && jogo.fase === 'lobby' && (base === '!entrarfnaf' || (base === '!fnaf' && sub === 'entrar'))) {
        if (jogo.jogadores.includes(participanteId)) {
            await deps.enviarSeguro(chatId, { text: '✅ Você já está no lobby!' });
            return true;
        }
        if (jogo.jogadores.length >= 10) {
            await deps.enviarSeguro(chatId, { text: '🚫 Lobby lotado (máx 10 jogadores)!' });
            return true;
        }
        jogo.jogadores.push(participanteId);
        jogo.nomes.set(participanteId, nomeContato);
        await deps.enviarSeguro(chatId, {
            text: `🕵️ @${participanteId.split('@')[0]} entrou! (*${jogo.jogadores.length}/10 jogadores*)${jogo.jogadores.length >= 3 ? '\n👉 Já dá para começar com *!iniciarfnaf*!' : ''}`,
            mentions: [participanteId]
        });
        return true;
    }

    if (jogo && jogo.tipo === 'impostor' && jogo.fase === 'lobby' && (base === '!iniciarfnaf' || (base === '!fnaf' && sub === 'iniciar'))) {
        if (participanteId !== jogo.criador && !autorizado) {
            await deps.enviarSeguro(chatId, { text: '🔒 Apenas o Host pode iniciar com *!iniciarfnaf*!' });
            return true;
        }
        if (jogo.jogadores.length < 3) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Precisa de pelo menos *3 jogadores* (atual: ${jogo.jogadores.length})!` });
            return true;
        }
        if (jogo.timer) clearTimeout(jogo.timer);
        jogo.fase = 'votacao';
        jogo.palavra = PERSONAGENS_IMPOSTOR[crypto.randomInt(0, PERSONAGENS_IMPOSTOR.length)];
        jogo.impostor = jogo.jogadores[crypto.randomInt(0, jogo.jogadores.length)];

        // Embaralha ordem sugerida das dicas
        const ordemDicas = [...jogo.jogadores].sort(() => Math.random() - 0.5);

        for (const jidP of jogo.jogadores) {
            if (jidP === jogo.impostor) {
                await deps.enviarSeguro(jidP, {
                    text: '🤖🎭 *VOCÊ É THE MIMIC (O IMPOSTOR)!*\nVocê NÃO sabe o personagem secreto! Leia as dicas dos outros no grupo, finja que sabe e engane todo mundo!'
                }).catch(() => {});
            } else {
                await deps.enviarSeguro(jidP, {
                    text: `🕵️✅ *VOCÊ É INOCENTE!*\nPersonagem secreto da rodada: *${jogo.palavra}*\nMande 1 dica sutil no grupo sem entregar o nome direto!`
                }).catch(() => {});
            }
        }

        const listaNumerada = jogo.jogadores.map((j, i) => `*${i + 1}.* @${j.split('@')[0]}`).join('\n');
        const ordemTxt = ordemDicas.map((j, i) => `${i + 1}º @${j.split('@')[0]}`).join(' → ');

        await deps.enviarSeguro(chatId, {
            text: [
                '🕵️🤖 *PARTIDA INICIADA! (CONFERIR PRIVADO)*',
                '━━━━━━━━━━━━━━━━━━━━━━',
                `🎤 *Ordem das dicas:* ${ordemTxt}`,
                '',
                '👥 *Jogadores (para votar por nº ou @):*',
                listaNumerada,
                '',
                '🗳️ *Como votar a qualquer hora:*',
                '• *!votarfnaf @pessoa*  OU  *!votarfnaf <número>* (ex: *!votarfnaf 2*)  OU responda a mensagem da pessoa com *!votarfnaf*!'
            ].join('\n'),
            mentions: jogo.jogadores
        });
        return true;
    }

    // !votarfnaf funciona a qualquer hora durante a partida (por @menção, número da lista ou reply!)
    if (jogo && jogo.tipo === 'impostor' && jogo.fase === 'votacao' && (base === '!votarfnaf' || base === '!votar' || (base === '!fnaf' && sub === 'votar'))) {
        if (!jogo.jogadores.includes(participanteId)) return false;

        const argVoto = base === '!fnaf' ? (partes[2] || '') : (partes[1] || '');
        const ctxV = extrairContextInfo ? extrairContextInfo(msg) : null;
        let alvoV = '';

        // 1) Voto por número da lista (!votarfnaf 2)
        if (/^\d+$/.test(argVoto)) {
            const idxLista = parseInt(argVoto, 10) - 1;
            if (jogo.jogadores[idxLista]) alvoV = jogo.jogadores[idxLista];
        }

        // 2) Voto por @menção ou reply na mensagem do jogador
        if (!alvoV) {
            const rawAlvoV = ctxV?.mentionedJid?.[0] || ctxV?.participant;
            if (rawAlvoV) {
                if (jogo.jogadores.includes(rawAlvoV)) {
                    alvoV = rawAlvoV;
                } else if (resolverJidReal) {
                    const resolvido = await resolverJidReal(sock, chatId, rawAlvoV).catch(() => rawAlvoV);
                    if (jogo.jogadores.includes(resolvido)) alvoV = resolvido;
                }
            }
        }

        if (!alvoV) {
            const listaV = jogo.jogadores.map((j, i) => `*${i + 1}.* @${j.split('@')[0]}`).join(' | ');
            await deps.enviarSeguro(chatId, {
                text: `🗳️ Use *!votarfnaf @pessoa*, *!votarfnaf <número>* ou responda a mensagem do suspeito:\n${listaV}`,
                mentions: jogo.jogadores
            });
            return true;
        }

        jogo.votos.set(participanteId, alvoV);
        const faltam = jogo.jogadores.filter(j => !jogo.votos.has(j));

        if (faltam.length > 0) {
            await deps.enviarSeguro(chatId, {
                text: `🗳️ @${participanteId.split('@')[0]} registrou voto secreto! (*${jogo.votos.size}/${jogo.jogadores.length}*)\n⏳ *Faltam votar:* ${faltam.map(j => '@' + j.split('@')[0]).join(', ')}`,
                mentions: [participanteId, ...faltam]
            });
            return true;
        }

        const contagem = new Map();
        for (const v of jogo.votos.values()) contagem.set(v, (contagem.get(v) || 0) + 1);
        const maisVotado = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        const impJid = jogo.impostor;
        const palavraSec = jogo.palavra;
        const inocentes = jogo.jogadores.filter(j => j !== impJid);
        const nomesMap = jogo.nomes;
        limparJogoExtra(chatId);

        if (maisVotado === impJid) {
            for (const jidInoc of inocentes) {
                darRecompensaFnaf(chatId, jidInoc, nomesMap.get(jidInoc) || 'Inocente', 45, 20, ['fnaf_detetive_mimic'], deps);
            }
            await deps.enviarSeguro(chatId, {
                text: `🎉🕵️ *THE MIMIC DESCOBERTO!* O grupo ejetou @${impJid.split('@')[0]}!\n🔑 *Personagem secreto:* *${palavraSec}*\n💰 Todos os inocentes ganharam *+45 GuriCoins* e *+20 msgs*!`,
                mentions: [impJid]
            });
        } else {
            darRecompensaFnaf(chatId, impJid, nomesMap.get(impJid) || 'The Mimic', 100, 40, ['fnaf_mimic_mestre'], deps);
            await deps.enviarSeguro(chatId, {
                text: `🤖💀 *THE MIMIC VENCEU!* Vocês ejetaram @${maisVotado.split('@')[0]}, mas o verdadeiro Mimic era @${impJid.split('@')[0]}!\n🔑 *Personagem secreto:* *${palavraSec}*\n💰 @${impJid.split('@')[0]} faturou *+100 GuriCoins* e *+40 msgs*!`,
                mentions: [maisVotado, impJid]
            });
        }
        return true;
    }

    return false;
}
