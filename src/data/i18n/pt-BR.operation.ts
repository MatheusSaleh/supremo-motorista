// Textos da Operação Confiança Ilimitada (#83): prólogos, missões, escolhas, manchetes e finais.
// Tudo fictício. Roteiro e regras de conteúdo: docs/CAMPANHA-CONFIANCA.md. Estrutura: src/data/operation.ts.
//
// Por missão: title, body (abertura do dia), ask (a hora da escolha) e, por escolha, o botão, o resultado
// (.result) e a manchete do dia seguinte (.news). `falhou` é quando o tempo acaba.
import type { EvidenceId, FinalChoiceId, OPERATION_MISSIONS, OperationEndingId } from '../operation';
import type { EndingId } from '../campaign';

type Mission = (typeof OPERATION_MISSIONS)[number];
type MissionKeys = {
  [M in Mission as M['id']]:
    | `op.${M['id']}.${'title' | 'body' | 'ask'}`
    | `op.${M['id']}.${M['choices'][number]['id']}${'' | '.result' | '.news'}`
    | `op.${M['id']}.falhou.${'result' | 'news'}`;
}[Mission['id']];

type OperationKeys =
  | 'op.title'
  | `op.${'start' | 'day' | 'begin' | 'again' | 'next' | 'choose' | 'closeDay' | 'money' | 'suspicion' | 'evidence' | 'evidenceCount'}`
  | `op.prologue.${EndingId}`
  | MissionKeys
  | `op.evidence.${EvidenceId}`
  | `op.final.${'title' | 'body' | 'missing' | FinalChoiceId}`
  | `op.ending.${OperationEndingId}.${'title' | 'headline' | 'body'}`;

export const operationPtBR = {
  'op.title': 'Operação Confiança Ilimitada',
  'op.start': 'Voltar ao volante',
  'op.day': 'Operação Confiança Ilimitada · Dia {day} de {total}',
  'op.begin': 'Nova campanha: Operação Confiança Ilimitada',
  'op.again': 'Jogar a Operação Confiança Ilimitada de novo',
  'op.next': 'Continuar',
  'op.choose': 'Fim do expediente. O que você faz?',
  'op.closeDay': 'Fechar o dia',
  'op.money': 'Dinheiro: {value}',
  'op.suspicion': 'Suspeição: {value}',
  'op.evidence': 'Prova guardada: {name}',
  'op.evidenceCount': 'Provas no porta-luvas: {n} de {total}',

  // --- Prólogo: um para cada final da primeira campanha ---
  'op.prologue.exemplar':
    'Você durou três dias na cadeira de Chefe da Frota. No quarto, faltou motorista, faltou carro e sobrou ministro. Dona Neide, aposentada há 72 horas, já voltou "só para organizar a gaveta" e está no rádio: "Chefe que é chefe dirige, Josué. Desce."',
  'op.prologue.socio':
    'O Banco Confiança descobriu que consultor custa caro e emprestou você de volta ao Tribunal, "em cooperação técnica". Dona Neide confere seu crachá dos dois lados. "Voltou, é? O carro é o mesmo. O freio também. Já a minha confiança, essa está em análise."',
  'op.prologue.demitido':
    'O substituto "mais discreto" era tão discreto que ninguém mais o encontrou. Nem ele, nem o carro. Dona Neide liga no meio de uma corrida de aplicativo: "Josué, larga esse passageiro em lugar seguro e volta. Sua exoneração foi extraviada. Eu mesma extraviei."',

  // --- Dia 11 ---
  'op.bagagem.title': 'Bagagem de Mão',
  'op.bagagem.body':
    'O Banco Confiança lançou o "Confiança Ilimitada", um investimento que rende para sempre e só pede uma garantia: a sua. O Dr. Caixeta liga animado: "Josué, chegou uma malinha minha no aeroporto. Bagagem de mão, coisa leve. Leva dois carregadores."',
  'op.bagagem.ask':
    'A malinha pesa mais que o carro gostaria. A suspensão geme, o fecho cedeu e alguma coisa metálica chacoalha lá dentro. Ninguém está olhando. Por enquanto.',
  'op.bagagem.entregar': 'Entregar no banco sem perguntar',
  'op.bagagem.entregar.result': 'Quatro seguranças carregam a malinha. O Dr. Caixeta te paga e recomenda gelo nas costas. "Nas suas ou nas do carro?" "Nas duas."',
  'op.bagagem.entregar.news': 'Banco recebe bagagem de mão que precisou de guindaste; assessoria fala em "nécessaire"',
  'op.bagagem.devolver': 'Devolver ao guichê de achados e perdidos',
  'op.bagagem.devolver.result': 'O guichê exige a descrição do conteúdo. Você escreve "pesado". Está aceito, carimbado e fora do seu carro.',
  'op.bagagem.devolver.news': 'Mala sem dono trava esteira do aeroporto por quatro horas; dono alega que nunca viajou',
  'op.bagagem.abrir': 'Olhar o conteúdo e guardar uma peça',
  'op.bagagem.abrir.result': 'Carimbos. Centenas de carimbos de chumbo, todos iguais: "CONFERIDO". Você guarda um no porta-luvas e o carro agradece os três quilos a menos. No banco, ninguém conta. Ninguém confere.',
  'op.bagagem.abrir.news': 'Preço do chumbo sobe sem explicação; papelarias negam envolvimento',
  'op.bagagem.falhou.result': 'A mala perdeu a conexão com você. Seguiu sozinha na esteira e chegou ao banco antes do seu carro.',
  'op.bagagem.falhou.news': 'Mala dá doze voltas na esteira e é promovida a passageira frequente',

  // --- Dia 12 ---
  'op.versao.title': 'A Versão Definitiva',
  'op.versao.body':
    'Geraldo Protocolo, da Repartição Geral de Ofícios, precisa levar ao banco o relatório de garantias do Confiança Ilimitada. "É a versão final." O papel diz "final". A capa diz "final 2". O carimbo diz "agora vai". Ele ainda não terminou de corrigir.',
  'op.versao.ask':
    'Na quarta versão, sumiu um rodapé. Na primeira, ele dizia: "Garantia do investimento: a confiança do cliente. Não há outra." Geraldo olha para o teto. O teto também não viu nada.',
  'op.versao.limpa': 'Entregar a versão sem o rodapé',
  'op.versao.limpa.result': 'O banco adora o relatório: curto, bonito e sem nada escrito embaixo. Geraldo arquiva as outras versões no arquivo que faz barulho de triturador.',
  'op.versao.limpa.news': 'Relatório do Banco Confiança é elogiado pela diagramação; conteúdo segue em sigilo de oito páginas em branco',
  'op.versao.completa': 'Entregar a versão com o rodapé',
  'op.versao.completa.result': 'O banco devolve, você insiste, a recepção carimba por cansaço. O rodapé está protocolado, em fonte tamanho quatro. Mas está.',
  'op.versao.completa.news': 'Rodapé causa desconforto no setor bancário; leitores compram lupa',
  'op.versao.copia': 'Tirar cópia da primeira versão antes de entregar',
  'op.versao.copia.result': 'A copiadora pede senha, crachá e uma justificativa. Você escreve "saudade do rodapé". Funciona. A cópia vai para o porta-luvas, ao lado do pão de queijo.',
  'op.versao.copia.news': 'Repartição registra a primeira cópia tirada por alguém que leu o original',
  'op.versao.falhou.result': 'O protocolo fechou enquanto Geraldo trocava uma vírgula. O relatório foi por malote e a vírgula ficou com você.',
  'op.versao.falhou.news': 'Versão definitiva é substituída por versão definitivíssima',

  // --- Dia 13 ---
  'op.visualizacao.title': 'Visualização Única',
  'op.visualizacao.body':
    'O Dr. Caixeta aderiu à tecnologia: agora as instruções chegam por mensagem que some depois de lida. "Segurança total, Josué." O passageiro é o Ministro Euclides Embargo, que também gostaria de sumir depois de lido. "Se esquecer o caminho, pergunta no rádio", avisa Dona Neide. "O rádio não some. Eu também não."',
  'op.visualizacao.ask':
    'Última parada. Chega mais uma mensagem: "Apague esta conversa, apague o trajeto e, se possível, apague a terça-feira." O Ministro Euclides, abaixado no banco, sussurra que terça-feira ele nem existiu.',
  'op.visualizacao.apagar': 'Apagar tudo',
  'op.visualizacao.apagar.result': 'Conversa apagada, trajeto apagado. O pagamento, curiosamente, aparece duas vezes. O Ministro Euclides se despede sem dizer que esteve ali.',
  'op.visualizacao.apagar.news': 'Ministro discreto não é visto em três lugares ao mesmo tempo',
  'op.visualizacao.escrito': 'Pedir a ordem por escrito',
  'op.visualizacao.escrito.result': '"Por escrito?!" O Dr. Caixeta digita por quatro minutos, para, digita de novo e sai da conversa. O Ministro Euclides paga a corrida em moedas, para não deixar rastro.',
  'op.visualizacao.escrito.news': 'Banqueiro fica quarenta minutos "digitando…" e bolsa imaginária oscila',
  'op.visualizacao.falhou.result': 'Você se perdeu, a mensagem sumiu e o ministro também. Ele voltou para casa a pé e considerou a corrida um sucesso.',
  'op.visualizacao.falhou.news': 'Carro oficial é visto dando voltas; frota explica que "era o caminho"',

  // --- Dia 14 ---
  'op.descanso.title': 'Descanso Institucional',
  'op.descanso.body':
    'Celso Seminário organizou o Primeiro Seminário de Austeridade, no Resort Imparcialidade, com vista para o lago e bufê de lagosta metafórica. Os ministros Tibúrcio e Clotilde vão palestrar sobre cortar gastos. Antes, precisam parar para comprar protetor solar, chinelo e um segundo chinelo.',
  'op.descanso.ask':
    'Na porta do resort, Celso conta os convidados. Falta um palestrante. "Josué, você tem opinião sobre austeridade? Tem cachê." A programação impressa, na sua mão, traz no verso: "Patrocínio integral: Banco Confiança."',
  'op.descanso.palestrar': 'Subir ao palco e receber o cachê',
  'op.descanso.palestrar.result': 'Você diz: "Gasolina está cara." É aplaudido de pé e chamado de "voz técnica". O cachê sai de um envelope com a logo do banco.',
  'op.descanso.palestrar.news': 'Motorista emociona plateia de seminário ao afirmar que gasolina está cara',
  'op.descanso.dirigir': 'Agradecer e esperar no carro',
  'op.descanso.dirigir.result': 'Você almoça o pão de queijo de casa enquanto, lá dentro, aprovam por unanimidade o corte do cafezinho dos outros. Pelo menos a corrida foi paga.',
  'op.descanso.dirigir.news': 'Seminário de austeridade termina com pedido de mais dois dias de austeridade',
  'op.descanso.guardar': 'Guardar a programação com o patrocínio',
  'op.descanso.guardar.result': 'Celso tenta recolher os folhetos "por sustentabilidade". O seu já está embaixo do tapete do carro, sustentando a verdade e uma mancha de café.',
  'op.descanso.guardar.news': 'Folhetos de seminário são recolhidos com mais pressa que o lixo',
  'op.descanso.falhou.result': 'Os ministros chegaram depois do encerramento e palestraram para os garçons. Celso achou a plateia "qualificada".',
  'op.descanso.falhou.news': 'Palestra sobre pontualidade começa com três horas de atraso',

  // --- Dia 15 ---
  'op.cafe.title': 'Café Institucional',
  'op.cafe.body':
    'Augusto Mandato, líder de uma bancada de um homem só, quer ir ao clube "tomar um café sozinho". A Ministra Dulce Liminar quer ir ao mesmo clube, no mesmo horário, também sozinha. Os dois pedem que você não comente com o outro. Os dois estão no mesmo carro.',
  'op.cafe.ask':
    'Na mesa do clube, os dois sozinhos conversam há uma hora. Na saída, uma repórter da Gazeta da Tesourinha se aproxima: "O senhor viu alguém se encontrar aqui?" No balcão, a comanda da mesa diz: "Cliente: Banco Confiança."',
  'op.cafe.calar': 'Dizer que não viu ninguém',
  'op.cafe.calar.result': '"Vi duas pessoas sozinhas." A repórter anota, risca e vai embora. Augusto Mandato deixa uma gorjeta e diz que nunca te viu. Você agradece a ninguém.',
  'op.cafe.calar.news': 'Duas autoridades tomam café sozinhas na mesma mesa; coincidência será investigada por elas',
  'op.cafe.contar': 'Contar o que viu',
  'op.cafe.contar.result': 'Você conta: dois passageiros, uma mesa, um bolo de fubá. A Ministra Dulce fica furiosa, mas só com o bolo, que constava como reunião.',
  'op.cafe.contar.news': 'Encontro é confirmado; participantes divergem sobre quem estava lá',
  'op.cafe.comanda': 'Pegar a comanda da mesa',
  'op.cafe.comanda.result': 'Dois cafés, um bolo, dezessete "consultorias". A comanda vai para o porta-luvas, com uma marca de fubá que servirá de autenticação.',
  'op.cafe.comanda.news': 'Clube procura comanda desaparecida e aceita devolução anônima, sem fubá',
  'op.cafe.falhou.result': 'Chegaram com o clube fechado e tomaram café na portaria, de pé, um de costas para o outro. Tecnicamente, sozinhos.',
  'op.cafe.falhou.news': 'Porteiro de clube diz ter servido "dois cafés e nenhuma pessoa"',

  // --- Dia 16 ---
  'op.cadeira.title': 'A Cadeira Ambulante',
  'op.cadeira.body':
    'Uma ordem manda levar a cadeira da presidência para o depósito. Outra, de cinco minutos depois, manda trazer de volta. As duas têm a mesma assinatura. "A cadeira só muda de destino três vezes", garante Dona Neide. "Na quarta ela pede aposentadoria. Eu conheço esse processo."',
  'op.cadeira.ask':
    'No último solavanco, um envelope se solta de baixo do assento. Dentro, uma chave dourada e uma etiqueta: "Cofre do Confiança Ilimitada. Não conferir." O celular toca. É o Dr. Caixeta, e ele não perguntou da cadeira.',
  'op.cadeira.caixeta': 'Entregar a chave ao Dr. Caixeta',
  'op.cadeira.caixeta.result': '"Que chave?", pergunta ele, já com a mão estendida. A cadeira chega ao gabinete. Vazia, como o Dr. Caixeta gosta das explicações.',
  'op.cadeira.caixeta.news': 'Cadeira da presidência percorre mais quilômetros que a presidência',
  'op.cadeira.lugar': 'Colar o envelope de volta e não se meter',
  'op.cadeira.lugar.result': 'Fita adesiva nova, consciência usada. Quem sentar ali vai achar a cadeira um pouco desconfortável. Você também.',
  'op.cadeira.lugar.news': 'Ministra se queixa de cadeira que "parece esconder alguma coisa"',
  'op.cadeira.recibo': 'Entregar ao patrimônio e pedir recibo e cópia',
  'op.cadeira.recibo.result': 'O patrimônio não sabe o que fazer com uma chave sem porta e te devolve a cópia, com recibo em três vias. Você nunca imaginou que ia gostar tanto de três vias.',
  'op.cadeira.recibo.news': 'Patrimônio registra chave dourada na categoria "móveis e utensílios suspeitos"',
  'op.cadeira.falhou.result': 'O expediente acabou com a cadeira no banco de trás. Ela passou a noite na garagem, de cinto.',
  'op.cadeira.falhou.news': 'Cadeira oficial falta à sessão e tem o ponto cortado',

  // --- Dia 17 ---
  'op.etica.title': 'Ética Opcional',
  'op.etica.body':
    'O Hotel Ipê Azul recebe o Primeiro Congresso de Boas Intenções. Prudêncio Ponderado, da Procuradoria da Prudência, vai ler o novo código de ética, assim que decidir se é prudente. O credenciamento exige um formulário azul preenchido em caneta preta e um formulário preto que só aceita caneta azul.',
  'op.etica.ask':
    'Falta a sua assinatura no termo de adesão. O artigo 1º diz: "A ética é obrigatória." A emenda, grampeada atrás, diz: "Exceto para quem trabalha com confiança." Prudêncio pondera em voz alta. Há quarenta minutos.',
  'op.etica.assinar': 'Assinar sem ler e pegar a diária',
  'op.etica.assinar.result': 'Você ganha crachá, diária e um certificado de "Ético Nível Prata". O nível ouro é para quem não perguntou o que era o prata.',
  'op.etica.assinar.news': 'Código de ética é aprovado com ressalvas de quem não o leu',
  'op.etica.ler': 'Pedir para ler antes de assinar',
  'op.etica.ler.result': 'Silêncio no salão. Ninguém tinha pedido isso antes. Prudêncio, comovido, conclui a primeira ponderação da carreira: "É… justo."',
  'op.etica.ler.news': 'Participante lê documento em congresso e provoca atraso histórico',
  'op.etica.emenda': 'Destacar a emenda e guardar',
  'op.etica.emenda.result': 'O grampo sai sem barulho. O código fica mais leve e o seu porta-luvas, mais pesado. Prudêncio viu tudo e está ponderando se viu.',
  'op.etica.emenda.news': 'Código de ética perde emenda; organizadores dizem que "ninguém sentiu falta"',
  'op.etica.falhou.result': 'O credenciamento encerrou enquanto você procurava uma caneta. A ética ficou para a próxima edição.',
  'op.etica.falhou.news': 'Congresso termina sem quórum para definir o que é quórum',

  // --- Dia 18 ---
  'op.recesso.title': 'Depois do Recesso',
  'op.recesso.body':
    'Ernesto Evidência, do Departamento de Averiguações, passou meses juntando papel sobre o Confiança Ilimitada. O prazo vence hoje. Hoje, claro, é recesso. As repartições fecharam e o protocolo de plantão funciona numa barraca de pastel da feira, "em caráter provisório desde sempre".',
  'op.recesso.ask':
    'A pasteleira segura o carimbo com a mão limpa. O celular vibra: "Josué, trânsito horrível hoje, não? Seria uma pena se você só chegasse amanhã. Uma pena muito bem paga." Ernesto olha o relógio. O relógio também está de recesso.',
  'op.recesso.vencer': 'Pegar trânsito e deixar o prazo vencer',
  'op.recesso.vencer.result': 'Você dá uma volta na feira. E outra. Quando chega, o carimbo já virou descanso de panela. Ernesto não reclama: arquiva você na memória.',
  'op.recesso.vencer.news': 'Prazo vence por falta de prazo; investigador estuda recorrer ao calendário',
  'op.recesso.protocolar': 'Protocolar no balcão do pastel',
  'op.recesso.protocolar.result': 'Carimbado às 17h59, com data, hora e um pouco de recheio. Ernesto lê o comprovante três vezes e te oferece metade de um de queijo. É o maior elogio que ele já fez.',
  'op.recesso.protocolar.news': 'Investigação é protocolada em barraca de feira; papel chega com nota de recheio',
  'op.recesso.falhou.result': 'A barraca fechou. Ernesto protocolou por debaixo da porta, e a porta ainda não respondeu.',
  'op.recesso.falhou.news': 'Protocolo de plantão entra em recesso do recesso',

  // --- Dia 19 ---
  'op.crise.title': 'A Crise do Banco Confiança',
  'op.crise.body':
    'Alguém perguntou em voz alta onde estava o dinheiro. Em duas horas, a fila do Banco Confiança dobrou a esquina e abriu filial. A Cooperativa do Cafezinho se ofereceu para comprar o banco, em doze vezes. Dona Neide está quieta no rádio. As economias dela estão lá dentro.',
  'op.crise.ask':
    'Todos ligam ao mesmo tempo. O Dr. Caixeta quer ir ao aeroporto "ver uns aviões". Dona Neide está presa em casa, e o caixa fecha em minutos. E, na garagem do banco, há uma porta com uma fechadura dourada.',
  'op.crise.fuga': 'Levar o Dr. Caixeta ao aeroporto',
  'op.crise.fuga.result': 'Ele paga em dinheiro, à vista, pela primeira vez na vida. No embarque, descobre que o voo é da Cooperativa do Cafezinho e volta no banco de trás.',
  'op.crise.fuga.news': 'Banqueiro tenta viajar a trabalho e descobre que não trabalha com isso',
  'op.crise.neide': 'Levar Dona Neide ao banco antes de fechar',
  'op.crise.neide.result': 'Dona Neide fura a fila com três senhas de 1987, todas válidas. Sai com o dinheiro, o troco e a caneta do gerente. "Josué, a sua confiança eu aceito sem garantia."',
  'op.crise.neide.news': 'Aposentada saca tudo, confere nota por nota e pede recibo do recibo',
  'op.crise.cofre': 'Abrir o cofre com a chave dourada, ao lado da Gazeta',
  'op.crise.cofre.result': 'A chave gira. O cofre tem três andares, ar-condicionado e uma plaquinha: "Confiança é um sentimento." Mais nada. A repórter fotografa o nada de vários ângulos.',
  'op.crise.cofre.news': 'EXCLUSIVO: cofre do Banco Confiança está cheio de espaço',
  'op.crise.falhou.result': 'Você ficou preso na fila, que agora tem fila própria. Dona Neide foi de ônibus e chegou antes. O Dr. Caixeta sumiu e reapareceu num comunicado.',
  'op.crise.falhou.news': 'Fila de banco ganha semáforo, ambulante e associação de moradores',

  // --- Provas ---
  'op.evidence.carimbo': 'Carimbo de chumbo "CONFERIDO"',
  'op.evidence.rodape': 'Cópia do relatório com o rodapé',
  'op.evidence.programacao': 'Programação do seminário com o patrocínio',
  'op.evidence.comanda': 'Comanda do clube em nome do banco',
  'op.evidence.chave': 'Cópia da chave dourada, com recibo',
  'op.evidence.emenda': 'Emenda do código de ética',
  'op.evidence.cofre': 'Foto do cofre vazio',

  // --- Dia 20 ---
  'op.final.title': 'Confiança Ilimitada',
  'op.final.body':
    'Último dia. A Cooperativa do Cafezinho assina a compra do banco às seis. Até lá, tudo o que ninguém contou deixa de existir. Dona Neide te entrega as chaves sem dizer nada, o que nela é um discurso. "Hoje não tem chamado, Josué. Hoje você escolhe para onde vai."',
  'op.final.missing': 'Para denunciar, faltam provas: você tem {n} e precisa de {need}.',
  'op.final.denunciar': 'Levar as provas ao Jornal do Eixo e à Corregedoria',
  'op.final.assinar': 'Aceitar a diretoria que o Dr. Caixeta ofereceu',
  'op.final.expediente': 'Cumprir o expediente e ir para casa',

  'op.ending.integridade.title': 'Freio de Mão Puxado',
  'op.ending.integridade.headline': 'Motorista recusa cargo, cachê e malinha; carro oficial passa na vistoria',
  'op.ending.integridade.body':
    'Você não derrubou ninguém e ninguém te comprou. A Cooperativa do Cafezinho assume o banco e troca a garantia por algo sólido: café. O Dr. Caixeta vira garoto-propaganda da máquina. Dona Neide pendura na garagem uma placa, "Aqui se confere", e te deixa bater o primeiro carimbo.',
  'op.ending.cumplicidade.title': 'Sócio Fundador do Nada',
  'op.ending.cumplicidade.headline': 'Ex-motorista assume Diretoria de Confiança; cargo não tem mesa, sala nem banco',
  'op.ending.cumplicidade.body':
    'O Dr. Caixeta cumpre a palavra e te faz diretor. A Cooperativa do Cafezinho também cumpre a dela e fica com o prédio, as cadeiras e o cafezinho. Sobram para você o crachá, o silêncio e uma malinha para carregar. No rádio do carro, a voz de Dona Neide chama outro motorista.',
  'op.ending.denuncia.title': 'Tudo Conferido',
  'op.ending.denuncia.headline': 'Porta-luvas de carro oficial derruba o Confiança Ilimitada',
  'op.ending.denuncia.body':
    'Você esvazia o porta-luvas na mesa da redação, uma prova de cada vez, e a última cai com um pedaço de pão de queijo. Ernesto Evidência chora em três vias. A compra é suspensa, os clientes são chamados pelo nome e o Dr. Caixeta declara que "não conhece esse rapaz". Desta vez, é você quem não faz questão.',
  'op.ending.demissao.title': 'Exonerado, com Carimbo',
  'op.ending.demissao.headline': 'Frota dispensa motorista e pede que ele traga o próprio formulário',
  'op.ending.demissao.body':
    'Advertências ou escândalos demais. A Corregedoria nem marca conversa: manda mensagem de visualização única. Você vai dirigir para um aplicativo e a primeira passageira é Dona Neide. "Cinco estrelas", diz ela na chegada. "Já o papel da exoneração, esse eu não consegui extraviar."',
} as const satisfies Record<OperationKeys, string>;
