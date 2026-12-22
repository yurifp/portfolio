/*
  YF.CLI — terminal content. Every fact here comes from the resume or
  src/data/site.ts; nothing is invented. Copy is ours (the bryangarage
  terminal is a behavior reference only).
*/
import { site, socials } from './site';

export type CliGroup = 'talk' | 'who' | 'work' | 'machine';

export interface CliCommand {
  name: string;
  group: CliGroup;
  blurb: string;
  args?: string;
}

export const GROUPS: CliGroup[] = ['talk', 'who', 'work', 'machine'];

export const COMMANDS: CliCommand[] = [
  { name: 'ask', group: 'talk', args: '<question>', blurb: 'ask anything about yuri' },
  { name: 'contact', group: 'talk', blurb: 'email, linkedin, github' },
  { name: 'about', group: 'who', blurb: 'the short version' },
  { name: 'whoami', group: 'who', blurb: "who's on this side of the glass" },
  { name: 'resume', group: 'who', blurb: 'download the cv (pdf)' },
  { name: 'stack', group: 'who', blurb: 'languages, frameworks, tools' },
  { name: 'social', group: 'who', blurb: 'where to find yuri' },
  { name: 'projects', group: 'work', blurb: 'selected work' },
  { name: 'experience', group: 'work', blurb: 'roles and years' },
  { name: 'open', group: 'work', args: '<slug>', blurb: 'open a project or link' },
  { name: 'play', group: 'machine', blurb: 'there is a cartridge in the slot' },
  { name: 'sound', group: 'machine', blurb: 'toggle the site sound' },
  { name: 'fullscreen', group: 'machine', blurb: 'go big' },
  { name: 'clear', group: 'machine', blurb: 'wipe the screen' },
  { name: 'reboot', group: 'machine', blurb: 'run the bios again' },
  { name: 'help', group: 'machine', blurb: 'this list' },
];

/* ---------- boot (BIOS) ---------- */
export const BOOT_HEAD = 'YF BIOS v2.0 · 640K of coffee OK';
export const BOOT_INIT = 'Initializing portfolio in ~/salvador/br/';
export const BOOT_LINES: { task: string; result: string; tone?: 'ok' | 'accent' | 'warn' }[] = [
  { task: 'mounting /dev/coffee', result: 'OK' },
  { task: 'compiling 6 years of commits', result: 'OK' },
  { task: 'calibrating the led field', result: 'OK' },
  { task: 'linting the resume', result: '0 warnings', tone: 'accent' },
  { task: 'inserting shaft runner cartridge', result: '1 of 1', tone: 'warn' },
  { task: 'waking up yuri', result: 'open to work', tone: 'accent' },
];
export const BOOT_COMMENTS = ['// a full stack definition of done:', "// it works, it's accessible, and it ships."];

/* ---------- ask: canned answers ---------- */
export interface AskEntry {
  id: string;
  q: string;
  keywords: string[];
  a: string;
}

export const ASK: AskEntry[] = [
  {
    id: 'stack',
    q: 'what is the main stack?',
    keywords: ['stack', 'tech', 'tools', 'framework', 'frameworks', 'languages', 'react', 'typescript', 'next'],
    a: 'Front-end: React, Next.js, TypeScript, Tailwind CSS and Three.js. Back-end: Node.js, .NET, REST and GraphQL, with MySQL and Redis. Testing with Jest and React Testing Library; Docker, Azure and Red Hat OpenShift on the ops side. Run "stack" for the full list.',
  },
  {
    id: 'experience',
    q: 'how many years of experience?',
    keywords: ['years', 'experience', 'senior', 'how long', 'seniority'],
    a: 'Six years building for the web: two as a freelance full stack developer (2020–2022) and over four at SENAI CIMATEC (2022–2026), growing from Software Engineer I to II. Run "experience" for the timeline.',
  },
  {
    id: 'current',
    q: 'what did yuri build at senai cimatec?',
    keywords: ['cimatec', 'senai', 'company', 'role', 'built', 'job'],
    a: 'Shared component libraries in React, Next.js and TypeScript (plus legacy jQuery) for platforms serving thousands of users, driving a 10x jump in engineering productivity. Before that, 170+ institutional websites and e-learning platforms. Also WCAG 2.1 interfaces, REST integrations and automated tests in CI/CD.',
  },
  {
    id: 'nasa',
    q: 'what about nasa space apps?',
    keywords: ['nasa', 'space', 'hackathon', 'award', 'awards', 'nominee', 'impacts', 'globe', 'globeexplorers'],
    a: 'Two-time Global Nominee at the NASA Space Apps Challenge. 2025: Impacts, a 3D web simulator of a near-Earth asteroid’s trajectory and impact scenarios. 2024: GlobeExplorers, a 3D educational game on NASA’s GLOBE data with a YOLO model spotting marine debris. Try "open impacts".',
  },
  {
    id: 'open-to-work',
    q: 'is yuri open to work?',
    keywords: ['open', 'hire', 'hiring', 'available', 'availability', 'relocate', 'relocation', 'remote', 'visa'],
    a: 'Yes. Looking for full-time full stack or front-end roles, remote or with relocation to the U.S. Based in Salvador, Brazil (UTC-3). Run "contact" to get in touch.',
  },
  {
    id: 'contact',
    q: 'how do i reach yuri?',
    keywords: ['contact', 'reach', 'email', 'mail', 'linkedin', 'call', 'message', 'touch'],
    a: `Email ${site.email}, or find Yuri on LinkedIn and GitHub. Run "contact" for clickable links.`,
  },
  {
    id: 'education',
    q: 'what did yuri study?',
    keywords: ['study', 'studied', 'degree', 'education', 'college', 'university', 'school', 'thesis', 'graduate'],
    a: 'B.S. in Computer Science from Faculdade Ruy Barbosa (2022), with a 10/10 thesis on a Solidity smart-contract system for public-sector data. Before that, a technical diploma in electrotechnics at SENAI CIMATEC (2016), plus Red Hat OpenShift training (DO101, DO180).',
  },
  {
    id: 'english',
    q: 'does yuri speak english?',
    keywords: ['english', 'speak', 'portuguese', 'fluent', 'fluency'],
    a: 'Yes: professional working proficiency in English. Portuguese is the native language.',
  },
  {
    id: 'ai',
    q: 'does yuri work with ai?',
    keywords: ['ai', 'llm', 'llms', 'rag', 'agent', 'agents', 'mcp', 'gpt', 'claude', 'ml'],
    a: 'Hands-on with LLM applications: RAG, AI agents and multi-agent systems, MCP, AI SDKs and prompt engineering. The 2024 NASA project also used a YOLO computer-vision model.',
  },
  {
    id: 'backend',
    q: 'can yuri do back-end?',
    keywords: ['backend', 'back-end', 'back', 'server', 'api', 'apis', 'database', 'node', 'sql', 'fullstack', 'full stack'],
    a: 'Yes. Node.js and .NET on the server, REST API design and GraphQL, MySQL and Redis. At SENAI CIMATEC, led the integration of front-end apps with REST APIs and third-party services in a distributed architecture; as a freelancer, built full apps with Node.js and C#.',
  },
  {
    id: 'accessibility',
    q: 'what about accessibility?',
    keywords: ['accessibility', 'accessible', 'a11y', 'wcag', 'performance', 'fast', 'speed'],
    a: 'WCAG 2.1-compliant interfaces shipped at SENAI CIMATEC, optimized for fast page loads and render times across modern and legacy browsers. Accessibility and performance are part of done, not a final pass.',
  },
  {
    id: 'this-site',
    q: 'how was this site built?',
    keywords: ['site', 'portfolio', 'astro', 'this', 'terminal', 'game', 'made'],
    a: 'Astro and TypeScript, with GSAP and Lenis for motion, a canvas LED field, a dithered portrait and this terminal, all hand-built. The game is SHAFT RUNNER, a vertical shooter on a fixed 60 Hz loop. Run "play shaft".',
  },
];

export const ASK_FALLBACK =
  'No canned answer for that one yet. Try a suggestion below, run "resume" for the full CV, or "contact" to ask Yuri directly.';

/* ---------- links ---------- */
export interface CliLinkTarget {
  slug: string;
  title: string;
  line: string;
  url: string;
  external: boolean;
}

export const CLI_PROJECTS: CliLinkTarget[] = [
  { slug: 'impacts', title: 'Impacts', line: 'NASA Space Apps 2025 · 3D asteroid impact simulator', url: '/work/impacts', external: false },
  { slug: 'globeexplorers', title: 'GlobeExplorers', line: 'NASA Space Apps 2024 · 3D educational game on GLOBE data', url: '/work/globeexplorers', external: false },
  { slug: 'this-site', title: 'This Site', line: 'this portfolio · canvas, a terminal and a game', url: '/work/this-site', external: false },
];

const social = (label: string) => socials.menu.find((s) => s.label === label)?.url ?? '#';

export const CLI_SOCIALS: CliLinkTarget[] = [
  { slug: 'github', title: 'GitHub', line: 'github.com/yurifp', url: social('GitHub'), external: true },
  { slug: 'linkedin', title: 'LinkedIn', line: 'linkedin.com/in/yuri-ferreira-paulo', url: social('LinkedIn'), external: true },
  { slug: 'email', title: 'Email', line: site.email, url: `mailto:${site.email}`, external: true },
];

export const CLI_EXPERIENCE: [string, string][] = [
  ['2023–2026', 'Software Engineer II · SENAI CIMATEC'],
  ['2022–2023', 'Software Engineer I · SENAI CIMATEC'],
  ['2020–2022', 'Full Stack Developer · Freelance'],
  ['2024, 2025', 'Global Nominee · NASA Space Apps'],
];

export const CLI_STACK: [string, string][] = [
  ['languages', 'TypeScript, JavaScript, HTML5, CSS3/Sass, C#, Java, Python, SQL, Solidity'],
  ['front-end', 'React, Next.js, Vue.js, Tailwind CSS, Styled Components, Micro-Frontends, Three.js, jQuery'],
  ['back-end', 'Node.js, .NET, REST APIs, GraphQL, MySQL, Redis'],
  ['testing', 'Jest, React Testing Library, WCAG 2.1, web performance, code review'],
  ['ai', 'LLM apps, RAG, AI agents, multi-agent systems, MCP, AI SDKs'],
  ['ops', 'Docker, Azure, Red Hat OpenShift, CI/CD, Git, Vite, Webpack'],
];
