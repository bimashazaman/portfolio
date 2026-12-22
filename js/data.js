// Everything the page says about Bimasha's track record, in one place.
// Sources: LinkedIn (experience, recommendations, certifications) and the
// signed in Upwork profile (contracts, client countries, reviews), read on
// 22 December 2026.

const LI = 'https://www.linkedin.com/learning/certificates/';

// Countries she has shipped for. ids and names match Natural Earth
// (world-atlas). lat/lon is a point inside each country.
export const COUNTRIES = [
  { code: 'DK', name: 'Denmark', ids: ['208'], lat: 56.0, lon: 9.4, who: 'Fineas, an ongoing platform build', when: '2025 to now', src: 'Upwork' },
  { code: 'US', name: 'United States', ids: ['840'], names: ['United States of America'], lat: 39.0, lon: -98.0, who: 'Life Coach Hub', when: '2023 to now', src: 'LinkedIn' },
  { code: 'GB', name: 'United Kingdom', ids: ['826'], lat: 52.6, lon: -1.6, who: 'VaryGen, my own company, and an Upwork client', when: '2022 to 2025', src: 'LinkedIn, Upwork' },
  { code: 'AU', name: 'Australia', ids: ['036', '36'], lat: -25.5, lon: 134.0, who: 'My SaaS Team', when: '2023 to 2024', src: 'LinkedIn, Upwork' },
  { code: 'FI', name: 'Finland', ids: ['246'], lat: 62.8, lon: 26.5, who: 'Gjiganti', when: '2022 to 2024', src: 'LinkedIn' },
  { code: 'NO', name: 'Norway', ids: ['578'], lat: 61.0, lon: 9.0, who: 'Evolov', when: '2022 to 2023', src: 'LinkedIn' },
  { code: 'IN', name: 'India', ids: ['356'], lat: 21.5, lon: 78.5, who: 'AdmissionPedia and PokerSocial', when: '2022 to 2023', src: 'LinkedIn, Upwork' },
  { code: 'TR', name: 'Turkey', ids: ['792'], names: ['Turkey', 'Türkiye'], lat: 39.0, lon: 35.2, who: 'Alpine.js and Bootstrap 5 front end', when: '2022', src: 'Upwork' },
  { code: 'DE', name: 'Germany', ids: ['276'], lat: 51.1, lon: 10.4, who: 'MEAN stack build', when: '2022', src: 'Upwork' },
  { code: 'PK', name: 'Pakistan', ids: ['586'], lat: 30.0, lon: 69.5, who: 'BatchCode, MERN stack fixes', when: '2022', src: 'Upwork' },
  { code: 'AM', name: 'Armenia', ids: ['051', '51'], lat: 40.2, lon: 44.9, who: '2expedition, and a client who hired me twice', when: '2021 to 2022', src: 'LinkedIn, Upwork' },
  { code: 'BD', name: 'Bangladesh', ids: ['050', '50'], lat: 23.8, lon: 90.4, who: 'Home base. Tech Expert, where I mentored', when: '2015 to now', src: 'LinkedIn' },
];
export const HOME = COUNTRIES.findIndex((c) => c.code === 'BD');

// Client words, quoted exactly. Upwork shows first name and initial.
export const REVIEWS = [
  { q: 'Her code is clean, abstracted, and matches designs better than most developers I\'ve seen. A great asset to any team.', who: 'Simon O.', role: 'My SaaS Team', src: 'Upwork', when: 'Sep 2023', stars: 5 },
  { q: 'Wow! Incredibly helpful, I must say, she is a Porsche with no breaks!', who: 'Aqdas R.', role: 'BatchCode, Pakistan', src: 'Upwork', when: 'May 2022', stars: 5 },
  { q: 'I want to emphasize that she is a research programmer, she studies all options and offers a new solution.', who: 'Client in Armenia', role: 'Hired me twice', src: 'Upwork', when: 'Aug 2022', stars: 5 },
  { q: 'I really liked her fast pace in work and reframing my requirements to better ones.', who: 'Florian U.', role: 'Germany', src: 'Upwork', when: 'May 2022', stars: 5 },
  { q: 'She has very good front-end dev skills and is highly ethical.', who: 'Sunaram P.', role: 'AdmissionPedia, India', src: 'Upwork', when: 'Feb 2023', stars: 5 },
  { q: 'She\'s so helpful and very talented, she completed the work as fast as possible.', who: 'Ferdal K.', role: 'Turkey', src: 'Upwork', when: 'Dec 2022', stars: 5 },
  { q: 'Her ability to take on complex tasks and deliver streamlined solutions is impressive.', who: 'Akib Us Suny Eshan', role: 'Ex Principal Officer (IT), Walton', src: 'LinkedIn', when: '', stars: 0 },
  { q: 'She delivered the complex project before the deadline.', who: 'Rose Malley', role: 'Client', src: 'LinkedIn', when: '2021', stars: 0 },
  { q: 'Bimasha is one of the best software engineers I\'ve ever seen…', who: 'Saif Mohamed', role: 'Senior Frontend Engineer', src: 'LinkedIn', when: '', stars: 0 },
];

export const CERT_GROUPS = [
  { id: 'eng', label: 'AI and engineering' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'data', label: 'Data' },
  { id: 'agile', label: 'Agile delivery' },
  { id: 'lead', label: 'Leadership and communication' },
];

// All 48 certificates on LinkedIn, newest first, with their own
// verification links. Titles keep their official spelling.
export const CERTS = [
  { t: 'Vibe Coding with Cursor AI', by: 'Scrimba', d: 'Mar 2026', g: 'eng', u: 'https://www.coursera.org/account/accomplishments/records/KYX3557RP7EG' },
  { t: 'AI Leadership Track: Gen AI, Agentic AI for Business Leaders', by: 'Udemy', d: 'Feb 2026', g: 'eng', u: 'https://ude.my/UC-829a4989-8434-4347-96f9-130ef98b9760' },
  { t: 'Learn Python Programming: Beginner to Master', by: 'Udemy', d: 'Feb 2026', g: 'eng', u: 'https://ude.my/UC-ab4e51ac-f306-473f-b00f-b4ad38671ef3' },
  { t: 'Brad Feld on Raising Capital', by: 'LinkedIn Learning', d: 'Nov 2024', g: 'lead', u: LI + '27fcb63cf36922984a2b6a7c55d7caf846094e09d227db9d7b232f07e3157d13/' },
  { t: 'Mistakes to Avoid in Agile Project Management', by: 'LinkedIn Learning', d: 'Oct 2024', g: 'agile', u: LI + 'bbcc4d63306944cee107509143de95da8de9076d9578bc10706f6a16c6f1e20a/' },
  { t: 'Agile Project Management with Jira Cloud: 3 Advanced Topics', by: 'LinkedIn Learning', d: 'Oct 2024', g: 'agile', u: LI + 'a493cd867580552c06c654556c275f57864fff358cd896718179d882e5b70b2d/' },
  { t: 'Agile Project Management with Jira Cloud: 2 Lean and Agile Processes', by: 'LinkedIn Learning', d: 'Oct 2024', g: 'agile', u: LI + '4b13aaef81f8155672de4f8c63d194ef30ed55fab101de273885e1622caf1200/' },
  { t: 'Agile Project Management with Jira Cloud: 1 Projects, Boards, and Issues', by: 'LinkedIn Learning', d: 'Oct 2024', g: 'agile', u: LI + 'fd978ea446cab08d36c062344d06bde7e20dae492f63a37d468e1c8e785c951c/' },
  { t: 'Scrum: The Basics', by: 'LinkedIn Learning', d: 'Oct 2024', g: 'agile', u: LI + '6b24d1e576a1b82ba756c71bc367c491fdd40e9107482334d458fafd83579366/' },
  { t: 'Web Application Technologies and Django', by: 'University of Michigan', d: 'Apr 2024', g: 'eng', u: 'https://www.coursera.org/account/accomplishments/records/SU95VSGSYZ2A' },
  { t: 'Building Web Applications in Django', by: 'University of Michigan', d: 'Apr 2024', g: 'eng', u: 'https://www.coursera.org/account/accomplishments/records/ZQSEQX8ADU9W' },
  { t: 'Version Control', by: 'Meta', d: 'Jan 2024', g: 'eng', u: 'https://www.coursera.org/account/accomplishments/verify/MQU4V6DF89UP' },
  { t: 'AWS Cloud Practitioner Essentials', by: 'Amazon Web Services', d: 'Jan 2024', g: 'cloud', u: 'https://www.coursera.org/verify/Q3GZS3VC3ZAV' },
  { t: 'Programming with JavaScript', by: 'Meta', d: 'Jan 2024', g: 'eng', u: 'https://coursera.org/verify/26NPLYS5QY5K' },
  { t: 'AWS Certified Cloud Practitioner', by: 'Udemy', d: 'Jan 2024', g: 'cloud', u: 'https://www.udemy.com/certificate/UC-733be78d-834f-4cc5-8863-bb7c8b95d64b/' },
  { t: 'Introduction to Front-End Development', by: 'Meta', d: 'Jan 2024', g: 'eng', u: 'https://www.coursera.org/account/accomplishments/verify/XWRJJYH9T3YK' },
  { t: 'Probability', by: '365 Data Science', d: 'Dec 2023', g: 'data', u: 'https://learn.365datascience.com/c/9c4aff7995' },
  { t: 'The Web Developer Bootcamp 2023', by: 'Udemy', d: 'Dec 2023', g: 'eng', u: 'https://www.udemy.com/certificate/UC-79546884-2f30-4d96-b5b2-92290769d6fa/' },
  { t: 'Statistics', by: '365 Data Science', d: 'Dec 2023', g: 'data', u: 'https://learn.365datascience.com/c/e9116d59f2' },
  { t: 'Introduction to Data and Data Science', by: '365 Data Science', d: 'Dec 2023', g: 'data', u: 'https://learn.365datascience.com/c/e3881dcfac' },
  { t: 'Introduction to Python', by: '365 Data Science', d: 'Nov 2023', g: 'data', u: 'https://learn.365datascience.com/c/19dd58342b' },
  { t: 'Introduction to Jupyter', by: '365 Data Science', d: 'Nov 2023', g: 'data', u: 'https://learn.365datascience.com/c/70fdf5a907' },
  { t: 'TypeScript Essential Training', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'eng', u: LI + '16808315e28b67b808098f4bb79f83910f216c017fde2c74aee7c56333253822/' },
  { t: 'Create Healthy Self-Esteem: Know Your Worth', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'lead', u: LI + '8efe17212b0b96328f1f4ccb443506a5cbc7ed92331d91cd1c7a466fd0876857/' },
  { t: 'Communicating through Disagreement', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'lead', u: LI + 'dbccb47be8620f708e6d520f6040293ae3565d8131065f86b627769c1f366356/' },
  { t: 'AWS Certified Cloud Practitioner (CLF-C01) Cert Prep: 1 Cloud Concepts', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'cloud', u: LI + '9a832b152c8963beffd9dde1689ed0e2fe5270e1b593d85545bcc046c16f20b1/' },
  { t: 'How to Stand Out Remotely', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + '07d4bb95af3e8c2b348d9d66c1f2f7773e4b88d3b78e1990caf7b4c7a8c28812/' },
  { t: 'How to Sell Anything with Confidence', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + 'a62574c590e758038c712c02f6cbad3b8525db9b7b91c1fe5805c5d8f3d56034/' },
  { t: 'Improving Your Thinking', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + '0bc89ef20ae5165ec910ed265ff4d3478295350fd4ca93153423a4edc29ef28d/' },
  { t: 'Improving Your Focus', by: 'NASBA', d: 'Oct 2023', g: 'lead', u: LI + '2b3336c54912f3ed90121f8a6cfed8dfec736bbdea2aba915b22b79e74d93278/' },
  { t: 'Improve Communication Using Lean Thinking', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'agile', u: LI + 'b09ae69dbf06b0a252a054e095f97311770fb474dd144512dd35dcb5477f818f/' },
  { t: 'Sales Negotiation', by: 'NASBA', d: 'Oct 2023', g: 'lead', u: LI + '9ddbdbcfdc96977df87b4558c95168488eb6b3fcad479ef3504343ca8f5c6415/' },
  { t: 'Articulating Your Value', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + '0a644a5c9c82d31b133e13b885c6f810bddce6813a5b12e435ce8cf0d89762b9/' },
  { t: 'Overcoming Imposter Syndrome', by: 'NASBA', d: 'Oct 2023', g: 'lead', u: LI + 'fd9401bb3b28fe10b99e105b6ba7aea39c53b188f319b7484c201ed12342978d/' },
  { t: 'Navigating Fear of Missing Out (FOMO) at Work', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + 'd1efc8a6ddb832701c7759930b2f9e70d1cedf0d0cc31af3e9e28a902f1d2068/' },
  { t: 'Positive Psychology for Less Stress and Happier Workdays', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + '4837e5a9a8e93794480d6c4d41d24707acee43320d3fcb96455855562f9e6ea7/' },
  { t: 'How to Speak So People Want to Listen', by: 'LinkedIn Learning', d: 'Sep 2023', g: 'lead', u: LI + '52a469122b0b931adb3298e2f6f2518b9ab52312d1f57f099e94582f4103b7b6/' },
  { t: 'Get More Done in Less Time', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + 'f77e5d6763fa62fe47756943029d898e693254cec9a1bbb3b9b919b730da7539/' },
  { t: 'Marketing Yourself to Maximize Career Opportunities', by: 'LinkedIn Learning', d: 'Oct 2023', g: 'lead', u: LI + 'f2f4f816cf7502a5bc287684608827859db2f93889f46c5db366f08695bba5df/' },
  { t: 'Developing Your Emotional Intelligence', by: 'Project Management Institute', d: 'Nov 2023', g: 'lead', u: LI + '42c99bf053a2d5e0b71800e1863d327a76066557f55779b2e2a5b639d04633bf/' },
  { t: 'B2B Sales Strategy', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'lead', u: LI + '60fd07f1a3eb129200cb5305439d1837c62f53d7ac37fba15e7be68ba6afe684/' },
  { t: 'Sales: Closing Strategies', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'lead', u: LI + '997ae55eb3c6062d906307aba9b88c1d1fb4cebac2fd89f5f88bdb02ba1f4ced/' },
  { t: 'Conquering Freak-Outs and the Fear of Failure', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'lead', u: LI + 'ff64b869dd8c612eab4a8ddbcb08be7db2ec6b57c55cc04314f9806170aee1a0/' },
  { t: 'Communicating with Confidence', by: 'LinkedIn Learning', d: 'Nov 2023', g: 'lead', u: LI + '42687a4d28854d63b3ffc6ce1bf0f3429dcad5203a7dd7ceaeac67b7d0a5edaf/' },
  { t: 'Software Architecture: From Developer to Architect', by: 'LinkedIn Learning', d: '', g: 'eng', u: 'https://lnkd.in/gaDUKjtE' },
  { t: 'Mastering Data Structures & Algorithms using C and C++', by: 'Udemy', d: '', g: 'eng', u: 'https://www.udemy.com/certificate/UC-c04b7f5e-b350-41d2-92c8-4ad4c8e1be0d/' },
  { t: 'Agile Foundations', by: 'IIBA', d: '', g: 'agile', u: 'https://lnkd.in/gqgtsAxh' },
  { t: 'Top 10 Rules for Highly Effective Leadership', by: 'Project Management Institute', d: '', g: 'lead', u: 'https://lnkd.in/gNPr7fgh' },
];

/* ---------- the stack map ----------
   Every link below is stated somewhere on the page itself: in a case study's
   stack line or body, or in the experience timeline. Add a link only when the
   product really shipped with that tool. */
export const STACK_GROUPS = [
  { id: 'ai', label: 'AI' },
  { id: 'front', label: 'Front end' },
  { id: 'back', label: 'Back end' },
  { id: 'data', label: 'Data' },
  { id: 'pay', label: 'Payments, real time', short: 'Payments' },
  { id: 'ops', label: 'Shipping' },
];
export const STACK_PROJECTS = [
  { id: 'bizam', name: 'Bizam', what: 'Professional platform' },
  { id: 'ide', name: 'Bizam AI', what: 'AI code editor' },
  { id: 'bench', name: 'Nightly benchmark', what: 'Model evaluation' },
  { id: 'agent', name: 'Weekday agent', what: 'Maintenance agent' },
  { id: 'lch', name: 'Life Coach Hub', what: 'Coaching platform' },
  { id: 'evolov', name: 'Evolov', what: 'Job portal' },
  { id: 'adm', name: 'AdmissionPedia', what: 'Admissions platform' },
  { id: 'saas', name: 'My SaaS Team', what: 'Financial dashboard' },
  { id: 'gji', name: 'Gjiganti', what: 'Custom business apps' },
  { id: 'vary', name: 'VaryGen', what: 'Web and mobile projects' },
  { id: 'poker', name: 'PokerSocial', what: 'Social apps, live chat' },
];
export const STACK_TECH = [
  { id: 'claude', name: 'Claude', g: 'ai', in: ['bizam', 'ide'] },
  { id: 'openai', name: 'OpenAI', g: 'ai', in: ['bizam', 'ide'] },
  { id: 'gemini', name: 'Gemini', g: 'ai', in: ['bizam', 'ide'] },
  { id: 'deepseek', name: 'DeepSeek', g: 'ai', in: ['bizam', 'ide', 'bench'] },
  { id: 'agents', name: 'Agents', g: 'ai', in: ['bizam', 'ide', 'agent'] },
  { id: 'mcp', name: 'MCP', g: 'ai', in: ['ide'] },
  { id: 'search', name: 'Hybrid search', g: 'ai', in: ['ide'] },
  { id: 'evals', name: 'Evals', g: 'ai', in: ['ide', 'bench'] },
  { id: 'tuning', name: 'Fine tuning', g: 'ai', in: ['bench'] },
  { id: 'react', name: 'React', g: 'front', in: ['bizam', 'lch', 'evolov', 'saas', 'vary'] },
  { id: 'ts', name: 'TypeScript', g: 'front', in: ['bizam', 'ide'] },
  { id: 'next', name: 'Next.js', g: 'front', in: ['adm'] },
  { id: 'rn', name: 'React Native', g: 'front', in: ['vary', 'poker'] },
  { id: 'inertia', name: 'Inertia', g: 'front', in: ['lch'] },
  { id: 'electron', name: 'Electron', g: 'front', in: ['bizam', 'ide'] },
  { id: 'capacitor', name: 'Capacitor', g: 'front', in: ['bizam'] },
  { id: 'node', name: 'Node', g: 'back', in: ['bizam', 'bench'] },
  { id: 'laravel', name: 'Laravel', g: 'back', in: ['lch', 'evolov', 'adm', 'saas', 'gji', 'vary', 'poker'] },
  { id: 'python', name: 'Python', g: 'back', in: ['bench'] },
  { id: 'mongo', name: 'MongoDB', g: 'data', in: ['bizam'] },
  { id: 'mysql', name: 'MySQL', g: 'data', in: ['lch'] },
  { id: 'redis', name: 'Redis', g: 'data', in: ['bizam', 'lch'] },
  { id: 'elastic', name: 'Elasticsearch', g: 'data', in: ['evolov'] },
  { id: 'queues', name: 'Queues', g: 'data', in: ['bizam', 'lch'] },
  { id: 'stripe', name: 'Stripe', g: 'pay', in: ['bizam', 'lch', 'evolov'] },
  { id: 'paypal', name: 'PayPal', g: 'pay', in: ['lch'] },
  { id: 'braintree', name: 'Braintree', g: 'pay', in: ['lch'] },
  { id: 'sockets', name: 'WebSockets', g: 'pay', in: ['bizam', 'poker'] },
  { id: 'webrtc', name: 'WebRTC', g: 'pay', in: ['bizam'] },
  { id: 'actions', name: 'GitHub Actions', g: 'ops', in: ['bench', 'lch'] },
  { id: 'do', name: 'DigitalOcean', g: 'ops', in: ['bizam', 'bench'] },
];

// ---- the agent diagrams ----
// Three systems from the case studies, one step at a time. Every sentence
// and number here restates something a case study already says, so if a case
// study changes, change the matching step too.
//   k   the shape drawn for the step: store, model, check, fix, machine, gate
//   s   the short name written under the shape, t the full title
//   n   an optional number, with nl as the words that follow it
//   back  for a step that loops, the index of the step it returns to
export const LOOPS = [
  {
    id: 'ide', label: 'Code editor agent', case: 'case-ide',
    note: '848 commits and 1,013 tests went into this editor.',
    steps: [
      { k: 'store', s: 'Search', t: 'Search three ways', d: 'The codebase is searched by keyword, by meaning and through the import graph, all at once.' },
      { k: 'model', s: 'Reader', t: 'A reader picks the files', d: 'A cheap, fast model reads the results and picks up to 12 files that matter.', n: '76%', nl: 'of the time the right file is in its top twelve, up from 65%, on 160 real pull requests' },
      { k: 'model', s: 'Coder', t: 'A coder writes the change', d: 'A stronger model writes the edit.', n: '4', nl: 'model families it can run on: Claude, OpenAI, Gemini and DeepSeek' },
      { k: 'check', s: 'Tests', t: 'Your tests run', d: 'The agent runs your tests and compares them with a baseline taken before the change.' },
      { k: 'fix', s: 'Fix', t: 'It fixes what it broke', d: 'Anything the change broke goes back to be fixed before you see a thing.', back: 2 },
      { k: 'gate', s: 'You approve', t: 'You approve the diff', d: 'Only then do you get a diff. Nothing lands until you say yes.' },
    ],
  },
  {
    id: 'agent', label: 'Weekday maintenance agent', case: 'case-agent',
    note: 'Every run works inside a sandbox.',
    steps: [
      { k: 'check', s: 'Tests', t: 'Run the tests', d: 'Every weekday the run starts by running the tests.' },
      { k: 'machine', s: 'Boot', t: 'Boot the app', d: 'It boots the app to make sure it really starts.' },
      { k: 'model', s: 'Find bugs', t: 'Find real bugs', d: 'It hunts through the codebase for real bugs.' },
      { k: 'fix', s: 'Draft fixes', t: 'Draft the fixes', d: 'Each fix becomes a pull request on its own isolated branch.', n: '3', nl: 'pull requests at most in one run' },
      { k: 'store', s: 'Tickets', t: 'Update the tickets', d: 'It updates the Jira tickets for what it touched.', n: '10', nl: 'tickets at most in one run' },
      { k: 'store', s: 'Briefing', t: 'Send the briefing', d: 'It emails me a short briefing on the run.' },
      { k: 'gate', s: 'Human review', t: 'A person reviews it', d: 'Nothing merges until a person has reviewed the change.', n: '100%', nl: 'of changes reviewed by a person before they merge' },
    ],
  },
  {
    id: 'bench', label: 'Nightly benchmark', case: 'case-bench',
    note: '63 nightly runs on record.',
    steps: [
      { k: 'machine', s: 'Machine', t: 'A machine spins up', d: 'Every night a short lived cloud machine starts, just for this run.' },
      { k: 'store', s: 'Tasks', t: 'Frozen tasks load', d: 'Real bug fixes, frozen and checksummed, with a SWE-bench Verified exam among the task sets.', n: '60', nl: 'frozen tasks in the nightly set' },
      { k: 'model', s: 'Model fixes', t: 'Models write fixes', d: 'Each coding model attempts the fix, and the harness applies its edits.' },
      { k: 'check', s: 'Tests', t: 'The project\'s tests decide', d: 'The project\'s own tests run, so a fix either works or it doesn\'t.' },
      { k: 'store', s: 'Record', t: 'Every attempt is recorded', d: 'How it ended, how many tokens it used and what it cost.', n: '17 to 21', nl: 'of 60 fixed a night by the model this picked, against 5.7 for the one before' },
      { k: 'gate', s: 'Publish', t: 'Publish, then delete', d: 'The results are published and the machine deletes itself.', n: '$2', nl: 'a night, roughly, behind three hard stops on time and spend' },
    ],
  },
];

// ---- what each year of the contribution city was spent on ----
// Taken from the experience timeline, so keep the two in step.
export const YEAR_WORK = {
  2021: '2expedition',
  2022: 'Evolov, AdmissionPedia, Gjiganti and Upwork contracts',
  2023: 'Life Coach Hub, My SaaS Team, Gjiganti and VaryGen',
  2024: 'Life Coach Hub, My SaaS Team, Gjiganti and VaryGen',
  2025: 'Life Coach Hub, Fineas and VaryGen',
  2026: 'Bizam, Life Coach Hub and Fineas',
};
