/*
  CAREER TIMELINE — the glass layer over the LED rain.

  MAIN LINE = the career itself, ONE connected strand from 2017 to NOW:
  a station where each job begins, the org written inside the strand
  along each job. BRANCHES = secondary lines: the degree (a span: forks
  off in 2017, runs beside the line, merges back after graduating) and
  what was built along the way (fork off, end in a card — work done
  inside a job goes DOWN, projects and recognition go UP). Every date and line comes from the CV (Software Engineer
  resume, Dec 2026) or the repo itself; titles match CLI_EXPERIENCE.
  A card links only where a /work page exists (src/content/projects);
  the rest say "case study soon". Update this file when the CV changes.
*/
import { ym } from '../scripts/timeline-math';

export interface TlJob {
  id: string;
  role: string;
  org: string;
  span: string;
  start: number;
  end: number;
  /* one line for the work-experience beat on lime — from the CV */
  summary: string;
}
export interface TlStudy {
  id: string;
  title: string;
  org: string;
  span: string;
  done: string;   /* the label where it merges back */
  start: number;
  end: number;
}
export interface TlBranch {
  slug: string;   /* image: /images/work/<slug>.webp */
  title: string;
  meta: string;
  desc: string;
  at: number;     /* where its card sits on the line (decimal year) */
  side: 'up' | 'down';
  href?: string;  /* only when a case-study page exists */
}

/* the strand starts with the degree; the playhead a month before it */
export const TL_LINE_START = ym(2017, 1);
export const TL_START = ym(2016, 12);
/* "now" never reads earlier than the last month the CV covers */
export const TL_NOW_MIN = ym(2026, 12) + 0.5 / 12;

export const TL_JOBS: TlJob[] = [
  { id: 'freelance', role: 'Full Stack Developer', org: 'Freelance', span: '2020 → 2022', start: ym(2020, 7), end: ym(2022, 5, true),
    summary: 'Client web apps with React, TypeScript, Node.js and C#, from Figma to production, plus interactive 3D in Three.js.' },
  { id: 'cimatec-1', role: 'Software Engineer I', org: 'SENAI CIMATEC', span: '2022 → 2023', start: ym(2022, 7), end: ym(2023, 4, true),
    summary: 'Developed and maintained 170+ institutional websites and e-learning platforms, mobile-first.' },
  { id: 'cimatec-2', role: 'Software Engineer II', org: 'SENAI CIMATEC', span: '2023 → now', start: ym(2023, 8), end: ym(2026, 12, true),
    summary: 'Shared component libraries (React, Next.js, TypeScript) for platforms serving thousands of users; 10x engineering productivity.' },
];

/* the work-experience beat on lime (LimeScene + experience.ts): newest
   first, years the way a CV writes them */
export const XP_ROWS = [...TL_JOBS].reverse().map((j) => ({
  id: j.id,
  role: j.role,
  org: j.org,
  years: `${Math.floor(j.start)} — ${j.span.endsWith('now') ? 'Now' : Math.floor(j.end - 1e-6)}`,
  summary: j.summary,
}));

/* CV: B.S. in Computer Science, Faculdade Ruy Barbosa, concluded Dec 2022,
   thesis (Solidity smart contracts for public-sector data) graded 10/10.
   The 2017 start is Yuri's (the CV gives no month: shown as a year). */
export const TL_STUDY: TlStudy[] = [
  {
    id: 'ruy-barbosa',
    title: 'B.S. Computer Science',
    org: 'Faculdade Ruy Barbosa',
    span: '2017 → 2022',
    done: 'Graduated · thesis 10/10',
    start: ym(2017, 1),
    end: ym(2022, 12, true),
  },
];

/* the station at the end of the line */
export const TL_NOW_STATION = { id: 'now', role: 'Open to work', org: 'Next chapter' } as const;

export const TL_BRANCHES: TlBranch[] = [
  {
    slug: 'freelance-3d',
    title: '3D web experiences',
    meta: 'Freelance · 2020–22',
    desc: 'Interactive 3D web experiences with Three.js, inside client web apps built with React, TypeScript, Node.js and C#.',
    at: ym(2021, 6),
    side: 'down',
  },
  {
    slug: 'cimatec-elearning',
    title: '170+ sites & e-learning',
    meta: 'SENAI CIMATEC · 2022–23',
    desc: '170+ institutional websites and e-learning platforms — mobile-first, faster loads, cross-browser parity.',
    at: ym(2022, 12),
    side: 'down',
  },
  {
    slug: 'cimatec-ds',
    title: 'Component libraries',
    meta: 'SENAI CIMATEC · 2023–26',
    desc: 'Shared component libraries across React / Next.js and legacy jQuery — a 10× jump in engineering productivity.',
    at: ym(2024, 4),
    side: 'down',
  },
  {
    slug: 'globeexplorers',
    title: 'GlobeExplorers',
    meta: 'NASA Space Apps 2024 · Global Nominee',
    desc: '3D educational game on NASA’s GLOBE Program, with a YOLO model spotting marine debris in real time.',
    at: ym(2024, 10),
    side: 'up',
    href: '/work/globeexplorers/',
  },
  {
    slug: 'wcag-audit',
    title: 'WCAG 2.1 interfaces',
    meta: 'SENAI CIMATEC · 2023–26',
    desc: 'Responsive, WCAG 2.1-compliant interfaces tuned for fast page loads, tested with Jest and RTL in CI.',
    at: ym(2025, 5),
    side: 'down',
  },
  {
    slug: 'impacts',
    title: 'Impacts',
    meta: 'NASA Space Apps 2025 · Global Nominee',
    desc: 'Interactive 3D platform simulating a near-Earth asteroid’s trajectory and impact scenarios.',
    at: ym(2025, 10),
    side: 'up',
    href: '/work/impacts/',
  },
  {
    slug: 'this-site',
    title: 'This site',
    meta: 'Portfolio + YF.CLI · 2026',
    desc: 'This portfolio: a scroll-driven film, an LED wall and a working terminal — design, front-end and infra.',
    at: ym(2026, 9),
    side: 'up',
    href: '/work/this-site/',
  },
];
