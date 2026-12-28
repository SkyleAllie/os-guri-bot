import fs from 'fs';
import path from 'path';

const PASTA_SNAPS = path.join(process.cwd(), 'snapshots-auto');
const MAX_SNAPS = 24; // Mantém últimos 24 snapshots (12 horas a cada 30 min)

export function criarSnapshotCompleto(motivo = 'auto') {
    try {
        if (!fs.existsSync(PASTA_SNAPS)) fs.mkdirSync(PASTA_SNAPS, { recursive: true });
        const agora = new Date();
        const tag = agora.toISOString().replace(/[:.]/g, '-');
        const dirSnap = path.join(PASTA_SNAPS, `snap_${tag}_${motivo}`);
        fs.mkdirSync(dirSnap, { recursive: true });

        const arquivos = fs.readdirSync(process.cwd()).filter(f =>
            (f.endsWith('.json') && !f.startsWith('package')) ||
            ['index.js', 'economia.js', 'apostas.js', 'cassino-gwyf.js', 'fnaf.js', 'perfil.js', 'pato-missoes.js', 'xp.js'].includes(f)
        );

        let copiados = 0;
        for (const arq of arquivos) {
            try {
                fs.copyFileSync(path.join(process.cwd(), arq), path.join(dirSnap, arq));
                copiados++;
            } catch (_) {}
        }

        // Limpa snapshots antigos além do limite MAX_SNAPS
        const todos = fs.readdirSync(PASTA_SNAPS)
            .filter(d => d.startsWith('snap_'))
            .sort();
        while (todos.length > MAX_SNAPS) {
            const velho = todos.shift();
            try { fs.rmSync(path.join(PASTA_SNAPS, velho), { recursive: true, force: true }); } catch (_) {}
        }

        return { dir: dirSnap, copiados };
    } catch (e) {
        return { erro: e.message };
    }
}

export function listarSnapshots() {
    try {
        if (!fs.existsSync(PASTA_SNAPS)) return [];
        return fs.readdirSync(PASTA_SNAPS)
            .filter(d => d.startsWith('snap_'))
            .sort()
            .reverse();
    } catch (_) { return []; }
}

export function restaurarSnapshot(indice = 0) {
    const lista = listarSnapshots();
    const alvo = lista[indice];
    if (!alvo) return { ok: false, erro: 'Snapshot não encontrado.' };
    const dirSnap = path.join(PASTA_SNAPS, alvo);
    const arqs = fs.readdirSync(dirSnap).filter(f => f.endsWith('.json'));
    let restaurados = 0;
    for (const f of arqs) {
        try {
            fs.copyFileSync(path.join(dirSnap, f), path.join(process.cwd(), f));
            restaurados++;
        } catch (_) {}
    }
    return { ok: true, nome: alvo, restaurados };
}

export function iniciarBackupUltraAutomatico() {
    criarSnapshotCompleto('boot');
    const intervalo = setInterval(() => {
        criarSnapshotCompleto('30min');
    }, 30 * 60 * 1000);
    if (intervalo.unref) intervalo.unref();
}
