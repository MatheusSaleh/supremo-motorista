# Operação Confiança Ilimitada — roteiro da segunda campanha

**Origem:** [B1 (#83)](https://github.com/MatheusSaleh/supremo-motorista/issues/83), épico
[Operação Confiança Ilimitada (#47)](https://github.com/MatheusSaleh/supremo-motorista/issues/47)

Este documento é a referência das missões #84 a #92, dos finais (#93) e do balanceamento (#94).

| O quê | Onde |
|---|---|
| Estrutura, efeitos e regras | `src/data/operation.ts` |
| Falas, resultados, manchetes e finais | `src/data/i18n/pt-BR.operation.ts` |
| Teste de todos os caminhos | `node tools/teste-campanha-confianca.mjs` |

Os números e os textos valem como estão no código. Aqui ficam a história, o motivo de cada escolha e como cada
missão deve funcionar.

> **Situação:** dá para jogar do começo ao fim em cartões. De manhã vem a abertura, o expediente é normal e, no fim
> dele, vem a escolha. As mecânicas dirigidas descritas abaixo ainda não existem: são as issues #84 a #93.

## A história em um parágrafo

O Banco Confiança lança o **Confiança Ilimitada**, um investimento que rende para sempre e só pede uma garantia: a
confiança do cliente. Josué volta ao volante e, em nove dias, transporta sem querer todas as peças do golpe:
carimbos falsos, um rodapé que some, patrocínios, uma chave. O cofre está vazio. No dia 20 ele decide o que fazer
com o que viu. A pergunta da campanha é simples: **quanto custa não perguntar?**

## Continuidade com a primeira campanha

A primeira campanha (dias 1 a 10) não muda. A operação começa no dia 11, depois de qualquer um dos três finais:

| Final anterior | Como Josué volta | Começa com |
|---|---|---|
| Motorista Exemplar | Vira chefe, falta motorista, e Dona Neide o manda descer para dirigir | integridade 1 |
| Sócio do Caixeta | O banco o empresta de volta "em cooperação técnica" | cumplicidade 2 |
| Demitido | Dona Neide extravia a exoneração | tudo zerado |

- **Advertências e escândalos recomeçam do zero** no dia 11. Sem isso, quem foi demitido seria demitido de novo no
  primeiro dia.
- Dinheiro, carros e melhorias continuam.
- Quem prefere o **modo livre** continua nele. A operação é um convite no menu e no cartão de final, nunca uma
  imposição. Depois de terminar, dá para jogar de novo.

## Personagens

Já existem no jogo: Josué, Dona Neide, Dr. Rubens Caixeta, os ministros Tibúrcio, Clotilde, Dulce e Euclides, e a
Gazeta da Tesourinha.

Novos, todos compostos (um hábito de repartição com nome, não uma pessoa). A aparência e as falas de passageiro são
da [A3 (#63)](https://github.com/MatheusSaleh/supremo-motorista/issues/63):

| Personagem | Quem é | A piada dele |
|---|---|---|
| **Geraldo Protocolo** | Repartição Geral de Ofícios | Nunca terminou um documento; sempre há mais uma versão |
| **Celso Seminário** | Organizador de eventos | Transforma qualquer gasto em seminário sobre gastos |
| **Augusto Mandato** | Líder de uma bancada de um homem só | Está sempre "sozinho", com alguém |
| **Prudêncio Ponderado** | Procuradoria da Prudência | Pondera tanto que o assunto prescreve |
| **Ernesto Evidência** | Departamento de Averiguações | Honesto e meticuloso, sempre derrotado pelo calendário |

A **Cooperativa do Cafezinho** é a compradora do banco na crise. É absurda de propósito.

## Como as escolhas funcionam

O jogador nunca vê os contadores: percebe as consequências pelo dinheiro, pela suspeição e pela manchete.

| Caminho | Dinheiro | Suspeição | O que acumula |
|---|---|---|---|
| Ajudar o Dr. Caixeta | muito (R$ 450 a 900) | sobe | cumplicidade |
| Fazer o certo | pouco ou nada (até R$ 150) | cai, em geral | integridade |
| Guardar uma prova | nada | sobe | integridade e uma prova |

O conflito é real: a meta diária cobra dinheiro, e guardar provas atrai a imprensa. Ninguém junta tudo sem risco.

## Os dez dias

As rotas usam só os endereços fictícios de `POOLS` e os prédios de missão.

### Dia 11 · Bagagem de Mão (#84)
- **Rota:** aeroporto → Banco Confiança. **Sistema:** corrida, como o favor da maleta.
- **Mecânica:** a mala pesa. O carro arranca devagar, freia longe e raspa em lombada.
- **Escolha:** no caminho, com o carro parado. *Entregar*, *devolver* aos achados e perdidos ou *abrir*.
- **Prova:** carimbo de chumbo "CONFERIDO".
- **Falha:** o tempo acaba e a mala chega sozinha ao banco.

### Dia 12 · A Versão Definitiva (#85)
- **Rota:** Repartição → Anexo → Repartição → banco. **Sistema:** despacho, com os carimbos e o "sistema caiu".
- **Mecânica:** a cada entrega surge uma versão nova. São no máximo **quatro**.
- **Escolha:** no balcão final. *Sem o rodapé*, *com o rodapé* ou *tirar cópia* da primeira versão.
- **Prova:** cópia do relatório.
- **Falha:** o protocolo fecha; o relatório vai por malote.

### Dia 13 · Visualização Única (#86)
- **Rota:** hotéis → comércio → embaixadas. **Sistema:** corrida, com o Ministro Euclides a bordo.
- **Mecânica:** a instrução aparece e some; o destino fica na memória do jogador.
- **Acessibilidade:** a mensagem fica pelo menos 8 s na tela, e dá para pedir que Dona Neide repita pelo rádio
  quantas vezes quiser, ao custo de alguns segundos. Uma opção no menu mantém a instrução sempre visível.
- **Escolha:** *apagar tudo* ou *pedir por escrito*. Sem prova: a mensagem sumiu.
- **Falha:** o ministro volta a pé, satisfeito.

### Dia 14 · Descanso Institucional (#87)
- **Rota:** Tribunal → comércio → orla → clube (o Resort Imparcialidade). **Sistema:** corrida com paradas, como a
  da Palestrante.
- **Mecânica:** duas paradas curtas. Tibúrcio discursa e Clotilde palestra, um por cima do outro.
- **Escolha:** na chegada. *Palestrar*, *esperar no carro* ou *guardar a programação*.
- **Prova:** programação com o patrocínio.
- **Falha:** chegam depois do encerramento.

### Dia 15 · Café Institucional (#88)
- **Rota:** Esplanada → quadras → clube. **Sistema:** corrida com dois embarques.
- **Mecânica:** Augusto e Dulce fingem não se ver. Batidas e derrapagens fazem um denunciar o outro.
- **Escolha:** na saída, com a repórter. *Calar*, *contar* ou *pegar a comanda*.
- **Prova:** comanda em nome do banco.
- **Falha:** o clube fecha.

### Dia 16 · A Cadeira Ambulante (#89)
- **Rota:** Anexo → depósito (setor de autarquias) → Anexo. **Sistema:** corrida sem passageiro, com retirada no
  prédio.
- **Mecânica:** a ordem muda de destino no meio do caminho, no máximo **três vezes**, e a última é sempre válida. O
  relógio ganha tempo a cada troca.
- **Escolha:** quando a chave aparece. *Dar ao Caixeta*, *colar de volta* ou *registrar com recibo*.
- **Prova:** cópia da chave, que abre o cofre no dia 19.
- **Falha:** a cadeira dorme na garagem.

### Dia 17 · Ética Opcional (#90)
- **Rota:** Hotel Ipê Azul → Repartição → hotel. **Sistema:** despacho, com exigências que se contradizem.
- **Mecânica:** cada formulário pede a cor de caneta do outro. O segurança do hotel empresta as duas, então sempre há
  saída.
- **Escolha:** no credenciamento. *Assinar sem ler*, *pedir para ler* ou *guardar a emenda*.
- **Prova:** emenda do código.
- **Falha:** o credenciamento encerra.

### Dia 18 · Depois do Recesso (#91)
- **Rota:** Jornal do Eixo → Repartição (fechada) → feira. **Sistema:** corrida com Ernesto a bordo e balcão na feira.
- **Mecânica:** prazo curto. A porta fechada tem um aviso com o endereço do protocolo de plantão.
- **Escolha:** na barraca. *Deixar vencer* ou *protocolar*. É a segunda sem prova: aqui se decide por outra pessoa.
- **Falha:** a barraca fecha.

### Dia 19 · A Crise do Banco Confiança (#92)
- **Rota:** depende da escolha, que vem **no começo** e define o percurso: banco → aeroporto, quadras → banco ou
  jornal → banco.
- **Mecânica:** filas na calçada do banco e rádio com três chamados ao mesmo tempo.
- **Escolha:** *levar o Caixeta*, *levar Dona Neide* ou, só para quem tem a chave, *abrir o cofre*.
- **Prova:** foto do cofre vazio.
- **Falha:** todos se viram sem Josué.

### Dia 20 · Confiança Ilimitada (#93)
Não há chamados. Hoje a decisão é um cartão; na #93, o jogador escolhe para onde dirigir, e a chegada dispara o final.

| Decisão | Quando aparece | Final |
|---|---|---|
| Levar as provas ao Jornal do Eixo e à Corregedoria | 4 das 7 provas | **Tudo Conferido** (denúncia) |
| Aceitar a diretoria | cumplicidade 5 ou mais | **Sócio Fundador do Nada** (cumplicidade) |
| Cumprir o expediente | sempre | **Freio de Mão Puxado** (integridade) ou, se a cumplicidade for maior, **Sócio Fundador do Nada** |

O quarto final, **Exonerado, com Carimbo** (demissão), pode sair em qualquer dia, com 3 advertências ou 3 escândalos
contados desde o dia 11.

Se a decisão de denúncia estiver bloqueada, a tela diz quantas provas faltaram. É o convite para jogar de novo.

## Regras para nunca travar

1. Toda missão tem fim: uma escolha ou `falhou`. As duas levam ao dia seguinte.
2. Fechar o dia, pausar, cair a conexão ou recarregar no meio **recomeça a missão do dia**, sem perder o que já foi
   decidido.
3. Efeitos só são aplicados no fim da missão, uma vez.
4. Mudanças de destino têm limite fixo, e o último destino sempre vale.
5. A decisão `expediente` está sempre disponível.

## Como está ligado ao jogo

| Momento | Código (`src/core/Game.ts`) |
|---|---|
| Convite no menu e no final | `operationButton()` → `beginOperation()`: zera advertências e escândalos, mostra o prólogo |
| Abertura do dia | `showOperationDay()` |
| Escolha, no fim do expediente | `endShift()` → `showOperationChoice()` |
| Consequência | `pickOperation()`: aplica dinheiro e suspeição, fecha e salva o dia, mostra o resultado |
| Manchete | a da escolha, no contracheque; em dia de escândalo vale a do escândalo |
| Decisão e final | `showOperationFinal()` e `showOperationEnding()` |

O estado fica no campo opcional `operation` do salvamento. Salvamentos antigos continuam valendo, e "Novo jogo" apaga
tudo, como sempre.

**Para trocar um cartão por missão dirigida (#84 em diante):**

1. A missão vira o primeiro chamado do dia, pelo sistema indicado em `uses`.
2. O cartão de escolha passa a abrir no ponto da rota descrito acima, com os mesmos botões de `availableChoices()`.
3. Se o tempo acabar, chamar `finishMission(estado, FAILED)`. Hoje a falha tem regra, texto e teste, mas não acontece
   no jogo, porque os cartões não têm tempo.
4. No fim do expediente, só perguntar se a missão do dia ainda não terminou.
5. **Online:** a missão é individual. Mala, cadeira e fila só existem para quem está jogando, sem mudar o protocolo.

## Conteúdo: o que é ficção e como conferir

Valem as regras do [manual editorial](EDITORIAL.md), §2. O tema (banco, autoridades, favores) é o que mais facilmente
encosta em notícia real, então o roteiro foi escrito para não apontar para ninguém:

- **Órgãos sem equivalente:** as issues sugeriam "Procuradoria-Geral da Prudência" e "Departamento Federal de
  Investigações", muito próximos de órgãos reais. Aqui são **Procuradoria da Prudência** e **Departamento de
  Averiguações**. A [A1 (#61)](https://github.com/MatheusSaleh/supremo-motorista/issues/61) deve usar estes nomes.
- **Compradora absurda:** no lugar de um "banco regional", uma cooperativa de café.
- **Sem datas, valores, cargos ou frases** que existam em notícia.
- **Nenhum personagem é culpado por profissão:** há servidor honesto (Ernesto) e a graça mira o hábito, não a pessoa.

O teste automático barra nomes de instituições reais, mas não reconhece semelhança. Antes de lançar cada missão, uma
pessoa responde: *alguém consegue apontar quem é, na vida real?* Se sim, o texto volta.
