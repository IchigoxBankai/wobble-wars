export const PALETTE = {
  warmCream: '#FFF3DF',
  oceanTeal: '#65CFC5',
  coral: '#FF8279',
  butterYellow: '#FFD36E',
  lavender: '#B9A5EF',
  deepNavy: '#253449',
  softWhite: '#FFFDF9',
  skyMist: '#DCEFF5',
} as const;

export type WobbleSilhouette =
  | 'nubs'
  | 'fin'
  | 'crown'
  | 'bunny'
  | 'sprout'
  | 'cat'
  | 'cloud'
  | 'bow'
  | 'tuft'
  | 'horns';

export interface WobbleColorVariant {
  id: string;
  name: string;
  tagline: string;
  silhouette: WobbleSilhouette;
  primary: string;
  highlight: string;
  rim: string;
}

export const WOBBLE_COLORS: readonly WobbleColorVariant[] = [
  {
    id: 'coral',
    name: 'Puff',
    tagline: 'Bouncy, bold and always ready for a bump.',
    silhouette: 'nubs',
    primary: '#FF8279',
    highlight: '#FFB5AE',
    rim: '#E25B52',
  },
  {
    id: 'teal',
    name: 'Bloop',
    tagline: 'Chill vibes until the arena starts shrinking.',
    silhouette: 'fin',
    primary: '#65CFC5',
    highlight: '#A5EBE4',
    rim: '#3BA89E',
  },
  {
    id: 'butter',
    name: 'Butter',
    tagline: 'Pure sunshine with sneaky dash timing.',
    silhouette: 'crown',
    primary: '#FFD36E',
    highlight: '#FFE9AE',
    rim: '#E5AA35',
  },
  {
    id: 'lavender',
    name: 'Mochi',
    tagline: 'Dreamy, floaty and surprisingly fierce.',
    silhouette: 'bunny',
    primary: '#B9A5EF',
    highlight: '#DBD0FA',
    rim: '#8C74D1',
  },
  {
    id: 'mint',
    name: 'Sprout',
    tagline: 'Zesty, speedy and tough to corner.',
    silhouette: 'sprout',
    primary: '#7BE495',
    highlight: '#B4F3C3',
    rim: '#48B865',
  },
  {
    id: 'peach',
    name: 'Peppy',
    tagline: 'Warm, wild and charges straight ahead.',
    silhouette: 'cat',
    primary: '#FFA46B',
    highlight: '#FFC8A6',
    rim: '#E0793B',
  },
  {
    id: 'sky',
    name: 'Skippy',
    tagline: 'Light as a cloud, tricky as a breeze.',
    silhouette: 'cloud',
    primary: '#6EC1FF',
    highlight: '#AEDDFF',
    rim: '#3A94D9',
  },
  {
    id: 'berry',
    name: 'Berri',
    tagline: 'Sweet, bubbly and packed with rebound.',
    silhouette: 'bow',
    primary: '#FF8EC7',
    highlight: '#FFC2E1',
    rim: '#DC5B9D',
  },
  {
    id: 'white',
    name: 'Marshmallow',
    tagline: 'Soft, squishy and slightly unpredictable.',
    silhouette: 'tuft',
    primary: '#F6F7FB',
    highlight: '#FFFFFF',
    rim: '#CBD5E1',
  },
  {
    id: 'black',
    name: 'Onyx',
    tagline: 'Sleek shadow buddy with cool glowing eyes.',
    silhouette: 'horns',
    primary: '#2F3647',
    highlight: '#65CFC5',
    rim: '#1E2330',
  },
] as const;
