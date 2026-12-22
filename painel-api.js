import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';

const ARQ_CUSTOM = './comandos-custom.json';
const ARQ_TESTES = './comandos-teste.json';
const ARQ_ANALYTICS = './analytics.json';
const ARQ_HALL = './hall.json';
const PASTA_LOGS = './logs';

const cdCustom = new Map();

function norm(jid) {
    return (jid || '').replace(/:\d+(?=@)/, '');
}

function lerJsonSafe(arq, fallback) {
    try {
        if (fs.existsSync(arq)) return JSON.parse(fs.readFileSync(arq, 'utf8'));
    } catch (_) {}
    return fallback;
}

export function lerComandosCustom() {
    const arr = lerJsonSafe(ARQ_CUSTOM, []);
    return Array.isArray(arr) ? arr : [];
}

function salvarComandosCustom(lista) {
    fs.writeFileSync(ARQ_CUSTOM, JSON.stringify(lista, null, 2), 'utf8');
}

const CATALOGO_INTERNOS = [
    { cmd: '!menu', tipo: 'publico', desc: 'Mostra menu de comandos' },
    { cmd: '!ranking', tipo: 'publico', desc: 'Imagem do Top 10 mais ativos (figs não contam)' },
    { cmd: '!xp', tipo: 'publico', desc: 'XP, patente e ofensiva do usuário' },
    { cmd: '!perfil', tipo: 'publico', desc: 'Card visual de perfil do membro' },
    { cmd: '!conquistas', tipo: 'publico', desc: 'Suas conquistas, top e progresso' },
    { cmd: '!campeoes', tipo: 'publico', desc: 'Hall da Fama semanal de XP' },
    { cmd: '!meuticket', tipo: 'publico', desc: 'Sua situação no sorteio atual' },
    { cmd: '!participantes', tipo: 'publico', desc: 'Total de inscritos e tickets' },
    { cmd: '!fig', tipo: 'publico', desc: 'Converte imagem/vídeo em figurinha' },
    { cmd: '!qc', tipo: 'publico', desc: 'Cria figurinha estilo citação' },
    { cmd: '!qi', tipo: 'publico', desc: 'Medidor de QI / Cérebro Lisinho' },
    { cmd: '!tribunal', tipo: 'publico', desc: 'Abre julgamento estilo Guilty as Sock (PV + papéis)' },
    { cmd: '!desaparecido', tipo: 'publico', desc: 'Cartaz de membro sumido' },
    { cmd: '!reset', tipo: 'publico', desc: 'Reseta os próprios dados (confirmação dupla)' },
    { cmd: '!statusbot', tipo: 'admin', desc: 'Resumo de sorteio, ranking e segurança' },
    { cmd: '!status', tipo: 'admin', desc: 'RAM, uptime e status do servidor' },
    { cmd: '!ping', tipo: 'admin', desc: 'Testa resposta do bot' },
    { cmd: '!insights', tipo: 'admin', desc: 'Análise de atividade do grupo' },
    { cmd: '!abrir / !fechar', tipo: 'admin', desc: 'Abre ou fecha inscrições do sorteio' },
    { cmd: '!abrirsilencioso', tipo: 'admin', desc: 'Abre sorteio só com reação' },
    { cmd: '!forcar2x / !forcar3x', tipo: 'admin', desc: 'Força peso no sorteio para um membro' },
    { cmd: '!horadourada', tipo: 'admin', desc: 'Ativa 2x pontos por X minutos' },
    { cmd: '!ultimoato', tipo: 'admin', desc: '3 min de caos em grupo separado (sem anti-flood/insights)' },
    { cmd: '!fecharultimoato', tipo: 'admin', desc: 'Encerra o Último Ato manualmente' },
    { cmd: '!fecharrankings', tipo: 'admin', desc: 'Fecha total rankings de mensagens e XP' },
    { cmd: '!abrirrankings', tipo: 'admin', desc: 'Reabre os dois rankings' },
    { cmd: '!resetrankings', tipo: 'admin', desc: 'Zera os dois rankings manualmente' },
    { cmd: '!darconquista', tipo: 'admin', desc: 'Dá uma conquista manualmente' },
    { cmd: '!adv / !adv2', tipo: 'admin', desc: 'Aplica advertência sem marcação e com motivo' },
    { cmd: '!advs', tipo: 'admin', desc: 'Lista advertências ativas + motivos' },
    { cmd: '!tiraradv', tipo: 'admin', desc: 'Remove advertência (resposta, nº ou índice)' },
    { cmd: '!blacklist', tipo: 'admin', desc: 'Gerencia lista negra do sorteio' },
    { cmd: '!antilink on/off', tipo: 'admin', desc: 'Liga/desliga filtro anti-link' },
    { cmd: '!antinsfw on/off', tipo: 'admin', desc: 'Liga/desliga filtro gore/+18' },
    { cmd: '!grupos', tipo: 'admin', desc: 'Lista os grupos e chatIds' },
    { cmd: '!logs', tipo: 'admin', desc: 'Mostra últimos logs do dia' },
    { cmd: '!link / !fecharlink', tipo: 'admin', desc: 'Abre/fecha túnel Cloudflare' }
];

const CMD_SEGUROS = {
    'pm2 status': ['pm2', ['status', '--no-color']],
    'pm2 logs meu-bot': ['pm2', ['logs', 'meu-bot', '--nostream', '--lines', '35', '--no-color']],
    'pm2 logs auto-commit': ['pm2', ['logs', 'auto-commit', '--nostream', '--lines', '25', '--no-color']],
    'pm2 restart meu-bot': ['pm2', ['restart', 'meu-bot', '--no-color']],
    'git status': ['git', ['status', '-s']],
    'git log': ['git', ['log', '-n', '10', '--oneline']],
    'git diff --stat': ['git', ['diff', '--stat']],
    'git pull': ['git', ['pull', 'origin', 'main']],
    'node --check index.js': ['node', ['--check', 'index.js']],
    'node --check xp.js': ['node', ['--check', 'xp.js']],
    'node --check tribunal.js': ['node', ['--check', 'tribunal.js']],
    'node --check painel-api.js': ['node', ['--check', 'painel-api.js']],
    'node --check public/script.js': ['node', ['--check', 'public/script.js']],
    'node --check public/painel.js': ['node', ['--check', 'public/painel.js']],
    'free -h': ['free', ['-h']],
    'df -h': ['df', ['-h', '.']],
    'ls -la': ['ls', ['-lh']],
    'uptime': ['uptime', []],
    'whoami': ['whoami', []]
};

export async function processarComandoCustom(msg, chatId, partId, cmd, texto, autorizado, deps) {
    const token = (cmd || '').trim().split(/\s+/)[0];
    if (!token || !token.startsWith('!')) return false;

    const lista = lerComandosCustom();
    const item = lista.find(c => c.ativo !== false && String(c.gatilho || '').toLowerCase() === token);
    if (!item) return false;

    if (item.soAdmin && !autorizado) return false;

    const cdSeg = Math.max(0, Number(item.cooldownSeg) || 0);
    if (!autorizado && cdSeg > 0) {
        const k = `${chatId}_${partId}_${token}`;
        const agora = Date.now();
        if (agora - (cdCustom.get(k) || 0) < cdSeg * 1000) return true;
        cdCustom.set(k, agora);
    }

    const nowBR = new Date();
    const data = nowBR.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const hora = nowBR.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
    const arg = String(texto || '').trim().split(/\s+/).slice(1).join(' ');

    const resposta = String(item.resposta || '')
        .replace(/\{nome\}/gi, deps.nomeContato || 'Membro')
        .replace(/\{data\}/gi, data)
        .replace(/\{hora\}/gi, hora)
        .replace(/\{arg\}/gi, arg);

    if (resposta.trim()) {
        await deps.enviarSeguro(chatId, { text: resposta });
        deps.registrarLog?.('CUSTOM', `${deps.nomeContato || partId} usou ${token}`);
    }
    return true;
}

export function registrarPainelApi(app, verificarSenha, deps) {
    let timerUaPainel = null;

    function lerMemoria() {
        let totalGb = '?';
        let livreGb = '?';
        try {
            const memInfo = fs.readFileSync('/proc/meminfo', 'utf8');
            const totalM = memInfo.match(/MemTotal:\s+(\d+)/);
            const availM = memInfo.match(/MemAvailable:\s+(\d+)/);
            if (totalM) totalGb = (parseInt(totalM[1], 10) / 1024 / 1024).toFixed(2);
            if (availM) livreGb = (parseInt(availM[1], 10) / 1024 / 1024).toFixed(2);
        } catch (_) {}
        const rssMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        return { rssMb, totalGb, livreGb };
    }

    function coletarNomesMapa() {
        const map = {};
        const put = (id, nome) => {
            const n = norm(id);
            if (n && nome && nome !== 'Participante' && !map[n]) map[n] = nome;
        };
        try {
            const rk = deps.lerRanking();
            for (const [k, u] of Object.entries(rk.usuarios || {})) {
                put(k, u?.nome);
                put(u?.id, u?.nome);
            }
        } catch (_) {}
        try {
            const c = deps.lerConquistas();
            for (const [k, u] of Object.entries(c.usuarios || {})) put(k, u?.nome);
        } catch (_) {}
        try {
            const xp = deps.carregarXp(deps.lerRanking);
            for (const [k, u] of Object.entries(xp.usuarios || {})) {
                put(k, u?.nome);
                put(u?.id, u?.nome);
            }
        } catch (_) {}
        try {
            const d = deps.lerDados();
            for (const p of (d.participantes || [])) put(p?.id, p?.nome);
        } catch (_) {}
        return map;
    }

    // --- OVERVIEW ---
    app.get('/api/painel/overview', verificarSenha, (req, res) => {
        const agora = Date.now();
        const rk = deps.lerRanking();
        const dados = deps.lerDados();
        const seg = deps.lerSeguranca();
        const c = deps.lerConquistas();
        const xp = deps.carregarXp(deps.lerRanking);
        const listaSorteio = deps.calcularParticipantesComPeso(dados);
        const totalTickets = listaSorteio.reduce((acc, p) => acc + (p.peso || 1), 0);
        const totalAdvs = Object.values(seg.advertencias || {}).filter(v => deps.lerRegistroAdv(v).qtd > 0).length;

        res.json({
            botConectado: Boolean(deps.getSock()),
            uptimeSegs: Math.floor(process.uptime()),
            memoria: lerMemoria(),
            tunelAtivo: Boolean(deps.getUrlTunel()),
            cmdCompletoHabilitado: process.env.HABILITAR_CMD_PAINEL === 'true',
            rankings: {
                ativo: Boolean(rk.ativo),
                fechados: Boolean(rk.rankingsFechados),
                grupoId: rk.grupoId || '',
                horaInicio: rk.horaInicio,
                horaFim: rk.horaFim,
                diasAtivos: rk.diasAtivos || [],
                ultimaSegundaResetada: rk.ultimaSegundaResetada || '',
                totalUsuarios: Object.keys(rk.usuarios || {}).length,
                totalXpUsuarios: Object.keys(xp.usuarios || {}).length,
                semanaAtual: xp.semanaAtual || ''
            },
            sorteio: {
                aberto: Boolean(dados.aberto),
                silencioso: Boolean(dados.silencioso),
                grupoId: dados.grupoId || '',
                horaDouradaAtiva: Boolean(dados.horaDouradaAte && agora < dados.horaDouradaAte),
                horaDouradaRestSeg: dados.horaDouradaAte > agora ? Math.ceil((dados.horaDouradaAte - agora) / 1000) : 0,
                ultimoAtoAtivo: Boolean(dados.ultimoAtoAte && agora < dados.ultimoAtoAte),
                ultimoAtoRestSeg: dados.ultimoAtoAte > agora ? Math.ceil((dados.ultimoAtoAte - agora) / 1000) : 0,
                ultimoAtoGrupoId: dados.ultimoAtoGrupoId || '',
                totalParticipantes: listaSorteio.length,
                totalTickets
            },
            seguranca: {
                antilink: Boolean(seg.antilink),
                antinsfw: Boolean(seg.antinsfw),
                totalAdvs,
                totalBlacklist: (seg.blacklist || []).length
            },
            conquistas: {
                totalUsuarios: Object.keys(c.usuarios || {}).length,
                catalogo: deps.CONQUISTAS
            },
            comandosCustomTotal: lerComandosCustom().length
        });
    });

    // --- GRUPOS ---
    app.get('/api/painel/grupos', verificarSenha, async (req, res) => {
        const sock = deps.getSock();
        if (!sock) return res.json({ grupos: [] });
        try {
            const mapa = await sock.groupFetchAllParticipating();
            const grupos = Object.entries(mapa).map(([id, meta]) => ({
                id,
                nome: meta.subject || '(sem nome)',
                membros: Array.isArray(meta.participants) ? meta.participants.length : 0
            })).sort((a, b) => b.membros - a.membros);
            res.json({ grupos });
        } catch (e) {
            res.status(500).json({ erro: e.message });
        }
    });

    // --- ACOES DE 1 CLIQUE ---
    app.post('/api/painel/acao', verificarSenha, async (req, res) => {
        const { acao, valor, minutos, chatId, texto, forcarAqui, horaInicio, horaFim, diasAtivos } = req.body || {};
        const sock = deps.getSock();

        try {
            if (acao === 'fechar_rankings') {
                const rk = deps.lerRanking();
                rk.rankingsFechados = true;
                deps.salvarRanking(rk, true);
                const d = deps.lerDados();
                if (d.ultimoAtoAte) {
                    if (timerUaPainel) { clearTimeout(timerUaPainel); timerUaPainel = null; }
                    deps.limparTimerUltimoAto?.();
                    d.ultimoAtoAte = 0;
                    d.ultimoAtoGrupoId = '';
                    deps.salvarDados(d, true);
                }
                deps.flushCachesPendentes?.();
                if (sock && rk.grupoId) {
                    await deps.enviarSeguro(rk.grupoId, { text: '🔒 *OS DOIS RANKINGS FORAM FECHADOS!* 🔒\n\nA contagem de mensagens e de XP está *100% encerrada*.' });
                }
                return res.json({ ok: true, msg: 'Rankings fechados!' });
            }

            if (acao === 'abrir_rankings') {
                const rk = deps.lerRanking();
                rk.rankingsFechados = false;
                deps.salvarRanking(rk, true);
                if (sock && rk.grupoId) {
                    await deps.enviarSeguro(rk.grupoId, { text: '🟢 *OS DOIS RANKINGS FORAM REABERTOS!* 🟢\n\nA contagem voltou a valer normalmente!' });
                }
                return res.json({ ok: true, msg: 'Rankings reabertos!' });
            }

            if (acao === 'reset_rankings') {
                const rk = deps.lerRanking();
                rk.usuarios = {};
                rk.rankingsFechados = false;
                deps.salvarRanking(rk, true);
                deps.iniciarSemana(deps.lerRanking);
                if (sock && rk.grupoId) {
                    await deps.enviarSeguro(rk.grupoId, { text: '🧹 *OS DOIS RANKINGS FORAM RESETADOS!* Placar de mensagens e XP semanal zerados.' });
                }
                return res.json({ ok: true, msg: 'Rankings resetados!' });
            }

            if (acao === 'ativar_ranking_auto' || acao === 'pausar_ranking_auto') {
                const rk = deps.lerRanking();
                rk.ativo = (acao === 'ativar_ranking_auto');
                if (chatId) rk.grupoId = chatId;
                deps.salvarRanking(rk, true);
                return res.json({ ok: true, msg: rk.ativo ? 'Ranking automático ligado!' : 'Ranking automático pausado!' });
            }

            if (acao === 'config_ranking_auto') {
                const rk = deps.lerRanking();
                const ini = parseInt(horaInicio, 10);
                const fim = parseInt(horaFim, 10);
                if (!isNaN(ini) && ini >= 0 && ini <= 23) rk.horaInicio = ini;
                if (!isNaN(fim) && fim >= 0 && fim <= 23) rk.horaFim = fim;
                if (Array.isArray(diasAtivos)) rk.diasAtivos = diasAtivos.map(Number).filter(n => n >= 0 && n <= 6);
                deps.salvarRanking(rk, true);
                return res.json({ ok: true, msg: 'Agendamento do ranking atualizado!' });
            }

            if (acao === 'ultimoato_iniciar') {
                const rk = deps.lerRanking();
                if (rk.rankingsFechados) return res.status(400).json({ erro: 'Rankings estão fechados! Reabra antes.' });
                const alvo = chatId || '';
                if (!alvo) return res.status(400).json({ erro: 'Selecione um grupo para o Último Ato.' });
                if (rk.grupoId && alvo === rk.grupoId && !forcarAqui) {
                    return res.status(400).json({ erro: 'Esse é o grupo principal! Marque a confirmação se quiser mesmo iniciar no geral.' });
                }
                const d = deps.lerDados();
                if (timerUaPainel) clearTimeout(timerUaPainel);
                deps.limparTimerUltimoAto?.();
                d.ultimoAtoAte = Date.now() + 3 * 60 * 1000;
                d.ultimoAtoGrupoId = alvo;
                deps.salvarDados(d, true);

                timerUaPainel = setTimeout(() => {
                    deps.finalizarUltimoAto?.(false).catch(() => {});
                }, 3 * 60 * 1000);
                if (timerUaPainel.unref) timerUaPainel.unref();

                if (sock) {
                    await deps.enviarSeguro(alvo, {
                        text: '🔥⚡ *ÚLTIMO ATO INICIADO — 3 MINUTOS DE CAOS!* ⚡🔥\n\n• 💬 Spam liberado (sem anti-flood!)\n• 🎨 Figurinhas contando!\n• ✨ 2x Mensagens e 2x XP pro ranking oficial!\n• 📊 Não polui o !insights'
                    });
                }
                return res.json({ ok: true, msg: 'Último Ato iniciado por 3 minutos!' });
            }

            if (acao === 'ultimoato_fechar') {
                if (timerUaPainel) { clearTimeout(timerUaPainel); timerUaPainel = null; }
                await deps.finalizarUltimoAto?.(true);
                return res.json({ ok: true, msg: 'Último Ato encerrado!' });
            }

            if (acao === 'horadourada_iniciar') {
                const mins = Math.max(1, Math.min(240, parseInt(minutos, 10) || 30));
                const d = deps.lerDados();
                const rk = deps.lerRanking();
                const alvo = chatId || d.grupoId || rk.grupoId;
                if (!alvo) return res.status(400).json({ erro: 'Nenhum grupo vinculado.' });
                d.horaDouradaAte = Date.now() + mins * 60 * 1000;
                if (!d.grupoId) d.grupoId = alvo;
                deps.salvarDados(d, true);
                if (sock) {
                    await deps.enviarSeguro(alvo, { text: `🌟 *HORA DOURADA ATIVADA POR ${mins} MINUTOS!* 🌟\nCada mensagem vale *2x pontos* no ranking!` });
                }
                return res.json({ ok: true, msg: `Hora Dourada ativa por ${mins} min!` });
            }

            if (acao === 'horadourada_fechar') {
                const d = deps.lerDados();
                d.horaDouradaAte = 0;
                deps.salvarDados(d, true);
                if (sock && d.grupoId) await deps.enviarSeguro(d.grupoId, { text: '🔒 *Hora Dourada encerrada manualmente.*' });
                return res.json({ ok: true, msg: 'Hora Dourada encerrada!' });
            }

            if (acao === 'toggle_antilink') {
                const seg = deps.lerSeguranca();
                seg.antilink = Boolean(valor);
                deps.salvarSeguranca(seg);
                return res.json({ ok: true, msg: `Anti-Link ${seg.antilink ? 'LIGADO' : 'DESLIGADO'}!` });
            }

            if (acao === 'toggle_antinsfw') {
                const seg = deps.lerSeguranca();
                seg.antinsfw = Boolean(valor);
                deps.salvarSeguranca(seg);
                return res.json({ ok: true, msg: `Filtro NSFW ${seg.antinsfw ? 'LIGADO' : 'DESLIGADO'}!` });
            }

            if (acao === 'enviar_ranking_grupo' || acao === 'enviar_preview_ranking') {
                const rk = deps.lerRanking();
                const alvo = chatId || rk.grupoId || deps.lerDados().grupoId;
                if (!sock || !alvo) return res.status(400).json({ erro: 'Bot offline ou sem grupo selecionado.' });
                const usuarios = Object.values(rk.usuarios || {});
                const buffer = deps.gerarImagemRanking(
                    usuarios.length > 0 ? usuarios : [{ id: '1', nome: 'Exemplo Guri', mensagens: 100 }],
                    acao === 'enviar_preview_ranking' ? 'PREVIEW DO ESTÚDIO' : 'Top 10 mais ativos'
                );
                await deps.enviarSeguro(alvo, {
                    image: buffer,
                    mimetype: 'image/png',
                    caption: acao === 'enviar_preview_ranking' ? '🎨 *Preview do Ranking (enviado pelo painel)*' : '📊 *RANKING DE ATIVIDADE*'
                });
                return res.json({ ok: true, msg: 'Imagem enviada no grupo!' });
            }

            if (acao === 'enviar_mensagem') {
                const alvo = chatId || deps.lerRanking().grupoId || deps.lerDados().grupoId;
                const msgTxt = String(texto || '').trim();
                if (!sock || !alvo || !msgTxt) return res.status(400).json({ erro: 'Informe o grupo e a mensagem.' });
                await deps.enviarSeguro(alvo, { text: msgTxt });
                return res.json({ ok: true, msg: 'Mensagem enviada no grupo!' });
            }

            if (acao === 'fazer_backup') {
                const pasta = './backups_painel';
                if (!fs.existsSync(pasta)) fs.mkdirSync(pasta, { recursive: true });
                const carimbo = new Date().toISOString().replace(/[:.]/g, '-');
                const arqs = ['ranking.json', 'xp.json', 'sorteio.json', 'conquistas.json', 'seguranca.json', 'hall.json', 'ranking-config.json', 'comandos-custom.json'];
                let copiados = 0;
                for (const a of arqs) {
                    if (fs.existsSync(a)) {
                        fs.copyFileSync(a, path.join(pasta, `${carimbo}_${a}`));
                        copiados++;
                    }
                }
                return res.json({ ok: true, msg: `Backup criado (${copiados} arquivos em backups_painel/)!` });
            }

            if (acao === 'reiniciar_bot') {
                res.json({ ok: true, msg: 'Reiniciando bot via PM2...' });
                setTimeout(() => process.exit(0), 600);
                return;
            }

            return res.status(400).json({ erro: 'Ação desconhecida.' });
        } catch (e) {
            return res.status(500).json({ erro: e.message });
        }
    });

    // --- INSIGHTS VISUAIS ---
    app.get('/api/painel/insights', verificarSenha, (req, res) => {
        const periodo = String(req.query.periodo || 'tudo');
        const chatFiltro = String(req.query.chatId || '');
        const a = lerJsonSafe(ARQ_ANALYTICS, { mensagens: [], iniciadoEm: new Date().toISOString() });
        const nomes = coletarNomesMapa();
        const todas = Array.isArray(a.mensagens) ? a.mensagens : [];

        const chats = [...new Set(todas.map(m => m.chatId).filter(Boolean))];
        const chatAlvo = chatFiltro || deps.lerRanking().grupoId || chats[0] || '';
        const agora = Date.now();
        let limite = 0;
        if (periodo === 'hoje') limite = agora - 24 * 3600 * 1000;
        else if (periodo === 'semana') limite = agora - 7 * 24 * 3600 * 1000;
        else if (periodo === 'mes') limite = agora - 30 * 24 * 3600 * 1000;

        const filtradas = todas.filter(m =>
            (!chatAlvo || m.chatId === chatAlvo) &&
            (!limite || Number(m.timestamp || 0) >= limite)
        );

        const porHora = new Array(24).fill(0);
        const porDiaSemana = new Array(7).fill(0);
        const porDataMap = {};
        const porUser = {};
        const ultimaMsgUser = {};

        for (const m of todas) {
            if (chatAlvo && m.chatId !== chatAlvo) continue;
            if (!m.usuarioId) continue;
            const uNorm = norm(m.usuarioId);
            const ts = Number(m.timestamp || 0);
            if (!ultimaMsgUser[uNorm] || ts > ultimaMsgUser[uNorm]) ultimaMsgUser[uNorm] = ts;
        }

        for (const m of filtradas) {
            if (Number.isInteger(m.hora) && m.hora >= 0 && m.hora < 24) porHora[m.hora]++;
            if (Number.isInteger(m.diaSemana) && m.diaSemana >= 0 && m.diaSemana < 7) porDiaSemana[m.diaSemana]++;
            if (m.data) porDataMap[m.data] = (porDataMap[m.data] || 0) + 1;
            if (m.usuarioId) {
                const uNorm = norm(m.usuarioId);
                porUser[uNorm] = (porUser[uNorm] || 0) + 1;
            }
        }

        const porData = Object.entries(porDataMap)
            .sort((x, y) => x[0].localeCompare(y[0]))
            .slice(-14)
            .map(([data, qtd]) => ({ data, qtd }));

        const topAtivos = Object.entries(porUser)
            .sort((x, y) => y[1] - x[1])
            .slice(0, 15)
            .map(([id, qtd]) => ({ id, nome: nomes[id] || id.split('@')[0], qtd }));

        const sumidos = Object.entries(ultimaMsgUser)
            .map(([id, ts]) => ({
                id,
                nome: nomes[id] || id.split('@')[0],
                ts,
                diasSemFalar: Math.floor((agora - ts) / (24 * 3600 * 1000)),
                ultimaData: ts ? new Date(ts).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '?'
            }))
            .sort((x, y) => x.ts - y.ts)
            .slice(0, 15);

        const maxHoraIdx = porHora.indexOf(Math.max(...porHora));
        const nomesDias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        const maxDiaIdx = porDiaSemana.indexOf(Math.max(...porDiaSemana));

        const inicioRef = Math.max(limite, new Date(a.iniciadoEm).getTime() || limite);
        const horasDec = Math.max(1, (agora - inicioRef) / 3600000);

        res.json({
            periodo,
            chatAlvo,
            chats,
            iniciadoEm: a.iniciadoEm,
            totalMensagens: filtradas.length,
            usuariosUnicos: Object.keys(porUser).length,
            mediaPorHora: Number((filtradas.length / horasDec).toFixed(1)),
            picoHora: `${String(maxHoraIdx).padStart(2, '0')}h (${porHora[maxHoraIdx]} msgs)`,
            picoDia: `${nomesDias[maxDiaIdx]} (${porDiaSemana[maxDiaIdx]} msgs)`,
            porHora,
            porDiaSemana,
            porData,
            topAtivos,
            sumidos
        });
    });

    // --- MODERACAO ---
    app.get('/api/painel/moderacao', verificarSenha, (req, res) => {
        const seg = deps.lerSeguranca();
        const nomes = coletarNomesMapa();
        const advertencias = Object.entries(seg.advertencias || {})
            .map(([chave, val]) => {
                const reg = deps.lerRegistroAdv(val);
                const idxSep = chave.indexOf('_');
                const grupoId = idxSep !== -1 ? chave.slice(0, idxSep) : '';
                const userId = idxSep !== -1 ? norm(chave.slice(idxSep + 1)) : norm(chave);
                return {
                    chave,
                    grupoId,
                    userId,
                    nome: reg.nome || nomes[userId] || userId.split('@')[0],
                    qtd: reg.qtd,
                    motivos: reg.motivos
                };
            })
            .filter(item => item.qtd > 0)
            .sort((a, b) => b.qtd - a.qtd);

        const blacklist = (seg.blacklist || []).map(id => {
            const n = norm(id);
            return { id, nome: nomes[n] || n.split('@')[0] };
        });

        res.json({
            antilink: Boolean(seg.antilink),
            antinsfw: Boolean(seg.antinsfw),
            vinculosAdms: seg.vinculosAdms || {},
            advertencias,
            blacklist
        });
    });

    app.post('/api/painel/moderacao/adv', verificarSenha, (req, res) => {
        const { acao, chave, userId, grupoId, motivo } = req.body || {};
        const seg = deps.lerSeguranca();
        const nomes = coletarNomesMapa();
        const alvoGrupo = grupoId || deps.lerRanking().grupoId || deps.lerDados().grupoId || 'grupo';
        const chaveFinal = chave || (userId ? `${alvoGrupo}_${norm(userId)}` : '');
        if (!chaveFinal) return res.status(400).json({ erro: 'Alvo inválido.' });

        const atual = deps.lerRegistroAdv(seg.advertencias[chaveFinal]);
        const uid = chaveFinal.includes('_') ? norm(chaveFinal.slice(chaveFinal.indexOf('_') + 1)) : norm(userId);
        const nome = atual.nome || nomes[uid] || '';

        if (acao === 'clear') {
            delete seg.advertencias[chaveFinal];
        } else if (acao === 'sub') {
            const novaQtd = Math.max(0, atual.qtd - 1);
            const motivos = [...atual.motivos];
            if (motivos.length > 0) motivos.pop();
            if (novaQtd === 0) delete seg.advertencias[chaveFinal];
            else seg.advertencias[chaveFinal] = { qtd: novaQtd, nome, motivos };
        } else if (acao === 'add') {
            const novaQtd = atual.qtd + 1;
            const motivos = [...atual.motivos, String(motivo || 'Aplicada pelo painel').trim()];
            seg.advertencias[chaveFinal] = { qtd: novaQtd, nome, motivos };
        } else {
            return res.status(400).json({ erro: 'Ação inválida.' });
        }
        deps.salvarSeguranca(seg);
        res.json({ ok: true });
    });

    app.post('/api/painel/moderacao/blacklist', verificarSenha, (req, res) => {
        const { acao, userId } = req.body || {};
        if (!userId) return res.status(400).json({ erro: 'Informe o usuário.' });
        const seg = deps.lerSeguranca();
        if (acao === 'add') {
            if (!seg.blacklist.includes(userId)) seg.blacklist.push(userId);
            const d = deps.lerDados();
            d.participantes = (d.participantes || []).filter(p => norm(p.id) !== norm(userId));
            deps.salvarDados(d, true);
        } else if (acao === 'remove') {
            seg.blacklist = seg.blacklist.filter(id => norm(id) !== norm(userId));
        }
        deps.salvarSeguranca(seg);
        res.json({ ok: true });
    });

    // --- MEMBROS & XP & CONQUISTAS ---
    app.get('/api/painel/membros', verificarSenha, (req, res) => {
        const nomes = coletarNomesMapa();
        const membros = Object.entries(nomes)
            .map(([id, nome]) => ({ id, nome }))
            .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        res.json({ membros });
    });

    app.get('/api/painel/xp-top', verificarSenha, (req, res) => {
        const xp = deps.carregarXp(deps.lerRanking);
        const hall = lerJsonSafe(ARQ_HALL, { temporadas: [] });
        const all = Object.values(xp.usuarios || {});
        const topXpSemana = [...all]
            .filter(u => (u.xpSemana || 0) > 0)
            .sort((a, b) => (b.xpSemana || 0) - (a.xpSemana || 0))
            .slice(0, 15)
            .map((u, i) => ({
                pos: i + 1,
                id: u.id,
                nome: u.nome || 'Membro',
                xpSemana: u.xpSemana || 0,
                xpTotal: u.xpTotal || 0,
                msgsSemana: u.msgsSemana || 0,
                ofensiva: u.ofensiva || 0,
                patente: deps.obterPatente(u.xpTotal || 0)?.atual?.nome || 'Iniciante'
            }));
        const topXpTotal = [...all]
            .filter(u => (u.xpTotal || 0) > 0)
            .sort((a, b) => (b.xpTotal || 0) - (a.xpTotal || 0))
            .slice(0, 15)
            .map((u, i) => ({
                pos: i + 1,
                id: u.id,
                nome: u.nome || 'Membro',
                xpTotal: u.xpTotal || 0,
                msgsTotal: u.msgsTotal || 0,
                patente: deps.obterPatente(u.xpTotal || 0)?.atual?.nome || 'Iniciante'
            }));
        res.json({
            semanaAtual: xp.semanaAtual || '',
            topXpSemana,
            topXpTotal,
            hallDaFama: (hall.temporadas || []).slice(-8).reverse()
        });
    });

    app.post('/api/painel/conquistas/dar', verificarSenha, async (req, res) => {
        const { userId, conquistaId, notificar } = req.body || {};
        const conq = deps.CONQUISTAS.find(k => k.id === conquistaId);
        if (!userId || !conq) return res.status(400).json({ erro: 'Membro ou conquista inválidos.' });
        const c = deps.lerConquistas();
        const deu = deps.darConquista(c, userId, conq.id);
        deps.salvarConquistas(c, true);
        const chatAlvo = deps.lerRanking().grupoId || deps.lerDados().grupoId;
        if (deu && notificar && chatAlvo && deps.getSock()) {
            await deps.notificarNovasConquistas(chatAlvo, userId, [conq.id]);
        }
        res.json({ ok: true, nova: deu, msg: deu ? `Conquista "${conq.nome}" concedida!` : 'Usuário já possuía essa conquista.' });
    });

    // --- COMANDOS & CRIADOR ---
    app.get('/api/painel/comandos', verificarSenha, (req, res) => {
        res.json({
            custom: lerComandosCustom(),
            catalogo: CATALOGO_INTERNOS,
            testes: lerJsonSafe(ARQ_TESTES, [])
        });
    });

    app.post('/api/painel/comandos/custom', verificarSenha, (req, res) => {
        const { gatilho, resposta, soAdmin, cooldownSeg, ativo } = req.body || {};
        let g = String(gatilho || '').trim().toLowerCase().replace(/\s+/g, '');
        if (!g.startsWith('!')) g = '!' + g;
        if (!/^![a-z0-9_-]{1,25}$/.test(g)) {
            return res.status(400).json({ erro: 'Gatilho inválido! Use apenas letras/números (ex: !pix, !regras).' });
        }
        const resp = String(resposta || '').trim().slice(0, 1500);
        if (!resp) return res.status(400).json({ erro: 'A resposta não pode estar vazia.' });

        const lista = lerComandosCustom();
        const novo = {
            gatilho: g,
            resposta: resp,
            soAdmin: Boolean(soAdmin),
            cooldownSeg: Math.max(0, Math.min(3600, parseInt(cooldownSeg, 10) || 0)),
            ativo: ativo !== false
        };
        const idx = lista.findIndex(item => String(item.gatilho).toLowerCase() === g);
        if (idx !== -1) lista[idx] = novo;
        else lista.push(novo);

        salvarComandosCustom(lista);
        res.json({ ok: true, comando: novo, total: lista.length });
    });

    app.delete('/api/painel/comandos/custom/:gatilho', verificarSenha, (req, res) => {
        let g = decodeURIComponent(req.params.gatilho || '').toLowerCase();
        if (!g.startsWith('!')) g = '!' + g;
        const antes = lerComandosCustom();
        const depois = antes.filter(item => String(item.gatilho).toLowerCase() !== g);
        salvarComandosCustom(depois);
        res.json({ ok: true, removido: antes.length - depois.length });
    });

    // --- TESTADOR / SANDBOX ---
    app.post('/api/painel/testar', verificarSenha, (req, res) => {
        const texto = String(req.body?.texto || '').trim();
        const ehAdmin = Boolean(req.body?.ehAdmin);
        const cmd = texto.toLowerCase();
        const seg = deps.lerSeguranca();

        if (!texto) return res.json({ resultado: 'vazio', detalhe: 'Digite uma mensagem para testar.' });

        if (!ehAdmin) {
            if (seg.antinsfw && deps.TERMOS_BLOQUEADOS.some(t => cmd.includes(t))) {
                return res.json({
                    resultado: 'bloqueado',
                    categoria: 'Anti-NSFW / Gore',
                    detalhe: 'A mensagem seria apagada e o membro levaria +1 advertência.'
                });
            }
            if (seg.antilink && deps.temLinkProibido(texto)) {
                return res.json({
                    resultado: 'bloqueado',
                    categoria: 'Anti-Link',
                    detalhe: 'Link externo bloqueado! Mensagem seria apagada + 1 advertência.'
                });
            }
        }

        const token = cmd.split(/\s+/)[0];
        const custom = lerComandosCustom().find(c => c.ativo !== false && c.gatilho.toLowerCase() === token);
        if (custom) {
            if (custom.soAdmin && !ehAdmin) {
                return res.json({ resultado: 'ignorado', categoria: 'Custom (só Admin)', detalhe: 'Ignorado para membro comum.' });
            }
            const resp = custom.resposta
                .replace(/\{nome\}/gi, ehAdmin ? 'AdminTeste' : 'MembroTeste')
                .replace(/\{data\}/gi, new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }))
                .replace(/\{hora\}/gi, new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }))
                .replace(/\{arg\}/gi, texto.split(/\s+/).slice(1).join(' '));
            return res.json({ resultado: 'custom', categoria: 'Comando Personalizado', detalhe: 'Responderia no grupo:', respostaSimulada: resp });
        }

        const builtIn = CATALOGO_INTERNOS.find(c => c.cmd.split(/\s*\/\s*/).includes(token));
        if (builtIn) {
            if (builtIn.tipo === 'admin' && !ehAdmin) {
                return res.json({ resultado: 'ignorado', categoria: 'Comando Admin', detalhe: `Ignorado para membro comum (${builtIn.desc}).` });
            }
            return res.json({ resultado: 'ok', categoria: `Comando Interno (${builtIn.tipo})`, detalhe: builtIn.desc });
        }

        return res.json({
            resultado: 'normal',
            categoria: 'Mensagem comum',
            detalhe: 'Passaria pelos filtros sem bloqueio e contaria conforme o estado atual dos rankings/sorteio.'
        });
    });

    // --- LOGS ---
    app.get('/api/painel/logs', verificarSenha, (req, res) => {
        try {
            if (!fs.existsSync(PASTA_LOGS)) return res.json({ arquivos: [], data: '', linhas: [] });
            const arquivos = fs.readdirSync(PASTA_LOGS).filter(f => f.endsWith('.log')).sort().reverse();
            const escolhido = req.query.data ? `bot-${req.query.data}.log` : arquivos[0];
            const qtd = Math.max(10, Math.min(300, parseInt(req.query.linhas, 10) || 80));
            const caminho = escolhido ? path.join(PASTA_LOGS, path.basename(escolhido)) : '';
            const linhas = (caminho && fs.existsSync(caminho))
                ? fs.readFileSync(caminho, 'utf8').trim().split(/\r?\n/).slice(-qtd)
                : [];
            res.json({ arquivos, selecionado: escolhido || '', linhas });
        } catch (e) {
            res.status(500).json({ erro: e.message });
        }
    });

    // --- CMD / CONSOLE ---
    app.post('/api/painel/cmd', verificarSenha, (req, res) => {
        const comando = String(req.body?.comando || '').trim();
        const modoCompleto = process.env.HABILITAR_CMD_PAINEL === 'true';

        if (!comando) return res.status(400).json({ erro: 'Informe um comando.' });

        if (CMD_SEGUROS[comando]) {
            const [bin, args] = CMD_SEGUROS[comando];
            execFile(bin, args, { timeout: 25000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
                res.json({
                    ok: !err,
                    comando,
                    modoShellCompleto: modoCompleto,
                    saida: (String(stdout || '') + String(stderr || '') || (err ? err.message : '(sem saída)')).slice(-12000)
                });
            });
            return;
        }

        if (!modoCompleto) {
            return res.status(403).json({
                erro: 'Comando fora da lista segura! Para liberar terminal livre no painel, defina HABILITAR_CMD_PAINEL=true (com senha forte!) no .env.',
                permitidos: Object.keys(CMD_SEGUROS)
            });
        }

        execFile('/data/data/com.termux/files/usr/bin/bash', ['-lc', comando], { timeout: 25000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
            res.json({
                ok: !err,
                comando,
                modoShellCompleto: true,
                saida: (String(stdout || '') + String(stderr || '') || (err ? err.message : '(sem saída)')).slice(-12000)
            });
        });
    });
}
