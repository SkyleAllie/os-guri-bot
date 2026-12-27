import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const partidasFnafAtivas = new Map(); // chave: chatId -> estado da partida

const PERGUNTAS_FNAF = {
    facil: [
        { q: 'Qual é o nome do urso animatrônico principal de Five Nights at Freddy\'s 1?', opts: ['Freddy Fazbear', 'Golden Bear', 'Winnie Bot', 'Teddy Faz'], ans: 0 },
        { q: 'Qual animatrônico corre pelo corredor esquerdo batendo na porta em FNAF 1?', opts: ['Bonnie', 'Chica', 'Foxy', 'Golden Freddy'], ans: 0 },
        { q: 'Qual instrumento o Bonnie toca no palco principal de FNAF 1?', opts: ['Bateria', 'Guitarra', 'Teclado', 'Saxofone'], ans: 1 },
        { q: 'O que a Chica segura na mão em FNAF 1?', opts: ['Um microfone', 'Um gancho', 'Um cupcake (Mr. Cupcake)', 'Uma pizza inteira'], ans: 2 },
        { q: 'Onde o Foxy fica escondido antes de sair correndo em FNAF 1?', opts: ['Parts & Service', 'Pirate Cove', 'Cozinha', 'Banheiros'], ans: 1 },
        { q: 'Qual é o nome do guarda noturno que controlamos em FNAF 1?', opts: ['William Afton', 'Mike Schmidt', 'Jeremy Fitzgerald', 'Henry Emily'], ans: 1 },
        { q: 'Qual item usamos para nos disfarçar dos animatrônicos em FNAF 2?', opts: ['Lanterna UV', 'Cabeça vazia do Freddy', 'Caixa de música', 'Choque controlado'], ans: 1 },
        { q: 'Como mantemos a Puppet dentro da caixa em FNAF 2?', opts: ['Piscando a lanterna nela', 'Dando corda na Caixa de Música', 'Fechando a porta', 'Tocando áudio do BB'], ans: 1 },
        { q: 'Quantos animatrônicos principais existem em FNAF 3?', opts: ['Apenas 1 real (Springtrap) e os Phantoms', '4 Toys', '5 Nightmares', '6 Funtimes'], ans: 0 },
        { q: 'Qual é o nome do coelho verde deteriorado de FNAF 3?', opts: ['Plushtrap', 'Springtrap', 'Shadow Bonnie', 'Glitchtrap'], ans: 1 },
        { q: 'Onde se passa a história de Five Nights at Freddy\'s 4?', opts: ['Num shopping', 'No quarto de uma criança', 'Numa fábrica subterrânea', 'Num parque de diversões'], ans: 1 },
        { q: 'Qual é o nome da animatrônica palhaça principal de Sister Location?', opts: ['Ballora', 'Circus Baby', 'Ennard', 'Funtime Chica'], ans: 1 },
        { q: 'O que o Balloon Boy (BB) faz quando entra na sala em FNAF 2?', opts: ['Dá jumpscare direto', 'Rouba as pilhas da lanterna e ri', 'Fecha as portas', 'Quebra a caixa de música'], ans: 1 },
        { q: 'Até que horas da manhã o guarda noturno precisa sobreviver em FNAF?', opts: ['4 AM', '5 AM', '6 AM', '7 AM'], ans: 2 },
        { q: 'Qual é o famoso slogan da pizzaria Fazbear Entertainment?', opts: ['Onde a fantasia e a diversão ganham vida', 'Pizza quente a noite toda', 'Nunca feche os olhos', 'O show nunca acaba'], ans: 0 }
    ],
    normal: [
        { q: 'Em que ano se passa oficialmente o primeiro Five Nights at Freddy\'s?', opts: ['1983', '1987', '1993', '2023'], ans: 2 },
        { q: 'Qual animatrônico NÃO aparece nas câmeras da cozinha em FNAF 1 (só faz barulho de panelas)?', opts: ['Freddy', 'Chica', 'Bonnie', 'Foxy'], ans: 1 },
        { q: 'Qual é o nome da fusão de todos os animatrônicos de Sister Location?', opts: ['Molten Freddy', 'Ennard', 'The Blob', 'Mangle'], ans: 1 },
        { q: 'Qual objeto o Golden Freddy segura ou exibe na sua alucinação em FNAF 1?', opts: ['Um cartaz "IT\'S ME"', 'Uma faca roxa', 'Um balão vermelho', 'Uma chave inglesa'], ans: 0 },
        { q: 'Em FNAF 2, qual animatrônico só sai se você parar de olhar para o corredor ou usar a lanterna nele?', opts: ['Withered Foxy', 'Toy Chica', 'Mangle', 'Toy Bonnie'], ans: 0 },
        { q: 'Qual é o nome do criador original da franquia Five Nights at Freddy\'s?', opts: ['Scott Cawthon', 'Toby Fox', 'Steel Wool', 'MatPat'], ans: 0 },
        { q: 'Qual animatrônico aparece na noite final de FNAF 4 como chefe supremo?', opts: ['Nightmare Fredbear', 'Nightmare', 'Plushtrap', 'Nightmarionne'], ans: 1 },
        { q: 'Em FNAF 6 (Freddy Fazbear\'s Pizzeria Simulator), o que acontece no final verdadeiro?', opts: ['Henry incendeia o labirinto com todos dentro', 'William foge de carro', 'A pizzaria vira franquia mundial', 'O guarda vira animatrônico'], ans: 0 },
        { q: 'Quantas noites principais (sem contar a 6ª e Custom Night) tem o FNAF 1?', opts: ['4 noites', '5 noites', '6 noites', '7 noites'], ans: 1 },
        { q: 'Qual música clássica toca quando a energia acaba e o Freddy aparece na porta esquerda?', opts: ['Marcha Turca', 'Toreador March (Carmen)', 'Für Elise', 'Lago dos Cisnes'], ans: 1 },
        { q: 'Qual é o nome da criança que possui a Puppet segundo FNAF 6?', opts: ['Cassidy', 'Elizabeth Afton', 'Charlotte (Charlie) Emily', 'Susie'], ans: 2 },
        { q: 'Em FNAF Security Breach, qual animatrônico ajuda o garoto Gregory?', opts: ['Montgomery Gator', 'Glamrock Freddy', 'Roxanne Wolf', 'Glamrock Chica'], ans: 1 },
        { q: 'Qual é o nome do guarda da semana anterior que grava mensagens no telefone em FNAF 1?', opts: ['Phone Guy', 'Purple Guy', 'HandUnit', 'Tape Girl'], ans: 0 },
        { q: 'Como se chama a noite personalizada onde você ajusta a IA de 0 a 20 em FNAF 1?', opts: ['Nightmare Mode', 'Custom Night (Noite 7)', 'Hardcore Shift', 'Golden Night'], ans: 1 },
        { q: 'Qual animatrônico de FNAF 2 emite um chiado de rádio estático quando está no teto?', opts: ['Toy Freddy', 'Mangle', 'Withered Bonnie', 'JJ'], ans: 1 }
    ],
    dificil: [
        { q: 'Qual é o nome da protagonista da trilogia de livros iniciada em "The Silver Eyes"?', opts: ['Charlie Emily', 'Jessica', 'Marla', 'Sarah'], ans: 0 },
        { q: 'Qual substância fictícia descoberta por William Afton permite que almas possuam metal?', opts: ['Agony', 'Remnant', 'Illusion Disc', 'Faz-Goo'], ans: 1 },
        { q: 'Qual é o nome do espírito vingativo ("The One You Should Not Have Killed") na Ultimate Custom Night?', opts: ['Evan', 'Cassidy', 'Gabriel', 'Fritz'], ans: 1 },
        { q: 'Qual é o código secreto digitado na Custom Night de FNAF 1 para ativar o jumpscare do Golden Freddy?', opts: ['1-9-8-3', '1-9-8-7', '2-0-2-3', '1-9-9-3'], ans: 1 },
        { q: 'Em qual conto de "Fazbear Frights" aparece o Stitchwraith pela primeira vez?', opts: ['Into the Pit', 'To Be Beautiful', 'Count the Ways', 'Fetch'], ans: 0 },
        { q: 'Qual era o nome do primeiro restaurante fundado por Henry Emily e William Afton?', opts: ['Freddy Fazbear\'s Pizza', 'Fredbear\'s Family Diner', 'Circus Baby\'s Pizza World', 'Chica\'s Party World'], ans: 1 },
        { q: 'Qual filha de William Afton foi capturada pela Circus Baby?', opts: ['Charlie', 'Elizabeth', 'Vanessa', 'Cassidy'], ans: 1 },
        { q: 'Qual é o nome da inteligência artificial/vírus que aparece em FNAF VR: Help Wanted?', opts: ['The Mimic', 'Glitchtrap', 'MXES', 'Vanny'], ans: 1 },
        { q: 'Em FNAF 3, qual minigame secreto precisa ser concluído para liberar o final bom ("Happiest Day")?', opts: ['BB\'s Air Adventure, Mangle\'s Quest, Chica\'s Party, Stage01 e Shadow Bonnie', 'Apenas o minigame do Foxy', 'Midnight Motorist', 'Fruity Maze'], ans: 0 },
        { q: 'Qual é o nome do endoesqueleto antigo que imita vozes e comportamentos em "Tales from the Pizzaplex" e RUIN?', opts: ['Ennard', 'The Mimic', 'Burntrap', 'Tangle'], ans: 1 },
        { q: 'Quais são os nomes das 5 crianças desaparecidas nos túmulos do final de FNAF 6?', opts: ['Gabriel, Fritz, Susie, Jeremy e Cassidy', 'Mike, Jeremy, Fritz, Phone Guy e Henry', 'Charlie, Elizabeth, Evan, Michael e William', 'Oswald, Greg, Alec, Oscar e Sarah'], ans: 0 },
        { q: 'Qual item tecnológico William Afton usa nos livros para fazer animatrônicos parecerem reais ou monstruosos?', opts: ['Discos de Ilusão Sonora', 'Óculos AR', 'Chips de Remnant', 'Câmeras Térmicas'], ans: 0 },
        { q: 'Qual é o número máximo de animatrônicos enfrentados simultaneamente no modo 50/20 da Ultimate Custom Night?', opts: ['40', '50', '56', '60'], ans: 1 },
        { q: 'Em FNAF 4, o que está dentro da caixa trancada no final da Noite 7?', opts: ['O próprio Scott disse que o conteúdo mudou ao longo do tempo e nunca foi aberta', 'A máscara do Springbonnie', 'O diário do Michael', 'A cabeça do Fredbear'], ans: 0 },
        { q: 'Qual animatrônico secretamente mata o Phone Guy na gravação da Noite 4 de FNAF 1?', opts: ['Todos juntos (Foxy batendo, Bonnie/Chica gemendo, Freddy tocando e jumpscare do Golden Freddy)', 'Apenas o Foxy', 'Apenas o Freddy', 'O Springtrap'], ans: 0 }
    ]
};

const CONFIG_MODOS = {
    facil:   { titulo: '🟢 FÁCIL',   gc: 25,  msgs: 10, conq: 'fnaf_facil' },
    normal:  { titulo: '🟡 NORMAL',  gc: 50,  msgs: 20, conq: 'fnaf_normal' },
    dificil: { titulo: '🔴 DIFÍCIL', gc: 100, msgs: 35, conq: 'fnaf_dificil' }
};

function sortearPerguntas(modo, qtd = 5) {
    const base = [...(PERGUNTAS_FNAF[modo] || PERGUNTAS_FNAF.facil)];
    for (let i = base.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [base[i], base[j]] = [base[j], base[i]];
    }
    return base.slice(0, qtd);
}

function formatarPerguntaAtual(p) {
    const qObj = p.perguntas[p.idx];
    const letras = ['A', 'B', 'C', 'D'];
    const linhasOpts = qObj.opts.map((op, i) => `*${letras[i]})* ${op}`).join('\n');
    const restSegs = Math.max(1, Math.ceil((p.expiraEm - Date.now()) / 1000));
    return [
        `🐻🔦 *QUIZ DE FNAF — ${p.cfg.titulo}* (${p.idx + 1}/${p.perguntas.length})`,
        `⏱️ _Tempo restante: ${restSegs}s_`,
        '',
        `❓ *${qObj.q}*`,
        '',
        linhasOpts,
        '',
        '👉 Responda com *!a*, *!b*, *!c* ou *!d*!'
    ].join('\n');
}

async function finalizarQuizFnaf(chatId, deps, motivoTempo = false) {
    const p = partidasFnafAtivas.get(chatId);
    if (!p) return;
    partidasFnafAtivas.delete(chatId);
    if (p.timer) clearTimeout(p.timer);

    const rankingJogadores = Object.values(p.placar).sort((a, b) => b.pontos - a.pontos);
    if (rankingJogadores.length === 0 || rankingJogadores[0].pontos <= 0) {
        await deps.enviarSeguro(chatId, {
            text: `🐻⏰ *QUIZ DE FNAF ENCERRADO!* (${p.cfg.titulo})\n\n${motivoTempo ? 'O tempo de *2m30s* acabou e ninguém pontuou!' : 'Ninguém acertou nenhuma pergunta!'} 😂`
        });
        return;
    }

    const vencedor = rankingJogadores[0];
    const db = lerEconomia();
    const uEco = garantirUsuarioEco(db, vencedor.id, vencedor.nome);
    uEco.coins += p.cfg.gc;
    uEco.totalGanho = (uEco.totalGanho || 0) + p.cfg.gc;
    salvarEconomia(db);

    try {
        const rk = deps.lerRanking();
        if (!rk.rankingsFechados && rk.grupoId) {
            if (!rk.usuarios[vencedor.id]) rk.usuarios[vencedor.id] = { id: vencedor.id, nome: vencedor.nome, mensagens: 0 };
            rk.usuarios[vencedor.id].mensagens += p.cfg.msgs;
            deps.salvarRanking(rk, true);
        }
    } catch (_) {}

    try {
        const c = deps.lerConquistas();
        if (deps.darConquista(c, vencedor.id, p.cfg.conq)) {
            deps.salvarConquistas(c, false);
            await deps.notificarNovasConquistas(chatId, vencedor.id, [p.cfg.conq]);
        }
    } catch (_) {}

    const linhasPlacar = rankingJogadores.map((j, i) => `${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : '•'))} *${j.nome}* — *${j.pontos}* acerto(s)`).join('\n');

    await deps.enviarSeguro(chatId, {
        text: [
            `🐻🏆 *RESULTADO DO QUIZ DE FNAF (${p.cfg.titulo})*`,
            motivoTempo ? '⏰ _Tempo de 2m30s esgotado!_' : '✅ _Todas as 5 perguntas respondidas!_',
            '━━━━━━━━━━━━━━━━━━━━━━',
            linhasPlacar,
            '━━━━━━━━━━━━━━━━━━━━━━',
            `🎉 *Vencedor:* @${vencedor.id.split('@')[0]}`,
            `🎁 *Prêmio:* *+${p.cfg.gc} GuriCoins* e *+${p.cfg.msgs} mensagens* no ranking!`
        ].join('\n'),
        mentions: [vencedor.id]
    });
}

export function obterPartidasFnafAtivas() {
    const lista = [];
    for (const [chatId, p] of partidasFnafAtivas.entries()) {
        lista.push({
            tipo: 'Quiz FNAF',
            chatId,
            jogadores: Object.keys(p.placar || {})
        });
    }
    return lista;
}

export async function processarComandosFnaf(params) {
    const { cmd, textoOriginal, chatId, participanteId, nomeContato, ehGrupo, autorizado, deps } = params;
    if (!ehGrupo) return false;

    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();

    // Iniciar ou ver painel do !fnaf
    if (base === '!fnaf' || base === '!quizfnaf') {
        const arg = (partes[1] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        if (arg === 'parar' || arg === 'cancelar' || arg === 'fechar') {
            const p = partidasFnafAtivas.get(chatId);
            if (!p) {
                await deps.enviarSeguro(chatId, { text: '🐻 Não há nenhum Quiz de FNAF rolando agora!' });
                return true;
            }
            if (p.criadorId !== participanteId && !autorizado) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Apenas quem iniciou o quiz (ou um ADM) pode encerrar antes!' });
                return true;
            }
            await finalizarQuizFnaf(chatId, deps, false);
            return true;
        }

        const jaExiste = partidasFnafAtivas.get(chatId);
        if (jaExiste) {
            await deps.enviarSeguro(chatId, {
                text: `⏳ Já tem um *Quiz de FNAF (${jaExiste.cfg.titulo})* rolando no grupo!\nResponda a pergunta atual com *!a*, *!b*, *!c* ou *!d*!`
            });
            return true;
        }

        if (!['facil', 'normal', 'dificil'].includes(arg)) {
            await deps.enviarSeguro(chatId, {
                text: [
                    '🐻🔦 *MINIGAME: QUIZ DE FNAF* 🍕',
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    '• *5 perguntas* por partida • *Tempo máximo:* *2m30s*',
                    '• Todo mundo responde com *!a*, *!b*, *!c* ou *!d*!',
                    '',
                    '🎮 *Escolha a dificuldade para começar:*',
                    '• *!fnaf facil* 🟢 — Prêmio: *+25 GC* + *+10 msgs* + Conquista',
                    '• *!fnaf normal* 🟡 — Prêmio: *+50 GC* + *+20 msgs* + Conquista',
                    '• *!fnaf dificil* 🔴 — Prêmio: *+100 GC* + *+35 msgs* + Conquista'
                ].join('\n')
            });
            return true;
        }

        const cfg = CONFIG_MODOS[arg];
        const perguntas = sortearPerguntas(arg, 5);
        const partida = {
            chatId,
            criadorId: participanteId,
            modo: arg,
            cfg,
            perguntas,
            idx: 0,
            respondidaAtual: false,
            errosAtual: new Set(),
            placar: {},
            expiraEm: Date.now() + 150 * 1000, // 2 minutos e 30 segundos
            timer: null
        };

        partida.timer = setTimeout(() => {
            finalizarQuizFnaf(chatId, deps, true).catch(() => {});
        }, 150 * 1000);

        partidasFnafAtivas.set(chatId, partida);

        await deps.enviarSeguro(chatId, {
            text: `🚨 *TURNO DA NOITE INICIADO POR @${participanteId.split('@')[0]}!* 🚨\n\n${formatarPerguntaAtual(partida)}`,
            mentions: [participanteId]
        });
        return true;
    }

    // Responder pergunta com !a, !b, !c, !d (ou !r a)
    const mapaLetras = { '!a': 0, '!b': 1, '!c': 2, '!d': 3 };
    let idxResp = -1;
    if (base in mapaLetras) {
        idxResp = mapaLetras[base];
    } else if ((base === '!r' || base === '!resp') && partes[1]) {
        const l = partes[1].toLowerCase();
        if (l === 'a') idxResp = 0;
        else if (l === 'b') idxResp = 1;
        else if (l === 'c') idxResp = 2;
        else if (l === 'd') idxResp = 3;
    }

    if (idxResp >= 0) {
        const p = partidasFnafAtivas.get(chatId);
        if (!p || p.respondidaAtual) return false;

        const chaveTentativa = `${p.idx}_${participanteId}`;
        if (p.errosAtual.has(chaveTentativa)) {
            return true; // Já tentou essa pergunta, evita spam
        }

        const qAtual = p.perguntas[p.idx];
        const letras = ['A', 'B', 'C', 'D'];

        if (idxResp === qAtual.ans) {
            p.respondidaAtual = true;
            if (!p.placar[participanteId]) p.placar[participanteId] = { id: participanteId, nome: nomeContato, pontos: 0 };
            p.placar[participanteId].nome = nomeContato || p.placar[participanteId].nome;
            p.placar[participanteId].pontos += 1;

            const acertouMsg = `✅ *CERTO!* @${participanteId.split('@')[0]} acertou (*${letras[idxResp]}) ${qAtual.opts[idxResp]}*)! (+1 ponto)`;

            p.idx += 1;
            if (p.idx >= p.perguntas.length) {
                await deps.enviarSeguro(chatId, { text: acertouMsg, mentions: [participanteId] });
                await finalizarQuizFnaf(chatId, deps, false);
                return true;
            }

            p.respondidaAtual = false;
            await deps.enviarSeguro(chatId, {
                text: `${acertouMsg}\n\n${formatarPerguntaAtual(p)}`,
                mentions: [participanteId]
            });
            return true;
        } else {
            p.errosAtual.add(chaveTentativa);
            await deps.enviarSeguro(chatId, {
                text: `❌ *ERROU!* @${participanteId.split('@')[0]}, não é a *${letras[idxResp]}*! Outro jogador ainda pode acertar essa!`,
                mentions: [participanteId]
            });
            return true;
        }
    }

    return false;
}
