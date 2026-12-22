import crypto from 'crypto';

const DURACAO_INSCRICAO_MS = 60000;   // 1 minuto de entrada
const DURACAO_AUDIENCIA_MS = 300000;  // 5 minutos de audiencia livre
const COOLDOWN_ENTRE_SESSOES_MS = 60000;

const tribunaisAtivos = new Map();
const cooldownFim = new Map();

const CARTAS_EVIDENCIA = [
    'Foto borrada do réu comendo rejunte com o Chokito às 3h da manhã',
    'Print de uma conversa onde o réu escreveu "eu sou Cérebro Lisinho mesmo"',
    'Nota fiscal de +131 cartas compradas no UNO Caos',
    'Boletim de ocorrência de batida de carro na estrada de Rondônia',
    'Gravação do réu dizendo "não pode ser verde" e jogando carta verde',
    'Atestado médico diagnosticando Gabismo agudo (-1000 QI)',
    'Áudio vazado do réu faltando na call pra buscar a vó no jiu-jitsu',
    'Cupom de Tempero Knorr encontrado no bolso do acusado',
    'Recibo suspeito de Pix de R$ 2,50 com descrição "cala a boca"',
    'Testamento do Dodô jurando que o réu errou o tiro de propósito',
    'Foto de um sapo com uma faixa escrito "MORTE AOS SAPOS"',
    'Relatório do Escritório mostrando o réu sabotando o time no Deducto',
    'Comprovante de curso de aviação duvidoso no Amazonas',
    'Print do réu trocando de fone no meio do Golf It para não pagar prenda'
];

const SEGREDOS_TESTEMUNHA = [
    'Você é o CHOKITO disfarçado. Defenda quem gostar de comer granito/rejunte e ataque o Fujinuma!',
    'Você é um fã MENTECAPTO que concorda com TUDO que o Promotor disser, mesmo que não faça sentido.',
    'Você tem CÉREBRO LISINHO: responde às perguntas esquecendo o que acabou de falar e culpando o UNO.',
    'Você é um motorista perdido de RONDÔNIA: toda resposta sua menciona uma estrada de barro ou 6 palhaços.',
    'Você presenciou o crime, mas só fala a verdade se o Advogado ou Promotor te elogiar primeiro.',
    'Você odeia o Réu porque ele te deu +4 no UNO ontem — tente incriminar ele por qualquer motivo.',
    'Você é o advogado secreto do Réu disfarçado de testemunha: tente jogar a culpa de tudo no Fujinuma.'
];

function norm(jid) {
    return (jid || '').replace(/:\d+(?=@)/, '');
}

function embaralhar(arr) {
    const copia = [...arr];
    for (let i = copia.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
}

function sortearCartas(qtd = 3) {
    return embaralhar(CARTAS_EVIDENCIA).slice(0, qtd);
}

function extrairTextoCitado(ctx) {
    const q = ctx?.quotedMessage;
    if (!q) return '';
    return (
        q.conversation ||
        q.extendedTextMessage?.text ||
        q.imageMessage?.caption ||
        q.videoMessage?.caption ||
        q.documentMessage?.caption ||
        ''
    ).trim().slice(0, 140);
}

function limparTimers(sessao) {
    if (sessao?.timer) { clearTimeout(sessao.timer); sessao.timer = null; }
    if (sessao?.timerAviso) { clearTimeout(sessao.timerAviso); sessao.timerAviso = null; }
}

function agendarFimAudiencia(chatId, sessao, ms) {
    limparTimers(sessao);
    const sid = sessao.sessionId;
    sessao.fimAudienciaEm = Date.now() + ms;

    if (ms > 70000) {
        sessao.timerAviso = setTimeout(async () => {
            const atual = tribunaisAtivos.get(chatId);
            if (!atual || atual.sessionId !== sid || atual.fase !== 'audiencia') return;
            await atual.deps.enviarSeguro(chatId, {
                text: `⏰ *ÚLTIMO MINUTO DE AUDIÊNCIA!* Juiz *${atual.juiz.nome}*, vá preparando o \`!martelo\` (ou dê \`!tempo\`).`
            });
        }, ms - 60000);
        if (sessao.timerAviso.unref) sessao.timerAviso.unref();
    }

    sessao.timer = setTimeout(async () => {
        const atual = tribunaisAtivos.get(chatId);
        if (!atual || atual.sessionId !== sid || atual.fase !== 'audiencia') return;
        const p = calcularPlacar(atual);
        const auto = p.vencedor === 'empate' ? 'inocente' : p.vencedor;
        await finalizarSentenca(chatId, atual, auto, true);
    }, ms);
    if (sessao.timer.unref) sessao.timer.unref();
}

async function resolveNomeSeguro(deps, chatId, jid, pushName = '') {
    const idNorm = norm(jid);
    if (pushName && pushName !== 'Participante') return String(pushName).slice(0, 30);
    try {
        if (deps.obterNomeUsuario) {
            const n = deps.obterNomeUsuario(idNorm, [jid], pushName);
            if (n) return String(n).slice(0, 30);
        }
        const rk = deps.lerRanking?.();
        if (rk?.usuarios?.[idNorm]?.nome) return String(rk.usuarios[idNorm].nome).slice(0, 30);
        const c = deps.lerConquistas?.();
        if (c?.usuarios?.[idNorm]?.nome) return String(c.usuarios[idNorm].nome).slice(0, 30);
    } catch (_) {}
    return idNorm.split('@')[0].slice(-6) || 'Membro';
}

async function enviarPvSeguro(deps, chatId, userId, texto) {
    const candidatos = new Set();
    const normId = norm(userId);
    try {
        if (deps.resolverUsuarioCompleto) {
            const { ids } = await deps.resolverUsuarioCompleto(normId, chatId);
            for (const id of ids) candidatos.add(norm(id));
        }
    } catch (_) {}
    candidatos.add(normId);

    const ordenados = [...candidatos].sort((a, b) => {
        const aPn = a.endsWith('@s.whatsapp.net') ? 0 : 1;
        const bPn = b.endsWith('@s.whatsapp.net') ? 0 : 1;
        return aPn - bPn;
    });

    for (const dest of ordenados) {
        if (!dest || dest.endsWith('@g.us')) continue;
        try {
            await deps.sock.sendMessage(dest, { text: texto });
            return true;
        } catch (_) {}
    }
    return false;
}

function obterPapelUsuario(sessao, userId) {
    const u = norm(userId);
    if (sessao.juiz && norm(sessao.juiz.id) === u) return 'juiz';
    if (sessao.promotor && norm(sessao.promotor.id) === u) return 'promotor';
    if (sessao.reu && norm(sessao.reu.id) === u) return 'reu';
    if (sessao.advogado && norm(sessao.advogado.id) === u) return 'advogado';
    if (sessao.jornalista && norm(sessao.jornalista.id) === u) return 'jornalista';
    if (sessao.testemunha && norm(sessao.testemunha.id) === u) return 'testemunha';
    if (sessao.oficial && norm(sessao.oficial.id) === u) return 'oficial';
    if (sessao.jurados.some(j => norm(j.id) === u)) return 'jurado';
    return null;
}

function montarTextoPvPapel(sessao, papel) {
    const header = `⚖️ *TRIBUNAL DOS GURI — SEU PAPEL*\n📋 *Caso:* ${sessao.motivo}\n🎯 *Réu:* ${sessao.reu.nome}\n\n`;

    if (papel === 'juiz') {
        return header
            + '👨‍⚖️ *Você é o JUIZ!* (Você manda na corte inteira, justo ou corrupto — mesmo sem ser ADM!)\n\n'
            + '*Seus comandos no grupo:*\n'
            + '• `!calar @pessoa` — silencia os comandos da pessoa por 30s (máx 3x)\n'
            + '• `!descartar` — joga no lixo a última prova/notícia apresentada\n'
            + (sessao.testemunha ? '• `!chamar` — chama a Testemunha secreta para depor\n' : '')
            + '• `!tempo` — dá +2 minutos na audiência (máx 2x)\n'
            + '• `!martelo` — encerra e segue a maioria do júri\n'
            + '• `!martelo culpado` | `!martelo inocente` | `!martelo fuji` — bate o martelo na hora!\n'
            + '• `!encerrar` — cancela o julgamento sem sentença';
    }

    if (papel === 'promotor') {
        const cartasTxt = sessao.cartasPromotor.map((c, i) => `${i + 1}. ${c}`).join('\n');
        return header
            + '⚔️ *Você é o PROMOTOR!* Convença o Juiz e o Júri de que o Réu é CULPADO!\n\n'
            + '*Suas Cartas de Evidência Secretas:*\n' + cartasTxt + '\n\n'
            + '*Seus comandos no grupo:*\n'
            + '• `!carta 1` (ou 2, 3) — joga uma carta de prova na mesa\n'
            + '• `!provar <texto>` — inventa/anexa uma prova no processo';
    }

    if (papel === 'advogado') {
        const cartasTxt = sessao.cartasAdvogado.map((c, i) => `${i + 1}. ${c}`).join('\n');
        return header
            + '🛡️ *Você é o ADVOGADO DE DEFESA!* Livre a barra do Réu a qualquer custo!\n\n'
            + '*Suas Cartas de Evidência Secretas:*\n' + cartasTxt + '\n\n'
            + '*Seus comandos no grupo:*\n'
            + '• `!carta 1` (ou 2, 3) — joga uma carta de defesa na mesa\n'
            + '• `!provar <texto>` — apresenta argumento/prova nos autos\n'
            + '• `!protesto` — impugna e anula 1 voto de Culpado (1x)';
    }

    if (papel === 'reu') {
        return header
            + '🎯 *Você é o RÉU!* Tente se defender no chat (ou chore por misericórdia).\n\n'
            + '*Seu comando especial no grupo:*\n'
            + '• `!subornar` — arrisca 15 XP tentando comprar o Juiz (50% ajuda você / 50% piora!)';
    }

    if (papel === 'jornalista') {
        return header
            + `📰 *Você é o JORNALISTA!* Você pode soltar até *3 Plantões Urgentes* (${3 - sessao.noticiasUsadas} restantes) que viram prova no caso!\n\n`
            + '*Seu comando no grupo:*\n'
            + '• `!noticia <manchete>` — publica uma Breaking News no grupo!';
    }

    if (papel === 'testemunha') {
        return header
            + '🗣️ *Você é a TESTEMUNHA SECRETA!*\n'
            + `🎭 *SUA IDENTIDADE NA PLACA (NÃO MOSTRE, INTERPRETE):*\n_${sessao.segredoTestemunha}_\n\n`
            + 'Fique ligado: quando o Juiz der `!chamar` no grupo, entre no papo interpretando esse personagem!';
    }

    if (papel === 'oficial') {
        return header
            + '🐶 *Você é o OFICIAL DE JUSTIÇA!* Seu trabalho é causar o caos e "manter a ordem"!\n\n'
            + '*Seus comandos no grupo:*\n'
            + '• `!bolinha @pessoa` — taca bolinha de papel na cara de alguém\n'
            + '• `!algemar @pessoa` — trava as ações da pessoa por 30s\n'
            + '• `!soltar @pessoa` — solta quem está algemado/pombo\n'
            + '• `!pombo @pessoa` — transforma a pessoa em 🐦 Pombo por 30s!';
    }

    if (papel === 'jurado') {
        return header
            + '👥 *Você é JURADO OFICIAL!* Seu voto vale **PESO 2x**!\n\n'
            + '*Seus comandos no grupo a qualquer hora:*\n'
            + '• `!culpado` | `!inocente` | `!fuji`\n'
            + '• `!placa <frase curta>` — levanta uma plaquinha no plenário!';
    }

    return 'ℹ️ Você está assistindo a este julgamento. Vote no grupo com `!culpado`, `!inocente` ou `!fuji`!';
}

async function iniciarAudiencia(chatId, sessao) {
    const { deps } = sessao;
    sessao.fase = 'audiencia';
    sessao.cartasPromotor = sortearCartas(3);
    sessao.cartasAdvogado = sessao.advogado ? sortearCartas(3) : [];
    sessao.segredoTestemunha = sessao.testemunha
        ? SEGREDOS_TESTEMUNHA[crypto.randomInt(0, SEGREDOS_TESTEMUNHA.length)]
        : '';

    // Envia no PV de cada participante seus comandos e cartas/segredo
    const falhasPv = [];
    const todosPapeis = [
        ['juiz', sessao.juiz],
        ['promotor', sessao.promotor],
        ['reu', sessao.reu],
        ...(sessao.advogado ? [['advogado', sessao.advogado]] : []),
        ...(sessao.jornalista ? [['jornalista', sessao.jornalista]] : []),
        ...(sessao.testemunha ? [['testemunha', sessao.testemunha]] : []),
        ...(sessao.oficial ? [['oficial', sessao.oficial]] : []),
        ...sessao.jurados.map(j => ['jurado', j])
    ];

    for (const [papel, pessoa] of todosPapeis) {
        const txtPv = montarTextoPvPapel(sessao, papel);
        const okPv = await enviarPvSeguro(deps, chatId, pessoa.id, txtPv);
        if (!okPv) falhasPv.push(pessoa.nome);
    }

    const resumoGrupo = [
        '⚖️ *GUILTY AS GURI — AUDIÊNCIA ABERTA (5 MINUTOS LIVRES)!*',
        '',
        `📋 *Acusação:* ${sessao.motivo}`,
        sessao.prova ? `📎 *Prova inicial:* "${sessao.prova}"` : null,
        '',
        `👨‍⚖️ *Juiz:* ${sessao.juiz.nome} _(manda em tudo)_`,
        `⚔️ *Promotor:* ${sessao.promotor.nome}`,
        `🎯 *Réu:* ${sessao.reu.nome}`,
        sessao.advogado ? `🛡️ *Advogado:* ${sessao.advogado.nome}` : null,
        sessao.jornalista ? `📰 *Jornalista:* ${sessao.jornalista.nome}` : null,
        sessao.testemunha ? `🗣️ *Testemunha:* ${sessao.testemunha.nome}` : null,
        sessao.oficial ? `🐶 *Oficial de Justiça:* ${sessao.oficial.nome}` : null,
        sessao.jurados.length > 0 ? `👥 *Jurados (2x):* ${sessao.jurados.map(j => j.nome).join(', ')}` : null,
        '',
        '📩 *Mandei no PV de cada um suas cartas, segredos e comandos!*',
        '_(Se perdeu ou não chegou, mande `!meupapel` aqui ou no PV do bot)_',
        '',
        '🗣️ *Debate livre no chat!* O grupo todo pode ir votando ao vivo:',
        '• `!culpado` | `!inocente` | `!fuji` | `!placa <frase>` | `!placar`',
        `• Juiz ${sessao.juiz.nome} encerra quando quiser com \`!martelo\``,
        falhasPv.length > 0 ? `\n⚠️ _Não consegui chamar no PV: ${falhasPv.join(', ')}. Mandem um "oi" no privado do bot e digitem \`!meupapel\`._` : null
    ].filter(Boolean).join('\n');

    await deps.enviarSeguro(chatId, { text: resumoGrupo });
    agendarFimAudiencia(chatId, sessao, DURACAO_AUDIENCIA_MS);
}

function calcularPlacar(sessao) {
    let culpado = 0;
    let inocente = 0;
    let fuji = 0;

    for (const v of sessao.votos.values()) {
        if (v.opcao === 'culpado') culpado += v.peso;
        else if (v.opcao === 'inocente') inocente += v.peso;
        else if (v.opcao === 'fuji') fuji += v.peso;
    }

    culpado += sessao.bonusCulpado;
    inocente += sessao.bonusInocente;
    if (sessao.protestoUsado && culpado > 0) culpado = Math.max(0, culpado - 1);

    let vencedor = 'empate';
    if (culpado > inocente && culpado > fuji) vencedor = 'culpado';
    else if (inocente > culpado && inocente > fuji) vencedor = 'inocente';
    else if (fuji > culpado && fuji > inocente) vencedor = 'fuji';

    return { culpado, inocente, fuji, vencedor };
}

async function finalizarSentenca(chatId, sessao, resultado, automatico = false) {
    const { deps } = sessao;
    limparTimers(sessao);
    tribunaisAtivos.delete(chatId);
    cooldownFim.set(chatId, Date.now());

    const penasZoadas = [
        'comer rejunte e granito com o Chokito',
        'ir buscar a vó do Guinas no jiu-jitsu',
        'pagar 131 cartas no UNO Caos',
        'ser exilado na Viagem de Rondônia',
        'receber o selo oficial de Cérebro Lisinho',
        'ouvir "Não Pode Ser Verde" em loop por 2 horas'
    ];
    const pena = penasZoadas[crypto.randomInt(0, penasZoadas.length)];

    const altXp = (id, delta, nome) => {
        try {
            if (deps.alterarXpUsuario) {
                return deps.alterarXpUsuario(id, delta, nome, deps.lerRanking);
            }
        } catch (e) {
            deps.registrarLog?.('ERRO', `alterarXpUsuario tribunal: ${e.message}`);
        }
        return { deltaAplicado: 0 };
    };

    const placar = calcularPlacar(sessao);
    const linhas = [
        `🔨 *MARTELO BATIDO${automatico ? ' (TEMPO ESGOTADO)' : ''}!*`,
        `👨‍⚖️ *Juiz:* ${sessao.juiz.nome}`,
        `📊 *Júri:* 🔨 ${placar.culpado} | 🛡️ ${placar.inocente} | 🤡 ${placar.fuji}`,
        ''
    ];

    if (resultado === 'culpado') {
        const rReu = altXp(sessao.reu.id, -25, sessao.reu.nome);
        altXp(sessao.promotor.id, 15, sessao.promotor.nome);
        altXp(sessao.juiz.id, 10, sessao.juiz.nome);
        if (sessao.advogado) altXp(sessao.advogado.id, -10, sessao.advogado.nome);

        linhas.push(
            `🚨 *VEREDITO: ${sessao.reu.nome} É CULPADO!*`,
            `⚖️ *Pena simbólica:* Condenado a *${pena}*!`,
            `💸 *XP:* Réu (${rReu.deltaAplicado}) | Promotor (+15) | Juiz (+10)${sessao.advogado ? ' | Advogado (-10)' : ''}`
        );
    } else if (resultado === 'inocente') {
        const rProm = altXp(sessao.promotor.id, -20, sessao.promotor.nome);
        altXp(sessao.reu.id, 15, sessao.reu.nome);
        altXp(sessao.juiz.id, 10, sessao.juiz.nome);
        if (sessao.advogado) altXp(sessao.advogado.id, 20, sessao.advogado.nome);

        linhas.push(
            `🛡️ *VEREDITO: ${sessao.reu.nome} É INOCENTE!*`,
            `🤡 *Calúnia!* Promotor ${sessao.promotor.nome} perdeu a causa!`,
            `💸 *XP:* Promotor (${rProm.deltaAplicado}) | Réu (+15) | Juiz (+10)${sessao.advogado ? ` | Advogado ${sessao.advogado.nome} (+20)` : ''}`
        );
    } else {
        const candidatosBode = [
            sessao.promotor, sessao.reu,
            ...(sessao.advogado ? [sessao.advogado] : []),
            ...(sessao.jornalista ? [sessao.jornalista] : []),
            ...(sessao.testemunha ? [sessao.testemunha] : []),
            ...(sessao.oficial ? [sessao.oficial] : []),
            ...sessao.jurados
        ];
        const bode = candidatosBode[crypto.randomInt(0, candidatosBode.length)];
        const rBode = altXp(bode.id, -10, bode.nome);
        altXp(sessao.juiz.id, 10, sessao.juiz.nome);

        linhas.push(
            '🤡 *VEREDITO: A CULPA É DO FUJINUMA!*',
            `O réu escapou e sobrou pra *${bode.nome}* pagar as custas!`,
            `💸 *XP:* ${bode.nome} (${rBode.deltaAplicado}) | Juiz (+10)`
        );
    }

    if (sessao.testemunha) {
        linhas.push(`\n🎭 *Segredo da Testemunha (${sessao.testemunha.nome}):* _${sessao.segredoTestemunha}_`);
    }

    await deps.enviarSeguro(chatId, { text: linhas.join('\n') });
    deps.registrarLog?.('TRIBUNAL', `Encerrado em ${chatId} | Reu: ${sessao.reu.nome} | Resultado: ${resultado}`);
}

export async function executarTribunal(msg, chatId, partId, texto, deps) {
    const existente = tribunaisAtivos.get(chatId);
    if (existente) {
        await deps.enviarSeguro(chatId, {
            text: `⚖️ Já existe um tribunal rodando aqui!\n_Use \`!meupapel\` para receber seus comandos no PV, \`!placar\` para ver a votação, ou \`!entrar\` se ainda estiver nas inscrições._`
        });
        return;
    }

    const ultimoFim = cooldownFim.get(chatId) || 0;
    const faltaCd = COOLDOWN_ENTRE_SESSOES_MS - (Date.now() - ultimoFim);
    if (faltaCd > 0) {
        await deps.enviarSeguro(chatId, {
            text: `⏳ Aguarde *${Math.ceil(faltaCd / 1000)}s* para abrir um novo tribunal.`
        });
        return;
    }

    const partReal = norm(await deps.resolverJidReal(deps.sock, chatId, partId).catch(() => partId));
    const nomeCriador = await resolveNomeSeguro(deps, chatId, partReal, msg.pushName);

    const ctx = deps.extrairContextInfo(msg);
    const textoCitado = extrairTextoCitado(ctx);
    const mencaoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;

    const bruto = String(texto || '').trim().split(/\s+/).slice(1)
        .filter(p => !p.startsWith('@')).join(' ').trim();
    const motivo = (bruto || 'Vacilar com os Guri').slice(0, 120);

    const inscritos = new Map();
    inscritos.set(partReal, { id: partReal, nome: nomeCriador });

    if (mencaoRaw) {
        const alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, mencaoRaw).catch(() => mencaoRaw));
        if (alvoReal && alvoReal !== partReal) {
            const nomeAlvo = await resolveNomeSeguro(deps, chatId, alvoReal);
            inscritos.set(alvoReal, { id: alvoReal, nome: nomeAlvo });
        }
    }

    const sessao = {
        sessionId: `${Date.now()}_${crypto.randomInt(1000, 9999)}`,
        chatId,
        criadorId: partReal,
        fase: 'inscricao',
        motivo,
        prova: textoCitado,
        ultimaProva: textoCitado ? { autor: 'Autos', texto: textoCitado } : null,
        inscritos,
        juiz: null,
        promotor: null,
        reu: null,
        advogado: null,
        jornalista: null,
        testemunha: null,
        oficial: null,
        jurados: [],
        cartasPromotor: [],
        cartasAdvogado: [],
        cartasUsadasProm: new Set(),
        cartasUsadasAdv: new Set(),
        segredoTestemunha: '',
        testemunhaChamada: false,
        noticiasUsadas: 0,
        subornoUsado: false,
        protestoUsado: false,
        caladasUsadas: 0,
        temposUsados: 0,
        ultimoOficialEm: 0,
        placasPorUser: new Map(),
        silenciadosAte: new Map(),
        pombosAte: new Map(),
        bonusCulpado: 0,
        bonusInocente: 0,
        votos: new Map(),
        timer: null,
        timerAviso: null,
        fimAudienciaEm: 0,
        deps
    };

    tribunaisAtivos.set(chatId, sessao);

    const listaInic = [...inscritos.values()].map(p => p.nome).join(', ');
    const abertura = [
        '⚖️ *GUILTY AS GURI — INSCRIÇÕES ABERTAS (1 minuto)!*',
        '',
        `📋 *Acusação:* ${motivo}`,
        textoCitado ? `📎 *Prova anexada:* "${textoCitado}"` : null,
        `👥 *Inscritos (${inscritos.size}):* ${listaInic}`,
        '',
        '🎲 *Papéis sorteados na hora:* Juiz, Promotor, Réu, Advogado, Jornalista, Testemunha, Oficial de Justiça e Jurados!',
        '📩 _Cada jogador recebe suas cartas, segredo e comandos direto no PV!_',
        '',
        '👉 Mande **`!entrar`** nos próximos **60 segundos** para jogar!',
        `_(Mínimo 3 • ${nomeCriador} pode adiantar com \`!comecar\` ou cancelar com \`!cancelar\`)_`
    ].filter(Boolean).join('\n');

    await deps.enviarSeguro(chatId, { text: abertura });

    const sid = sessao.sessionId;
    sessao.timer = setTimeout(async () => {
        const atual = tribunaisAtivos.get(chatId);
        if (!atual || atual.sessionId !== sid || atual.fase !== 'inscricao') return;
        if (atual.inscritos.size < 3) {
            tribunaisAtivos.delete(chatId);
            await deps.enviarSeguro(chatId, {
                text: `⚖️ *Tribunal cancelado:* entraram apenas *${atual.inscritos.size}* pessoa(s) (mínimo 3).`
            });
            return;
        }
        sortearPapeis(atual);
        await iniciarAudiencia(chatId, atual);
    }, DURACAO_INSCRICAO_MS);
    if (sessao.timer.unref) sessao.timer.unref();
}

function sortearPapeis(sessao) {
    const s = embaralhar([...sessao.inscritos.values()]);
    sessao.juiz = s[0];
    sessao.promotor = s[1];
    sessao.reu = s[2];
    sessao.advogado = s[3] || null;
    sessao.jornalista = s[4] || null;
    sessao.testemunha = s[5] || null;
    sessao.oficial = s[6] || null;
    sessao.jurados = s.slice(7);
}

export async function processarPvTribunal(pvJid, partId, cmd, deps) {
    const tok = (cmd || '').trim().split(/\s+/)[0];
    if (!['!meupapel', '!meuscomandos', '!cartas'].includes(tok)) return false;

    const uNorm = norm(partId);
    for (const sessao of tribunaisAtivos.values()) {
        if (sessao.fase !== 'audiencia') continue;
        let papel = obterPapelUsuario(sessao, uNorm);
        if (!papel && deps.resolverUsuarioCompleto) {
            try {
                const { ids } = await deps.resolverUsuarioCompleto(uNorm, sessao.chatId);
                for (const id of ids) {
                    papel = obterPapelUsuario(sessao, id);
                    if (papel) break;
                }
            } catch (_) {}
        }
        if (papel) {
            await deps.sock.sendMessage(pvJid, { text: montarTextoPvPapel(sessao, papel) });
            return true;
        }
    }
    return false;
}

export async function processarComandoTribunal(msg, chatId, partId, cmd, texto, autorizado, deps) {
    const sessao = tribunaisAtivos.get(chatId);
    if (!sessao) return false;

    const cmdLimpo = (cmd || '').trim();
    const primeiroToken = cmdLimpo.split(/\s+/)[0];
    const comandosValidos = [
        '!entrar', '!comecar', '!iniciar', '!cancelar', '!encerrar',
        '!meupapel', '!meuscomandos', '!cartas', '!caso', '!placar',
        '!calar', '!descartar', '!chamar', '!tempo', '!martelo',
        '!carta', '!provar', '!protesto', '!subornar', '!noticia',
        '!bolinha', '!algemar', '!soltar', '!pombo',
        '!culpado', '!inocente', '!fuji', '!placa'
    ];
    if (!comandosValidos.includes(primeiroToken)) return false;

    const userReal = norm(await deps.resolverJidReal(deps.sock, chatId, partId).catch(() => partId));
    const nomeUser = await resolveNomeSeguro(deps, chatId, userReal, msg.pushName);
    const papel = obterPapelUsuario(sessao, userReal);

    // --- FASE INSCRICAO ---
    if (sessao.fase === 'inscricao') {
        if (primeiroToken === '!entrar') {
            if (sessao.inscritos.has(userReal)) {
                await deps.enviarSeguro(chatId, { text: `ℹ️ *${nomeUser}*, você já está inscrito (${sessao.inscritos.size} na sala).` });
                return true;
            }
            if (sessao.inscritos.size >= 20) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Sala lotada (máximo 20 jogadores).' });
                return true;
            }
            sessao.inscritos.set(userReal, { id: userReal, nome: nomeUser });
            await deps.enviarSeguro(chatId, { react: { text: '⚖️', key: msg.key } });
            return true;
        }

        if (primeiroToken === '!comecar' || primeiroToken === '!iniciar') {
            if (userReal !== sessao.criadorId && !autorizado) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Só quem abriu o tribunal (ou ADM) pode adiantar o início.' });
                return true;
            }
            if (sessao.inscritos.size < 3) {
                await deps.enviarSeguro(chatId, { text: `⚠️ Mínimo de *3* inscritos para sortear os papéis (atual: ${sessao.inscritos.size}).` });
                return true;
            }
            limparTimers(sessao);
            sortearPapeis(sessao);
            await iniciarAudiencia(chatId, sessao);
            return true;
        }

        if (primeiroToken === '!cancelar' || primeiroToken === '!encerrar') {
            if (userReal !== sessao.criadorId && !autorizado) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Só quem abriu (ou ADM) pode cancelar agora.' });
                return true;
            }
            limparTimers(sessao);
            tribunaisAtivos.delete(chatId);
            await deps.enviarSeguro(chatId, { text: '🚫 *Tribunal cancelado antes de começar.*' });
            return true;
        }
        return false;
    }

    // --- FASE AUDIENCIA LIVRE ---
    if (primeiroToken === '!meupapel' || primeiroToken === '!meuscomandos' || primeiroToken === '!cartas') {
        const okPv = await enviarPvSeguro(deps, chatId, userReal, montarTextoPvPapel(sessao, papel));
        if (okPv) {
            await deps.enviarSeguro(chatId, { react: { text: '📩', key: msg.key } });
        } else {
            await deps.enviarSeguro(chatId, { text: `⚠️ *${nomeUser}*, não consegui enviar no seu PV. Mande um "oi" no privado do bot e tente \`!meupapel\` lá!` });
        }
        return true;
    }

    if (primeiroToken === '!caso' || primeiroToken === '!placar') {
        const p = calcularPlacar(sessao);
        const rest = Math.max(0, Math.ceil((sessao.fimAudienciaEm - Date.now()) / 1000));
        await deps.enviarSeguro(chatId, {
            text: `⚖️ *PLACAR AO VIVO* (restam ~${rest}s)\n• 🔨 Culpado: *${p.culpado}* | 🛡️ Inocente: *${p.inocente}* | 🤡 Fuji: *${p.fuji}*\n• 👨‍⚖️ Juiz: *${sessao.juiz.nome}* | 🎯 Réu: *${sessao.reu.nome}*\n_(Use \`!meupapel\` para ver seus comandos no PV)_`
        });
        return true;
    }

    // Checa se usuario esta algemado, calado pelo Juiz ou transformado em Pombo (exceto comandos do Juiz / cancelar)
    const agora = Date.now();
    const naoEhJuizCmd = !['!calar', '!descartar', '!chamar', '!tempo', '!martelo', '!encerrar', '!cancelar'].includes(primeiroToken);
    if (naoEhJuizCmd && papel !== 'juiz') {
        const pomboAte = sessao.pombosAte.get(userReal) || 0;
        if (agora < pomboAte) {
            await deps.enviarSeguro(chatId, { text: `🐦 *${nomeUser}* tentou falar na corte, mas só saiu: _PRUUU PRUUU!_` });
            return true;
        }
        const silenciadoAte = sessao.silenciadosAte.get(userReal) || 0;
        if (agora < silenciadoAte) {
            await deps.enviarSeguro(chatId, { text: `🔨 Silêncio, *${nomeUser}*! Você está travado pelo tribunal por mais *${Math.ceil((silenciadoAte - agora) / 1000)}s*!` });
            return true;
        }
    }

    // --- JUIZ (manda em tudo, independente de ser ADM!) ---
    if (primeiroToken === '!encerrar' || primeiroToken === '!cancelar') {
        if (papel !== 'juiz' && !autorizado) {
            await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz *${sessao.juiz.nome}* (ou ADM) pode encerrar.` });
            return true;
        }
        limparTimers(sessao);
        tribunaisAtivos.delete(chatId);
        cooldownFim.set(chatId, Date.now());
        await deps.enviarSeguro(chatId, { text: `🔨 *Audiência encerrada por ${papel === 'juiz' ? `Juiz ${sessao.juiz.nome}` : 'Admin'}!*` });
        return true;
    }

    if (primeiroToken === '!tempo') {
        if (papel !== 'juiz') {
            await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz *${sessao.juiz.nome}* pode dar mais tempo!` });
            return true;
        }
        if (sessao.temposUsados >= 2) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Limite de 2 extensões de tempo atingido.' });
            return true;
        }
        sessao.temposUsados++;
        const novoRestante = Math.max(10000, sessao.fimAudienciaEm - Date.now()) + 120000;
        agendarFimAudiencia(chatId, sessao, novoRestante);
        await deps.enviarSeguro(chatId, { text: `⏱️ *Juiz ${sessao.juiz.nome} deu +2 minutos de audiência!*` });
        return true;
    }

    if (primeiroToken === '!calar') {
        if (papel !== 'juiz') {
            await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz *${sessao.juiz.nome}* pode dar martelada de silêncio!` });
            return true;
        }
        if (sessao.caladasUsadas >= 3) {
            await deps.enviarSeguro(chatId, { text: '⚠️ O Juiz já deu 3 marteladas de silêncio nesta sessão.' });
            return true;
        }
        const ctx = deps.extrairContextInfo(msg);
        const alvoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;
        if (!alvoRaw) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Use: `!calar @pessoa` ou responda a mensagem.' });
            return true;
        }
        const alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, alvoRaw).catch(() => alvoRaw));
        const nomeAlvo = await resolveNomeSeguro(deps, chatId, alvoReal);
        sessao.caladasUsadas++;
        sessao.silenciadosAte.set(alvoReal, Date.now() + 30000);
        await deps.enviarSeguro(chatId, { text: `🔨 *ORDEM NO TRIBUNAL!* Juiz *${sessao.juiz.nome}* deu uma martelada em *${nomeAlvo}* (ações travadas por 30s)!` });
        return true;
    }

    if (primeiroToken === '!descartar') {
        if (papel !== 'juiz') {
            await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz *${sessao.juiz.nome}* pode descartar provas!` });
            return true;
        }
        if (!sessao.ultimaProva) {
            await deps.enviarSeguro(chatId, { text: 'ℹ️ Nenhuma prova recente para jogar no lixo.' });
            return true;
        }
        const descartada = sessao.ultimaProva;
        sessao.ultimaProva = null;
        await deps.enviarSeguro(chatId, {
            text: `🗑️ *PROVA DESCARTADA!* Juiz *${sessao.juiz.nome}* jogou fora a prova de ${descartada.autor}: _"${descartada.texto}"_ — "Ridícula!"`
        });
        return true;
    }

    if (primeiroToken === '!chamar') {
        if (papel !== 'juiz') {
            await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz *${sessao.juiz.nome}* pode chamar a Testemunha!` });
            return true;
        }
        if (!sessao.testemunha) {
            await deps.enviarSeguro(chatId, { text: 'ℹ️ Não há Testemunha sorteada nesta sessão (precisa de 6+ jogadores).' });
            return true;
        }
        sessao.testemunhaChamada = true;
        await deps.enviarSeguro(chatId, {
            text: `🗣️ *TESTEMUNHA NO BANCO!* Juiz *${sessao.juiz.nome}* chamou *${sessao.testemunha.nome}* para depor!\n_Promotor e Advogado, interroguem ela agora no chat!_`
        });
        return true;
    }

    if (primeiroToken === '!martelo') {
        if (papel !== 'juiz') {
            await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz *${sessao.juiz.nome}* pode bater o martelo final!` });
            return true;
        }
        const arg = (cmdLimpo.split(/\s+/)[1] || '').toLowerCase();
        const p = calcularPlacar(sessao);
        let escolhido = p.vencedor === 'empate' ? 'inocente' : p.vencedor;
        if (arg === 'culpado' || arg === '1') escolhido = 'culpado';
        else if (arg === 'inocente' || arg === '2') escolhido = 'inocente';
        else if (arg === 'fuji' || arg === 'fujinuma' || arg === '3') escolhido = 'fuji';
        await finalizarSentenca(chatId, sessao, escolhido, false);
        return true;
    }

    // --- PROMOTOR & ADVOGADO ---
    if (primeiroToken === '!carta') {
        if (papel !== 'promotor' && papel !== 'advogado') {
            await deps.enviarSeguro(chatId, { text: 'ℹ️ Só o Promotor e o Advogado têm cartas de evidência.' });
            return true;
        }
        const idx = parseInt(cmdLimpo.split(/\s+/)[1], 10) - 1;
        const baralho = papel === 'promotor' ? sessao.cartasPromotor : sessao.cartasAdvogado;
        const usadas = papel === 'promotor' ? sessao.cartasUsadasProm : sessao.cartasUsadasAdv;
        if (isNaN(idx) || !baralho[idx]) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Use `!carta 1`, `!carta 2` ou `!carta 3` (veja suas cartas no PV com `!meupapel`).' });
            return true;
        }
        if (usadas.has(idx)) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Você já jogou a carta ${idx + 1}!` });
            return true;
        }
        usadas.add(idx);
        const cartaTxt = baralho[idx];
        sessao.ultimaProva = { autor: nomeUser, texto: cartaTxt };
        const titulo = papel === 'promotor' ? `⚔️ *PROVA DA ACUSAÇÃO (${nomeUser}):*` : `🛡️ *PROVA DA DEFESA (${nomeUser}):*`;
        await deps.enviarSeguro(chatId, { text: `${titulo}\n🃏 _"${cartaTxt}"_` });
        return true;
    }

    if (primeiroToken === '!provar') {
        if (papel !== 'promotor' && papel !== 'advogado') {
            await deps.enviarSeguro(chatId, { text: 'ℹ️ Só o Promotor e o Advogado podem anexar provas com `!provar`.' });
            return true;
        }
        const arg = String(texto || '').replace(/^!provar\s*/i, '').trim().slice(0, 260);
        if (!arg) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Escreva a prova! Ex: `!provar ele deu +4 no UNO sem dó`' });
            return true;
        }
        sessao.ultimaProva = { autor: nomeUser, texto: arg };
        const titulo = papel === 'promotor' ? `⚔️ *ACUSAÇÃO ANEXA PROVA (${nomeUser}):*` : `🛡️ *DEFESA ANEXA PROVA (${nomeUser}):*`;
        await deps.enviarSeguro(chatId, { text: `${titulo}\n📄 _"${arg}"_` });
        return true;
    }

    if (primeiroToken === '!protesto') {
        if (papel !== 'advogado') {
            await deps.enviarSeguro(chatId, { text: sessao.advogado ? `🛡️ Só o Advogado *${sessao.advogado.nome}* pode mandar \`!protesto\`!` : 'ℹ️ Não há Advogado nesta sessão.' });
            return true;
        }
        if (sessao.protestoUsado) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Você já usou `!protesto` neste julgamento!' });
            return true;
        }
        sessao.protestoUsado = true;
        await deps.enviarSeguro(chatId, { text: `📣 *PROTESTO!* Advogado *${nomeUser}* anulou *1 voto de Culpado*!` });
        return true;
    }

    // --- REU ---
    if (primeiroToken === '!subornar') {
        if (papel !== 'reu') {
            await deps.enviarSeguro(chatId, { text: `🎯 Só o Réu *${sessao.reu.nome}* pode tentar subornar o Juiz!` });
            return true;
        }
        if (sessao.subornoUsado) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Você já tentou subornar o Juiz neste julgamento!' });
            return true;
        }
        sessao.subornoUsado = true;
        if (crypto.randomInt(0, 2) === 1) {
            deps.alterarXpUsuario?.(sessao.reu.id, -15, sessao.reu.nome, deps.lerRanking);
            deps.alterarXpUsuario?.(sessao.juiz.id, 15, sessao.juiz.nome, deps.lerRanking);
            sessao.bonusInocente += 2;
            await deps.enviarSeguro(chatId, {
                text: `🤫 *PIX MISTERIOSO!* O Juiz *${sessao.juiz.nome}* aceitou 15 XP por baixo dos panos e somou *+2 votos* para Inocente!`
            });
        } else {
            sessao.bonusCulpado += 2;
            await deps.enviarSeguro(chatId, {
                text: `🚨 *SUBORNO EXPOSTO!* O Réu *${sessao.reu.nome}* tentou comprar o Juiz *${sessao.juiz.nome}* e levou *+2 votos de Culpado*!`
            });
        }
        return true;
    }

    // --- JORNALISTA ---
    if (primeiroToken === '!noticia') {
        if (papel !== 'jornalista') {
            await deps.enviarSeguro(chatId, { text: sessao.jornalista ? `📰 Só o Jornalista *${sessao.jornalista.nome}* pode publicar notícias!` : 'ℹ️ Não há Jornalista nesta sessão (precisa de 5+ jogadores).' });
            return true;
        }
        if (sessao.noticiasUsadas >= 3) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Você já publicou suas 3 notícias urgentes!' });
            return true;
        }
        const arg = String(texto || '').replace(/^!noticia\s*/i, '').trim().slice(0, 220);
        if (!arg) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Escreva a manchete! Ex: `!noticia Réu visto fugindo em Rondônia`' });
            return true;
        }
        sessao.noticiasUsadas++;
        sessao.ultimaProva = { autor: `Jornalista ${nomeUser}`, texto: arg };
        await deps.enviarSeguro(chatId, {
            text: `📺 *PLANTÃO URGENTE DOS GURI (${sessao.noticiasUsadas}/3)*\n🗞️ *MANCHETE:* "${arg}"\n_Por ${nomeUser} — Agora vale como prova nos autos!_`
        });
        return true;
    }

    // --- OFICIAL DE JUSTICA ---
    if (['!bolinha', '!algemar', '!soltar', '!pombo'].includes(primeiroToken)) {
        if (papel !== 'oficial') {
            await deps.enviarSeguro(chatId, { text: sessao.oficial ? `🐶 Só o Oficial de Justiça *${sessao.oficial.nome}* tem esse poder!` : 'ℹ️ Não há Oficial de Justiça nesta sessão (precisa de 7+ jogadores).' });
            return true;
        }
        const ctx = deps.extrairContextInfo(msg);
        const alvoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;
        if (!alvoRaw) {
            await deps.enviarSeguro(chatId, { text: `⚠️ Use: \`${primeiroToken} @pessoa\` ou responda a mensagem.` });
            return true;
        }
        const alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, alvoRaw).catch(() => alvoRaw));
        const nomeAlvo = await resolveNomeSeguro(deps, chatId, alvoReal);

        if (primeiroToken === '!bolinha') {
            if (agora - sessao.ultimoOficialEm < 12000) return true;
            sessao.ultimoOficialEm = agora;
            await deps.enviarSeguro(chatId, { text: `📄💥 *${nomeUser}* tacou uma bolinha de papel bem na testa de *${nomeAlvo}*!` });
            return true;
        }

        if (primeiroToken === '!soltar') {
            sessao.silenciadosAte.delete(alvoReal);
            sessao.pombosAte.delete(alvoReal);
            await deps.enviarSeguro(chatId, { text: `🔓 Oficial *${nomeUser}* soltou *${nomeAlvo}*!` });
            return true;
        }

        if (norm(sessao.juiz.id) === alvoReal) {
            await deps.enviarSeguro(chatId, { text: `🦅 *${nomeUser}* tentou usar \`${primeiroToken}\` no Juiz *${sessao.juiz.nome}* e levou uma martelada de volta!` });
            return true;
        }

        if (agora - sessao.ultimoOficialEm < 35000) {
            await deps.enviarSeguro(chatId, { text: `⏳ Oficial, espere *${Math.ceil((35000 - (agora - sessao.ultimoOficialEm)) / 1000)}s* para usar outra habilidade.` });
            return true;
        }
        sessao.ultimoOficialEm = agora;

        if (primeiroToken === '!algemar') {
            sessao.silenciadosAte.set(alvoReal, agora + 30000);
            await deps.enviarSeguro(chatId, { text: `⛓️ *ALGEMADO!* Oficial *${nomeUser}* algemou *${nomeAlvo}* por 30 segundos!` });
        } else if (primeiroToken === '!pombo') {
            sessao.pombosAte.set(alvoReal, agora + 30000);
            await deps.enviarSeguro(chatId, { text: `🪄🐦 *VIROU POMBO!* Oficial *${nomeUser}* transformou *${nomeAlvo}* em pombo por 30 segundos! _Pruuu pruuu!_` });
        }
        return true;
    }

    // --- JURI / GRUPO (AO VIVO) ---
    if (primeiroToken === '!placa') {
        const usadasPlaca = sessao.placasPorUser.get(userReal) || 0;
        if (usadasPlaca >= 2) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Você já levantou 2 plaquinhas neste julgamento!' });
            return true;
        }
        const frase = String(texto || '').replace(/^!placa\s*/i, '').trim().slice(0, 80);
        if (!frase) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Escreva a frase! Ex: `!placa solta o homem juiz`' });
            return true;
        }
        sessao.placasPorUser.set(userReal, usadasPlaca + 1);
        await deps.enviarSeguro(chatId, { text: `🪧 *PLACA DO JÚRI (${nomeUser}):* _"${frase}"_` });
        return true;
    }

    if (['!culpado', '!inocente', '!fuji'].includes(primeiroToken)) {
        const mapa = { '!culpado': 'culpado', '!inocente': 'inocente', '!fuji': 'fuji' };
        const opcao = mapa[primeiroToken];
        const peso = papel === 'jurado' ? 2 : 1;
        sessao.votos.set(userReal, { opcao, peso, nome: nomeUser });
        await deps.enviarSeguro(chatId, { react: { text: opcao === 'culpado' ? '🔨' : (opcao === 'inocente' ? '🛡️' : '🤡'), key: msg.key } });
        return true;
    }

    return false;
}
