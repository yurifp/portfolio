/*
  Central content source — swap everything here, the design stays.
  Bio/tags/stats/roles are placeholders or real Yuri data; replace freely.
*/

export const site = {
  wordmark: 'YURI.FERREIRA',
  name: 'Yuri Ferreira Paulo',
  role: 'software engineer',
  born: "97'",
  location: {
    city: 'Salvador, BR',
    timezone: 'America/Bahia',
    coords: `12°58'15.9"S 38°30'39.6"W`,
  },
  email: 'dev.yurifpaulo@gmail.com',
  cv: '/cv/yuri-ferreira-en.pdf',
  copyright: '@2026 by Yuri Ferreira Paulo',
};

/* Hero quotes — people who built the field, on inventing the future.
   The first one leads (largest). `mark` = the highlighted words.
   `source` is where the wording was checked: add none without one.
   `author` and `year` are a record only: Yuri wants no names on the page. */
export interface HeroQuote {
  text: (string | { mark: string })[];
  author: string;
  year: number;
  tone: 'lime' | 'violet';
  source: string;
}
export const heroQuotes: HeroQuote[] = [
  {
    text: ['The best way to predict the future is to ', { mark: 'invent it.' }],
    author: 'Alan Kay', year: 1971, tone: 'lime',
    source: 'https://quoteinvestigator.com/2012/09/27/invent-the-future/',
  },
  {
    text: ['We can only see a short distance ahead, but we can see ', { mark: 'plenty there' }, ' that needs to be done.'],
    author: 'Alan Turing', year: 1950, tone: 'violet',
    source: 'https://courses.cs.umbc.edu/471/papers/turing.pdf',
  },
  {
    text: ['A new, a vast, and a ', { mark: 'powerful language' }, ' is developed for the future use of analysis…'],
    author: 'Ada Lovelace', year: 1843, tone: 'violet',
    source: 'https://www.fourmilab.ch/babbage/sketch.html',
  },
];

export const bio = {
  lead: 'on the future',
  tags: ['full-stack engineer', 'a human', 'of coffee & side projects'],
  available: 'open to work — 2026',
};

/* Odometer stats */
export const stats = [
  { value: '06', suffix: '+', label: 'years building for the browser' },
  { value: '170', suffix: '+', label: 'sites & platforms shipped in production' },
  { value: '02', suffix: '', label: 'NASA Space Apps global nominations' },
  { value: '10', suffix: 'x', label: 'team velocity via reusable architecture' },
];

/* Tool chips under the stats */
export const tools = ['TypeScript', 'React', 'Three.js', 'Node.js'];

/* Worked-at accordion — real roles from the resume */
export const workedAt = [
  {
    n: '01',
    org: 'SENAI CIMATEC',
    role: 'Front-End Engineer II',
    when: '2023 — NOW',
    desc: 'Component libraries and standardized workflows across modern and legacy stacks. Architecture that raised engineering productivity 10×, WCAG 2.1-compliant interfaces, REST integrations inside distributed systems, and Figma-to-production delivery with designers and back-end engineers in Scrum.',
  },
  {
    n: '02',
    org: 'SENAI CIMATEC',
    role: 'Front-End Engineer I',
    when: '2022 — 23',
    desc: 'Built and evolved 170+ institutional websites and e-learning platforms. Mobile-first responsive interfaces, load-performance optimization and cross-browser parity for a large multi-stakeholder audience.',
  },
  {
    n: '03',
    org: 'NASA SPACE APPS',
    role: 'Global Nominee ×2',
    when: '2024 + 2025',
    desc: 'Twice nominated for global judging. Interactive 3D experiences over real datasets — an asteroid impact simulator and a globe explorer, both built to make hard science legible to a general audience.',
  },
  {
    n: '04',
    org: 'FREELANCE',
    role: 'Full-Stack Developer',
    when: '2020 — 22',
    desc: 'End-to-end web applications with JavaScript, React, C#, TypeScript and Node.js. Responsive, performance-first interfaces — including 3D experiences with Three.js.',
  },
];

/* Connect links — menu overlay + footer */
export const socials = {
  menu: [
    { n: '01', label: 'GitHub', url: 'https://github.com/yurifp' },
    { n: '02', label: 'LinkedIn', url: 'https://www.linkedin.com/in/yuri-ferreira-paulo-86877a183' },
    { n: '03', label: 'Dribbble', url: '#' },
    { n: '04', label: 'Instagram', url: '#' },
  ],
  footer: {
    Work: [
      { label: 'All projects', url: '/work' },
      { label: 'Case studies', url: '/work/impacts' },
    ],
    Elsewhere: [
      { label: 'GitHub', url: 'https://github.com/yurifp' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/yuri-ferreira-paulo-86877a183' },
    ],
  },
};

/* Home grid — 9 scattered artboards. Real projects first, placeholders after.
   accent: signal color of the card frame + its corner node. */
/* Home film — REAL portfolio entries (resume + built work), zero
   placeholder brands. x/y place cards on the pinned stage. */
export const homeProjects = [
  { slug: 'impacts', title: 'Impacts', cat: 'Case Study', accent: '#64e8ff', w: 460, h: 330, x: 6, y: 0 },
  { slug: 'globeexplorers', title: 'Globe Explorers', cat: 'Case Study', accent: '#905cff', w: 300, h: 420, x: 38, y: 4 },
  { slug: 'this-site', title: 'This Site', cat: 'Web Design', accent: '#9df133', w: 380, h: 280, x: 58, y: 2 },
  { slug: 'cimatec-ds', title: 'CIMATEC Design System', cat: 'Web Design', accent: '#f75049', w: 320, h: 240, x: 12, y: 40 },
  { slug: 'cimatec-elearning', title: 'CIMATEC E-learning 170+', cat: 'Web Design', accent: '#64e8ff', w: 280, h: 380, x: 36, y: 34 },
  { slug: 'freelance-3d', title: 'Freelance 3D Interfaces', cat: 'Web Design', accent: '#905cff', w: 420, h: 300, x: 56, y: 38 },
  { slug: 'nasa-x2', title: 'NASA Space Apps ×2', cat: 'Recognition', accent: '#9df133', w: 300, h: 400, x: 8, y: 72 },
  { slug: 'wcag-audit', title: 'WCAG 2.1 Accessibility', cat: 'Engineering', accent: '#f75049', w: 440, h: 310, x: 34, y: 68 },
];

/* /work page — the film grid above + the long tail */
export const workPageProjects = [
  ...homeProjects,
  { slug: 'aurora-terminal', title: 'Aurora Terminal', cat: 'Web Design', accent: '#f75049', w: 360, h: 270 },
  { slug: 'nordwind', title: 'Nordwind Studio', cat: 'Web Design', accent: '#905cff', w: 420, h: 300 },
  { slug: 'tidepool', title: 'Tidepool', cat: 'App Design', accent: '#64e8ff', w: 300, h: 400 },
  { slug: 'paper-lantern', title: 'Paper Lantern', cat: 'App Design', accent: '#f75049', w: 300, h: 400 },
];
