// Interiores (docs/PLANO-INTERIORES.md): prédios, placas e avisos. Regra de conteúdo: só prédios FICTÍCIOS
// (instituições reais nunca ganham interior jogável nem viram origem/destino de despacho).
export const interiorsPtBR = {
  'interior.name.anexo': 'Anexo de Protocolo do Tribunal',
  'interior.name.reparticao': 'Repartição Geral de Ofícios',
  'interior.name.banco': 'Banco Confiança S.A.',

  'interior.prompt.enter': 'Entrar: {name}',
  'interior.prompt.street': 'Sair para a rua',
  'interior.prompt.up': 'Elevador: subir para o 2º andar',
  'interior.prompt.up3': 'Elevador: subir para o 3º andar',
  'interior.prompt.down': 'Elevador: descer para o térreo',
  'interior.prompt.down2': 'Elevador: descer para o 2º andar',

  'interior.sign.anexo': 'ANEXO DO TRIBUNAL',
  'interior.sign.anexoSub': 'Protocolo Geral · Atendimento das 13h às 13h15',
  'interior.sign.protocolo': 'PROTOCOLO',
  'interior.sign.protocoloSub': 'Retire sua senha e aguarde (muito)',
  'interior.sign.senha': 'SENHA 042',
  'interior.sign.guiche': 'GUICHÊ 3',
  'interior.sign.aguarde': 'AGUARDE SER CHAMADO',
  'interior.sign.elevadores': 'ELEVADORES',
  'interior.sign.andar2': '2º ANDAR',
  'interior.sign.andar3': '3º ANDAR',
  'interior.sign.despacho': 'DESPACHO',
  'interior.sign.silencio': 'SILÊNCIO',
  'interior.sign.silencioSub': 'Processo em andamento desde 1998',
  // Saguões contínuos e andares da I2 (#28): repartição fictícia e sede do Banco Confiança.
  'interior.sign.reparticao': 'REPARTIÇÃO GERAL DE OFÍCIOS',
  'interior.sign.reparticaoSub': 'Atendimento por ordem de chegada (e de paciência)',
  'interior.sign.banco': 'BANCO CONFIANÇA S.A.',
  'interior.sign.bancoSub': 'Sede · Sempre há um café servido',
  'interior.sign.caixas': 'CAIXAS',
  'interior.sign.atendimento': 'ATENDIMENTO',
  'interior.sign.cartorio': 'CARTÓRIO',
  // Tipos de módulo de 4 m (plaquetas dos andares gerados por seed).
  'interior.module.recepcao': 'Recepção',
  'interior.module.protocolo': 'Protocolo',
  'interior.module.espera': 'Sala de Espera',
  'interior.module.gabinete': 'Gabinete',
  'interior.module.copa': 'Copa',
  'interior.module.cartorio': 'Cartório',

  'interior.plate.201': 'Gabinete 201',
  'interior.plate.202': 'Copa',
  'interior.plate.203': 'Arquivo Morto',
  'interior.plate.205': 'Gabinete 205',
  'interior.plate.206': 'Carimbos',

  // Torre do Escritório do Josué (issue #7): a sala da vitrine do portfólio, a 34 m do gramado do Eixo.
  'office.prompt.up': 'Elevador: subir para o escritório',
  'office.prompt.down': 'Elevador: descer para o térreo',
  'office.sign.building': 'ESCRITÓRIO DO JOSUÉ',
  'office.sign.lift': 'ELEVADOR',
  'office.sign.floor': '11º ANDAR',
  'office.sign.upstairs': 'ESCRITÓRIO ↑ ESCADA',
  // Escritório ao vivo (issue #8): tripé na posição da câmera da vitrine e placa na porta da sala.
  'office.live.badge': 'AO VIVO',
  'office.live.door': 'Você aparece ao vivo em',
} as const;
