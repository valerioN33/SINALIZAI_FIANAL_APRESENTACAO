export type MacroZone =
  | 'Centro & Baía'
  | 'Orla Atlântica'
  | 'Miolo & Paralela'
  | 'Cidade Baixa'
  | 'Subúrbio Ferroviário';

export const MACRO_ZONES: MacroZone[] = [
  'Centro & Baía',
  'Orla Atlântica',
  'Miolo & Paralela',
  'Cidade Baixa',
  'Subúrbio Ferroviário',
];

export const OFFICIAL_NEIGHBORHOOD_COUNT = 171;

export interface SalvadorNeighborhood {
  slug: string;
  nome: string;
  normalizado: string;
  zona: MacroZone;
  lat: number;
  lng: number;
  x: number;
  y: number;
}

export function normalizeNeighborhoodName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 '\-/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toNeighborhoodSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Salvador Peninsula + Bay Bounding Box for clean cartographic projection (1000 x 760 viewBox)
const MIN_LAT = -13.022;
const MAX_LAT = -12.785;
const MIN_LNG = -38.555;
const MAX_LNG = -38.315;

export function projectSalvadorCoord(lat: number, lng: number): { x: number; y: number } {
  const padX = 72;
  const padY = 58;
  const width = 1000 - padX * 2;
  const height = 760 - padY * 2;

  const xRatio = (lng - MIN_LNG) / (MAX_LNG - MIN_LNG);
  const yRatio = (MAX_LAT - lat) / (MAX_LAT - MIN_LAT);

  const x = Math.round((padX + Math.max(0, Math.min(1, xRatio)) * width) * 10) / 10;
  const y = Math.round((padY + Math.max(0, Math.min(1, yRatio)) * height) * 10) / 10;

  return { x, y };
}

interface RawNeighborhood {
  nome: string;
  zona: MacroZone;
  lat: number;
  lng: number;
}

const RAW_NEIGHBORHOODS: RawNeighborhood[] = [
  { nome: 'Acupe', zona: 'Centro & Baía', lat: -12.9945, lng: -38.4944 },
  { nome: 'Aeroporto', zona: 'Orla Atlântica', lat: -12.9157, lng: -38.3274 },
  { nome: 'Águas Claras', zona: 'Miolo & Paralela', lat: -12.888, lng: -38.4344 },
  { nome: 'Alto da Terezinha', zona: 'Subúrbio Ferroviário', lat: -12.8836, lng: -38.4756 },
  { nome: 'Alto das Pombas', zona: 'Centro & Baía', lat: -12.9998, lng: -38.5164 },
  { nome: 'Alto do Cabrito', zona: 'Subúrbio Ferroviário', lat: -12.9111, lng: -38.4755 },
  { nome: 'Alto do Coqueirinho', zona: 'Orla Atlântica', lat: -12.9415, lng: -38.3715 },
  { nome: 'Amaralina', zona: 'Orla Atlântica', lat: -13.0097, lng: -38.4799 },
  { nome: 'Aquarius', zona: 'Orla Atlântica', lat: -12.9878, lng: -38.4522 },
  { nome: 'Areia Branca', zona: 'Orla Atlântica', lat: -12.8476, lng: -38.3593 },
  { nome: 'Arenoso', zona: 'Miolo & Paralela', lat: -12.9483, lng: -38.4418 },
  { nome: 'Arraial do Retiro', zona: 'Miolo & Paralela', lat: -12.9447, lng: -38.4666 },
  { nome: 'Bairro da Paz', zona: 'Orla Atlântica', lat: -12.9283, lng: -38.3744 },
  { nome: 'Baixa de Quintas', zona: 'Cidade Baixa', lat: -12.963, lng: -38.5039 },
  { nome: 'Barbalho', zona: 'Centro & Baía', lat: -12.9644, lng: -38.5044 },
  { nome: 'Barra', zona: 'Centro & Baía', lat: -13.0029, lng: -38.5332 },
  { nome: 'Barreiras', zona: 'Miolo & Paralela', lat: -12.9407, lng: -38.4587 },
  { nome: 'Barris', zona: 'Centro & Baía', lat: -12.9869, lng: -38.5138 },
  { nome: 'Beiru/Tancredo Neves', zona: 'Miolo & Paralela', lat: -12.9459, lng: -38.4586 },
  { nome: 'Boa Viagem', zona: 'Cidade Baixa', lat: -12.932, lng: -38.5142 },
  { nome: 'Boa Vista de Brotas', zona: 'Centro & Baía', lat: -12.983, lng: -38.491 },
  { nome: 'Boa Vista de São Caetano', zona: 'Cidade Baixa', lat: -12.9253, lng: -38.4774 },
  { nome: 'Boca da Mata', zona: 'Miolo & Paralela', lat: -12.8986, lng: -38.3875 },
  { nome: 'Boca do Rio', zona: 'Orla Atlântica', lat: -12.9767, lng: -38.4269 },
  { nome: 'Bom Juá', zona: 'Cidade Baixa', lat: -12.9407, lng: -38.4727 },
  { nome: 'Bonfim', zona: 'Cidade Baixa', lat: -12.926, lng: -38.5127 },
  { nome: 'Brotas', zona: 'Centro & Baía', lat: -12.9868, lng: -38.4995 },
  { nome: 'Cabula', zona: 'Miolo & Paralela', lat: -12.9626, lng: -38.4793 },
  { nome: 'Cabula VI', zona: 'Miolo & Paralela', lat: -12.9551, lng: -38.4476 },
  { nome: "Caixa D'Água", zona: 'Cidade Baixa', lat: -12.959, lng: -38.4867 },
  { nome: 'Cajazeiras II', zona: 'Miolo & Paralela', lat: -12.8896, lng: -38.4 },
  { nome: 'Cajazeiras IV', zona: 'Miolo & Paralela', lat: -12.8929, lng: -38.4115 },
  { nome: 'Cajazeiras V', zona: 'Miolo & Paralela', lat: -12.9176, lng: -38.4499 },
  { nome: 'Cajazeiras VI', zona: 'Miolo & Paralela', lat: -12.8957, lng: -38.4248 },
  { nome: 'Cajazeiras VII', zona: 'Miolo & Paralela', lat: -12.8929, lng: -38.4115 },
  { nome: 'Cajazeiras VIII', zona: 'Miolo & Paralela', lat: -12.899, lng: -38.404 },
  { nome: 'Cajazeiras X', zona: 'Miolo & Paralela', lat: -12.8933, lng: -38.4114 },
  { nome: 'Cajazeiras XI', zona: 'Miolo & Paralela', lat: -12.8833, lng: -38.4046 },
  { nome: 'Calabar', zona: 'Centro & Baía', lat: -13.0041, lng: -38.5171 },
  { nome: 'Calabetão', zona: 'Miolo & Paralela', lat: -12.9326, lng: -38.4682 },
  { nome: 'Calçada', zona: 'Cidade Baixa', lat: -12.9443, lng: -38.4988 },
  { nome: 'Caminho das Árvores', zona: 'Orla Atlântica', lat: -12.9833, lng: -38.4667 },
  { nome: 'Caminho de Areia', zona: 'Cidade Baixa', lat: -12.9284, lng: -38.5035 },
  { nome: 'Campinas de Pirajá', zona: 'Subúrbio Ferroviário', lat: -12.9328, lng: -38.466 },
  { nome: 'Canabrava', zona: 'Miolo & Paralela', lat: -12.9195, lng: -38.419 },
  { nome: 'Candeal', zona: 'Centro & Baía', lat: -12.9951, lng: -38.4808 },
  { nome: 'Canela', zona: 'Centro & Baía', lat: -12.9932, lng: -38.5209 },
  { nome: 'Capelinha', zona: 'Cidade Baixa', lat: -12.9288, lng: -38.4843 },
  { nome: 'Cassange', zona: 'Miolo & Paralela', lat: -12.8792, lng: -38.3763 },
  { nome: 'Castelo Branco', zona: 'Miolo & Paralela', lat: -12.905, lng: -38.427 },
  { nome: 'Centro', zona: 'Centro & Baía', lat: -12.9843, lng: -38.5181 },
  { nome: 'Centro Administrativo da Bahia', zona: 'Miolo & Paralela', lat: -12.9491, lng: -38.431 },
  { nome: 'Centro Histórico', zona: 'Centro & Baía', lat: -12.9735, lng: -38.511 },
  { nome: 'Chame-Chame', zona: 'Centro & Baía', lat: -13.004, lng: -38.5225 },
  { nome: 'Chapada do Rio Vermelho', zona: 'Orla Atlântica', lat: -13.0041, lng: -38.4743 },
  { nome: 'Cidade Nova', zona: 'Cidade Baixa', lat: -12.964, lng: -38.491 },
  { nome: 'Colinas de Periperi', zona: 'Subúrbio Ferroviário', lat: -12.866, lng: -38.463 },
  { nome: 'Comércio', zona: 'Centro & Baía', lat: -12.9699, lng: -38.5108 },
  { nome: 'Cosme de Farias', zona: 'Centro & Baía', lat: -12.981, lng: -38.496 },
  { nome: 'Costa Azul', zona: 'Orla Atlântica', lat: -12.9904, lng: -38.4454 },
  { nome: 'Coutos', zona: 'Subúrbio Ferroviário', lat: -12.8565, lng: -38.472 },
  { nome: 'Curuzu', zona: 'Cidade Baixa', lat: -12.9465, lng: -38.4895 },
  { nome: 'Dois de Julho', zona: 'Centro & Baía', lat: -12.9813, lng: -38.5171 },
  { nome: 'Dom Avelar', zona: 'Miolo & Paralela', lat: -12.9105, lng: -38.431 },
  { nome: 'Doron', zona: 'Miolo & Paralela', lat: -12.9605, lng: -38.4455 },
  { nome: 'Engenho Velho da Federação', zona: 'Centro & Baía', lat: -13.0003, lng: -38.496 },
  { nome: 'Engenho Velho de Brotas', zona: 'Centro & Baía', lat: -12.9895, lng: -38.5015 },
  { nome: 'Engomadeira', zona: 'Miolo & Paralela', lat: -12.9565, lng: -38.458 },
  { nome: 'Fazenda Coutos', zona: 'Subúrbio Ferroviário', lat: -12.8485, lng: -38.462 },
  { nome: 'Fazenda Grande do Retiro', zona: 'Cidade Baixa', lat: -12.9432, lng: -38.4863 },
  { nome: 'Fazenda Grande I', zona: 'Miolo & Paralela', lat: -12.9005, lng: -38.405 },
  { nome: 'Fazenda Grande II', zona: 'Miolo & Paralela', lat: -12.8982, lng: -38.4 },
  { nome: 'Fazenda Grande III', zona: 'Miolo & Paralela', lat: -12.9035, lng: -38.3974 },
  { nome: 'Fazenda Grande IV', zona: 'Miolo & Paralela', lat: -12.9055, lng: -38.3935 },
  { nome: 'Federação', zona: 'Centro & Baía', lat: -12.9954, lng: -38.5152 },
  { nome: 'Garcia', zona: 'Centro & Baía', lat: -12.9921, lng: -38.5127 },
  { nome: 'Graça', zona: 'Centro & Baía', lat: -12.999, lng: -38.5236 },
  { nome: 'Granjas Rurais Presidente Vargas', zona: 'Miolo & Paralela', lat: -12.927, lng: -38.4545 },
  { nome: 'Horto Florestal', zona: 'Centro & Baía', lat: -13.0009, lng: -38.4871 },
  { nome: 'IAPI', zona: 'Cidade Baixa', lat: -12.9528, lng: -38.4801 },
  { nome: 'Ilha Amarela', zona: 'Subúrbio Ferroviário', lat: -12.885, lng: -38.4825 },
  { nome: 'Ilha de Bom Jesus dos Passos', zona: 'Subúrbio Ferroviário', lat: -12.796, lng: -38.545 },
  { nome: 'Ilha de Maré', zona: 'Subúrbio Ferroviário', lat: -12.792, lng: -38.522 },
  { nome: 'Ilha dos Frades', zona: 'Subúrbio Ferroviário', lat: -12.815, lng: -38.54 },
  { nome: 'Imbuí', zona: 'Miolo & Paralela', lat: -12.9686, lng: -38.4326 },
  { nome: 'Itacaranha', zona: 'Subúrbio Ferroviário', lat: -12.8891, lng: -38.4821 },
  { nome: 'Itaigara', zona: 'Orla Atlântica', lat: -12.9833, lng: -38.4667 },
  { nome: 'Itapuã', zona: 'Orla Atlântica', lat: -12.9442, lng: -38.371 },
  { nome: 'Itinga', zona: 'Orla Atlântica', lat: -12.8815, lng: -38.3529 },
  { nome: 'Jaguaripe I', zona: 'Miolo & Paralela', lat: -12.8915, lng: -38.406 },
  { nome: 'Jardim Armação', zona: 'Orla Atlântica', lat: -12.9881, lng: -38.4477 },
  { nome: 'Jardim Cajazeiras', zona: 'Miolo & Paralela', lat: -12.9125, lng: -38.4385 },
  { nome: 'Jardim das Margaridas', zona: 'Orla Atlântica', lat: -12.8958, lng: -38.354 },
  { nome: 'Jardim Nova Esperança', zona: 'Miolo & Paralela', lat: -12.924, lng: -38.4165 },
  { nome: 'Jardim Santo Inácio', zona: 'Miolo & Paralela', lat: -12.9365, lng: -38.459 },
  { nome: 'Lapinha', zona: 'Centro & Baía', lat: -12.9554, lng: -38.5023 },
  { nome: 'Liberdade', zona: 'Cidade Baixa', lat: -12.95, lng: -38.5035 },
  { nome: 'Lobato', zona: 'Cidade Baixa', lat: -12.9212, lng: -38.4824 },
  { nome: 'Luiz Anselmo', zona: 'Centro & Baía', lat: -12.9751, lng: -38.484 },
  { nome: 'Macaúbas', zona: 'Centro & Baía', lat: -12.9654, lng: -38.4958 },
  { nome: 'Mangueira', zona: 'Cidade Baixa', lat: -12.9315, lng: -38.502 },
  { nome: 'Marechal Rondon', zona: 'Cidade Baixa', lat: -12.9096, lng: -38.4666 },
  { nome: 'Mares', zona: 'Cidade Baixa', lat: -12.9372, lng: -38.5038 },
  { nome: 'Massaranduba', zona: 'Cidade Baixa', lat: -12.9275, lng: -38.501 },
  { nome: 'Mata Escura', zona: 'Miolo & Paralela', lat: -12.9323, lng: -38.4583 },
  { nome: 'Matatu', zona: 'Centro & Baía', lat: -12.978, lng: -38.496 },
  { nome: 'Mirantes de Periperi', zona: 'Subúrbio Ferroviário', lat: -12.8695, lng: -38.461 },
  { nome: 'Monte Serrat', zona: 'Cidade Baixa', lat: -12.9286, lng: -38.5134 },
  { nome: 'Moradas da Lagoa', zona: 'Subúrbio Ferroviário', lat: -12.8685, lng: -38.438 },
  { nome: 'Mussurunga', zona: 'Miolo & Paralela', lat: -12.9122, lng: -38.3682 },
  { nome: 'Narandiba', zona: 'Miolo & Paralela', lat: -12.9551, lng: -38.4666 },
  { nome: 'Nazaré', zona: 'Centro & Baía', lat: -12.9788, lng: -38.5076 },
  { nome: 'Nordeste de Amaralina', zona: 'Orla Atlântica', lat: -13.0085, lng: -38.4738 },
  { nome: 'Nova Brasília', zona: 'Miolo & Paralela', lat: -12.9285, lng: -38.419 },
  { nome: 'Nova Constituinte', zona: 'Subúrbio Ferroviário', lat: -12.8745, lng: -38.473 },
  { nome: 'Nova Esperança', zona: 'Miolo & Paralela', lat: -12.846, lng: -38.3696 },
  { nome: 'Nova Sussuarana', zona: 'Miolo & Paralela', lat: -12.9375, lng: -38.443 },
  { nome: 'Novo Horizonte', zona: 'Miolo & Paralela', lat: -12.942, lng: -38.442 },
  { nome: 'Novo Marotinho', zona: 'Miolo & Paralela', lat: -12.9295, lng: -38.432 },
  { nome: 'Ondina', zona: 'Orla Atlântica', lat: -13.0076, lng: -38.5082 },
  { nome: 'Palestina', zona: 'Subúrbio Ferroviário', lat: -12.8736, lng: -38.4164 },
  { nome: 'Paripe', zona: 'Subúrbio Ferroviário', lat: -12.838, lng: -38.4692 },
  { nome: 'Patamares', zona: 'Orla Atlântica', lat: -12.9439, lng: -38.4086 },
  { nome: 'Pau da Lima', zona: 'Miolo & Paralela', lat: -12.9238, lng: -38.4471 },
  { nome: 'Pau Miúdo', zona: 'Cidade Baixa', lat: -12.9596, lng: -38.4969 },
  { nome: 'Periperi', zona: 'Subúrbio Ferroviário', lat: -12.8634, lng: -38.4737 },
  { nome: 'Pernambués', zona: 'Miolo & Paralela', lat: -12.9675, lng: -38.4542 },
  { nome: 'Pero Vaz', zona: 'Cidade Baixa', lat: -12.9525, lng: -38.4895 },
  { nome: 'Piatã', zona: 'Orla Atlântica', lat: -12.9453, lng: -38.3869 },
  { nome: 'Pirajá', zona: 'Subúrbio Ferroviário', lat: -12.8998, lng: -38.4611 },
  { nome: 'Pituaçu', zona: 'Orla Atlântica', lat: -12.9592, lng: -38.4187 },
  { nome: 'Pituba', zona: 'Orla Atlântica', lat: -12.998, lng: -38.4613 },
  { nome: 'Plataforma', zona: 'Subúrbio Ferroviário', lat: -12.8962, lng: -38.4882 },
  { nome: 'Porto Seco Pirajá', zona: 'Miolo & Paralela', lat: -12.912, lng: -38.461 },
  { nome: 'Praia Grande', zona: 'Subúrbio Ferroviário', lat: -12.8745, lng: -38.4805 },
  { nome: 'Resgate', zona: 'Miolo & Paralela', lat: -12.9617, lng: -38.4633 },
  { nome: 'Retiro', zona: 'Cidade Baixa', lat: -12.9475, lng: -38.4775 },
  { nome: 'Ribeira', zona: 'Cidade Baixa', lat: -12.9171, lng: -38.4967 },
  { nome: 'Rio Sena', zona: 'Subúrbio Ferroviário', lat: -12.8792, lng: -38.4783 },
  { nome: 'Rio Vermelho', zona: 'Orla Atlântica', lat: -13.0124, lng: -38.4895 },
  { nome: 'Roma', zona: 'Cidade Baixa', lat: -12.9325, lng: -38.5062 },
  { nome: 'Saboeiro', zona: 'Miolo & Paralela', lat: -12.9675, lng: -38.448 },
  { nome: 'Santa Cruz', zona: 'Orla Atlântica', lat: -13.0023, lng: -38.4746 },
  { nome: 'Santa Luzia', zona: 'Cidade Baixa', lat: -12.938, lng: -38.4945 },
  { nome: 'Santa Mônica', zona: 'Cidade Baixa', lat: -12.9515, lng: -38.484 },
  { nome: 'Santo Agostinho', zona: 'Centro & Baía', lat: -12.9825, lng: -38.492 },
  { nome: 'Santo Antônio', zona: 'Centro & Baía', lat: -12.9646, lng: -38.504 },
  { nome: 'São Caetano', zona: 'Cidade Baixa', lat: -12.9342, lng: -38.4762 },
  { nome: 'São Cristóvão', zona: 'Miolo & Paralela', lat: -12.9052, lng: -38.3502 },
  { nome: 'São Gonçalo', zona: 'Miolo & Paralela', lat: -12.958, lng: -38.468 },
  { nome: 'São João do Cabrito', zona: 'Subúrbio Ferroviário', lat: -12.905, lng: -38.4835 },
  { nome: 'São Marcos', zona: 'Miolo & Paralela', lat: -12.9303, lng: -38.4564 },
  { nome: 'São Rafael', zona: 'Miolo & Paralela', lat: -12.9385, lng: -38.4235 },
  { nome: 'São Tomé', zona: 'Subúrbio Ferroviário', lat: -12.8255, lng: -38.476 },
  { nome: 'Saramandaia', zona: 'Miolo & Paralela', lat: -12.9742, lng: -38.4689 },
  { nome: 'Saúde', zona: 'Centro & Baía', lat: -12.9726, lng: -38.5056 },
  { nome: 'Sete de Abril', zona: 'Miolo & Paralela', lat: -12.9171, lng: -38.4351 },
  { nome: 'Stella Maris', zona: 'Orla Atlântica', lat: -12.9279, lng: -38.3276 },
  { nome: 'STIEP', zona: 'Orla Atlântica', lat: -12.9817, lng: -38.4559 },
  { nome: 'Sussuarana', zona: 'Miolo & Paralela', lat: -12.938, lng: -38.45 },
  { nome: 'Tororó', zona: 'Centro & Baía', lat: -12.9856, lng: -38.5062 },
  { nome: 'Trobogy', zona: 'Miolo & Paralela', lat: -12.929, lng: -38.411 },
  { nome: 'Uruguai', zona: 'Cidade Baixa', lat: -12.9355, lng: -38.4945 },
  { nome: 'Vale das Pedrinhas', zona: 'Orla Atlântica', lat: -13.0084, lng: -38.4801 },
  { nome: 'Vale dos Lagos', zona: 'Miolo & Paralela', lat: -12.9315, lng: -38.428 },
  { nome: 'Valéria', zona: 'Subúrbio Ferroviário', lat: -12.863, lng: -38.4375 },
  { nome: 'Vila Canária', zona: 'Miolo & Paralela', lat: -12.9139, lng: -38.4433 },
  { nome: 'Vila Laura', zona: 'Centro & Baía', lat: -12.971, lng: -38.4882 },
  { nome: 'Vila Ruy Barbosa/Jardim Cruzeiro', zona: 'Cidade Baixa', lat: -12.932, lng: -38.5005 },
  { nome: 'Vista Alegre', zona: 'Subúrbio Ferroviário', lat: -12.8455, lng: -38.4765 },
  { nome: 'Vitória', zona: 'Centro & Baía', lat: -12.9963, lng: -38.5274 },
];

export const SALVADOR_NEIGHBORHOODS: SalvadorNeighborhood[] = RAW_NEIGHBORHOODS.map((item) => {
  const { x, y } = projectSalvadorCoord(item.lat, item.lng);
  return {
    ...item,
    slug: toNeighborhoodSlug(item.nome),
    normalizado: normalizeNeighborhoodName(item.nome),
    x,
    y,
  };
}).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

const NEIGHBORHOOD_BY_NORM = new Map<string, SalvadorNeighborhood>(
  SALVADOR_NEIGHBORHOODS.map((n) => [n.normalizado, n])
);

const NEIGHBORHOOD_BY_SLUG = new Map<string, SalvadorNeighborhood>(
  SALVADOR_NEIGHBORHOODS.map((n) => [n.slug, n])
);

const KNOWN_NON_SALVADOR_PLACES = new Set([
  'copacabana',
  'ipanema',
  'leblon',
  'botafogo',
  'flamengo',
  'tijuca',
  'barra da tijuca',
  'madureira',
  'jacarepagua',
  'meier',
  'laranjeiras',
  'recreio',
  'bangu',
  'rio de janeiro',
  'moema',
  'pinheiros',
  'vila madalena',
  'itaim bibi',
  'morumbi',
  'tatuape',
  'santana',
  'sao paulo',
  'savassi',
  'pampulha',
  'belo horizonte',
  'aldeota',
  'meireles',
  'fortaleza',
  'recife',
  'olinda',
  'asa sul',
  'asa norte',
  'brasilia',
  'batel',
  'curitiba',
  'lauro de freitas',
  'camacari',
  'simoes filho',
  'feira de santana',
  'vilas do atlantico',
]);

export function findNeighborhood(query: string): SalvadorNeighborhood | undefined {
  const norm = normalizeNeighborhoodName(query);
  if (!norm) return undefined;
  return NEIGHBORHOOD_BY_NORM.get(norm) ?? NEIGHBORHOOD_BY_SLUG.get(toNeighborhoodSlug(query));
}

export function searchNeighborhoods(
  query: string,
  zona: MacroZone | 'Todas' = 'Todas'
): SalvadorNeighborhood[] {
  const norm = normalizeNeighborhoodName(query);
  const slugQuery = toNeighborhoodSlug(query);
  const filtered = SALVADOR_NEIGHBORHOODS.filter((n) => {
    if (zona !== 'Todas' && n.zona !== zona) return false;
    if (!norm) return true;
    return n.normalizado.includes(norm) || n.slug.includes(slugQuery);
  });

  if (!norm) return filtered;

  const rankMatch = (n: SalvadorNeighborhood): number => {
    if (n.normalizado === norm) return 0;
    if (n.normalizado.startsWith(norm)) return 1;
    if (n.normalizado.split(' ').some((word) => word.startsWith(norm))) return 2;
    return 3;
  };

  return [...filtered].sort((a, b) => {
    const rankDiff = rankMatch(a) - rankMatch(b);
    if (rankDiff !== 0) return rankDiff;
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });
}

export function isKnownNonSalvadorQuery(query: string): boolean {
  const norm = normalizeNeighborhoodName(query);
  if (!norm || norm.length < 3) return false;
  if (SALVADOR_NEIGHBORHOODS.some((n) => n.normalizado.includes(norm))) {
    return false;
  }
  for (const blocked of KNOWN_NON_SALVADOR_PLACES) {
    if (norm === blocked || blocked.includes(norm) || norm.includes(blocked)) {
      return true;
    }
  }
  return false;
}

export function validateNeighborhoodSearch(
  query: string,
  zona: MacroZone | 'Todas' = 'Todas'
): {
  results: SalvadorNeighborhood[];
  blocked: boolean;
  reason: string | null;
} {
  const trimmed = query.trim();
  const norm = normalizeNeighborhoodName(trimmed);
  if (!norm) {
    return {
      results: searchNeighborhoods('', zona),
      blocked: false,
      reason: null,
    };
  }

  const results = searchNeighborhoods(trimmed, zona);
  if (results.length === 0 && norm.length >= 2) {
    return {
      results: [],
      blocked: true,
      reason: `"${trimmed}" não pertence aos 171 bairros oficiais de Salvador. A pesquisa é permitida apenas para bairros de Salvador.`,
    };
  }

  return {
    results,
    blocked: false,
    reason: null,
  };
}

export const MAX_REPORT_GPS_RADIUS_KM = 1;
export const ASSISTANT_RADIUS_KM = 5;
export const PROXIMITY_ALERT_RADIUS_KM = 1.5;

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 1000) / 1000;
}

export function filterNeighborhoodsWithinRadius(
  centerLat: number,
  centerLng: number,
  radiusKm: number = ASSISTANT_RADIUS_KM
): Array<SalvadorNeighborhood & { distanceKm: number }> {
  return SALVADOR_NEIGHBORHOODS.map((n) => ({
    ...n,
    distanceKm: haversineDistanceKm(centerLat, centerLng, n.lat, n.lng),
  }))
    .filter((n) => n.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

const QUESTION_STOPWORDS = new Set([
  'como',
  'esta',
  'estao',
  'bairro',
  'bairros',
  'status',
  'situacao',
  'salvador',
  'tranquilo',
  'tranquilidade',
  'alerta',
  'alertas',
  'atencao',
  'ocorrencia',
  'ocorrencias',
  'relato',
  'relatos',
  'agora',
  'hoje',
  'ultimos',
  'minutos',
  'horas',
  'perto',
  'proximo',
  'regiao',
  'sobre',
  'qual',
  'quais',
  'existe',
  'existem',
  'tem',
  'nesse',
  'neste',
  'nessa',
  'nesta',
  'seguro',
  'perigoso',
  'movimento',
]);

const NEIGHBORHOOD_PREFIXES = [
  'jardim ',
  'alto da ',
  'alto do ',
  'alto das ',
  'vila ',
  'fazenda ',
  'nova ',
  'novo ',
  'parque ',
  'porto seco ',
];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractNeighborhoodsFromQuestion(question: string): SalvadorNeighborhood[] {
  const qNorm = normalizeNeighborhoodName(question);
  if (!qNorm) return [];

  const matched = new Map<string, { item: SalvadorNeighborhood; score: number }>();

  const sortedByLengthDesc = [...SALVADOR_NEIGHBORHOODS].sort(
    (a, b) => b.normalizado.length - a.normalizado.length
  );

  for (const n of sortedByLengthDesc) {
    const exactPhraseRegex = new RegExp(`(?:^|\\s)${escapeRegExp(n.normalizado)}(?:$|\\s)`);
    if (exactPhraseRegex.test(qNorm)) {
      matched.set(n.slug, { item: n, score: 100 + n.normalizado.length });
      continue;
    }

    // Match common shortened names like "Santo Inácio" -> "Jardim Santo Inácio" or "Tancredo Neves" -> "Beiru/Tancredo Neves"
    for (const prefix of NEIGHBORHOOD_PREFIXES) {
      if (n.normalizado.startsWith(prefix)) {
        const suffix = n.normalizado.slice(prefix.length).trim();
        if (suffix.length >= 6) {
          const suffixRegex = new RegExp(`(?:^|\\s)${escapeRegExp(suffix)}(?:$|\\s)`);
          if (suffixRegex.test(qNorm)) {
            matched.set(n.slug, { item: n, score: 60 + suffix.length });
            break;
          }
        }
      }
    }

    if (n.normalizado.includes('/')) {
      for (const part of n.normalizado.split('/')) {
        const cleanPart = part.trim();
        if (cleanPart.length >= 5) {
          const partRegex = new RegExp(`(?:^|\\s)${escapeRegExp(cleanPart)}(?:$|\\s)`);
          if (partRegex.test(qNorm)) {
            matched.set(n.slug, { item: n, score: 70 + cleanPart.length });
            break;
          }
        }
      }
    }
  }

  if (matched.size === 0) {
    const tokens = qNorm
      .split(/\s+/)
      .filter((t) => t.length >= 5 && !QUESTION_STOPWORDS.has(t));
    for (const token of tokens) {
      const tokenRegex = new RegExp(`(?:^|\\s)${escapeRegExp(token)}(?:$|\\s)`);
      for (const n of SALVADOR_NEIGHBORHOODS) {
        if (tokenRegex.test(n.normalizado)) {
          matched.set(n.slug, { item: n, score: 30 + token.length });
        }
      }
    }
  }

  return Array.from(matched.values())
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}


