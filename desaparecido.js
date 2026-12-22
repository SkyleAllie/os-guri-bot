import { resolverJidReal } from './jid.js';
import { createCanvas, Image } from '@napi-rs/canvas';
const PISTAS = [
'Recompensa: 1 pastel de carne e 1 caldo de cana.',
'Pista: visto pela ultima vez comprando 131 cartas no UNO.',
'Pista: saiu para buscar a vo no jiu-jitsu e nao voltou.',
'Recompensa: Não tomar tiro na redênção.',
'Pista: deu rage quit.',
'Pista: foi buscar um fone e nunca mais voltou.'
];
async function baixarFoto(sock, jid) {
if (!sock || !jid) return null;
try {
const url = await Promise.race([sock.profilePictureUrl(jid, 'image'), new Promise((_, r) => setTimeout(() => r(new Error('timeout foto')), 4000))]);
if (!url) return null;
const ctrl = new AbortController();
const t = setTimeout(() => ctrl.abort(), 5000);
try {
const r = await fetch(url, { signal: ctrl.signal });
if (!r.ok) return null;
return Buffer.from(await r.arrayBuffer());
} finally { clearTimeout(t); }
} catch (_) { return null; }
}
function formatarSumido(ts) {
if (!ts || ts <= 0) return 'sem registro recente';
const h = Math.floor((Date.now() - ts) / 3600000);
if (h >= 24) return 'ha ' + Math.floor(h / 24) + ' dia(s)';
if (h >= 1) return 'ha ' + h + 'h';
return 'ha ' + Math.max(1, Math.floor((Date.now() - ts) / 60000)) + ' min';
}
function escolherMaisSumido(rk, conq, mapaAtiv) {
const m = new Map();
const add = (id, nome) => {
const n = String(nome || '').trim();
if (!id || m.has(id) || !n || n === 'Participante') return;
m.set(id, { id, nome: n, ts: mapaAtiv[id] || 0 });
};
for (const [id, u] of Object.entries(rk.usuarios || {})) add(id, u && u.nome);
for (const [id, u] of Object.entries(conq.usuarios || {})) add(id, u && u.nome);
return Array.from(m.values()).sort((a, b) => a.ts - b.ts)[0] || null;
}
function gerarCartaz(nome, tempoTxt, pista, avatarBuf) {
const W = 640, H = 820;
const cv = createCanvas(W, H), ctx = cv.getContext('2d');
const g = ctx.createLinearGradient(0, 0, W, H);
g.addColorStop(0, '#f3e5c3'); g.addColorStop(1, '#d8be8a');
ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
ctx.strokeStyle = '#3b2816'; ctx.lineWidth = 10;
ctx.strokeRect(20, 20, W - 40, H - 40);
ctx.lineWidth = 2; ctx.strokeRect(32, 32, W - 64, H - 64);
ctx.textAlign = 'center';
ctx.fillStyle = '#991b1b'; ctx.font = 'bold 58px sans-serif';
ctx.fillText('DESAPARECIDO', W / 2, 108);
ctx.fillStyle = '#3b2816'; ctx.font = 'bold 20px sans-serif';
ctx.fillText('ULTIMA VEZ VISTO INDO PARA RONDONIA', W / 2, 146);
const fx = 140, fy = 178, fs = 360;
ctx.fillStyle = '#1f1610'; ctx.fillRect(fx - 8, fy - 8, fs + 16, fs + 16);
let ok = false;
if (avatarBuf) {
try {
const img = new Image(); img.src = avatarBuf;
ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, fs, fs); ctx.clip();
ctx.drawImage(img, fx, fy, fs, fs);
ctx.fillStyle = 'rgba(112,66,20,0.22)'; ctx.fillRect(fx, fy, fs, fs);
ctx.restore(); ok = true;
} catch (_) {}
}
if (!ok) {
ctx.fillStyle = '#2d241c'; ctx.fillRect(fx, fy, fs, fs);
ctx.fillStyle = '#d8be8a'; ctx.font = 'bold 140px sans-serif';
ctx.fillText((nome[0] || '?').toUpperCase(), W / 2, fy + 225);
ctx.font = 'bold 20px sans-serif';
ctx.fillText('SEM FOTO DE PERFIL', W / 2, fy + 310);
}
ctx.save(); ctx.translate(W / 2 + 100, fy + 62); ctx.rotate(0.24);
ctx.strokeStyle = 'rgba(185,28,28,0.9)'; ctx.lineWidth = 6;
ctx.strokeRect(-95, -28, 190, 56);
ctx.fillStyle = 'rgba(185,28,28,0.92)'; ctx.font = 'bold 34px sans-serif';
ctx.fillText('SUMIDO', 0, 12); ctx.restore();
ctx.textAlign = 'center';
ctx.fillStyle = '#2b1b0e'; ctx.font = 'bold 36px sans-serif';
ctx.fillText(String(nome || 'Membro').slice(0, 22), W / 2, 608);
ctx.fillStyle = '#991b1b'; ctx.font = 'bold 24px sans-serif';
ctx.fillText('Tempo offline: ' + tempoTxt, W / 2, 650);
ctx.fillStyle = '#3b2816'; ctx.font = 'bold 19px sans-serif';
const l1 = pista.slice(0, 44), l2 = pista.slice(44).trim();
if (l2) { ctx.fillText(l1, W / 2, 700); ctx.fillText(l2, W / 2, 728); }
else { ctx.fillText(pista, W / 2, 712); }
ctx.fillStyle = '#5c4028'; ctx.font = 'bold 15px sans-serif';
ctx.fillText('OS GURI • PROCURA-SE NO CHAT', W / 2, 772);
return cv.toBuffer('image/png');
}
export async function executarDesaparecido(msg, chatId, partId, deps) {
const ctx = deps.extrairContextInfo(msg);
const mencao = ctx && ctx.mentionedJid && ctx.mentionedJid[0];
const rk = deps.lerRanking(), conq = deps.lerConquistas();
const mapaAtiv = deps.obterUltimaAtividadePorChat(chatId) || {};
let rawA = mencao || (ctx && ctx.participant) || null;
 let alvo = rawA ? await resolverJidReal(deps.sock, chatId, rawA) : null;
if (!alvo) {
const s = escolherMaisSumido(rk, conq, mapaAtiv);
alvo = s ? s.id : partId;
}
const nome = (rk.usuarios && rk.usuarios[alvo] && rk.usuarios[alvo].nome)
|| (conq.usuarios && conq.usuarios[alvo] && conq.usuarios[alvo].nome)
|| alvo.split('@')[0];
const tempoTxt = formatarSumido(mapaAtiv[alvo] || 0);
const pista = PISTAS[Math.floor(Math.random() * PISTAS.length)];
await deps.enviarSeguro(chatId, { react: { text: '🔎', key: msg.key } });
try {
const foto = await baixarFoto(deps.sock, alvo);
console.log('[DESAP] gerando', alvo, 'foto:', Boolean(foto));
 const imgBuf = gerarCartaz(nome, tempoTxt, pista, foto);
const cap = '🚨 DESAPARECIDO: @' + alvo.split('@')[0]
+ '\n_Visto por ultimo: ' + tempoTxt + '_\n' + pista;
await deps.enviarSeguro(chatId, {
image: imgBuf, mimetype: 'image/png', caption: cap, mentions: [alvo]
});
} catch (e) {
console.error('[DESAP] ERRO:', e.message);
 deps.registrarLog('ERRO', 'Erro no !desaparecido: ' + e.message);
await deps.enviarSeguro(chatId, { text: 'Erro cartaz: ' + e.message });
}
}
