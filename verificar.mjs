import fs from 'fs';
import { execFileSync } from 'child_process';
let erros = 0;
const ok = m => console.log('[OK] ' + m);
const fail = m => { console.log('[ERRO] ' + m); erros++; };
const jsFiles = ['index.js', 'analytics.js', 'qc.js', 'tribunal.js', 'qi.js', 'desaparecido.js'];
for (const f of jsFiles) {
if (!fs.existsSync(f)) { fail('Arquivo ausente: ' + f); continue; }
try {
execFileSync('node', ['--check', f]);
const txt = fs.readFileSync(f, 'utf8');
if (f !== 'index.js' && txt.split('\n').some(l => l.trim() === 'Code')) {
fail('Palavra Code perdida dentro de ' + f);
} else {
ok('Sintaxe limpa: ' + f);
}
} catch (e) {
fail('Erro de sintaxe em ' + f);
}
}
const jsons = ['ranking.json', 'sorteio.json', 'seguranca.json', 'conquistas.json', 'analytics.json', 'ranking-config.json'];
for (const j of jsons) {
if (!fs.existsSync(j)) { console.log('[AVISO] Sem arquivo ainda: ' + j); continue; }
try { JSON.parse(fs.readFileSync(j, 'utf8')); ok('JSON integro: ' + j); }
catch (_) { fail('JSON corrompido: ' + j); }
}
const idx = fs.readFileSync('index.js', 'utf8');
const cmds = [
'!menu', '!menuadm', '!ranking', '!top sumidos', '!perfil',
'!fig', '!figsom', '!conquistas', '!meuticket', '!participantes',
'!abrir', '!fechar', '!adv', '!antilink', '!antinsfw', '!ping',
'!status', '!statusbot', '!link', '!backup', '!horadourada',
'!blacklist', '!qc', '!tribunal', '!qi', '!desaparecido'
];
const faltando = cmds.filter(c => !idx.includes("'" + c));
if (faltando.length === 0) ok('Todos os ' + cmds.length + ' comandos presentes no index.js');
else fail('Comandos nao encontrados: ' + faltando.join(', '));
try {
const res = await fetch('http://127.0.0.1:3000/api/health');
const h = await res.json();
if (h.ok && h.connected) ok('API + WhatsApp CONECTADO (uptime ' + h.uptime + 's)');
else fail('API respondeu mas connected=' + h.connected);
} catch (e) {
fail('HTTP /api/health nao respondeu: ' + e.message);
}
console.log(erros === 0 ? '\nTUDO 100% VERIFICADO E PRONTO PRO 24/7!' : '\nTOTAL DE ERROS: ' + erros);
process.exit(erros === 0 ? 0 : 1);
