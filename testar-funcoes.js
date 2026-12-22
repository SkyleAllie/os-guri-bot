import { execFileSync } from 'child_process';
import fs from 'fs';

process.env.BOT_TEST_MODE = '1';

function ok(msg) {
    console.log(`✅ [OK] ${msg}`);
}

function falha(msg, err) {
    console.error(`❌ [FALHA] ${msg}:`, err?.message || err);
    process.exitCode = 1;
}

async function main() {
    console.log('🧪 INICIANDO VERIFICAÇÃO ANTI-BUG DO BOT...\n');

    try {
        execFileSync('node', ['--check', 'index.js']);
        execFileSync('node', ['--check', 'analytics.js']);
        ok('Sintaxe de index.js e analytics.js válida');
    } catch (e) {
        falha('Erro de sintaxe JS', e);
        return;
    }

    try {
        const enc = execFileSync('ffmpeg', ['-encoders'], { encoding: 'utf8' });
        if (!enc.includes('libwebp')) throw new Error('Codec libwebp ausente no ffmpeg');
        if (!enc.includes('libopus')) throw new Error('Codec libopus ausente no ffmpeg');
        ok('ffmpeg instalado com libwebp e libopus');
    } catch (e) {
        falha('ffmpeg sem codecs necessários para figurinhas', e);
    }

    const tmpIn = './temp_teste_fig.png';
    const tmpOut = './temp_teste_fig.webp';
    const tmpVid = './temp_teste_vid.mp4';
    const tmpAnim = './temp_teste_anim.webp';
    const tmpOgg = './temp_teste_aud.ogg';
    try {
        const { gerarImagemPerfil, temSequenciaConsecutiva, CONQUISTAS, darConquista } = await import('./index.js');
        const { obterUltimaAtividadePorChat } = await import('./analytics.js');

        const bufPerfil = gerarImagemPerfil({
            nome: 'Teste Usuário 🔥',
            subtituloRank: 'Posição no Ranking: #1 de 35',
            mensagens: 959,
            diasAtivos: 5,
            totalConquistas: 6,
            maxConquistas: CONQUISTAS.length,
            advs: 1,
            sorteioTexto: 'Sorteio: Inscrito (3x tickets • 959 msgs na rodada)'
        });
        if (!Buffer.isBuffer(bufPerfil) || bufPerfil.length < 1000) {
            throw new Error('Buffer do !perfil inválido');
        }
        ok(`Card !perfil gerado no Canvas (${(bufPerfil.length / 1024).toFixed(1)} KB)`);

        fs.writeFileSync(tmpIn, bufPerfil);
        execFileSync('ffmpeg', [
            '-y', '-i', tmpIn,
            '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '75', '-preset', 'default', '-an',
            tmpOut
        ], { stdio: 'ignore' });
        const webpStat = fs.statSync(tmpOut);
        if (webpStat.size < 500) throw new Error('Arquivo WebP gerado ficou vazio');
        ok(`Conversão !fig (imagem) -> WebP 512x512 funcionou (${(webpStat.size / 1024).toFixed(1)} KB)`);

        execFileSync('ffmpeg', [
            '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=12',
            '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
            '-t', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac',
            tmpVid
        ], { stdio: 'ignore' });

        execFileSync('ffmpeg', [
            '-y', '-t', '6', '-i', tmpVid,
            '-vf', 'fps=12,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '60', '-loop', '0', '-preset', 'default', '-an',
            tmpAnim
        ], { stdio: 'ignore' });
        if (fs.statSync(tmpAnim).size < 500) throw new Error('WebP animado vazio');
        ok(`Conversão !fig (vídeo) -> WebP animado funcionou (${(fs.statSync(tmpAnim).size / 1024).toFixed(1)} KB)`);

        execFileSync('ffmpeg', [
            '-y', '-t', '15', '-i', tmpVid,
            '-vn', '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1',
            tmpOgg
        ], { stdio: 'ignore' });
        if (fs.statSync(tmpOgg).size < 500) throw new Error('Áudio Opus vazio');
        ok(`Extração de áudio !figsom -> Opus OGG funcionou (${(fs.statSync(tmpOgg).size / 1024).toFixed(1)} KB)`);

        const seqOk = temSequenciaConsecutiva(['2026-12-18', '2026-12-19', '2026-12-20'], 3);
        const seqFalha = temSequenciaConsecutiva(['2026-12-17', '2026-12-19', '2026-12-20'], 3);
        if (!seqOk || seqFalha) throw new Error('Lógica de dias consecutivos incorreta');

        const mockConq = { usuarios: {} };
        const ganhouArtista = darConquista(mockConq, 'teste@s.whatsapp.net', 'artista_fig');
        const repetiuArtista = darConquista(mockConq, 'teste@s.whatsapp.net', 'artista_fig');
        if (!ganhouArtista || repetiuArtista) throw new Error('Lógica de conquista única falhou');
        ok(`Conquistas (${CONQUISTAS.length} totais, ${CONQUISTAS.filter(c => c.secreta).length} secretas) validadas`);

        const mapa = obterUltimaAtividadePorChat('120363425308213861@g.us');
        if (typeof mapa !== 'object') throw new Error('obterUltimaAtividadePorChat não retornou objeto');
        ok(`Leitura de !top sumidos ok (${Object.keys(mapa).length} usuários rastreados no chat)`);
    } catch (e) {
        falha('Teste das funções novas', e);
    } finally {
        for (const f of [tmpIn, tmpOut, tmpVid, tmpAnim, tmpOgg]) {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
        }
    }

    console.log('\n🏁 Verificação concluída!');
    process.exit(process.exitCode || 0);
}

main();
