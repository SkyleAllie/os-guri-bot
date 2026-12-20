import makeWASocket, { useMultiFileAuthState } from '@whiskeysockets/baileys';
import pino from 'pino';
import fs from 'fs';

const GRUPO_ALVO = '120363433318076736@g.us';
const SESSAO_TESTE = './sessao_teste';

// Lê a lista de testes dinamicamente
const TESTES = JSON.parse(fs.readFileSync('./comandos-teste.json', 'utf8'));

function esperarHumanizado() {
    const min = 12000;
    const max = 18000;
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    console.log(`   ⏱️ Aguardando ${(delay/1000).toFixed(1)}s...`);
    return new Promise(r => setTimeout(r, delay));
}

async function rodarTestes() {
    console.log(`🧪 INICIANDO SUITE DE TESTES (${TESTES.length} comandos)...\n`);
    
    const { state } = await useMultiFileAuthState(SESSAO_TESTE);
    
    const sock = makeWASocket({
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false
    });

    sock.ev.on('connection.update', async ({ connection }) => {
        if (connection === 'open') {
            console.log('✅ Conectado! Disparando testes sequenciais...\n');
            
            for (const [index, teste] of TESTES.entries()) {
                console.log(`[${index + 1}/${TESTES.length}] ⏳ [${teste.tipo.toUpperCase()}] ${teste.nome}`);
                
                try {
                    await sock.sendMessage(GRUPO_ALVO, { text: teste.msg });
                    console.log(`   ↳ Enviado: "${teste.msg}"\n`);
                } catch (err) {
                    console.log(`   ❌ ERRO AO ENVIAR: ${err.message}\n`);
                }
                
                // Não espera após o último comando
                if (index < TESTES.length - 1) {
                    await esperarHumanizado();
                }
            }

            console.log('\n🏁 TODOS OS TESTES FORAM DISPARADOS!');
            console.log('👀 Monitore as respostas no grupo e via: tail -f bot.log');
            process.exit(0);
            
        } else if (connection === 'close') {
            console.log('❌ Conexão fechada. A sessão pode estar temporariamente limitada.');
            console.log('💡 Dica: Espere 30 minutos antes de tentar novamente.');
            process.exit(1);
        }
    });
}

rodarTestes().catch(console.error);
