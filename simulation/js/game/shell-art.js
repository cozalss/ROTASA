// Decorative SVG for the shell: the campus shuttle bus and the drifting
// shuttle lines between campuses behind the title and pause screens.
// All of it is aria-hidden.

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
  children.forEach((c) => { if (c) el.append(c); });
  return el;
}

// The shuttle's parts in a 34 x 20 box, facing right: body, belt stripe,
// window band, windscreen, door and two wheels.
function busParts({ wheels = true } = {}) {
  return [
    svg('rect', { x: 1, y: 2, width: 32, height: 13, rx: 3, class: 'g-bus-body' }),
    svg('rect', { x: 1, y: 10.4, width: 32, height: 1.6, class: 'g-bus-stripe' }),
    svg('rect', { x: 3.4, y: 4.4, width: 19.6, height: 4.4, rx: 1, class: 'g-bus-window' }),
    svg('path', { d: 'M26.6 4.4h3.8a1.6 1.6 0 0 1 1.6 1.6v2.8h-5.4z', class: 'g-bus-window' }),
    svg('rect', { x: 24, y: 4.4, width: 1.8, height: 9.6, rx: 0.5, class: 'g-bus-door' }),
    wheels ? svg('circle', { cx: 8, cy: 15.5, r: 2.6, class: 'g-bus-wheel' }) : null,
    wheels ? svg('circle', { cx: 26.5, cy: 15.5, r: 2.6, class: 'g-bus-wheel' }) : null,
  ];
}

/** The game's campus shuttle bus (same shape as the chapter card). */
export function busSvg(cls = '') {
  return svg('svg', { viewBox: '0 0 34 20', width: 34, height: 20, class: cls, 'aria-hidden': 'true', focusable: 'false' },
    ...busParts());
}

/** Old name, kept for callers that still import it. */
export const truckSvg = busSvg;

// Shuttle lines between campuses across a 1600x900 map: [path, tone, campus stops].
const LINES = [
  ['M-40 720 C 220 640, 360 760, 560 610 S 900 420, 1120 500 S 1460 380, 1660 300', 'player', [[560, 610], [1120, 500]]],
  ['M-40 220 C 180 300, 420 160, 640 260 S 980 420, 1240 300 S 1500 180, 1660 240', 'expert', [[640, 260], [1240, 300]]],
  ['M200 960 C 260 760, 520 700, 700 520 S 980 160, 1180 -40', 'faint', [[700, 520]]],
  ['M-40 470 C 260 520, 520 420, 820 470 S 1300 600, 1660 560', 'faint', [[820, 470]]],
];

const BUS_LOOP_S = 46;

// A small shuttle that drives the player line (SMIL, so it scales with the viewBox).
function lineBus() {
  const motion = svg('animateMotion', { dur: `${BUS_LOOP_S}s`, repeatCount: 'indefinite', rotate: 'auto', path: LINES[0][0] });
  return svg('g', { class: 'sh-route-truck sh-route-bus' },
    svg('g', { transform: 'translate(-17 -15)' }, ...busParts({ wheels: false })),
    motion);
}

// A campus stop: a ring that pings, a dot, and a tiny campus building above it.
function campusStop(cx, cy, k) {
  return svg('g', { class: 'sh-waypoint', style: `--w:${k}` },
    svg('circle', { cx, cy, r: 14, class: 'sh-waypoint-ring' }),
    svg('path', { d: `M${cx - 9} ${cy - 12}h18v-7l-9-5-9 5z`, class: 'sh-campus' }),
    svg('circle', { cx, cy, r: 4, class: 'sh-waypoint-dot' }));
}

/** Slowly drifting shuttle lines with campus stops and (unless still) a bus, as an SVG backdrop. */
export function routeBackdrop({ cls = 'sh-routes', still = false } = {}) {
  const lines = LINES.map(([d, tone, points], i) => svg('g', { class: `sh-route sh-route-${tone}`, style: `--r:${i}` },
    svg('path', { d, class: 'sh-route-glow' }),
    svg('path', { d, class: 'sh-route-line' }),
    ...points.map(([cx, cy], j) => campusStop(cx, cy, i + j))));
  const grid = svg('pattern', { id: 'sh-grid', width: 64, height: 64, patternUnits: 'userSpaceOnUse' },
    svg('path', { d: 'M64 0H0V64', class: 'sh-grid-line' }));
  return svg('svg', { class: cls, viewBox: '0 0 1600 900', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' },
    svg('defs', {}, grid),
    svg('rect', { width: 1600, height: 900, fill: 'url(#sh-grid)', class: 'sh-grid' }),
    ...lines,
    still ? null : lineBus());
}

/** Same backdrop under a name that matches the new case. */
export const campusBackdrop = routeBackdrop;
