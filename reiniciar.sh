#!/data/data/com.termux/files/usr/bin/bash
cd ~/meu-bot
RESP=$(curl -s -X POST http://127.0.0)
if echo "$RESP" | grep -q '"avisou":true'; then
    echo "⚠️ Jogadores detectados! O bot avisou no chat e vai reiniciar em 10s..."
    sleep 12
elif echo "$RESP" | grep -q '"ok":true'; then
    echo "✅ Ninguém jogando — reiniciando silenciosamente agora..."
    sleep 3
else
    pm2 restart meu-bot
fi
pm2 status meu-bot
