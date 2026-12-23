import fs from 'fs';
import path from 'path';

const ARQUIVO_DB = path.resolve(process.cwd(), 'tribunal.json');

function carregarDB() {
  try {
    if (!fs.existsSync(ARQUIVO_DB)) {
      return { grupos: {}, ultimoGrupoUsuario: {} };
    }
    const raw = fs.readFileSync(ARQUIVO_DB, 'utf8');
    const data = JSON.parse(raw);
    return {
      grupos: data.grupos || {},
      ultimoGrupoUsuario: data.ultimoGrupoUsuario || {}
    };
  } catch {
    return { grupos: {}, ultimoGrupoUsuario: {} };
  }
}

function salvarDB(db) {
  try {
    fs.writeFileSync(ARQUIVO_DB, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.error('[TRIBUNAL] Erro ao salvar tribunal.json:', err.message);
  }
}

function criarEstadoInicial(hostJid) {
  return {
    ativo: true,
    host: hostJid,
    casoTitulo: 'Caso ainda não definido (use !caso Título | Descrição)',
    casoDescricao: '',
    fase: 'Preparação',
    juiz: null,
    promotores: [],
    advogados: [],
    reus: [],
    testemunhas: [],
    comAPalavra: null,
    filaFala: [],
    ordemFalaAtiva: false,
    calados: [],
    pombos: [],
    cartas: {},
    subornoPendente: null,
    nomes: {},
    avisoOrdemCooldown: {}
  };
}

export function extrairTextoMsg(msg) {
  const m = msg?.message;
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  ).trim();
}

export function getSenderJid(msg) {
  return msg?.key?.participant || msg?.key?.remoteJid || '';
}

function extrairAlvoJid(msg) {
  const m = msg?.message;
  if (!m) return null;
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    null;

  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;
  return null;
}

function tag(jid) {
  return `@${String(jid).split('@')[0]}`;
}

function nomePessoa(estado, jid) {
  return estado?.nomes?.[jid] || tag(jid);
}

function registrarNome(db, estado, msg) {
  const sender = getSenderJid(msg);
  if (!sender) return;
  if (msg.pushName) {
    estado.nomes[sender] = msg.pushName;
  }
  if (msg.key?.remoteJid?.endsWith('@g.us')) {
    db.ultimoGrupoUsuario[sender] = msg.key.remoteJid;
  }
}

function getCargoLabel(estado, jid) {
  if (!jid) return 'Membro';
  if (estado.juiz === jid) return '⚖️ Juiz';
  if (estado.promotores.includes(jid)) return '⚔️ Promotor';
  if (estado.advogados.includes(jid)) return '🛡️ Advogado';
  if (estado.reus.includes(jid)) return '⛓️ Réu';
  if (estado.testemunhas.includes(jid)) return '👁️ Testemunha';
  return '👥 Plateia';
}

function removerDeTodosCargos(estado, jid) {
  if (estado.juiz === jid) estado.juiz = null;
  estado.promotores = estado.promotores.filter((id) => id !== jid);
  estado.advogados = estado.advogados.filter((id) => id !== jid);
  estado.reus = estado.reus.filter((id) => id !== jid);
  estado.testemunhas = estado.testemunhas.filter((id) => id !== jid);
}

async function verificarPermissaoGrupo(sock, groupJid, senderJid) {
  try {
    const meta = await sock.groupMetadata(groupJid);
    const botId = sock.user?.id?.split(':')[0];
    let senderAdmin = false;
    let botAdmin = false;

    for (const p of meta.participants || []) {
      const isAdm = p.admin === 'admin' || p.admin === 'superadmin';
      if (!isAdm) continue;
      if (p.id === senderJid) senderAdmin = true;
      if (botId && p.id.startsWith(botId)) botAdmin = true;
    }
    return { senderAdmin, botAdmin };
  } catch {
    return { senderAdmin: false, botAdmin: false };
  }
}

function podeControlarMesa(estado, senderJid, isGroupAdmin) {
  return isGroupAdmin || estado.juiz === senderJid || estado.host === senderJid;
}

function podeJulgar(estado, senderJid, isGroupAdmin) {
  if (estado.juiz) return estado.juiz === senderJid;
  return isGroupAdmin || estado.host === senderJid;
}

function montarPainelMesa(estado) {
  const mencoes = [];
  const addM = (jid) => {
    if (jid && !mencoes.includes(jid)) mencoes.push(jid);
  };

  addM(estado.juiz);
  estado.promotores.forEach(addM);
  estado.advogados.forEach(addM);
  estado.reus.forEach(addM);
  estado.testemunhas.forEach(addM);
  addM(estado.comAPalavra);
  estado.filaFala.forEach(addM);
  estado.calados.forEach(addM);
  estado.pombos.forEach(addM);

  const fmtLista = (arr) => (arr.length ? arr.map(tag).join(', ') : '_Ninguém_');

  const texto = [
    `⚖️ *TRIBUNAL DOS GURI — MESA OFICIAL*`,
    ``,
    `📌 *Caso:* ${estado.casoTitulo}`,
    estado.casoDescricao ? `📝 *Detalhes:* ${estado.casoDescricao}` : null,
    `📍 *Fase atual:* ${estado.fase}`,
    ``,
    `👥 *QUEM É QUEM:*`,
    `• ⚖️ *Juiz:* ${estado.juiz ? tag(estado.juiz) : '_Não definido_'}`,
    `• ⚔️ *Promotor(es):* ${fmtLista(estado.promotores)}`,
    `• 🛡️ *Advogado(s):* ${fmtLista(estado.advogados)}`,
    `• ⛓️ *Réu(s):* ${fmtLista(estado.reus)}`,
    `• 👁️ *Testemunha(s):* ${fmtLista(estado.testemunhas)}`,
    ``,
    `🎙️ *ORGANIZAÇÃO DE FALA:*`,
    `• *Com a palavra agora:* ${
      estado.comAPalavra
        ? `${tag(estado.comAPalavra)} (${getCargoLabel(estado, estado.comAPalavra)})`
        : '_Debate livre / Ninguém definido_'
    }`,
    `• *Modo Ordem de Fala:* ${estado.ordemFalaAtiva ? '🔒 Restrito (só Juiz + vez)' : '🔓 Livre'}`,
    `• *Fila de fala:* ${
      estado.filaFala.length
        ? estado.filaFala.map((id, i) => `${i + 1}. ${tag(id)}`).join(' | ')
        : '_Vazia_'
    }`,
    ``,
    `🔇 *Silenciados (!calar):* ${fmtLista(estado.calados)}`,
    `🕊️ *Modo Pombo (!pombo):* ${fmtLista(estado.pombos)}`,
    estado.subornoPendente
      ? `💰 *Suborno pendente:* ${tag(estado.subornoPendente.de)} ofereceu "${estado.subornoPendente.oferta}" (aguardando Juiz)`
      : null
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { texto, mencoes };
}

function menuTribunal() {
  return [
    `⚖️ *COMANDOS DO TRIBUNAL (SEM TIMER)*`,
    ``,
    `*📋 Mesa & Caso:*`,
    `• \`!tribunal abrir\` — Abre um novo tribunal`,
    `• \`!tribunal encerrar\` — Fecha o tribunal atual`,
    `• \`!mesa\` (ou \`!tribunal status\`) — Mostra caso, cargos, vez e fila`,
    `• \`!caso Título | Descrição\` — Define o caso manualmente`,
    `• \`!fase Nome da Fase\` — Muda a fase (ex: !fase Acusação)`,
    `• \`!veredito Texto\` — Juiz encerra com a sentença`,
    ``,
    `*🎭 Quem é quem (marque @ ou responda a msg):*`,
    `• \`!juiz @\` | \`!promotor @\` | \`!advogado @\` | \`!reu @\` | \`!testemunha @\``,
    `• \`!removercargo @\` — Tira a pessoa do cargo`,
    ``,
    `*🎙️ Organização de Fala:*`,
    `• \`!pedirfala\` — Entra na fila para falar`,
    `• \`!vez @\` — Passa a palavra (ou só \`!vez\` pro próximo da fila)`,
    `• \`!livrefala\` — Limpa a vez atual`,
    `• \`!ordemfala on\` / \`off\` — Trava mensagens só pra quem tem a vez + Juiz`,
    ``,
    `*🃏 Cartas (antes ou durante o jogo — funciona no PV tbm!):*`,
    `• \`!criarcarta Título | Efeito\` — Cria carta na sua mão`,
    `• \`!criarcarta @ | Título | Efeito\` — Juiz/Host cria carta pra outro`,
    `• \`!minhascartas\` — Vê suas cartas (manda no PV)`,
    `• \`!usarcarta <número>\` — Usa uma carta na mesa`,
    `• \`!vercartas\` — Juiz vê quantas cartas cada um tem`,
    ``,
    `*⚡ Ações & Caos:*`,
    `• \`!bolinha @\` — Taca bolinha de papel em qualquer um`,
    `• \`!calar @\` / \`!descalar @\` — Apaga TODA msg da pessoa`,
    `• \`!pombo @\` / \`!despombo @\` — Apaga a msg e fala "pruuu pruuu" por ela`,
    `• \`!subornar <oferta>\` — Propõe suborno ao Juiz`,
    `• \`!aceitar\` / \`!recusar\` — Juiz decide se compra o suborno`
  ].join('\n');
}

export async function processarInterceptacaoTribunal(sock, msg) {
  if (!msg?.message || msg.key?.fromMe) return false;
  const groupJid = msg.key?.remoteJid;
  if (!groupJid || !groupJid.endsWith('@g.us')) return false;

  const db = carregarDB();
  const estado = db.grupos[groupJid];
  if (!estado || !estado.ativo) return false;

  const sender = getSenderJid(msg);
  if (!sender) return false;

  registrarNome(db, estado, msg);
  salvarDB(db);

  const texto = extrairTextoMsg(msg);

  if (estado.calados.includes(sender)) {
    try {
      await sock.sendMessage(groupJid, { delete: msg.key });
    } catch (e) {
      console.error('[TRIBUNAL] Falha ao apagar msg de calado:', e.message);
    }
    return true;
  }

  if (estado.pombos.includes(sender)) {
    try {
      await sock.sendMessage(groupJid, { delete: msg.key });
    } catch (e) {
      console.error('[TRIBUNAL] Falha ao apagar msg de pombo:', e.message);
    }
    const nome = nomePessoa(estado, sender);
    await sock.sendMessage(groupJid, {
      text: `🕊️ *${nome}* (${tag(sender)}): pruuu pruuu`,
      mentions: [sender]
    });
    return true;
  }

  if (
    estado.ordemFalaAtiva &&
    estado.comAPalavra &&
    sender !== estado.comAPalavra &&
    sender !== estado.juiz
  ) {
    const cmdLower = texto.toLowerCase();
    const excecoes = ['!pedirfala', '!mesa', '!tribunal', '!ordemfala', '!vez', '!livrefala'];
    const ehExcecao = excecoes.some((ex) => cmdLower.startsWith(ex));

    if (!ehExcecao) {
      try {
        await sock.sendMessage(groupJid, { delete: msg.key });
      } catch {}
      const agora = Date.now();
      const ultimoAviso = estado.avisoOrdemCooldown[sender] || 0;
      if (agora - ultimoAviso > 10000) {
        estado.avisoOrdemCooldown[sender] = agora;
        salvarDB(db);
        await sock.sendMessage(groupJid, {
          text: `🤫 ${tag(sender)}, agora quem fala é ${tag(estado.comAPalavra)} (${getCargoLabel(estado, estado.comAPalavra)}). Use \`!pedirfala\` para entrar na fila.`,
          mentions: [sender, estado.comAPalavra]
        });
      }
      return true;
    }
  }

  return false;
}

export async function handleTribunalCommand(sock, msg) {
  if (!msg?.message || msg.key?.fromMe) return false;

  const texto = extrairTextoMsg(msg);
  if (!texto.startsWith('!')) return false;

  const remoteJid = msg.key.remoteJid;
  const sender = getSenderJid(msg);
  const isGrupo = remoteJid.endsWith('@g.us');

  const partes = texto.trim().split(/\s+/);
  const cmd = partes[0].toLowerCase();
  const resto = texto.slice(partes[0].length).trim();

  const comandosTribunal = new Set([
    '!tribunal',
    '!abrirjulgamento',
    '!fechartribunal',
    '!mesa',
    '!elenco',
    '!caso',
    '!fase',
    '!juiz',
    '!promotor',
    '!advogado',
    '!reu',
    '!testemunha',
    '!removercargo',
    '!pedirfala',
    '!vez',
    '!livrefala',
    '!ordemfala',
    '!criarcarta',
    '!novacarta',
    '!minhascartas',
    '!usarcarta',
    '!vercartas',
    '!bolinha',
    '!calar',
    '!descalar',
    '!pombo',
    '!despombo',
    '!subornar',
    '!aceitar',
    '!aceitarsuborno',
    '!recusar',
    '!recusarsuborno',
    '!veredito'
  ]);

  if (!comandosTribunal.has(cmd)) return false;

  const db = carregarDB();

  if (!isGrupo) {
    const groupJidPV =
      db.ultimoGrupoUsuario[sender] ||
      Object.keys(db.grupos).find((g) => db.grupos[g]?.ativo);

    if (!groupJidPV || !db.grupos[groupJidPV]?.ativo) {
      await sock.sendMessage(remoteJid, {
        text: '⚖️ Não encontrei nenhum tribunal ativo vinculado a você no momento. Abra um no grupo com `!tribunal abrir`.'
      });
      return true;
    }

    const estado = db.grupos[groupJidPV];

    if (cmd === '!criarcarta' || cmd === '!novacarta') {
      const [tituloRaw, ...descParts] = resto.split('|');
      const titulo = (tituloRaw || '').trim();
      const descricao = descParts.join('|').trim();
      if (!titulo) {
        await sock.sendMessage(remoteJid, {
          text: '🃏 Use: `!criarcarta Nome da Carta | Descrição/efeito`'
        });
        return true;
      }
      if (!estado.cartas[sender]) estado.cartas[sender] = [];
      estado.cartas[sender].push({
        titulo,
        descricao: descricao || 'Sem descrição adicional.',
        criadaPor: sender
      });
      salvarDB(db);
      await sock.sendMessage(remoteJid, {
        text: `✅ Carta *${titulo}* criada em segredo na sua mão! (Total: ${estado.cartas[sender].length})`
      });
      return true;
    }

    if (cmd === '!minhascartas') {
      const mao = estado.cartas[sender] || [];
      if (!mao.length) {
        await sock.sendMessage(remoteJid, { text: '🃏 Você ainda não tem cartas neste tribunal.' });
        return true;
      }
      const lista = mao
        .map((c, i) => `*${i + 1}. ${c.titulo}*\n   _${c.descricao}_`)
        .join('\n\n');
      await sock.sendMessage(remoteJid, {
        text: `🃏 *SUAS CARTAS NO TRIBUNAL:*\n\n${lista}\n\nPara jogar no grupo, use \`!usarcarta <número>\`.`
      });
      return true;
    }

    await sock.sendMessage(remoteJid, {
      text: '⚖️ No PV você pode usar `!criarcarta Título | Efeito` e `!minhascartas` em segredo. Os outros comandos são no grupo!'
    });
    return true;
  }

  let estado = db.grupos[remoteJid];
  if (estado && msg.pushName) {
    estado.nomes[sender] = msg.pushName;
  }
  db.ultimoGrupoUsuario[sender] = remoteJid;

  const { senderAdmin, botAdmin } = await verificarPermissaoGrupo(sock, remoteJid, sender);
  const responder = (text, mentions = []) =>
    sock.sendMessage(remoteJid, { text, mentions }, { quoted: msg });

  if (cmd === '!bolinha') {
    const alvo = extrairAlvoJid(msg);
    if (!alvo) {
      await responder('📄 Marque alguém (`!bolinha @pessoa`) ou responda a mensagem de qualquer um para tacar a bolinha de papel!');
      return true;
    }
    const frases = [
      `📄💨 ${tag(sender)} amassou uma folha do processo e tacou uma bolinha de papel bem na testa de ${tag(alvo)}!`,
      `📄🎯 *PLOC!* ${tag(sender)} acertou uma bolinha de papel na orelha de ${tag(alvo)} no meio da audiência!`,
      `📄💨 ${tag(sender)} jogou uma bolinha de papel em ${tag(alvo)}, mas bateu no ventilador e foi parar na mesa!`,
      `📄💥 *HEADSHOT!* ${tag(sender)} lançou uma bolinha de papel molhada direto em ${tag(alvo)}!`
    ];
    const escolhida = frases[Math.floor(Math.random() * frases.length)];
    await sock.sendMessage(remoteJid, { text: escolhida, mentions: [sender, alvo] });
    return true;
  }

  if (cmd === '!tribunal' || cmd === '!abrirjulgamento' || cmd === '!fechartribunal') {
    const sub = cmd === '!abrirjulgamento'
      ? 'abrir'
      : cmd === '!fechartribunal'
      ? 'encerrar'
      : (partes[1] || '').toLowerCase();

    if (!sub || sub === 'ajuda' || sub === 'menu') {
      await responder(menuTribunal());
      return true;
    }

    if (sub === 'abrir' || sub === 'iniciar') {
      if (estado?.ativo) {
        await responder('⚖️ Já existe um tribunal aberto neste grupo! Use `!mesa` para ver ou `!tribunal encerrar` para fechar.');
        return true;
      }
      db.grupos[remoteJid] = criarEstadoInicial(sender);
      if (msg.pushName) db.grupos[remoteJid].nomes[sender] = msg.pushName;
      salvarDB(db);
      await responder(
        `⚖️ *TRIBUNAL ABERTO! (Sem limite de tempo)*\n\n` +
          `1️⃣ Defina o caso: \`!caso Título | Descrição\`\n` +
          `2️⃣ Escolha quem é quem: \`!juiz @\`, \`!promotor @\`, \`!advogado @\`, \`!reu @\`, \`!testemunha @\`\n` +
          `3️⃣ Façam suas cartas (no grupo ou no PV): \`!criarcarta Título | Efeito\`\n` +
          `4️⃣ Veja a mesa organizada a qualquer hora com \`!mesa\``
      );
      return true;
    }

    if (sub === 'encerrar' || sub === 'fechar') {
      if (!estado?.ativo) {
        await responder('⚖️ Não há nenhum tribunal aberto neste grupo.');
        return true;
      }
      if (!podeControlarMesa(estado, sender, senderAdmin)) {
        await responder('🚫 Apenas o Juiz, o Host ou um Admin do grupo pode encerrar o tribunal.');
        return true;
      }
      delete db.grupos[remoteJid];
      salvarDB(db);
      await responder('🔨 *Sessão encerrada!* O tribunal foi fechado.');
      return true;
    }

    if (sub === 'status') {
      if (!estado?.ativo) {
        await responder('⚖️ Nenhum tribunal aberto. Use `!tribunal abrir` para começar.');
        return true;
      }
      const { texto: painel, mencoes } = montarPainelMesa(estado);
      await sock.sendMessage(remoteJid, { text: painel, mentions: mencoes });
      return true;
    }

    await responder(menuTribunal());
    return true;
  }

  if (!estado || !estado.ativo) {
    await responder('⚖️ Nenhum tribunal ativo neste grupo. Use `!tribunal abrir` para iniciar!');
    return true;
  }

  if (cmd === '!mesa' || cmd === '!elenco') {
    const { texto: painel, mencoes } = montarPainelMesa(estado);
    await sock.sendMessage(remoteJid, { text: painel, mentions: mencoes });
    return true;
  }

  if (cmd === '!caso') {
    if (!resto) {
      await responder('📌 Use: `!caso Título do Caso | Descrição opcional`');
      return true;
    }
    const [tituloRaw, ...descParts] = resto.split('|');
    estado.casoTitulo = (tituloRaw || '').trim();
    estado.casoDescricao = descParts.join('|').trim();
    salvarDB(db);
    await responder(
      `📌 *Caso atualizado!*\n• *Título:* ${estado.casoTitulo}` +
        (estado.casoDescricao ? `\n• *Detalhes:* ${estado.casoDescricao}` : '')
    );
    return true;
  }

  if (cmd === '!fase') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode mudar a fase.');
      return true;
    }
    if (!resto) {
      await responder('📍 Use: `!fase <nome>` (ex: `!fase Acusação`, `!fase Defesa`, `!fase Julgamento`)');
      return true;
    }
    estado.fase = resto;
    salvarDB(db);
    await responder(`📍 *Nova fase do tribunal:* *${estado.fase}*`);
    return true;
  }

  if (['!juiz', '!promotor', '!advogado', '!reu', '!testemunha', '!removercargo'].includes(cmd)) {
    const alvo = extrairAlvoJid(msg);
    if (!alvo) {
      await responder(`🎭 Marque a pessoa (\`${cmd} @alguem\`) ou responda uma mensagem dela.`);
      return true;
    }

    removerDeTodosCargos(estado, alvo);

    if (cmd === '!removercargo') {
      salvarDB(db);
      await responder(`✅ ${tag(alvo)} foi removido(a) dos cargos e voltou para a plateia.`, [alvo]);
      return true;
    }

    const mapa = {
      '!juiz': ['⚖️ Juiz', () => (estado.juiz = alvo)],
      '!promotor': ['⚔️ Promotor(a)', () => estado.promotores.push(alvo)],
      '!advogado': ['🛡️ Advogado(a)', () => estado.advogados.push(alvo)],
      '!reu': ['⛓️ Réu', () => estado.reus.push(alvo)],
      '!testemunha': ['👁️ Testemunha', () => estado.testemunhas.push(alvo)]
    };

    const [nomeCargo, aplicar] = mapa[cmd];
    aplicar();
    salvarDB(db);
    await sock.sendMessage(remoteJid, {
      text: `🎭 *Cargo definido!* ${tag(alvo)} agora é *${nomeCargo}*.`,
      mentions: [alvo]
    });
    return true;
  }

  if (cmd === '!pedirfala') {
    if (!estado.filaFala.includes(sender)) {
      estado.filaFala.push(sender);
      salvarDB(db);
    }
    const pos = estado.filaFala.indexOf(sender) + 1;
    await sock.sendMessage(remoteJid, {
      text: `🙋 ${tag(sender)} (${getCargoLabel(estado, sender)}) entrou na fila de fala na posição *#${pos}*.`,
      mentions: [sender]
    });
    return true;
  }

  if (cmd === '!vez') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin organiza quem fala.');
      return true;
    }
    let alvo = extrairAlvoJid(msg);
    if (!alvo) {
      alvo = estado.filaFala.shift() || null;
    } else {
      estado.filaFala = estado.filaFala.filter((id) => id !== alvo);
    }

    if (!alvo) {
      await responder('🎙️ A fila de fala está vazia. Marque alguém (`!vez @pessoa`) ou aguarde `!pedirfala`.');
      return true;
    }

    estado.comAPalavra = alvo;
    salvarDB(db);
    await sock.sendMessage(remoteJid, {
      text:
        `🎙️ *COM A PALAVRA AGORA:*\n` +
        `👤 ${tag(alvo)}\n` +
        `🏷️ *Cargo:* ${getCargoLabel(estado, alvo)}`,
      mentions: [alvo]
    });
    return true;
  }

  if (cmd === '!livrefala') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode liberar a fala.');
      return true;
    }
    estado.comAPalavra = null;
    salvarDB(db);
    await responder('🔓 *Palavra liberada!* Ninguém específico está na vez agora.');
    return true;
  }

  if (cmd === '!ordemfala') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin altera a ordem de fala.');
      return true;
    }
    const arg = (partes[1] || '').toLowerCase();
    if (arg === 'on' || arg === 'ativar') estado.ordemFalaAtiva = true;
    else if (arg === 'off' || arg === 'desativar') estado.ordemFalaAtiva = false;
    else estado.ordemFalaAtiva = !estado.ordemFalaAtiva;

    salvarDB(db);
    await responder(
      estado.ordemFalaAtiva
        ? '🔒 *Modo Ordem de Fala ATIVADO!* Só o Juiz e quem estiver com `!vez` podem mandar mensagem (o bot apaga as outras).' +
            (!botAdmin ? '\n⚠️ _Atenção: dê admin ao bot para ele conseguir apagar mensagens._' : '')
        : '🔓 *Modo Ordem de Fala DESATIVADO!* Todos podem falar livremente (exceto quem estiver com `!calar` ou `!pombo`).'
    );
    return true;
  }

  if (cmd === '!calar' || cmd === '!descalar') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode usar esse comando.');
      return true;
    }
    const alvo = extrairAlvoJid(msg);
    if (!alvo) {
      await responder(`🔇 Marque alguém (\`${cmd} @pessoa\`) ou responda a mensagem dela.`);
      return true;
    }

    if (cmd === '!calar') {
      if (!estado.calados.includes(alvo)) estado.calados.push(alvo);
      salvarDB(db);
      await sock.sendMessage(remoteJid, {
        text:
          `🔇 *ORDEM DE SILÊNCIO!* ${tag(alvo)} foi calado(a). Qualquer mensagem enviada será apagada até \`!descalar\`.` +
          (!botAdmin ? '\n⚠️ _O bot precisa ser Admin do grupo para apagar mensagens!_' : ''),
        mentions: [alvo]
      });
    } else {
      estado.calados = estado.calados.filter((id) => id !== alvo);
      salvarDB(db);
      await sock.sendMessage(remoteJid, {
        text: `🔊 ${tag(alvo)} teve a voz devolvida!`,
        mentions: [alvo]
      });
    }
    return true;
  }

  if (cmd === '!pombo' || cmd === '!despombo') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode usar esse comando.');
      return true;
    }
    const alvo = extrairAlvoJid(msg);
    if (!alvo) {
      await responder(`🕊️ Marque alguém (\`${cmd} @pessoa\`) ou responda a mensagem dela.`);
      return true;
    }

    if (cmd === '!pombo') {
      if (!estado.pombos.includes(alvo)) estado.pombos.push(alvo);
      salvarDB(db);
      await sock.sendMessage(remoteJid, {
        text:
          `🕊️ *PRUUU PRUUU!* ${tag(alvo)} virou um pombo! Tudo que mandar será apagado e virará "pruuu pruuu".` +
          (!botAdmin ? '\n⚠️ _O bot precisa ser Admin do grupo para apagar a mensagem original!_' : ''),
        mentions: [alvo]
      });
    } else {
      estado.pombos = estado.pombos.filter((id) => id !== alvo);
      salvarDB(db);
      await sock.sendMessage(remoteJid, {
        text: `🧑 ${tag(alvo)} voltou a ser humano!`,
        mentions: [alvo]
      });
    }
    return true;
  }

  if (cmd === '!subornar') {
    if (!estado.juiz) {
      await responder('⚖️ Ainda não há um `!juiz` definido para receber o suborno!');
      return true;
    }
    if (sender === estado.juiz) {
      await responder('⚖️ Você é o Juiz! Não dá pra subornar a si mesmo.');
      return true;
    }
    const oferta = resto.replace(/@\d+/g, '').trim();
    if (!oferta) {
      await responder('💰 Escreva o que está oferecendo: `!subornar R$ 500 no pix e um cafezinho`');
      return true;
    }
    estado.subornoPendente = { de: sender, oferta };
    salvarDB(db);
    await sock.sendMessage(remoteJid, {
      text:
        `💼 *PROPOSTA DE SUBORNO NA MESA!*\n` +
        `• *De:* ${tag(sender)} (${getCargoLabel(estado, sender)})\n` +
        `• *Para:* ${tag(estado.juiz)} (⚖️ Juiz)\n` +
        `• *Oferta:* "${oferta}"\n\n` +
        `⚖️ ${tag(estado.juiz)}, você escolhe: mande \`!aceitar\` ou \`!recusar\`.`,
      mentions: [sender, estado.juiz]
    });
    return true;
  }

  if (['!aceitar', '!aceitarsuborno', '!recusar', '!recusarsuborno'].includes(cmd)) {
    if (!podeJulgar(estado, sender, senderAdmin)) {
      await responder('🚫 Quem decide se compra ou não o suborno é somente o *Juiz*!');
      return true;
    }
    if (!estado.subornoPendente) {
      await responder('💼 Não há nenhum suborno pendente no momento.');
      return true;
    }
    const { de, oferta } = estado.subornoPendente;
    estado.subornoPendente = null;
    salvarDB(db);

    if (cmd.startsWith('!aceitar')) {
      await sock.sendMessage(remoteJid, {
        text: `🤑 *SUBORNO ACEITO!* O Juiz ${tag(sender)} comprou a proposta de ${tag(de)} ("${oferta}")!`,
        mentions: [sender, de]
      });
    } else {
      await sock.sendMessage(remoteJid, {
        text: `⚖️ *SUBORNO RECUSADO!* O Juiz ${tag(sender)} rejeitou a tentativa de ${tag(de)} ("${oferta}")!`,
        mentions: [sender, de]
      });
    }
    return true;
  }

  if (cmd === '!criarcarta' || cmd === '!novacarta') {
    const alvo = extrairAlvoJid(msg);
    let dono = sender;
    let textoCarta = resto;

    if (alvo && podeControlarMesa(estado, sender, senderAdmin)) {
      dono = alvo;
      textoCarta = textoCarta.replace(/@\d+/g, '').replace(/^\s*\|/, '').trim();
    }

    const [tituloRaw, ...descParts] = textoCarta.split('|');
    const titulo = (tituloRaw || '').trim();
    const descricao = descParts.join('|').trim();

    if (!titulo) {
      await responder(
        '🃏 Use: `!criarcarta Título | Efeito` (ou no PV do bot pra ninguém ver!).\n' +
          'Juiz/Host também pode dar pra outro: `!criarcarta @pessoa | Título | Efeito`'
      );
      return true;
    }

    if (!estado.cartas[dono]) estado.cartas[dono] = [];
    estado.cartas[dono].push({
      titulo,
      descricao: descricao || 'Sem descrição adicional.',
      criadaPor: sender
    });
    salvarDB(db);

    let apagou = false;
    if (botAdmin) {
      try {
        await sock.sendMessage(remoteJid, { delete: msg.key });
        apagou = true;
      } catch {}
    }

    await sock.sendMessage(remoteJid, {
      text:
        `🃏 Carta registrada na mão de ${tag(dono)}! (Total: ${estado.cartas[dono].length})` +
        (apagou ? ' _[msg apagada por sigilo]_' : ''),
      mentions: [dono]
    });
    return true;
  }

  if (cmd === '!minhascartas') {
    const mao = estado.cartas[sender] || [];
    if (!mao.length) {
      await responder('🃏 Você ainda não tem cartas. Crie com `!criarcarta Título | Efeito`.');
      return true;
    }
    const lista = mao
      .map((c, i) => `*${i + 1}. ${c.titulo}*\n   _${c.descricao}_`)
      .join('\n\n');

    try {
      await sock.sendMessage(sender, {
        text: `🃏 *SUAS CARTAS NO TRIBUNAL:*\n\n${lista}\n\nJogue no grupo usando \`!usarcarta <número>\`.`
      });
      await responder('📩 Enviei suas cartas no seu PV para ninguém colar!');
    } catch {
      await responder(`🃏 *SUAS CARTAS:*\n\n${lista}`);
    }
    return true;
  }

  if (cmd === '!vercartas') {
    if (!podeControlarMesa(estado, sender, senderAdmin)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin vê a contagem geral de cartas.');
      return true;
    }
    const entradas = Object.entries(estado.cartas).filter(([, arr]) => arr.length > 0);
    if (!entradas.length) {
      await responder('🃏 Ninguém criou cartas ainda.');
      return true;
    }
    const mencoes = entradas.map(([jid]) => jid);
    const resumo = entradas
      .map(([jid, arr]) => `• ${tag(jid)} (${getCargoLabel(estado, jid)}): *${arr.length}* carta(s)`)
      .join('\n');
    await sock.sendMessage(remoteJid, {
      text: `🃏 *CARTAS NAS MÃOS DOS JOGADORES:*\n\n${resumo}`,
      mentions: mencoes
    });
    return true;
  }

  if (cmd === '!usarcarta') {
    const mao = estado.cartas[sender] || [];
    const idx = parseInt(partes[1], 10) - 1;
    if (!mao.length) {
      await responder('🃏 Você não tem cartas na mão!');
      return true;
    }
    if (Number.isNaN(idx) || idx < 0 || idx >= mao.length) {
      await responder(`🃏 Informe o número da carta (1 a ${mao.length}). Use \`!minhascartas\` para conferir.`);
      return true;
    }
    const [carta] = mao.splice(idx, 1);
    salvarDB(db);
    await sock.sendMessage(remoteJid, {
      text:
        `🃏 *CARTA JOGADA NA MESA!*\n` +
        `👤 *Por:* ${tag(sender)} (${getCargoLabel(estado, sender)})\n` +
        `📛 *Carta:* *${carta.titulo}*\n` +
        `📜 *Efeito:* ${carta.descricao}`,
      mentions: [sender]
    });
    return true;
  }

  if (cmd === '!veredito') {
    if (!podeJulgar(estado, sender, senderAdmin)) {
      await responder('🚫 Somente o Juiz pode proferir o veredito!');
      return true;
    }
    if (!resto) {
      await responder('🔨 Escreva a sentença: `!veredito Culpado! Pena: pagar um açaí pro grupo`');
      return true;
    }
    const tituloCaso = estado.casoTitulo;
    delete db.grupos[remoteJid];
    salvarDB(db);
    await sock.sendMessage(remoteJid, {
      text:
        `🔨 *VEREDITO FINAL PROFERIDO!*\n\n` +
        `📌 *Caso:* ${tituloCaso}\n` +
        `⚖️ *Juiz:* ${tag(sender)}\n` +
        `📜 *Sentença:* ${resto}\n\n` +
        `_Tribunal encerrado._`,
      mentions: [sender]
    });
    return true;
  }

  return false;
}
