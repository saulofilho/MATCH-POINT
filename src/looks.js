// What a player can wear. A look is saved as plain choices; dress() turns it into paint.
export const SKIN = { 1: '#f0c4a0', 2: '#dda578', 3: '#c98a62', 4: '#a5694a', 5: '#7d4a33', 6: '#573224' };
export const HAIR = { black: '#141013', brown: '#4a2c1a', auburn: '#8a3a1c', blond: '#d6ab4e', grey: '#a9a8ae', pink: '#e0609c', blue: '#3a6ad0' };
export const CLOTH = { white: '#f3f0ee', black: '#1b1b22', red: '#c8202c', orange: '#e8782a', yellow: '#eac63a', green: '#2f8a4e', teal: '#17a0a0', blue: '#2a52c4', violet: '#7a48c0', pink: '#ec7fb0' };
export const STYLES = {
  hair: { short: 'Short', long: 'Long', tail: 'Ponytail', curly: 'Curly', shaved: 'Shaved' },
  hat: { none: 'None', cap: 'Cap', visor: 'Visor', band: 'Headband', bucket: 'Bucket' },
  shirt: { tee: 'T-shirt', stripe: 'Striped', tank: 'Tank top', long: 'Long sleeves' },
  legs: { shorts: 'Shorts', skirt: 'Skirt' },
  hand: { right: 'Right-handed', left: 'Left-handed' },
};
// Rows of the screen: a label, a style and a colour.
export const ROWS = [
  ['Skin', null, 'skin', SKIN], ['Hair', 'hair', 'hairColor', HAIR], ['Hat', 'hat', 'hatColor', CLOTH],
  ['Shirt', 'shirt', 'shirtColor', CLOTH], ['Legs', 'legs', 'legsColor', CLOTH],
  ['Stripes', null, 'trim', CLOTH], ['Racket', null, 'racket', CLOTH], ['Plays', 'hand', null, null],
];
export const FIRST = [
  { name: '', skin: '3', hair: 'short', hairColor: 'brown', hat: 'cap', hatColor: 'white', shirt: 'tee', shirtColor: 'white', legs: 'shorts', legsColor: 'white', trim: 'red', racket: 'red', hand: 'right' },
  { name: '', skin: '3', hair: 'long', hairColor: 'black', hat: 'none', hatColor: 'white', shirt: 'tee', shirtColor: 'black', legs: 'shorts', legsColor: 'white', trim: 'red', racket: 'red', hand: 'right' },
];
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Anything unknown in a saved look goes back to the first one.
export function tidy(saved, i) {
  const look = { ...FIRST[i] };
  if (!saved || typeof saved !== 'object') return look;
  if (typeof saved.name === 'string') look.name = saved.name.slice(0, 9);
  for (const [, style, colour, list] of ROWS) {
    if (style && own(STYLES[style], saved[style])) look[style] = saved[style];
    if (colour && own(list, saved[colour])) look[colour] = String(saved[colour]);
  }
  return look;
}
export function surprise(look, rng = Math.random) {
  const pick = o => { const k = Object.keys(o); return k[rng() * k.length | 0]; }, out = { ...look };
  for (const [, style, colour, list] of ROWS) { if (style && style !== 'hand') out[style] = pick(STYLES[style]); if (colour) out[colour] = pick(list); }
  return out;
}
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = [10, 10, 44]; return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map((v, i) => Math.round(v * k + t[i] * (1 - k))).join() + ')'; };
const two = (hex, k = 0.72) => [hex, shade(hex, k)];
export const dress = l => ({
  skin: two(SKIN[l.skin], 0.66), hair: HAIR[l.hairColor], hairDark: shade(HAIR[l.hairColor], 0.7), cut: l.hair,
  hat: l.hat, hatPaint: two(CLOTH[l.hatColor]), shirt: two(CLOTH[l.shirtColor]), top: l.shirt,
  shorts: two(CLOTH[l.legsColor]), skirt: l.legs === 'skirt', trim: CLOTH[l.trim], racket: CLOTH[l.racket],
});
