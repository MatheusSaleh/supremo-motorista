// Missão de despacho (interiores I4, #30). Humor só de burocracia genérica: nada de pessoas, órgãos ou
// casos reais. Origem e destino são sempre prédios fictícios (Anexo, Repartição, Banco Confiança).
export const dispatchPtBR = {
  // Rádio.
  'dispatch.tag': 'Despacho · documento em mãos',
  'dispatch.call': 'Despacho: {reason} Buscar {doc} e entregar em mãos.',
  'dispatch.route': 'Buscar: {from}\nEntregar: {to} ({recipient})',
  'dispatch.expired': 'Rádio: o despacho foi para o motoboy.',
  'dispatch.accepted': 'Despacho aceito. Estacione na vaga marcada e entre a pé.',
  // I5 (#31): sigilo, despacho particular do Dr. Caixeta e as variações avisadas na oferta.
  'dispatch.tagSecret': 'Despacho · SIGILOSO (suspeição sobe com ele na mão)',
  'dispatch.acceptedSecret': 'Despacho sigiloso aceito. Com o papel na mão, a suspeição sobe: não enrole.',
  'dispatch.callFavor': 'Josué, meu caro, um favorzinho: {reason} Buscar {doc}, em mãos e sem perguntas.',
  'dispatch.acceptedFavor': 'Despacho particular aceito. O envelope é sigiloso e a Corregedoria adora envelopes.',
  'dispatch.twist.stamps': 'Rádio: dizem que esse papel pede três carimbos.',
  'dispatch.twist.systemDown': 'Rádio: o sistema de lá anda caindo.',
  'dispatch.twist.lunch': 'Rádio: cuidado com o horário de almoço no destino.',
  'dispatch.doc.envelope': 'o envelope pardo',
  'dispatch.doc.procuracao': 'a procuração "genérica"',
  'dispatch.reason.envelope': 'tem um envelope no banco que precisa chegar ao gabinete antes da sessão.',
  'dispatch.reason.procuracao': 'uma procuração assinada que, por acaso, precisa voltar ao banco hoje.',

  // Papéis.
  'dispatch.doc.oficio': 'o ofício',
  'dispatch.doc.certidao': 'a certidão negativa',
  'dispatch.doc.vias': 'o processo em três vias',
  'dispatch.doc.extrato': 'o extrato carimbado',
  'dispatch.doc.parecer': 'o parecer',

  // Motivos.
  'dispatch.reason.oficio': 'o gabinete precisa do ofício ainda hoje (para ler na semana que vem).',
  'dispatch.reason.certidao': 'sem a certidão, o prazo não começa a correr.',
  'dispatch.reason.vias': 'a terceira via não pode ir por e-mail.',
  'dispatch.reason.extrato': 'o banco só aceita o carimbo original.',
  'dispatch.reason.parecer': 'o parecer está pronto há meses e só falta alguém buscar.',

  // Painel da missão.
  'dispatch.toPickup': 'Buscar {doc}',
  'dispatch.toDropoff': 'Entregar {doc}',
  'dispatch.inside': '{building} · a pé',
  'dispatch.docInHand': 'Na mão: {doc}',
  'dispatch.docInHandSecret': 'Na mão: {doc} · SIGILOSO',
  'dispatch.hint.pickupStamps': 'Três carimbos: o assessor lá em cima, a secretária e o segurança. Depois, o balcão.',
  'dispatch.hint.lunch': 'Quem recebe está almoçando. Volta em {s} s.',
  'dispatch.lunchToast': 'Horário de almoço: volte a falar em {s} s.',
  'dispatch.line.lunchStart': 'Agora não, estou no horário de almoço. Volto em {s} segundos. Pode esperar aí mesmo, olhando.',
  'dispatch.line.lunch': 'Ainda estou almoçando. Faltam {s} s, mas o pudim pode estender.',
  'dispatch.parking.fine': 'Multa! O carro oficial ficou fora da vaga marcada (R$ {value}). Se demorar, vem o guincho.',
  'dispatch.parking.tow': 'O guincho rebocou o carro… até a vaga oficial, a uns metros dali. Taxa de reboque: R$ {value}.',
  'dispatch.hint.park': 'Estacione na vaga marcada e entre a pé.',
  'dispatch.hint.pickup': 'Senha no totem, balcão, carimbo lá em cima… o de sempre.',
  'dispatch.hint.leave': 'Papel na mão: volte para o carro.',
  'dispatch.hint.deliver': 'Entregue a {recipient}.',
  'dispatch.overdue': 'Atrasado! O prazo vence em {s} s',
  'dispatch.picked': 'Pegou {doc}! Agora é levar até: {to}',
  'dispatch.wrongBuilding': 'Esse papel é de outro prédio. O despacho é em {from}.',

  // Quem recebe.
  'dispatch.recipient.assessor': 'o assessor, no gabinete',
  'dispatch.recipient.protocolista': 'a protocolista, no balcão',
  'dispatch.line.received': 'Ah, {doc}! Chegou antes do prazo… vou até estranhar. Pode deixar na pilha.',
  'dispatch.line.receivedLate': 'Atrasado, hein? Agora tem que protocolar de novo a justificativa do atraso.',
  'dispatch.line.pointUp': 'Despacho é com o assessor, lá em cima no gabinete. O elevador fica no fundo.',
  'dispatch.line.pointCounter': 'Isso aí é com o protocolo, lá no balcão do térreo.',
  'dispatch.line.goDeliver': 'Já está com {doc}? Então não fica aqui não: é para levar a {to}.',

  // Conta.
  'dispatch.result.title.ok': 'Despacho entregue',
  'dispatch.result.title.late': 'Entregue atrasado',
  'dispatch.result.title.lost': 'O prazo venceu',
  'dispatch.result.title.favor': 'Despacho particular entregue',
  'dispatch.result.favor': 'Consultoria (Dr. Caixeta)',
  'dispatch.result.secret': 'Adicional de sigilo',
  'dispatch.result.parking': 'Multa da vaga',
  'dispatch.result.tow': 'Reboque até a vaga',
  'dispatch.result.base': 'Diária do despacho',
  'dispatch.result.baseLate': 'Diária (proporcional)',
  'dispatch.result.time': 'Bônus de prazo',
  'dispatch.result.lost': 'Ofício vencido',
  'dispatch.lostToast': 'O prazo venceu. O papel agora precisa de outro papel.',
} as const;
