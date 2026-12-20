#!/bin/bash
LOG=~/meu-bot/bot.log
WEBHOOK_URL="SEU_WEBHOOK_DISCORD_AQUI"

# Verifica se o processo está vivo
if ! pgrep -f "node.*index.js" > /dev/null; then
    curl -s -X POST "$WEBHOOK_URL" -H "Content-Type: application/json" \
      -d "{\"content\":\"🚨 BOT MORREU! Último erro: $(tail -3 $LOG | tr '\"' \"'\")\"}"
    exit 1
fi

# Verifica se há erros recentes no log
if tail -50 "$LOG" | grep -qi "error\|fatal\|crash"; then
    ERRO=$(tail -50 "$LOG" | grep -i "error\|fatal" | tail -1 | tr '"' "'")
    curl -s -X POST "$WEBHOOK_URL" -H "Content-Type: application/json" \
      -d "{\"content\":\"⚠️ ERRO DETECTADO: $ERRO\"}"
fi
