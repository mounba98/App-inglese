// Icone disegnate a mano (viewBox 24x24, tratto continuo). Nessun file esterno: tutto resta offline.
export const ICONE = {
  lezione: ['M4 5.5C6.5 4.4 9.6 4.5 12 6.2v13C9.6 17.6 6.5 17.5 4 18.6z', 'M20 5.5c-2.5-1.1-5.6-1-8 .7v13c2.4-1.6 5.5-1.7 8-.6z'],
  ripasso: ['M20 11.5A8 8 0 0 0 5.7 7L4 8.8', 'M4 4v4.8h4.8', 'M4 12.5A8 8 0 0 0 18.3 17l1.7-1.8', 'M20 20v-4.8h-4.8'],
  elenco: ['M9.5 6.5H20', 'M9.5 12H20', 'M9.5 17.5H20', 'M4.5 6.5h.01', 'M4.5 12h.01', 'M4.5 17.5h.01'],
  numeri: ['M9.5 4 7.5 20', 'M16.5 4l-2 16', 'M4.5 9h16', 'M3.5 15h16'],
  allenamento: ['M13 3 5.5 13.5H11L10 21l7.5-10.5H12z'],
  argomenti: ['M4.5 4.5h6v6h-6z', 'M13.5 4.5h6v6h-6z', 'M4.5 13.5h6v6h-6z', 'M13.5 13.5h6v6h-6z'],
  codice: ['M10.5 14.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', 'M9.5 11.5 20 5', 'M17.5 8l2 2.5', 'M14.5 9.5l1.8 2'],
  impostazioni: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M13 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0z', 'M7 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z'],
  indietro: ['M15 5l-7 7 7 7'],
  avanti: ['M9 5l7 7-7 7'],
  info: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'M12 11v6', 'M12 7.5h.01'],
  ascolto: ['M4 10v4h4l5 4V6l-5 4z', 'M16 9a4 4 0 0 1 0 6', 'M18.5 6.5a8 8 0 0 1 0 11'],
  chiudi: ['M6 6l12 12', 'M18 6 6 18'],
  spunta: ['M5 12.5l4.5 4.5L19 7.5'],
  lucchetto: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  utente: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20a7.5 7.5 0 0 1 15 0'],
};

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

// Icona in linea (colore del testo). Decorativa: nascosta ai lettori di schermo.
export function icona(nome, { size = 28, classe = '' } = {}) {
  const svg = el('svg', {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
    class: `icona ${classe}`.trim(),
  });
  for (const d of ICONE[nome] ?? []) svg.append(el('path', { d }));
  return svg;
}

// Il marchio dell'app: un fumetto con un piccolo sole.
export function marchio(size = 40) {
  const svg = el('svg', { viewBox: '0 0 48 48', width: size, height: size, 'aria-hidden': 'true', focusable: 'false', class: 'marchio-ico' });
  svg.append(
    el('rect', { x: 2, y: 2, width: 44, height: 44, rx: 12, fill: 'var(--primary)' }),
    el('path', { d: 'M13 14h22a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H25l-7 6v-6h-5a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z', fill: 'var(--primary-ink)' }),
    el('circle', { cx: 24, cy: 23, r: 5, fill: 'var(--sun)' }),
  );
  return svg;
}

// Illustrazione per la fine della lezione: un bollino con la spunta e coriandoli.
export function festa() {
  const svg = el('svg', { viewBox: '0 0 160 140', width: 168, height: 147, 'aria-hidden': 'true', focusable: 'false', class: 'festa' });
  const coriandoli = [
    [28, 38, 6, 'var(--sun)'], [132, 30, 5, 'var(--primary)'], [20, 92, 5, 'var(--primary)'], [140, 96, 7, 'var(--sun)'],
    [52, 14, 4, 'var(--err-soft)'], [112, 12, 4, 'var(--sun)'], [36, 122, 4, 'var(--sun)'], [124, 126, 4, 'var(--primary)'],
  ];
  coriandoli.forEach(([cx, cy, r, fill], i) => svg.append(el('circle', { cx, cy, r, fill, class: 'coriandolo', style: `--i:${i}` })));
  const g = el('g', { class: 'bollino' });
  g.append(
    el('circle', { cx: 80, cy: 70, r: 44, fill: 'var(--primary)' }),
    el('circle', { cx: 80, cy: 70, r: 44, fill: 'none', stroke: 'var(--sun)', 'stroke-width': 5, opacity: 0.9 }),
    el('path', { d: 'M60 71l14 14 27-30', fill: 'none', stroke: 'var(--primary-ink)', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  );
  svg.append(g);
  return svg;
}
