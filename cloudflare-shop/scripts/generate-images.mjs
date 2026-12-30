/**
 * Generates the product illustrations used by the catalogue.
 *
 * Every product image is a self-contained SVG, so the shop has no binary
 * assets to manage and the illustrations stay crisp on every screen. The
 * generator is deterministic: running it twice produces the same files.
 *
 * Usage: node scripts/generate-images.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, 'public', 'images', 'products');
mkdirSync(outDir, { recursive: true });

const W = 800;
const H = 800;

const LEATHERS = {
  black: { base: '#232323', light: '#3d3d3d', dark: '#131313', stitch: '#6d6a63' },
  brown: { base: '#7a4a2c', light: '#9c6440', dark: '#54311b', stitch: '#d8b78f' },
  cognac: { base: '#a5663a', light: '#c28453', dark: '#76462a', stitch: '#f0d6b8' },
  tan: { base: '#c08b4e', light: '#d9a96c', dark: '#95633a', stitch: '#fbead0' },
  navy: { base: '#22304d', light: '#35486e', dark: '#16203a', stitch: '#93a7c9' },
  olive: { base: '#4d5238', light: '#666c4c', dark: '#363a26', stitch: '#b3ba95' },
  burgundy: { base: '#5d2230', light: '#7c3040', dark: '#42161f', stitch: '#c98a95' },
  grey: { base: '#6f7175', light: '#8b8d92', dark: '#535558', stitch: '#c6c8cc' },
  cream: { base: '#d9cdb6', light: '#e8dfcb', dark: '#b3a68d', stitch: '#8a7c63' },
  forest: { base: '#1f4436', light: '#2f5d4a', dark: '#143026', stitch: '#84b39b' },
};

function leather(name) {
  return LEATHERS[name] || LEATHERS.brown;
}

function grain(color, opacity = 0.06) {
  return `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" result="n"/>
    <feColorMatrix in="n" type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="${opacity}"/></feComponentTransfer>
    <feComposite operator="in" in2="SourceGraphic"/></filter>`;
}

function background(tone = 'cream') {
  const tones = {
    cream: ['#faf8f4', '#f1ece3'],
    sand: ['#f7f3ec', '#eae2d4'],
    blush: ['#faf5f2', '#f0e4dd'],
    mist: ['#f4f6f8', '#e6ebef'],
    slate: ['#f5f5f4', '#e7e6e3'],
  };
  const [a, b] = tones[tone] || tones.cream;
  return `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/>
    </linearGradient>
    ${grain()}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>`;
}

function shadow() {
  return `<ellipse cx="400" cy="640" rx="250" ry="34" fill="#000" opacity="0.08"/>`;
}

/** A leather belt laid flat with a metal buckle. */
function belt({ leatherName = 'brown', buckle = 'gold' }) {
  const l = leather(leatherName);
  const metals = {
    gold: ['#d8b25f', '#f0d494', '#a8842f'],
    silver: ['#c9ccd2', '#f0f2f5', '#949aa3'],
    gunmetal: ['#5c6169', '#8d939c', '#3d4148'],
    brass: ['#c9a15a', '#e8cd93', '#9d7a35'],
  };
  const [m1, m2, m3] = metals[buckle] || metals.gold;

  const top = 288;
  const height = 224;
  const bottom = top + height;
  const tipX = 96;
  const strapX = 600;

  const strap = `
    <path d="M${tipX + 34} ${top + 14} L${strapX} ${top} L${strapX} ${bottom} L${tipX + 34} ${bottom - 14}
             Q${tipX} ${bottom - 34} ${tipX} ${(top + bottom) / 2} Q${tipX} ${top + 34} ${tipX + 34} ${top + 14} Z"
          fill="${l.base}"/>
    <path d="M${tipX + 34} ${top + 14} L${strapX} ${top} L${strapX} ${top + 26} L${tipX + 40} ${top + 38}
             Q${tipX + 8} ${top + 52} ${tipX + 6} ${(top + bottom) / 2}
             L${tipX + 12} ${(top + bottom) / 2} Q${tipX + 16} ${top + 52} ${tipX + 46} ${top + 40}
             L${strapX} ${top + 28} L${strapX} ${top} Z" fill="${l.light}" opacity="0.45"/>
    <path d="M${strapX} ${bottom - 30} L${tipX + 40} ${bottom - 16} Q${tipX + 8} ${bottom - 4} ${tipX + 6} ${(top + bottom) / 2}
             L${tipX + 14} ${(top + bottom) / 2} Q${tipX + 18} ${bottom - 18} ${tipX + 52} ${bottom - 28}
             L${strapX} ${bottom} Z" fill="${l.dark}" opacity="0.55"/>
    <path d="M${tipX + 46} ${top + 30} L${strapX - 14} ${top + 16} L${strapX - 14} ${bottom - 16} L${tipX + 46} ${bottom - 30}
             Q${tipX + 22} ${(top + bottom) / 2} ${tipX + 46} ${top + 30} Z"
          fill="none" stroke="${l.stitch}" stroke-width="2.5" stroke-dasharray="11 10" opacity="0.75"/>`;

  const holes = [0, 1, 2, 3, 4].map((i) => `
    <ellipse cx="${176 + i * 46}" cy="${(top + bottom) / 2}" rx="10" ry="9" fill="${l.dark}"/>
    <ellipse cx="${176 + i * 46}" cy="${(top + bottom) / 2 - 2}" rx="8" ry="6" fill="#000" opacity="0.35"/>`).join('');

  const keeper = `
    <rect x="472" y="${top - 12}" width="34" height="${height + 24}" rx="6" fill="${l.dark}" opacity="0.85"/>
    <rect x="472" y="${top - 12}" width="34" height="10" rx="4" fill="${l.light}" opacity="0.35"/>`;

  const frame = `
    <path fill-rule="evenodd"
          d="M556 ${top - 26} h132 a18 18 0 0 1 18 18 v${height + 16} a18 18 0 0 1 -18 18 h-132
             a18 18 0 0 1 -18 -18 v-${height + 16} a18 18 0 0 1 18 -18 z
             M584 ${top + 2} v${height - 36} h88 v-${height - 36} z"
          fill="url(#metal)" stroke="${m3}" stroke-width="3"/>
    <path d="M556 ${top - 26} h132 a18 18 0 0 1 18 18 v14 h-18 v-14 a0 0 0 0 0 0 -0 -2 h-114 a0 0 0 0 0 -0 2 v-14 z"
          fill="${m2}" opacity="0.45"/>
    <rect x="520" y="${(top + bottom) / 2 - 7}" width="96" height="14" rx="7" fill="url(#metal)" stroke="${m3}" stroke-width="2"/>
    <circle cx="612" cy="${(top + bottom) / 2}" r="11" fill="${m3}"/>`;

  return `<defs>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${m2}"/><stop offset="0.5" stop-color="${m1}"/><stop offset="1" stop-color="${m3}"/>
    </linearGradient>
  </defs>
  ${strap}${holes}${keeper}${frame}
  <path d="M${tipX + 34} ${top + 14} L${strapX} ${top} L${strapX} ${bottom} L${tipX + 34} ${bottom - 14}
           Q${tipX} ${bottom - 34} ${tipX} ${(top + bottom) / 2} Q${tipX} ${top + 34} ${tipX + 34} ${top + 14} Z"
        fill="#000" filter="url(#grain)" opacity="0.45"/>`;
}

/** A structured leather handbag. */
function bag({ leatherName = 'brown', buckle = 'gold', flap = true }) {
  const l = leather(leatherName);
  const [m1, m2, m3] = { gold: ['#d8b25f', '#f0d494', '#a8842f'], silver: ['#c9ccd2', '#f0f2f5', '#949aa3'], gunmetal: ['#5c6169', '#8d939c', '#3d4148'] }[buckle] || ['#d8b25f', '#f0d494', '#a8842f'];
  return `
  <g>
    <path d="M258 262 C 258 128, 542 128, 542 262" fill="none" stroke="${l.dark}" stroke-width="17" stroke-linecap="round"/>
    <path d="M266 250 C 268 140, 532 140, 534 250" fill="none" stroke="${l.light}" stroke-width="6" stroke-linecap="round" opacity="0.45"/>
    <path d="M215 250 h370 q28 0 34 30 l26 250 q6 60 -55 60 h-380 q-61 0 -55 -60 l26 -250 q6 -30 34 -30 z"
          fill="${l.base}"/>
    <path d="M215 250 h370 q28 0 34 30 l6 58 h-460 l6 -58 q6 -30 34 -30 z" fill="${l.light}" opacity="0.5"/>
    <path d="M228 600 h344 q-12 34 -55 34 h-234 q-43 0 -55 -34 z" fill="${l.dark}" opacity="0.6"/>
    ${flap ? `<path d="M205 330 h390 l-14 130 q-3 26 -30 26 h-302 q-27 0 -30 -26 z" fill="${l.light}" opacity="0.75"/>
      <path d="M205 330 h390" stroke="${l.stitch}" stroke-width="2.5" stroke-dasharray="10 9" opacity="0.8"/>
      <rect x="360" y="416" width="80" height="52" rx="8" fill="url(#metal)" stroke="${m3}" stroke-width="3"/>
      <circle cx="400" cy="442" r="11" fill="${m3}"/>` : ''}
    <path d="M225 320 h350" stroke="${l.stitch}" stroke-width="2" stroke-dasharray="10 9" opacity="0.6"/>
  </g>
  <defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${m2}"/><stop offset="0.5" stop-color="${m1}"/><stop offset="1" stop-color="${m3}"/>
  </linearGradient></defs>
  <rect x="200" y="240" width="400" height="360" fill="#000" filter="url(#grain)" opacity="0.45"/>`;
}

/** A slim wallet, slightly open. */
function wallet({ leatherName = 'brown', buckle = 'gold' }) {
  const l = leather(leatherName);
  return `
  <g transform="rotate(-6 400 400)">
    <rect x="180" y="300" width="440" height="230" rx="16" fill="${l.base}"/>
    <rect x="180" y="300" width="440" height="34" rx="16" fill="${l.light}" opacity="0.55"/>
    <rect x="198" y="318" width="404" height="196" rx="10" fill="none" stroke="${l.stitch}"
          stroke-width="2" stroke-dasharray="10 9" opacity="0.7"/>
    <rect x="212" y="270" width="270" height="210" rx="14" fill="${l.dark}"/>
    <rect x="226" y="288" width="242" height="174" rx="10" fill="${l.light}" opacity="0.25"/>
    <g opacity="0.75">
      <rect x="250" y="300" width="150" height="52" rx="6" fill="#f6f3ec" opacity="0.9"/>
      <rect x="250" y="366" width="150" height="52" rx="6" fill="#f6f3ec" opacity="0.75"/>
      <rect x="250" y="432" width="110" height="20" rx="5" fill="#c9a15a" opacity="0.85"/>
    </g>
    <circle cx="600" cy="415" r="15" fill="${l.light}"/>
  </g>
  <rect x="180" y="270" width="440" height="260" fill="#000" filter="url(#grain)" opacity="0.4"/>`;
}

/** A key ring with a small charm. */
function keychain({ leatherName = 'brown', buckle = 'gold' }) {
  const l = leather(leatherName);
  const [m1, m2, m3] = { gold: ['#d8b25f', '#f0d494', '#a8842f'], silver: ['#c9ccd2', '#f0f2f5', '#949aa3'] }[buckle] || ['#d8b25f', '#f0d494', '#a8842f'];
  return `
  <g>
    <circle cx="400" cy="250" r="52" fill="none" stroke="url(#metal)" stroke-width="16"/>
    <rect x="368" y="292" width="64" height="46" rx="12" fill="url(#metal)" stroke="${m3}" stroke-width="3"/>
    <path d="M400 336 q-38 44 -38 92 l0 130 q0 26 26 26 l24 0 q26 0 26 -26 l0 -130 q0 -48 -38 -92 z"
          fill="${l.base}"/>
    <path d="M400 336 q-38 44 -38 92 l0 30 l76 0 l0 -30 q0 -48 -38 -92 z" fill="${l.light}" opacity="0.55"/>
    <path d="M376 430 h48" stroke="${l.stitch}" stroke-width="2" stroke-dasharray="8 8" opacity="0.75"/>
    <circle cx="400" cy="470" r="10" fill="${l.stitch}" opacity="0.9"/>
  </g>
  <defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${m2}"/><stop offset="0.5" stop-color="${m1}"/><stop offset="1" stop-color="${m3}"/>
  </linearGradient></defs>
  <rect x="360" y="330" width="80" height="250" fill="#000" filter="url(#grain)" opacity="0.4"/>`;
}

/** A watch strap. */
function watchband({ leatherName = 'brown', buckle = 'silver' }) {
  const l = leather(leatherName);
  const [m1, m2, m3] = { silver: ['#c9ccd2', '#f0f2f5', '#949aa3'], gold: ['#d8b25f', '#f0d494', '#a8842f'] }[buckle] || ['#c9ccd2', '#f0f2f5', '#949aa3'];
  return `
  <g>
    <rect x="250" y="170" width="300" height="180" rx="26" fill="${l.base}"/>
    <rect x="250" y="170" width="300" height="30" rx="26" fill="${l.light}" opacity="0.5"/>
    <rect x="270" y="192" width="260" height="136" rx="16" fill="none" stroke="${l.stitch}"
          stroke-width="2" stroke-dasharray="9 9" opacity="0.7"/>
    <rect x="250" y="360" width="300" height="270" rx="20" fill="${l.base}"/>
    <rect x="250" y="360" width="300" height="26" rx="20" fill="${l.light}" opacity="0.45"/>
    <g>
      <rect x="330" y="330" width="140" height="46" rx="8" fill="url(#metal)" stroke="${m3}" stroke-width="3"/>
      <rect x="330" y="540" width="140" height="46" rx="8" fill="url(#metal)" stroke="${m3}" stroke-width="3"/>
    </g>
    <g opacity="0.8">
      <circle cx="400" cy="420" r="9" fill="${l.dark}"/>
      <circle cx="400" cy="460" r="9" fill="${l.dark}"/>
      <circle cx="400" cy="500" r="9" fill="${l.dark}"/>
    </g>
  </g>
  <defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${m2}"/><stop offset="0.5" stop-color="${m1}"/><stop offset="1" stop-color="${m3}"/>
  </linearGradient></defs>
  <rect x="250" y="170" width="300" height="460" fill="#000" filter="url(#grain)" opacity="0.42"/>`;
}

/** A gift set with a belt and a wallet. */
function giftSet({ leatherName = 'brown', buckle = 'gold' }) {
  const l = leather(leatherName);
  return `
  <g>
    <rect x="170" y="230" width="460" height="330" rx="20" fill="${l.base}"/>
    <rect x="170" y="230" width="460" height="330" rx="20" fill="none" stroke="${l.stitch}"
          stroke-width="2" stroke-dasharray="12 10" opacity="0.55"/>
    <rect x="170" y="230" width="460" height="70" rx="20" fill="${l.light}" opacity="0.5"/>
    <rect x="352" y="230" width="96" height="330" fill="#d8b25f" opacity="0.85"/>
    <rect x="352" y="230" width="96" height="330" fill="#000" filter="url(#grain)" opacity="0.35"/>
    <path d="M400 230 q-70 -70 -110 -10 q-26 40 12 70 q22 18 44 -6 q24 -26 54 -54 z" fill="#d8b25f"/>
    <path d="M400 230 q70 -70 110 -10 q26 40 -12 70 q-22 18 -44 -6 q-24 -26 -54 -54 z" fill="#e0b96e"/>
    <g transform="translate(0 8)">
      <rect x="230" y="360" width="150" height="120" rx="12" fill="${l.dark}"/>
      <rect x="230" y="360" width="150" height="120" rx="12" fill="none" stroke="${l.stitch}"
            stroke-width="2" stroke-dasharray="8 8" opacity="0.7"/>
    </g>
    <g transform="translate(0 -6)">
      <rect x="430" y="380" width="150" height="46" rx="10" fill="${l.base}"/>
      <rect x="470" y="426" width="70" height="34" rx="6" fill="url(#metal)"/>
    </g>
  </g>
  <defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f0d494"/><stop offset="0.5" stop-color="#d8b25f"/><stop offset="1" stop-color="#a8842f"/>
  </linearGradient></defs>
  <rect x="170" y="230" width="460" height="330" fill="#000" filter="url(#grain)" opacity="0.4"/>`;
}

const KINDS = {
  belt: (o) => belt(o),
  bag: (o) => bag(o),
  wallet: (o) => wallet(o),
  keychain: (o) => keychain(o),
  watchband: (o) => watchband(o),
  set: (o) => giftSet(o),
};

// Each illustration is drawn around its own centre, so a per-kind transform
// brings it to the middle of the square canvas.
const FRAMING = {
  belt: { scale: 1.22, x: -120, y: -95 },
  bag: { scale: 1.38, x: -145, y: -150 },
  wallet: { scale: 1.42, x: -165, y: -165 },
  keychain: { scale: 1.62, x: -245, y: -255 },
  watchband: { scale: 1.4, x: -160, y: -180 },
  set: { scale: 1.38, x: -145, y: -100 },
};

const TONES = ['cream', 'sand', 'blush', 'mist', 'slate'];

function build(index, spec) {
  const draw = KINDS[spec.kind] || KINDS.belt;
  const tone = TONES[index % TONES.length];
  const frame = FRAMING[spec.kind] || FRAMING.belt;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${spec.label || 'محصول'}">
  ${background(tone)}
  <g transform="translate(${frame.x} ${frame.y}) scale(${frame.scale})">
    ${shadow()}
    ${draw(spec)}
  </g>
</svg>`;
  const name = `p-${String(index).padStart(2, '0')}.svg`;
  writeFileSync(join(outDir, name), svg);
  return `/images/products/${name}`;
}

// The catalogue is the single source of truth, so the illustration order
// always matches the seed file.
const { PRODUCTS } = await import('./catalog.mjs');

PRODUCTS.forEach((product, index) => {
  const spec = {
    kind: product.art?.kind || 'belt',
    leatherName: product.art?.leatherName || 'brown',
    buckle: product.art?.buckle || 'gold',
    flap: product.art?.flap !== false,
    label: product.title,
  };
  build(index + 1, spec);
});

console.log(`Generated ${PRODUCTS.length} product illustrations in ${outDir}`);
