#!/data/data/com.termux/files/usr/bin/bash
set -u

BOT_DIR="$HOME/meu-bot"
LOCK_FILE="$BOT_DIR/.health-check.lock"
HEALTH_LOG="$BOT_DIR/logs/health-check.log"
STATE_FILE="$BOT_DIR/.last_health_alert_hash"
WEBHOOK_URL="SEU_WEBHOOK_DISCORD_AQUI"

mkdir -p "$BOT_DIR/logs"

if command -v flock >/dev/null 2>&1; then
    exec 200>"$LOCK_FILE"
    if ! flock -n 200; then
        exit 0
    fi
fi

log_hc() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$HEALTH_LOG"
}

enviar_discord() {
    local msg="$1"
    if [ -z "$WEBHOOK_URL" ] || [ "$WEBHOOK_URL" = "SEU_WEBHOOK_DISCORD_AQUI" ]; then
        return 0
    fi
    local escaped
    escaped=$(printf '%s' "$msg" | sed ':a;N;$!ba;s/\\/\\\\/g;s/"/\\"/g;s/\r//g;s/\n/\\n/g' | cut -c1-1800)
    curl -sS --max-time 8 -X POST "$WEBHOOK_URL" \
        -H "Content-Type: application/json" \
        -d "{\"content\":\"$escaped\"}" >/dev/null 2>&1 || true
}

reiniciar_bot() {
    local motivo="$1"
    log_hc "REINICIANDO: $motivo"
    if pm2 describe meu-bot >/dev/null 2>&1; then
        pm2 restart meu-bot >/dev/null 2>&1
    else
        bash "$BOT_DIR/iniciar.sh" >/dev/null 2>&1
    fi
    enviar_discord "🚨 meu-bot reiniciado automaticamente ($motivo)."
}

# 1. Verifica se o processo está vivo
PM2_PID=$(pm2 pid meu-bot 2>/dev/null | head -n 1 | tr -d '[:space:]')
if [ -z "$PM2_PID" ] || [ "$PM2_PID" = "0" ]; then
    if ! pgrep -f "node.*index\.js" >/dev/null 2>&1; then
        reiniciar_bot "processo morto / ausente"
        exit 0
    fi
fi

# 2. Verifica se o Event Loop / Express responde (detecta travamento)
if ! curl -fsS --max-time 5 "http://127.0.0.1:3000/api/health" >/dev/null 2>&1; then
    sleep 3
    if ! curl -fsS --max-time 5 "http://127.0.0.1:3000/api/health" >/dev/null 2>&1; then
        reiniciar_bot "servidor HTTP não respondeu em /api/health"
        exit 0
    fi
fi

# 3. Verifica erros novos no log do dia (sem repetir o mesmo alerta)
BOT_LOG="$BOT_DIR/logs/bot-$(date '+%Y-%m-%d').log"
PM2_ERR="$HOME/.pm2/logs/meu-bot-error.log"
ULTIMO_ERRO=""

if [ -f "$BOT_LOG" ]; then
    ULTIMO_ERRO=$(tail -n 50 "$BOT_LOG" | grep -E "\[(ERRO)\]|fatal|crash" | tail -n 1)
fi
if [ -z "$ULTIMO_ERRO" ] && [ -f "$PM2_ERR" ]; then
    ULTIMO_ERRO=$(tail -n 30 "$PM2_ERR" | grep -iE "error|fatal|crash" | tail -n 1)
fi

if [ -n "$ULTIMO_ERRO" ]; then
    HASH_ATUAL=$(printf '%s' "$ULTIMO_ERRO" | sha256sum | awk '{print $1}')
    HASH_ANT=$(cat "$STATE_FILE" 2>/dev/null || echo "")
    if [ "$HASH_ATUAL" != "$HASH_ANT" ]; then
        echo "$HASH_ATUAL" > "$STATE_FILE"
        log_hc "ERRO DETECTADO: $ULTIMO_ERRO"
        enviar_discord "⚠️ Erro recente no meu-bot: $ULTIMO_ERRO"
    fi
fi
