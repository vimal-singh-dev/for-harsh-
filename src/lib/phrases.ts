export interface LovePhrase {
  id: string;
  lang: string;
  text: string;
  short: string;
  roman?: string;
  hue: number; // 0..1 relative hue accent bias
  colorHex: string; // personalized radiant color for picked-up phrase
  rtl?: boolean;
}

export interface PaletteTheme {
  id: 'prism' | 'champagne' | 'moonrose' | 'aurora';
  name: string;
  swatch: string;
  c1: [number, number, number];
  c2: [number, number, number];
  c3: [number, number, number];
  c4: [number, number, number];
  gradientCss: string;
  glowRgba: string;
}

export const PALETTES: PaletteTheme[] = [
  {
    id: 'prism',
    name: 'Rose Prism',
    swatch: 'linear-gradient(135deg, #ff5d9e 0%, #ffd27d 50%, #c084fc 100%)',
    c1: [1.0, 0.42, 0.68],
    c2: [1.0, 0.82, 0.48],
    c3: [0.80, 0.50, 1.0],
    c4: [1.0, 0.96, 0.98],
    gradientCss: 'linear-gradient(110deg, #fff6fa 0%, #ff8fc0 28%, #ffe09a 58%, #d7a6ff 84%, #fff6fa 100%)',
    glowRgba: 'rgba(255, 118, 174, 0.58)',
  },
  {
    id: 'champagne',
    name: 'Champagne Gold',
    swatch: 'linear-gradient(135deg, #fff1d0 0%, #f5b963 55%, #e8896b 100%)',
    c1: [1.0, 0.84, 0.52],
    c2: [1.0, 0.64, 0.44],
    c3: [1.0, 0.95, 0.82],
    c4: [0.96, 0.52, 0.64],
    gradientCss: 'linear-gradient(110deg, #fffdf4 0%, #ffe39e 35%, #f8a77b 68%, #fff1d0 100%)',
    glowRgba: 'rgba(248, 192, 108, 0.56)',
  },
  {
    id: 'moonrose',
    name: 'Crimson Velvet',
    swatch: 'linear-gradient(135deg, #ff476f 0%, #ffa8c5 55%, #ffdaea 100%)',
    c1: [1.0, 0.30, 0.48],
    c2: [1.0, 0.68, 0.80],
    c3: [0.92, 0.28, 0.62],
    c4: [1.0, 0.90, 0.93],
    gradientCss: 'linear-gradient(110deg, #fff2f6 0%, #ff6b92 36%, #ffc1d6 68%, #fff2f6 100%)',
    glowRgba: 'rgba(255, 78, 118, 0.58)',
  },
  {
    id: 'aurora',
    name: 'Midnight Lavender',
    swatch: 'linear-gradient(135deg, #b89aff 0%, #f9a8d4 55%, #fde68a 100%)',
    c1: [0.76, 0.62, 1.0],
    c2: [0.98, 0.64, 0.84],
    c3: [1.0, 0.86, 0.62],
    c4: [0.94, 0.92, 1.0],
    gradientCss: 'linear-gradient(110deg, #f8f5ff 0%, #d4b8ff 32%, #f9a8d4 66%, #ffe6a8 100%)',
    glowRgba: 'rgba(184, 154, 255, 0.56)',
  },
];

// Exactly 56 genuine translations preserving Gauri — packs cleanly into a 7×8 atlas grid
export const LOVE_PHRASES: LovePhrase[] = [
  { id: 'en', lang: 'English', text: 'I love you, Gauri.', short: 'I love you, Gauri.', hue: 0.06, colorHex: '#ff96c3' },
  { id: 'hi', lang: 'Hindi', text: 'मैं तुमसे प्यार करता हूँ, गौरी।', short: 'मैं तुमसे प्यार करता हूँ, गौरी।', roman: 'Main tumse pyaar karta hoon, Gauri', hue: 0.14, colorHex: '#ffd185' },
  { id: 'fr', lang: 'French', text: "Je t'aime, Gauri.", short: "Je t'aime, Gauri.", hue: 0.78, colorHex: '#d7a8ff' },
  { id: 'es', lang: 'Spanish', text: 'Te amo, Gauri.', short: 'Te amo, Gauri.', hue: 0.02, colorHex: '#ff89ab' },
  { id: 'it', lang: 'Italian', text: 'Ti amo, Gauri.', short: 'Ti amo, Gauri.', hue: 0.24, colorHex: '#ffbd88' },
  { id: 'de', lang: 'German', text: 'Ich liebe dich, Gauri.', short: 'Ich liebe dich, Gauri.', hue: 0.66, colorHex: '#cbb0ff' },
  { id: 'ko', lang: 'Korean', text: '사랑해, Gauri.', short: '사랑해, Gauri.', roman: 'Saranghae, Gauri', hue: 0.86, colorHex: '#ffa8d8' },
  { id: 'ja', lang: 'Japanese', text: '愛してる、Gauri。', short: '愛してる、Gauri。', roman: 'Aishiteru, Gauri', hue: 0.92, colorHex: '#ff9cc4' },
  { id: 'zh', lang: 'Chinese', text: '我爱你，Gauri。', short: '我爱你，Gauri。', roman: 'Wǒ ài nǐ, Gauri', hue: 0.18, colorHex: '#ffe099' },
  { id: 'ru', lang: 'Russian', text: 'Я люблю тебя, Gauri.', short: 'Я люблю тебя, Gauri.', roman: 'Ya lyublyu tebya, Gauri', hue: 0.72, colorHex: '#d0a8ff' },
  { id: 'pt', lang: 'Portuguese', text: 'Eu te amo, Gauri.', short: 'Eu te amo, Gauri.', hue: 0.34, colorHex: '#ffc5a1' },
  { id: 'ar', lang: 'Arabic', text: 'أحبك يا Gauri.', short: 'أحبك يا Gauri.', roman: 'Uhibbuki ya Gauri', hue: 0.42, colorHex: '#ffd89e', rtl: true },
  { id: 'sa', lang: 'Sanskrit', text: 'त्वां प्रेमामि, गौरी।', short: 'त्वां प्रेमामि, गौरी।', roman: 'Tvām premāmi, Gauri', hue: 0.12, colorHex: '#ffdf8c' },
  { id: 'gu', lang: 'Gujarati', text: 'હું તને પ્રેમ કરું છું, ગૌરી.', short: 'હું તને પ્રેમ કરું છું, ગૌરી.', roman: 'Hun tane prem karun chhun, Gauri', hue: 0.30, colorHex: '#ffbe98' },
  { id: 'bn', lang: 'Bengali', text: 'আমি তোমায় ভালোবাসি, গৌরী।', short: 'আমি তোমায় ভালোবাসি, গৌরী।', roman: 'Ami tomay bhalobashi, Gauri', hue: 0.58, colorHex: '#e2a8ff' },
  { id: 'ta', lang: 'Tamil', text: 'நான் உன்னை காதலிக்கிறேன், Gauri.', short: 'நான் உன்னை காதலிக்கிறேன், Gauri', roman: 'Naan unnai kaadhalikkiren, Gauri', hue: 0.46, colorHex: '#ffb0cb' },
  { id: 'te', lang: 'Telugu', text: 'నేను నిన్ను ప్రేమిస్తున్నాను, Gauri.', short: 'నేను నిన్ను ప్రేమిస్తున్నాను, Gauri', roman: 'Nenu ninnu premisthunnanu, Gauri', hue: 0.20, colorHex: '#ffd28e' },
  { id: 'mr', lang: 'Marathi', text: 'मी तुझ्यावर प्रेम करतो, गौरी.', short: 'मी तुझ्यावर प्रेम करतो, गौरी.', roman: 'Mi tujhyavar prem karto, Gauri', hue: 0.62, colorHex: '#cfa8ff' },
  { id: 'pa', lang: 'Punjabi', text: 'ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ, ਗੌਰੀ।', short: 'ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ, ਗੌਰੀ', roman: 'Main tainu pyaar karda haan, Gauri', hue: 0.10, colorHex: '#ffd98a' },
  { id: 'kn', lang: 'Kannada', text: 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ, Gauri.', short: 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ, Gauri', roman: 'Naanu ninnannu preethisutthene, Gauri', hue: 0.52, colorHex: '#f5a8dd' },
  { id: 'ml', lang: 'Malayalam', text: 'ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു, Gauri.', short: 'ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു, Gauri', roman: 'Njan ninne snehikkunnu, Gauri', hue: 0.76, colorHex: '#d9b3ff' },
  { id: 'ur', lang: 'Urdu', text: 'مجھے تم سے پیار ہے، گوری۔', short: 'مجھے تم سے پیار ہے، گوری۔', roman: 'Mujhe tumse pyaar hai, Gauri', hue: 0.84, colorHex: '#ffadd2', rtl: true },
  { id: 'ne', lang: 'Nepali', text: 'म तिमीलाई माया गर्छु, गौरी।', short: 'म तिमीलाई माया गर्छु, गौरी।', roman: 'Ma timilai maya garchhu, Gauri', hue: 0.54, colorHex: '#f6a8d0' },
  { id: 'or', lang: 'Odia', text: 'ମୁଁ ତୁମକୁ ଭଲ ପାଏ, Gauri.', short: 'ମୁଁ ତୁମକୁ ଭଲ ପାଏ, Gauri.', roman: 'Mu tumaku bhala pae, Gauri', hue: 0.80, colorHex: '#e3b8ff' },
  { id: 'as', lang: 'Assamese', text: 'মই তোমাক ভাল পাওঁ, Gauri.', short: 'মই তোমাক ভাল পাওঁ, Gauri.', roman: 'Moi tomak bhal paon, Gauri', hue: 0.28, colorHex: '#ffd0a6' },
  { id: 'el', lang: 'Greek', text: "Σ' αγαπώ, Gauri.", short: "Σ' αγαπώ, Gauri.", roman: "S'agapo, Gauri", hue: 0.40, colorHex: '#ffb5d1' },
  { id: 'th', lang: 'Thai', text: 'ฉันรักคุณ, Gauri.', short: 'ฉันรักคุณ, Gauri.', roman: 'Chan rak khun, Gauri', hue: 0.74, colorHex: '#d8b0ff' },
  { id: 'tr', lang: 'Turkish', text: 'Seni seviyorum, Gauri.', short: 'Seni seviyorum, Gauri.', hue: 0.04, colorHex: '#ff96b8' },
  { id: 'vi', lang: 'Vietnamese', text: 'Anh yêu em, Gauri.', short: 'Anh yêu em, Gauri.', hue: 0.32, colorHex: '#ffd59a' },
  { id: 'he', lang: 'Hebrew', text: 'אני אוהב אותך, Gauri.', short: 'אני אוהב אותך, Gauri.', roman: 'Ani ohev otach, Gauri', hue: 0.48, colorHex: '#f0b8ff', rtl: true },
  { id: 'fa', lang: 'Persian', text: 'دوستت دارم، Gauri.', short: 'دوستت دارم، Gauri.', roman: 'Dooset daram, Gauri', hue: 0.64, colorHex: '#ffbad6', rtl: true },
  { id: 'sv', lang: 'Swedish', text: 'Jag älskar dig, Gauri.', short: 'Jag älskar dig, Gauri.', hue: 0.16, colorHex: '#ffe3a3' },
  { id: 'nl', lang: 'Dutch', text: 'Ik hou van jou, Gauri.', short: 'Ik hou van jou, Gauri.', hue: 0.36, colorHex: '#ffc3aa' },
  { id: 'id', lang: 'Indonesian', text: 'Aku cinta kamu, Gauri.', short: 'Aku cinta kamu, Gauri.', hue: 0.68, colorHex: '#d6b4ff' },
  { id: 'ms', lang: 'Malay', text: 'Saya cinta padamu, Gauri.', short: 'Saya cinta padamu, Gauri.', hue: 0.88, colorHex: '#ffa8cf' },
  { id: 'tl', lang: 'Tagalog', text: 'Mahal kita, Gauri.', short: 'Mahal kita, Gauri.', hue: 0.08, colorHex: '#ffa1c0' },
  { id: 'sw', lang: 'Swahili', text: 'Nakupenda, Gauri.', short: 'Nakupenda, Gauri.', hue: 0.26, colorHex: '#ffce99' },
  { id: 'pl', lang: 'Polish', text: 'Kocham cię, Gauri.', short: 'Kocham cię, Gauri.', hue: 0.44, colorHex: '#ffb3d4' },
  { id: 'uk', lang: 'Ukrainian', text: 'Я тебе кохаю, Gauri.', short: 'Я тебе кохаю, Gauri.', roman: 'Ya tebe kokhayu, Gauri', hue: 0.70, colorHex: '#d2adff' },
  { id: 'hu', lang: 'Hungarian', text: 'Szeretlek, Gauri.', short: 'Szeretlek, Gauri.', hue: 0.94, colorHex: '#ff9ec8' },
  { id: 'ro', lang: 'Romanian', text: 'Te iubesc, Gauri.', short: 'Te iubesc, Gauri.', hue: 0.11, colorHex: '#ffdc9c' },
  { id: 'cs', lang: 'Czech', text: 'Miluji tě, Gauri.', short: 'Miluji tě, Gauri.', hue: 0.33, colorHex: '#ffc8aa' },
  { id: 'fi', lang: 'Finnish', text: 'Rakastan sinua, Gauri.', short: 'Rakastan sinua, Gauri.', hue: 0.56, colorHex: '#e6b2ff' },
  { id: 'no', lang: 'Norwegian', text: 'Jeg elsker deg, Gauri.', short: 'Jeg elsker deg, Gauri.', hue: 0.60, colorHex: '#d9b8ff' },
  { id: 'da', lang: 'Danish', text: 'Jeg elsker dig, Gauri.', short: 'Jeg elsker dig, Gauri.', hue: 0.82, colorHex: '#ffb3dc' },
  { id: 'hr', lang: 'Croatian', text: 'Volim te, Gauri.', short: 'Volim te, Gauri.', hue: 0.22, colorHex: '#ffd796' },
  { id: 'ga', lang: 'Irish', text: 'Tá grá agam duit, Gauri.', short: 'Tá grá agam duit, Gauri.', hue: 0.50, colorHex: '#f5b0da' },
  { id: 'cy', lang: 'Welsh', text: "Rwy'n dy garu di, Gauri.", short: "Rwy'n dy garu di, Gauri.", hue: 0.71, colorHex: '#cdb0ff' },
  { id: 'is', lang: 'Icelandic', text: 'Ég elska þig, Gauri.', short: 'Ég elska þig, Gauri.', hue: 0.96, colorHex: '#ffa0c6' },
  { id: 'ka', lang: 'Georgian', text: 'მიყვარხარ, Gauri.', short: 'მიყვარხარ, Gauri.', roman: 'Miq’varkhar, Gauri', hue: 0.15, colorHex: '#ffdca1' },
  { id: 'hy', lang: 'Armenian', text: 'Սիրում եմ քեզ, Gauri.', short: 'Սիրում եմ քեզ, Gauri.', roman: 'Sirum em k’ez, Gauri', hue: 0.39, colorHex: '#ffc0b8' },
  { id: 'haw', lang: 'Hawaiian', text: 'Aloha wau iā ʻoe, Gauri.', short: 'Aloha wau iā ʻoe, Gauri.', hue: 0.63, colorHex: '#d8b4ff' },
  { id: 'mi', lang: 'Maori', text: 'Aroha ahau ki a koe, Gauri.', short: 'Aroha ahau ki a koe, Gauri.', hue: 0.81, colorHex: '#ffb0d6' },
  { id: 'la', lang: 'Latin', text: 'Te amo, Gauri.', short: 'Te amo, Gauri.', hue: 0.50, colorHex: '#ffe1a8' },
  { id: 'sk', lang: 'Slovak', text: 'Ľúbim ťa, Gauri.', short: 'Ľúbim ťa, Gauri.', hue: 0.29, colorHex: '#ffd09f' },
  { id: 'sl', lang: 'Slovenian', text: 'Ljubim te, Gauri.', short: 'Ljubim te, Gauri.', hue: 0.43, colorHex: '#ffb6d2' },
];
