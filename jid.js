const cacheLid = new Map();
function comTimeout(p, ms) {
return Promise.race([
p,
new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))
]);
}
export async function resolverJidReal(sock, chatId, jid) {
if (!jid || typeof jid !== 'string') return jid;
if (jid.endsWith('@s.whatsapp.net')) return jid;
if (cacheLid.has(jid)) return cacheLid.get(jid);
if (!sock || !chatId || !chatId.endsWith('@g.us')) return jid;
try {
const meta = await comTimeout(sock.groupMetadata(chatId), 3000);
const parts = (meta && meta.participants) || [];
for (const p of parts) {
const ph = (p.phoneNumber && p.phoneNumber.endsWith('@s.whatsapp.net') ? p.phoneNumber : '')
|| (p.id && p.id.endsWith('@s.whatsapp.net') ? p.id : '')
|| (p.jid && p.jid.endsWith('@s.whatsapp.net') ? p.jid : '');
if (ph) {
if (p.lid) cacheLid.set(p.lid, ph);
if (p.id && p.id.endsWith('@lid')) cacheLid.set(p.id, ph);
}
}
if (cacheLid.has(jid)) return cacheLid.get(jid);
} catch (_) {}
return jid;
}
