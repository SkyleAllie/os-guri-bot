export async function executarTribunal(msg, chatId, partId, texto, deps) {
const ctx = deps.extrairContextInfo(msg);
const mencao = ctx && ctx.mentionedJid && ctx.mentionedJid[0];
const alvo = mencao || (ctx && ctx.participant);
if (!alvo) {
await deps.enviarSeguro(chatId, {
text: 'Use: !tribunal @pessoa motivo (ou responda a mensagem).'
});
return;
}
const bruto = String(texto || '').trim().split(' ').slice(1)
.filter(p => !p.startsWith('@')).join(' ').trim();
const acusacao = (bruto || 'Vacilar com os Guri').slice(0, 120);
const rk = deps.lerRanking();
const conq = deps.lerConquistas();
const nomeAlvo = (rk.usuarios && rk.usuarios[alvo] && rk.usuarios[alvo].nome)
|| (conq.usuarios && conq.usuarios[alvo] && conq.usuarios[alvo].nome)
|| alvo.split('@')[0];
const nomeLimpo = String(nomeAlvo).slice(0, 35);
const resumo = '⚖️ TRIBUNAL DOS GURI ABERTO!\n\n'
+ 'Reu: @' + alvo.split('@')[0] + ' (' + nomeLimpo + ')\n'
+ 'Acusacao: ' + acusacao + '\n'
+ 'Promotor: @' + partId.split('@')[0] + '\n\n'
+ 'Votem na enquete abaixo!';
await deps.enviarSeguro(chatId, { text: resumo, mentions: [alvo, partId] });
await deps.sock.sendMessage(chatId, {
poll: {
name: ('⚖️ Julgamento de ' + nomeLimpo + ': ' + acusacao).slice(0, 220),
values: [
'Culpado (cantinho da vergonha)',
'Inocente (fez o que pode)',
'A culpa e do Fujinuma'
],
selectableCount: 1
}
});
deps.registrarLog('TRIBUNAL', nomeLimpo + ' acusado: ' + acusacao);
}
