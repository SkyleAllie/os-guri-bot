import crypto from 'crypto';

const tribunaisAtivos = new Map();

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

const CARGOS_VALIDOS = {
  juiz: 'juiz',
  promotor: 'promotor',
  promotora: 'promotor',
  reu: 'reu',
  'réu': 'reu',
  advogado: 'advogado',
  advogada: 'advogado',
  jornalista: 'jornalista',
  testemunha: 'testemunha',
  oficial: 'oficial',
  'oficialdejustica': 'oficial',
  jurado: 'jurado',
  jurada: 'jurado',
  juri: 'jurado',
  'júri': 'jurado',
  plateia: 'plateia',
  'platéia': 'plateia',
  ninguem: 'plateia',
  'ninguém': 'plateia'
};

const LABELS_CARGO = {
  juiz: '👨‍⚖️ Juiz',
  promotor: '⚔️ Promotor',
  reu: '🎯 Réu',
  advogado: '🛡️ Advogado',
  jornalista: '📰 Jornalista',
  testemunha: '🗣️ Testemunha',
  oficial: '🐶 Oficial de Justiça',
  jurado: '👥 Jurado (2x)',
  plateia: '👤 Plateia'
};

function norm(jid) {
  return (jid || '').replace(/:\d+(?=@)/, '');
}

function tag(jid) {
  return `@${norm(jid).split('@')[0]}`;
}

function embaralhar(arr) {
  const copia = [...arr];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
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

async function verificarBotAdmin(sock, chatId) {
  try {
    const meta = await sock.groupMetadata(chatId);
    const botNum = sock.user?.id?.split(':')[0]?.split('@')[0];
    for (const p of meta.participants || []) {
      const isAdm = p.admin === 'admin' || p.admin === 'superadmin';
      if (!isAdm) continue;
      const cand = [p.id, p.lid, p.phoneNumber].filter(Boolean);
      if (botNum && cand.some((c) => norm(c).startsWith(`${botNum}@`))) {
        return true;
      }
    }
  } catch (_) {}
  return false;
}

async function coletarIdsUsuario(deps, chatId, userId, msg = null) {
  const set = new Set();
  const add = (x) => {
    const n = norm(x);
    if (n) set.add(n);
  };
  add(userId);
  if (msg?.key?.participant) add(msg.key.participant);
  if (msg?.key?.participantAlt) add(msg.key.participantAlt);

  try {
    if (deps?.resolverJidReal) {
      const r = await deps.resolverJidReal(deps.sock, chatId, userId);
      add(r);
    }
  } catch (_) {}

  try {
    if (deps?.resolverUsuarioCompleto) {
      const { ids } = await deps.resolverUsuarioCompleto(norm(userId), chatId);
      for (const id of ids || []) add(id);
    }
  } catch (_) {}

  return set;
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
      for (const id of ids || []) candidatos.add(norm(id));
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

function obterPapelUsuario(sessao, userIdOrSet) {
  const ids = userIdOrSet instanceof Set ? userIdOrSet : new Set([norm(userIdOrSet)]);
  const match = (pessoa) => pessoa && ids.has(norm(pessoa.id));

  if (match(sessao.juiz)) return 'juiz';
  if (match(sessao.promotor)) return 'promotor';
  if (match(sessao.reu)) return 'reu';
  if (match(sessao.advogado)) return 'advogado';
  if (match(sessao.jornalista)) return 'jornalista';
  if (match(sessao.testemunha)) return 'testemunha';
  if (match(sessao.oficial)) return 'oficial';
  if (sessao.jurados.some((j) => match(j))) return 'jurado';
  return null;
}

function removerPessoaDeCargos(sessao, userId) {
  const u = norm(userId);
  if (sessao.juiz && norm(sessao.juiz.id) === u) sessao.juiz = null;
  if (sessao.promotor && norm(sessao.promotor.id) === u) sessao.promotor = null;
  if (sessao.reu && norm(sessao.reu.id) === u) sessao.reu = null;
  if (sessao.advogado && norm(sessao.advogado.id) === u) sessao.advogado = null;
  if (sessao.jornalista && norm(sessao.jornalista.id) === u) sessao.jornalista = null;
  if (sessao.testemunha && norm(sessao.testemunha.id) === u) sessao.testemunha = null;
  if (sessao.oficial && norm(sessao.oficial.id) === u) sessao.oficial = null;
  sessao.jurados = sessao.jurados.filter((j) => norm(j.id) !== u);
}

function listarPessoasNosCargos(sessao) {
  const arr = [];
  if (sessao.juiz) arr.push(sessao.juiz);
  if (sessao.promotor) arr.push(sessao.promotor);
  if (sessao.reu) arr.push(sessao.reu);
  if (sessao.advogado) arr.push(sessao.advogado);
  if (sessao.jornalista) arr.push(sessao.jornalista);
  if (sessao.testemunha) arr.push(sessao.testemunha);
  if (sessao.oficial) arr.push(sessao.oficial);
  for (const j of sessao.jurados) arr.push(j);
  return arr;
}

function podeOrganizar(sessao, userIdOrSet, papel, autorizado) {
  const ids = userIdOrSet instanceof Set ? userIdOrSet : new Set([norm(userIdOrSet)]);
  if (autorizado || papel === 'juiz' || ids.has(norm(sessao.criadorId))) return true;
  if (sessao.fase === 'preparacao' && !sessao.juiz) return true;
  return false;
}

function obterCartasUsuario(sessao, userId) {
  const u = norm(userId);
  if (!sessao.cartasPorUser.has(u)) {
    sessao.cartasPorUser.set(u, []);
  }
  return sessao.cartasPorUser.get(u);
}

function montarTextoPvPapel(sessao, papel, userId = '') {
  const reuNome = sessao.reu ? sessao.reu.nome : '_A definir_';
  const header = `⚖️ *GUILTY AS GURI — SEU PAPEL*\n📋 *Caso:* ${sessao.motivo}\n🎯 *Réu:* ${reuNome}\n\n`;
  const minhasCartas = userId ? obterCartasUsuario(sessao, userId) : [];
  const cartasTxt = minhasCartas.length
    ? minhasCartas.map((c, i) => `${i + 1}. ${c}`).join('\n')
    : '_(Nenhuma carta criada ainda — crie usando `!criarcarta texto` aqui no PV ou no grupo!)_';

  if (papel === 'juiz') {
    return (
      header +
      '👨‍⚖️ *Você é o JUIZ!* (Você manda na corte inteira, justo ou corrupto — sem timer!)\n\n' +
      '*Seus comandos no grupo:*\n' +
      '• `!vez @pessoa` (ou `!vez`) / `!pedirfala` / `!livrefala` / `!ordemfala on|off`\n' +
      '• `!calar @pessoa` / `!descalar @pessoa` — apaga TODA msg da pessoa\n' +
      '• `!pombo @pessoa` / `!despombo @pessoa` — msg vira "pruuu pruuu"\n' +
      '• `!aceitar` / `!recusar` — decide se aceita suborno\n' +
      '• `!descartar` — joga no lixo a última prova/notícia apresentada\n' +
      '• `!chamar` — chama a Testemunha para depor\n' +
      '• `!martelo` (ou `!martelo culpado|inocente|fuji`) / `!veredito <texto>`\n' +
      '• `!encerrar` — encerra sem sentença'
    );
  }

  if (papel === 'promotor') {
    return (
      header +
      '⚔️ *Você é o PROMOTOR!* Convença o Juiz e o Júri de que o Réu é CULPADO!\n\n' +
      '*Suas Cartas:*\n' + cartasTxt + '\n\n' +
      '*Seus comandos:*\n' +
      '• `!criarcarta <texto>` — cria sua própria carta (no PV ou no grupo)\n' +
      '• `!carta <número>` — joga uma carta na mesa\n' +
      '• `!provar <texto>` — apresenta uma prova nos autos\n' +
      '• `!subornar <oferta>` — tenta comprar o Juiz'
    );
  }

  if (papel === 'advogado') {
    return (
      header +
      '🛡️ *Você é o ADVOGADO DE DEFESA!* Livre a barra do Réu a qualquer custo!\n\n' +
      '*Suas Cartas:*\n' + cartasTxt + '\n\n' +
      '*Seus comandos:*\n' +
      '• `!criarcarta <texto>` — cria sua própria carta (no PV ou no grupo)\n' +
      '• `!carta <número>` — joga uma carta na mesa\n' +
      '• `!provar <texto>` — apresenta argumento/prova nos autos\n' +
      '• `!protesto` — impugna e anula 1 voto de Culpado (1x)\n' +
      '• `!subornar <oferta>` — tenta comprar o Juiz'
    );
  }

  if (papel === 'reu') {
    return (
      header +
      '🎯 *Você é o RÉU!* Tente se defender no chat (ou suborne o Juiz).\n\n' +
      '*Suas Cartas:*\n' + cartasTxt + '\n\n' +
      '*Seus comandos:*\n' +
      '• `!criarcarta <texto>` / `!carta <n>` — cria e usa cartas\n' +
      '• `!subornar <oferta>` — propõe suborno pro Juiz decidir se compra ou não!'
    );
  }

  if (papel === 'jornalista') {
    return (
      header +
      `📰 *Você é o JORNALISTA!* Você pode soltar até *3 Plantões Urgentes* (${3 - sessao.noticiasUsadas} restantes) que viram prova no caso!\n\n` +
      '*Suas Cartas:*\n' + cartasTxt + '\n\n' +
      '*Seu comando no grupo:*\n' +
      '• `!noticia <manchete>` — publica uma Breaking News no grupo!'
    );
  }

  if (papel === 'testemunha') {
    return (
      header +
      '🗣️ *Você é a TESTEMUNHA!*\n' +
      (sessao.segredoTestemunha
        ? `🎭 *Sugestão de personagem (opcional):*\n_${sessao.segredoTestemunha}_\n\n`
        : '') +
      '*Suas Cartas:*\n' + cartasTxt + '\n\n' +
      'Quando o Juiz der `!chamar` no grupo, entre no depoimento!'
    );
  }

  if (papel === 'oficial') {
    return (
      header +
      '🐶 *Você é o OFICIAL DE JUSTIÇA!* Seu trabalho é manter a ordem (ou causar o caos)!\n\n' +
      '*Seus comandos no grupo:*\n' +
      '• `!bolinha @pessoa` — taca bolinha de papel\n' +
      '• `!algemar @pessoa` — trava os comandos da pessoa até `!soltar`\n' +
      '• `!pombo @pessoa` / `!despombo @pessoa` — apaga a msg e fala "pruuu pruuu" por ela!\n' +
      '• `!soltar @pessoa` — solta quem está algemado/pombo'
    );
  }

  if (papel === 'jurado') {
    return (
      header +
      '👥 *Você é JURADO OFICIAL!* Seu voto vale **PESO 2x**!\n\n' +
      '*Seus comandos no grupo:*\n' +
      '• `!culpado` | `!inocente` | `!fuji`\n' +
      '• `!placa <frase curta>` — levanta uma plaquinha no plenário!'
    );
  }

  return (
    header +
    'ℹ️ Você está na *Plateia*! Vote ao vivo com `!culpado`, `!inocente` ou `!fuji`, crie cartas com `!criarcarta` ou entre num cargo com `!sou <cargo>` (se em preparação).'
  );
}

function montarPainelMesa(sessao) {
  const mencoes = [];
  const addM = (p) => {
    const id = typeof p === 'string' ? p : p?.id;
    if (id && !mencoes.includes(id)) mencoes.push(id);
  };

  addM(sessao.juiz);
  addM(sessao.promotor);
  addM(sessao.reu);
  addM(sessao.advogado);
  addM(sessao.jornalista);
  addM(sessao.testemunha);
  addM(sessao.oficial);
  sessao.jurados.forEach(addM);
  addM(sessao.comAPalavra);
  sessao.filaFala.forEach(addM);

  const fmtPessoa = (p) => (p ? `${p.nome} (${tag(p.id)})` : '_Livre / Não definido_');
  const p = calcularPlacar(sessao);

  const texto = [
    `⚖️ *GUILTY AS GURI — MESA OFICIAL (${sessao.fase === 'preparacao' ? 'PREPARAÇÃO' : 'AUDIÊNCIA ABERTA'})*`,
    ``,
    `📋 *Caso:* ${sessao.motivo}`,
    sessao.prova ? `📎 *Prova inicial:* "${sessao.prova}"` : null,
    ``,
    `👥 *QUEM É QUEM:*`,
    `• 👨‍⚖️ *Juiz:* ${fmtPessoa(sessao.juiz)}`,
    `• ⚔️ *Promotor:* ${fmtPessoa(sessao.promotor)}`,
    `• 🎯 *Réu:* ${fmtPessoa(sessao.reu)}`,
    `• 🛡️ *Advogado:* ${fmtPessoa(sessao.advogado)}`,
    `• 📰 *Jornalista:* ${fmtPessoa(sessao.jornalista)}`,
    `• 🗣️ *Testemunha:* ${fmtPessoa(sessao.testemunha)}`,
    `• 🐶 *Oficial de Justiça:* ${fmtPessoa(sessao.oficial)}`,
    `• 👥 *Jurados (2x):* ${sessao.jurados.length ? sessao.jurados.map((j) => `${j.nome} (${tag(j.id)})`).join(', ') : '_Nenhum_'}`,
    `• 🎟️ *Inscritos (!entrar) [${sessao.inscritos.size}]:* ${sessao.inscritos.size ? [...sessao.inscritos.values()].map((x) => x.nome).join(', ') : '_Ninguém_'}`,
    ``,
    `🎙️ *ORGANIZAÇÃO DE FALA:*`,
    `• *Com a palavra agora:* ${
      sessao.comAPalavra
        ? `${tag(sessao.comAPalavra)} (${LABELS_CARGO[obterPapelUsuario(sessao, sessao.comAPalavra) || 'plateia']})`
        : '_Debate livre_'
    }`,
    `• *Ordem de fala:* ${sessao.ordemFalaAtiva ? '🔒 Restrita (só Juiz + vez)' : '🔓 Livre'}`,
    `• *Fila (!pedirfala):* ${sessao.filaFala.length ? sessao.filaFala.map((id, i) => `${i + 1}. ${tag(id)}`).join(' | ') : '_Vazia_'}`,
    ``,
    sessao.fase === 'audiencia'
      ? `📊 *Placar:* 🔨 Culpado *${p.culpado}* | 🛡️ Inocente *${p.inocente}* | 🤡 Fuji *${p.fuji}*`
      : null,
    sessao.calados.size ? `🔇 *Calados (!calar):* ${[...sessao.calados].map(tag).join(', ')}` : null,
    sessao.algemados.size ? `⛓️ *Algemados:* ${[...sessao.algemados].map(tag).join(', ')}` : null,
    sessao.pombos.size ? `🐦 *Pombos (!pombo):* ${[...sessao.pombos].map(tag).join(', ')}` : null,
    sessao.subornoPendente
      ? `💰 *Suborno pendente:* ${sessao.subornoPendente.deNome} ofereceu "${sessao.subornoPendente.oferta}" (Juiz: \`!aceitar\` ou \`!recusar\`)`
      : null
  ]
    .filter(Boolean)
    .join('\n');

  return { texto, mencoes };
}

function menuTribunal() {
  return [
    `⚖️ *TRIBUNAL DOS GURI — COMANDOS (SEM TIMER)*`,
    ``,
    `*📋 Preparação, Caso & Cargos:*`,
    `• \`!tribunal abrir\` (ou \`!tribunal @pessoa motivo\`) — Abre a sala`,
    `• \`!definircaso <título>\` — Define/muda o caso`,
    `• \`!entrar\` / \`!sair\` — Entra ou sai da lista`,
    `• \`!sou <cargo>\` (ou \`!escolher <cargo>\`) — Você mesmo escolhe seu cargo!`,
    `  _Cargos: juiz, promotor, reu, advogado, jornalista, testemunha, oficial, jurado, plateia_`,
    `• \`!juiz @\` | \`!promotor @\` | \`!reu @\` | \`!advogado @\` | \`!jornalista @\` | \`!testemunha @\` | \`!oficial @\` | \`!jurado @\``,
    `• \`!removercargo @\` — Tira o cargo de alguém`,
    `• \`!randomizar\` — Sorteia o **resto** (quem deu \`!entrar\` sem cargo)`,
    `• \`!randomizar todos\` — Limpa e sorteia **todos** do \`!entrar\``,
    `• \`!comecar\` (ou \`!tribunal comecar\`) — Inicia a audiência`,
    `• \`!mesa\` / \`!placar\` — Painel de quem é quem + fala + placar`,
    ``,
    `*🃏 Cartas (antes ou durante — grupo ou PV):*`,
    `• \`!criarcarta <texto>\` — Cria sua própria carta`,
    `• \`!criarcarta @ | <texto>\` — Juiz/Host dá carta pra alguém`,
    `• \`!cartasprontas\` — Opcional: gera 3 cartas zoadas automáticas`,
    `• \`!meupapel\` / \`!minhascartas\` — Vê seu papel e cartas no PV`,
    `• \`!carta <número>\` — Joga a carta na mesa`,
    ``,
    `*🎙️ Organização de Fala:*`,
    `• \`!pedirfala\` — Entra na fila para falar`,
    `• \`!vez @\` (ou \`!vez\`) / \`!livrefala\` / \`!ordemfala on|off\``,
    ``,
    `*🎭 Ações por Papel & Caos:*`,
    `• \`!noticia <manchete>\` — Jornalista solta Breaking News (3x)`,
    `• \`!provar <texto>\` / \`!protesto\` — Promotor & Advogado`,
    `• \`!chamar\` / \`!descartar\` — Juiz chama testemunha / joga prova fora`,
    `• \`!bolinha @\` — Qualquer um taca bolinha em qualquer pessoa!`,
    `• \`!calar @\` / \`!descalar @\` — Juiz apaga TODA msg da pessoa`,
    `• \`!algemar @\` / \`!soltar @\` — Oficial algema/solta`,
    `• \`!pombo @\` / \`!despombo @\` — Apaga a msg e fala "pruuu pruuu" por ela`,
    `• \`!subornar <oferta>\` — Juiz decide com \`!aceitar\` ou \`!recusar\``,
    `• \`!culpado\` | \`!inocente\` | \`!fuji\` | \`!placa <frase>\``,
    `• \`!martelo [culpado|inocente|fuji]\` ou \`!veredito <sentença>\``
  ].join('\n');
}

async function iniciarAudiencia(chatId, sessao) {
  const { deps } = sessao;
  sessao.fase = 'audiencia';
  if (sessao.testemunha && !sessao.segredoTestemunha) {
    sessao.segredoTestemunha = SEGREDOS_TESTEMUNHA[crypto.randomInt(0, SEGREDOS_TESTEMUNHA.length)];
  }

  const falhasPv = [];
  const todosPapeis = [
    ['juiz', sessao.juiz],
    ['promotor', sessao.promotor],
    ['reu', sessao.reu],
    ...(sessao.advogado ? [['advogado', sessao.advogado]] : []),
    ...(sessao.jornalista ? [['jornalista', sessao.jornalista]] : []),
    ...(sessao.testemunha ? [['testemunha', sessao.testemunha]] : []),
    ...(sessao.oficial ? [['oficial', sessao.oficial]] : []),
    ...sessao.jurados.map((j) => ['jurado', j])
  ].filter(([, p]) => Boolean(p));

  for (const [papel, pessoa] of todosPapeis) {
    const txtPv = montarTextoPvPapel(sessao, papel, pessoa.id);
    const okPv = await enviarPvSeguro(deps, chatId, pessoa.id, txtPv);
    if (!okPv) falhasPv.push(pessoa.nome);
  }

  const { texto: painel, mencoes } = montarPainelMesa(sessao);
  const rodape = [
    '',
    '📩 *Mandei no PV de cada um seu papel, comandos e cartas!*',
    '_(Criem suas cartas com `!criarcarta texto` aqui ou no PV; vejam com `!meupapel`)_',
    '🗣️ *Debate livre (sem timer)!* Usem `!pedirfala`, `!vez @`, `!culpado`, `!inocente`, `!fuji`, `!placa`.',
    sessao.juiz ? `🔨 Juiz *${sessao.juiz.nome}* encerra quando quiser com \`!martelo\` ou \`!veredito <texto>\`.` : null,
    falhasPv.length > 0 ? `⚠️ _Não consegui chamar no PV: ${falhasPv.join(', ')}. Mandem um "oi" no privado do bot e digitem \`!meupapel\`._` : null
  ]
    .filter(Boolean)
    .join('\n');

  await deps.sock.sendMessage(chatId, {
    text: `🔨 *AUDIÊNCIA ABERTA!*\n\n${painel}\n${rodape}`,
    mentions: mencoes
  });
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

async function finalizarSentenca(chatId, sessao, resultado, sentencaCustom = '') {
  const { deps } = sessao;
  tribunaisAtivos.delete(chatId);

  const penasZoadas = [
    'comer rejunte e granito com o Chokito',
    'ir buscar a vó do Guinas no jiu-jitsu',
    'pagar 131 cartas no UNO Caos',
    'ser exilado na Viagem de Rondônia',
    'receber o selo oficial de Cérebro Lisinho',
    'ouvir "Não Pode Ser Verde" em loop por 2 horas'
  ];
  const pena = sentencaCustom || penasZoadas[crypto.randomInt(0, penasZoadas.length)];

  const altXp = (pessoa, delta) => {
    if (!pessoa) return { deltaAplicado: 0 };
    try {
      if (deps.alterarXpUsuario) {
        return deps.alterarXpUsuario(pessoa.id, delta, pessoa.nome, deps.lerRanking);
      }
    } catch (e) {
      deps.registrarLog?.('ERRO', `alterarXpUsuario tribunal: ${e.message}`);
    }
    return { deltaAplicado: 0 };
  };

  const placar = calcularPlacar(sessao);
  const linhas = [
    `🔨 *MARTELO BATIDO!*`,
    `📋 *Caso:* ${sessao.motivo}`,
    `👨‍⚖️ *Juiz:* ${sessao.juiz ? sessao.juiz.nome : 'Corte'}`,
    `📊 *Júri:* 🔨 ${placar.culpado} | 🛡️ ${placar.inocente} | 🤡 ${placar.fuji}`,
    ''
  ];

  if (resultado === 'custom') {
    linhas.push(`📜 *VEREDITO DO JUIZ:*\n*${sentencaCustom}*`);
  } else if (resultado === 'culpado') {
    const rReu = altXp(sessao.reu, -25);
    altXp(sessao.promotor, 15);
    altXp(sessao.juiz, 10);
    if (sessao.advogado) altXp(sessao.advogado, -10);

    linhas.push(
      `🚨 *VEREDITO: ${sessao.reu ? sessao.reu.nome : 'O RÉU'} É CULPADO!*`,
      `⚖️ *Pena:* Condenado a *${pena}*!`,
      `💸 *XP:* Réu (${rReu.deltaAplicado}) | Promotor (+15) | Juiz (+10)${sessao.advogado ? ' | Advogado (-10)' : ''}`
    );
  } else if (resultado === 'inocente') {
    const rProm = altXp(sessao.promotor, -20);
    altXp(sessao.reu, 15);
    altXp(sessao.juiz, 10);
    if (sessao.advogado) altXp(sessao.advogado, 20);

    linhas.push(
      `🛡️ *VEREDITO: ${sessao.reu ? sessao.reu.nome : 'O RÉU'} É INOCENTE!*`,
      `🤡 *Calúnia!* ${sessao.promotor ? `Promotor ${sessao.promotor.nome}` : 'A acusação'} perdeu a causa!`,
      `💸 *XP:* Promotor (${rProm.deltaAplicado}) | Réu (+15) | Juiz (+10)${sessao.advogado ? ` | Advogado ${sessao.advogado.nome} (+20)` : ''}`
    );
  } else {
    const candidatosBode = [
      sessao.promotor,
      sessao.reu,
      sessao.advogado,
      sessao.jornalista,
      sessao.testemunha,
      sessao.oficial,
      ...sessao.jurados
    ].filter(Boolean);
    const bode = candidatosBode.length ? candidatosBode[crypto.randomInt(0, candidatosBode.length)] : null;
    const rBode = altXp(bode, -10);
    altXp(sessao.juiz, 10);

    linhas.push(
      '🤡 *VEREDITO: A CULPA É DO FUJINUMA!*',
      bode ? `O réu escapou e sobrou pra *${bode.nome}* pagar as custas!` : 'Sobrou tudo pro Fujinuma!',
      bode ? `💸 *XP:* ${bode.nome} (${rBode.deltaAplicado}) | Juiz (+10)` : ''
    );
  }

  if (sessao.testemunha && sessao.segredoTestemunha) {
    linhas.push(`\n🎭 *Segredo da Testemunha (${sessao.testemunha.nome}):* _${sessao.segredoTestemunha}_`);
  }

  await deps.enviarSeguro(chatId, { text: linhas.filter(Boolean).join('\n') });
  deps.registrarLog?.('TRIBUNAL', `Encerrado em ${chatId} | Resultado: ${resultado}`);
}

function atribuirCargoPessoa(sessao, cargo, pessoa) {
  removerPessoaDeCargos(sessao, pessoa.id);
  sessao.inscritos.set(norm(pessoa.id), pessoa);

  if (cargo === 'plateia') return null;

  let substituido = null;
  if (cargo === 'juiz') {
    substituido = sessao.juiz;
    sessao.juiz = pessoa;
  } else if (cargo === 'promotor') {
    substituido = sessao.promotor;
    sessao.promotor = pessoa;
  } else if (cargo === 'reu') {
    substituido = sessao.reu;
    sessao.reu = pessoa;
  } else if (cargo === 'advogado') {
    substituido = sessao.advogado;
    sessao.advogado = pessoa;
  } else if (cargo === 'jornalista') {
    substituido = sessao.jornalista;
    sessao.jornalista = pessoa;
  } else if (cargo === 'testemunha') {
    substituido = sessao.testemunha;
    sessao.testemunha = pessoa;
  } else if (cargo === 'oficial') {
    substituido = sessao.oficial;
    sessao.oficial = pessoa;
  } else if (cargo === 'jurado') {
    sessao.jurados.push(pessoa);
  }
  return substituido;
}

function cargoEstaOcupado(sessao, cargo) {
  if (cargo === 'juiz') return sessao.juiz;
  if (cargo === 'promotor') return sessao.promotor;
  if (cargo === 'reu') return sessao.reu;
  if (cargo === 'advogado') return sessao.advogado;
  if (cargo === 'jornalista') return sessao.jornalista;
  if (cargo === 'testemunha') return sessao.testemunha;
  if (cargo === 'oficial') return sessao.oficial;
  return null;
}

async function processarRandomizar(chatId, sessao, modoArg, idsSet, papel, autorizado) {
  const { deps } = sessao;
  if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
    await deps.enviarSeguro(chatId, { text: '⚠️ Só quem abriu o tribunal, o Juiz ou um ADM pode randomizar os cargos.' });
    return;
  }

  const modo = String(modoArg || '').toLowerCase();
  const modoTodos = ['todos', 'tudo', 'geral', 'all'].includes(modo);

  for (const p of listarPessoasNosCargos(sessao)) {
    if (!sessao.inscritos.has(norm(p.id))) {
      sessao.inscritos.set(norm(p.id), p);
    }
  }

  if (sessao.inscritos.size === 0) {
    await deps.enviarSeguro(chatId, { text: '🎟️ Ninguém deu `!entrar` ainda! Mandem `!entrar` antes de randomizar.' });
    return;
  }

  let pool = [];
  if (modoTodos) {
    sessao.juiz = null;
    sessao.promotor = null;
    sessao.reu = null;
    sessao.advogado = null;
    sessao.jornalista = null;
    sessao.testemunha = null;
    sessao.oficial = null;
    sessao.jurados = [];
    pool = embaralhar([...sessao.inscritos.values()]);
  } else {
    const comCargo = new Set(listarPessoasNosCargos(sessao).map((p) => norm(p.id)));
    pool = embaralhar([...sessao.inscritos.values()].filter((p) => !comCargo.has(norm(p.id))));
    if (!pool.length) {
      await deps.enviarSeguro(chatId, {
        text: '✅ Todos que deram `!entrar` já têm cargo! Se quiser limpar e sortear do zero, use `!randomizar todos`.'
      });
      return;
    }
  }

  if (!sessao.juiz && pool.length) sessao.juiz = pool.shift();
  if (!sessao.promotor && pool.length) sessao.promotor = pool.shift();
  if (!sessao.reu && pool.length) sessao.reu = pool.shift();
  if (!sessao.advogado && pool.length) sessao.advogado = pool.shift();
  if (!sessao.jornalista && pool.length) sessao.jornalista = pool.shift();
  if (!sessao.testemunha && pool.length) sessao.testemunha = pool.shift();
  if (!sessao.oficial && pool.length) sessao.oficial = pool.shift();
  while (pool.length) {
    sessao.jurados.push(pool.shift());
  }

  const { texto: painel, mencoes } = montarPainelMesa(sessao);
  await deps.sock.sendMessage(chatId, {
    text: `🎲 *CARGOS SORTEADOS (${modoTodos ? 'TODOS DO !entrar' : 'O RESTO'})!*\n\n${painel}`,
    mentions: mencoes
  });
}

async function checarBloqueioGrupo(msg, chatId, partId, texto, deps, sessao) {
  if (!sessao || msg?.key?.fromMe) return false;

  const idsSet = await coletarIdsUsuario(deps, chatId, partId, msg);
  const userReal = norm(await deps.resolverJidReal(deps.sock, chatId, partId).catch(() => partId));
  const nomeUser = await resolveNomeSeguro(deps, chatId, userReal, msg.pushName);

  const estaCalado = [...idsSet].some((id) => sessao.calados.has(id));
  if (estaCalado) {
    try {
      await deps.sock.sendMessage(chatId, { delete: msg.key });
    } catch (_) {}
    return true;
  }

  const estaPombo = [...idsSet].some((id) => sessao.pombos.has(id));
  if (estaPombo) {
    try {
      await deps.sock.sendMessage(chatId, { delete: msg.key });
    } catch (_) {}
    await deps.sock.sendMessage(chatId, {
      text: `🐦 *${nomeUser}* (${tag(userReal)}): pruuu pruuu`,
      mentions: [userReal]
    });
    return true;
  }

  const papel = obterPapelUsuario(sessao, idsSet);
  if (
    sessao.ordemFalaAtiva &&
    sessao.comAPalavra &&
    !idsSet.has(norm(sessao.comAPalavra)) &&
    papel !== 'juiz'
  ) {
    const cmdLower = String(texto || '').trim().toLowerCase();
    const excecoes = ['!pedirfala', '!mesa', '!placar', '!tribunal', '!ordemfala', '!vez', '!livrefala'];
    if (!excecoes.some((ex) => cmdLower.startsWith(ex))) {
      try {
        await deps.sock.sendMessage(chatId, { delete: msg.key });
      } catch (_) {}
      const agora = Date.now();
      const ultimoAviso = sessao.avisoOrdemCooldown.get(userReal) || 0;
      if (agora - ultimoAviso > 10000) {
        sessao.avisoOrdemCooldown.set(userReal, agora);
        await deps.sock.sendMessage(chatId, {
          text: `🤫 ${tag(userReal)}, agora quem fala é ${tag(sessao.comAPalavra)}. Use \`!pedirfala\` para entrar na fila.`,
          mentions: [userReal, norm(sessao.comAPalavra)]
        });
      }
      return true;
    }
  }

  return false;
}

export async function executarTribunal(msg, chatId, partId, texto, deps) {
  const existente = tribunaisAtivos.get(chatId);
  if (existente) {
    const bloqueado = await checarBloqueioGrupo(msg, chatId, partId, texto, deps, existente);
    if (bloqueado) return;
  }

  const partes = String(texto || '').trim().split(/\s+/);
  const sub = (partes[1] || '').toLowerCase();
  const sub2 = (partes[2] || '').toLowerCase();

  const idsSet = await coletarIdsUsuario(deps, chatId, partId, msg);
  const userReal = norm(await deps.resolverJidReal(deps.sock, chatId, partId).catch(() => partId));
  const nomeCriador = await resolveNomeSeguro(deps, chatId, userReal, msg.pushName);

  if (sub === 'ajuda' || sub === 'menu' || sub === 'help') {
    await deps.enviarSeguro(chatId, { text: menuTribunal() });
    return;
  }

  if (existente) {
    const papel = obterPapelUsuario(existente, idsSet);
    if (sub === 'status' || sub === 'mesa' || !sub) {
      const { texto: painel, mencoes } = montarPainelMesa(existente);
      await deps.sock.sendMessage(chatId, { text: painel, mentions: mencoes });
      return;
    }
    if (sub === 'comecar' || sub === 'começar' || sub === 'iniciar') {
      if (existente.fase === 'audiencia') {
        const { texto: painel, mencoes } = montarPainelMesa(existente);
        await deps.sock.sendMessage(chatId, { text: painel, mentions: mencoes });
        return;
      }
      if (!podeOrganizar(existente, idsSet, papel, false)) {
        await deps.enviarSeguro(chatId, { text: '⚠️ Só quem abriu o tribunal ou o Juiz pode iniciar a audiência.' });
        return;
      }
      await iniciarAudiencia(chatId, existente);
      return;
    }
    if (sub === 'entrar') {
      await processarComandoTribunal(msg, chatId, partId, '!entrar', '!entrar', false, deps);
      return;
    }
    if (sub === 'sair') {
      await processarComandoTribunal(msg, chatId, partId, '!sair', '!sair', false, deps);
      return;
    }
    if (sub === 'randomizar' || sub === 'sortear') {
      await processarRandomizar(chatId, existente, sub2, idsSet, papel, false);
      return;
    }
    if (sub === 'encerrar' || sub === 'fechar' || sub === 'cancelar') {
      if (!podeOrganizar(existente, idsSet, papel, false)) {
        await deps.enviarSeguro(chatId, { text: '⚠️ Só o Juiz ou quem abriu pode encerrar o tribunal.' });
        return;
      }
      tribunaisAtivos.delete(chatId);
      await deps.enviarSeguro(chatId, { text: '🚫 *Tribunal encerrado.*' });
      return;
    }
    await deps.enviarSeguro(chatId, {
      text: `⚖️ Já existe um tribunal rodando aqui! Use \`!mesa\` para ver o painel, \`!entrar\`, \`!sou <cargo>\`, \`!comecar\` ou \`!tribunal ajuda\`.`
    });
    return;
  }

  const ctx = deps.extrairContextInfo(msg);
  const textoCitado = extrairTextoCitado(ctx);
  const mencaoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;

  const ehSubAbrir = ['abrir', 'iniciar', 'comecar', 'começar', 'novo'].includes(sub);
  const bruto = String(texto || '')
    .trim()
    .split(/\s+/)
    .slice(ehSubAbrir ? 2 : 1)
    .filter((p) => !p.startsWith('@'))
    .join(' ')
    .trim();
  const motivo = (bruto || 'A definir (use !definircaso <título>)').slice(0, 140);

  const inscritos = new Map();
  inscritos.set(userReal, { id: userReal, nome: nomeCriador });

  let reuInicial = null;
  if (mencaoRaw) {
    const alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, mencaoRaw).catch(() => mencaoRaw));
    if (alvoReal) {
      const nomeAlvo = await resolveNomeSeguro(deps, chatId, alvoReal);
      const pessoaAlvo = { id: alvoReal, nome: nomeAlvo };
      inscritos.set(alvoReal, pessoaAlvo);
      if (alvoReal !== userReal) reuInicial = pessoaAlvo;
    }
  }

  const sessao = {
    sessionId: `${Date.now()}_${crypto.randomInt(1000, 9999)}`,
    chatId,
    criadorId: userReal,
    fase: 'preparacao',
    motivo,
    prova: textoCitado,
    ultimaProva: textoCitado ? { autor: 'Autos', texto: textoCitado } : null,
    inscritos,
    juiz: null,
    promotor: null,
    reu: reuInicial,
    advogado: null,
    jornalista: null,
    testemunha: null,
    oficial: null,
    jurados: [],
    cartasPorUser: new Map(),
    segredoTestemunha: '',
    testemunhaChamada: false,
    noticiasUsadas: 0,
    protestoUsado: false,
    subornoPendente: null,
    comAPalavra: null,
    filaFala: [],
    ordemFalaAtiva: false,
    avisoOrdemCooldown: new Map(),
    placasPorUser: new Map(),
    calados: new Set(),
    algemados: new Set(),
    pombos: new Set(),
    bonusCulpado: 0,
    bonusInocente: 0,
    votos: new Map(),
    deps
  };

  tribunaisAtivos.set(chatId, sessao);

  const abertura = [
    '⚖️ *GUILTY AS GURI — PREPARAÇÃO ABERTA (SEM TIMER)!*',
    '',
    `📋 *Caso:* ${motivo}`,
    reuInicial ? `🎯 *Réu pré-definido:* ${reuInicial.nome}` : null,
    textoCitado ? `📎 *Prova anexada:* "${textoCitado}"` : null,
    '',
    '🎭 *Como montar os papéis:*',
    '• Escolha seu próprio cargo: `!sou juiz` | `!sou promotor` | `!sou reu` | `!sou advogado` | `!sou jornalista` | `!sou testemunha` | `!sou oficial` | `!sou jurado`',
    '• Ou marque alguém: `!juiz @` | `!promotor @` | `!reu @` | `!advogado @` | `!jornalista @` | `!testemunha @` | `!oficial @` | `!jurado @`',
    '• Ou quem quiser jogar manda `!entrar` e depois sortear com `!randomizar` (só o resto) ou `!randomizar todos`!',
    '',
    '🃏 *Cartas:* Criem antes ou durante o jogo com `!criarcarta <texto>` (no grupo ou no PV do bot)!',
    '👉 Quando estiver tudo pronto, mandem **`!comecar`** (ou `!tribunal ajuda` para ver tudo).'
  ]
    .filter(Boolean)
    .join('\n');

  await deps.enviarSeguro(chatId, { text: abertura });
}

export async function processarPvTribunal(pvJid, partId, cmd, deps) {
  const texto = String(cmd || '').trim();
  if (!texto.startsWith('!')) return false;

  const partes = texto.split(/\s+/);
  const tok = partes[0].toLowerCase();
  const resto = texto.slice(partes[0].length).trim();

  if (!['!meupapel', '!meuscomandos', '!cartas', '!minhascartas', '!criarcarta', '!novacarta', '!tribunal'].includes(tok)) {
    return false;
  }

  if (tok === '!tribunal') {
    await deps.sock.sendMessage(pvJid, { text: menuTribunal() });
    return true;
  }

  const uNorm = norm(partId);
  let sessaoAlvo = null;
  let idNoTribunal = uNorm;
  let papel = null;

  for (const sessao of tribunaisAtivos.values()) {
    const ids = await coletarIdsUsuario(deps, sessao.chatId, uNorm);
    const p = obterPapelUsuario(sessao, ids);
    if (p || [...ids].some((id) => sessao.inscritos.has(id))) {
      sessaoAlvo = sessao;
      papel = p;
      const achouInscrito = [...ids].find((id) => sessao.inscritos.has(id));
      if (achouInscrito) idNoTribunal = achouInscrito;
      break;
    }
  }

  if (!sessaoAlvo && tribunaisAtivos.size === 1) {
    sessaoAlvo = [...tribunaisAtivos.values()][0];
  }

  if (!sessaoAlvo) {
    await deps.sock.sendMessage(pvJid, {
      text: '⚖️ Não encontrei nenhum tribunal ativo no momento. Abra um no grupo com `!tribunal abrir`.'
    });
    return true;
  }

  if (tok === '!criarcarta' || tok === '!novacarta') {
    if (!resto) {
      await deps.sock.sendMessage(pvJid, {
        text: '🃏 Escreva o conteúdo da carta! Ex: `!criarcarta Print do réu mandando +4 no amigo`'
      });
      return true;
    }
    const cartas = obterCartasUsuario(sessaoAlvo, idNoTribunal);
    cartas.push(resto.slice(0, 240));
    await deps.sock.sendMessage(pvJid, {
      text: `✅ Carta *#${cartas.length}* salva em segredo na sua mão!\n📜 _"${resto.slice(0, 240)}"_\n\nNo grupo, jogue com \`!carta ${cartas.length}\`.`
    });
    return true;
  }

  await deps.sock.sendMessage(pvJid, { text: montarTextoPvPapel(sessaoAlvo, papel, idNoTribunal) });
  return true;
}

export async function processarComandoTribunal(msg, chatId, partId, cmd, texto, autorizado, deps) {
  const sessao = tribunaisAtivos.get(chatId);
  const textoStr = String(texto || '').trim();
  const cmdLimpo = (cmd || '').trim();
  const partes = textoStr.split(/\s+/);
  const primeiroToken = (partes[0] || '').toLowerCase();
  const resto = textoStr.slice((partes[0] || '').length).trim();

  // !bolinha funciona em QUALQUER UM mesmo com ou sem tribunal ativo!
  if (primeiroToken === '!bolinha') {
    if (sessao) {
      const bloqueado = await checarBloqueioGrupo(msg, chatId, partId, texto, deps, sessao);
      if (bloqueado) return true;
    }
    const userReal = norm(await deps.resolverJidReal(deps.sock, chatId, partId).catch(() => partId));
    const nomeUser = await resolveNomeSeguro(deps, chatId, userReal, msg.pushName);
    const ctx = deps.extrairContextInfo(msg);
    const alvoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;
    if (!alvoRaw) {
      await deps.enviarSeguro(chatId, { text: '📄 Marque alguém (`!bolinha @pessoa`) ou responda qualquer mensagem para tacar a bolinha!' });
      return true;
    }
    const alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, alvoRaw).catch(() => alvoRaw));
    const nomeAlvo = await resolveNomeSeguro(deps, chatId, alvoReal);
    const frases = [
      `📄💥 *${nomeUser}* tacou uma bolinha de papel bem na testa de *${nomeAlvo}*!`,
      `📄🎯 *PLOC!* *${nomeUser}* acertou uma bolinha de papel na orelha de *${nomeAlvo}*!`,
      `📄💨 *${nomeUser}* jogou uma bolinha de papel em *${nomeAlvo}* bem no meio da sessão!`
    ];
    await deps.sock.sendMessage(chatId, {
      text: frases[crypto.randomInt(0, frases.length)],
      mentions: [userReal, alvoReal]
    });
    return true;
  }

  if (!sessao) return false;

  // Intercepta !calar, !pombo e !ordemfala ANTES de qualquer comando!
  const bloqueado = await checarBloqueioGrupo(msg, chatId, partId, texto, deps, sessao);
  if (bloqueado) return true;

  const comandosValidos = new Set([
    '!entrar', '!sair', '!randomizar', '!sortearcargos',
    '!sou', '!escolher', '!removercargo',
    '!juiz', '!promotor', '!reu', '!réu', '!advogado', '!jornalista', '!testemunha', '!oficial', '!jurado',
    '!comecar', '!começar', '!iniciar', '!cancelar', '!encerrar',
    '!definircaso', '!caso', '!mesa', '!elenco', '!placar',
    '!meupapel', '!meuscomandos', '!cartas', '!minhascartas', '!criarcarta', '!novacarta', '!cartasprontas',
    '!pedirfala', '!vez', '!livrefala', '!ordemfala',
    '!calar', '!descalar', '!descartar', '!chamar', '!martelo', '!veredito',
    '!carta', '!usarcarta', '!provar', '!protesto',
    '!subornar', '!aceitar', '!aceitarsuborno', '!recusar', '!recusarsuborno',
    '!noticia',
    '!algemar', '!soltar', '!pombo', '!despombo',
    '!culpado', '!inocente', '!fuji', '!placa', '!tempo'
  ]);

  if (!comandosValidos.has(primeiroToken)) return false;

  const idsSet = await coletarIdsUsuario(deps, chatId, partId, msg);
  const userReal = norm(await deps.resolverJidReal(deps.sock, chatId, partId).catch(() => partId));
  const nomeUser = await resolveNomeSeguro(deps, chatId, userReal, msg.pushName);
  const papel = obterPapelUsuario(sessao, idsSet);

  // Checa se usuario esta algemado (bloqueia acoes do jogo, exceto Juiz/ADM/ver painel)
  const livreDeAlgema = ['!mesa', '!elenco', '!placar', '!caso', '!meupapel', '!minhascartas', '!cartas', '!encerrar', '!cancelar', '!soltar'].includes(primeiroToken);
  if (!livreDeAlgema && papel !== 'juiz' && [...idsSet].some((id) => sessao.algemados.has(id))) {
    await deps.enviarSeguro(chatId, { text: `⛓️ Silêncio, *${nomeUser}*! Você está algemado até o Oficial ou Juiz mandar \`!soltar\`.` });
    return true;
  }

  // --- ENTRAR / SAIR / RANDOMIZAR / AUTO-SELEÇÃO DE CARGO ---
  if (primeiroToken === '!entrar') {
    const cargoArg = (partes[1] || '').toLowerCase();
    if (cargoArg && CARGOS_VALIDOS[cargoArg]) {
      // Atalho: !entrar jornalista
      return await processarComandoTribunal(msg, chatId, partId, `!sou ${cargoArg}`, `!sou ${cargoArg}`, autorizado, deps);
    }
    if (sessao.inscritos.has(userReal)) {
      await deps.enviarSeguro(chatId, { text: `ℹ️ *${nomeUser}*, você já está inscrito (${sessao.inscritos.size} na lista).` });
      return true;
    }
    sessao.inscritos.set(userReal, { id: userReal, nome: nomeUser });
    await deps.enviarSeguro(chatId, {
      text: `🎟️ *${nomeUser}* entrou no Tribunal! (${sessao.inscritos.size} inscritos)\n_Use \`!sou <cargo>\` para escolher seu papel, ou \`!randomizar\` / \`!randomizar todos\` para sortear._`
    });
    return true;
  }

  if (primeiroToken === '!sair') {
    sessao.inscritos.delete(userReal);
    removerPessoaDeCargos(sessao, userReal);
    await deps.enviarSeguro(chatId, { text: `🚪 *${nomeUser}* saiu do Tribunal.` });
    return true;
  }

  if (primeiroToken === '!randomizar' || primeiroToken === '!sortearcargos') {
    await processarRandomizar(chatId, sessao, partes[1], idsSet, papel, autorizado);
    return true;
  }

  if (primeiroToken === '!sou' || primeiroToken === '!escolher') {
    const cargoRaw = (partes[1] || '').toLowerCase();
    const cargo = CARGOS_VALIDOS[cargoRaw];
    if (!cargo) {
      await deps.enviarSeguro(chatId, {
        text: `🎭 Escolha um cargo válido: \`!sou juiz\`, \`!sou promotor\`, \`!sou reu\`, \`!sou advogado\`, \`!sou jornalista\`, \`!sou testemunha\`, \`!sou oficial\`, \`!sou jurado\` ou \`!sou plateia\`.`
      });
      return true;
    }
    if (sessao.fase !== 'preparacao' && !autorizado && papel !== 'juiz') {
      await deps.enviarSeguro(chatId, { text: '⚠️ A audiência já começou! Só o Juiz ou ADM pode trocar cargos agora.' });
      return true;
    }
    if (cargo !== 'jurado' && cargo !== 'plateia') {
      const ocupante = cargoEstaOcupado(sessao, cargo);
      if (ocupante && !idsSet.has(norm(ocupante.id))) {
        await deps.enviarSeguro(chatId, {
          text: `⚠️ O cargo *${LABELS_CARGO[cargo]}* já está ocupado por *${ocupante.nome}*! Escolha outro ou peça ao Host/Juiz/ADM para trocar.`
        });
        return true;
      }
    }
    atribuirCargoPessoa(sessao, cargo, { id: userReal, nome: nomeUser });
    await deps.enviarSeguro(chatId, {
      text: `🎭 *${nomeUser}* escolheu ser *${LABELS_CARGO[cargo]}*!`
    });
    return true;
  }

  if (['!juiz', '!promotor', '!reu', '!réu', '!advogado', '!jornalista', '!testemunha', '!oficial', '!jurado', '!removercargo'].includes(primeiroToken)) {
    if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
      await deps.enviarSeguro(chatId, { text: '⚠️ Só quem abriu o tribunal, o Juiz ou um ADM pode definir o cargo de outra pessoa. Para escolher o seu próprio, use `!sou <cargo>`.' });
      return true;
    }
    const ctx = deps.extrairContextInfo(msg);
    const alvoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;
    if (!alvoRaw) {
      await deps.enviarSeguro(chatId, { text: `🎭 Marque a pessoa (\`${primeiroToken} @pessoa\`) ou responda uma mensagem dela.` });
      return true;
    }
    const alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, alvoRaw).catch(() => alvoRaw));
    const nomeAlvo = await resolveNomeSeguro(deps, chatId, alvoReal);

    if (primeiroToken === '!removercargo') {
      removerPessoaDeCargos(sessao, alvoReal);
      await deps.enviarSeguro(chatId, { text: `👤 *${nomeAlvo}* foi removido(a) do cargo e voltou para a plateia.` });
      return true;
    }

    const cargo = CARGOS_VALIDOS[primeiroToken.slice(1)];
    atribuirCargoPessoa(sessao, cargo, { id: alvoReal, nome: nomeAlvo });
    await deps.sock.sendMessage(chatId, {
      text: `🎭 *Cargo definido!* ${tag(alvoReal)} agora é *${LABELS_CARGO[cargo]}*!`,
      mentions: [alvoReal]
    });
    return true;
  }

  // --- COMECAR / ENCERRAR ---
  if (primeiroToken === '!comecar' || primeiroToken === '!começar' || primeiroToken === '!iniciar') {
    if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
      await deps.enviarSeguro(chatId, { text: '⚠️ Só quem abriu o tribunal, o Juiz ou um ADM pode iniciar a audiência.' });
      return true;
    }
    if (sessao.fase === 'audiencia') {
      const { texto: painel, mencoes } = montarPainelMesa(sessao);
      await deps.sock.sendMessage(chatId, { text: painel, mentions: mencoes });
      return true;
    }
    const faltando = [];
    if (!sessao.juiz) faltando.push('Juiz (`!sou juiz` ou `!juiz @`)');
    if (!sessao.promotor) faltando.push('Promotor (`!sou promotor` ou `!promotor @`)');
    if (!sessao.reu) faltando.push('Réu (`!sou reu` ou `!reu @`)');
    if (faltando.length) {
      await deps.enviarSeguro(chatId, {
        text: `⚠️ Antes de começar, defina (ou use \`!randomizar\`):\n• ${faltando.join('\n• ')}`
      });
      return true;
    }
    await iniciarAudiencia(chatId, sessao);
    return true;
  }

  if (primeiroToken === '!encerrar' || primeiroToken === '!cancelar') {
    if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
      await deps.enviarSeguro(chatId, { text: '👨‍⚖️ Só o Juiz, quem abriu ou um ADM pode encerrar.' });
      return true;
    }
    tribunaisAtivos.delete(chatId);
    await deps.enviarSeguro(chatId, { text: `🔨 *Tribunal encerrado por ${nomeUser}!*` });
    return true;
  }

  // --- CASO / MESA / PLACAR ---
  if (primeiroToken === '!definircaso') {
    if (!resto) {
      await deps.enviarSeguro(chatId, { text: '📋 Use: `!definircaso Título do caso` (ou responda uma msg para anexar como prova).' });
      return true;
    }
    sessao.motivo = resto.slice(0, 140);
    const citado = extrairTextoCitado(deps.extrairContextInfo(msg));
    if (citado) {
      sessao.prova = citado;
      sessao.ultimaProva = { autor: 'Autos', texto: citado };
    }
    await deps.enviarSeguro(chatId, { text: `📋 *Caso definido:* ${sessao.motivo}` });
    return true;
  }

  if (primeiroToken === '!caso' && resto) {
    sessao.motivo = resto.slice(0, 140);
    await deps.enviarSeguro(chatId, { text: `📋 *Caso atualizado:* ${sessao.motivo}` });
    return true;
  }

  if (primeiroToken === '!mesa' || primeiroToken === '!elenco' || primeiroToken === '!placar' || primeiroToken === '!caso') {
    const { texto: painel, mencoes } = montarPainelMesa(sessao);
    await deps.sock.sendMessage(chatId, { text: painel, mentions: mencoes });
    return true;
  }

  // --- ORGANIZAÇÃO DE FALA ---
  if (primeiroToken === '!pedirfala') {
    if (!sessao.filaFala.includes(userReal)) {
      sessao.filaFala.push(userReal);
    }
    const pos = sessao.filaFala.indexOf(userReal) + 1;
    await deps.sock.sendMessage(chatId, {
      text: `🙋 ${tag(userReal)} (${LABELS_CARGO[papel || 'plateia']}) entrou na fila de fala na posição *#${pos}*.`,
      mentions: [userReal]
    });
    return true;
  }

  if (primeiroToken === '!vez') {
    if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
      await deps.enviarSeguro(chatId, { text: '🚫 Só o Juiz, Host ou ADM organiza quem fala.' });
      return true;
    }
    const ctx = deps.extrairContextInfo(msg);
    const alvoRaw = ctx?.mentionedJid?.[0] || ctx?.participant;
    let alvoReal = null;
    if (alvoRaw) {
      alvoReal = norm(await deps.resolverJidReal(deps.sock, chatId, alvoRaw).catch(() => alvoRaw));
      sessao.filaFala = sessao.filaFala.filter((id) => norm(id) !== alvoReal);
    } else {
      alvoReal = sessao.filaFala.shift() || null;
    }

    if (!alvoReal) {
      await deps.enviarSeguro(chatId, { text: '🎙️ Fila de fala vazia. Marque alguém (`!vez @pessoa`) ou aguarde `!pedirfala`.' });
      return true;
    }
    sessao.comAPalavra = alvoReal;
    const papelAlvo = obterPapelUsuario(sessao, alvoReal) || 'plateia';
    await deps.sock.sendMessage(chatId, {
      text: `🎙️ *COM A PALAVRA AGORA:*\n👤 ${tag(alvoReal)}\n🏷️ *Cargo:* ${LABELS_CARGO[papelAlvo]}`,
      mentions: [alvoReal]
    });
    return true;
  }

  if (primeiroToken === '!livrefala') {
    if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
      await deps.enviarSeguro(chatId, { text: '🚫 Só o Juiz, Host ou ADM libera a fala.' });
      return true;
    }
    sessao.comAPalavra = null;
    await deps.enviarSeguro(chatId, { text: '🔓 *Palavra liberada!* Debate livre no plenário.' });
    return true;
  }

  if (primeiroToken === '!ordemfala') {
    if (!podeOrganizar(sessao, idsSet, papel, autorizado)) {
      await deps.enviarSeguro(chatId, { text: '🚫 Só o Juiz, Host ou ADM altera o modo de fala.' });
      return true;
    }
    const arg = (partes[1] || '').toLowerCase();
    if (arg === 'on' || arg === 'ativar') sessao.ordemFalaAtiva = true;
    else if (arg === 'off' || arg === 'desativar') sessao.ordemFalaAtiva = false;
    else sessao.ordemFalaAtiva = !sessao.ordemFalaAtiva;

    const botAdm = await verificarBotAdmin(deps.sock, chatId);
    await deps.enviarSeguro(chatId, {
      text: sessao.ordemFalaAtiva
        ? '🔒 *Modo Ordem de Fala ATIVADO!* Só o Juiz e quem estiver com `!vez` podem mandar mensagem.' + (!botAdm ? '\n⚠️ _Dê ADM ao bot para ele apagar mensagens fora da vez._' : '')
        : '🔓 *Modo Ordem de Fala DESATIVADO!* Todos podem falar livremente.'
    });
    return true;
  }

  // --- CARTAS FEITAS POR VOCÊS ---
  if (primeiroToken === '!meupapel' || primeiroToken === '!meuscomandos' || primeiroToken === '!cartas' || primeiroToken === '!minhascartas') {
    const okPv = await enviarPvSeguro(deps, chatId, userReal, montarTextoPvPapel(sessao, papel, userReal));
    if (okPv) {
      await deps.enviarSeguro(chatId, { react: { text: '📩', key: msg.key } });
    } else {
      await deps.enviarSeguro(chatId, { text: `⚠️ *${nomeUser}*, mande um "oi" no privado do bot e digite \`!meupapel\` lá!` });
    }
    return true;
  }

  if (primeiroToken === '!criarcarta' || primeiroToken === '!novacarta') {
    const ctx = deps.extrairContextInfo(msg);
    const mencaoRaw = ctx?.mentionedJid?.[0];
    let donoId = userReal;
    let donoNome = nomeUser;
    let textoCarta = resto;

    if (mencaoRaw && podeOrganizar(sessao, idsSet, papel, autorizado)) {
      donoId = norm(await deps.resolverJidReal(deps.sock, chatId, mencaoRaw).catch(() => mencaoRaw));
      donoNome = await resolveNomeSeguro(deps, chatId, donoId);
      textoCarta = textoCarta.replace(/@\d+/g, '').replace(/^\s*\|/, '').trim();
    }

    if (!textoCarta) {
      await deps.enviarSeguro(chatId, {
        text: '🃏 Use: `!criarcarta texto da carta` (ou no PV do bot em segredo!).\nJuiz/Host também pode dar pra outro: `!criarcarta @pessoa | texto da carta`'
      });
      return true;
    }

    const cartas = obterCartasUsuario(sessao, donoId);
    cartas.push(textoCarta.slice(0, 240));

    let apagou = false;
    try {
      await deps.sock.sendMessage(chatId, { delete: msg.key });
      apagou = true;
    } catch (_) {}

    await deps.enviarSeguro(chatId, {
      text: `🃏 Carta *#${cartas.length}* salva na mão de *${donoNome}*!` + (apagou ? ' _[apagada por sigilo]_' : '')
    });
    return true;
  }

  if (primeiroToken === '!cartasprontas') {
    const cartas = obterCartasUsuario(sessao, userReal);
    const sorteadas = embaralhar(CARTAS_EVIDENCIA).slice(0, 3);
    cartas.push(...sorteadas);
    await enviarPvSeguro(deps, chatId, userReal, montarTextoPvPapel(sessao, papel, userReal));
    await deps.enviarSeguro(chatId, { text: `🃏 *${nomeUser}* puxou 3 cartas prontas (enviadas no PV)!` });
    return true;
  }

  if (primeiroToken === '!carta' || primeiroToken === '!usarcarta') {
    const cartas = obterCartasUsuario(sessao, userReal);
    if (!cartas.length) {
      await deps.enviarSeguro(chatId, { text: `🃏 *${nomeUser}*, você ainda não criou cartas! Use \`!criarcarta texto\` (aqui ou no PV) ou \`!cartasprontas\`.` });
      return true;
    }
    const idx = parseInt(partes[1], 10) - 1;
    if (isNaN(idx) || !cartas[idx]) {
      await deps.enviarSeguro(chatId, { text: `⚠️ Use \`!carta 1\` até \`!carta ${cartas.length}\` (confira com \`!meupapel\`).` });
      return true;
    }
    const [cartaTxt] = cartas.splice(idx, 1);
    sessao.ultimaProva = { autor: nomeUser, texto: cartaTxt };
    const emoji = papel === 'promotor' ? '⚔️' : papel === 'advogado' ? '🛡️' : '🃏';
    await deps.enviarSeguro(chatId, {
      text: `${emoji} *CARTA JOGADA POR ${nomeUser} (${LABELS_CARGO[papel || 'plateia']}):*\n🃏 _"${cartaTxt}"_`
    });
    return true;
  }

  // --- AÇÕES DO JUIZ ---
  if (primeiroToken === '!tempo') {
    await deps.enviarSeguro(chatId, { text: '♾️ Este tribunal está no modo **sem tempo**! O debate só termina quando o Juiz bater o `!martelo` ou der `!veredito`.' });
    return true;
  }

  if (primeiroToken === '!calar' || primeiroToken === '!descalar') {
    if (papel !== 'juiz' && !autorizado) {
      await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz${sessao.juiz ? ` *${sessao.juiz.nome}*` : ''} (ou ADM) pode ${primeiroToken === '!calar' ? 'calar' : 'descalar'}!` });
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

    if (primeiroToken === '!calar') {
      sessao.calados.add(alvoReal);
      const botAdm = await verificarBotAdmin(deps.sock, chatId);
      await deps.sock.sendMessage(chatId, {
        text: `🔇 *ORDEM DE SILÊNCIO!* ${tag(alvoReal)} (*${nomeAlvo}*) foi calado(a). Qualquer mensagem enviada será apagada até \`!descalar\`!` + (!botAdm ? '\n⚠️ _Bot precisa ser ADM do grupo para apagar!_' : ''),
        mentions: [alvoReal]
      });
    } else {
      sessao.calados.delete(alvoReal);
      await deps.sock.sendMessage(chatId, {
        text: `🔊 ${tag(alvoReal)} (*${nomeAlvo}*) teve a voz devolvida!`,
        mentions: [alvoReal]
      });
    }
    return true;
  }

  if (primeiroToken === '!descartar') {
    if (papel !== 'juiz') {
      await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz pode descartar provas!` });
      return true;
    }
    if (!sessao.ultimaProva) {
      await deps.enviarSeguro(chatId, { text: 'ℹ️ Nenhuma prova recente para jogar no lixo.' });
      return true;
    }
    const descartada = sessao.ultimaProva;
    sessao.ultimaProva = null;
    await deps.enviarSeguro(chatId, {
      text: `🗑️ *PROVA DESCARTADA!* Juiz *${nomeUser}* jogou fora a prova de ${descartada.autor}: _"${descartada.texto}"_ — "Ridícula!"`
    });
    return true;
  }

  if (primeiroToken === '!chamar') {
    if (papel !== 'juiz') {
      await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz pode chamar a Testemunha!` });
      return true;
    }
    if (!sessao.testemunha) {
      await deps.enviarSeguro(chatId, { text: 'ℹ️ Não há Testemunha definida nesta sessão.' });
      return true;
    }
    sessao.testemunhaChamada = true;
    await deps.sock.sendMessage(chatId, {
      text: `🗣️ *TESTEMUNHA NO BANCO!* Juiz *${nomeUser}* chamou ${tag(sessao.testemunha.id)} (*${sessao.testemunha.nome}*) para depor!`,
      mentions: [sessao.testemunha.id]
    });
    return true;
  }

  if (primeiroToken === '!martelo' || primeiroToken === '!veredito') {
    if (papel !== 'juiz' && !autorizado) {
      await deps.enviarSeguro(chatId, { text: `👨‍⚖️ Só o Juiz pode bater o martelo final!` });
      return true;
    }
    if (primeiroToken === '!veredito') {
      if (!resto) {
        await deps.enviarSeguro(chatId, { text: '🔨 Escreva a sentença! Ex: `!veredito Culpado! Vai pagar o lanche da call`' });
        return true;
      }
      await finalizarSentenca(chatId, sessao, 'custom', resto);
      return true;
    }
    const arg = (partes[1] || '').toLowerCase();
    const p = calcularPlacar(sessao);
    let escolhido = p.vencedor === 'empate' ? 'inocente' : p.vencedor;
    if (arg === 'culpado' || arg === '1') escolhido = 'culpado';
    else if (arg === 'inocente' || arg === '2') escolhido = 'inocente';
    else if (arg === 'fuji' || arg === 'fujinuma' || arg === '3') escolhido = 'fuji';
    else if (resto) {
      await finalizarSentenca(chatId, sessao, 'custom', resto);
      return true;
    }
    await finalizarSentenca(chatId, sessao, escolhido);
    return true;
  }

  // --- PROMOTOR & ADVOGADO ---
  if (primeiroToken === '!provar') {
    if (papel !== 'promotor' && papel !== 'advogado') {
      await deps.enviarSeguro(chatId, { text: 'ℹ️ Só o Promotor e o Advogado podem anexar provas com `!provar`.' });
      return true;
    }
    const arg = resto.slice(0, 260);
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

  // --- SUBORNO (QUEM DECIDE COMPRAR OU NÃO É O JUIZ!) ---
  if (primeiroToken === '!subornar') {
    if (!sessao.juiz) {
      await deps.enviarSeguro(chatId, { text: '👨‍⚖️ Ainda não há um Juiz definido para receber o suborno!' });
      return true;
    }
    if (papel === 'juiz') {
      await deps.enviarSeguro(chatId, { text: '👨‍⚖️ Você é o Juiz! Não dá pra subornar a si mesmo.' });
      return true;
    }
    const oferta = resto.replace(/@\d+/g, '').trim() || '15 XP + cafezinho por baixo dos panos';
    sessao.subornoPendente = {
      deId: userReal,
      deNome: nomeUser,
      dePapel: papel || 'plateia',
      oferta
    };
    await deps.sock.sendMessage(chatId, {
      text:
        `💼 *PROPOSTA DE SUBORNO NA MESA!*\n` +
        `• *De:* ${tag(userReal)} (${LABELS_CARGO[papel || 'plateia']})\n` +
        `• *Para:* ${tag(sessao.juiz.id)} (👨‍⚖️ Juiz)\n` +
        `• *Oferta:* "${oferta}"\n\n` +
        `👨‍⚖️ *${sessao.juiz.nome}*, você escolhe se compra ou não: mande \`!aceitar\` ou \`!recusar\`!`,
      mentions: [userReal, sessao.juiz.id]
    });
    return true;
  }

  if (['!aceitar', '!aceitarsuborno', '!recusar', '!recusarsuborno'].includes(primeiroToken)) {
    if (papel !== 'juiz') {
      await deps.enviarSeguro(chatId, { text: '👨‍⚖️ Quem escolhe se aceita/compra o suborno é somente o *Juiz*!' });
      return true;
    }
    if (!sessao.subornoPendente) {
      await deps.enviarSeguro(chatId, { text: '💼 Não há nenhum suborno pendente agora.' });
      return true;
    }
    const sub = sessao.subornoPendente;
    sessao.subornoPendente = null;

    if (primeiroToken.startsWith('!aceitar')) {
      if (sub.dePapel === 'promotor') sessao.bonusCulpado += 2;
      else sessao.bonusInocente += 2;
      await deps.sock.sendMessage(chatId, {
        text: `🤑 *SUBORNO ACEITO!* O Juiz *${nomeUser}* comprou a proposta de ${tag(sub.deId)} ("${sub.oferta}")!`,
        mentions: [sub.deId]
      });
    } else {
      await deps.sock.sendMessage(chatId, {
        text: `⚖️ *SUBORNO RECUSADO!* O Juiz *${nomeUser}* rejeitou a tentativa de ${tag(sub.deId)} ("${sub.oferta}")!`,
        mentions: [sub.deId]
      });
    }
    return true;
  }

  // --- JORNALISTA ---
  if (primeiroToken === '!noticia') {
    if (papel !== 'jornalista') {
      await deps.enviarSeguro(chatId, { text: sessao.jornalista ? `📰 Só o Jornalista *${sessao.jornalista.nome}* pode publicar notícias!` : 'ℹ️ Não há Jornalista definido nesta sessão.' });
      return true;
    }
    if (sessao.noticiasUsadas >= 3) {
      await deps.enviarSeguro(chatId, { text: '⚠️ Você já publicou suas 3 notícias urgentes!' });
      return true;
    }
    const arg = resto.slice(0, 220);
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

  // --- OFICIAL DE JUSTICA / JUIZ: ALGEMAR, SOLTAR, POMBO ---
  if (['!algemar', '!soltar', '!pombo', '!despombo'].includes(primeiroToken)) {
    const podePomboOuAlgemar = papel === 'oficial' || papel === 'juiz' || autorizado;
    if (!podePomboOuAlgemar) {
      await deps.enviarSeguro(chatId, { text: sessao.oficial ? `🐶 Só o Oficial *${sessao.oficial.nome}* ou o Juiz tem esse poder!` : 'ℹ️ Só o Oficial de Justiça, Juiz ou ADM usa esse comando.' });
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

    if (primeiroToken === '!soltar') {
      sessao.algemados.delete(alvoReal);
      sessao.pombos.delete(alvoReal);
      if (papel === 'juiz' || autorizado) sessao.calados.delete(alvoReal);
      await deps.sock.sendMessage(chatId, {
        text: `🔓 *${nomeUser}* soltou ${tag(alvoReal)} (*${nomeAlvo}*)!`,
        mentions: [alvoReal]
      });
      return true;
    }

    if (primeiroToken === '!despombo') {
      sessao.pombos.delete(alvoReal);
      await deps.sock.sendMessage(chatId, {
        text: `🧑 ${tag(alvoReal)} (*${nomeAlvo}*) voltou a ser humano!`,
        mentions: [alvoReal]
      });
      return true;
    }

    if (sessao.juiz && norm(sessao.juiz.id) === alvoReal && papel !== 'juiz' && !autorizado) {
      await deps.enviarSeguro(chatId, { text: `🦅 *${nomeUser}* tentou usar \`${primeiroToken}\` no Juiz *${sessao.juiz.nome}* e levou uma martelada de volta!` });
      return true;
    }

    if (primeiroToken === '!algemar') {
      sessao.algemados.add(alvoReal);
      await deps.sock.sendMessage(chatId, {
        text: `⛓️ *ALGEMADO!* *${nomeUser}* algemou ${tag(alvoReal)} (*${nomeAlvo}*) até \`!soltar\`!`,
        mentions: [alvoReal]
      });
    } else if (primeiroToken === '!pombo') {
      sessao.pombos.add(alvoReal);
      const botAdm = await verificarBotAdmin(deps.sock, chatId);
      await deps.sock.sendMessage(chatId, {
        text: `🪄🐦 *VIROU POMBO!* *${nomeUser}* transformou ${tag(alvoReal)} (*${nomeAlvo}*) em pombo! Tudo que mandar será apagado e virará "pruuu pruuu"!` + (!botAdm ? '\n⚠️ _Bot precisa ser ADM do grupo para apagar a msg original!_' : ''),
        mentions: [alvoReal]
      });
    }
    return true;
  }

  // --- JÚRI / PLATEIA (AO VIVO) ---
  if (primeiroToken === '!placa') {
    const usadasPlaca = sessao.placasPorUser.get(userReal) || 0;
    if (usadasPlaca >= 2) {
      await deps.enviarSeguro(chatId, { text: '⚠️ Você já levantou 2 plaquinhas neste julgamento!' });
      return true;
    }
    const frase = resto.slice(0, 80);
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
    await deps.enviarSeguro(chatId, {
      react: { text: opcao === 'culpado' ? '🔨' : opcao === 'inocente' ? '🛡️' : '🤡', key: msg.key }
    });
    return true;
  }

  return false;
}
