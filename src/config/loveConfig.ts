/**
 * Simple editable configuration for A Thousand Ways to Love You — For Gauri.
 * Customize the recipient name, opening line, personal love letter, or portrait photo here.
 */
export const LOVE_CONFIG = {
  recipientName: 'Gauri',
  appTitle: 'A Thousand Ways to Love You — For Gauri',
  shortTitle: 'For Gauri',
  photoUrl: '/assets/aistudio/gauri_portrait.jpg',
  openingQuote:
    'I could say it in a thousand different ways, but every language would still lead me to you.',
  loveLetterTitle: 'For Gauri',
  loveLetterParagraphs: [
    'Gauri,',
    'If every language in this world had a different way to say I love you, I would learn them all. Even then, no combination of words could truly explain how special you are to me.',
    'So I made something where every little word, every sparkle, and every piece of this portrait carries the same meaning.',
    'I love you.',
  ],
  hotspots: [
    {
      id: 'eyes' as const,
      label: 'Eyes',
      u: 0.45,
      v: 0.74,
      radius: 0.105,
      message: 'Every glance feels like home, Gauri.',
      accent: 'lavender' as const,
    },
    {
      id: 'eyes-r' as const,
      label: 'Eyes',
      u: 0.52,
      v: 0.69,
      radius: 0.105,
      message: 'The brightest constellations live in your eyes.',
      accent: 'lavender' as const,
    },
    {
      id: 'smile' as const,
      label: 'Smile',
      u: 0.40,
      v: 0.66,
      radius: 0.115,
      message: 'Your smile is my favorite language.',
      accent: 'rose' as const,
    },
    {
      id: 'nosering' as const,
      label: 'Bindi',
      u: 0.51,
      v: 0.75,
      radius: 0.085,
      message: 'A tiny golden spark that outshines the stars.',
      accent: 'gold' as const,
    },
  ],
};
