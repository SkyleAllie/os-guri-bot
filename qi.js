function hashTexto(str) {
let h = 2166136261;
const s = String(str || '');
for (let i = 0; i < s.length; i++) {
h ^= s.charCodeAt(i);
h = Math.imul(h, 16777619);
}
return Math.abs(h >>> 0);
}
const FRASES = [
{ qi: '-1.000 QI', txt: 'Cerebro lisinho confirmado! Da pra ver o reflexo da lampada.' },
{ qi: '-500 QI', txt: 'Nivel Gabs no Codenames.' },
{ qi: '-131 QI', txt: 'Comprou a pilha inteira do UNO .' },
{ qi: '12 QI', txt: 'coloca no ar condicionado, to com calor.' },
{ qi: '37 QI', txt: 'quase quebrando o teclado.' },
{ qi: '78 QI', txt: 'ta vivo pelo menos.' },
{ qi: '95 QI', txt: 'muito mais que todos os guri.' },
{ qi: '112 QI', txt: 'tá mais que o fuji (3 de qi).' },
{ qi: '148 QI', txt: 'É OS GURI DO GRÊMIO.' },
{ qi: '185 QI', txt: 'conseguiu não dar rage quit.' },
{ qi: '200.000 QI', txt: 'PERAE ALBERT EINSTEIN, antes do einstein a gravidade não existia.' },
{ qi: '999.999 QI', txt: 'Cérebro do Gabs (as vezes.).' }
];
export async function executarQi(msg, chatId, partId, deps) {
const ctx = deps.extrairContextInfo(msg);
const mencao = ctx && ctx.mentionedJid && ctx.mentionedJid[0];
const alvo = mencao || (ctx && ctx.participant) || partId;
const q = deps.unwrapObjetoMensagem(ctx && ctx.quotedMessage);
const txt = q ? (q.conversation
|| (q.extendedTextMessage && q.extendedTextMessage.text)
|| (q.imageMessage && q.imageMessage.caption) || '').trim() : '';
const hoje = new Date().toLocaleDateString('sv-SE', {
timeZone: 'America/Sao_Paulo'
});
const idx = hashTexto(hoje + '|' + alvo + '|' + txt.slice(0, 80)) % FRASES.length;
const item = FRASES[idx];
const rk = deps.lerRanking();
const conq = deps.lerConquistas();
const nome = (rk.usuarios && rk.usuarios[alvo] && rk.usuarios[alvo].nome)
|| (conq.usuarios && conq.usuarios[alvo] && conq.usuarios[alvo].nome)
|| (alvo === partId ? (msg.pushName || 'Membro') : alvo.split('@')[0]);
let resp = '🧠 MEDIDOR DE QI DOS GURI\n\n';
resp += 'Analisando: @' + alvo.split('@')[0] + ' (' + nome + ')\n';
if (txt) resp += 'Frase: "' + txt.slice(0, 90) + '"\n';
resp += 'Resultado: ' + item.qi + '\n_' + item.txt + '_';
await deps.sock.sendMessage(
chatId,
{ text: resp, mentions: [alvo] },
{ quoted: msg }
);
}
