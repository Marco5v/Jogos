import { AvatarId, GameDefinition, TimelineCard } from '../types/game';

export interface AvatarPreset {
  id: AvatarId;
  emoji: string;
  label: string;
  bgClass: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'avatar_01', emoji: '🦊', label: 'Raposa', bgClass: 'bg-amber-100' },
  { id: 'avatar_02', emoji: '🦉', label: 'Coruja', bgClass: 'bg-slate-200' },
  { id: 'avatar_03', emoji: '🐼', label: 'Panda', bgClass: 'bg-emerald-100' },
  { id: 'avatar_04', emoji: '🦁', label: 'Leão', bgClass: 'bg-orange-100' },
  { id: 'avatar_05', emoji: '🐙', label: 'Polvo', bgClass: 'bg-indigo-100' },
  { id: 'avatar_06', emoji: '🐝', label: 'Abelha', bgClass: 'bg-yellow-100' },
  { id: 'avatar_07', emoji: '🐬', label: 'Golfinho', bgClass: 'bg-sky-100' },
  { id: 'avatar_08', emoji: '🌵', label: 'Cacto', bgClass: 'bg-lime-100' },
];

export function getAvatarPreset(avatarId: AvatarId): AvatarPreset {
  return AVATAR_PRESETS.find((item) => item.id === avatarId) ?? AVATAR_PRESETS[0];
}

export const GAME_CATALOG: GameDefinition[] = [
  {
    id: 'adedonha_casais',
    title: 'Adedonha / Stop! de Casais',
    shortDescription:
      'Preencha categorias com a letra sorteada antes do STOP e evite repetições.',
    durationSec: 60,
    scoringLabel: '10 pts única · 5 pts repetida',
    playersHint: 'Simultâneo',
  },
  {
    id: 'quem_disse',
    title: 'Quem Disse Isso?',
    shortDescription: 'Responda anonimamente e vote em quem escreveu cada frase.',
    durationSec: 30,
    scoringLabel: '1 pt acerto · +2 bônus sala',
    playersHint: '2+ ou bot',
  },
  {
    id: 'sintonia_palavras',
    title: 'Sintonia de Palavras',
    shortDescription:
      'Digite a primeira palavra ligada ao tema e busque coincidência com seu par.',
    durationSec: 15,
    scoringLabel: '5 pts exata · 3 pts sinônimo',
    playersHint: 'Dupla ou sala',
  },
  {
    id: 'falso_ou_fato',
    title: 'Falso ou Fato?',
    shortDescription: 'Crie uma afirmação verdadeira ou blefe e tente enganar a sala.',
    durationSec: 45,
    scoringLabel: '1 pt acerto · +1 por enganado',
    playersHint: '2+ ou bot',
  },
  {
    id: 'linha_do_tempo',
    title: 'Linha do Tempo',
    shortDescription:
      'Ordene 5 eventos do mais antigo para o mais recente antes do tempo acabar.',
    durationSec: 45,
    scoringLabel: '1 pt posição · +3 bônus 5/5',
    playersHint: 'Individual ou sala',
  },
];

export const ADEDONHA_CATEGORIES = [
  { key: 'Pais', label: 'País' },
  { key: 'Objeto', label: 'Objeto' },
  { key: 'Filme', label: 'Filme' },
  { key: 'Comida', label: 'Comida' },
  { key: 'Profissao', label: 'Profissão' },
] as const;

export const ADEDONHA_LETTERS = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'L',
  'M',
  'P',
  'R',
  'S',
  'T',
  'V',
];

export const QUEM_DISSE_PROMPTS = [
  'Qual foi a pior desculpa que você já deu para faltar a um compromisso?',
  'Qual comida você jura que sabe fazer, mas pede delivery?',
  'Qual mania estranha você só faz quando acha que ninguém está olhando?',
  'Qual compra por impulso você defende até hoje?',
  'Qual série ou filme você fingiu que já tinha assistido?',
  'Qual foi o lugar mais improvável onde você já dormiu?',
];

export const SINTONIA_THEMES = [
  'Praia',
  'Café',
  'Viagem',
  'Cinema',
  'Domingo',
  'Chuva',
  'Festa',
  'Música',
  'Madrugada',
  'Inverno',
];

export const SINTONIA_SYNONYM_GROUPS: string[][] = [
  ['mar', 'oceano', 'onda', 'areia', 'sol', 'verao', 'praia', 'coco', 'biquini'],
  ['xicara', 'expresso', 'manha', 'cappuccino', 'leite', 'pao', 'acucar', 'bolo', 'cheiro'],
  ['mala', 'aviao', 'ferias', 'passaporte', 'estrada', 'hotel', 'mapa', 'praia'],
  ['pipoca', 'filme', 'tela', 'ingresso', 'serie', 'sofa', 'poltrona', 'escuro'],
  ['descanso', 'preguica', 'almoco', 'familia', 'rede', 'sofa', 'churrasco', 'calma'],
  ['guarda-chuva', 'frio', 'cobertor', 'nuvem', 'trovao', 'cafe', 'filme', 'gotas'],
  ['musica', 'danca', 'amigos', 'bolo', 'brinde', 'alegria', 'balao', 'noite'],
  ['violao', 'show', 'fone', 'canto', 'ritmo', 'melodia', 'som', 'nota'],
  ['sono', 'silencio', 'lua', 'estrela', 'insonia', 'lanche', 'noite', 'madrugada'],
  ['casaco', 'chocolate', 'cachecol', 'lareira', 'frio', 'meia', 'sopa', 'cobertor'],
];

export const TIMELINE_DECKS: TimelineCard[][] = [
  [
    { id: 't1', title: 'Chegada do homem à Lua (Apollo 11)', year: 1969 },
    { id: 't2', title: 'Lançamento da World Wide Web ao público', year: 1991 },
    { id: 't3', title: 'Plano Real entra em circulação no Brasil', year: 1994 },
    { id: 't4', title: 'Lançamento do primeiro iPhone', year: 2007 },
    { id: 't5', title: 'Lançamento do PIX no Brasil', year: 2020 },
  ],
  [
    { id: 't6', title: 'Inauguração de Brasília', year: 1960 },
    { id: 't7', title: 'Queda do Muro de Berlim', year: 1989 },
    { id: 't8', title: 'Estreia de Toy Story nos cinemas', year: 1995 },
    { id: 't9', title: 'Criação do YouTube', year: 2005 },
    { id: 't10', title: 'Copa do Mundo realizada no Brasil', year: 2014 },
  ],
  [
    { id: 't11', title: 'Invenção do telefone por Graham Bell', year: 1876 },
    { id: 't12', title: 'Primeiro voo do 14-Bis por Santos Dumont', year: 1906 },
    { id: 't13', title: 'Primeira transmissão de TV no Brasil', year: 1950 },
    { id: 't14', title: 'Brasil conquista o Tetra nos EUA', year: 1994 },
    { id: 't15', title: 'Primeiro episódio de Stranger Things', year: 2016 },
  ],
  [
    { id: 't16', title: 'Início das Olimpíadas Modernas em Atenas', year: 1896 },
    { id: 't17', title: 'Primeiro episódio de Chaves no SBT', year: 1984 },
    { id: 't18', title: 'Lançamento do PlayStation 2', year: 2000 },
    { id: 't19', title: 'Lançamento do WhatsApp', year: 2009 },
    { id: 't20', title: 'Estreia de Parasita nos cinemas', year: 2019 },
  ],
];

export function normalizeWord(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}
