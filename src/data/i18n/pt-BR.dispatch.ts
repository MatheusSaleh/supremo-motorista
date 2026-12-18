// Missão de despacho (interiores I4, #30). Humor só de burocracia genérica: nada de pessoas, órgãos ou
// casos reais. Origem e destino são sempre prédios fictícios (Anexo, Repartição, Banco Confiança).
export const dispatchPtBR = {
  // Rádio.
  'dispatch.tag': 'Despacho · documento em mãos',
  'dispatch.call': 'Despacho: {reason} Buscar {doc} e entregar em mãos.',
  'dispatch.route': 'Buscar: {from}\nEntregar: {to} ({recipient})',
  'dispatch.expired': 'Rádio: o despacho foi para o motoboy.',
  'dispatch.accepted': 'Despacho aceito. Estacione na vaga marcada e entre a pé.',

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
  'dispatch.hint.park': 'Estacione na vaga marcada e entre a pé.',
  'dispatch.hint.pickup': 'Senha no totem, balcão, carimbo lá em cima… o de sempre.',
  'dispatch.hint.leave': 'Papel na mão: volte para o carro.',
  'dispatch.hint.deliver': 'Entregue a {recipient}.',
  'dispatch.overdue': 'Atrasado! O prazo vence em {s} s',
  'dispatch.picked': 'Pegou {doc}! Agora é levar até {to}.',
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
  'dispatch.result.base': 'Diária do despacho',
  'dispatch.result.baseLate': 'Diária (proporcional)',
  'dispatch.result.time': 'Bônus de prazo',
  'dispatch.result.lost': 'Ofício vencido',
  'dispatch.lostToast': 'O prazo venceu. O papel agora precisa de outro papel.',
} as const;
