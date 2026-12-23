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
    inscritos: [],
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

function garantirCamposEstado(estado) {
  if (!Array.isArray(estado.promotores)) estado.promotores = [];
  if (!Array.isArray(estado.advogados)) estado.advogados = [];
  if (!Array.isArray(estado.reus)) estado.reus = [];
  if (!Array.isArray(estado.testemunhas)) estado.testemunhas = [];
  if (!Array.isArray(estado.inscritos)) estado.inscritos = [];
  if (!Array.isArray(estado.filaFala)) estado.filaFala = [];
  if (!Array.isArray(estado.calados)) estado.calados = [];
  if (!Array.isArray(estado.pombos)) estado.pombos = [];
  if (!estado.cartas || typeof estado.cartas !== 'object') estado.cartas = {};
  if (!estado.nomes || typeof estado.nomes !== 'object') estado.nomes = {};
  if (!estado.avisoOrdemCooldown || typeof estado.avisoOrdemCooldown !== 'object') {
    estado.avisoOrdemCooldown = {};
  }
}

function embaralhar(lista) {
  const arr = [...lista];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function extrairCtx(msg, d) {
  if (typeof d?.extrairContextInfo === 'function') {
    const c = d.extrairContextInfo(msg);
    if (c) return c;
  }
  const m = msg?.message;
  if (!m) return null;
  return (
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.stickerMessage?.contextInfo ||
    m.audioMessage?.contextInfo ||
    m.documentMessage?.contextInfo ||
    null
  );
}

function tag(jid) {
  return `@${String(jid || '').split('@')[0].split(':')[0]}`;
}

function limparJidBasico(jid) {
  if (!jid) return '';
  return String(jid).replace(/:\d+@/, '@');
}

async function obterMapaGrupo(sock, chatId) {
  try {
    const meta = await sock.groupMetadata(chatId);
    const botNum = sock.user?.id?.split(':')[0]?.split('@')[0];
    let botAdmin = false;
    const admins = new Set();
    const aliasParaCanonico = new Map();
    const canonicoParaAliases = new Map();

    for (const p of meta.participants || []) {
      const canon = limparJidBasico(p.phoneNumber || p.id);
      const lista = [p.id, p.lid, p.phoneNumber, canon].filter(Boolean).map(limparJidBasico);
      for (const a of lista) {
        aliasParaCanonico.set(a, canon);
      }
      canonicoParaAliases.set(canon, [...new Set(lista)]);

      const isAdm = p.admin === 'admin' || p.admin === 'superadmin';
      if (isAdm) {
        for (const a of lista) admins.add(a);
        if (botNum && lista.some((a) => a.startsWith(`${botNum}@`))) {
          botAdmin = true;
        }
      }
    }

    return { botAdmin, admins, aliasParaCanonico, canonicoParaAliases };
  } catch {
    return {
      botAdmin: false,
      admins: new Set(),
      aliasParaCanonico: new Map(),
      canonicoParaAliases: new Map()
    };
  }
}

function resolverCanonico(jid, mapa) {
  const limpo = limparJidBasico(jid);
  if (!limpo) return '';
  return mapa.aliasParaCanonico.get(limpo) || limpo;
}

function coletarIdsRemetente(msg, participanteId, mapa) {
  const brutos = [participanteId, msg?.key?.participant, msg?.key?.participantAlt]
    .filter(Boolean)
    .map(limparJidBasico);
  const conjunto = new Set();
  for (const b of brutos) {
    conjunto.add(b);
    const canon = resolverCanonico(b, mapa);
    conjunto.add(canon);
    for (const al of mapa.canonicoParaAliases.get(canon) || []) {
      conjunto.add(al);
    }
  }
  return conjunto;
}

function usuarioNaLista(lista, idsSet, mapa) {
  if (!Array.isArray(lista) || !lista.length) return false;
  for (const item of lista) {
    const c = resolverCanonico(item, mapa);
    if (idsSet.has(limparJidBasico(item)) || idsSet.has(c)) return true;
  }
  return false;
}

function extrairAlvo(msg, d, mapa, apenasMencao = false) {
  const ctx = extrairCtx(msg, d);
  if (!ctx) return null;
  if (ctx.mentionedJid?.length) {
    return resolverCanonico(ctx.mentionedJid[0], mapa);
  }
  if (!apenasMencao && ctx.participant) {
    return resolverCanonico(ctx.participant, mapa);
  }
  return null;
}

function nomePessoa(estado, jid, d) {
  if (estado?.nomes?.[jid]) return estado.nomes[jid];
  if (typeof d?.obterNomeUsuario === 'function') {
    const n = d.obterNomeUsuario(jid);
    if (n) return n;
  }
  return tag(jid);
}

function registrarNome(db, estado, msg, canonico, chatId, d) {
  if (!canonico) return;
  const nome = msg?.pushName || d?.obterNomeUsuario?.(canonico);
  if (nome) estado.nomes[canonico] = nome;
  if (chatId?.endsWith('@g.us')) {
    db.ultimoGrupoUsuario[canonico] = chatId;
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

function coletarComCargo(estado) {
  const set = new Set();
  if (estado.juiz) set.add(estado.juiz);
  estado.promotores.forEach((id) => set.add(id));
  estado.advogados.forEach((id) => set.add(id));
  estado.reus.forEach((id) => set.add(id));
  estado.testemunhas.forEach((id) => set.add(id));
  return set;
}

function podeControlarMesa(estado, idsSet, isGroupAdmin, mapa) {
  if (isGroupAdmin) return true;
  if (estado.juiz && (idsSet.has(estado.juiz) || idsSet.has(resolverCanonico(estado.juiz, mapa)))) return true;
  if (estado.host && (idsSet.has(estado.host) || idsSet.has(resolverCanonico(estado.host, mapa)))) return true;
  return false;
}

function podeJulgar(estado, idsSet, isGroupAdmin, mapa) {
  if (estado.juiz) {
    return idsSet.has(estado.juiz) || idsSet.has(resolverCanonico(estado.juiz, mapa));
  }
  return podeControlarMesa(estado, idsSet, isGroupAdmin, mapa);
}

function montarPainelMesa(estado) {
  garantirCamposEstado(estado);
  const mencoes = [];
  const addM = (jid) => {
    if (jid && !mencoes.includes(jid)) mencoes.push(jid);
  };

  addM(estado.juiz);
  estado.promotores.forEach(addM);
  estado.advogados.forEach(addM);
  estado.reus.forEach(addM);
  estado.testemunhas.forEach(addM);
  estado.inscritos.forEach(addM);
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
    `• 🎟️ *Inscritos (!entrar) [${estado.inscritos.length}]:* ${fmtLista(estado.inscritos)}`,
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
    `• \`!tribunal abrir\` — Abre a mesa em Preparação`,
    `• \`!comecar\` (ou \`!tribunal comecar\`) — Inicia a audiência e mostra o painel`,
    `• \`!tribunal encerrar\` — Fecha o tribunal atual`,
    `• \`!mesa\` (ou \`!tribunal status\`) — Mostra caso, cargos, vez e fila`,
    `• \`!caso Título | Descrição\` — Define o caso manualmente`,
    `• \`!fase Nome da Fase\` — Muda a fase (ex: !fase Acusação)`,
    `• \`!veredito Texto\` — Juiz encerra com a sentença`,
    ``,
    `*🎭 Quem é quem (manual ou randomizado):*`,
    `• \`!entrar\` / \`!sair\` — Entra ou sai da lista de participantes`,
    `• \`!randomizar\` — Sorteia só quem deu \`!entrar\` e está sem cargo (o resto)`,
    `• \`!randomizar todos\` — Limpa tudo e sorteia todos do \`!entrar\` do zero`,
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

async function verificarBloqueioMensagem(sock, msg, chatId, senderCanon, idsSet, mapa, estado, db, texto, d) {
  if (!estado || !estado.ativo || msg?.key?.fromMe) return false;
  garantirCamposEstado(estado);

  if (usuarioNaLista(estado.calados, idsSet, mapa)) {
    try {
      await sock.sendMessage(chatId, { delete: msg.key });
    } catch (e) {
      console.error('[TRIBUNAL] Falha ao apagar msg de calado:', e.message);
    }
    return true;
  }

  if (usuarioNaLista(estado.pombos, idsSet, mapa)) {
    try {
      await sock.sendMessage(chatId, { delete: msg.key });
    } catch (e) {
      console.error('[TRIBUNAL] Falha ao apagar msg de pombo:', e.message);
    }
    const nome = nomePessoa(estado, senderCanon, d);
    await sock.sendMessage(chatId, {
      text: `🕊️ *${nome}* (${tag(senderCanon)}): pruuu pruuu`,
      mentions: [senderCanon]
    });
    return true;
  }

  if (
    estado.ordemFalaAtiva &&
    estado.comAPalavra &&
    !idsSet.has(estado.comAPalavra) &&
    !idsSet.has(resolverCanonico(estado.comAPalavra, mapa)) &&
    (!estado.juiz || (!idsSet.has(estado.juiz) && !idsSet.has(resolverCanonico(estado.juiz, mapa))))
  ) {
    const cmdLower = String(texto || '').trim().toLowerCase();
    const excecoes = ['!pedirfala', '!mesa', '!tribunal', '!ordemfala', '!vez', '!livrefala'];
    if (!excecoes.some((ex) => cmdLower.startsWith(ex))) {
      try {
        await sock.sendMessage(chatId, { delete: msg.key });
      } catch {}
      const agora = Date.now();
      const ultimoAviso = estado.avisoOrdemCooldown[senderCanon] || 0;
      if (agora - ultimoAviso > 10000) {
        estado.avisoOrdemCooldown[senderCanon] = agora;
        salvarDB(db);
        await sock.sendMessage(chatId, {
          text: `🤫 ${tag(senderCanon)}, agora quem fala é ${tag(estado.comAPalavra)} (${getCargoLabel(estado, estado.comAPalavra)}). Use \`!pedirfala\` para entrar na fila.`,
          mentions: [senderCanon, estado.comAPalavra]
        });
      }
      return true;
    }
  }

  return false;
}

async function iniciarAudiencia(sock, chatId, msg, estado, db, idsSet, isGroupAdmin, mapa) {
  if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
    await sock.sendMessage(
      chatId,
      { text: '🚫 Apenas o Juiz, o Host ou um Admin do grupo pode começar o julgamento.' },
      { quoted: msg }
    );
    return;
  }

  estado.fase = 'Audiência em andamento';
  salvarDB(db);
  const { texto: painel, mencoes } = montarPainelMesa(estado);
  await sock.sendMessage(chatId, {
    text: `🔨 *O JULGAMENTO COMEÇOU! (Sem limite de tempo)*\n\n${painel}`,
    mentions: mencoes
  });
}

async function executarRandomizacao(sock, chatId, msg, estado, db, idsSet, isGroupAdmin, mapa, modoArg) {
  garantirCamposEstado(estado);
  if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
    await sock.sendMessage(
      chatId,
      { text: '🚫 Apenas o Juiz, o Host ou um Admin pode randomizar os cargos.' },
      { quoted: msg }
    );
    return;
  }

  const modo = String(modoArg || '').trim().toLowerCase();
  const modoTodos = ['todos', 'tudo', 'geral', 'all'].includes(modo);

  if (!estado.inscritos.length) {
    await sock.sendMessage(
      chatId,
      { text: '🎟️ Ninguém deu `!entrar` ainda! Peça para o pessoal mandar `!entrar` antes de randomizar.' },
      { quoted: msg }
    );
    return;
  }

  let pool = [];
  if (modoTodos) {
    estado.juiz = null;
    estado.promotores = [];
    estado.advogados = [];
    estado.reus = [];
    estado.testemunhas = [];
    pool = embaralhar(estado.inscritos);
  } else {
    const comCargo = coletarComCargo(estado);
    pool = embaralhar(estado.inscritos.filter((id) => !comCargo.has(id)));
    if (!pool.length) {
      await sock.sendMessage(
        chatId,
        { text: '✅ Todos que deram `!entrar` já têm cargo! Se quiser limpar tudo e sortear do zero, use `!randomizar todos`.' },
        { quoted: msg }
      );
      return;
    }
  }

  if (!estado.juiz && pool.length) estado.juiz = pool.shift();
  if (!estado.reus.length && pool.length) estado.reus.push(pool.shift());
  if (!estado.promotores.length && pool.length) estado.promotores.push(pool.shift());
  if (!estado.advogados.length && pool.length) estado.advogados.push(pool.shift());
  while (pool.length) {
    estado.testemunhas.push(pool.shift());
  }

  salvarDB(db);
  const { texto: painel, mencoes } = montarPainelMesa(estado);
  await sock.sendMessage(chatId, {
    text: `🎲 *CARGOS RANDOMIZADOS (${modoTodos ? 'TODOS OS INSCRITOS' : 'O RESTO DOS INSCRITOS'})!*\n\n${painel}`,
    mentions: mencoes
  });
}

/**
 * Chamado pelo index.js quando cmd começa com !tribunal
 */
export async function executarTribunal(msg, chatId, participanteId, texto, d) {
  const { sock } = d;
  const db = carregarDB();
  const mapa = await obterMapaGrupo(sock, chatId);
  const senderCanon = resolverCanonico(participanteId, mapa);
  const idsSet = coletarIdsRemetente(msg, participanteId, mapa);
  const isGroupAdmin = [...idsSet].some((id) => mapa.admins.has(id));

  let estado = db.grupos[chatId];
  if (estado?.ativo) {
    garantirCamposEstado(estado);
    registrarNome(db, estado, msg, senderCanon, chatId, d);
    if (await verificarBloqueioMensagem(sock, msg, chatId, senderCanon, idsSet, mapa, estado, db, texto, d)) {
      salvarDB(db);
      return;
    }
  }

  const partes = String(texto || '').trim().split(/\s+/);
  const sub = (partes[1] || '').toLowerCase();
  const sub2 = (partes[2] || '').toLowerCase();
  const responder = (text, mentions = []) =>
    sock.sendMessage(chatId, { text, mentions }, { quoted: msg });

  if (!sub || sub === 'ajuda' || sub === 'menu') {
    await responder(menuTribunal());
    return;
  }

  if (sub === 'abrir' || sub === 'iniciar') {
    if (estado?.ativo) {
      await responder('⚖️ Já existe um tribunal aberto neste grupo! Use `!entrar` para participar, `!comecar` para iniciar a audiência, `!mesa` para ver ou `!tribunal encerrar` para fechar.');
      return;
    }
    estado = criarEstadoInicial(senderCanon);
    registrarNome(db, estado, msg, senderCanon, chatId, d);
    db.grupos[chatId] = estado;
    salvarDB(db);
    await responder(
      `⚖️ *TRIBUNAL ABERTO! (Sem limite de tempo)*\n\n` +
        `1️⃣ Defina o caso: \`!caso Título | Descrição\`\n` +
        `2️⃣ Quem quiser jogar manda \`!entrar\` (depois use \`!randomizar\` pro resto ou \`!randomizar todos\`), ou escolham direto com \`!juiz @\`, \`!promotor @\`, \`!advogado @\`, \`!reu @\`, \`!testemunha @\`\n` +
        `3️⃣ Façam suas cartas (no grupo ou no PV): \`!criarcarta Título | Efeito\`\n` +
        `4️⃣ Quando estiverem prontos, mandem \`!comecar\` (ou \`!tribunal comecar\`)!`
    );
    return;
  }

  if (sub === 'comecar' || sub === 'começar') {
    if (!estado?.ativo) {
      estado = criarEstadoInicial(senderCanon);
      registrarNome(db, estado, msg, senderCanon, chatId, d);
      db.grupos[chatId] = estado;
      salvarDB(db);
      await responder(
        `⚖️ *TRIBUNAL ABERTO! (Sem limite de tempo)*\n\n` +
          `1️⃣ Defina o caso: \`!caso Título | Descrição\`\n` +
          `2️⃣ Quem quiser jogar manda \`!entrar\` (depois \`!randomizar\` ou \`!randomizar todos\`), ou escolham na mão (\`!juiz @\`, etc.)\n` +
          `3️⃣ Façam suas cartas: \`!criarcarta Título | Efeito\`\n` +
          `4️⃣ Quando montarem tudo, mandem \`!comecar\` de novo para iniciar a audiência!`
      );
      return;
    }
    await iniciarAudiencia(sock, chatId, msg, estado, db, idsSet, isGroupAdmin, mapa);
    return;
  }

  if (sub === 'entrar') {
    if (!estado?.ativo) {
      await responder('⚖️ Nenhum tribunal aberto. Use `!tribunal abrir` para começar.');
      return;
    }
    if (!estado.inscritos.includes(senderCanon)) {
      estado.inscritos.push(senderCanon);
      salvarDB(db);
    }
    await sock.sendMessage(chatId, {
      text: `🎟️ ${tag(senderCanon)} entrou no Tribunal! (Total de inscritos: *${estado.inscritos.length}*)`,
      mentions: [senderCanon]
    });
    return;
  }

  if (sub === 'sair') {
    if (!estado?.ativo) {
      await responder('⚖️ Nenhum tribunal aberto neste grupo.');
      return;
    }
    estado.inscritos = estado.inscritos.filter((id) => id !== senderCanon);
    salvarDB(db);
    await sock.sendMessage(chatId, {
      text: `🚪 ${tag(senderCanon)} saiu da lista de inscritos do Tribunal.`,
      mentions: [senderCanon]
    });
    return;
  }

  if (sub === 'randomizar' || sub === 'sortear') {
    if (!estado?.ativo) {
      await responder('⚖️ Nenhum tribunal aberto. Use `!tribunal abrir` para começar.');
      return;
    }
    await executarRandomizacao(sock, chatId, msg, estado, db, idsSet, isGroupAdmin, mapa, sub2);
    return;
  }

  if (sub === 'encerrar' || sub === 'fechar') {
    if (!estado?.ativo) {
      await responder('⚖️ Não há nenhum tribunal aberto neste grupo.');
      return;
    }
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
      await responder('🚫 Apenas o Juiz, o Host ou um Admin do grupo pode encerrar o tribunal.');
      return;
    }
    delete db.grupos[chatId];
    salvarDB(db);
    await responder('🔨 *Sessão encerrada!* O tribunal foi fechado.');
    return;
  }

  if (sub === 'status' || sub === 'mesa') {
    if (!estado?.ativo) {
      await responder('⚖️ Nenhum tribunal aberto. Use `!tribunal abrir` para começar.');
      return;
    }
    const { texto: painel, mencoes } = montarPainelMesa(estado);
    await sock.sendMessage(chatId, { text: painel, mentions: mencoes });
    return;
  }

  await responder(menuTribunal());
}

/**
 * Chamado pelo index.js para todas as mensagens de grupo
 */
export async function processarComandoTribunal(msg, chatId, participanteId, cmd, texto, autorizado, d) {
  const { sock } = d;
  const db = carregarDB();
  let estado = db.grupos[chatId];

  const partes = String(texto || '').trim().split(/\s+/);
  const comando = (partes[0] || '').toLowerCase();
  const resto = String(texto || '').trim().slice(partes[0].length).trim();

  const comandosTribunal = new Set([
    '!abrirjulgamento',
    '!fechartribunal',
    '!comecar',
    '!começar',
    '!entrar',
    '!sair',
    '!randomizar',
    '!sortearcargos',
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

  const ehCmdTribunal = comandosTribunal.has(comando);

  if (!estado?.ativo && !ehCmdTribunal) {
    return false;
  }

  if (estado?.ativo) garantirCamposEstado(estado);

  const mapa = await obterMapaGrupo(sock, chatId);
  const senderCanon = resolverCanonico(participanteId, mapa);
  const idsSet = coletarIdsRemetente(msg, participanteId, mapa);
  const isGroupAdmin = Boolean(autorizado) || [...idsSet].some((id) => mapa.admins.has(id));

  if (estado?.ativo) {
    registrarNome(db, estado, msg, senderCanon, chatId, d);
    if (await verificarBloqueioMensagem(sock, msg, chatId, senderCanon, idsSet, mapa, estado, db, texto, d)) {
      salvarDB(db);
      return true;
    }
    salvarDB(db);
  }

  if (!ehCmdTribunal) return false;

  const responder = (text, mentions = []) =>
    sock.sendMessage(chatId, { text, mentions }, { quoted: msg });

  if (comando === '!bolinha') {
    const alvo = extrairAlvo(msg, d, mapa, false);
    if (!alvo) {
      await responder('📄 Marque alguém (`!bolinha @pessoa`) ou responda a mensagem de qualquer um para tacar a bolinha de papel!');
      return true;
    }
    const frases = [
      `📄💨 ${tag(senderCanon)} amassou uma folha do processo e tacou uma bolinha de papel bem na testa de ${tag(alvo)}!`,
      `📄🎯 *PLOC!* ${tag(senderCanon)} acertou uma bolinha de papel na orelha de ${tag(alvo)} no meio da audiência!`,
      `📄💨 ${tag(senderCanon)} jogou uma bolinha de papel em ${tag(alvo)}, mas bateu no ventilador e foi parar na mesa!`,
      `📄💥 *HEADSHOT!* ${tag(senderCanon)} lançou uma bolinha de papel molhada direto em ${tag(alvo)}!`
    ];
    const escolhida = frases[Math.floor(Math.random() * frases.length)];
    await sock.sendMessage(chatId, { text: escolhida, mentions: [senderCanon, alvo] });
    return true;
  }

  if (comando === '!abrirjulgamento') {
    await executarTribunal(msg, chatId, participanteId, '!tribunal abrir', d);
    return true;
  }
  if (comando === '!fechartribunal') {
    await executarTribunal(msg, chatId, participanteId, '!tribunal encerrar', d);
    return true;
  }

  if (!estado || !estado.ativo) {
    await responder('⚖️ Nenhum tribunal ativo neste grupo. Use `!tribunal abrir` para montar a mesa!');
    return true;
  }

  if (comando === '!entrar') {
    if (!estado.inscritos.includes(senderCanon)) {
      estado.inscritos.push(senderCanon);
      salvarDB(db);
    }
    await sock.sendMessage(chatId, {
      text:
        `🎟️ ${tag(senderCanon)} entrou no Tribunal! (Total de inscritos: *${estado.inscritos.length}*)\n` +
        `_Usem \`!randomizar\` (só o resto) ou \`!randomizar todos\` para sortear os cargos._`,
      mentions: [senderCanon]
    });
    return true;
  }

  if (comando === '!sair') {
    estado.inscritos = estado.inscritos.filter((id) => id !== senderCanon);
    salvarDB(db);
    await sock.sendMessage(chatId, {
      text: `🚪 ${tag(senderCanon)} saiu da lista de inscritos do Tribunal.`,
      mentions: [senderCanon]
    });
    return true;
  }

  if (comando === '!randomizar' || comando === '!sortearcargos') {
    await executarRandomizacao(sock, chatId, msg, estado, db, idsSet, isGroupAdmin, mapa, partes[1]);
    return true;
  }

  if (comando === '!comecar' || comando === '!começar') {
    await iniciarAudiencia(sock, chatId, msg, estado, db, idsSet, isGroupAdmin, mapa);
    return true;
  }

  if (comando === '!mesa' || comando === '!elenco') {
    const { texto: painel, mencoes } = montarPainelMesa(estado);
    await sock.sendMessage(chatId, { text: painel, mentions: mencoes });
    return true;
  }

  if (comando === '!caso') {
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

  if (comando === '!fase') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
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

  if (['!juiz', '!promotor', '!advogado', '!reu', '!testemunha', '!removercargo'].includes(comando)) {
    const alvo = extrairAlvo(msg, d, mapa, false);
    if (!alvo) {
      await responder(`🎭 Marque a pessoa (\`${comando} @alguem\`) ou responda uma mensagem dela.`);
      return true;
    }

    removerDeTodosCargos(estado, alvo);

    if (comando === '!removercargo') {
      salvarDB(db);
      await responder(`✅ ${tag(alvo)} foi removido(a) dos cargos e voltou para a plateia.`, [alvo]);
      return true;
    }

    const mapaCargos = {
      '!juiz': ['⚖️ Juiz', () => (estado.juiz = alvo)],
      '!promotor': ['⚔️ Promotor(a)', () => estado.promotores.push(alvo)],
      '!advogado': ['🛡️ Advogado(a)', () => estado.advogados.push(alvo)],
      '!reu': ['⛓️ Réu', () => estado.reus.push(alvo)],
      '!testemunha': ['👁️ Testemunha', () => estado.testemunhas.push(alvo)]
    };

    const [nomeCargo, aplicar] = mapaCargos[comando];
    aplicar();
    salvarDB(db);
    await sock.sendMessage(chatId, {
      text: `🎭 *Cargo definido!* ${tag(alvo)} agora é *${nomeCargo}*.`,
      mentions: [alvo]
    });
    return true;
  }

  if (comando === '!pedirfala') {
    if (!estado.filaFala.includes(senderCanon)) {
      estado.filaFala.push(senderCanon);
      salvarDB(db);
    }
    const pos = estado.filaFala.indexOf(senderCanon) + 1;
    await sock.sendMessage(chatId, {
      text: `🙋 ${tag(senderCanon)} (${getCargoLabel(estado, senderCanon)}) entrou na fila de fala na posição *#${pos}*.`,
      mentions: [senderCanon]
    });
    return true;
  }

  if (comando === '!vez') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin organiza quem fala.');
      return true;
    }
    let alvo = extrairAlvo(msg, d, mapa, false);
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
    await sock.sendMessage(chatId, {
      text:
        `🎙️ *COM A PALAVRA AGORA:*\n` +
        `👤 ${tag(alvo)}\n` +
        `🏷️ *Cargo:* ${getCargoLabel(estado, alvo)}`,
      mentions: [alvo]
    });
    return true;
  }

  if (comando === '!livrefala') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode liberar a fala.');
      return true;
    }
    estado.comAPalavra = null;
    salvarDB(db);
    await responder('🔓 *Palavra liberada!* Ninguém específico está na vez agora.');
    return true;
  }

  if (comando === '!ordemfala') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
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
            (!mapa.botAdmin ? '\n⚠️ _Atenção: dê admin ao bot para ele conseguir apagar mensagens._' : '')
        : '🔓 *Modo Ordem de Fala DESATIVADO!* Todos podem falar livremente (exceto quem estiver com `!calar` ou `!pombo`).'
    );
    return true;
  }

  if (comando === '!calar' || comando === '!descalar') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode usar esse comando.');
      return true;
    }
    const alvo = extrairAlvo(msg, d, mapa, false);
    if (!alvo) {
      await responder(`🔇 Marque alguém (\`${comando} @pessoa\`) ou responda a mensagem dela.`);
      return true;
    }

    if (comando === '!calar') {
      if (!estado.calados.includes(alvo)) estado.calados.push(alvo);
      salvarDB(db);
      await sock.sendMessage(chatId, {
        text:
          `🔇 *ORDEM DE SILÊNCIO!* ${tag(alvo)} foi calado(a). Qualquer mensagem enviada será apagada até \`!descalar\`.` +
          (!mapa.botAdmin ? '\n⚠️ _O bot precisa ser Admin do grupo para apagar mensagens!_' : ''),
        mentions: [alvo]
      });
    } else {
      estado.calados = estado.calados.filter((id) => id !== alvo);
      salvarDB(db);
      await sock.sendMessage(chatId, {
        text: `🔊 ${tag(alvo)} teve a voz devolvida!`,
        mentions: [alvo]
      });
    }
    return true;
  }

  if (comando === '!pombo' || comando === '!despombo') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
      await responder('🚫 Apenas o Juiz, Host ou Admin pode usar esse comando.');
      return true;
    }
    const alvo = extrairAlvo(msg, d, mapa, false);
    if (!alvo) {
      await responder(`🕊️ Marque alguém (\`${comando} @pessoa\`) ou responda a mensagem dela.`);
      return true;
    }

    if (comando === '!pombo') {
      if (!estado.pombos.includes(alvo)) estado.pombos.push(alvo);
      salvarDB(db);
      await sock.sendMessage(chatId, {
        text:
          `🕊️ *PRUUU PRUUU!* ${tag(alvo)} virou um pombo! Tudo que mandar será apagado e virará "pruuu pruuu".` +
          (!mapa.botAdmin ? '\n⚠️ _O bot precisa ser Admin do grupo para apagar a mensagem original!_' : ''),
        mentions: [alvo]
      });
    } else {
      estado.pombos = estado.pombos.filter((id) => id !== alvo);
      salvarDB(db);
      await sock.sendMessage(chatId, {
        text: `🧑 ${tag(alvo)} voltou a ser humano!`,
        mentions: [alvo]
      });
    }
    return true;
  }

  if (comando === '!subornar') {
    if (!estado.juiz) {
      await responder('⚖️ Ainda não há um `!juiz` definido para receber o suborno!');
      return true;
    }
    if (idsSet.has(estado.juiz) || idsSet.has(resolverCanonico(estado.juiz, mapa))) {
      await responder('⚖️ Você é o Juiz! Não dá pra subornar a si mesmo.');
      return true;
    }
    const oferta = resto.replace(/@\d+/g, '').trim();
    if (!oferta) {
      await responder('💰 Escreva o que está oferecendo: `!subornar R$ 500 no pix e um cafezinho`');
      return true;
    }
    estado.subornoPendente = { de: senderCanon, oferta };
    salvarDB(db);
    await sock.sendMessage(chatId, {
      text:
        `💼 *PROPOSTA DE SUBORNO NA MESA!*\n` +
        `• *De:* ${tag(senderCanon)} (${getCargoLabel(estado, senderCanon)})\n` +
        `• *Para:* ${tag(estado.juiz)} (⚖️ Juiz)\n` +
        `• *Oferta:* "${oferta}"\n\n` +
        `⚖️ ${tag(estado.juiz)}, você escolhe: mande \`!aceitar\` ou \`!recusar\`.`,
      mentions: [senderCanon, estado.juiz]
    });
    return true;
  }

  if (['!aceitar', '!aceitarsuborno', '!recusar', '!recusarsuborno'].includes(comando)) {
    if (!podeJulgar(estado, idsSet, isGroupAdmin, mapa)) {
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

    if (comando.startsWith('!aceitar')) {
      await sock.sendMessage(chatId, {
        text: `🤑 *SUBORNO ACEITO!* O Juiz ${tag(senderCanon)} comprou a proposta de ${tag(de)} ("${oferta}")!`,
        mentions: [senderCanon, de]
      });
    } else {
      await sock.sendMessage(chatId, {
        text: `⚖️ *SUBORNO RECUSADO!* O Juiz ${tag(senderCanon)} rejeitou a tentativa de ${tag(de)} ("${oferta}")!`,
        mentions: [senderCanon, de]
      });
    }
    return true;
  }

  if (comando === '!criarcarta' || comando === '!novacarta') {
    const alvoMencionado = extrairAlvo(msg, d, mapa, true);
    let dono = senderCanon;
    let textoCarta = resto;

    if (alvoMencionado && podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
      dono = alvoMencionado;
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
      criadaPor: senderCanon
    });
    salvarDB(db);

    let apagou = false;
    if (mapa.botAdmin) {
      try {
        await sock.sendMessage(chatId, { delete: msg.key });
        apagou = true;
      } catch {}
    }

    await sock.sendMessage(chatId, {
      text:
        `🃏 Carta registrada na mão de ${tag(dono)}! (Total: ${estado.cartas[dono].length})` +
        (apagou ? ' _[msg apagada por sigilo]_' : ''),
      mentions: [dono]
    });
    return true;
  }

  if (comando === '!minhascartas') {
    const mao = estado.cartas[senderCanon] || [];
    if (!mao.length) {
      await responder('🃏 Você ainda não tem cartas. Crie com `!criarcarta Título | Efeito`.');
      return true;
    }
    const lista = mao
      .map((c, i) => `*${i + 1}. ${c.titulo}*\n   _${c.descricao}_`)
      .join('\n\n');

    try {
      await sock.sendMessage(senderCanon, {
        text: `🃏 *SUAS CARTAS NO TRIBUNAL:*\n\n${lista}\n\nJogue no grupo usando \`!usarcarta <número>\`.`
      });
      await responder('📩 Enviei suas cartas no seu PV para ninguém colar!');
    } catch {
      await responder(`🃏 *SUAS CARTAS:*\n\n${lista}`);
    }
    return true;
  }

  if (comando === '!vercartas') {
    if (!podeControlarMesa(estado, idsSet, isGroupAdmin, mapa)) {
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
    await sock.sendMessage(chatId, {
      text: `🃏 *CARTAS NAS MÃOS DOS JOGADORES:*\n\n${resumo}`,
      mentions: mencoes
    });
    return true;
  }

  if (comando === '!usarcarta') {
    const mao = estado.cartas[senderCanon] || [];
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
    await sock.sendMessage(chatId, {
      text:
        `🃏 *CARTA JOGADA NA MESA!*\n` +
        `👤 *Por:* ${tag(senderCanon)} (${getCargoLabel(estado, senderCanon)})\n` +
        `📛 *Carta:* *${carta.titulo}*\n` +
        `📜 *Efeito:* ${carta.descricao}`,
      mentions: [senderCanon]
    });
    return true;
  }

  if (comando === '!veredito') {
    if (!podeJulgar(estado, idsSet, isGroupAdmin, mapa)) {
      await responder('🚫 Somente o Juiz pode proferir o veredito!');
      return true;
    }
    if (!resto) {
      await responder('🔨 Escreva a sentença: `!veredito Culpado! Pena: pagar um açaí pro grupo`');
      return true;
    }
    const tituloCaso = estado.casoTitulo;
    delete db.grupos[chatId];
    salvarDB(db);
    await sock.sendMessage(chatId, {
      text:
        `🔨 *VEREDITO FINAL PROFERIDO!*\n\n` +
        `📌 *Caso:* ${tituloCaso}\n` +
        `⚖️ *Juiz:* ${tag(senderCanon)}\n` +
        `📜 *Sentença:* ${resto}\n\n` +
        `_Tribunal encerrado._`,
      mentions: [senderCanon]
    });
    return true;
  }

  return false;
}

/**
 * Chamado pelo index.js no PV (!ehGrupo)
 */
export async function processarPvTribunal(chatId, participanteId, cmd, d) {
  const { sock } = d;
  const texto = String(cmd || '').trim();
  if (!texto.startsWith('!')) return false;

  const partes = texto.split(/\s+/);
  const comando = partes[0].toLowerCase();
  const resto = texto.slice(partes[0].length).trim();

  if (!['!criarcarta', '!novacarta', '!minhascartas', '!tribunal'].includes(comando)) {
    return false;
  }

  if (comando === '!tribunal') {
    await sock.sendMessage(chatId, { text: menuTribunal() });
    return true;
  }

  const db = carregarDB();
  const senderCanon = limparJidBasico(participanteId || chatId);

  const groupJidPV =
    db.ultimoGrupoUsuario[senderCanon] ||
    Object.keys(db.grupos).find((g) => db.grupos[g]?.ativo);

  if (!groupJidPV || !db.grupos[groupJidPV]?.ativo) {
    await sock.sendMessage(chatId, {
      text: '⚖️ Não encontrei nenhum tribunal ativo vinculado a você. Abra um no grupo com `!tribunal abrir`.'
    });
    return true;
  }

  const estado = db.grupos[groupJidPV];
  garantirCamposEstado(estado);

  if (comando === '!criarcarta' || comando === '!novacarta') {
    const [tituloRaw, ...descParts] = resto.split('|');
    const titulo = (tituloRaw || '').trim();
    const descricao = descParts.join('|').trim();
    if (!titulo) {
      await sock.sendMessage(chatId, {
        text: '🃏 Use: `!criarcarta nome da carta | descrição ou efeito`'
      });
      return true;
    }
    if (!estado.cartas[senderCanon]) estado.cartas[senderCanon] = [];
    estado.cartas[senderCanon].push({
      titulo,
      descricao: descricao || 'Sem descrição adicional.',
      criadaPor: senderCanon
    });
    salvarDB(db);
    await sock.sendMessage(chatId, {
      text: `✅ Carta *${titulo}* criada em segredo na sua mão! (Total: ${estado.cartas[senderCanon].length})`
    });
    return true;
  }

  if (comando === '!minhascartas') {
    const mao = estado.cartas[senderCanon] || [];
    if (!mao.length) {
      await sock.sendMessage(chatId, { text: '🃏 Você ainda não tem cartas neste tribunal.' });
      return true;
    }
    const lista = mao
      .map((c, i) => `*${i + 1}. ${c.titulo}*\n   _${c.descricao}_`)
      .join('\n\n');
    await sock.sendMessage(chatId, {
      text: `🃏 *SUAS CARTAS NO TRIBUNAL:*\n\n${lista}\n\nNo grupo, use \`!usarcarta <número>\`.`
    });
    return true;
  }

  return false;
}
