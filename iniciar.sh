#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock
cd ~/meu-bot
pm2 resurrect || pm2 start index.js --name meu-bot
