#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock
cd ~/meu-bot

# Limpa arquivos temporários corrompidos antes de iniciar
rm -f sessao_auth/*.tmp 2>/dev/null

# Inicia com PM2 configurado para parar após 5 falhas consecutivas
pm2 start index.js --name meu-bot \
  --max-restarts=5 \
  --restart-delay=10000 \
  --exp-backoff-restart-delay=5000 \
  --log-date-format="YYYY-MM-DD HH:mm:ss"

echo "✅ Bot iniciado com proteção contra loop infinito"
