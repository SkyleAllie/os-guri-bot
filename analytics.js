import fs from 'fs';

const ANALYTICS_FILE = './analytics.json';

function lerAnalytics() {
    try {
        return JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf8'));
    } catch {
        return { mensagens: [], iniciadoEm: new Date().toISOString() };
    }
}

function salvarAnalytics(dados) {
    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(dados, null, 2));
}

export function registrarMensagem(chatId, usuarioId, timestamp) {
    const dados = lerAnalytics();
    dados.mensagens.push({
        chatId,
        usuarioId,
        timestamp: timestamp || Date.now(),
        hora: new Date(timestamp || Date.now()).getHours(),
        diaSemana: new Date(timestamp || Date.now()).getDay(),
        data: new Date(timestamp || Date.now()).toISOString().split('T')[0]
    });
    
    // Mantém apenas últimos 365 dias pra não pesar
    const limite = Date.now() - (365 * 24 * 60 * 60 * 1000);
    dados.mensagens = dados.mensagens.filter(m => m.timestamp > limite);
    
    salvarAnalytics(dados);
}

export function gerarInsights(chatId, periodo = 'semana') {
    const dados = lerAnalytics();
    const agora = Date.now();
    let diasFiltro;
    
    switch(periodo) {
        case 'hoje': diasFiltro = 1; break;
        case 'mes': diasFiltro = 30; break;
        case 'ano': diasFiltro = 365; break;
        default: diasFiltro = 7; // semana
    }
    
    const limite = agora - (diasFiltro * 24 * 60 * 60 * 1000);
    const msgs = dados.mensagens.filter(m => 
        m.chatId === chatId && m.timestamp > limite
    );
    
    if (msgs.length === 0) {
        return `📊 *INSIGHTS (${periodo.toUpperCase()})*\n\nNenhuma mensagem registrada neste período.`;
    }
    
    // Total de mensagens
    const total = msgs.length;
    
    // Horários de pico
    const horas = {};
    msgs.forEach(m => { horas[m.hora] = (horas[m.hora] || 0) + 1; });
    const topHoras = Object.entries(horas)
        .sort((a,b) => b[1] - a[1])
        .slice(0, 3)
        .map(([h, qtd]) => `${h.padStart(2,'0')}h (${qtd} msgs)`)
        .join(', ');
    
    // Dia da semana mais ativo
    const dias = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    const diasCount = {};
    msgs.forEach(m => { diasCount[m.diaSemana] = (diasCount[m.diaSemana] || 0) + 1; });
    const topDia = Object.entries(diasCount)
        .sort((a,b) => b[1] - a[1])[0];
    
    // Top 5 membros
    const usuarios = {};
    msgs.forEach(m => { usuarios[m.usuarioId] = (usuarios[m.usuarioId] || 0) + 1; });
    const topUsers = Object.entries(usuarios)
        .sort((a,b) => b[1] - a[1])
        .slice(0, 5)
        .map(([uid, qtd], i) => `${i+1}º ${uid.split('@')[0]}: ${qtd} msgs`)
        .join('\n');
    
    // Média por hora
    const horasUnicas = new Set(msgs.map(m => m.hora)).size || 1;
    const mediaPorHora = (total / (diasFiltro * 24)).toFixed(1);
    
    return `📊 *INSIGHTS DO GRUPO (${periodo.toUpperCase()})* 📊

📈 *Total:* ${total} mensagens
⏰ *Picos de atividade:* ${topHoras}
📅 *Dia mais ativo:* ${dias[topDia[0]]} (${topDia[1]} msgs)
💬 *Média:* ${mediaPorHora} msgs/hora

👥 *TOP 5 ATIVOS:*
${topUsers}

_Bot coletando dados desde: ${new Date(dados.iniciadoEm).toLocaleDateString('pt-BR')}_`;
}
