/** Writes the example replacement body SVGs for brand-examples/nordlys. */
import { writeFileSync } from 'node:fs';
import { DEFAULT_FIGURE } from '../src/bodychart/figure';

const extra = {
  front: ['M80,90 C88,94 96,94 100,92 C104,94 112,94 120,90', 'M100,150 L100,158'],
  back: ['M74,112 C80,130 86,136 92,132', 'M126,112 C120,130 114,136 108,132'],
};
for (const view of ['front', 'back'] as const) {
  const art = DEFAULT_FIGURE[view];
  const paths = [...art.outline.map((d) => `  <path d="${d}"/>`), ...[...art.details, ...extra[view]].map((d) => `  <path class="detail" d="${d}"/>`)];
  writeFileSync(
    `brand-examples/nordlys/body-${view}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 440">\n  <!-- Example replacement body chart (${view}). Outline paths are filled; class="detail" paths are thin lines. -->\n${paths.join('\n')}\n</svg>\n`,
  );
}
