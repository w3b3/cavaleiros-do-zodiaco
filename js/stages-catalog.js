/**
 * Canonical list of the 11 marathon stages ("Roteiro em Família").
 * Shared between index.html (slide deck) and etapa.html (Apple TV stage view).
 */

export const STAGE_LABELS = {
  serie: 'Série',
  filme: 'Filme',
  ova: 'OVA',
  ona: 'ONA',
};

export const EPISODE_DATA_FILES = [
  './data/episodes.json',
  './data/episodes-asgard.json',
  './data/episodes-poseidon.json',
  './data/episodes-hades.json',
];

/**
 * Fetches all configured episode JSON files in parallel, ignoring missing optional files.
 */
export async function fetchAllEpisodeDocs() {
  const results = await Promise.all(
    EPISODE_DATA_FILES.map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        return res.ok ? await res.json() : null;
      } catch {
        return null;
      }
    })
  );
  return results.filter(Boolean);
}

export const ROTEIRO_STAGES = [
  {
    etapaId: 'etapa-01',
    slug: 'santuario',
    etapaNumero: 1,
    totalEtapas: 11,
    tipo: 'serie',
    formato: 'Série clássica • ep. 1 a 73',
    aqui: true,
    titulo: 'Saga do Santuário',
    sinopse:
      'O coração da franquia: torneio galáctico, cavaleiros negros e de prata, culminando na subida inesquecível das 12 Casas do Zodíaco.',
    ondeEncaixar: 'Ponto de partida oficial e fundamental para toda a jornada.',
    heroImage: '/assets/heroes/santuario.jpg',
  },
  {
    etapaId: 'etapa-02',
    slug: 'filme-eris',
    etapaNumero: 2,
    totalEtapas: 11,
    tipo: 'filme',
    formato: 'Filme • 45 min',
    aqui: false,
    titulo: 'Filme 1: O Santo Guerreiro (Éris)',
    sinopse:
      'Rápido, nostálgico e divertido; Seiya e os amigos enfrentam os Cavaleiros Fantasmas sob o comando da Deusa da Discórdia.',
    ondeEncaixar: 'Logo após as 12 Casas (sessão leve de transição antes de Asgard).',
    heroImage: '/assets/heroes/filme-eris.jpg',
  },
  {
    etapaId: 'etapa-03',
    slug: 'filme-asgard',
    etapaNumero: 3,
    totalEtapas: 11,
    tipo: 'filme',
    formato: 'Filme • 45 min',
    aqui: false,
    titulo: 'Filme 2: A Grande Batalha dos Deuses',
    sinopse:
      'Batalha nas terras congeladas contra os guerreiros de Durval; serviu de protótipo visual e conceitual para a saga seguinte.',
    ondeEncaixar: 'Logo antes de iniciar a Saga de Asgard.',
    heroImage: '/assets/heroes/filme-asgard.jpg',
  },
  {
    etapaId: 'etapa-04',
    slug: 'saga-asgard',
    etapaNumero: 4,
    totalEtapas: 11,
    tipo: 'serie',
    formato: 'Série clássica • ep. 74 a 99',
    aqui: false,
    titulo: 'Saga de Asgard',
    sinopse:
      'Apesar de não existir no mangá, tem os Guerreiros Deuses com as histórias dramáticas mais profundas e bem escritas da animação.',
    ondeEncaixar: 'Sequência direta do Santuário (continuidade recomendada).',
    heroImage: '/assets/heroes/saga-asgard.jpg',
  },
  {
    etapaId: 'etapa-05',
    slug: 'saga-poseidon',
    etapaNumero: 5,
    totalEtapas: 11,
    tipo: 'serie',
    formato: 'Série clássica • ep. 100 a 114',
    aqui: false,
    titulo: 'Saga de Poseidon',
    sinopse:
      'Conflito subaquático pelos pilares dos sete mares contra os Generais Marinas; encerra a era de ouro exibida na TV Manchete.',
    ondeEncaixar: 'Logo após Asgard.',
    heroImage: '/assets/heroes/saga-poseidon.jpg',
  },
  {
    etapaId: 'etapa-06',
    slug: 'filme-abel',
    etapaNumero: 6,
    totalEtapas: 11,
    tipo: 'filme',
    formato: 'Filme • 75 min',
    aqui: false,
    titulo: 'Filme 3: A Lenda dos Defensores de Atena (Abel)',
    sinopse:
      'O ápice técnico do traço clássico de Shingo Araki: Cavaleiros de Ouro ressuscitados, ritmo ágil e trilha sonora magistral de Seiji Yokoyama.',
    ondeEncaixar: 'Logo após Poseidon (o melhor momento para assistir ao melhor filme).',
    heroImage: '/assets/heroes/filme-abel.jpg',
  },
  {
    etapaId: 'etapa-07',
    slug: 'filme-lucifer',
    etapaNumero: 7,
    totalEtapas: 11,
    tipo: 'filme',
    formato: 'Filme • 45 min',
    aqui: false,
    titulo: 'Filme 4: Os Guerreiros do Armagedon (Lúcifer)',
    sinopse:
      'Filme curto e sombrio; encerra o ciclo de longas clássicos dos anos 80 e 90 com a vitória sobre o anjo caído.',
    ondeEncaixar: 'Opcional, logo antes de entrar na Saga de Hades.',
    heroImage: '/assets/heroes/filme-lucifer.jpg',
  },
  {
    etapaId: 'etapa-08',
    slug: 'hades-santuario',
    etapaNumero: 8,
    totalEtapas: 11,
    tipo: 'ova',
    formato: 'OVA • 13 episódios',
    aqui: false,
    titulo: 'Saga de Hades: Santuário',
    sinopse:
      'O auge da animação remasterizada; foco total nas lutas táticas, sacrifícios e dramas profundos dos Cavaleiros de Ouro.',
    ondeEncaixar: 'Imediatamente após Poseidon / Abel.',
    heroImage: '/assets/heroes/hades-santuario.jpg',
  },
  {
    etapaId: 'etapa-09',
    slug: 'hades-inferno-eliseos',
    etapaNumero: 9,
    totalEtapas: 11,
    tipo: 'ova',
    formato: 'OVA • 18 episódios',
    aqui: false,
    titulo: 'Saga de Hades: Inferno e Elíseos',
    sinopse:
      'Encerramento definitivo da história clássica original, levando a guerra santa até os Campos Elíseos e o despertar final de Atena.',
    ondeEncaixar: 'Sequência direta de Hades Santuário.',
    heroImage: '/assets/heroes/hades-inferno-eliseos.jpg',
  },
  {
    etapaId: 'etapa-10',
    slug: 'soul-of-gold',
    etapaNumero: 10,
    totalEtapas: 11,
    tipo: 'ona',
    formato: 'Série/ONA • 13 episódios',
    aqui: false,
    titulo: 'Alma de Ouro (Soul of Gold)',
    sinopse:
      'Foca exclusivamente nos 12 Cavaleiros de Ouro despertando em Asgard com armaduras divinas douradas.',
    ondeEncaixar: 'Após o ep. 12 de Hades Inferno (ou após concluir Hades).',
    heroImage: '/assets/heroes/soul-of-gold.jpg',
  },
  {
    etapaId: 'etapa-11',
    slug: 'lost-canvas',
    etapaNumero: 11,
    totalEtapas: 11,
    tipo: 'ova',
    formato: 'Série de OVAs • 26 episódios',
    aqui: false,
    titulo: 'The Lost Canvas',
    sinopse:
      'A Guerra Santa anterior (século XVIII); produção da TMS com padrão de arte cinematográfico e Cavaleiros de Ouro no auge de seu poder.',
    ondeEncaixar: 'Assistir como prequela independente após terminar o clássico.',
    heroImage: '/assets/heroes/lost-canvas.jpg',
  },
];
