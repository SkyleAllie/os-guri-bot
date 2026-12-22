#!/data/data/com.termux/files/usr/bin/bash
set -u

BOT_DIR="$HOME/meu-bot"
LOCK_FILE="$BOT_DIR/.iniciar.lock"

cd "$BOT_DIR" || exit 1

if command -v flock >/dev/null 2>&1; then
    exec 200>"$LOCK_FILE"
    if ! flock -n 200; then
        echo "⚠️ Outra instância de iniciar.sh já está em execução."
        exit 1
    fi
fi

if command -v termux-wake-lock >/dev/null 2>&1; then
    termux-wake-lock
fi

# Verifica se já está rodando no PM2 antes de tocar em qualquer arquivo
PM2_PID=$(pm2 pid meu-bot 2>/dev/null | head -n 1 | tr -d '[:space:]')
if [ -n "$PM2_PID" ] && [ "$PM2_PID" != "0" ]; then
    echo "ℹ️ meu-bot já está rodando (PID $PM2_PID). Nenhuma ação necessária."
    exit 0
fi

# Só limpa arquivos temporários se nenhum processo do bot estiver rodando
if ! pgrep -f "node.*index\.js" >/dev/null 2>&1; then
    rm -f sessao_auth/*.tmp ./*.tmp.* 2>/dev/null
else
    echo "⚠️ Processo node index.js já ativo fora do PM2. Encerre-o antes de iniciar."
    exit 1
fi

if pm2 describe meu-bot >/dev/null 2>&1; then
    pm2 restart meu-bot
else
    pm2 start index.js --name meu-bot \
        --max-memory-restart 350M \
        --max-restarts 5 \
        --restart-delay 10000 \
        --exp-backoff-restart-delay 5000 \
        --log-date-format "YYYY-MM-DD HH:mm:ss"
fi

echo "✅ Bot iniciado com proteção contra duplicidade e limite de RAM (350M)"
