export const THEME_PRESETS = [
  {
    id: 'sage-linen',
    name: 'Sage & Linen',
    bg: '#F8F7F4',
    accent: '#6F8F83',
    wash: '#E7F0EC',
  },
  {
    id: 'dusty-rose',
    name: 'Dusty Rose',
    bg: '#FAF6F4',
    accent: '#B57E87',
    wash: '#F3E6E8',
  },
  {
    id: 'periwinkle-mist',
    name: 'Periwinkle Mist',
    bg: '#F4F6FA',
    accent: '#7288AD',
    wash: '#E6ECF5',
  },
  {
    id: 'warm-peach',
    name: 'Warm Peach',
    bg: '#FAF7F2',
    accent: '#C28C70',
    wash: '#F5EAE3',
  },
  {
    id: 'lavender-slate',
    name: 'Lavender Slate',
    bg: '#F7F6FA',
    accent: '#8A7FA4',
    wash: '#ECE9F4',
  },
];

export const VALID_THEME_IDS = new Set(THEME_PRESETS.map((t) => t.id));
