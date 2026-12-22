import fs from 'fs';
import { exec } from 'child_process';
import { carregarHall } from './xp.js';
import { obterUltimaAtividadePorChat } from './analytics.js';

const ARQ_CUSTOM_CMDS = './comandos-custom.json';
const ARQ_ANALYTICS = './analytics.json';
const ARQ_TESTES = './comandos-teste.json';

const cdCustom = new Map();

export function lerComandosCustom() {
    if (!fs.existsSync(ARQ_CUSTOM_CMDS)) {
        fs.writeFileSync(ARQ_CUSTOM_CMDS, JSON.stringify([], null, 2));
        return [];
    }
    try {
        const arr = JSON.parse(fs.readFileSync(ARQ_CUSTOM_CMDS, 'utf8'));
        return Array.isArray(arr) ? arr : [];
    } catch (_) {
        return [];
    }
}

function salvarComandosCustom(lista) {
    fs.writeFileSync(ARQ_CUSTOM_CMDS, JSON.stringify(lista, null, 2));
}

const CATALOGO_COMANDOS = [
    { cmd: '!menu', cat: 'Público', desc: 'Mostra o menu do bot' },
    { cmd: '!ranking', cat: 'Público', desc: 'Imagem do Top 10 (figurinhas não contam)' },
    { cmd: '!xp', cat: 'Público', desc: 'Mostra XP, patente e ofensiva' },
    { cmd: '!perfil', cat: 'Público', desc: 'Card visual de perfil do membro' },
    { cmd: '!conquistas', cat: 'Público', desc: 'Suas conquistas e progresso' },
    { cmd: '!campeoes', cat: 'Público', desc: 'Hall da Fama semanal' },
    { cmd: '!meuticket', cat: 'Público', desc: 'Sua situação no sorteio atual' },
    { cmd: '!participantes', cat: 'Público', desc: 'Total de inscritos e tickets' },
    { cmd: '!tribunal', cat: 'Diversão', desc: 'Abre o Tribunal estilo Guilty as Sock!' },
    { cmd: '!qc', cat: 'Diversão', desc: 'Figurinha de citação' },
    { cmd: '!qi', cat: 'Diversão', desc: 'Medidor de Cérebro Lisinho' },
    { cmd: '!fig', cat: 'Diversão', desc: 'Transforma imagem/vídeo em figurinha' },
    { cmd: '!desaparecido', cat: 'Diversão', desc: 'Cartaz de membro sumido' },
    { cmd: '!reset', cat: 'Público', desc: 'Reseta os próprios dados (confirmação dupla)' },
    { cmd: '!abrir / !abrirsilencioso', cat: 'Admin', desc: 'Abre fila do sorteio' },
    { cmd: '!fechar', cat: 'Admin', desc: 'Fecha fila do sorteio' },
    { cmd: '!ultimoato', cat: 'Admin', desc: '3 min de caos em outro grupo (2x, figs, sem insights)' },
    { cmd: '!fecharultimoato', cat: 'Admin', desc: 'Encerra o Último Ato antes dos 3 min' },
    { cmd: '!fecharrankings', cat: 'Admin', desc: 'Fecha total os 2 rankings (msgs + XP)' },
    { cmd: '!abrirrankings', cat: 'Admin', desc: 'Reabre os 2 rankings' },
    { cmd: '!resetrankings', cat: 'Admin', desc: 'Reseta os 2 rankings manualmente' },
    { cmd: '!horadourada <min>', cat: 'Admin', desc: 'Ativa 2x pontos temporário' },
    { cmd: '!darconquista @p <id>', cat: 'Admin', desc: 'Entrega conquista manualmente' },
    { cmd: '!adv / !adv2 / !advs / !tiraradv', cat: 'Moderação', desc: 'Sistema de advertências sem marcação' },
    { cmd: '!blacklist add/remove/list', cat: 'Moderação', desc: 'Bloqueio do sorteio' },
    { cmd: '!antilink on/off', cat: 'Moderação', desc: 'Filtro de links externos' },
    { cmd: '!antinsfw on/off', cat: 'Moderação', desc: 'Filtro gore / +18' },
    { cmd: '!insights', cat: 'Admin', desc: 'Resumo de atividade do grupo' },
    { cmd: '!statusbot / !status / !logs', cat: 'Sistema', desc: 'Saúde do bot e do servidor' }
];

const CMD_SEGUROS = {
    'pm2 status': 'pm2 status',
    'pm2 logs': 'pm2 logs meu-bot --nostream --lines 40',
    'pm2 restart': 'pm2 restart meu-bot',
    'git status': 'git status -s',
    'git log': 'git log -n 10 --oneline',
    'git diff': 'git diff --stat',
    'git pull': 'git pull --rebase --autostash origin main',
    'check': 'node --check index.js && node --check xp.js && node --check tribunal.js && node --check painel-api.js && echo "OK: todos os arquivos válidos!"',
    'ram': 'free -h',
    'disco': 'df -h ~',
    'arquivos': 'ls -lh --group-directories-first',
    'uptime': 'uptime',
    'auto-commit-log': 'tail -n 30 auto-commit.log 2>/dev/null || echo "(sem auto-commit.log)"'
};

export async function processarComandoCustom(msg, chatId, participanteId, cmd, autorizado, deps) {
    if (!cmd || !cmd.startsWith('!')) return false;
    const tok = cmd.trim().split(/\s+/)[0].toLowerCase();
    const lista = lerComandosCustom();
    const achado = lista.find(c => c.ativo !== false && String(c.trigger || '').toLowerCase() === tok);
    if (!achado) return false;
    if (achado.soAdmin && !autorizado) return false;

    const cdSeg = Math.max(0, Number(achado.cooldown) || 0);
    if (!autorizado && cdSeg > 0) {
        const k = `${chatId}_${participanteId}_${tok}`;
        const ult = cdCustom.get(k) || 0;
        if (Date.now() - ult < cdSeg * 1000) return true;
        cdCustom.set(k, Date.now());
    }

    const nome = msg.pushName || 'Membro';
    const resposta = String(achado.resposta || '')
        .replace(/\{nome\}/gi, nome)
        .replace(/\{data\}/gi, new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }))
        .replace(/\{hora\}/gi, new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' }));

    await deps.enviarSeguro(chatId, { text: resposta });
    deps.registrarLog?.('CUSTOM', `${nome} usou comando custom ${tok}`);
    return true;
}

export function registrarRotasPainel(app, verificarSenha, deps) {
    const maskNum = (jid) => {
        if (typeof deps.mascararNumero === 'function') return maskNum(jid);
        const s = String(jid || '');
        const n = s.split('@')[0];
        if (s.endsWith('@lid')) return 'ID-' + n.slice(-5);
        return n.length < 8 ? n : n.slice(0, 4) + '****' + n.slice(-4);
    };
    const safeCall = (fn, fallback) => {
        try { return typeof fn === 'function' ? fn() : fallback; } catch (_) { return fallback; }
    };

    const mapaNomes = () => {
        const map = {};
        const rk = safeCall(deps.lerRanking, { usuarios: {} });
        for (const [id, u] of Object.entries(rk.usuarios || {})) {
            if (u?.nome) map[id] = u.nome;
        }
        const conq = safeCall(deps.lerConquistas, { usuarios: {} });
        for (const [id, u] of Object.entries(conq.usuarios || {})) {
            if (u?.nome && !map[id]) map[id] = u.nome;
        }
        return map;
    };

    app.get('/api/painel/overview', verificarSenha, (req, res) => {
        const dados = safeCall(deps.lerDados, {});
        const rk = safeCall(deps.lerRanking, { usuarios: {} });
        const seg = safeCall(deps.lerSeguranca, { advertencias: {}, blacklist: [] });
        const conq = safeCall(deps.lerConquistas, { usuarios: {} });
        const xp = safeCall(() => deps.carregarXp(deps.lerRanking), { usuarios: {} });
        const hall = safeCall(carregarHall, { temporadas: [] });
        const sock = deps.getSock?.();

        let totalAdvs = 0;
        for (const v of Object.values(seg.advertencias || {})) {
            const q = typeof deps.lerRegistroAdv === 'function'
                ? deps.lerRegistroAdv(v).qtd
                : (typeof v === 'number' ? v : Number(v?.qtd || 0));
            if (q > 0) totalAdvs++;
        }

        let ramUsadaMB = 0;
        try { ramUsadaMB = Math.round(process.memoryUsage().rss / 1024 / 1024); } catch (_) {}

        res.json({
            botConectado: Boolean(sock?.user),
            uptimeSeg: Math.floor(process.uptime()),
            ramMB: ramUsadaMB,
            cmdLivreHabilitado: process.env.HABILITAR_CMD_PAINEL === 'true',
            sorteio: {
                aberto: Boolean(dados.aberto),
                silencioso: Boolean(dados.silencioso),
                grupoId: dados.grupoId || '',
                horaDouradaAte: Number(dados.horaDouradaAte || 0),
                ultimoAtoAte: Number(dados.ultimoAtoAte || 0),
                ultimoAtoGrupoId: dados.ultimoAtoGrupoId || '',
                participantesCount: (dados.participantes || []).length
            },
            ranking: {
                ativo: Boolean(rk.ativo),
                rankingsFechados: Boolean(rk.rankingsFechados),
                grupoId: rk.grupoId || '',
                horaInicio: rk.horaInicio ?? 8,
                horaFim: rk.horaFim ?? 23,
                diasAtivos: Array.isArray(rk.diasAtivos) ? rk.diasAtivos : [0, 1, 2, 3, 4, 5, 6],
                ultimaSegundaResetada: rk.ultimaSegundaResetada || '',
                totalUsuarios: Object.keys(rk.usuarios || {}).length
            },
            seguranca: {
                antilink: Boolean(seg.antilink),
                antinsfw: Boolean(seg.antinsfw),
                totalAdvs,
                blacklistCount: (seg.blacklist || []).length
            },
            xpCount: Object.keys(xp.usuarios || {}).length,
            conquistasUsers: Object.keys(conq.usuarios || {}).length,
            hallTemporadas: (hall.temporadas || []).length,
            customCmdsCount: lerComandosCustom().length
        });
    });

    app.get('/api/painel/grupos', verificarSenha, async (req, res) => {
        const sock = deps.getSock?.();
        if (!sock) return res.json({ grupos: [] });
        try {
            const raw = await sock.groupFetchAllParticipating();
            const grupos = Object.entries(raw || {}).map(([id, meta]) => ({
                id,
                nome: meta.subject || '(sem nome)',
                membros: (meta.participants || []).length
            })).sort((a, b) => b.membros - a.membros);
            res.json({ grupos });
        } catch (e) {
            res.status(500).json({ erro: e.message });
        }
    });

    app.post('/api/painel/acao', verificarSenha, async (req, res) => {
        const { acao, chatId, minutos, valor, texto, ativo, horaInicio, horaFim, diasAtivos } = req.body || {};
        const sock = deps.getSock?.();
        const rk = deps.lerRanking();
        const dados = deps.lerDados();
        const seg = deps.lerSeguranca();
        const grupoPrincipal = rk.grupoId || dados.grupoId || '';

        try {
            if (acao === 'fecharrankings') {
                rk.rankingsFechados = true;
                deps.salvarRanking(rk, true);
                if (dados.ultimoAtoAte && typeof deps.finalizarUltimoAto === 'function') {
                    await deps.finalizarUltimoAto(true);
                }
                safeCall(deps.flushCachesPendentes);
                if (grupoPrincipal && sock) {
                    await deps.enviarSeguro(grupoPrincipal, { text: '🔒 *OS DOIS RANKINGS FORAM FECHADOS!* 🔒\n_Mensagens enviadas agora não contam mais nada (nem msgs, nem XP)._' });
                }
                return res.json({ ok: true, msg: 'Rankings fechados com sucesso!' });
            }

            if (acao === 'abrirrankings') {
                rk.rankingsFechados = false;
                deps.salvarRanking(rk, true);
                if (grupoPrincipal && sock) {
                    await deps.enviarSeguro(grupoPrincipal, { text: '🟢 *OS DOIS RANKINGS FORAM REABERTOS!* 🟢' });
                }
                return res.json({ ok: true, msg: 'Rankings abertos!' });
            }

            if (acao === 'resetrankings') {
                rk.usuarios = {};
                rk.rankingsFechados = false;
                deps.salvarRanking(rk, true);
                deps.iniciarSemana(deps.lerRanking);
                return res.json({ ok: true, msg: 'Rankings de Mensagens e XP semanal resetados!' });
            }

            if (acao === 'horadourada') {
                const mins = Math.max(1, Math.min(240, parseInt(minutos, 10) || 30));
                dados.horaDouradaAte = Date.now() + mins * 60 * 1000;
                deps.salvarDados(dados, true);
                if (grupoPrincipal && sock) {
                    await deps.enviarSeguro(grupoPrincipal, { text: `🌟 *HORA DOURADA ATIVADA POR ${mins} MINUTOS!* 🌟\nCada mensagem vale *2x pontos* no ranking e XP!` });
                }
                return res.json({ ok: true, msg: `Hora Dourada ligada por ${mins} min!` });
            }

            if (acao === 'fechardourada') {
                dados.horaDouradaAte = 0;
                deps.salvarDados(dados, true);
                if (grupoPrincipal && sock) {
                    await deps.enviarSeguro(grupoPrincipal, { text: '🔒 *Hora Dourada encerrada.*' });
                }
                return res.json({ ok: true, msg: 'Hora Dourada encerrada!' });
            }

            if (acao === 'ultimoato') {
                if (rk.rankingsFechados) return res.status(400).json({ erro: 'Reabra os rankings antes de iniciar o Último Ato!' });
                const alvo = chatId || grupoPrincipal;
                if (!alvo) return res.status(400).json({ erro: 'Escolha um grupo alvo!' });
                const mins = Math.max(1, Math.min(10, parseInt(minutos, 10) || 3));
                safeCall(deps.limparTimerUltimoAto);
                dados.ultimoAtoAte = Date.now() + mins * 60 * 1000;
                dados.ultimoAtoGrupoId = alvo;
                deps.salvarDados(dados, true);
                if (sock) {
                    await deps.enviarSeguro(alvo, {
                        text: `🔥⚡ *ÚLTIMO ATO INICIADO — ${mins} MINUTOS!* ⚡🔥\n\n• Spam liberado (sem anti-flood)\n• Figurinhas contando\n• *2x Mensagens e 2x XP* pro ranking oficial\n• Sem poluir o !insights`
                    });
                }
                return res.json({ ok: true, msg: `Último Ato iniciado por ${mins} min!` });
            }

            if (acao === 'fecharultimoato') {
                if (typeof deps.finalizarUltimoAto === 'function') {
                    await deps.finalizarUltimoAto(true);
                } else {
                    dados.ultimoAtoAte = 0;
                    dados.ultimoAtoGrupoId = '';
                    deps.salvarDados(dados, true);
                }
                return res.json({ ok: true, msg: 'Último Ato encerrado!' });
            }

            if (acao === 'antilink') {
                seg.antilink = Boolean(valor);
                deps.salvarSeguranca(seg);
                return res.json({ ok: true, msg: `Anti-Link ${seg.antilink ? 'ativado' : 'desativado'}!` });
            }

            if (acao === 'antinsfw') {
                seg.antinsfw = Boolean(valor);
                deps.salvarSeguranca(seg);
                return res.json({ ok: true, msg: `Anti-NSFW ${seg.antinsfw ? 'ativado' : 'desativado'}!` });
            }

            if (acao === 'rankingauto') {
                if (typeof ativo === 'boolean') rk.ativo = ativo;
                if (Number.isInteger(horaInicio) && horaInicio >= 0 && horaInicio <= 23) rk.horaInicio = horaInicio;
                if (Number.isInteger(horaFim) && horaFim >= 0 && horaFim <= 23) rk.horaFim = horaFim;
                if (Array.isArray(diasAtivos)) rk.diasAtivos = diasAtivos.filter(d => d >= 0 && d <= 6);
                deps.salvarRanking(rk, true);
                return res.json({ ok: true, msg: 'Configurações do ranking automático salvas!' });
            }

            if (acao === 'enviarmsg') {
                const alvo = chatId || grupoPrincipal;
                if (!alvo || !texto || !sock) return res.status(400).json({ erro: 'Grupo ou texto inválido.' });
                await deps.enviarSeguro(alvo, { text: String(texto).slice(0, 2000) });
                return res.json({ ok: true, msg: 'Mensagem enviada no grupo!' });
            }

            if (acao === 'enviarpreviewranking') {
                const alvo = chatId || grupoPrincipal;
                if (!alvo || !sock) return res.status(400).json({ erro: 'Grupo indisponível.' });
                let users = Object.values(rk.usuarios || {});
                if (users.length === 0) {
                    users = [
                        { id: '1@s.whatsapp.net', nome: 'Carlos Silva', mensagens: 187 },
                        { id: '2@s.whatsapp.net', nome: 'Marina Souza', mensagens: 142 },
                        { id: '3@s.whatsapp.net', nome: 'Pedro Oliveira', mensagens: 118 }
                    ];
                }
                const buf = deps.gerarImagemRanking(users, 'Preview do Painel');
                await sock.sendMessage(alvo, { image: buf, mimetype: 'image/png', caption: '📊 *RANKING DE ATIVIDADE (Preview)*' });
                return res.json({ ok: true, msg: 'Preview do ranking enviado no grupo!' });
            }

            if (acao === 'backup') {
                safeCall(deps.flushCachesPendentes);
                return res.json({ ok: true, msg: 'Todos os caches foram salvos no disco com backup!' });
            }

            return res.status(400).json({ erro: 'Ação desconhecida.' });
        } catch (e) {
            return res.status(500).json({ erro: e.message });
        }
    });

    app.get('/api/painel/insights', verificarSenha, (req, res) => {
        const periodo = String(req.query.periodo || 'semana');
        const rk = safeCall(deps.lerRanking, { grupoId: '', usuarios: {} });
        const chatAlvo = rk.grupoId || safeCall(deps.lerDados, {}).grupoId || '';
        const nomes = mapaNomes();

        let arr = [];
        let iniciadoEm = null;
        try {
            if (fs.existsSync(ARQ_ANALYTICS)) {
                const raw = JSON.parse(fs.readFileSync(ARQ_ANALYTICS, 'utf8'));
                arr = Array.isArray(raw.mensagens) ? raw.mensagens : [];
                iniciadoEm = raw.iniciadoEm || null;
            }
        } catch (_) {}

        const agora = Date.now();
        let limite = 0;
        if (periodo === 'hoje') {
            const dBR = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
            limite = new Date(`${dBR}T00:00:00-03:00`).getTime();
        } else if (periodo === 'semana') {
            limite = agora - 7 * 86400000;
        } else if (periodo === 'mes') {
            limite = agora - 30 * 86400000;
        }

        const filtradas = arr.filter(m => {
            if (chatAlvo && m.chatId && m.chatId !== chatAlvo) return false;
            return !limite || Number(m.timestamp || 0) >= limite;
        });

        const porHora = Array(24).fill(0);
        const porDiaSemana = Array(7).fill(0);
        const porDataMap = {};
        const porUser = {};

        for (const m of filtradas) {
            if (Number.isInteger(m.hora) && m.hora >= 0 && m.hora < 24) porHora[m.hora]++;
            if (Number.isInteger(m.diaSemana) && m.diaSemana >= 0 && m.diaSemana < 7) porDiaSemana[m.diaSemana]++;
            if (m.data) porDataMap[m.data] = (porDataMap[m.data] || 0) + 1;
            if (m.usuarioId) porUser[m.usuarioId] = (porUser[m.usuarioId] || 0) + 1;
        }

        const porData = Object.entries(porDataMap)
            .sort((a, b) => a[0].localeCompare(b[0]))
            .slice(-14)
            .map(([data, qtd]) => ({ data, qtd }));

        const topAtivos = Object.entries(porUser)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12)
            .map(([id, qtd]) => ({ id, nome: nomes[id] || maskNum(id), qtd }));

        let sumidos = [];
        try {
            const ultMap = obterUltimaAtividadePorChat(chatAlvo) || {};
            sumidos = Object.entries(ultMap)
                .map(([id, ts]) => ({ id, nome: nomes[id] || maskNum(id), dias: Math.floor((agora - Number(ts || 0)) / 86400000), ts: Number(ts || 0) }))
                .filter(x => x.ts > 0)
                .sort((a, b) => a.ts - b.ts)
                .slice(0, 12);
        } catch (_) {}

        const inicioRef = Math.max(limite, iniciadoEm ? new Date(iniciadoEm).getTime() : 0) || (agora - 86400000);
        const horasDecorridas = Math.max(1, (agora - inicioRef) / 3600000);
        const picoHora = porHora.indexOf(Math.max(...porHora));

        res.json({
            periodo,
            total: filtradas.length,
            unicos: Object.keys(porUser).length,
            mediaPorHora: Number((filtradas.length / horasDecorridas).toFixed(1)),
            picoHora,
            iniciadoEm,
            porHora,
            porDiaSemana,
            porData,
            topAtivos,
            sumidos
        });
    });

    app.get('/api/painel/ranking-xp', verificarSenha, (req, res) => {
        const xp = safeCall(() => deps.carregarXp(deps.lerRanking), { usuarios: {} });
        const hall = safeCall(carregarHall, { temporadas: [] });
        const arr = Object.values(xp.usuarios || {});
        const sem = [...arr]
            .sort((a, b) => (b.xpSemana || 0) - (a.xpSemana || 0))
            .slice(0, 15)
            .map(u => ({
                nome: u.nome || 'Membro',
                xpSemana: u.xpSemana || 0,
                xpTotal: u.xpTotal || 0,
                msgsSemana: u.msgsSemana || 0,
                ofensiva: u.ofensiva || 0,
                patente: deps.obterPatente?.(u.xpTotal)?.atual?.nome || ''
            }));
        const tot = [...arr]
            .sort((a, b) => (b.xpTotal || 0) - (a.xpTotal || 0))
            .slice(0, 15)
            .map(u => ({
                nome: u.nome || 'Membro',
                xpTotal: u.xpTotal || 0,
                msgsTotal: u.msgsTotal || 0,
                patente: deps.obterPatente?.(u.xpTotal)?.atual?.nome || ''
            }));
        res.json({ semanaAtual: xp.semanaAtual || '', semanal: sem, total: tot, hall: (hall.temporadas || []).slice(-8).reverse() });
    });

    app.get('/api/painel/conquistas-admin', verificarSenha, (req, res) => {
        const nomes = mapaNomes();
        const membros = Object.entries(nomes)
            .map(([id, nome]) => ({ id, nome }))
            .sort((a, b) => a.nome.localeCompare(b.nome));
        res.json({ conquistas: deps.CONQUISTAS || [], membros });
    });

    app.post('/api/painel/dar-conquista', verificarSenha, async (req, res) => {
        const { userId, conquistaId } = req.body || {};
        if (!userId || !conquistaId) return res.status(400).json({ erro: 'Selecione membro e conquista!' });
        const def = (deps.CONQUISTAS || []).find(k => k.id === conquistaId);
        if (!def) return res.status(404).json({ erro: 'Conquista inválida.' });
        const c = deps.lerConquistas();
        const deu = deps.darConquista(c, userId, conquistaId);
        deps.salvarConquistas(c, true);
        if (!deu) return res.json({ ok: true, msg: 'Essa pessoa já possuía essa conquista!' });
        const chatAlvo = deps.lerRanking().grupoId || deps.lerDados().grupoId;
        if (chatAlvo && deps.getSock?.() && typeof deps.notificarNovasConquistas === 'function') {
            await deps.notificarNovasConquistas(chatAlvo, userId, [conquistaId]);
        }
        return res.json({ ok: true, msg: `Conquista "${def.nome}" entregue!` });
    });

    app.get('/api/painel/moderacao', verificarSenha, (req, res) => {
        const seg = deps.lerSeguranca();
        const nomes = mapaNomes();
        const advs = Object.entries(seg.advertencias || {})
            .map(([chave, val]) => {
                const reg = typeof deps.lerRegistroAdv === 'function'
                    ? deps.lerRegistroAdv(val)
                    : (typeof val === 'number' ? { qtd: val, nome: '', motivos: [] } : { qtd: Number(val?.qtd || 0), nome: val?.nome || '', motivos: val?.motivos || [] });
                const sep = chave.indexOf('_');
                const grupoId = sep !== -1 ? chave.slice(0, sep) : '';
                const userId = sep !== -1 ? chave.slice(sep + 1) : chave;
                const nome = reg.nome || nomes[userId] || (typeof deps.obterNomeUsuario === 'function' ? deps.obterNomeUsuario(userId) : '') || maskNum(userId);
                return { chave, grupoId, userId, nome, qtd: reg.qtd, motivos: reg.motivos || [] };
            })
            .filter(a => a.qtd > 0);

        const blacklist = (seg.blacklist || []).map(id => ({
            id,
            nome: nomes[id] || maskNum(id)
        }));

        res.json({ antilink: Boolean(seg.antilink), antinsfw: Boolean(seg.antinsfw), advs, blacklist });
    });

    app.post('/api/painel/moderacao/adv', verificarSenha, (req, res) => {
        const { acao, chave, motivo } = req.body || {};
        const seg = deps.lerSeguranca();
        if (!chave || !seg.advertencias[chave]) return res.status(404).json({ erro: 'Registro não encontrado.' });

        const reg = typeof deps.lerRegistroAdv === 'function'
            ? deps.lerRegistroAdv(seg.advertencias[chave])
            : (typeof seg.advertencias[chave] === 'number' ? { qtd: seg.advertencias[chave], nome: '', motivos: [] } : { ...seg.advertencias[chave] });

        if (acao === 'clear') {
            delete seg.advertencias[chave];
        } else if (acao === 'remove') {
            reg.qtd = Math.max(0, reg.qtd - 1);
            if (Array.isArray(reg.motivos) && reg.motivos.length > 0) reg.motivos.pop();
            if (reg.qtd <= 0) delete seg.advertencias[chave];
            else seg.advertencias[chave] = reg;
        } else if (acao === 'add') {
            reg.qtd += 1;
            reg.motivos = [...(reg.motivos || []), String(motivo || 'Aplicada pelo painel')];
            seg.advertencias[chave] = reg;
        }
        deps.salvarSeguranca(seg);
        res.json({ ok: true, msg: 'Advertência atualizada!' });
    });

    app.post('/api/painel/moderacao/blacklist', verificarSenha, (req, res) => {
        const { acao, userId } = req.body || {};
        const seg = deps.lerSeguranca();
        if (!userId) return res.status(400).json({ erro: 'Informe o ID/usuário.' });
        if (acao === 'add') {
            if (!seg.blacklist.includes(userId)) seg.blacklist.push(userId);
        } else if (acao === 'remove') {
            seg.blacklist = seg.blacklist.filter(id => id !== userId);
        }
        deps.salvarSeguranca(seg);
        res.json({ ok: true, msg: 'Blacklist atualizada!' });
    });

    app.get('/api/painel/comandos', verificarSenha, (req, res) => {
        res.json({ nativos: CATALOGO_COMANDOS, custom: lerComandosCustom() });
    });

    app.post('/api/painel/comandos', verificarSenha, (req, res) => {
        const { trigger, resposta, soAdmin, cooldown, ativo } = req.body || {};
        let trg = String(trigger || '').trim().toLowerCase().split(/\s+/)[0];
        if (!trg) return res.status(400).json({ erro: 'Informe o comando (ex: !pix).' });
        if (!trg.startsWith('!')) trg = '!' + trg;
        if (!resposta || !String(resposta).trim()) return res.status(400).json({ erro: 'Informe a resposta do comando.' });

        const lista = lerComandosCustom();
        const item = {
            trigger: trg,
            resposta: String(resposta).slice(0, 2000),
            soAdmin: Boolean(soAdmin),
            cooldown: Math.max(0, parseInt(cooldown, 10) || 5),
            ativo: ativo !== false
        };
        const idx = lista.findIndex(c => c.trigger === trg);
        if (idx >= 0) lista[idx] = item;
        else lista.push(item);
        salvarComandosCustom(lista);
        res.json({ ok: true, msg: `Comando ${trg} salvo e já valendo no WhatsApp!` });
    });

    app.delete('/api/painel/comandos/:trigger', verificarSenha, (req, res) => {
        const trg = decodeURIComponent(req.params.trigger || '').toLowerCase();
        const lista = lerComandosCustom().filter(c => c.trigger !== trg);
        salvarComandosCustom(lista);
        res.json({ ok: true, msg: `Comando ${trg} removido.` });
    });

    app.get('/api/painel/testes-preset', verificarSenha, (req, res) => {
        try {
            if (fs.existsSync(ARQ_TESTES)) return res.json(JSON.parse(fs.readFileSync(ARQ_TESTES, 'utf8')));
        } catch (_) {}
        return res.json([]);
    });

    app.post('/api/painel/testar', verificarSenha, (req, res) => {
        const texto = String(req.body?.msg || '').trim();
        const cmd = texto.toLowerCase();
        const seg = deps.lerSeguranca();

        const nsfwHit = (deps.TERMOS_BLOQUEADOS || []).find(t => cmd.includes(t));
        const linkHit = typeof deps.temLinkProibido === 'function' ? deps.temLinkProibido(texto) : false;
        const customHit = lerComandosCustom().find(c => c.ativo !== false && cmd.split(/\s+/)[0] === c.trigger);
        const nativoHit = CATALOGO_COMANDOS.find(c => c.cmd.toLowerCase().includes(cmd.split(/\s+/)[0]) && cmd.startsWith('!'));

        if (seg.antinsfw && nsfwHit) {
            return res.json({ status: 'bloqueado', origem: 'Filtro Anti-NSFW', detalhe: `Bloqueado pelo termo: "${nsfwHit}"` });
        }
        if (seg.antilink && linkHit) {
            return res.json({ status: 'bloqueado', origem: 'Filtro Anti-Link', detalhe: 'Link externo não permitido (redes sociais seguem liberadas).' });
        }
        if (customHit) {
            return res.json({ status: 'ok', origem: `Comando Custom (${customHit.trigger})`, detalhe: customHit.resposta.replace(/\{nome\}/gi, 'TesteUser') });
        }
        if (nativoHit) {
            return res.json({ status: 'ok', origem: `Comando Nativo (${nativoHit.cat})`, detalhe: `${nativoHit.cmd} — ${nativoHit.desc}` });
        }
        return res.json({ status: 'passou', origem: 'Mensagem Comum', detalhe: 'Passou pelos filtros sem bloqueio. Contaria normalmente no ranking/XP se abertos (e se não for figurinha).' });
    });

    app.get('/api/painel/logs', verificarSenha, (req, res) => {
        const cat = String(req.query.cat || '').toUpperCase().trim();
        const pasta = deps.PASTA_LOGS || './logs';
        const dataHoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
        const arq = `${pasta}/bot-${dataHoje}.log`;
        if (!fs.existsSync(arq)) return res.json({ arquivo: arq, linhas: [] });
        let linhas = fs.readFileSync(arq, 'utf8').trim().split('\n').slice(-200).reverse();
        if (cat) linhas = linhas.filter(l => l.includes(`[${cat}]`));
        res.json({ arquivo: arq, linhas: linhas.slice(0, 120) });
    });

    app.post('/api/painel/cmd', verificarSenha, (req, res) => {
        const entrada = String(req.body?.comando || '').trim();
        if (!entrada) return res.status(400).json({ erro: 'Digite um comando.' });

        let cmdExec = CMD_SEGUROS[entrada.toLowerCase()];
        if (!cmdExec) {
            if (process.env.HABILITAR_CMD_PAINEL !== 'true') {
                return res.status(403).json({
                    erro: 'Shell livre desativado por segurança (evita risco se abrir túnel !link). Use os botões/comandos permitidos ou adicione HABILITAR_CMD_PAINEL=true no .env.'
                });
            }
            cmdExec = entrada;
        }

        exec(cmdExec, { timeout: 15000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
            const saida = [stdout, stderr, err && !stderr ? err.message : ''].filter(Boolean).join('\n').trim();
            res.json({ ok: !err, comando: entrada, saida: saida || '(sem saída)' });
        });
    });
}
