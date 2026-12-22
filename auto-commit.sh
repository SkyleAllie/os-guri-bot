#!/data/data/com.termux/files/usr/bin/bash
cd ~/meu-bot || exit 1

echo "[auto-commit] Monitorando código a cada 60s (sem dados/sessões)..."

while true; do
    if [ -n "$(git status --porcelain)" ]; then
        git add -A
        if ! git diff --cached --quiet; then
            ARQS=$(git diff --cached --name-only | head -n 3 | tr '\n' ' ')
            MSG="auto: $(date '+%Y-%m-%d %H:%M:%S') - $ARQS"
            if git commit -m "$MSG" >> auto-commit.log 2>&1; then
                git pull --rebase --autostash origin main >> auto-commit.log 2>&1
                if git push -u origin main >> auto-commit.log 2>&1; then
                    echo "[auto-commit] $(date '+%H:%M:%S') - OK: $MSG"
                else
                    echo "[auto-commit] $(date '+%H:%M:%S') - ERRO no push (veja auto-commit.log)"
                fi
            fi
        fi
    fi
    sleep 60
done
