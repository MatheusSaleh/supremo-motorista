// Lugares da cidade prontos para receber uma cena da oficina. (x, z) em coordenadas do mapa do jogo
// (src/world/city/layout.ts); `rumo` é para onde aponta a frente da cena (+Z), 0 = +Z do mapa (oeste).
// A câmera da oficina fica na frente e olha para trás: o que aparece no fundo está no sentido oposto ao rumo.
export interface Lugar {
  nome: string;
  x: number;
  z: number;
  rumo: number;
  /** O que a câmera vê atrás da cena. */
  fundo: string;
  /** Mês (0–11) da floração dos ipês. Padrão: agosto. */
  mes?: number;
  arena?: boolean;
}

const { PI } = Math;

export const LUGARES: Record<string, Lugar> = {
  esplanada: { nome: 'Gramado da Esplanada', x: 0, z: -600, rumo: 0, fundo: 'o gramado e o Congresso ao longe' },
  congresso: { nome: 'Em frente ao Congresso', x: 0, z: -745, rumo: 0, fundo: 'a pista e o Congresso de perto' },
  tribunal: { nome: 'Praça, em frente ao Tribunal', x: 120, z: -1150, rumo: -PI / 2, fundo: 'a pista e a fachada do Tribunal' },
  garagem: { nome: 'Garagem do Tribunal', x: 197, z: -1264, rumo: PI, fundo: 'a garagem da frota, com as vagas' },
  catedral: { nome: 'Gramado da Catedral', x: 172, z: 120, rumo: -PI / 2, fundo: 'a Catedral e os ministérios' },
  museu: { nome: 'Museu', x: 235, z: 560, rumo: -PI / 2, fundo: 'a cúpula branca do museu' },
  banco: { nome: 'Banco Confiança', x: 506, z: 830, rumo: -PI / 2, fundo: 'a entrada do Banco Confiança' },
  reparticao: { nome: 'Repartição Geral de Ofícios', x: 524, z: 738, rumo: -PI / 2, fundo: 'a entrada da repartição' },
  jornal: { nome: 'Jornal do Eixo', x: 486, z: 900, rumo: -PI / 2, fundo: 'a entrada do jornal' },
  feira: { nome: 'Feira da Rodoviária', x: -165, z: 960, rumo: PI / 2, fundo: 'as barracas coloridas e os prédios' },
  rodoviaria: { nome: 'Rodoviária', x: 0, z: 860, rumo: PI, fundo: 'a plataforma da rodoviária' },
  tesourinha: { nome: 'Tesourinha do Eixão', x: 800, z: 1010, rumo: PI, fundo: 'a pista passando por baixo do viaduto' },
  torre: { nome: 'Torre de TV e feira', x: 0, z: 1540, rumo: PI, fundo: 'a feira da torre e os pés da torre' },
  quadra: { nome: 'Superquadra', x: -400, z: 1262, rumo: PI, fundo: 'um bloco residencial sobre pilotis' },
  comercio: { nome: 'Comércio local', x: 670, z: 1290, rumo: PI, fundo: 'a fileira de lojas da quadra' },
  estadio: { nome: 'Estádio', x: -560, z: 1800, rumo: PI, fundo: 'as colunas do estádio' },
  buriti: { nome: 'Palácio do governo local', x: 285, z: 2110, rumo: -PI / 2, fundo: 'a fachada do palácio' },
  aeroporto: { nome: 'Aeroporto', x: 1735, z: 180, rumo: -PI / 2, fundo: 'a fachada de vidro do terminal' },
  orla: { nome: 'Orla do lago', x: -300, z: -1425, rumo: 0, fundo: 'o deque e o Lago Paranoá' },
  arena: { nome: 'Arena de testes', x: 0, z: 0, rumo: 0, fundo: 'chão quadriculado, leve para ensaiar', arena: true },
};
