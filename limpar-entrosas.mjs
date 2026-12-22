import fs from 'fs';

const APLICAR = process.argv.includes('--aplicar');
const sorteio = JSON.parse(fs.readFileSync('./sorteio.json', 'utf8'));
const analytics = JSON.parse(fs.readFileSync('./analytics.json', 'utf8'));

// As 3 rajadas fantasmas de 21/12 (18:09, 18:27 e 18:45)
const RAJADAS = [
  [1797887344000, 1797887400000],
  [1797888472000, 1797888481000],
  [1797889554000, 1797889568000]
];

const naRajada = (ts) => RAJADAS.some(([ini, fim]) => ts >= ini && ts <= fim);

const stats = new Map();
for (const m of analytics.mensagens || []) {
  if (m.chatId !== sorteio.grupoId || !m.usuarioId) continue;
  if (!stats.has(m.usuarioId)) stats.set(m.usuarioId, { rajada: 0, real: 0 });
  const s = stats.get(m.usuarioId);
  if (naRajada(m.timestamp)) s.rajada++;
  else s.real++;
}

const mantidos = [];
const removidos = [];

for (const p of sorteio.participantes || []) {
  const s = stats.get(p.id) || { rajada: 0, real: 0 };
  // Só remove quem NÃO é forçado, apareceu nas rajadas e tem ZERO mensagens reais fora delas
  if (!p.forcado && s.rajada > 0 && s.real === 0) {
    removidos.push(p);
  } else {
    mantidos.push(p);
  }
}

console.log(`Total na urna hoje: ${sorteio.participantes.length}`);
console.log(`✅ Legítimos que FICAM: ${mantidos.length}`);
console.log(`🚫 Entrosas que SAEM: ${removidos.length}\n`);
console.log('--- LISTA DE QUEM FICA ---');
console.log(mantidos.map((p, i) => `${i + 1}. ${p.nome} (${p.mensagens} msgs)`).join('\n'));
console.log('\n--- LISTA DE QUEM SAI ---');
console.log(removidos.map((p, i) => `${i + 1}. ${p.nome}`).join('\n'));

if (APLICAR) {
  fs.copyFileSync('./sorteio.json', `./sorteio.json.antes_limpeza_${Date.now()}`);
  sorteio.participantes = mantidos;
  fs.writeFileSync('./sorteio.json', JSON.stringify(sorteio, null, 2), 'utf8');
  console.log('\n✅ sorteio.json limpo e backup salvo!');
}
