import crypto from 'crypto';
import { lerEconomia, salvarEconomia, garantirUsuarioEco } from './economia.js';

const partidasFnafAtivas = new Map();
const historicoPerguntasFnaf = new Map();

const PERGUNTAS_FNAF = {
    facil: [
        { q: 'Qual é o nome do urso animatrônico principal de Five Nights at Freddy\'s 1?', opts: ['Freddy Fazbear', 'Golden Bear', 'Winnie Bot', 'Teddy Faz'], ans: 0 },
        { q: 'Qual animatrônico corre pelo corredor esquerdo batendo na porta em FNAF 1?', opts: ['Bonnie', 'Chica', 'Foxy', 'Golden Freddy'], ans: 0 },
        { q: 'Qual instrumento o Bonnie toca no palco principal de FNAF 1?', opts: ['Bateria', 'Guitarra', 'Teclado', 'Saxofone'], ans: 1 },
        { q: 'O que a Chica segura na mão em FNAF 1?', opts: ['Um microfone', 'Um gancho', 'Mr. Cupcake', 'Uma pizza inteira'], ans: 2 },
        { q: 'Onde o Foxy fica escondido antes de sair correndo em FNAF 1?', opts: ['Parts & Service', 'Pirate Cove', 'Cozinha', 'Banheiros'], ans: 1 },
        { q: 'Qual é o nome do guarda noturno que controlamos em FNAF 1?', opts: ['William Afton', 'Mike Schmidt', 'Jeremy Fitzgerald', 'Henry Emily'], ans: 1 },
        { q: 'Qual item usamos para nos disfarçar dos animatrônicos em FNAF 2?', opts: ['Lanterna UV', 'Cabeça vazia do Freddy', 'Caixa de música', 'Choque controlado'], ans: 1 },
        { q: 'Como mantemos a Puppet dentro da caixa em FNAF 2?', opts: ['Piscando a lanterna nela', 'Dando corda na Caixa de Música', 'Fechando a porta', 'Tocando áudio do BB'], ans: 1 },
        { q: 'Quantos animatrônicos físicos reais (não alucinações) existem em FNAF 3?', opts: ['Apenas 1 (Springtrap)', '4 Toys', '5 Nightmares', '6 Funtimes'], ans: 0 },
        { q: 'Qual é o nome do coelho verde deteriorado de FNAF 3?', opts: ['Plushtrap', 'Springtrap', 'Shadow Bonnie', 'Glitchtrap'], ans: 1 },
        { q: 'Onde se passa a história de Five Nights at Freddy\'s 4?', opts: ['Num shopping', 'No quarto de uma criança', 'Numa fábrica subterrânea', 'Num parque de diversões'], ans: 1 },
        { q: 'Qual é o nome da animatrônica palhaça principal de Sister Location?', opts: ['Ballora', 'Circus Baby', 'Ennard', 'Funtime Chica'], ans: 1 },
        { q: 'O que o Balloon Boy (BB) faz quando entra na sala em FNAF 2?', opts: ['Dá jumpscare direto', 'Desativa sua lanterna e fica rindo', 'Fecha as portas', 'Quebra a caixa de música'], ans: 1 },
        { q: 'Até que horas da manhã o guarda noturno precisa sobreviver em FNAF?', opts: ['4 AM', '5 AM', '6 AM', '7 AM'], ans: 2 },
        { q: 'Qual é o famoso slogan da pizzaria Fazbear Entertainment?', opts: ['Onde a fantasia e a diversão ganham vida', 'Pizza quente a noite toda', 'Nunca feche os olhos', 'O show nunca acaba'], ans: 0 },
        { q: 'Qual animatrônico usa um tapa-olho e tem um gancho no lugar da mão?', opts: ['Bonnie', 'Foxy', 'Freddy', 'Mangle'], ans: 1 },
        { q: 'O que está escrito no babador da Chica em FNAF 1?', opts: ['LET\'S EAT!!!', 'PARTY TIME!', 'PIZZA FOREVER', 'IT\'S ME'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 2 é uma versão desmontada e reconstruída pelas crianças?', opts: ['Mangle', 'Withered Foxy', 'Lolbit', 'Funtime Foxy'], ans: 0 },
        { q: 'Em FNAF Security Breach, qual é o nome do menino que controlamos?', opts: ['Gregory', 'Evan', 'Gabriel', 'Oswald'], ans: 0 },
        { q: 'Qual é o nome da segurança noturna humana de FNAF Security Breach?', opts: ['Vanessa', 'Elizabeth', 'Charlie', 'Cassidy'], ans: 0 },
        { q: 'Qual animatrônico de Security Breach usa óculos estrela e toca baixo?', opts: ['Roxanne Wolf', 'Montgomery Gator', 'Glamrock Chica', 'DJ Music Man'], ans: 1 },
        { q: 'Qual é o nome da loba animatrônica de FNAF Security Breach?', opts: ['Roxanne Wolf', 'Funtime Foxy', 'Twisted Wolf', 'Loona'], ans: 0 },
        { q: 'Qual é a cor associada ao assassino William Afton nos minigames clássicos?', opts: ['Roxo (Purple Guy)', 'Vermelho', 'Verde', 'Preto'], ans: 0 },
        { q: 'Qual animatrônico dourado misterioso aparece na sua sala se você olhar o pôster dele na Câmera 2B?', opts: ['Golden Freddy', 'Springtrap', 'Fredbear', 'Shadow Freddy'], ans: 0 },
        { q: 'Qual animatrônico bailarina gira de olhos fechados em Sister Location?', opts: ['Ballora', 'Circus Baby', 'Minireena', 'Bidybab'], ans: 0 },
        { q: 'Qual é o nome do pequeno coelho fantoche na mão do Funtime Freddy?', opts: ['Bon-Bon', 'Plushtrap', 'Springbonnie', 'Bonnet'], ans: 0 },
        { q: 'Qual estúdio produziu o filme de Five Nights at Freddy\'s de 2023?', opts: ['Blumhouse Productions', 'A24', 'Lionsgate', 'Warner Bros'], ans: 0 },
        { q: 'Qual é o nome da DLC gratuita de FNAF Security Breach lançada em 2023?', opts: ['RUIN', 'CURSE', 'SHADOWS', 'REBORN'], ans: 0 },
        { q: 'Quem é o protagonista da DLC RUIN de Security Breach?', opts: ['Cassie', 'Gregory', 'Vanessa', 'Charlie'], ans: 0 },
        { q: 'Qual animatrônico ajuda Gregory a escapar do Mega Pizzaplex em Security Breach?', opts: ['Glamrock Freddy', 'Montgomery Gator', 'Roxanne Wolf', 'Sun'], ans: 0 },
        { q: 'Qual é o animal do animatrônico Freddy Fazbear?', opts: ['Urso', 'Coelho', 'Raposa', 'Lobo'], ans: 0 },
        { q: 'Qual é o animal do animatrônico Bonnie?', opts: ['Coelho', 'Urso', 'Galinha', 'Jacaré'], ans: 0 },
        { q: 'Qual é o animal da animatrônica Chica?', opts: ['Galinha / Pintinho', 'Pato', 'Coruja', 'Cisne'], ans: 0 },
        { q: 'Qual é o animal do animatrônico Foxy?', opts: ['Raposa', 'Lobo', 'Cachorro', 'Gato'], ans: 0 },
        { q: 'Qual é o animal do animatrônico Montgomery Gator?', opts: ['Jacaré / Crocodilo', 'Dinossauro', 'Lagarto', 'Tartaruga'], ans: 0 },
        { q: 'Qual instrumento Freddy Fazbear segura no palco de FNAF 1?', opts: ['Microfone', 'Guitarra', 'Bateria', 'Flauta'], ans: 0 },
        { q: 'Qual acessório Freddy Fazbear usa na cabeça e no pescoço?', opts: ['Cartola preta e gravata borboleta', 'Boné vermelho e cachecol', 'Coroa dourada e capa', 'Chapéu de pirata e tapa-olho'], ans: 0 },
        { q: 'Quantas portas existem na sala de segurança do guarda em FNAF 1?', opts: ['Duas (esquerda e direita)', 'Apenas uma na frente', 'Três portas', 'Nenhuma porta'], ans: 0 },
        { q: 'O que você usa para espantar os animatrônicos que aparecem no corredor central de FNAF 2?', opts: ['A lanterna', 'A porta de ferro', 'Um apito', 'Sprays de tinta'], ans: 0 },
        { q: 'Em FNAF 1, qual é o nome do lugar onde o Foxy fica atrás das cortinas roxas?', opts: ['Pirate Cove', 'Show Stage', 'Dining Area', 'Backstage'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 6 é o mascote pequeno que fica na sua mesa durante o expediente?', opts: ['Helpy', 'Plushtrap', 'Bon-Bon', 'BidyBab'], ans: 0 },
        { q: 'Em FNAF Security Breach, qual é o nome do shopping gigante onde o jogo acontece?', opts: ['Freddy Fazbear\'s Mega Pizzaplex', 'Fazbear\'s Fright', 'Circus Baby\'s World', 'Fredbear\'s Diner'], ans: 0 },
        { q: 'Qual comida é a marca registrada da pizzaria Fazbear Entertainment?', opts: ['Pizza', 'Hambúrguer', 'Sorvete', 'Cachorro-quente'], ans: 0 },
        { q: 'Em FNAF 4, o que você usa na porta do quarto para ver se tem algum Nightmare respirando?', opts: ['Lanterna e audição', 'Câmeras de segurança', 'Máscara do Freddy', 'Choque elétrico'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 4 fica escondido dentro do armário do quarto?', opts: ['Nightmare Foxy', 'Nightmare Chica', 'Nightmare Bonnie', 'Plushtrap'], ans: 0 },
        { q: 'Qual é o nome da vilã com roupa de coelha branca em FNAF Security Breach?', opts: ['Vanny', 'Baby', 'Ballora', 'Roxanne'], ans: 0 },
        { q: 'Qual o nome do amigo imaginário de pelúcia que acompanha o menino nos minigames de FNAF 4?', opts: ['Pelúcia do Fredbear', 'Pelúcia do Foxy', 'Bon-Bon', 'Helpy'], ans: 0 },
        { q: 'Em FNAF 3, qual é o tema da atração de terror onde o jogo se passa?', opts: ['Fazbear\'s Fright: The Horror Attraction', 'Freddy\'s Circus', 'Afton\'s Lab', 'Pizzaplex Ruins'], ans: 0 },
        { q: 'Qual animatrônico gigante de aranha toca música na pista de dança em Security Breach?', opts: ['DJ Music Man', 'Molten Freddy', 'Ennard', 'The Blob'], ans: 0 },
        { q: 'Qual é o nome do guarda noturno interpretado por Josh Hutcherson no filme de FNAF?', opts: ['Mike Schmidt', 'William Afton', 'Henry Emily', 'Jeremy Fitzgerald'], ans: 0 },
        { q: 'Qual ator interpreta William Afton (Steve Raglan) no filme de FNAF de 2023?', opts: ['Matthew Lillard', 'Nicolas Cage', 'Willem Dafoe', 'Kevin Bacon'], ans: 0 },
        { q: 'Em Sister Location, qual meio de transporte você usa para descer até a instalação subterrânea toda noite?', opts: ['Um elevador', 'Uma escada rolante', 'Um trem', 'Um escorregador'], ans: 0 },
        { q: 'Qual animatrônico rosa e branco de Sister Location é uma versão Funtime da raposa?', opts: ['Funtime Foxy', 'Mangle', 'Lolbit', 'Roxanne'], ans: 0 },
        { q: 'Qual animatrônico branco e roxo de Sister Location é uma versão Funtime do urso?', opts: ['Funtime Freddy', 'Glamrock Freddy', 'Shadow Freddy', 'Molten Freddy'], ans: 0 },
        { q: 'O que acontece quando sua bateria chega a 0% em FNAF 1?', opts: ['As luzes apagam, Freddy toca música na porta esquerda e ataca', 'Você ganha automaticamente', 'As portas trancam para sempre', 'Foxy conserta o gerador'], ans: 0 },
        { q: 'Quantas estrelas você pode ganhar no menu principal de FNAF 1 completando tudo?', opts: ['3 estrelas', '1 estrela', '5 estrelas', '10 estrelas'], ans: 0 },
        { q: 'Qual é o nome do aplicativo/dispositivo que Gregory usa para ver câmeras e mensagens em Security Breach?', opts: ['Fazwatch', 'HandUnit', 'FreddyPad', 'FazPhone'], ans: 0 },
        { q: 'Em Security Breach, onde Gregory se esconde para andar pelo shopping sem ser visto?', opts: ['Dentro da barriga (compartimento de bolo) do Glamrock Freddy', 'Dentro de uma lata de lixo', 'Debaixo das mesas', 'No duto de ar'], ans: 0 },
        { q: 'Qual é a cor dos olhos de William Afton / Springtrap?', opts: ['Cinza / Prateado brilhante', 'Verde esmeralda', 'Azul celeste', 'Castanho'], ans: 0 },
        { q: 'Qual é a primeira noite em que o Foxy costuma ficar ativo em FNAF 1 (se você não olhar as câmeras)?', opts: ['Noite 1 ou Noite 2', 'Apenas na Noite 5', 'Apenas na Custom Night', 'Ele nunca sai na Noite 1'], ans: 0 }
    ],
    normal: [
        { q: 'Em que ano se passa oficialmente o primeiro Five Nights at Freddy\'s segundo o cheque de pagamento?', opts: ['1983', '1987', '1993', '2023'], ans: 2 },
        { q: 'Qual animatrônico NÃO aparece visualmente na câmera da cozinha em FNAF 1 (câmera desativada, apenas áudio)?', opts: ['Freddy', 'Chica', 'Bonnie', 'Foxy'], ans: 1 },
        { q: 'Qual é o nome da fusão de todos os animatrônicos de Sister Location?', opts: ['Molten Freddy', 'Ennard', 'The Blob', 'Mangle'], ans: 1 },
        { q: 'Em FNAF 2, qual animatrônico NÃO é enganado pela máscara de Freddy e exige a lanterna no corredor?', opts: ['Withered Foxy', 'Toy Chica', 'Withered Bonnie', 'Toy Freddy'], ans: 0 },
        { q: 'Qual animatrônico aparece na Noite 6 (Pesadelo) de FNAF 4 como versão translúcida preta?', opts: ['Nightmare Fredbear', 'Nightmare', 'Plushtrap', 'Nightmarionne'], ans: 1 },
        { q: 'Qual ópera clássica de Georges Bizet toca na caixa de música do Freddy quando a energia acaba?', opts: ['Marcha Turca', 'Toreador March (Carmen)', 'Für Elise', 'In the Hall of the Mountain King'], ans: 1 },
        { q: 'Qual é o nome da filha de Henry Emily que possui a Puppet segundo FNAF 6?', opts: ['Cassidy', 'Elizabeth Afton', 'Charlotte (Charlie) Emily', 'Susie'], ans: 2 },
        { q: 'Qual animatrônico de FNAF 2 emite um chiado de rádio estático quando está pendurado no teto da sala?', opts: ['Toy Freddy', 'Mangle', 'Withered Bonnie', 'JJ'], ans: 1 },
        { q: 'Em que ano se passa Five Nights at Freddy\'s 2?', opts: ['1983', '1987', '1993', '2005'], ans: 1 },
        { q: 'Qual dos 4 animatrônicos clássicos NÃO possui versão Phantom em FNAF 3?', opts: ['Bonnie', 'Chica', 'Foxy', 'Freddy'], ans: 0 },
        { q: 'Como você atrai o Springtrap para longe da sua sala em FNAF 3?', opts: ['Tocando o áudio de voz do Balloon Boy nas câmeras adjacentes', 'Fechando portas blindadas', 'Piscando lanterna na ventilação', 'Dando corda na caixa de música'], ans: 0 },
        { q: 'Qual é a função da máquina "Scooper" na sala Scooping Room de Sister Location?', opts: ['Arrancar o endoesqueleto interno dos animatrônicos', 'Recarregar a bateria da fábrica', 'Derreter metal em Remnant', 'Desmontar o Ennard'], ans: 0 },
        { q: 'Qual é o nome do animatrônico da creche em Security Breach que alterna entre dia e noite?', opts: ['Sun e Moon (Daycare Attendant)', 'DJ Music Man', 'Map Bot', 'Eclipse'], ans: 0 },
        { q: 'Em FNAF 1, qual animatrônico sempre se aproxima pela porta DIREITA?', opts: ['Chica', 'Bonnie', 'Foxy', 'Golden Freddy'], ans: 0 },
        { q: 'Qual é o nome da versão reconstruída do Springtrap em Freddy Fazbear\'s Pizzeria Simulator?', opts: ['Scraptrap', 'Burntrap', 'Glitchtrap', 'Ignited Springtrap'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 6 foi criado por Henry para capturar e conter a Puppet?', opts: ['Lefty (L.E.F.T.E.)', 'Molten Freddy', 'Rockstar Freddy', 'Helpy'], ans: 0 },
        { q: 'Qual item famoso o HandUnit entrega ao jogador na Noite 5 de Sister Location por erro de autocorreção?', opts: ['Exotic Butters', 'Casual Bongos', 'Angsty Teen', 'Eggs Benedict'], ans: 0 },
        { q: 'Qual apelido o HandUnit dá ao protagonista de Sister Location devido ao erro no teclado?', opts: ['Eggs Benedict', 'Mike Schmidt', 'Fritz Smith', 'Phone Dude'], ans: 0 },
        { q: 'Qual estúdio desenvolveu FNAF VR: Help Wanted e Security Breach em parceria com Scott Cawthon?', opts: ['Steel Wool Studios', 'Illumix', 'Clickteam', 'WayForward'], ans: 0 },
        { q: 'Em FNAF 2, qual é o nome do guarda noturno demitido após a Noite 7 (Custom Night) por "adulterar os animatrônicos e odor"?', opts: ['Fritz Smith', 'Jeremy Fitzgerald', 'Mike Schmidt', 'Phone Guy'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 4 fica sentado numa cadeira no minigame "Fun with Plushtrap"?', opts: ['Plushtrap', 'Nightmare BB', 'Bidybab', 'Bonnet'], ans: 0 },
        { q: 'Em FNAF 1, qual câmera mostra o Freddy escondido no escuro com apenas dois pontos brancos nos olhos?', opts: ['Câmera 4B (Corredor Leste) e Câmera 7 (Banheiros)', 'Câmera 1C (Pirate Cove)', 'Câmera 5 (Backstage)', 'Câmera 3 (Supply Closet)'], ans: 0 },
        { q: 'Quais pequenos animatrônicos escalam as bordas do traje de molas enquanto você gira as travas na Noite 4 de Sister Location?', opts: ['Minireenas', 'Bidybabs', 'Yenndo', 'Lolbit'], ans: 0 },
        { q: 'Em FNAF 2, qual animatrônico só aparece na sala se a caixa de música zerar completamente?', opts: ['The Puppet (Marionette)', 'Withered Golden Freddy', 'Shadow Bonnie', 'RWQFSFASXC'], ans: 0 },
        { q: 'Qual é o valor exato do cheque que Mike Schmidt recebe ao completar a Noite 5 de FNAF 1?', opts: ['$120.00', '$100.50', '$150.00', '$87.00'], ans: 0 },
        { q: 'Em FNAF 3, qual minigame secreto tem o Shadow Bonnie atravessando vários cenários glitchados?', opts: ['RWQFSFASXC (Shadow Bonnie Minigame)', 'Stage01', 'Mangle\'s Quest', 'BB\'s Air Adventure'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 1 tem a mecânica de só avançar quando você NÃO está olhando para a câmera dele (e trava se você olhar qualquer câmera)?', opts: ['Foxy', 'Freddy', 'Bonnie', 'Chica'], ans: 0 },
        { q: 'Qual é o nome do grupo de animatrônicos baratos de FNAF 6 formado por Happy Frog, Mr. Hippo, Pigpatch, Nedd Bear e Orville Elephant?', opts: ['Mediocre Melodies', 'Rockstar Animatronics', 'Posh Pizzeria', 'Trash and the Gang'], ans: 0 },
        { q: 'Em Security Breach, qual upgrade do Monty permite destruir as grades fechadas do Pizzaplex?', opts: ['Garras do Monty (Monty\'s Claws)', 'Olhos da Roxy', 'Caixa de Voz da Chica', 'Passe Fazbear'], ans: 0 },
        { q: 'Em Security Breach, qual upgrade da Chica permite atordoar animatrônicos com ondas sonoras?', opts: ['Caixa de Voz da Chica (Chica\'s Voice Box)', 'Olhos da Roxy', 'Garras do Monty', 'Faz-Blaster'], ans: 0 },
        { q: 'Em Security Breach, qual upgrade da Roxy permite enxergar itens e segredos através das paredes?', opts: ['Olhos da Roxy (Roxy\'s Eyes)', 'Garras do Monty', 'Caixa de Voz da Chica', 'Faz-Cam'], ans: 0 },
        { q: 'Em FNAF 2, qual é o nome do guarda noturno que trabalha nas primeiras 6 noites antes de ser transferido para o turno do dia?', opts: ['Jeremy Fitzgerald', 'Fritz Smith', 'Mike Schmidt', 'William Afton'], ans: 0 },
        { q: 'Em FNAF 3, quantos sistemas diferentes podem dar erro (Error) e precisam ser reiniciados no painel esquerdo?', opts: ['Três (Áudio, Câmeras e Ventilação)', 'Dois (Luz e Portas)', 'Quatro (Áudio, Vídeo, Energia e Oxigênio)', 'Apenas a Ventilação'], ans: 0 },
        { q: 'O que acontece em FNAF 3 se a Ventilação ficar com erro por muito tempo sem você reiniciar?', opts: ['A sala pisca em vermelho e você começa a ver alucinações (múltiplos Springtraps)', 'A energia acaba na hora', 'A porta fecha sozinha', 'O áudio para de funcionar para sempre'], ans: 0 },
        { q: 'Em Sister Location, qual animatrônico você enfrenta na sala escura "Breaker Room" enquanto reinicia os sistemas de energia?', opts: ['Funtime Freddy (com Bon-Bon)', 'Ballora', 'Circus Baby', 'Ennard'], ans: 0 },
        { q: 'Como você atravessa a "Ballora Gallery" na Noite 2 de Sister Location sem ser atacado?', opts: ['Andando devagar e parando totalmente sempre que a música dela ficar alta', 'Correndo o mais rápido possível', 'Piscando a lanterna na cara dela', 'Usando a máscara do Freddy'], ans: 0 },
        { q: 'Em FNAF 4, o que acontece se você piscar a lanterna na cara do Nightmare Bonnie ou Nightmare Chica quando eles estão respirando bem na porta?', opts: ['Eles te dão jumpscare na hora', 'Eles fogem para o corredor', 'A porta fecha automaticamente', 'Nada acontece'], ans: 0 },
        { q: 'Qual é o nome da massa gigante de cabos e máscaras de animatrônicos antigos no subsolo de Security Breach?', opts: ['The Blob (Tangle)', 'Ennard', 'Molten Freddy', 'The Mimic'], ans: 0 },
        { q: 'Em FNAF 1, o que acontece se o Foxy bater na sua porta esquerda fechada?', opts: ['Ele drena uma porcentagem da sua energia (1% na 1ª vez, 6% na 2ª, 11% na 3ª...)', 'Ele quebra a porta', 'Ele entra pela ventilação', 'Nada é descontado'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 1 pode entrar na sua sala mesmo com as portas fechadas?', opts: ['Golden Freddy', 'Foxy', 'Chica', 'Bonnie'], ans: 0 },
        { q: 'Qual é o nome do cara descolado que fala no telefone nas Noites 1 e 2 de FNAF 3 antes de achar o Springtrap?', opts: ['Phone Dude', 'Phone Guy', 'Henry Emily', 'HandUnit'], ans: 0 },
        { q: 'Em FNAF 6, quais são os 4 animatrônicos salvos (Salvage) que você entrevista na sala escura entre as noites?', opts: ['Molten Freddy, Scraptrap, Scrap Baby e Lefty', 'Ennard, Springtrap, Baby e Puppet', 'Freddy, Bonnie, Chica e Foxy', 'Helpy, Happy Frog, Mr. Hippo e Pigpatch'], ans: 0 },
        { q: 'Qual animatrônico da Ultimate Custom Night conta histórias longas e filosóficas que não podem ser puladas quando te mata?', opts: ['Mr. Hippo', 'Nedd Bear', 'Orville Elephant', 'Phone Guy'], ans: 0 },
        { q: 'Em FNAF 2, qual é o nome da versão quebrada e sem rosto do coelho antigo?', opts: ['Withered Bonnie', 'Toy Bonnie', 'Shadow Bonnie', 'Springtrap'], ans: 0 },
        { q: 'Qual animatrônico de FNAF 2 entra na sua sala pela ventilação direita usando um babador escrito "LET\'S PARTY!"?', opts: ['Toy Chica', 'Withered Chica', 'Mangle', 'JJ'], ans: 0 },
        { q: 'Em FNAF Security Breach, qual arma de brinquedo atordoa animatrônicos ao acertar os olhos deles?', opts: ['Faz-Blaster', 'Faz-Cam', 'Monty Claws', 'Roxy Walkie'], ans: 0 },
        { q: 'Em FNAF Security Breach, qual item tira uma foto com flash forte que atordoa vários animatrônicos ao mesmo tempo?', opts: ['Faz-Cam', 'Faz-Blaster', 'Fazwatch', 'Security Badge'], ans: 0 },
        { q: 'Na DLC RUIN de Security Breach, qual item Cassie coloca no rosto para atravessar paredes digitais e ver o mundo virtual?', opts: ['Máscara de Segurança V.A.N.N.I.', 'Cabeça do Freddy', 'Óculos da Roxy', 'Capacete Fazbear'], ans: 0 },
        { q: 'Qual animatrônico destruído ajuda Cassie na DLC RUIN depois que ela reinicia o sistema dele no salão de beleza?', opts: ['Roxanne Wolf (Roxy)', 'Montgomery Gator', 'Glamrock Chica', 'Moon'], ans: 0 },
        { q: 'Em FNAF 1, qual é o único animatrônico que nunca vai até a sala "Backstage" (Câmera 5) ou "Supply Closet" (Câmera 3)?', opts: ['Chica e Freddy (só Bonnie vai nessas duas salas)', 'Bonnie', 'Foxy', 'Todos vão lá'], ans: 0 },
        { q: 'Qual é a cor dos olhos da Circus Baby ANTES de capturar Elizabeth Afton?', opts: ['Azuis (ficaram verdes depois da captura)', 'Verdes (ficaram azuis depois)', 'Vermelhos', 'Amarelos'], ans: 0 },
        { q: 'Qual o nome do restaurante onde ocorreu a "Mordida de 83"?', opts: ['Fredbear\'s Family Diner', 'Circus Baby\'s Pizza World', 'Fazbear\'s Fright', 'Chica\'s Party World'], ans: 0 },
        { q: 'Qual animatrônico deu a "Mordida de 83" no filho mais novo de William Afton?', opts: ['Fredbear', 'Springbonnie', 'Mangle', 'Foxy'], ans: 0 },
        { q: 'Em FNAF 4, quais pequenos ursos se acumulam na cama atrás de você e invocam o Nightmare Freddy se você não iluminá-los?', opts: ['Freddles', 'Plushtraps', 'Minireenas', 'Bidybabs'], ans: 0 },
        { q: 'Qual animatrônico aparece na Noite 5 de FNAF 4 substituindo todos os outros animatrônicos nas portas e no armário?', opts: ['Nightmare Fredbear', 'Nightmare', 'Plushtrap', 'Nightmare Foxy'], ans: 0 },
        { q: 'Em FNAF 2, qual animatrônico só aparece na Câmera 11 (Prize Corner) e no corredor se a caixa de música estiver acabando, antes de atacar?', opts: ['The Puppet', 'Toy Freddy', 'Withered Chica', 'Balloon Boy'], ans: 0 },
        { q: 'Qual jogo da franquia foi o primeiro lançado oficialmente em Realidade Virtual (VR)?', opts: ['Five Nights at Freddy\'s: Help Wanted', 'Security Breach', 'Special Delivery', 'Sister Location'], ans: 0 },
        { q: 'Qual é o nome do vilão coelho digital feito de tecido costurado que aparece em Help Wanted?', opts: ['Glitchtrap (Malhare)', 'Springtrap', 'Scraptrap', 'Plushtrap'], ans: 0 },
        { q: 'Qual é o nome verdadeiro de William Afton quando trabalha disfarçado como segurança no filme de FNAF?', opts: ['Steve Raglan', 'Dave Miller', 'Fritz Smith', 'Ralph'], ans: 0 },
        { q: 'Qual é o nome falso que William Afton usa no livro "The Silver Eyes" quando trabalha como guarda noturno do shopping abandonado?', opts: ['Dave Miller', 'Steve Raglan', 'Mike Schmidt', 'Henry'], ans: 0 }
    ],
    dificil: [
        { q: 'Em FNAF 3, qual é a sequência exata de números digitada nos azulejos da parede da sala para acessar o minigame Stage01?', opts: ['395248', '198783', '482953', '831987'], ans: 0 },
        { q: 'Qual é o nome completo do Shadow Bonnie nos arquivos oficiais de FNAF 2 e Ultimate Custom Night?', opts: ['RWQFSFASXC', 'XCSAFSFQWR', 'SHDWBNNIE', 'RXQFSFASXC'], ans: 0 },
        { q: 'Qual é o código secreto digitado na Custom Night de FNAF 1 (Freddy 1, Bonnie 9, Chica 8, Foxy 7) que ativa o jumpscare instantâneo do Golden Freddy?', opts: ['1-9-8-7', '1-9-8-3', '2-0-2-3', '1-9-9-3'], ans: 0 },
        { q: 'No livro oficial interativo "The Week Before" (2024), qual é o verdadeiro nome do Phone Guy?', opts: ['Ralph', 'Dennis', 'Jeremy', 'Arnold'], ans: 0 },
        { q: 'Nos livros "Tales from the Pizzaplex", qual é o nome do engenheiro que criou o endoesqueleto The Mimic?', opts: ['Edwin Murray', 'Henry Emily', 'Phineas Taggart', 'William Afton'], ans: 0 },
        { q: 'Qual era o nome do filho de Edwin Murray cuja morte gerou a agonia que infectou o programa The Mimic?', opts: ['David Murray', 'Evan Afton', 'Andrew', 'Jake McNally'], ans: 0 },
        { q: 'Qual jogo de FNAF da Steel Wool se passa em 1979 na fábrica Murray\'s Costume Manor?', opts: ['Five Nights at Freddy\'s: Secret of the Mimic', 'Into the Pit', 'Help Wanted 2', 'Security Breach: RUIN'], ans: 0 },
        { q: 'No conto "The Man in Room 1280" (Fazbear Frights), quem é o espírito vingativo que mantém William Afton vivo em coma no hospital?', opts: ['Andrew', 'Cassidy', 'Jake', 'Charlotte'], ans: 0 },
        { q: 'Quais são os dois espíritos que dividem o controle do endoesqueleto Stitchwraith nos epílogos de Fazbear Frights?', opts: ['Jake e Andrew', 'Cassidy e Evan', 'Charlie e Sammy', 'Gabriel e Fritz'], ans: 0 },
        { q: 'Qual cientista dos epílogos de Fazbear Frights estudava a energia emocional "Agony" e criou o Stitchwraith sem querer?', opts: ['Dr. Phineas Taggart', 'Dr. Talbert', 'Edwin Murray', 'Dr. Scrap'], ans: 0 },
        { q: 'Em FNAF World, qual personagem aparece no 4º nível de sub-túnel ("Glitch") pescando num lago vermelho e manda você "descansar sua alma"?', opts: ['Old Man Consequences', 'Animdude', 'Chipper\'s Revenge', 'Desk Man'], ans: 0 },
        { q: 'Na Ultimate Custom Night (UCN), o que acontece se você usar a Death Coin no Golden Freddy quando ele está com IA nível 1 e apenas ele ativo?', opts: ['Ativa o jumpscare secreto do Fredbear original', 'O jogo fecha instantaneamente', 'Libera o Old Man Consequences', 'A energia vai para 100%'], ans: 0 },
        { q: 'Na UCN, como você evita o jumpscare do Toy Freddy quando ele está jogando "Five Nights with Mr. Hugs" na câmera?', opts: ['Clicando nas câmeras do jogo dele e fechando a porta certa antes que Mr. Hugs o pegue', 'Usando a máscara de Freddy', 'Ligando o aquecedor (Heater)', 'Usando o Global Music Box'], ans: 0 },
        { q: 'Na UCN, qual ferramenta acalma o Lefty sem precisar gastar energia com o ar-condicionado?', opts: ['Global Music Box (Caixa de Música Global)', 'Power Generator', 'Silent Ventilation', 'Heater (Aquecedor)'], ans: 0 },
        { q: 'Em FNAF 6, qual é o código/documento citado por Henry Emily no discurso final antes de incendiar o labirinto?', opts: ['Parágrafo 4 (Paragraph 4) do contrato da Fazbear Entertainment', 'Arquivo Insanity Ending HRY223', 'Blueprint do S.C.U.P.', 'Relatório Afton Robotics'], ans: 0 },
        { q: 'No final secreto "Insanity Ending" de FNAF 6, qual arquivo de áudio de Henry é reproduzido no monitor?', opts: ['HRY223', 'Labyrinth_01', 'Paragraph_4', 'Cassette_End'], ans: 0 },
        { q: 'Qual é a sigla oficial da máquina Scooper nos blueprints secretos de Sister Location?', opts: ['S.C.U.P. (Scalable Creation of Ulterior Presence)', 'S.C.O.O.P. (System Core Extractor)', 'R.E.M.N.A.N.T. Injector', 'A.F.T.O.N. Disassembler'], ans: 0 },
        { q: 'Qual é o nome do sistema de segurança Coelho Azul que Cassie desativa nos nós de segurança da DLC RUIN?', opts: ['M.X.E.S.', 'V.A.N.N.Y.', 'G.L.I.T.C.H.', 'C.A.S.S.I.E.'], ans: 0 },
        { q: 'Em FNAF 1, qual é a chance aproximada (1 em X) de aparecer a tela rara sem olhos do Bonnie ao iniciar o jogo?', opts: ['1 em 1000', '1 em 10', '1 em 100', '1 em 10000'], ans: 0 },
        { q: 'Qual animatrônico secreto de FNAF 2 aparece raramente sob a mesa do guarda sem dar jumpscare, apenas bloqueando o botão da lanterna?', opts: ['JJ (JayJay)', 'Dee Dee', 'XOR', 'Paperpal Buddy'], ans: 0 },
        { q: 'Quais são os nomes exatos nas 6 lápides do final verdadeiro ("Lorekeeper Ending") de FNAF 6?', opts: ['Gabriel, Fritz, Susie, Jeremy, uma lápide coberta pela grama (Cassidy) e uma distante no morro (Charlie)', 'Mike, Jeremy, Fritz, Ralph, Henry e William', 'Evan, Elizabeth, Michael, Charlie, Sammy e Cassidy', 'Oswald, Greg, Sarah, Millie, Alec e Oscar'], ans: 0 },
        { q: 'Qual foi o jogo anterior de Scott Cawthon cujas críticas sobre seus personagens parecerem "animatrônicos assustadores" o inspiraram a criar FNAF?', opts: ['Chipper & Sons Lumber Co.', 'The Desolate Hope', 'There Is No Pause Button!', 'Pilgrim\'s Progress'], ans: 0 },
        { q: 'Em FNAF 4, quais são os três easter eggs médicos que aparecem raramente ao lado da cama quando você olha para trás?', opts: ['Um frasco de pílulas, um suporte de soro intravenoso e um vaso de flores', 'Uma seringa, um estetoscópio e uma radiografia', 'Uma máscara de oxigênio, um relógio e um ursinho', 'Um diário, uma lanterna quebrada e um curativo'], ans: 0 },
        { q: 'Qual é o nome do primeiro restaurante fundado por Henry Emily e William Afton antes da Freddy Fazbear\'s Pizza?', opts: ['Fredbear\'s Family Diner', 'Chica\'s Party World', 'Circus Baby\'s Pizza World', 'Jr\'s Bar'], ans: 0 },
        { q: 'No minigame "Midnight Motorist" de FNAF 6, qual é o nome do estabelecimento onde o carro roxo tenta entrar e é barrado pelo segurança verde?', opts: ['Jr\'s', 'Fredbear\'s', 'Sparky\'s', 'Fazbear Fright'], ans: 0 },
        { q: 'Na Private Room (Noite Secreta) de Sister Location, qual código digitado no teclado numérico exibe as câmeras do quarto de FNAF 4 nos monitores?', opts: ['1983', '1987', '1993', '1979'], ans: 0 },
        { q: 'Qual atriz/dubladora faz a voz oficial da Circus Baby e Scrap Baby nos jogos da franquia?', opts: ['Heather Masters', 'Kellen Goff', 'PJ Heywood', 'Amber Lee Connors'], ans: 0 },
        { q: 'Qual dublador faz a voz oficial de William Afton / Scraptrap e Michael Afton em Sister Location e FNAF 6?', opts: ['PJ Heywood', 'Kellen Goff', 'Matthew Curtis', 'Andy Field'], ans: 0 },
        { q: 'Qual dublador faz a voz de Funtime Freddy, Molten Freddy, Fredbear e Glamrock Freddy nos jogos?', opts: ['Kellen Goff', 'PJ Heywood', 'Scott Cawthon', 'Christopher McCullough'], ans: 0 },
        { q: 'Na UCN, qual animatrônico só aparece se a temperatura da sala atingir 100 graus ou mais, ou se você usar o Aquecedor (Heater)?', opts: ['Jack-O-Chica (e Orville/Mediocre Melodies são afetados pelo Heater)', 'Nightmarionne', 'El Chip', 'Music Man'], ans: 0 },
        { q: 'Em FNAF 2, qual é o nome dos dois bonecos de prato de papel (Paperpals) que ficam na parede da sala Party Room 4 e às vezes aparecem na sua sala?', opts: ['Paperpal Freddy, Paperpal Bonnie e Paperpal BB (Buddy)', 'Paper Chica e Paper Foxy', 'Paper Puppet e Paper Mangle', 'Paper Springtrap'], ans: 0 },
        { q: 'Qual é o nome do endoesqueleto sem olhos amarelos que aparece raramente na sala Funtime Auditorium de Sister Location?', opts: ['Yenndo', 'Lolbit', 'Electrobab', 'Bonnet'], ans: 0 },
        { q: 'Em Sister Location, como você desativa a cabeça do Lolbit quando ela aparece nos três monitores da sala?', opts: ['Digitando L-O-L no teclado (ou clicando nas teclas L-O-L)', 'Fechando as portas', 'Dando choque controlado', 'Piscando a lanterna'], ans: 0 },
        { q: 'No conto "Into the Pit" (Fazbear Frights), para qual ano a piscina de bolinhas transporta o garoto Oswald?', opts: ['1985', '1983', '1987', '1993'], ans: 0 },
        { q: 'No conto "Count the Ways" (Fazbear Frights), dentro de qual animatrônico gigante a jovem Millie fica presa?', opts: ['Funtime Freddy', 'Circus Baby', 'Ballora', 'Ennard'], ans: 0 },
        { q: 'No conto "To Be Beautiful" (Fazbear Frights), qual é o nome da animatrônica que substitui partes do corpo de Sarah por sucata usando um colar em forma de coração?', opts: ['Eleanor', 'Circus Baby', 'Ballora', 'Ella'], ans: 0 },
        { q: 'Qual é o nome da boneca mecânica construída por Henry Emily nos livros "The Silver Eyes" que representa a infância de Charlie?', opts: ['Ella', 'Baby', 'CharlieBot', 'Vanny'], ans: 0 },
        { q: 'Em FNAF 3, qual é a ordem exata das 5 músicas/minigames necessários para liberar o final bom "Happiest Day"?', opts: ['BB\'s Air Adventure, Mangle\'s Quest, Chica\'s Party, Stage01 e RWQFSFASXC (Shadow Bonnie)', 'Foxy Go Go Go, Save Them, Take Cake, Give Gifts e Midnight Motorist', 'Fruity Maze, Security Puppet, Midnight Motorist, Stage01 e BB', 'Plushtrap, Ballora, Ennard, Lefty e Old Man Consequences'], ans: 0 },
        { q: 'Qual é o número exato de animatrônicos selecionáveis no menu principal da Ultimate Custom Night (sem contar os secretos do Dee Dee)?', opts: ['50 animatrônicos', '40 animatrônicos', '56 animatrônicos', '60 animatrônicos'], ans: 0 },
        { q: 'Na UCN, qual é a pontuação máxima alcançada ao vencer o modo 50/20?', opts: ['10.000 pontos', '5.000 pontos', '20.000 pontos', '50.000 pontos'], ans: 0 },
        { q: 'Quem foi o primeiro jogador do mundo a vencer oficialmente o modo 50/20 da Ultimate Custom Night em agosto de 2018?', opts: ['Dawko', 'Markiplier', 'Razzbowski', 'DJ Sterf'], ans: 0 },
        { q: 'Em FNAF 1, qual é o nível máximo de IA que cada animatrônico pode ser configurado na Noite 7 (Custom Night)?', opts: ['20', '10', '50', '99'], ans: 0 },
        { q: 'Qual é o nome do animatrônico chefe final secreto do modo difícil de FNAF World (criado por Scott Cawthon para representar a si mesmo)?', opts: ['Animdude', 'Chipper\'s Revenge', 'Security', 'Chica\'s Magic Rainbow'], ans: 0 },
        { q: 'Em FNAF 1, qual câmera mostra a placa da Pirate Cove mudando de "Sorry! Out of Order" para "IT\'S ME" depois que o Foxy sai?', opts: ['Câmera 1C', 'Câmera 2A', 'Câmera 4B', 'Câmera 6'], ans: 0 },
        { q: 'Qual é o nome da fazenda/empresa de robótica fundada por William Afton para construir os animatrônicos Funtime?', opts: ['Afton Robotics, LLC', 'Fazbear Entertainment Inc.', 'Murray\'s Costume Manor', 'MCM Robotics'], ans: 0 },
        { q: 'Em FNAF 6, qual item do catálogo você precisa comprar e colocar no restaurante para desbloquear o minigame "Fruity Maze"?', opts: ['Fruity Maze Arcade', 'Midnight Motorist Arcade', 'Security Puppet', 'Egg Baby (Data Archive)'], ans: 0 },
        { q: 'Em FNAF 6, qual item do catálogo precisa ser comprado e ativado com o botão azul oculto para acessar o "Insanity Ending"?', opts: ['Egg Baby (Data Archive)', 'Lefty', 'Bucket Bob', 'Carnival Hoops'], ans: 0 },
        { q: 'Qual é o nome do animatrônico de FNAF 6 que custa $5 e tem risco 0, mas já vem com o Lefty escondido dentro dele se você o comprar?', opts: ['Lefty custa $5 (com risco 9) no catálogo do Rare Finds Auction', 'Helpy', 'Bucket Bob', 'Mr. Can-Do'], ans: 0 },
        { q: 'Em FNAF 2, qual é a única noite em que o Withered Golden Freddy fica ativo por padrão na campanha principal (antes da Custom Night)?', opts: ['Noite 6', 'Noite 3', 'Noite 4', 'Noite 5'], ans: 0 },
        { q: 'Qual é a data exata de lançamento do primeiro Five Nights at Freddy\'s na plataforma Desura/Steam em 2014?', opts: ['8 de agosto de 2014 (Desura) / 18 de agosto de 2014 (Steam)', '31 de outubro de 2014', '13 de novembro de 2014', '25 de dezembro de 2014'], ans: 0 },
        { q: 'Qual é o nome da empresa que comprou os direitos e relançou os jogos clássicos de FNAF para consoles (PS4, Xbox, Switch)?', opts: ['Clickteam', 'Steel Wool Studios', 'Illumix', 'Maximum Games'], ans: 0 },
        { q: 'Em FNAF Security Breach, qual é o nome do arquivo/CD retro secreto que revela as sessões de terapia da Vanessa e do Paciente 46?', opts: ['Retro CDs (16 CDs espalhados pelo Pizzaplex)', 'Faz-Tapes', 'HandUnit Logs', 'MXES Nodes'], ans: 0 },
        { q: 'Na DLC RUIN de Security Breach, quantos finais diferentes existem no total?', opts: ['3 finais (Elevador, Scooper/Mimic e Fredbear/Brazil Ending)', '1 final único', '5 finais', '2 finais'], ans: 0 },
        { q: 'No final "Brazil Ending" da DLC RUIN, o que Cassie vê quando coloca a máscara V.A.N.N.I. enquanto é perseguida pelo Mimic?', opts: ['Gregory, Vanessa e Helpi tomando sorvete num morro ensolarado (referência ao filme Brazil)', 'A pizzaria de FNAF 1 intacta', 'O Spirit of Cassidy', 'William Afton preso'], ans: 0 },
        { q: 'Em FNAF VR: Help Wanted, quantas fitas cassete (Tapes) da Tape Girl estão espalhadas pelo jogo para remontar a história do Glitchtrap?', opts: ['16 fitas', '8 fitas', '10 fitas', '20 fitas'], ans: 0 },
        { q: 'Qual é o nome do protagonista de FNAF VR: Help Wanted 2 (que é o pai da Cassie de RUIN segundo a lore)?', opts: ['Técnico da Fazbear (pai da Cassie, que vira o Mask Bot)', 'Jeremy', 'Gregory', 'Oswald'], ans: 0 },
        { q: 'Em FNAF 1, qual é o som estranho que toca durante a ligação da Noite 5 do Phone Guy?', opts: ['Um trecho distorcido e invertido de "Autobiography of a Yogi" lido por um robô', 'O grito do Golden Freddy', 'A risada do Freddy acelerada', 'O hino nacional ao contrário'], ans: 0 },
        { q: 'Qual é o nome completo do jogo oficial de FNAF que mistura RPG por turnos com os personagens fofinhos da franquia lançado em 2016?', opts: ['FNAF World', 'Freddy in Space 2', 'Fury\'s Rage', 'Ultimate Custom Night'], ans: 0 },
        { q: 'Em FNAF 3, qual Phantom aparece bloqueando sua visão com estática na sala após você vê-lo no fliperama da Câmera 07?', opts: ['Phantom Chica', 'Phantom Foxy', 'Phantom Freddy', 'Phantom Mangle'], ans: 0 },
        { q: 'Qual é o nome da animatrônica bailarina/boneca alta do livro "Tales from the Pizzaplex: Cleithrophobia" que prende pessoas dentro do próprio corpo?', opts: ['Ballora (na atração Ballora\'s Fitness & Flex)', 'Eleanor', 'Circus Baby', 'Mimic'], ans: 0 }
    ]
};

const CONFIG_MODOS = {
    facil:    { titulo: '🟢 FÁCIL',    gc: 50,  msgs: 20, qtd: 10, tempo: 240, conq: 'fnaf_facil' },
    normal:   { titulo: '🟡 NORMAL',   gc: 100, msgs: 40, qtd: 10, tempo: 270, conq: 'fnaf_normal' },
    dificil:  { titulo: '🔴 DIFÍCIL',  gc: 220, msgs: 70, qtd: 10, tempo: 300, conq: 'fnaf_dificil' },
    maratona: { titulo: '👑 MARATONA (15 PERGUNTAS)', gc: 300, msgs: 90, qtd: 15, tempo: 420, conq: 'fnaf_maratona' }
};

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
    let pool = modo === 'maratona'
        ? [...PERGUNTAS_FNAF.facil, ...PERGUNTAS_FNAF.normal, ...PERGUNTAS_FNAF.dificil]
        : [...(PERGUNTAS_FNAF[modo] || PERGUNTAS_FNAF.facil)];

    if (!historicoPerguntasFnaf.has(chatId)) historicoPerguntasFnaf.set(chatId, new Set());
    const usadas = historicoPerguntasFnaf.get(chatId);

    let disponiveis = pool.filter(item => !usadas.has(item.q));
    if (disponiveis.length < qtd) {
        usadas.clear();
        disponiveis = [...pool];
    }

    for (let i = disponiveis.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [disponiveis[i], disponiveis[j]] = [disponiveis[j], disponiveis[i]];
    }

    const escolhidas = disponiveis.slice(0, qtd);
    escolhidas.forEach(item => usadas.add(item.q));
    return escolhidas.map(embaralharAlternativas);
}

function formatarPerguntaAtual(p) {
    const qObj = p.perguntas[p.idx];
    const letras = ['A', 'B', 'C', 'D'];
    const linhasOpts = qObj.opts.map((op, i) => `*${letras[i]})* ${op}`).join('\n');
    const restSegs = Math.max(1, Math.ceil((p.expiraEm - Date.now()) / 1000));
    return [
        `🐻🔦 *QUIZ DE FNAF — ${p.cfg.titulo}* (${p.idx + 1}/${p.perguntas.length})`,
        `⏱️ _Tempo restante: ${restSegs}s_`,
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

    const vencedor = rankingJogadores[0];
    const db = lerEconomia();
    const uEco = garantirUsuarioEco(db, vencedor.id, vencedor.nome);
    uEco.coins += p.cfg.gc;
    uEco.totalGanho = (uEco.totalGanho || 0) + p.cfg.gc;
    salvarEconomia(db);

    try {
        const rk = deps.lerRanking();
        if (!rk.rankingsFechados && rk.grupoId) {
            if (!rk.usuarios[vencedor.id]) rk.usuarios[vencedor.id] = { id: vencedor.id, nome: vencedor.nome, mensagens: 0 };
            rk.usuarios[vencedor.id].mensagens += p.cfg.msgs;
            deps.salvarRanking(rk, true);
        }
    } catch (_) {}

    try {
        const c = deps.lerConquistas();
        if (deps.darConquista(c, vencedor.id, p.cfg.conq)) {
            deps.salvarConquistas(c, false);
            await deps.notificarNovasConquistas(chatId, vencedor.id, [p.cfg.conq]);
        }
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
            `🎁 *Prêmio:* *+${p.cfg.gc} GuriCoins* e *+${p.cfg.msgs} mensagens* no ranking!`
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
        if (p.idx >= p.perguntas.length) {
            await deps.enviarSeguro(chatId, { text: puloMsg });
            await finalizarQuizFnaf(chatId, deps, false);
            return true;
        }
        p.aguardandoProxima = true;
        await deps.enviarSeguro(chatId, { text: `${puloMsg}\n⏳ _Próxima pergunta em 3.5 segundos..._` });
        p.timerTransicao = setTimeout(async () => {
            const atual = partidasFnafAtivas.get(chatId);
            if (!atual) return;
            atual.aguardandoProxima = false;
            atual.respondidaAtual = false;
            await deps.enviarSeguro(chatId, { text: formatarPerguntaAtual(atual) }).catch(() => {});
        }, 3500);
        return true;
    }

    if (base === '!fnaf' || base === '!quizfnaf') {
        const arg = (partes[1] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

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

        if (!['facil', 'normal', 'dificil', 'maratona'].includes(arg)) {
            await deps.enviarSeguro(chatId, {
                text: [
                    '🐻🔦 *MINIGAME: QUIZ DE FNAF (180 PERGUNTAS!)* 🍕',
                    '━━━━━━━━━━━━━━━━━━━━━━',
                    '• Multiplayer livre: todo mundo responde com *!a*, *!b*, *!c* ou *!d*!',
                    '• *10 perguntas* por partida • Delay de 3.5s • Sem repetição!',
                    '',
                    '🎮 *Escolha o modo para começar:*',
                    '• *!fnaf facil* 🟢 — 10 perguntas • *+50 GC* + *+20 msgs*',
                    '• *!fnaf normal* 🟡 — 10 perguntas • *+100 GC* + *+40 msgs*',
                    '• *!fnaf dificil* 🔴 — 10 perguntas hardcore • *+220 GC* + *+70 msgs*',
                    '• *!fnaf maratona* 👑 — 15 perguntas mistas • *+300 GC* + *+90 msgs*'
                ].join('\n')
            });
            return true;
        }

        const cfg = CONFIG_MODOS[arg];
        const perguntas = sortearPerguntas(chatId, arg, cfg.qtd);
        const partida = {
            chatId,
            criadorId: participanteId,
            modo: arg,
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

            const acertouMsg = `✅ *CERTO!* @${participanteId.split('@')[0]} acertou (*${letras[idxResp]}) ${qAtual.opts[idxResp]}*)! (+1 ponto)`;

            p.idx += 1;
            if (p.idx >= p.perguntas.length) {
                await deps.enviarSeguro(chatId, { text: acertouMsg, mentions: [participanteId] });
                await finalizarQuizFnaf(chatId, deps, false);
                return true;
            }

            p.aguardandoProxima = true;
            await deps.enviarSeguro(chatId, {
                text: `${acertouMsg}\n⏳ _Próxima pergunta em 3.5 segundos..._`,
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
            }, 3500);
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
