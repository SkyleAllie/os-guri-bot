import { resolverJidReal } from './jid.js';
import { createCanvas, Image, loadImage } from '@napi-rs/canvas';

const BADGES = {
    primeira_msg:     { sym: '💬', cor: '#38bdf8' },
    '100_msgs':       { sym: '⚡', cor: '#22d3ee' },
    '500_msgs':       { sym: '🔥', cor: '#a855f7' },
    '1000_msgs':      { sym: '💎', cor: '#f59e0b' },
    tagarela_2000:    { sym: '👑', cor: '#f43f5e' },
    top3:             { sym: '🥉', cor: '#d97706' },
    top1:             { sym: '🏆', cor: '#fbbf24' },
    sortudo:          { sym: '🍀', cor: '#10b981' },
    participante:     { sym: '🎟️', cor: '#60a5fa' },
    madrugador:       { sym: '🌙', cor: '#818cf8' },
    ativo_7dias:      { sym: '📅', cor: '#34d399' },
    seq_3dias:        { sym: '☄️', cor: '#fb923c' },
    adv:              { sym: '⚠️', cor: '#ef4444' },
    artista_fig:      { sym: '🎨', cor: '#e879f9' },
    velocista:        { sym: '🚀', cor: '#facc15' },
    sobrevivente:     { sym: '🛡️', cor: '#f43f5e' },
    na_trave:         { sym: '🎯', cor: '#fb923c' },
    derrubou_rei:     { sym: '⚔️', cor: '#fbbf24' },
    endoidou_prof:    { sym: '🧠', cor: '#38bdf8' },
    gameplay_clt:     { sym: '💼', cor: '#10b981' },
    cacador_patos:    { sym: '🦆', cor: '#facc15' },
    pato_lendario:    { sym: '🌟', cor: '#f59e0b' },
    mestre_missoes:   { sym: '📜', cor: '#a855f7' },
    natal_guri_2026:  { sym: '🎄', cor: '#ef4444' },
    pegou_drop_natal: { sym: '🎁', cor: '#fbbf24' },
    elon_mosca:       { sym: '🚀', cor: '#38bdf8' },
    fnaf_facil:       { sym: '🐻', cor: '#22c55e' },
    fnaf_normal:      { sym: '🍕', cor: '#eab308' },
    fnaf_dificil:     { sym: '🟣', cor: '#a855f7' },
    fnaf_maratona:    { sym: '👑', cor: '#f59e0b' },
    fnaf_infinito:    { sym: '♾️', cor: '#22d3ee' },
    fnaf_inf_top3:    { sym: '🥉', cor: '#d97706' },
    fnaf_inf_top1:    { sym: '🏆', cor: '#fbbf24' },
    fnaf_streak_20:   { sym: '🧠', cor: '#c084fc' },
    fnaf_10_vitorias: { sym: '📼', cor: '#6366f1' },
    fnaf_100_acertos: { sym: '🔪', cor: '#ef4444' },
    fnaf_salvage_win: { sym: '🔧', cor: '#fb923c' },
    fnaf_salvage_perfeito: { sym: '💼', cor: '#f97316' },
    fnaf_enigma_mestre: { sym: '🧩', cor: '#38bdf8' },
    fnaf_caixa_6am:   { sym: '🎵', cor: '#818cf8' },
    fnaf_ucn_duelista:{ sym: '⚔️', cor: '#f43f5e' },
    fnaf_detetive_mimic: { sym: '🕵️', cor: '#10b981' },
    fnaf_mimic_mestre:{ sym: '🎭', cor: '#a855f7' },
    fnaf_plushtrap_x: { sym: '🐰', cor: '#84cc16' },
    fnaf_mecanico_elite: { sym: '⚡', cor: '#facc15' },
    fnaf_tycoon_dono: { sym: '🍕', cor: '#fbbf24' },
    fnaf_vigia_mestre:{ sym: '📹', cor: '#38bdf8' },
    fnaf_springlock_sobrevivente: { sym: '💦', cor: '#06b6d4' },
    fnaf_roleta_rei:  { sym: '🎲', cor: '#ef4444' },
    virada_2027:      { sym: '🎆', cor: '#fbbf24' },
    drop_anonovo_2027:{ sym: '🎁', cor: '#38bdf8' },
    champanhe_2027:   { sym: '🍾', cor: '#f59e0b' },
    pato_anonovo_2027:{ sym: '🦆', cor: '#facc15' },
    primeiro_2027:    { sym: '⏰', cor: '#22d3ee' },
    veterano_2026_2027:{ sym: '🎊', cor: '#a855f7' },
    cassino_falido:   { sym: '💀', cor: '#ef4444' },
    agiota_vip:       { sym: '🦈', cor: '#0ea5e9' },
    rinha_5_seguidas: { sym: '🐓', cor: '#f97316' },
    sniper_patos:     { sym: '🔫', cor: '#eab308' },
    pix_generoso:     { sym: '🤝', cor: '#10b981' },
    secreta_its_me:   { sym: '👁️', cor: '#1e293b' },
    secreta_1987:     { sym: '📞', cor: '#dc2626' },
    secreta_plinko_8x:{ sym: '🔮', cor: '#9333ea' },
    secreta_crash_101:{ sym: '💥', cor: '#f43f5e' },
    iza_681_lenda:    { sym: '🐻', cor: '#fbbf24' }
};

export const TEMAS_GURI = {
    padrao:   { bg1: '#0f172a', bg2: '#1e1b4b', textMain: '#ffffff', textSub: '#e2e8f0', textMuted: '#cbd5e1', accent: '#38bdf8', secondary: '#818cf8', light: false },
    souzones: { bg1: '#7f1d1d', bg2: '#0c2d48', textMain: '#ffffff', textSub: '#f1f5f9', textMuted: '#bae6fd', accent: '#ef4444', secondary: '#38bdf8', light: false },
    guinas:   { bg1: '#064e3b', bg2: '#14532d', textMain: '#ffffff', textSub: '#dcfce7', textMuted: '#86efac', accent: '#22c55e', secondary: '#a3e635', light: false },
    core:     { bg1: '#1e1b4b', bg2: '#4c1d95', textMain: '#ffffff', textSub: '#ede9fe', textMuted: '#c4b5fd', accent: '#22d3ee', secondary: '#c084fc', light: false },
    gabs:     { bg1: '#1e3a8a', bg2: '#1d4ed8', textMain: '#ffffff', textSub: '#dbeafe', textMuted: '#93c5fd', accent: '#f97316', secondary: '#38bdf8', light: false },
    juh:      { bg1: '#2e1065', bg2: '#831843', textMain: '#fff1f2', textSub: '#fce7f3', textMuted: '#f9a8d4', accent: '#ec4899', secondary: '#c084fc', light: false },
    matei:    { bg1: '#7c2d12', bg2: '#86198f', textMain: '#fffbeb', textSub: '#fef3c7', textMuted: '#f5d0fe', accent: '#f59e0b', secondary: '#e879f9', light: false },
    fuji:     { bg1: '#f8fafc', bg2: '#cbd5e1', textMain: '#0f172a', textSub: '#1e293b', textMuted: '#334155', accent: '#0d9488', secondary: '#d97706', light: true },
    razor:    { bg1: '#18181b', bg2: '#7c2d12', textMain: '#ffffff', textSub: '#ffedd5', textMuted: '#fdba74', accent: '#f97316', secondary: '#ef4444', light: false }
};

function comTimeout(p, ms) {
    return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
}

async function baixarFoto(sock, jid) {
    if (!sock || !jid) return null;
    try {
        const url = await comTimeout(sock.profilePictureUrl(jid, 'image'), 4000);
        if (!url) return null;
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        try {
            const r = await fetch(url, { signal: ctrl.signal });
            if (!r.ok) return null;
            return Buffer.from(await r.arrayBuffer());
        } finally { clearTimeout(t); }
    } catch (_) { return null; }
}

async function resolverPessoa(sock, chatId, alvo, partId, msg, rk, conq) {
    const pegarLocal = (id) => {
        if (!id) return '';
        const n1 = rk.usuarios && rk.usuarios[id] && rk.usuarios[id].nome;
        if (n1 && n1 !== 'Participante') return n1;
        const n2 = conq.usuarios && conq.usuarios[id] && conq.usuarios[id].nome;
        if (n2 && n2 !== 'Participante') return n2;
        return '';
    };
    let nome = pegarLocal(alvo);
    let jidFoto = alvo;
    if (!nome && sock && chatId.endsWith('@g.us')) {
        try {
            const meta = await comTimeout(sock.groupMetadata(chatId), 3000);
            const parts = (meta && meta.participants) || [];
            const p = parts.find(x => x.id === alvo || x.lid === alvo);
            if (p) {
                const ph = p.phoneNumber || (p.id && p.id.endsWith('@s.whatsapp.net') ? p.id : '');
                if (ph) { jidFoto = ph; nome = pegarLocal(ph); }
                if (!nome) nome = p.notify || p.name || '';
            }
        } catch (_) {}
    }
    if ((!nome || /^\d+$/.test(nome)) && alvo === partId && msg.pushName) nome = msg.pushName;
    if (!nome) nome = String(alvo || 'Membro').split('@')[0];
    return { nome: String(nome).trim().slice(0, 22) || 'Membro', jidFoto };
}

function drawCover(ctx, img, x, y, w, h, zoom = 1, offX = 0, offY = 0) {
    const iw = img.width || w;
    const ih = img.height || h;
    const z = Math.max(0.5, Math.min(3, Number(zoom) || 1));
    const scale = Math.max(w / iw, h / ih) * z;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (w - dw) / 2 + (Number(offX) || 0);
    const dy = y + (h - dh) / 2 + (Number(offY) || 0);
    ctx.drawImage(img, dx, dy, dw, dh);
}

function pathMoldura(ctx, x, y, s, tipo) {
    ctx.beginPath();
    if (tipo === 'redonda' || tipo === 'neon') {
        ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
    } else if (tipo === 'hex') {
        const cx = x + s / 2, cy = y + s / 2, r = s / 2;
        for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 3) * i - Math.PI / 2;
            const px = cx + r * Math.cos(ang);
            const py = cy + r * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
    } else {
        ctx.roundRect(x, y, s, s, 26);
    }
}

function desenharAvatar(ctx, st, x, y, s, corBorda) {
    ctx.save();
    pathMoldura(ctx, x, y, s, st.moldura);
    ctx.clip();
    let okFoto = false;
    if (st.avatarBuf) {
        try {
            const img = new Image();
            img.src = st.avatarBuf;
            ctx.drawImage(img, x, y, s, s);
            okFoto = true;
        } catch (_) {}
    }
    if (!okFoto) {
        const ag = ctx.createLinearGradient(x, y, x + s, y + s);
        ag.addColorStop(0, '#1e293b');
        ag.addColorStop(1, '#334155');
        ctx.fillStyle = ag;
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = corBorda;
        ctx.font = `bold ${Math.round(s * 0.44)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText((st.nome[0] || '?').toUpperCase(), x + s / 2, y + s * 0.65);
    }
    ctx.restore();

    ctx.save();
    if (st.moldura === 'neon') {
        ctx.shadowColor = corBorda;
        ctx.shadowBlur = 18;
    }
    pathMoldura(ctx, x, y, s, st.moldura);
    ctx.lineWidth = st.moldura === 'neon' ? 5 : 4;
    ctx.strokeStyle = corBorda;
    ctx.stroke();
    ctx.restore();
}

function setTextShadow(ctx, light) {
    if (light) {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.75)';
        ctx.shadowBlur = 6;
    } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 10;
    }
}

export function gerarCardPerfil(st) {
    const W = 860, H = 500;
    const cv = createCanvas(W, H);
    const ctx = cv.getContext('2d');
    const temaKey = TEMAS_GURI[st.tema] ? st.tema : 'padrao';
    const tCfg = TEMAS_GURI[temaKey];

    const accent = st.corTexto || tCfg.accent;
    const corNome = st.corNome || tCfg.textMain;
    const corBarra = st.corBarra || accent;
    const corBorda = st.corBorda || accent;
    const opacidade = typeof st.opacidadeFundo === 'number' ? st.opacidadeFundo : 0.28;
    const layout = ['limpo', 'classico', 'banner', 'arcade', 'revista', 'minimal'].includes(st.layout) ? st.layout : 'limpo';

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 28);
    ctx.clip();

    // 1. FUNDO FULL-BLEED + ESCURECIMENTO UNIFORME REAL
    const gBase = ctx.createLinearGradient(0, 0, W, H);
    gBase.addColorStop(0, tCfg.bg1);
    gBase.addColorStop(1, tCfg.bg2);
    ctx.fillStyle = gBase;
    ctx.fillRect(0, 0, W, H);

    const alpha = Math.max(0, Math.min(0.85, opacidade));
    if (st.bgBuf) {
        try {
            const img = new Image();
            img.src = st.bgBuf;
            if (layout === 'banner') {
                ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 195); ctx.clip();
                drawCover(ctx, img, 0, 0, W, 195, st.bgZoom, st.bgOffX, st.bgOffY);
                if (alpha > 0.01) { ctx.fillStyle = `rgba(0,0,0,${alpha})`; ctx.fillRect(0, 0, W, 195); }
                ctx.restore();
            } else {
                drawCover(ctx, img, 0, 0, W, H, st.bgZoom, st.bgOffX, st.bgOffY);
                if (alpha > 0.01) {
                    ctx.fillStyle = tCfg.light ? `rgba(255,255,255,${alpha})` : `rgba(5,8,16,${alpha})`;
                    ctx.fillRect(0, 0, W, H);
                }
            }
        } catch (_) {}
    } else if (alpha > 0.01 && !tCfg.light) {
        ctx.fillStyle = `rgba(0,0,0,${alpha * 0.65})`;
        ctx.fillRect(0, 0, W, H);
    }

    const renderSelos = (sx, sy, step = 38) => {
        const lista = (st.conqIds || []).slice(0, 8);
        ctx.save();
        ctx.shadowBlur = 0;
        lista.forEach((id, idx) => {
            const b = BADGES[id] || { sym: '🏅', cor: accent };
            const bx = sx + idx * step;
            ctx.fillStyle = b.cor;
            ctx.beginPath();
            ctx.roundRect(bx, sy - 16, 30, 30, 9);
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.stroke();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '17px sans-serif';
            ctx.fillText(b.sym, bx + 15, sy);
        });
        ctx.restore();
    };

    const renderBarraECoins = (bx, by, bw) => {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = tCfg.light ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.roundRect(bx, by, bw, 34, 10); ctx.fill();
        const pct = Math.max(0.06, Math.min(1, st.progresso));
        ctx.fillStyle = corBarra;
        ctx.beginPath(); ctx.roundRect(bx, by, Math.round(bw * pct), 34, 10); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('xp  •  ' + st.barLabel, bx + 14, by + 22, bw - 24);

        const px = bx + bw + 14;
        ctx.fillStyle = tCfg.light ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.roundRect(px, by, 160, 34, 10); ctx.fill();
        ctx.fillStyle = corNome; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`🪙 ${st.coins} GC`, px + 80, by + 22, 148);
        ctx.restore();
    };

    setTextShadow(ctx, tCfg.light);
    const bioFinal = st.bio || (st.inscrito ? `Inscrito no sorteio (${st.pesoSorteio || 1}x tickets)` : 'Personalize seu perfil no site /perfil!');
    const subLinha = st.tagVip ? `${st.tagVip}  •  ${st.patenteNome}` : st.patenteNome;

    if (layout === 'arcade') {
        // LAYOUT ARCADE (Avatar gigante à direita + ficha limpa à esquerda)
        desenharAvatar(ctx, st, 575, 56, 235, corBorda);
        ctx.textAlign = 'center'; ctx.fillStyle = corNome; ctx.font = 'bold 26px sans-serif';
        ctx.fillText(`lvl ${st.lvl}  •  ${st.posRk > 0 ? '#' + st.posRk : '#—'}`, 692, 326);

        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 38px sans-serif';
        ctx.fillText(st.nome, 36, 68, 510);
        ctx.fillStyle = tCfg.textSub; ctx.font = 'bold 18px sans-serif';
        ctx.fillText(subLinha, 36, 98, 510);
        renderSelos(36, 134);
        renderBarraECoins(36, 174, 340);

        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 18px sans-serif';
        ctx.fillText(`💬 Mensagens: ${st.mensagens} sem (${st.msgsTotal} total)`, 36, 250);
        ctx.fillText(`🔥 Ofensiva: ${st.ofensiva}d  •  📅 ${st.diasAtivos}d ativos`, 36, 282);
        ctx.fillText(`💭 Sobre mim`, 36, 330);
        ctx.fillStyle = tCfg.textSub; ctx.font = '16px sans-serif';
        ctx.fillText(bioFinal, 36, 358, 510);
    } else if (layout === 'revista') {
        // LAYOUT REVISTA (Cabeçalho editorial limpo + foto grande à esquerda)
        ctx.save(); ctx.shadowBlur = 0;
        ctx.fillStyle = corBarra; ctx.fillRect(0, 0, W, 56);
        ctx.fillStyle = '#090d16'; ctx.textAlign = 'left'; ctx.font = 'bold 22px sans-serif';
        ctx.fillText(`OS GURI  •  LVL ${st.lvl}`, 34, 36);
        ctx.textAlign = 'right';
        ctx.fillText(st.posRk > 0 ? 'RANK #' + st.posRk : 'RANK #—', W - 34, 36);
        ctx.restore();

        desenharAvatar(ctx, st, 36, 84, 210, corBorda);
        const rx = 274;
        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 40px sans-serif';
        ctx.fillText(st.nome, rx, 126, 550);
        ctx.fillStyle = tCfg.textSub; ctx.font = 'bold 18px sans-serif';
        ctx.fillText(subLinha, rx, 156, 550);
        renderSelos(rx, 192);
        renderBarraECoins(rx, 232, 370);

        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 18px sans-serif';
        ctx.fillText(`💬 ${st.mensagens} sem (${st.msgsTotal} total)   •   🔥 ${st.ofensiva}d   •   📅 ${st.diasAtivos}d`, rx, 306, 550);
        ctx.fillText(`💭 Sobre mim`, rx, 352);
        ctx.fillStyle = tCfg.textSub; ctx.font = '16px sans-serif';
        ctx.fillText(bioFinal, rx, 380, 550);
    } else if (layout === 'minimal') {
        // LAYOUT MINIMALISTA (Centralizado, super limpo, sem poluição)
        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 30px sans-serif';
        ctx.fillText(`lvl ${st.lvl}`, 36, 52);
        ctx.textAlign = 'right'; ctx.fillText(st.posRk > 0 ? '#' + st.posRk : '#—', W - 36, 52);

        desenharAvatar(ctx, st, W / 2 - 64, 46, 128, corBorda);
        ctx.textAlign = 'center'; ctx.fillStyle = corNome; ctx.font = 'bold 34px sans-serif';
        ctx.fillText(st.nome, W / 2, 212, 680);
        ctx.fillStyle = tCfg.textSub; ctx.font = 'bold 17px sans-serif';
        ctx.fillText(`${subLinha}  •  🪙 ${st.coins} GC  •  💬 ${st.msgsTotal} msgs`, W / 2, 240, 740);

        const listaM = (st.conqIds || []).slice(0, 8);
        if (listaM.length > 0) {
            const totalW = listaM.length * 38 - 8;
            renderSelos(W / 2 - totalW / 2, 276);
        }

        ctx.save(); ctx.shadowBlur = 0;
        const bx = W / 2 - 220;
        ctx.fillStyle = tCfg.light ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.roundRect(bx, 314, 440, 28, 14); ctx.fill();
        ctx.fillStyle = corBarra;
        ctx.beginPath(); ctx.roundRect(bx, 314, Math.round(440 * Math.max(0.06, Math.min(1, st.progresso))), 28, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`xp  •  ${st.barLabel}`, W / 2, 333);
        ctx.restore();

        ctx.textAlign = 'center'; ctx.fillStyle = tCfg.textSub; ctx.font = 'italic 16px sans-serif';
        ctx.fillText(`“${bioFinal}”`, W / 2, 382, 700);
    } else {
        // LAYOUT LIMPO & BANNER TOPO
        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 34px sans-serif';
        ctx.fillText(`lvl ${st.lvl}`, 36, 56);
        ctx.textAlign = 'right'; ctx.font = 'bold 36px sans-serif';
        ctx.fillText(st.posRk > 0 ? '#' + st.posRk : '#—', W - 36, 56);

        const isBanner = layout === 'banner';
        const avX = isBanner ? 44 : 36, avY = isBanner ? 118 : 88, avS = isBanner ? 136 : 124;
        desenharAvatar(ctx, st, avX, avY, avS, corBorda);

        const infoX = avX + avS + 22;
        const selosY = isBanner ? 218 : 112;
        renderSelos(infoX, selosY);

        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = corNome; ctx.font = 'bold 34px sans-serif';
        ctx.fillText(st.nome, infoX, selosY + 46, 480);
        ctx.fillStyle = tCfg.textSub; ctx.font = 'bold 18px sans-serif';
        ctx.fillText(subLinha, infoX, selosY + 74, 480);

        const barY = isBanner ? 314 : 236;
        renderBarraECoins(36, barY, 350);

        const statY = barY + 66;
        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`💬 Mensagens`, 36, statY);
        ctx.fillText(`🔥 Ofensiva / Dias`, 36, statY + 32);
        ctx.textAlign = 'right';
        ctx.fillText(`${st.mensagens} sem  (${st.msgsTotal} total)`, 550, statY);
        ctx.fillText(`${st.ofensiva}d seq  •  ${st.diasAtivos}d ativos`, 550, statY + 32);

        const aboutY = statY + 72;
        ctx.textAlign = 'left'; ctx.fillStyle = corNome; ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`💭 Sobre mim`, 36, aboutY);
        ctx.fillStyle = tCfg.textSub; ctx.font = '16px sans-serif';
        ctx.fillText(bioFinal, 36, aboutY + 28, 520);
    }

    // 7. MÚLTIPLOS STICKERS / ADESIVOS LIVRES (posicionados pelo usuário!)
    const stickers = Array.isArray(st.stickersBuffers) ? st.stickersBuffers : [];
    stickers.forEach(stk => {
        if (!stk || !stk.buf) return;
        try {
            let img = stk.imgDecoded;
            if (!img) { img = new Image(); img.src = stk.buf; }
            const sw = Math.max(28, Math.min(420, Number(stk.w || stk.size) || 100));
            const sh = Math.max(28, Math.min(420, Number(stk.h || stk.size) || 100));
            const sx = Math.max(-50, Math.min(W - 20, Number(stk.x) || 650));
            const sy = Math.max(-50, Math.min(H - 20, Number(stk.y) || 260));
            const rot = ((Number(stk.rot) || 0) * Math.PI) / 180;
            const iw = img.width || sw;
            const ih = img.height || sh;
            ctx.save();
            ctx.translate(sx + sw / 2, sy + sh / 2);
            ctx.rotate(rot);
            ctx.scale(sw / iw, sh / ih);
            ctx.shadowColor = 'rgba(0,0,0,0.65)';
            ctx.shadowBlur = 12;
            ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
            ctx.restore();
        } catch (_) {}
    });

    ctx.restore();

    // Borda externa fina e elegante
    ctx.beginPath();
    ctx.roundRect(1, 1, W - 2, H - 2, 28);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = corBorda;
    ctx.stroke();

    return cv.toBuffer('image/png');
}

export async function executarPerfil(msg, chatId, partId, deps) {
    const ctxInfo = deps.extrairContextInfo(msg);
    const mencao = ctxInfo && ctxInfo.mentionedJid && ctxInfo.mentionedJid[0];
    const rawAlvo = mencao || (ctxInfo && ctxInfo.participant) || partId;
    const alvo = await resolverJidReal(deps.sock, chatId, rawAlvo);

    const customEco = typeof deps.obterCustomizacaoPerfilEco === 'function'
        ? deps.obterCustomizacaoPerfilEco(alvo, rawAlvo)
        : {};

    const rk = deps.lerRanking();
    const conq = deps.lerConquistas();
    const dados = deps.lerDados();
    const xpDb = deps.carregarXp(deps.lerRanking);

    const ordenados = Object.values(rk.usuarios || {}).sort((a, b) => (b.mensagens || 0) - (a.mensagens || 0));
    const posRk = ordenados.findIndex(u => u.id === alvo) + 1;
    const regRk = rk.usuarios && rk.usuarios[alvo];
    const uXp = xpDb.usuarios && xpDb.usuarios[alvo];

    const msgsSemana = regRk ? (regRk.mensagens || 0) : 0;
    const msgsHist = (rk.historico && rk.historico[alvo]) || 0;
    const msgsXpLegado = uXp ? (uXp.msgsTotal || 0) : 0;
    const msgsTotal = Math.max(msgsSemana, msgsHist, msgsXpLegado);
    const ofensiva = (rk.ofensivas && rk.ofensivas[alvo] && rk.ofensivas[alvo].dias) || (uXp ? (uXp.ofensiva || 0) : 0);

    const pat = deps.obterPatente(msgsTotal);
    const lvl = Math.max(1, deps.PATENTES.findIndex(p => p.nome === pat.atual.nome) + 1);
    let progresso = 1;
    let barLabel = `${msgsTotal} msgs (MAX)`;
    if (pat.proxima) {
        const span = Math.max(1, pat.proxima.min - pat.atual.min);
        const feito = Math.max(0, msgsTotal - pat.atual.min);
        progresso = feito / span;
        barLabel = `${msgsTotal} / ${pat.proxima.min}`;
    }

    const numLimpoAlvo = String(alvo || "").split("@")[0].split(":")[0].replace(/\D/g, "");
    const numLimpoRaw = String(rawAlvo || "").split("@")[0].split(":")[0].replace(/\D/g, "");
    const regsConq = Object.entries(conq.usuarios || {}).filter(([k]) => {
        if (k === alvo || k === rawAlvo) return true;
        const kn = String(k).split("@")[0].split(":")[0].replace(/\D/g, "");
        return kn && (kn === numLimpoAlvo || kn === numLimpoRaw);
    }).map(([, v]) => v);
    const todasConqUser = Array.from(new Set(regsConq.flatMap(r => Array.isArray(r?.conquistas) ? r.conquistas : [])));

    const vitrineResolvida = (customEco.vitrineConquistas || []).map(token => {
        if (/^\d+$/.test(String(token))) {
            const cObj = deps.CONQUISTAS[parseInt(token, 10) - 1];
            return cObj ? cObj.id : '';
        }
        return token;
    }).filter(id => id && todasConqUser.includes(id));

    const conqIds = vitrineResolvida.length > 0 ? vitrineResolvida : todasConqUser;
    const diasEntry = Object.entries(conq.dias || {}).find(([k]) => {
        if (k === alvo || k === rawAlvo) return true;
        const kn = String(k).split("@")[0].split(":")[0].replace(/\D/g, "");
        return kn && (kn === numLimpoAlvo || kn === numLimpoRaw);
    });
    const diasAtivos = (diasEntry && Array.isArray(diasEntry[1]) && diasEntry[1].length) || 0;
    const listaS = deps.calcularParticipantesComPeso(dados);
    const regS = listaS.find(p => p.id === alvo);

    try {
        const info = await resolverPessoa(deps.sock, chatId, alvo, partId, msg, rk, conq);
        const avatarBuf = await baixarFoto(deps.sock, info.jidFoto);

        const temaAtual = customEco.tema || 'padrao';
        const temaBgPath = `./temas-bg/${temaAtual}.jpg`;
        let bgBuf = null;
        if (customEco.fundoPath && deps.fsSync && deps.fsSync.existsSync(customEco.fundoPath)) {
            bgBuf = deps.fsSync.readFileSync(customEco.fundoPath);
        } else if (deps.fsSync && deps.fsSync.existsSync(temaBgPath)) {
            bgBuf = deps.fsSync.readFileSync(temaBgPath);
        } else {
            bgBuf = deps.obterBufferRankingBg();
        }

        // Carrega todos os stickers salvos do usuário (suporta múltiplos stickers + sticker único legado)
        const stickersBuffers = [];
        if (Array.isArray(customEco.stickersLista)) {
            for (const item of customEco.stickersLista) {
                if (item && item.arquivo && deps.fsSync && deps.fsSync.existsSync(item.arquivo)) {
                    const bufS = deps.fsSync.readFileSync(item.arquivo);
                    const imgDecoded = await loadImage(bufS).catch(() => null);
                    stickersBuffers.push({
                        buf: bufS, imgDecoded,
                        x: item.x, y: item.y, w: item.w || item.size, h: item.h || item.size, rot: item.rot || 0
                    });
                }
            }
        }
        if (stickersBuffers.length === 0 && customEco.stickerPath && deps.fsSync && deps.fsSync.existsSync(customEco.stickerPath)) {
            stickersBuffers.push({
                buf: deps.fsSync.readFileSync(customEco.stickerPath),
                x: typeof customEco.stickerX === 'number' ? customEco.stickerX : 680,
                y: typeof customEco.stickerY === 'number' ? customEco.stickerY : 280,
                size: Number(customEco.stickerSize) || 105
            });
        }

        const imgBuf = gerarCardPerfil({
            nome: info.nome, posRk, lvl,
            patenteNome: pat.atual.nome,
            msgsTotal, ofensiva, progresso, barLabel,
            coins: Number(customEco.coins) || 0,
            tagVip: customEco.tagVip || '',
            corTexto: customEco.corTexto || '',
            corNome: customEco.corNome || '',
            corBarra: customEco.corBarra || '',
            corBorda: customEco.corBorda || '',
            opacidadeFundo: typeof customEco.opacidadeFundo === 'number' ? customEco.opacidadeFundo : 0.28,
            tema: temaAtual,
            layout: customEco.layout || 'limpo',
            bio: customEco.bio || '',
            moldura: customEco.moldura || 'quadrada',
            mensagens: msgsSemana,
            diasAtivos, conqIds,
            inscrito: Boolean(regS),
            pesoSorteio: regS ? regS.peso : 1,
            avatarBuf, bgBuf, bgZoom: Number(customEco.bgZoom) || 1, bgOffX: Number(customEco.bgOffX) || 0, bgOffY: Number(customEco.bgOffY) || 0, stickersBuffers
        });
        await deps.enviarSeguro(chatId, {
            image: imgBuf,
            mimetype: 'image/png',
            caption: '🪪 *PERFIL DE @' + alvo.split('@')[0] + '* • ' + pat.atual.nome + '\n_Personalize o seu no Estúdio Web com *!editarperfil* (ou *!customperfil*)_',
            mentions: [rawAlvo]
        });
    } catch (e) {
        deps.registrarLog('ERRO', 'Erro no !perfil v6: ' + e.message);
        await deps.enviarSeguro(chatId, { text: 'Erro ao gerar !perfil: ' + e.message });
    }
}
