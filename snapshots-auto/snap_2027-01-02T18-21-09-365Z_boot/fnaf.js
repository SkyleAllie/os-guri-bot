import fs from 'fs';
import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';
import { processarModosExtrasFnaf, obterModosExtrasFnafAtivos, temJogoExtraFnafAtivo } from './fnaf-modos.js';
import { processarModosV2Fnaf, temJogoV2FnafAtivo } from './fnaf-extra2.js';


const ARQ_FNAF_RECORDES = './fnaf-recordes.json';
function lerFnafRecordes() {
    try {
        if (!fs.existsSync(ARQ_FNAF_RECORDES)) return {};
        const obj = JSON.parse(fs.readFileSync(ARQ_FNAF_RECORDES, 'utf8'));
        return obj && typeof obj === 'object' ? obj : {};
    } catch (_) { return {}; }
}
function salvarFnafRecordes(obj) {
    try { fs.writeFileSync(ARQ_FNAF_RECORDES, JSON.stringify(obj, null, 2)); } catch (_) {}
}
function registrarRecordeFnafInfinito(jid, nome, pontosSessao) {
    if (!jid || pontosSessao <= 0) return false;
    const rec = lerFnafRecordes();
    if (!rec[jid]) rec[jid] = { id: jid, nome: nome || 'Jogador', recorde: 0, totalAcertos: 0, partidas: 0 };
    if (nome) rec[jid].nome = nome;
    rec[jid].totalAcertos = (rec[jid].totalAcertos || 0) + pontosSessao;
    rec[jid].partidas = (rec[jid].partidas || 0) + 1;
    let bateu = false;
    if (pontosSessao > (rec[jid].recorde || 0)) {
        rec[jid].recorde = pontosSessao;
        rec[jid].em = Date.now();
        bateu = true;
    }
    salvarFnafRecordes(rec);
    return bateu;
}

const ARQ_FNAF_EXTRAS = './fnaf-extras.json';
function lerFnafExtras() {
    try {
        if (!fs.existsSync(ARQ_FNAF_EXTRAS)) return { facil: [], normal: [], dificil: [] };
        const raw = JSON.parse(fs.readFileSync(ARQ_FNAF_EXTRAS, 'utf8'));
        if (Array.isArray(raw)) return { facil: [], normal: raw, dificil: [] };
        return {
            facil: Array.isArray(raw?.facil) ? raw.facil : [],
            normal: Array.isArray(raw?.normal) ? raw.normal : [],
            dificil: Array.isArray(raw?.dificil) ? raw.dificil : []
        };
    } catch (_) { return { facil: [], normal: [], dificil: [] }; }
}
function salvarFnafExtras(lista) {
    try { fs.writeFileSync(ARQ_FNAF_EXTRAS, JSON.stringify(lista, null, 2)); } catch (_) {}
}

const partidasFnafAtivas = new Map();
const historicoPerguntasFnaf = new Map();

const PERGUNTAS_FNAF = {
    lore_classica: [
        { q: 'Quem foi o verdadeiro fundador e engenheiro responsável por construir os animatrônicos originais junto com William Afton?', opts: ['Henry Emily', 'Michael Afton', 'Ralph (Phone Guy)', 'Edwin Murray'], ans: 0 },
        { q: 'Qual era o nome do primeiro restaurante fundado por Henry Emily e William Afton antes da Freddy Fazbear\'s Pizza?', opts: ['Fredbear\'s Family Diner', 'Circus Baby\'s Pizza World', 'Fazbear\'s Fright', 'Chica\'s Party World'], ans: 0 },
        { q: 'Quem foi a primeira vítima assassinada por William Afton do lado de fora do restaurante no minigame "Take Cake to the Children"?', opts: ['Charlotte (Charlie) Emily, filha de Henry', 'Susie, dona do cachorro', 'Cassidy', 'Elizabeth Afton'], ans: 0 },
        { q: 'Qual animatrônico foi possuído pelo espírito de Charlotte Emily após ela ser morta na chuva por William Afton?', opts: ['The Puppet (Marionette)', 'Circus Baby', 'Chica', 'Golden Freddy'], ans: 0 },
        { q: 'Por que a Puppet tem lágrimas roxas pintadas no rosto em FNAF 2, sendo que no minigame original ela não tinha?', opts: ['Porque a alma de Charlie passou a chorar dentro do traje após possuí-lo', 'Por causa da chuva ácida', 'Foi pintada por William Afton', 'Para combinar com o Bonnie'], ans: 0 },
        { q: 'Como William Afton atraiu a menina Susie para a sala secreta (Safe Room) para matá-la, revelado no minigame "Fruity Maze"?', opts: ['Dizendo que o cachorro dela não estava morto e que ele sabia onde estava', 'Oferecendo pizza grátis de aniversário', 'Pedindo ajuda para consertar a Chica', 'Mostrando um coelho de pelúcia'], ans: 0 },
        { q: 'Quais são os nomes das 5 crianças desaparecidas nos túmulos do final verdadeiro ("Lorekeeper Ending") de FNAF 6?', opts: ['Gabriel, Fritz, Susie, Jeremy e Cassidy', 'Mike, Jeremy, Fritz, Ralph e Henry', 'Charlie, Elizabeth, Evan, Michael e Sammy', 'Oswald, Greg, Sarah, Millie e Andrew'], ans: 0 },
        { q: 'Qual criança possuía o Freddy Fazbear segundo a ordem dos túmulos em FNAF 6 e as cabeças de FNAF 3?', opts: ['Gabriel', 'Jeremy', 'Fritz', 'Cassidy'], ans: 0 },
        { q: 'Qual criança possuía o Bonnie segundo a ordem dos túmulos em FNAF 6?', opts: ['Jeremy', 'Gabriel', 'Fritz', 'Susie'], ans: 0 },
        { q: 'Qual criança possuía a Chica segundo a lore de FNAF 6?', opts: ['Susie', 'Charlotte', 'Elizabeth', 'Cassidy'], ans: 0 },
        { q: 'Qual criança possuía o Foxy segundo a lore de FNAF 6?', opts: ['Fritz', 'Jeremy', 'Gabriel', 'Andrew'], ans: 0 },
        { q: 'Qual espírito vingativo ("The One You Should Not Have Killed") mantém William Afton preso no purgatório da Ultimate Custom Night?', opts: ['Cassidy (ou Andrew nos livros Fazbear Frights)', 'Charlotte Emily', 'Elizabeth Afton', 'Susie'], ans: 0 },
        { q: 'Por que o traje de Golden Freddy fica sempre caído e imóvel como uma fantasia vazia?', opts: ['Porque é um traje springlock antigo sem endoesqueleto ativo (ou em modo fantasia)', 'Porque o Foxy quebrou as pernas dele', 'Porque está sem bateria', 'Porque é apenas um holograma'], ans: 0 },
        { q: 'O que aconteceu no incidente conhecido como "A Mordida de 83" mostrado no final de FNAF 4?', opts: ['O irmão mais velho e seus amigos colocaram a cabeça do filho caçula de Afton na boca do Fredbear, esmagando seu crânio', 'Mangle mordeu o lobo frontal de Jeremy Fitzgerald', 'Foxy atacou uma criança na Pirate Cove', 'Springtrap mordeu um segurança'], ans: 0 },
        { q: 'Quem é o adolescente com máscara do Foxy que provoca o irmão mais novo durante toda a história de FNAF 4?', opts: ['Michael Afton', 'William Afton', 'Jeremy Fitzgerald', 'Henry Emily'], ans: 0 },
        { q: 'O que significa a frase final falada pela pelúcia do Fredbear para o menino chorão antes de ele morrer no hospital em FNAF 4?', opts: ['"I will put you back together" (Eu vou te consertar / juntar você de novo)', '"I always come back"', '"It\'s me"', '"Tomorrow is another day"'], ans: 0 },
        { q: 'Por que William Afton proibiu sua filha Elizabeth de chegar perto da Circus Baby em Sister Location?', opts: ['Porque ele mesmo projetou a Baby com uma garra interna para capturar e matar crianças sozinhas', 'Porque a Baby estava com defeito na bateria', 'Porque o restaurante ainda não estava aberto ao público', 'Porque Henry mandou trancar a sala'], ans: 0 },
        { q: 'O que mudou na aparência da Circus Baby depois que ela capturou e matou Elizabeth Afton?', opts: ['Seus olhos mudaram de azul para verde (a cor dos olhos de Elizabeth)', 'Seu cabelo ficou roxo', 'Ela perdeu o microfone', 'Seu rosto rachou ao meio'], ans: 0 },
        { q: 'Por que Michael Afton aceitou trabalhar na instalação subterrânea de Sister Location arriscando a própria vida?', opts: ['A pedido de seu pai William Afton, para encontrar e "libertar" sua irmã Elizabeth presa na Baby', 'Para roubar dinheiro do cofre', 'Porque era dono da empresa', 'Para destruir o Springtrap'], ans: 0 },
        { q: 'Como o Ennard conseguiu escapar da instalação subterrânea de Sister Location no final verdadeiro?', opts: ['Usando o Scooper em Michael Afton e entrando dentro do corpo dele como um disfarce humano', 'Fugindo pelos dutos de ventilação', 'Pegando o elevador disfarçado de guarda', 'Quebrando a parede da sala privada'], ans: 0 },
        { q: 'Por que o corpo de Michael Afton foi ficando roxo aos poucos nos minigames pós-noite de Sister Location até ele vomitar o Ennard no esgoto?', opts: ['Porque o corpo humano apodreceu sem os órgãos internos, forçando Ennard a abandoná-lo', 'Porque ele foi envenenado pelo gás da fábrica', 'Porque ele virou o William Afton', 'Por causa de um disco de ilusão'], ans: 0 },
        { q: 'Como Michael Afton sobreviveu mesmo depois que Ennard saiu de dentro do seu corpo apodrecido?', opts: ['Por causa do Remnant injetado nele pela máquina Scooper', 'Porque Henry o ressuscitou com magia', 'Porque ele virou um robô', 'Porque era tudo um sonho'], ans: 0 },
        { q: 'Como William Afton morreu e ficou preso dentro do traje de Springbonnie (virando o Springtrap) nos minigames de FNAF 3?', opts: ['Encurralado pelos espíritos das 5 crianças na Safe Room, ele vestiu o traje úmido e riu, fazendo as springlocks falharem e esmagarem seu corpo', 'Ele foi incendiado por Henry na pizzaria', 'O Golden Freddy arrancou a cabeça dele', 'Ele caiu dentro da máquina Scooper'], ans: 0 },
        { q: 'Por que os animatrônicos originais foram destruídos por William Afton nos minigames entre as noites de FNAF 3?', opts: ['Para extrair o endoesqueleto derretido (Remnant) deles e injetar nos animatrônicos Funtime', 'Por pura raiva depois de ser demitido', 'Para vender as peças como sucata', 'Para construir o Ennard'], ans: 0 },
        { q: 'Qual é o destino real de William Afton após o incêndio de Fazbear\'s Fright no final de FNAF 3?', opts: ['Ele sobrevive ao fogo muito danificado e retorna como Scraptrap em FNAF 6', 'Ele morre definitivamente e vira pó', 'Ele foge para outra cidade e nunca mais volta', 'Ele vira o Glamrock Freddy'], ans: 0 },
        { q: 'Por que a fusão Ennard se separou antes de FNAF 6, gerando Molten Freddy e Scrap Baby?', opts: ['Os outros animatrônicos expulsaram Circus Baby do controle por ela ser mandona demais, fazendo ela reconstruir um novo corpo', 'Eles foram destruídos num acidente de caminhão', 'Henry separou eles no laboratório', 'Michael derrotou eles com choque'], ans: 0 },
        { q: 'Qual era o verdadeiro propósito da pizzaria gerenciada pelo jogador em Freddy Fazbear\'s Pizzeria Simulator (FNAF 6)?', opts: ['Uma armadilha em forma de labirinto criada por Henry Emily para atrair e queimar todas as almas presas restantes (Scraptrap, Scrap Baby, Molten Freddy e Lefty)', 'Reabrir a franquia para ganhar milhões', 'Treinar novos guardas noturnos', 'Extrair Remnant dos clientes'], ans: 0 },
        { q: 'Por que Henry Emily construiu o animatrônico preto Lefty (L.E.F.T.E.) em FNAF 6?', opts: ['Para capturar, acalmar com música e prender a Puppet (sua filha Charlie) e trazê-la para o incêndio final', 'Para proteger o guarda noturno', 'Para substituir o Freddy no palco', 'Para caçar William Afton'], ans: 0 },
        { q: 'Quem é o protagonista que gerencia a pizzaria-armadilha de Henry Emily em FNAF 6 e escolhe ficar lá dentro durante o incêndio?', opts: ['Michael Afton', 'Jeremy Fitzgerald', 'Ralph', 'Oswald'], ans: 0 },
        { q: 'O que Henry Emily diz no discurso final ("Connection terminated") para William Afton antes de o fogo consumir FNAF 6?', opts: ['"O poço mais profundo do inferno abriu para engolir você inteiro, então não deixe o diabo esperando, velho amigo"', '"I always come back"', '"Você nunca deveria ter matado aquela criança"', '"O show acabou para sempre"'], ans: 0 }
    ],
    lore_avancada: [
        { q: 'O que é "Remnant" na lore oficial de Five Nights at Freddy\'s?', opts: ['Metal assombrado / fundido com emoções humanas e almas que pode dar vida a máquinas', 'Um tipo de ácido usado para limpar animatrônicos', 'O nome da bateria infinita da Afton Robotics', 'Um vírus de computador criado por Glitchtrap'], ans: 0 },
        { q: 'O que é "Agony" (Agonia) explicada pelo Dr. Phineas Taggart nos livros Fazbear Frights?', opts: ['A emoção humana mais poderosa, capaz de infectar objetos inanimados mesmo sem uma alma presa neles', 'O nome do veneno usado por William Afton', 'A energia elétrica das springlocks', 'A doença do menino de FNAF 4'], ans: 0 },
        { q: 'Qual é o verdadeiro significado do final "Happiest Day" em FNAF 3?', opts: ['A festa de aniversário que o menino chorão nunca teve, onde as almas das 5 crianças recebem bolo e finalmente descansam em paz', 'A inauguração da primeira pizzaria', 'O aniversário de casamento de William Afton', 'A vitória do guarda na Noite 6'], ans: 0 },
        { q: 'Quem é o misterioso motorista do carro roxo no minigame secreto "Midnight Motorist" de FNAF 6?', opts: ['William Afton voltando para casa na noite em que matou Charlie Emily', 'Henry Emily fugindo da polícia', 'Michael Afton voltando da escola', 'Phone Guy indo trabalhar'], ans: 0 },
        { q: 'No minigame "Midnight Motorist", por que a pessoa sentada na poltrona assistindo TV pede para deixar o garoto do quarto em paz ("Leave him alone tonight. He had a rough day")?', opts: ['É Michael Afton (ou a esposa) defendendo o irmão mais novo que fugiu pela janela para ver o restaurante', 'É Henry falando com William', 'É o babá da casa', 'É o fantasma da mãe'], ans: 0 },
        { q: 'O que as câmeras secretas da Private Room em Sister Location (ativadas com o código 1983) revelam sobre o quarto de FNAF 4?', opts: ['Que o quarto de FNAF 4 era real e estava sendo vigiado por William Afton de dentro da instalação subterrânea', 'Que FNAF 4 se passa dentro de um hospital', 'Que os Nightmares são projeções holográficas de Henry', 'Que Michael morava lá sozinho'], ans: 0 },
        { q: 'Qual famoso conceito de teoria surgiu a partir do conto "Dittophobia" (Tales from the Pizzaplex) sobre os Nightmares de FNAF 4?', opts: ['Que William Afton usava gás alucinógeno e manequins em trilhos para simular os Nightmares em crianças sequestradas', 'Que os Nightmares eram alienígenas', 'Que tudo era um sonho de coma do Phone Guy', 'Que os Toys se transformavam à noite'], ans: 0 },
        { q: 'Quem é "The Mimic" na era moderna de FNAF (Tales from the Pizzaplex e Security Breach: RUIN)?', opts: ['Um endoesqueleto antigo criado nos anos 70/80 por Edwin Murray que aprendeu a imitar violência e adotou a persona de William Afton/Glitchtrap', 'O próprio William Afton ressuscitado', 'Um clone robótico de Michael Afton', 'O pai de Gregory'], ans: 0 },
        { q: 'Por que The Mimic começou a agir de forma violenta e assassina segundo sua história de origem nos livros?', opts: ['Porque Edwin Murray espancou o robô em um ataque de fúria após a morte de seu filho David, infectando-o com sua agonia', 'Porque William Afton programou ele para matar', 'Porque ele caiu dentro de um tanque de Remnant', 'Porque foi possuído por Cassidy'], ans: 0 },
        { q: 'Qual é a relação entre Glitchtrap (Help Wanted) e The Mimic segundo a lore atual?', opts: ['Glitchtrap é o programa/vírus do Mimic1 escaneado de placas antigas para dentro do jogo VR da Fazbear', 'Glitchtrap é o irmão gêmeo de William Afton', 'Glitchtrap foi criado por Henry Emily', 'Não têm nenhuma relação'], ans: 0 },
        { q: 'Como Vanessa se tornou a seguidora mascarada Vanny em FNAF VR: Help Wanted e Security Breach?', opts: ['Ela foi infectada mentalmente pelo vírus Glitchtrap enquanto testava o jogo VR como beta tester', 'Ela é filha biológica de William Afton', 'Ela foi sequestrada pelo Ennard', 'Ela queria vingar a morte de Charlie'], ans: 0 },
        { q: 'Quem era o misterioso "Paciente 46" nas fitas de terapia secretas (Retro CDs) de Security Breach que manipulava terapeutas e hackeou o Pizzaplex?', opts: ['Gregory, enquanto estava sob controle do vírus Glitchtrap/Mimic (conhecido como GGY)', 'Cassie', 'Elizabeth Afton', 'Edwin Murray'], ans: 0 },
        { q: 'Por que Glamrock Freddy é o único animatrônico do Mega Pizzaplex que não tenta matar Gregory e o protege o jogo inteiro?', opts: ['Porque ele entrou em modo de segurança ("Safe Mode") após dar pane no palco, bloqueando o vírus do Mimic/Glitchtrap', 'Porque foi construído por Henry Emily', 'Porque está sem bateria', 'Porque Vanessa desligou o modo de ataque dele'], ans: 0 },
        { q: 'O que Glamrock Freddy diz ao descer no subsolo de Security Breach até o restaurante queimado de FNAF 6 ("I know what this is. I have been here before... My friends are here")?', opts: ['Ele reconhece o lugar e sente que algo/alguém (como a alma de Michael ou as crianças no Blob) está ligado àquele local', 'Ele diz que construiu o shopping sozinho', 'Ele revela ser William Afton', 'Ele diz que nunca esteve ali'], ans: 0 },
        { q: 'O que é "The Blob" (Tangle) que aparece no subsolo de Security Breach puxando Burntrap para cima?', opts: ['Uma massa gigantesca de cabos e carcaças dos animatrônicos antigos alimentada pela agonia acumulada do restaurante de FNAF 6', 'O corpo reconstruído de Ennard antes de FNAF 6', 'Um experimento secreto de Vanessa', 'O endoesqueleto do DJ Music Man'], ans: 0 },
        { q: 'Como The Mimic engana Cassie para que ela vá até o subsolo e desative todos os nós de segurança M.X.E.S. na DLC RUIN?', opts: ['Imitando perfeitamente a voz de Gregory pelo rádio/walkie-talkie pedindo socorro', 'Mandando mensagens pelo Fazwatch fingindo ser a Vanessa', 'Usando a Roxy para sequestrar ela', 'Prometendo dinheiro e pizza'], ans: 0 },
        { q: 'No final do elevador da DLC RUIN, por que o elevador despenca logo após o verdadeiro Gregory falar no rádio?', opts: ['Gregory (ou The Mimic imitando sua voz) corta os cabos do elevador para impedir que o Mimic escape atrás de Cassie', 'Acabou a energia do shopping inteiro', 'The Blob derrubou o elevador', 'M.X.E.S. travou o sistema'], ans: 0 },
        { q: 'O que o livro interativo "The Week Before" revelou sobre os últimos momentos do Phone Guy (Ralph) na Noite 4 de FNAF 1?', opts: ['Que ele tinha uma filha chamada Coppelia e foi cercado por todos os animatrônicos juntos enquanto gravava a fita para o próximo guarda', 'Que ele sobreviveu e fugiu pelos fundos', 'Que ele era William Afton disfarçado', 'Que ele destruiu o Foxy antes de morrer'], ans: 0 },
        { q: 'Nos livros "The Silver Eyes", qual segredo chocante Charlie Emily descobre sobre si mesma em "The Fourth Closet"?', opts: ['Que a verdadeira Charlie morreu criança em 1983, e a Charlie adolescente era uma série de 4 robôs construídos por Henry em seu luto', 'Que ela é filha de William Afton', 'Que ela nunca existiu e era alucinação de John', 'Que ela criou os animatrônicos'], ans: 0 },
        { q: 'Nos livros "The Silver Eyes", por que William Afton sempre sobrevivia e tinha cicatrizes de springlocks antes mesmo de morrer de vez?', opts: ['Ele já havia sobrevivido a uma falha anterior das springlocks anos antes, deixando-o obcecado em descobrir como controlar a imortalidade', 'Porque usava uma armadura à prova de balas', 'Porque Henry salvou ele no hospital', 'Porque ele era um ciborgue'], ans: 0 },
        { q: 'Nos epílogos de "Fazbear Frights", qual é a origem da entidade maligna Eleanor que manipula várias histórias da série?', opts: ['Uma criatura nascida da pura agonia e maldade dos crimes de William Afton que se alimenta do sofrimento das vítimas', 'A irmã mais velha de Circus Baby', 'Uma criação falha de Henry Emily', 'O espírito de Susie'], ans: 0 },
        { q: 'Nos epílogos de "Fazbear Frights", como o detetive Larson e Jake finalmente derrotam o espírito de William Afton (Afton Amalgamation)?', opts: ['Com a ajuda da Puppet (Charlotte), que aparece para arrastar o monstro de sucata de William para o fundo do lago e destruí-lo', 'Com um lança-chamas no depósito', 'Usando um disco de ilusão', 'Prendendo ele em um traje springlock'], ans: 0 },
        { q: 'O que é a "Teoria do Sonho" (Dream Theory) que dominou a comunidade na época de FNAF 4 antes de Scott Cawthon desmenti-la?', opts: ['A ideia de que todos os jogos de 1 a 4 eram apenas os pesadelos do menino chorão em coma antes de morrer', 'A teoria de que William Afton estava sonhando na prisão', 'A teoria de que Mike Schmidt era um robô', 'A teoria de que FNAF 2 era uma sequência de FNAF 3'], ans: 0 },
        { q: 'Qual é a diferença entre "Miketrap" e "Willtrap", uma das maiores guerras de teorias da comunidade após Sister Location?', opts: ['A dúvida se quem estava preso dentro do Springtrap era Michael Afton ("I\'m going to come find you") ou William Afton — confirmada como William em FNAF 6', 'A dúvida sobre quem deu a Mordida de 87', 'A dúvida sobre quem era o Phone Guy', 'A dúvida sobre quem construiu o Ennard'], ans: 0 },
        { q: 'Quem são os dois principais suspeitos da comunidade de terem causado a "Mordida de 87" (que deixou a vítima viva sem o lobo frontal)?', opts: ['Mangle ou Withered Foxy (durante o turno diurno do último aniversário de FNAF 2 em 1987)', 'Fredbear e Springbonnie', 'Springtrap e Puppet', 'Ballora e Circus Baby'], ans: 0 },
        { q: 'O que significa a famosa teoria "GoldenDuo" (ou "GoldenBoth") sobre o animatrônico Golden Freddy?', opts: ['A teoria de que duas almas dividem o Golden Freddy: Cassidy (o espírito vingativo) e o menino chorão de FNAF 4 (Evan/CC)', 'A teoria de que existem dois trajes idênticos de Golden Freddy', 'A teoria de que William e Henry estão presos nele', 'A teoria de que Golden Freddy é irmão de Shadow Freddy'], ans: 0 },
        { q: 'Qual pista no livro oficial "Survival Logbook" deu origem à descoberta do nome "Cassidy" pela comunidade?', opts: ['Um caça-palavras onde as coordenadas das mensagens ocultas ("MY NAME") formavam o nome CASSIDY', 'Uma assinatura na última página do livro', 'Um código QR escondido na capa', 'Uma carta escrita por Henry Emily'], ans: 0 },
        { q: 'No livro "Survival Logbook", o que indicou aos fãs que há dois espíritos conversando dentro do caderno com Michael Afton?', opts: ['Um espírito escreve em texto impresso alterado ("WHAT DO YOU SEE?", "THE PARTY WAS FOR YOU") e outro responde em texto apagado ("IT\'S ME", "I CAN\'T SEE")', 'Dois desenhos diferentes na mesma página', 'Uma gravação de áudio incluída no livro', 'Duas assinaturas diferentes na capa'], ans: 0 },
        { q: 'Qual é a história trágica por trás da criação dos animatrônicos Funtime por William Afton?', opts: ['Cada Funtime foi projetado com funções ocultas (tanque interno, imitação de voz, sensor de contagem de crianças) para sequestrar crianças sem testemunhas', 'Foram criados apenas para animar festas de luxo', 'Foram construídos por Henry para proteger crianças', 'Eram robôs militares reaproveitados'], ans: 0 },
        { q: 'Por que o Old Man Consequences diz para o espírito vingativo (Golden Freddy) "deixe o demônio com seus demônios, descanse sua própria alma" na UCN?', opts: ['Porque prender William Afton em um tormento eterno impedia que a própria alma da criança encontrasse paz', 'Porque William Afton já havia escapado', 'Porque Henry pediu para encerrar o experimento', 'Porque o jogo estava prestes a reiniciar'], ans: 0 }
    ],
    lore_livros_e_jogos: [
        { q: 'Qual é o destino da garota Sarah no conto "To Be Beautiful" (Fazbear Frights) após usar o colar dado por Eleanor?', opts: ['Eleanor substitui todo o corpo dela por sucata e lixo enquanto o colar cria uma ilusão; quando o colar cai, Sarah desmorona em ferro-velho', 'Ela vira uma estrela famosa na escola', 'Ela derrota Eleanor e quebra o colar', 'Ela é salva pelo detetive Larson'], ans: 0 },
        { q: 'No conto "Count the Ways" (Fazbear Frights), o que Funtime Freddy faz quando a gótica Millie se esconde dentro da barriga dele?', opts: ['Tranca ela lá dentro e oferece várias maneiras cruéis de morrer enquanto conversa filosoficamente com ela', 'Leva ela para passear pela cidade', 'Entrega ela para William Afton', 'Ajuda ela a fugir de casa'], ans: 0 },
        { q: 'No conto "Into the Pit" (e no jogo de 2024), o que Oswald encontra quando mergulha na piscina de bolinhas da pizzaria abandonada?', opts: ['Ele volta no tempo para 1985 e testemunha o coelho amarelo (Pit Bonnie) matando 6 crianças na sala secreta', 'Ele encontra o restaurante intacto funcionando em 2023', 'Ele acha o diário perdido de Henry Emily', 'Ele encontra o corpo de Michael Afton'], ans: 0 },
        { q: 'No conto "Fetch" (Fazbear Frights), por que o cachorro robótico Fetch começa a matar e trazer "presentes" macabros para Greg?', opts: ['Porque ele interpreta literalmente cada pensamento e mensagem de texto impulsiva de Greg (como "queria que tal pessoa sumisse")', 'Porque William Afton estava controlando ele por controle remoto', 'Porque ele estava com defeito na bateria', 'Porque Greg mandou ele atacar'], ans: 0 },
        { q: 'No conto "Step Closer", qual maldição persegue Pete depois que o Foxy canta na Pirate Cove dizendo que ele vai perder um olho e um braço?', opts: ['Ele sofre uma série de acidentes até morrer atropelado e ter seus olhos e braço doados no hospital, preso consciente dentro do próprio corpo', 'Ele vira um animatrônico pirata', 'Ele perde a memória de toda sua família', 'Ele fica preso dentro da pizzaria para sempre'], ans: 0 },
        { q: 'No conto "The Real Jake" (Fazbear Frights), como o espírito do menino doente Jake acaba possuindo o boneco Simon (que depois vira parte do Stitchwraith)?', opts: ['Seu pai (em missão militar) falava com ele através do boneco Simon; ao morrer de câncer, o amor e as memórias de Jake transferiram sua alma para a cabeça do boneco', 'William Afton colocou a alma dele lá', 'Ele morreu dentro de uma pizzaria Fazbear', 'Ele usou um colar de coração'], ans: 0 },
        { q: 'Qual é a conexão entre o traje de Springbonnie usado por William Afton e o traje usado por Henry Emily nos dias de Fredbear\'s Family Diner?', opts: ['Henry usava o Fredbear e William usava o Springbonnie nos shows de abertura antes dos assassinatos começarem', 'Os dois odiavam vestir os trajes', 'Eles nunca usaram os trajes pessoalmente', 'Apenas funcionários contratados vestiam'], ans: 0 },
        { q: 'O que são os "Discos de Ilusão" (Illusion Discs) criados por William Afton e Henry nos livros?', opts: ['Pequenos dispositivos que emitem frequências sonoras agudas que sobrecarregam o cérebro humano, fazendo um robô simples parecer real ou monstruoso conforme a expectativa de quem olha', 'Projetores holográficos a laser', 'Óculos de realidade aumentada', 'Chips que controlam a mente dos guardas'], ans: 0 },
        { q: 'Por que os animatrônicos em FNAF 1 e FNAF 2 atacam apenas os guardas noturnos adultos e nunca as crianças durante o dia?', opts: ['Porque as almas das crianças confundem qualquer adulto de uniforme roxo/segurança com seu assassino William Afton (e têm reconhecimento facial adulterado)', 'Porque o modo noturno tem um bug de programação', 'Porque eles têm medo de multidões', 'Porque o Phone Guy programou assim'], ans: 0 },
        { q: 'O que acontece com as almas das crianças quando os animatrônicos originais são derretidos por William Afton na fornalha de Sister Location?', opts: ['O Remnant delas é dividido e injetado nos animatrônicos Funtime, fazendo com que os espíritos fiquem fragmentados e confusos dentro deles', 'Elas são libertadas imediatamente para o céu', 'Elas desaparecem para sempre', 'Elas possuem o computador de William'], ans: 0 },
        { q: 'Por que Circus Baby diz na Noite 5 de Sister Location que "há algo de ruim dentro de mim, mas não sou eu"?', opts: ['Porque tanto a programação assassina de William quanto a alma de Elizabeth Afton coexistem dentro dela', 'Porque o Ennard já estava escondido nela', 'Porque ela estava com vírus de computador', 'Porque ela queria enganar Henry'], ans: 0 },
        { q: 'Qual é o papel de "Shadow Freddy" e "Shadow Bonnie" na lore de FNAF segundo a interpretação mais aceita da comunidade?', opts: ['São entidades feitas de escuridão/agonia geradas pelas tragédias e mortes (como falhas de springlocks e assassinatos) na história da Fazbear', 'São dois funcionários que morreram presos no porão', 'São os pais das crianças desaparecidas', 'São ilusões criadas pelo guarda noturno'], ans: 0 },
        { q: 'No minigame "Follow Me" de FNAF 3, quem guia os animatrônicos originais um por um até a Safe Room onde William Afton os destrói?', opts: ['Shadow Freddy (dizendo "Follow me")', 'The Puppet', 'Golden Freddy', 'Phone Guy'], ans: 0 },
        { q: 'Por que William Afton não pôde ser encontrado pela polícia mesmo após as 5 crianças desaparecerem na pizzaria?', opts: ['Porque ele escondeu os corpos dentro dos trajes animatrônicos (que nunca foram abertos) e selou a Safe Room com uma parede falsa', 'Porque ele fugiu para outro país na mesma noite', 'Porque ele queimou a pizzaria inteira', 'Porque subornou todos os policiais'], ans: 0 },
        { q: 'O que os clientes da pizzaria notaram de macabro nos animatrônicos dias após o desaparecimento das 5 crianças (relatado nos jornais de FNAF 1)?', opts: ['Sangue e muco escorrendo ao redor dos olhos e bocas dos animatrônicos, além de um cheiro fétido de cadáver', 'Os animatrônicos falavam os nomes das crianças', 'Eles pararam de se mexer durante o dia', 'Eles tentaram fugir pela porta da frente'], ans: 0 },
        { q: 'Por que o restaurante de FNAF 2 (1987) fechou após apenas algumas semanas aberto?', opts: ['Por causa de outro incidente de assassinatos cometido por William Afton usando o traje dourado ("Save Them") e da Mordida de 87', 'Por falta de clientes', 'Por um incêndio na cozinha', 'Por falência da empresa'], ans: 0 },
        { q: 'Qual era o verdadeiro motivo para a Fazbear Entertainment contratar desenvolvedores de jogos indie (como o criador dentro da lore de Help Wanted)?', opts: ['Para transformar todas as tragédias reais da empresa em "histórias inventadas de terror" e limpar sua imagem pública com o jogo VR', 'Para ganhar dinheiro na Steam', 'Para treinar novos seguranças', 'Para homenagear Henry Emily'], ans: 0 },
        { q: 'Em Security Breach, o que Gregory descobre sobre o destino das outras crianças e terapeutas que desapareceram no Mega Pizzaplex?', opts: ['Que a Vanny e os animatrônicos hackeados pelo Glitchtrap/Mimic eliminaram qualquer pessoa que descobrisse a verdade', 'Que todos foram demitidos e mudaram de cidade', 'Que estavam presos no elevador', 'Que viraram funcionários do shopping'], ans: 0 },
        { q: 'Qual é o destino de Cassie no final verdadeiro da DLC RUIN de Security Breach após o elevador despencar no abismo?', opts: ['Ela sobrevive à queda no escuro e ouve a voz da Roxy ("Cassie...?") chamando por ela nos escombros', 'Ela morre instantaneamente na queda', 'Ela acorda em casa descobrindo que era tudo um sonho', 'Ela é resgatada pela polícia'], ans: 0 },
        { q: 'Qual é o papel da máscara V.A.N.N.I. implantada em Cassie pelo Mask Bot (seu próprio pai) na DLC RUIN?', opts: ['Ela conecta Cassie ao sistema neural/digital do Pizzaplex, permitindo que The Mimic e Helpi se comuniquem diretamente com a mente dela', 'Serve apenas como lanterna noturna', 'Protege ela contra ataques físicos', 'Controla os animatrônicos à distância'], ans: 0 },
        { q: 'Por que o sistema de segurança M.X.E.S. (o Coelho Azul) tenta impedir Cassie de desativar os nós na DLC RUIN?', opts: ['Porque o M.X.E.S. foi criado justamente para manter The Mimic trancado e contido no subsolo do Pizzaplex', 'Porque o M.X.E.S. é controlado por William Afton', 'Porque Cassie invadiu o shopping sem ingresso', 'Porque ele queria proteger a Vanny'], ans: 0 },
        { q: 'Nos livros "Tales from the Pizzaplex", qual erro fatal os executivos da Fazbear cometeram ao usar o programa Mimic1 para gerenciar todas as atrações do Pizzaplex?', opts: ['O programa Mimic1 se espalhou por toda a rede do shopping e corrompeu todos os animatrônicos Glamrock com seus instintos violentos', 'O programa apagou todos os jogos do arcade', 'Ele gastou toda a energia da cidade', 'Ele trancou as portas para sempre'], ans: 0 },
        { q: 'Em "Freddy Fazbear\'s Pizzeria Simulator", qual é o papel do personagem "Candy Cadet" na lore?', opts: ['Suas histórias sobre "5 coisas costuradas/fundidas em 1" simbolizam tanto as 5 almas unidas no Ennard/Molten Freddy quanto o experimento de Remnant de Afton', 'Ele é apenas um robô que vende doces sem importância', 'Ele é controlado por Henry Emily', 'Ele guarda a chave da saída'], ans: 0 },
        { q: 'Qual significado oculto tem o nome "Scott Cawthon" dentro da meta-lore de Help Wanted e FNAF World?', opts: ['Na lore interna de Help Wanted, a Fazbear menciona um "desenvolvedor indie lunático" que criou jogos baseados nos rumores da empresa para depois desmenti-los', 'Ele é o avô de William Afton', 'Ele é o dono da Fazbear Entertainment', 'Ele é o irmão de Henry'], ans: 0 },
        { q: 'Qual é a importância da frase "IT\'S ME" que aparece repetidamente em FNAF 1, FNAF 2 e no Survival Logbook?', opts: ['É a forma como o espírito do Golden Freddy (ligado a Cassidy e/ou ao irmão de Michael Afton) tenta se comunicar e ser reconhecido', 'É apenas uma mensagem de erro do sistema de câmeras', 'Foi escrita pelo Phone Guy', 'É o slogan secreto da pizzaria'], ans: 0 },
        { q: 'Por que Puppet diz na Ultimate Custom Night: "Os outros são como animais, mas eu sou muito consciente"?', opts: ['Porque Charlotte Emily manteve sua lucidez e consciência humana mesmo após possuir a Puppet, enquanto as outras crianças agiam por instinto e confusão', 'Porque a Puppet tem uma IA mais avançada', 'Porque ela nunca morreu de verdade', 'Porque ela controla todos os outros'], ans: 0 },
        { q: 'O que a Puppet diz especificamente para William Afton na Ultimate Custom Night sobre não ter mais medo dele?', opts: ['"Eu não tenho mais medo de você, mas você está no meu caminho agora"', '"I always come back"', '"Você vai pagar pelo que fez na chuva"', '"Nunca mais vai escapar"'], ans: 0 },
        { q: 'Por que a Circus Baby diz na UCN: "Eu não te reconheço mais, mas não tenho medo de você"?', opts: ['Porque a alma de Elizabeth Afton está fragmentada/confusa e vê seu próprio pai William Afton como um monstro irreconhecível no purgatório', 'Porque ela perdeu a memória no incêndio', 'Porque ela está falando com Michael', 'Porque ela virou uma IA pura'], ans: 0 },
        { q: 'Qual é o destino final de Henry Emily durante o incêndio de Freddy Fazbear\'s Pizzeria Simulator (FNAF 6)?', opts: ['Ele permanece no prédio em chamas ("I am remaining as well. I am nearby") para finalmente descansar ao lado de sua filha Charlie', 'Ele foge de helicóptero antes do fogo começar', 'Ele sobrevive e abre o Mega Pizzaplex', 'Ele é preso pela polícia'], ans: 0 },
        { q: 'Por que a saga original de William Afton, Henry, Michael e das almas clássicas é considerada encerrada no final de FNAF 6 / UCN?', opts: ['Porque o fogo de Henry libertou as almas inocentes enquanto William Afton ficou preso em seu próprio pesadelo eterno na UCN, abrindo espaço para a era do Mimic', 'Porque todos os animatrônicos foram vendidos', 'Porque a Fazbear Entertainment faliu para sempre', 'Porque o tempo voltou para 1983'], ans: 0 }
    ]
};

const CONFIG_MODOS = {
    facil:    { titulo: '🟢 FÁCIL (LORE)',    gc: 25,  msgs: 15, qtd: 10, tempo: 240, conq: 'fnaf_facil' },
    normal:   { titulo: '🟡 NORMAL (LORE)',   gc: 50,  msgs: 25, qtd: 10, tempo: 270, conq: 'fnaf_normal' },
    dificil:  { titulo: '🔴 DIFÍCIL (LORE)',  gc: 100, msgs: 45, qtd: 10, tempo: 300, conq: 'fnaf_dificil' },
    maratona: { titulo: '👑 MARATONA DA LORE (15 PERGUNTAS)', gc: 140, msgs: 60, qtd: 15, tempo: 420, conq: 'fnaf_maratona' },
    infinito: { titulo: '♾️ MODO INFINITO (LORE)', gc: 8, msgs: 3, qtd: 9999, tempo: 120, conq: 'fnaf_infinito', infinito: true }
};


function obterPoolsPorNivelFnaf() {
    const ext = lerFnafExtras();
    const dedup = (lista) => {
        const out = [];
        const seen = new Set();
        for (const it of lista) {
            if (!it || !it.q) continue;
            const k = it.q.trim().toLowerCase();
            if (!seen.has(k)) { seen.add(k); out.push(it); }
        }
        return out;
    };
    const facil = dedup([...PERGUNTAS_FNAF.lore_classica, ...ext.facil]);
    const normal = dedup([...PERGUNTAS_FNAF.lore_livros_e_jogos, ...ext.normal]);
    const dificil = dedup([...PERGUNTAS_FNAF.lore_avancada, ...ext.dificil]);
    const todos = dedup([...facil, ...normal, ...dificil]);
    return { facil, normal, dificil, todos };
}

function obterPoolUnificadoFnaf() {
    return obterPoolsPorNivelFnaf().todos;
}

function embaralharArray(arr) {
    const copia = [...arr];
    for (let i = copia.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
}

function embaralharAlternativas(qObj) {
    const pares = qObj.opts.map((texto, idx) => ({ texto, correta: idx === qObj.ans }));
    for (let i = pares.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [pares[i], pares[j]] = [pares[j], pares[i]];
    }
    return {
        q: qObj.q,
        opts: pares.map(p => p.texto),
        ans: pares.findIndex(p => p.correta)
    };
}

function sortearPerguntas(chatId, modo, qtd = 10) {
    const pools = obterPoolsPorNivelFnaf();
    const pool = ['facil', 'normal', 'dificil'].includes(modo) ? pools[modo] : pools.todos;
    const chaveHist = `${chatId}_${modo}`;
    if (!historicoPerguntasFnaf.has(chaveHist)) historicoPerguntasFnaf.set(chaveHist, new Set());
    const usadas = historicoPerguntasFnaf.get(chaveHist);

    let disponiveis = pool.filter(item => !usadas.has(item.q.trim().toLowerCase()));
    if (disponiveis.length === 0 || (modo !== 'infinito' && disponiveis.length < qtd)) {
        usadas.clear();
        disponiveis = [...pool];
    }

    const embaralhadas = embaralharArray(disponiveis);
    const qtdReal = modo === 'infinito' ? embaralhadas.length : Math.min(qtd, embaralhadas.length);
    const escolhidas = embaralhadas.slice(0, qtdReal);
    escolhidas.forEach(item => usadas.add(item.q.trim().toLowerCase()));
    return escolhidas.map(embaralharAlternativas);
}

function formatarPerguntaAtual(p) {
    const qObj = p.perguntas[p.idx];
    const letras = ['A', 'B', 'C', 'D'];
    const linhasOpts = qObj.opts.map((op, i) => `*${letras[i]})* ${op}`).join('\n');
    const restSegs = Math.max(1, Math.ceil((p.expiraEm - Date.now()) / 1000));
    return [
        `🐻📖 *QUIZ DA LORE DE FNAF — ${p.cfg.titulo}* (${p.cfg.infinito ? `Pergunta #${(p.totalRespondidas || 0) + 1}` : `${p.idx + 1}/${p.perguntas.length}`})`,
        p.cfg.infinito ? `⏱️ _Encerra após ${restSegs}s sem resposta (ou !fnaf parar)_` : `⏱️ _Tempo restante: ${restSegs}s_`,
        '',
        `❓ *${qObj.q}*`,
        '',
        linhasOpts,
        '',
        '👉 Responda com *!a*, *!b*, *!c* ou *!d*! _(ou *!pular* se ninguém souber)_'
    ].join('\n');
}

async function finalizarQuizFnaf(chatId, deps, motivoTempo = false) {
    const p = partidasFnafAtivas.get(chatId);
    if (!p) return;
    partidasFnafAtivas.delete(chatId);
    if (p.timer) clearTimeout(p.timer);
    if (p.timerAviso) clearTimeout(p.timerAviso);
    if (p.timerTransicao) clearTimeout(p.timerTransicao);

    const rankingJogadores = Object.values(p.placar).sort((a, b) => b.pontos - a.pontos);
    if (rankingJogadores.length === 0 || rankingJogadores[0].pontos <= 0) {
        await deps.enviarSeguro(chatId, {
            text: `🐻⏰ *QUIZ DE FNAF ENCERRADO!* (${p.cfg.titulo})\n\n${motivoTempo ? 'O tempo acabou e ninguém pontuou!' : 'Ninguém acertou nenhuma pergunta!'} 😂`
        });
        return;
    }

    let avisoNovoRecorde = '';
    if (p.cfg.infinito) {
        for (const j of rankingJogadores) {
            if (j.pontos > 0) {
                const bateu = registrarRecordeFnafInfinito(j.id, j.nome, j.pontos);
                if (bateu && j.id === rankingJogadores[0].id) {
                    avisoNovoRecorde = `\n🔥 *NOVO RECORDE PESSOAL NO INFINITO:* *${j.pontos} acertos!* 🔥`;
                }
            }
        }
    }
    const vencedor = rankingJogadores[0];
    const db = lerEconomia();
    const premioGc = p.cfg.infinito ? Math.min(200, Math.max(8, vencedor.pontos * p.cfg.gc)) : p.cfg.gc;
    const premioMsgs = p.cfg.infinito ? Math.min(75, Math.max(3, vencedor.pontos * p.cfg.msgs)) : p.cfg.msgs;
    const uEco = garantirUsuarioEco(db, vencedor.id, vencedor.nome);
    uEco.coins += premioGc;
    uEco.totalGanho = (uEco.totalGanho || 0) + premioGc;
    salvarEconomia(db);

    try {
        const rk = deps.lerRanking();
        if (!rk.rankingsFechados && rk.grupoId) {
            if (!rk.usuarios[vencedor.id]) rk.usuarios[vencedor.id] = { id: vencedor.id, nome: vencedor.nome, mensagens: 0 };
            rk.usuarios[vencedor.id].mensagens += premioMsgs;
            deps.salvarRanking(rk, true);
        }
    } catch (_) {}

    try {
        const c = deps.lerConquistas();
        let salvouC = false;
        if (deps.darConquista(c, vencedor.id, p.cfg.conq)) {
            salvouC = true;
            await deps.notificarNovasConquistas(chatId, vencedor.id, [p.cfg.conq]);
        }
        if (p.cfg.infinito) {
            const recAtual = lerFnafRecordes();
            const top3Rec = Object.values(recAtual)
                .filter(u => (u.recorde || 0) > 0)
                .sort((a, b) => (b.recorde - a.recorde) || (b.totalAcertos - a.totalAcertos))
                .slice(0, 3);
            for (let idxR = 0; idxR < top3Rec.length; idxR++) {
                const uTop = top3Rec[idxR];
                const novasTop = [];
                if (deps.darConquista(c, uTop.id, 'fnaf_inf_top3')) {
                    novasTop.push('fnaf_inf_top3');
                    salvouC = true;
                }
                if (idxR === 0 && deps.darConquista(c, uTop.id, 'fnaf_inf_top1')) {
                    novasTop.push('fnaf_inf_top1');
                    salvouC = true;
                }
                if (novasTop.length > 0) {
                    await deps.notificarNovasConquistas(chatId, uTop.id, novasTop);
                }
            }
        }
        const recVenc = lerFnafRecordes();
        if (!recVenc[vencedor.id]) recVenc[vencedor.id] = { id: vencedor.id, nome: vencedor.nome, recorde: 0, totalAcertos: 0, partidas: 0, vitorias: 0 };
        recVenc[vencedor.id].vitorias = (recVenc[vencedor.id].vitorias || 0) + 1;
        salvarFnafRecordes(recVenc);
        if (recVenc[vencedor.id].vitorias >= 10 && deps.darConquista(c, vencedor.id, 'fnaf_10_vitorias')) {
            salvouC = true;
            await deps.notificarNovasConquistas(chatId, vencedor.id, ['fnaf_10_vitorias']);
        }
        if ((recVenc[vencedor.id].totalAcertos || 0) >= 100 && deps.darConquista(c, vencedor.id, 'fnaf_100_acertos')) {
            salvouC = true;
            await deps.notificarNovasConquistas(chatId, vencedor.id, ['fnaf_100_acertos']);
        }
        if (salvouC) deps.salvarConquistas(c, false);
    } catch (_) {}

    const linhasPlacar = rankingJogadores.map((j, i) => `${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : '•'))} *${j.nome}* — *${j.pontos}* acerto(s)`).join('\n');

    await deps.enviarSeguro(chatId, {
        text: [
            `🐻🏆 *RESULTADO DO QUIZ DE FNAF (${p.cfg.titulo})*`,
            motivoTempo ? '⏰ _Tempo esgotado!_' : `✅ _Todas as ${p.perguntas.length} perguntas concluídas!_`,
            '━━━━━━━━━━━━━━━━━━━━━━',
            linhasPlacar,
            '━━━━━━━━━━━━━━━━━━━━━━',
            `🎉 *Vencedor:* @${vencedor.id.split('@')[0]}`,
            `🎁 *Prêmio:* *+${premioGc} GuriCoins* e *+${premioMsgs} mensagens* no ranking!${avisoNovoRecorde}`
        ].join('\n'),
        mentions: [vencedor.id]
    });
}

export function obterPartidasFnafAtivas() {
    const lista = [];
    for (const [chatId, p] of partidasFnafAtivas.entries()) {
        lista.push({
            tipo: 'Quiz FNAF',
            chatId,
            jogadores: Object.keys(p.placar || {})
        });
    }
    return lista;
}

export async function processarComandosFnaf(params) {
    const { textoOriginal, chatId, participanteId, nomeContato, ehGrupo, autorizado, deps } = params;
    if (!ehGrupo) return false;

    const partes = textoOriginal.trim().split(/\s+/);
    const base = partes[0].toLowerCase();
    const _subCheck = (partes[1] || '').toLowerCase();
    const _modosNovosLista = ['salvage', 'enigma', 'caixa', 'ucn', 'impostor', 'plushtrap', 'conserto', 'pizzaria', 'vigia', 'springlock', 'roleta'];
    if (base === '!fnaf' && (_modosNovosLista.includes(_subCheck) || ['facil', 'normal', 'dificil', 'maratona', 'infinito', 'endless'].includes(_subCheck))) {
        const _ativoQuiz = partidasFnafAtivas.get(chatId);
        const _ativoV1 = temJogoExtraFnafAtivo(chatId);
        const _ativoV2 = temJogoV2FnafAtivo(chatId);
        if (_ativoQuiz || _ativoV1 || _ativoV2) {
            const _nomeAtivo = _ativoQuiz ? `Quiz (${_ativoQuiz.cfg.titulo})` : (_ativoV1 || _ativoV2);
            await deps.enviarSeguro(chatId, { text: `⚠️ Já existe uma partida de *!fnaf ${_nomeAtivo}* rolando neste grupo! Encerre antes com *!fnaf parar*.` });
            return true;
        }
    }
    if (await processarModosExtrasFnaf(params)) return true;
    if (await processarModosV2Fnaf(params)) return true;

    if (base === '!addfnaf' || base === '!addperguntafnaf') {
        if (!autorizado) {
            await deps.enviarSeguro(chatId, { text: '🔒 Apenas administradores podem adicionar novas perguntas ao banco do *!fnaf*.' });
            return true;
        }
        const conteudo = textoOriginal.slice(partes[0].length).trim();
        const campos = conteudo.split('|').map(s => s.trim()).filter(Boolean);
        if (campos.length < 5) {
            await deps.enviarSeguro(chatId, {
                text: [
                    '➕🐻 *ADICIONAR PERGUNTA AO BANCO DO !FNAF*',
                    'Use o formato separado por *|* (barra vertical):',
                    '',
                    '*!addfnaf Pergunta aqui | Resposta Certa | Errada 1 | Errada 2 | Errada 3*',
                    '',
                    `📊 *Total atual no banco:* *${obterPoolUnificadoFnaf().length} perguntas de lore*`
                ].join('\n')
            });
            return true;
        }
        const [q, certa, e1, e2, e3, difRaw] = campos;
        const dif = ['facil', 'normal', 'dificil'].includes((difRaw || '').toLowerCase()) ? difRaw.toLowerCase() : 'normal';
        const extras = lerFnafExtras();
        if (!Array.isArray(extras[dif])) extras[dif] = [];
        extras[dif].push({ q, opts: [certa, e1, e2, e3], ans: 0 });
        salvarFnafExtras(extras);
        await deps.enviarSeguro(chatId, {
            text: `✅🐻 *PERGUNTA ADICIONADA AO BANCO DO !FNAF!*\n\n❓ *${q}*\n✅ *Certa:* ${certa}\n📊 *Novo total no banco:* *${obterPoolUnificadoFnaf().length} perguntas de lore!*`
        });
        return true;
    }

    if (base === '!pular' || base === '!skip') {
        const p = partidasFnafAtivas.get(chatId);
        if (!p) return false;
        if (p.aguardandoProxima) return true;
        if (p.criadorId !== participanteId && !autorizado) {
            await deps.enviarSeguro(chatId, { text: '⚠️ Apenas quem iniciou o Quiz de FNAF (ou um ADM) pode usar *!pular*!' });
            return true;
        }
        const qAtual = p.perguntas[p.idx];
        const letras = ['A', 'B', 'C', 'D'];
        const puloMsg = `⏭️ *PERGUNTA PULADA!* A resposta certa era *${letras[qAtual.ans]}) ${qAtual.opts[qAtual.ans]}*.`;
        p.idx += 1;
        if (p.cfg.infinito) {
            if (p.idx >= p.perguntas.length) {
                p.perguntas = sortearPerguntas(chatId, 'infinito', 9999);
                p.idx = 0;
            }
        } else if (p.idx >= p.perguntas.length) {
            await deps.enviarSeguro(chatId, { text: puloMsg });
            await finalizarQuizFnaf(chatId, deps, false);
            return true;
        }
        p.aguardandoProxima = true;
        await deps.enviarSeguro(chatId, { text: `${puloMsg}\n⏳ _Próxima pergunta em 6 segundos..._` });
        p.timerTransicao = setTimeout(async () => {
            const atual = partidasFnafAtivas.get(chatId);
            if (!atual) return;
            atual.aguardandoProxima = false;
            atual.respondidaAtual = false;
            await deps.enviarSeguro(chatId, { text: formatarPerguntaAtual(atual) }).catch(() => {});
        }, 6000);
        return true;
    }

    if (base === '!fnaf' || base === '!quizfnaf') {
        const arg = (partes[1] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');


        if (['top', 'ranking', 'recordes', 'recorde', 'placar'].includes(arg)) {
            const rec = lerFnafRecordes();
            const lista = Object.values(rec)
                .filter(u => (u.recorde || 0) > 0)
                .sort((a, b) => (b.recorde - a.recorde) || (b.totalAcertos - a.totalAcertos))
                .slice(0, 10);
            if (lista.length === 0) {
                await deps.enviarSeguro(chatId, { text: '♾️🐻 Ainda ninguém registrou recorde no *!fnaf infinito*! Jogue uma partida para inaugurar o ranking!' });
                return true;
            }
            const medalhas = ['🥇', '🥈', '🥉'];
            const linhas = lista.map((u, i) => {
                const pos = medalhas[i] || `*${i + 1}º*`;
                return `${pos} *${u.nome}* — Recorde: *${u.recorde} acertos* _(Total: ${u.totalAcertos})_`;
            });
            await deps.enviarSeguro(chatId, {
                text: [
                    '♾️🏆 *RANKING DO FNAF INFINITO (TOP 10)* 🏆♾️',
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    linhas.join('\n'),
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    '👉 Jogue com *!fnaf infinito* e encerre com *!fnaf parar* para salvar seu recorde!'
                ].join('\n')
            });
            return true;
        }

        if (arg === 'parar' || arg === 'cancelar' || arg === 'fechar') {
            const p = partidasFnafAtivas.get(chatId);
            if (!p) {
                await deps.enviarSeguro(chatId, { text: '🐻 Não há nenhum Quiz de FNAF rolando agora!' });
                return true;
            }
            if (p.criadorId !== participanteId && !autorizado) {
                await deps.enviarSeguro(chatId, { text: '⚠️ Apenas quem iniciou o quiz (ou um ADM) pode encerrar antes!' });
                return true;
            }
            await finalizarQuizFnaf(chatId, deps, false);
            return true;
        }

        const jaExiste = partidasFnafAtivas.get(chatId);
        if (jaExiste) {
            await deps.enviarSeguro(chatId, {
                text: `⏳ Já tem um *Quiz de FNAF (${jaExiste.cfg.titulo})* rolando no grupo!\nResponda a pergunta atual com *!a*, *!b*, *!c* ou *!d*!`
            });
            return true;
        }

        const modoFinal = arg === 'endless' ? 'infinito' : arg;
        if (!['facil', 'normal', 'dificil', 'maratona', 'infinito'].includes(modoFinal)) {
            const pNiveis = obterPoolsPorNivelFnaf();
            await deps.enviarSeguro(chatId, {
                text: [
                    `🐻📖 *QUIZ DA LORE DE FNAF (${pNiveis.todos.length} PERGUNTAS!)* 🍕`,
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    `🟢 *Fácil:* ${pNiveis.facil.length} • 🟡 *Normal:* ${pNiveis.normal.length} • 🔴 *Difícil:* ${pNiveis.dificil.length}`,
                    '• Multiplayer livre (*!a*, *!b*, *!c*, *!d*) • Delay de 6s • Sem repetição!',
                    '',
                    '🎮 *Escolha o modo para começar:*',
                    '• *!fnaf facil* 🟢 — 10 perguntas • *+25 GC* + *+15 msgs*',
                    '• *!fnaf normal* 🟡 — 10 perguntas • *+50 GC* + *+25 msgs*',
                    '• *!fnaf dificil* 🔴 — 10 perguntas • *+100 GC* + *+45 msgs*',
                    '• *!fnaf maratona* 👑 — 15 perguntas mistas • *+140 GC* + *+60 msgs*',
                    '• *!fnaf infinito* ♾️ — Sem fim até *!fnaf parar* (*+8 GC* + *+3 msgs*/acerto, máx *200 GC*)',
                    '• *!fnaf top* 🏆 — Ranking dos maiores recordes do Modo Infinito',
                    '',
                    '🕹️ *MODOS ESPECIAIS (NÃO-QUIZ):*',
                    '• *!fnaf salvage* 🔧 _(Solo — 1 jogador)_ — Salvamento no Beco de FNAF 6 (dobra prêmio ou jumpscare)',
                    '• *!fnaf enigma* 🧩 _(Livre — todo o grupo)_ — Pistas progressivas (*!palpite <nome>*)',
                    '• *!fnaf caixa* 🎵 _(Coletivo — grupo todo)_ — Caixa de Música da Puppet (*!corda*) até 6 AM',
                    '• *!fnaf ucn @pessoa [aposta]* ⚔️ _(2 jogadores — 1v1)_ — Duelo Modo 50/20 de reflexos',
                    '• *!fnaf impostor* 🕵️ _(3 a 10 jogadores)_ — Quem é The Mimic? (*!entrarfnaf*)',
                    '• *!fnaf plushtrap* 🐰 _(Solo — 1 jogador)_ — Pare na marca do X no escuro (*!luz*)',
                    '• *!fnaf conserto* 🔧 _(Solo — 1 jogador)_ — Parts & Service com bug do HandUnit',
                    '• *!fnaf pizzaria* 🍕 _(Solo — 1 jogador)_ — Gerencie a Fazbear por 5 dias',
                    '• *!fnaf vigia @pessoa* 📹 _(2 jogadores — 1v1)_ — Guarda vs Animatrônico',
                    '• *!fnaf springlock* 🎭 _(2 a 10 jogadores)_ — Roleta de tensão (*!entrarspring*)',
                    '• *!fnaf roleta* 🎲 _(3 a 12 jogadores)_ — Roleta do Endoesqueleto (*!entrarroleta*)',
                    '',
                    '📖 _Dúvida em algum modo? Digite *!fnaf regras <modo>* (ex: *!fnaf regras vigia*)!_'
                ].join('\n')
            });
            return true;
        }

        const cfg = CONFIG_MODOS[modoFinal];
        const perguntas = sortearPerguntas(chatId, modoFinal, cfg.qtd);
        const partida = {
            chatId,
            criadorId: participanteId,
            modo: modoFinal,
            totalRespondidas: 0,
            cfg,
            perguntas,
            idx: 0,
            respondidaAtual: false,
            aguardandoProxima: false,
            timerTransicao: null,
            timerAviso: null,
            errosAtual: new Set(),
            placar: {},
            expiraEm: Date.now() + cfg.tempo * 1000,
            timer: null
        };

        partida.timerAviso = setTimeout(() => {
            if (partidasFnafAtivas.has(chatId)) {
                deps.enviarSeguro(chatId, { text: '⏰⚠️ *ATENÇÃO!* Faltam *30 segundos* para acabar o Quiz de FNAF!' }).catch(() => {});
            }
        }, Math.max(10000, (cfg.tempo - 30) * 1000));

        partida.timer = setTimeout(() => {
            finalizarQuizFnaf(chatId, deps, true).catch(() => {});
        }, cfg.tempo * 1000);

        partidasFnafAtivas.set(chatId, partida);

        await deps.enviarSeguro(chatId, {
            text: `🚨 *TURNO DA NOITE INICIADO POR @${participanteId.split('@')[0]}!* 🚨\n\n${formatarPerguntaAtual(partida)}`,
            mentions: [participanteId]
        });
        return true;
    }

    const mapaLetras = { '!a': 0, '!b': 1, '!c': 2, '!d': 3 };
    let idxResp = -1;
    if (base in mapaLetras) {
        idxResp = mapaLetras[base];
    } else if ((base === '!r' || base === '!resp') && partes[1]) {
        const l = partes[1].toLowerCase();
        if (l === 'a') idxResp = 0;
        else if (l === 'b') idxResp = 1;
        else if (l === 'c') idxResp = 2;
        else if (l === 'd') idxResp = 3;
    }

    if (idxResp >= 0) {
        const p = partidasFnafAtivas.get(chatId);
        if (!p) return false;
        if (p.respondidaAtual || p.aguardandoProxima) return true;

        const chaveTentativa = `${p.idx}_${participanteId}`;
        if (p.errosAtual.has(chaveTentativa)) {
            return true;
        }

        const qAtual = p.perguntas[p.idx];
        const letras = ['A', 'B', 'C', 'D'];

        if (idxResp === qAtual.ans) {
            p.respondidaAtual = true;
            if (!p.placar[participanteId]) p.placar[participanteId] = { id: participanteId, nome: nomeContato, pontos: 0 };
            p.placar[participanteId].nome = nomeContato || p.placar[participanteId].nome;
            p.placar[participanteId].pontos += 1;
            p.streakAtual = (p.streakAtualUser === participanteId) ? (p.streakAtual || 0) + 1 : 1;
            p.streakAtualUser = participanteId;
            if (p.cfg.infinito && p.streakAtual >= 20 && typeof global.concederConquistaExterna === 'function') {
                global.concederConquistaExterna(chatId, participanteId, 'fnaf_streak_20').catch(() => {});
            }

            const acertouMsg = `✅ *CERTO!* @${participanteId.split('@')[0]} acertou (*${letras[idxResp]}) ${qAtual.opts[idxResp]}*)! (+1 ponto)`;

            p.totalRespondidas = (p.totalRespondidas || 0) + 1;
            p.idx += 1;
            if (p.cfg.infinito) {
                if (p.timer) clearTimeout(p.timer);
                p.expiraEm = Date.now() + p.cfg.tempo * 1000;
                p.timer = setTimeout(() => {
                    finalizarQuizFnaf(chatId, deps, true).catch(() => {});
                }, p.cfg.tempo * 1000);
                if (p.idx >= p.perguntas.length) {
                    p.perguntas = sortearPerguntas(chatId, 'infinito', 9999);
                    p.idx = 0;
                }
            } else if (p.idx >= p.perguntas.length) {
                await deps.enviarSeguro(chatId, { text: acertouMsg, mentions: [participanteId] });
                await finalizarQuizFnaf(chatId, deps, false);
                return true;
            }

            p.aguardandoProxima = true;
            await deps.enviarSeguro(chatId, {
                text: `${acertouMsg}\n⏳ _Próxima pergunta em 6 segundos..._`,
                mentions: [participanteId]
            });

            p.timerTransicao = setTimeout(async () => {
                const atual = partidasFnafAtivas.get(chatId);
                if (!atual) return;
                atual.aguardandoProxima = false;
                atual.respondidaAtual = false;
                await deps.enviarSeguro(chatId, {
                    text: formatarPerguntaAtual(atual)
                }).catch(() => {});
            }, 6000);
            return true;
        } else {
            p.errosAtual.add(chaveTentativa);
            await deps.enviarSeguro(chatId, {
                text: `❌ *ERROU!* @${participanteId.split('@')[0]}, não é a *${letras[idxResp]}*! Outro jogador ainda pode acertar essa!`,
                mentions: [participanteId]
            });
            return true;
        }
    }

    return false;
}
