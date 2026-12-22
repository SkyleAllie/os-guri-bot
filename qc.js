import fs from 'fs';
import { execFile } from 'child_process';
import { createCanvas, Image } from '@napi-rs/canvas';

const CORES = ['#38bdf8', '#fbbf24', '#a855f7', '#10b981', '#fb923c', '#f43f5e'];

function corPorId(id) {
    let soma = 0;
    const s = String(id || '');
    for (let i = 0; i < s.length; i++) soma += s.charCodeAt(i);
    return CORES[soma % CORES.length];
}

function comTimeout(prom, ms) {
    return Promise.race([
        prom,
        new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))
    ]);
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
    const pegarNomeLocal = (id) => {
        if (!id) return '';
        const n1 = rk.usuarios && rk.usuarios[id] && rk.usuarios[id].nome;
        if (n1 && n1 !== 'Participante') return n1;
        const n2 = conq.usuarios && conq.usuarios[id] && conq.usuarios[id].nome;
        if (n2 && n2 !== 'Participante') return n2;
        return '';
    };
    let nome = pegarNomeLocal(alvo);
    let jidFoto = alvo;
    if (!nome && sock && chatId.endsWith('@g.us')) {
        try {
            const meta = await comTimeout(sock.groupMetadata(chatId), 3000);
            const parts = (meta && meta.participants) || [];
            const p = parts.find(x => x.id === alvo || x.lid === alvo);
            if (p) {
                const phone = p.phoneNumber || (p.id && p.id.endsWith('@s.whatsapp.net') ? p.id : '');
                if (phone) {
                    jidFoto = phone;
                    nome = pegarNomeLocal(phone);
                }
                if (!nome) nome = p.notify || p.name || '';
            }
        } catch (_) {}
    }
    if (!nome && alvo === partId && msg.pushName) nome = msg.pushName;
    if (!nome) nome = String(alvo || 'Membro').split('@')[0];
    return { nome: String(nome).trim().slice(0, 24) || 'Membro', jidFoto };
}

function quebrarLinhas(ctx, texto, maxW, maxL) {
    const clean = String(texto || '').split('\r').join('').split('\n').join(' ').trim();
    const palavras = clean.split(' ').filter(Boolean);
    const linhas = [];
    let atual = '';
    for (const p of palavras) {
        const teste = atual ? atual + ' ' + p : p;
        if (ctx.measureText(teste).width <= maxW) {
            atual = teste;
        } else {
            if (atual) linhas.push(atual);
            if (ctx.measureText(p).width > maxW) {
                let ped = '';
                for (const ch of p) {
                    if (ctx.measureText(ped + ch).width > maxW) {
                        linhas.push(ped); ped = ch;
                    } else { ped += ch; }
                }
                atual = ped;
            } else { atual = p; }
        }
        if (linhas.length >= maxL) break;
    }
    if (atual && linhas.length < maxL) linhas.push(atual);
    if (linhas.length === 0) linhas.push('');
    return linhas;
}

function gerarPngQuote(nome, texto, avatar, alvoId) {
    const W = 512;
    const avSize = 96;
    const avX = 12;
    const bX = avX + avSize + 14;
    const bW = W - bX - 12;
    const padX = 24;
    const maxTxtW = bW - padX * 2;
    const txtLimpo = String(texto || '').slice(0, 240);
    const len = txtLimpo.length;
    const fontSize = len <= 22 ? 42 : len <= 55 ? 36 : len <= 110 ? 30 : 26;
    const lineH = Math.round(fontSize * 1.24);
    const maxL = len <= 55 ? 5 : 8;

    const tmpCv = createCanvas(W, 100);
    const tCtx = tmpCv.getContext('2d');
    tCtx.font = (len <= 22 ? 'bold ' : '') + fontSize + 'px sans-serif';
    const linhas = quebrarLinhas(tCtx, txtLimpo, maxTxtW, maxL);

    const bH = Math.min(488, 22 + 40 + 10 + linhas.length * lineH + 38);
    const H = Math.max(avSize + 24, bH + 24);
    const bY = Math.floor((H - bH) / 2);
    const avY = bY;

    const cv = createCanvas(W, H);
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const cor = corPorId(alvoId);

    ctx.save();
    ctx.beginPath();
    ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    let okFoto = false;
    if (avatar) {
        try {
            const img = new Image();
            img.src = avatar;
            ctx.drawImage(img, avX, avY, avSize, avSize);
            okFoto = true;
        } catch (_) {}
    }
    if (!okFoto) {
        ctx.fillStyle = cor;
        ctx.fillRect(avX, avY, avSize, avSize);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 46px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((nome[0] || '?').toUpperCase(), avX + avSize / 2, avY + 64);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = cor;
    ctx.stroke();

    ctx.fillStyle = '#1f2c34';
    ctx.beginPath();
    ctx.roundRect(bX, bY, bW, bH, 26);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bX + 3, bY + 18);
    ctx.lineTo(bX - 14, bY + 28);
    ctx.lineTo(bX + 3, bY + 46);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = cor;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(nome, bX + padX, bY + 48, maxTxtW);

    ctx.fillStyle = '#f8fafc';
    ctx.font = (len <= 22 ? 'bold ' : '') + fontSize + 'px sans-serif';
    linhas.forEach((l, i) => {
        ctx.fillText(l, bX + padX, bY + 68 + fontSize + i * lineH);
    });

    const hora = new Date().toLocaleTimeString('pt-BR', {
        timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
    });
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText(hora, bX + bW - 20, bY + bH - 14);

    return cv.toBuffer('image/png');
}

function pngParaWebp(inFile, outFile) {
    const vf = 'scale=512:512:force_original_aspect_ratio=decrease,'
        + 'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
    return new Promise((resolve, reject) => {
        execFile('ffmpeg', [
            '-y', '-i', inFile, '-vf', vf,
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '85',
            '-preset', 'default', '-an', outFile
        ], { timeout: 30000 }, (err, _o, stderr) => {
            if (err) reject(new Error(stderr || err.message));
            else resolve();
        });
    });
}

export async function executarQc(msg, chatId, partId, deps) {
    const ctx = deps.extrairContextInfo(msg);
    const q = deps.unwrapObjetoMensagem(ctx && ctx.quotedMessage);
    if (!q) {
        await deps.enviarSeguro(chatId, {
            text: 'Responda uma mensagem com !qc para virar figurinha.'
        });
        return;
    }
    const txt = (
        q.conversation
        || (q.extendedTextMessage && q.extendedTextMessage.text)
        || (q.imageMessage && q.imageMessage.caption)
        || (q.videoMessage && q.videoMessage.caption)
        || (q.documentMessage && q.documentMessage.caption)
        || ''
    ).trim();
    if (!txt) {
        await deps.enviarSeguro(chatId, {
            text: 'A mensagem respondida nao tem texto.'
        });
        return;
    }
    const alvo = (ctx && ctx.participant) || partId;
    const rk = deps.lerRanking();
    const conq = deps.lerConquistas();
    await deps.enviarSeguro(chatId, { react: { text: '⏳', key: msg.key } });
    const uid = Date.now() + '_' + process.pid;
    const tmpPng = './temp_qc_' + uid + '.png';
    const tmpWebp = './temp_qc_' + uid + '.webp';
    try {
        const info = await resolverPessoa(deps.sock, chatId, alvo, partId, msg, rk, conq);
        const av = await baixarFoto(deps.sock, info.jidFoto);
        fs.writeFileSync(tmpPng, gerarPngQuote(info.nome, txt, av, alvo));
        await pngParaWebp(tmpPng, tmpWebp);
        const buf = fs.readFileSync(tmpWebp);
        await deps.sock.sendMessage(chatId, { sticker: buf }, { quoted: msg });
        await deps.enviarSeguro(chatId, { react: { text: '✅', key: msg.key } });
    } catch (e) {
        deps.registrarLog('ERRO', 'Erro no !qc: ' + e.message);
        await deps.enviarSeguro(chatId, { react: { text: '❌', key: msg.key } });
        await deps.enviarSeguro(chatId, { text: 'Erro no !qc: ' + e.message });
    } finally {
        for (const f of [tmpPng, tmpWebp]) {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
        }
    }
}
