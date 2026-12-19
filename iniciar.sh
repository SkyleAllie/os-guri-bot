#!/data/data/com.termux/files/usr/bin/bash

# 1. Impede o Android de matar o Termux por economia de bateria
termux-wake-lock

cd ~/meu-bot

# 2. Limpeza preventiva: mata qualquer node antigo para evitar porta 3000 ocupada
pkill -f "node index.js" 2>/dev/null
sleep 2

# 3. Verifica dependências críticas antes de subir
if ! command -v ffmpeg &> /dev/null; then
    echo "⚠️ FFmpeg não encontrado! Instalando..."
    pkg install -y ffmpeg
fi

# 4. Inicia o bot diretamente no Node (mais leve que PM2 no celular)
echo "🚀 Iniciando OS GURI BOT..."
nohup node index.js > bot.log 2>&1 &

# 5. Salva o PID para controle futuro
echo $! > .bot.pid
echo "✅ Bot iniciado com PID $(cat .bot.pid)"
echo "📋 Logs em tempo real: tail -f bot.log"
