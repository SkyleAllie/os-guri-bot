import fs from 'fs';
import { execSync } from 'child_process';

const arq = './index.js';
const orig = fs.readFileSync(arq, 'utf8');
const nl = orig.includes('\r\n') ? '\r\n' : '\n';
let code = orig.replace(/\r\n/g, '\n');

// Verifica se httpServer já foi declarado antes no arquivo
const jaDeclarado = /\b(?:let|var)\s+httpServer\b/.test(code);

// Substitui a chamada solta de app.listen para atribuir ao httpServer
const trechoErrado = /app\.listen\(3000,\s*['"]0\.0\.0\.0['"],\s*\(\)\s*=>\s*\{[\s\S]*?\}\);\s*\n\s*httpServer\.on\('error'/;

if (trechoErrado.test(code)) {
  const declaracao = jaDeclarado ? 'httpServer = app.listen(' : 'const httpServer = app.listen(';
  code = code.replace(
    trechoErrado,
    `${declaracao}3000, '0.0.0.0', () => {\n    console.log('Painel seguro rodando na porta 3000');\n});\n\nif (httpServer) httpServer.on('error'`
  );
  console.log('✅ [1] httpServer = app.listen(...) atribuído corretamente!');
} else {
  // Fallback caso a formatação tenha mudado
  code = code.replace(
    /(?<!=\s*)app\.listen\(3000/,
    jaDeclarado ? 'httpServer = app.listen(3000' : 'const httpServer = app.listen(3000'
  );
  code = code.replace(/httpServer\.on\('error'/g, 'if (typeof httpServer !== "undefined" && httpServer) httpServer.on("error"');
  console.log('✅ [1] Fallback de atribuição aplicado!');
}

fs.writeFileSync(arq, code.replace(/\n/g, nl));

try {
  execSync('node --check index.js', { stdio: 'pipe' });
  console.log('✅ Sintaxe validada sem erros!');
} catch (e) {
  console.error('❌ Erro de sintaxe! Restaurando...');
  fs.writeFileSync(arq, orig);
  console.error(e.stderr?.toString() || e.message);
  process.exit(1);
}
