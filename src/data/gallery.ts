/*
  SNAPSHOTS — the horizontal gallery (provisional list: Yuri will change
  items, order and count). Everything downstream derives from this array:
  card count, the snap scene's length (scenes.ts snapVh), the NN / TT
  counter, the FIELD/WORKS label and the tests.

  Every value comes from the project's own repo, README or content entry
  (docs/superpowers/specs/2026-12-22-snapshots-gallery-design.md). No
  invented facts. A missing link renders no button.

  shotFrom (screenshots, scripts/capture-shots.mjs):
    'https://…'          a live demo
    'repo:<owner>/<name>' the repo cloned and its index.html opened locally
    'self'               this site on the local dev server

  Erasable-only TS (no imports, no enums) so .mjs scripts can import it.
*/
export interface GalleryItem {
  slug: string;
  title: string;
  year: number;
  stack: string[];
  line: string;
  demo?: string;
  repo?: string;
  caseStudy?: string;
  visual: 'shot' | 'terminal';
  shotFrom?: string;
}

export const GALLERY: GalleryItem[] = [
  {
    slug: 'globeexplorers',
    title: 'GlobeExplorers',
    year: 2024,
    stack: ['JavaScript', 'C#', 'YOLO', 'GLOBE API'],
    line: "Educational 3D game on NASA's GLOBE protocols, with a YOLO model spotting marine debris in real time.",
    demo: 'https://oceancode4.github.io/GlobeExplorers/',
    repo: 'https://github.com/yurifp/GlobeExplorers',
    caseStudy: '/work/globeexplorers',
    visual: 'shot',
    shotFrom: 'https://oceancode4.github.io/GlobeExplorers/',
  },
  {
    slug: 'iss-experience',
    title: 'ISS Experience',
    year: 2025,
    stack: ['React', 'Three.js'],
    line: "Interactive 3D experience for the ISS's 25th anniversary: quizzes, astronaut stories, experiments.",
    demo: 'https://yurifp.github.io/iss-experience/',
    repo: 'https://github.com/yurifp/iss-experience',
    visual: 'shot',
    shotFrom: 'https://yurifp.github.io/iss-experience/',
  },
  {
    slug: 'nasa-farm-navigator',
    title: 'NASA Farm Navigator',
    year: 2025,
    stack: ['Vue 3', 'TypeScript'],
    /* provisional — the repo has no real description yet (spec: Perguntas) */
    line: 'Vue 3 + TypeScript prototype.',
    /* no demo: its GitHub Pages serves the Vue template README, not the app
       (checked 2026-12-22) — add demo + visual 'shot' once the app is deployed */
    repo: 'https://github.com/yurifp/nasa-farm-navigator',
    visual: 'terminal',
  },
  {
    slug: 'impacts',
    title: 'Impacts',
    year: 2025,
    stack: ['JavaScript', 'Three.js', 'REST APIs'],
    line: "Interactive 3D simulation of a near-Earth asteroid's trajectory and impact scenarios.",
    caseStudy: '/work/impacts',
    visual: 'terminal',
  },
  {
    slug: 'aureaops',
    title: 'AureaOps',
    year: 2026,
    stack: ['n8n', 'Apps Script', 'WhatsApp Cloud API', 'SQL'],
    line: 'Support, leads and reporting hub: an automation and integration case for a fictional store.',
    /* demo: aureaops.vercel.app answered 404 on 2026-12-22 — add it back once it is up */
    repo: 'https://github.com/yurifp/aureaops',
    visual: 'shot',
    shotFrom: 'repo:yurifp/aureaops',
  },
  {
    slug: 'block-office',
    title: 'Block Office',
    year: 2025,
    stack: ['Solidity'],
    line: 'Smart contracts for decentralized office data management. CS final project, graded 10/10.',
    repo: 'https://github.com/yurifp/block-office',
    visual: 'terminal',
  },
  {
    slug: 'ia-agent',
    title: 'IA-Agent',
    year: 2025,
    stack: ['JavaScript', 'venom-bot', 'OpenAI'],
    line: 'Multi-client WhatsApp AI support agent. A prototype.',
    repo: 'https://github.com/yurifp/IA-Agent',
    visual: 'terminal',
  },
  {
    slug: 'this-site',
    title: 'This site',
    year: 2026,
    stack: ['Astro', 'TypeScript', 'GSAP', 'Tailwind'],
    line: 'The page you are reading: serverless on Vercel, with a static mirror on GitHub Pages.',
    repo: 'https://github.com/yurifp/portfolio',
    caseStudy: '/work/this-site',
    visual: 'shot',
    shotFrom: 'self',
  },
];
