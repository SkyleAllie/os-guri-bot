#!/data/data/com.termux/files/usr/bin/bash
# Auto-commit: monitora arquivos do projeto e faz commit+push automatico
# Roda com: auto-commit.sh

cd ~/meu-bot

# Pastas/arquivos que NAO devem ser monitorados (lixo, logs, node_modules, .git)
EXCLUDE_DIRS="node_modules|.git|logs"

# Debounce: espera 5s de inatividade antes de commitar (evita 10 commits seguidos)
DEBOUNCE=5

echo "[auto-commit] Monitorando ~/meu-bot ..."
echo "[auto-commit] Pressione Ctrl+C para parar."

# Monitora alteracoes em index.js, public/*, package.json, .gitignore, iniciar.sh
# Usa inotifywait em modo monitor, evento close_write (quando o arquivo e salvo)
inotifywait -m -r -e close_write,create,delete,move \
  --exclude "($EXCLUDE_DIRS)" \
  --format '%w%f' \
  ~/meu-bot 2>/dev/null | while read arquivo; do
    # Ignora backups, arquivos temporarios, logs, JSONs de runtime
    case "$arquivo" in
      *.bak*|*.log|*.tmp|*.swp|*~|*.json) continue ;;
    esac

    # Espera DEBOUNCE segundos (se chegar outra mudanca, reinicia o timer)
    # Usa um arquivo de lock simples
    touch ./.auto_commit_pending
    sleep $DEBOUNCE
    # Se o arquivo de lock ainda existe, processa
    if [ -f ./.auto_commit_pending ]; then
        rm -f ./.auto_commit_pending
        cd ~/meu-bot
        # So commita se houver mudanca real
        if [ -n "$(git status --porcelain)" ]; then
            MSG="auto: $(date '+%Y-%m-%d %H:%M:%S') - $arquivo"
            git add -A
            git commit -m "$MSG" >/dev/null 2>&1
            git push origin main >/dev/null 2>&1
            echo "[auto-commit] $(date '+%H:%M:%S') - commit: $MSG"
        fi
    fi
done
