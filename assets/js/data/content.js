/* ------------------------------------------------------------------
   content.js — every word and number on the site lives here.
   Edit this file to update the portfolio; components read from it.
------------------------------------------------------------------- */

export const profile = {
  name: 'Yuvraj Singh Kushwah',
  first: 'Yuvraj',
  email: 'yuvrajsk.bpl@gmail.com',
  city: 'Bhopal',
  timezone: 'Asia/Kolkata',
  links: {
    github: 'https://github.com/YUVRAJ-NOVA',
    linkedin: 'https://www.linkedin.com/in/yuvraj-singh-kushwah-2b88b8366/',
    kaggle: 'https://www.kaggle.com/achyutayuvraj',
  },
  // Drop your latest résumé at assets/docs/resume.pdf and set this to
  // 'assets/docs/resume.pdf' — the Résumé buttons appear automatically.
  resume: '',
};

/* Two ways to read the portfolio. Switching lens re-orders the work,
   re-weights the skills map and changes the suggested questions. */
export const lenses = {
  ai: {
    label: 'AI engineer',
    headline: 'I build AI systems that listen, retrieve and reason.',
    order: ['orbitune', 'contra', 'pricing', 'quiza', 'retailiq', 'scrap'],
    clusters: ['genai', 'modeling', 'audio'],
    asks: [
      'What did you do at Deccan AI?',
      'Explain the ORBITUNE equation',
      'How does CONTRA stay grounded?',
      'Which AI certifications do you hold?',
    ],
  },
  ds: {
    label: 'Data scientist',
    headline: 'I turn messy data into decisions people can act on.',
    order: ['retailiq', 'scrap', 'pricing', 'orbitune', 'contra', 'quiza'],
    clusters: ['data', 'analytics', 'modeling'],
    asks: [
      'How did you catch target leakage?',
      'What did you build at Gaurav Industries?',
      'Which SQL and BI tools do you use?',
      'Are you available to join now?',
    ],
  },
};

/* About — the paragraph visitors can run attention over.
   Each concept groups words that "attend" to one another. */
export const bio =
  "I'm Yuvraj, a data scientist and AI engineer from Bhopal. I built ORBITUNE, where a band orbits the listener and an equation I derived keeps the vocals close. When my churn model scored too well, I found the leakage and rebuilt it from scratch. At Deccan AI I judged how Gemini agents act through MCP tools, and at a factory I turned scrap logs into rupees saved. Next, I want to research tabular foundation models and how LLMs remember.";

export const concepts = {
  self: ["i'm", 'yuvraj', 'bhopal', 'i', 'my'],
  craft: ['data', 'scientist', 'ai', 'engineer', 'built'],
  audio: ['orbitune', 'band', 'orbits', 'listener', 'vocals', 'close', 'equation'],
  research: ['equation', 'derived', 'research', 'tabular', 'foundation', 'models', 'rebuilt'],
  rigor: ['churn', 'model', 'scored', 'well', 'leakage', 'rebuilt', 'scratch', 'found', 'judged'],
  agents: ['deccan', 'judged', 'gemini', 'agents', 'act', 'mcp', 'tools', 'llms', 'remember'],
  impact: ['factory', 'scrap', 'logs', 'rupees', 'saved', 'turned'],
  future: ['next', 'want', 'research', 'tabular', 'foundation', 'models', 'llms', 'remember'],
};

export const facts = [
  { k: 'Education', v: 'BCA (Hons) in Data Science, Jagran Lakecity University, 2026' },
  { k: 'CGPA', v: '8.9 / 10 on a 100% merit scholarship' },
  { k: 'Based in', v: 'Bhopal, India' },
  { k: 'Status', v: 'Open to AI and data roles, can join immediately' },
];

/* Selected work, written up as model cards. */
export const projects = [
  {
    id: 'orbitune',
    name: 'ORBITUNE',
    line: 'A band that orbits your head. A spatial-audio research prototype.',
    role: 'Research, audio engine and backend. Interface built with Subhro Pal.',
    task: 'Turn any stereo song into spatial audio where every instrument circles the listener, and still have it sound like music.',
    approach:
      'HTDemucs separates a track into vocals, drums, bass and the rest. Each stem gets its own orbit and is rendered binaurally with HRTF filtering, using the Woodworth model for interaural time difference. Version two revolved everything at a fixed distance and the vocals drifted away and lost clarity, so for version three I derived a distance equation that brings a source closer as it passes in front of you and lets it recede behind.',
    equation: true,
    results: [
      { v: '3', l: 'research versions to reach a natural mix' },
      { v: '4', l: 'stems, each on its own orbit' },
      { v: '360°', l: 'continuous binaural rotation' },
    ],
    limits:
      'Processing a song takes minutes, so the public demo plays pre-processed tracks rather than live uploads. A formal listening study to validate the distance curve is the next step.',
    stack: ['Python', 'PyTorch', 'HTDemucs', 'HRTF / DSP', 'Librosa', 'FFmpeg', 'FastAPI', 'React', 'Gemini API'],
    live: 'https://orbitune.vercel.app/',
    code: 'https://github.com/YUVRAJ-NOVA/ORBITUNE',
    codeNote: 'Source is viewable; the licence is proprietary.',
    specimen: 'orbit',
    tags: ['ai', 'research', 'audio'],
  },
  {
    id: 'retailiq',
    name: 'RetailIQ',
    line: 'Why do 93% of e-commerce customers never come back?',
    role: 'Built end to end: database, analysis, model, API and dashboard.',
    task: 'Predict from a customer’s first order alone whether they will ever buy again, and explain why.',
    approach:
      'Nine raw Olist tables go into a PostgreSQL medallion schema with seven indexes. Five production SQL analyses (CTEs, window functions, RFM) answer the business questions. Sixty-two leakage-free features feed XGBoost, tuned with RandomizedSearchCV and five-fold stratified CV and explained with SHAP. FastAPI serves nine endpoints to a hand-built dashboard.',
    story:
      'My first model reported a train AUC of 0.99 and I didn’t believe it. Cross-validation said 0.56. The feature recency_days was also defining the churn label. I threw the model away and rebuilt it on first-order signals only.',
    results: [
      { v: '0.777', l: 'test ROC-AUC' },
      { v: '0.760 ± 0.009', l: '5-fold CV AUC' },
      { v: '99,441', l: 'real orders modelled' },
      { v: '96,478', l: 'customers RFM-segmented' },
    ],
    limits:
      'Trained on one marketplace (Olist, Brazil). An AUC of 0.777 ranks customers well for retention campaigns but is not a precise per-person forecast.',
    stack: ['PostgreSQL', 'SQLAlchemy', 'Pandas', 'XGBoost', 'SHAP', 'FastAPI', 'HTML / JS'],
    live: 'https://retailiq.pages.dev/',
    code: 'https://github.com/YUVRAJ-NOVA/RetailIQ',
    specimen: 'leakage',
    tags: ['ds', 'ml', 'data'],
  },
  {
    id: 'contra',
    name: 'CONTRA',
    line: 'Type a topic. Get a grounded story, artwork and maps you can question.',
    role: 'Lead architect and backend. Frontend by Subhro Pal.',
    task: 'Help people remember what they learn by turning a topic into a narrative, visuals and concept maps grounded in real sources instead of the model’s imagination.',
    approach:
      'A Flask backend gathers context from Wikipedia, DBpedia over SPARQL and live news, then hands it to LLaMA on Groq for narrative synthesis and to Stable Diffusion 3.5 for artwork. A visualiser draws timelines and concept maps, sentiment analysis reads the news, and a chat lets you question the result. Responses are cached to stay within API limits.',
    results: [
      { v: '3', l: 'live knowledge sources per request' },
      { v: '4', l: 'outputs: story, art, maps, chat' },
      { v: '2', l: 'generative models orchestrated' },
    ],
    limits:
      'A full generation takes a few minutes, and output quality depends on third-party APIs and their rate limits.',
    stack: ['Python', 'Flask', 'LLaMA (Groq)', 'Stable Diffusion 3.5', 'Wikipedia API', 'DBpedia SPARQL', 'GNews'],
    live: 'https://contraai.netlify.app/',
    code: 'https://github.com/YUVRAJ-NOVA/CONTRA-AI',
    specimen: 'contra',
    tags: ['ai', 'genai'],
  },
  {
    id: 'pricing',
    name: 'Multimodal price engine',
    line: 'Pricing a product from nothing but its description and photos.',
    role: 'Solo project.',
    task: 'Predict prices for 75,000 catalogue products with 150,000 images, on a laptop GPU.',
    approach:
      'Exploration showed pack quantity alone explains 35% of price variance, so I wrote regex extractors for pack size, value and unit instead of reaching for a transformer. EfficientNet-B0 embeds the images on CUDA, and XGBoost, LightGBM and CatBoost are averaged into an ensemble. Decoupling feature extraction from training cut memory from 16 GB to 8 GB.',
    results: [
      { v: '0.876', l: 'R² on held-out products' },
      { v: '< 1 ms', l: 'inference per product' },
      { v: '3×', l: 'faster pipeline on an RTX 4050' },
      { v: '16 → 8 GB', l: 'RAM after decoupling' },
    ],
    limits:
      'The laptop-friendly seven-feature model plateaus at 67.29% SMAPE; adding image features reaches about 45% but needs 16 GB of RAM.',
    stack: ['Python', 'PyTorch', 'EfficientNet-B0', 'XGBoost', 'LightGBM', 'CatBoost', 'CUDA'],
    code: 'https://github.com/YUVRAJ-NOVA/multimodal-ecommerce-price-predictor',
    specimen: 'pricing',
    tags: ['ai', 'ds', 'ml'],
  },
  {
    id: 'quiza',
    name: 'QUIZ’A',
    line: 'A quiz that adapts to you after every answer.',
    task: 'Ask the question that teaches you the most right now, not the next one on a list.',
    approach:
      'Ability is estimated with a three-parameter Item Response Theory model, and the next question is the one whose difficulty sits closest to your current ability. Thompson sampling over Beta distributions chooses the topic, balancing weak spots with fresh ground, while Bayesian Knowledge Tracing tracks mastery per concept. It runs offline as a PWA.',
    results: [
      { v: '3', l: 'learning algorithms working together' },
      { v: '3', l: 'subjects in the question bank' },
      { v: 'Offline', l: 'service-worker PWA' },
    ],
    limits:
      'Difficulty and discrimination are set by hand in the question bank. Calibrating them on real answers is the next step.',
    stack: ['JavaScript', 'IRT (3PL)', 'Bayesian Knowledge Tracing', 'Thompson sampling', 'PWA'],
    live: 'https://yuvraj-nova.github.io/QUIZ-A/',
    code: 'https://github.com/YUVRAJ-NOVA/QUIZ-A',
    specimen: 'irt',
    tags: ['ai', 'ml'],
  },
  {
    id: 'scrap',
    name: 'Scrap to Savings',
    line: 'Putting a rupee value on factory scrap, and predicting it before it happens.',
    role: 'Data science intern at Gaurav Industries, Jan–Apr 2026.',
    task: 'A transformer-insulation plant logged copper and pre-compressed board waste but used the logs only for record-keeping. Make them forecast waste and show what it costs.',
    approach:
      'I cleaned 5,000 production logs, converted scrap kilograms into rupees at market rates and ranked the costliest defects and shifts. Two Random Forest regressors predict copper and board scrap from material issued and shift, and a Streamlit dashboard lets floor managers try what-if targets. Every Saturday I audited the line on site and presented a Model Insight Report to the director.',
    results: [
      { v: '5,000', l: 'production logs cleaned and costed' },
      { v: '± 3.04 kg', l: 'MAE, copper scrap model' },
      { v: '± 2.51 kg', l: 'MAE, board scrap model' },
      { v: '12', l: 'weekly insight reports to leadership' },
    ],
    limits:
      'Two inputs (material issued and shift) cap accuracy. Adding machine and operator context is the obvious next step.',
    stack: ['Python', 'Pandas', 'scikit-learn', 'Plotly', 'Streamlit'],
    specimen: 'scrap',
    tags: ['ds', 'data'],
  },
];

export const archive = [
  {
    name: 'CPU Insight Engine',
    what: 'Benchmarks and ML price/performance prediction for 3,800+ processors.',
    stack: 'FastAPI, scikit-learn ensembles, React',
    code: 'https://github.com/YUVRAJ-NOVA/cpu-benchmark-smart-price-prediction',
  },
  {
    name: 'Supply Chain Intelligence',
    what: 'Six-page Power BI report tracing 180K+ late orders to $293M of revenue at risk.',
    stack: 'PostgreSQL, Python, Power BI',
    code: 'https://github.com/YUVRAJ-NOVA/supply-chain-intelligence',
  },
  {
    name: 'Supply Chain Dashboard in Excel',
    what: 'Macro-free PivotTable engine over 180,519 rows, ending in a one-page C-suite plan.',
    stack: 'SQL, Pandas, Advanced Excel',
    code: 'https://github.com/YUVRAJ-NOVA/supply-chain-intelligence-excel-dashboard',
  },
  {
    name: 'CodeBook',
    what: '“People you may know” and page recommendations in pure Python, no libraries.',
    stack: 'Python standard library',
    code: 'https://github.com/YUVRAJ-NOVA/Coders-of-the-city',
  },
];

/* Specimen data (real numbers from each project). */
export const specimens = {
  leakage: {
    v1: { label: 'With recency_days', train: 0.99, cv: 0.56 },
    v2: { label: 'First-order signals only', train: 0.869, cv: 0.76, test: 0.777 },
    shap: [
      ['freight_value', 0.196],
      ['installments', 0.171],
      ['avg_item_price', 0.15],
      ['promised_days', 0.134],
      ['actual_days', 0.108],
      ['review_score', 0.094],
    ],
  },
  pricing: {
    importance: [
      ['pack_quantity', 35],
      ['value', 18],
      ['unit', 12],
      ['text_length', 8],
      ['has_organic', 5],
    ],
    arena: [
      ['XGBoost', 70.29],
      ['CatBoost', 67.79],
      ['LightGBM', 67.58],
      ['Ensemble', 67.29],
    ],
    examples: [
      'Organic Almond Butter, Pack of 24 — Value: 24 Count',
      'Gourmet dark roast whole bean coffee, 12 oz bag (6-pack)',
      'Natural argan shampoo, set of 3 × 16 fl oz',
    ],
  },
  scrap: {
    defects: [
      ['Edge tear', 358],
      ['Dimension error', 347],
      ['Material flaw', 322],
      ['Over-gauged', 283],
      ['Insulation cut', 266],
      ['Loose winding', 244],
    ],
    copperShare: 0.788, // share of total scrap cost that came from copper
    meanScrap: { copper: 1.76, board: 4.88 },
  },
};

export const research = [
  {
    q: 'Can tables get a foundation model?',
    a: 'Gradient-boosted trees still win on tabular data, but every new table means starting over. I want models that keep XGBoost’s flexibility and transfer the way language models do, so building a good model takes an afternoon of thinking rather than weeks of tuning.',
  },
  {
    q: 'How should an LLM remember?',
    a: 'Long conversations drift: assistants forget what mattered and repeat what didn’t. I’m interested in memory management that decides what to keep, what to let go and how to stay consistent with something said weeks ago.',
  },
  {
    q: 'What makes spatial sound believable?',
    a: 'ORBITUNE taught me that direction alone doesn’t create presence; distance does most of the work. I’d like to model how listeners perceive distance and test it properly with people, not just by ear.',
  },
];

/* Skills map. cluster ids match lenses[...].clusters */
export const clusters = [
  { id: 'modeling', name: 'Modelling' },
  { id: 'genai', name: 'GenAI & agents' },
  { id: 'data', name: 'Data engineering' },
  { id: 'analytics', name: 'Analytics & BI' },
  { id: 'audio', name: 'Audio & signals' },
  { id: 'craft', name: 'Product & people' },
];

export const skills = [
  ['Python', 'modeling', 'code language ml data'],
  ['scikit-learn', 'modeling', 'ml classical regression classification'],
  ['XGBoost', 'modeling', 'boosting trees tabular ml churn'],
  ['LightGBM', 'modeling', 'boosting trees tabular ml'],
  ['CatBoost', 'modeling', 'boosting trees tabular ml'],
  ['PyTorch', 'modeling', 'deep learning neural gpu'],
  ['TensorFlow', 'modeling', 'deep learning neural'],
  ['Random forests', 'modeling', 'trees regression ml'],
  ['Feature engineering', 'modeling', 'features ml leakage regex'],
  ['SHAP', 'modeling', 'explainability interpretability ml'],
  ['Cross-validation', 'modeling', 'evaluation leakage ml'],
  ['EfficientNet-B0', 'modeling', 'vision cnn image embeddings deep'],
  ['Item Response Theory', 'modeling', 'probabilistic adaptive bayesian'],
  ['Thompson sampling', 'modeling', 'bandits probabilistic bayesian'],
  ['LLMs', 'genai', 'language models ai gpt llama gemini'],
  ['RAG & grounding', 'genai', 'retrieval grounded search ai llm'],
  ['Prompt engineering', 'genai', 'llm ai prompts'],
  ['LLaMA on Groq', 'genai', 'llm inference ai'],
  ['Gemini API', 'genai', 'llm google ai agents'],
  ['Stable Diffusion', 'genai', 'image generation diffusion ai'],
  ['RLHF evaluation', 'genai', 'alignment evaluation ranking ai llm'],
  ['MCP & tool-use evals', 'genai', 'agents tools evaluation ai'],
  ['OCI Generative AI', 'genai', 'oracle cloud ai'],
  ['SQL', 'data', 'database queries analytics'],
  ['PostgreSQL', 'data', 'database sql schema'],
  ['SQLAlchemy', 'data', 'database python orm ingestion'],
  ['ETL pipelines', 'data', 'pipelines ingestion data engineering'],
  ['Medallion architecture', 'data', 'schema warehouse data engineering'],
  ['FastAPI', 'data', 'api backend python rest'],
  ['Flask', 'data', 'api backend python'],
  ['Pandas & NumPy', 'data', 'python data wrangling cleaning'],
  ['Power BI', 'analytics', 'bi dashboard visualisation'],
  ['Advanced Excel', 'analytics', 'bi spreadsheet pivot dashboard'],
  ['Tableau', 'analytics', 'bi dashboard visualisation'],
  ['Plotly & Matplotlib', 'analytics', 'charts visualisation python'],
  ['Streamlit', 'analytics', 'dashboard python app'],
  ['RFM segmentation', 'analytics', 'customers segmentation marketing'],
  ['MATLAB', 'analytics', 'numerical computing'],
  ['DSP', 'audio', 'signal processing audio'],
  ['HRTF rendering', 'audio', 'binaural spatial audio 3d'],
  ['HTDemucs', 'audio', 'source separation stems deep audio'],
  ['Librosa', 'audio', 'audio features python'],
  ['Web Audio', 'audio', 'browser audio spatial'],
  ['Human–computer interaction', 'craft', 'hci ux design product'],
  ['Product thinking', 'craft', 'product manager pm users'],
  ['Stakeholder reporting', 'craft', 'communication business reports'],
  ['Team leadership', 'craft', 'leadership events team'],
  ['Video editing & documentary', 'craft', 'film storytelling creative'],
];

/* Experience as a training log. x = position along the loss curve (0..1). */
export const checkpoints = [
  {
    when: '2023',
    x: 0.02,
    title: 'Started a BCA (Hons) in Data Science',
    org: 'Jagran Lakecity University, Bhopal',
    body: 'Joined on a 100% merit scholarship; later received the Academic Excellence Award and the Chancellor’s Scholarship.',
  },
  {
    when: 'Apr 2025',
    x: 0.2,
    title: 'AI trainer and RLHF contributor',
    org: 'Outlier.ai (Scale AI), freelance',
    body: 'Ranked model outputs on reasoning, factual accuracy and code correctness. Reached the finals of their global hackathon and was moved onto high-priority code-generation work.',
  },
  {
    when: '2025',
    x: 0.36,
    title: 'Shipped CONTRA and ORBITUNE; ran the venue for two hackathons',
    org: 'University projects and events',
    body: 'Lead architect on both projects with Subhro Pal. As Head of the Venue Committee I led ten people through two inter-university hackathons of 400+ attendees each.',
  },
  {
    when: 'Oct–Nov 2025',
    x: 0.5,
    title: 'Oracle certified; JPMorgan Chase and Deloitte simulations',
    org: 'Oracle, and Forage job simulations',
    body: 'Scored 98% (AI Foundations) and 96% (Generative AI Professional). Built a FICO-bucketed credit-risk model and a commodity-storage pricer for JPMorgan’s quant research simulation.',
  },
  {
    when: 'Jan–Apr 2026',
    x: 0.66,
    title: 'Data science intern',
    org: 'Gaurav Industries, Bhopal (hybrid)',
    body: 'Built Scrap to Savings: costed 5,000 production logs, trained scrap-prediction models and shipped a Streamlit dashboard for the factory floor.',
  },
  {
    when: 'Feb–May 2026',
    x: 0.82,
    title: 'Operations associate, AI evaluation',
    org: 'Deccan AI (contract)',
    body: 'Worked on multiple Gemini projects judging the responses and actions of MCP servers and LLM-powered tools, alongside cross-functional teams. My manager recommended me on LinkedIn.',
  },
  {
    when: '2026',
    x: 0.97,
    title: 'Graduated with an 8.9 CGPA',
    org: 'Now open to AI and data roles',
    body: 'Also completed NPTEL Human–Computer Interaction with 95% (Elite + Gold). Ready to join immediately.',
  },
];

/* Credentials as an evaluation leaderboard. score: 0..100 or null. */
export const evals = [
  { name: 'OCI 2025 AI Foundations Associate', by: 'Oracle', score: 98, when: 'Oct 2025', img: 'oci-ai-foundations' },
  { name: 'OCI 2025 Generative AI Professional', by: 'Oracle', score: 96, when: 'Oct 2025', img: 'oci-genai-professional' },
  { name: 'Human–Computer Interaction (Elite + Gold)', by: 'NPTEL', score: 95, when: 'Jan–Apr 2026', img: 'nptel-hci' },
  { name: 'Computer Application in Business', by: 'SWAYAM (IGNOU)', score: 94, when: 'Dec 2025', img: 'swayam-cab' },
  { name: 'BCA (Hons) Data Science, CGPA 8.9', by: 'Jagran Lakecity University', score: 89, display: '8.9 / 10', when: '2026' },
  { name: 'Quantitative Research Job Simulation', by: 'JPMorgan Chase via Forage', score: null, result: 'Completed', when: 'Nov 2025', img: 'jpmorgan-quant-research' },
  { name: 'Data Analytics Job Simulation', by: 'Deloitte via Forage', score: null, result: 'Completed', when: 'Nov 2025', img: 'deloitte-data-analytics' },
  { name: 'Global Hackathon', by: 'Outlier.ai (Scale AI)', score: null, result: 'Finalist', when: '2025' },
];

export const honours = [
  'Academic Excellence Award',
  'Chancellor’s Scholarship',
  '100% Merit Scholarship',
  'Head of Venue Committee, two 400+ attendee hackathons',
];

/* Knowledge base for “Ask my portfolio”. Written in first person.
   `go` is the section id a source chip scrolls to. */
export const knowledge = [
  { t: 'Who I am', go: 'about', k: 'about introduce yourself summary who background', x: "I'm Yuvraj Singh Kushwah, a data scientist and AI engineer from Bhopal, India. I graduated in 2026 with a BCA (Hons) in Data Science from Jagran Lakecity University, CGPA 8.9. I build learning systems end to end, from SQL schemas to models to the interface people actually use, and I'm drawn to research." },
  { t: 'Availability', go: 'contact', k: 'available hire join notice period start immediately open roles relocate fresher job', x: "I'm open to full-time AI engineer, ML engineer, data scientist and GenAI roles, including internships, and I can join immediately. The fastest way to reach me is email: yuvrajsk.bpl@gmail.com." },
  { t: 'Contact', go: 'contact', k: 'email contact reach linkedin github phone talk', x: 'Email me at yuvrajsk.bpl@gmail.com. I am also on LinkedIn (Yuvraj Singh Kushwah) and GitHub as YUVRAJ-NOVA, and on Kaggle as achyutayuvraj.' },
  { t: 'Deccan AI', go: 'experience', k: 'deccan ai experience work job gemini mcp evaluation rlhf agents tools operations associate', x: 'From February to May 2026 I worked with Deccan AI as an operations associate on contract. I worked on multiple Gemini projects, judging the responses and actions of MCP servers and LLM-powered tools, and doing RLHF and multimodal evaluation alongside cross-functional teams. My manager there wrote me a LinkedIn recommendation.' },
  { t: 'Gaurav Industries internship', go: 'experience', k: 'gaurav industries internship intern factory manufacturing scrap copper streamlit random forest', x: 'From January to April 2026 I was a data science intern at Gaurav Industries in Bhopal, a transformer-insulation manufacturer. I built Scrap to Savings: I cleaned 5,000 production logs, put a rupee value on copper and board scrap, trained two Random Forest models (MAE about ±3 kg and ±2.5 kg) and shipped a Streamlit dashboard. Every Saturday I audited the line on site and presented a Model Insight Report to the director.' },
  { t: 'Outlier.ai', go: 'experience', k: 'outlier scale ai rlhf trainer freelance hackathon finalist code generation', x: 'In 2025 I worked with Outlier.ai (Scale AI) as a freelance AI trainer and RLHF contributor, ranking model outputs on reasoning, factual accuracy and code correctness. I was a finalist in their global hackathon, which moved me onto high-priority code-generation tasks.' },
  { t: 'ORBITUNE overview', go: 'work-orbitune', k: 'orbitune spatial audio 3d music project htdemucs hrtf stems', x: 'ORBITUNE turns a stereo song into spatial audio where each instrument orbits your head. HTDemucs separates the song into stems, each stem gets its own orbit, and HRTF filtering renders it binaurally for headphones. I did the research, the audio engine and the backend; Subhro Pal built the interface with me. It is live at orbitune.vercel.app.' },
  { t: 'ORBITUNE equation', go: 'work-orbitune', k: 'equation formula distance dynamic variation derived math theta cos vocals', x: 'The core of ORBITUNE is a Dynamic Distance Variation equation I derived: d(θ) = d₀ · (1.125 − 0.475 · cos θ), where θ is the angle from straight ahead. A source is closest (0.65 d₀) when it passes in front of you and farthest (1.6 d₀) behind you. It fixed version two, where everything orbited at a constant distance and the vocals sounded far away and muddy. You can hear all three versions in the demo on this page.' },
  { t: 'ORBITUNE versions', go: 'work-orbitune', k: 'versions iterations v1 v2 v3 history research process', x: 'ORBITUNE went through three versions. Version one used rule-based stem separation with static, left-to-right panning. Version two added reverb, a self-made dataset of per-theme stem positions and volumes, and a revolve, but the vocals sounded distant. Version three introduced my distance equation, which is what made the mix sound natural.' },
  { t: 'RetailIQ overview', go: 'work-retailiq', k: 'retailiq churn ecommerce customer olist xgboost postgresql project', x: "RetailIQ asks why 93% of e-commerce customers never return. It's built on 99,441 real Olist orders: a nine-table PostgreSQL medallion schema, five production SQL analyses, 62 leakage-free features, an XGBoost churn model with a test ROC-AUC of 0.777, SHAP explanations and a FastAPI service with nine endpoints. It's live at retailiq.pages.dev." },
  { t: 'Catching target leakage', go: 'work-retailiq', k: 'leakage target bug mistake overfitting validation cross auc rebuilt rigor', x: 'My first RetailIQ model showed a train AUC of 0.99 and a cross-validation AUC of 0.56. That gap told me something was wrong: recency_days was both defining the churn label and being used as a feature. I rebuilt the model from first-order signals only, which gave a CV AUC of 0.760 ± 0.009 and a test AUC of 0.777.' },
  { t: 'RetailIQ findings', go: 'work-retailiq', k: 'insights findings shap freight delivery late rating business recommendation', x: 'The strongest churn predictor in RetailIQ is freight cost, ahead of review score. A single day of late delivery drops the average rating from 4.3 to 2.6, and Champions are worth about ten times the lifetime value of Lost customers. I recommended a free-shipping threshold and a delivery-SLA focus.' },
  { t: 'CONTRA', go: 'work-contra', k: 'contra grounded retrieval generation llama stable diffusion wikipedia dbpedia news storytelling art rag', x: 'CONTRA turns a topic into a grounded narrative, artwork and concept maps. The backend I architected pulls context from Wikipedia, DBpedia over SPARQL and live news, then sends it to LLaMA on Groq for the story and Stable Diffusion 3.5 for the art, with a chat to question the result. Grounding the generation in retrieved sources is what keeps it from making things up. Subhro Pal built the frontend.' },
  { t: 'Multimodal price engine', go: 'work-pricing', k: 'price prediction pricing multimodal ecommerce smape ensemble efficientnet regex amazon', x: 'My multimodal price engine predicts the price of 75,000 products from text and 150,000 images. Pack quantity alone explains 35% of price variance, so regex features did more than a transformer would have. An ensemble of XGBoost, LightGBM and CatBoost reaches R² 0.876 with under 1 ms inference; the lightweight model scores 67.29% SMAPE and image features bring that to about 45%.' },
  { t: 'Working within hardware limits', go: 'work-pricing', k: 'gpu cuda memory ram optimisation rtx laptop speed', x: 'I trained the price engine on a laptop RTX 4050. Decoupling feature extraction from training cut RAM from 16 GB to 8 GB, and GPU training made the full pipeline about three times faster.' },
  { t: 'QUIZ’A', go: 'work-quiza', k: 'quiz adaptive learning irt item response theory thompson sampling bayesian knowledge tracing education', x: "QUIZ'A is an adaptive quiz. A three-parameter IRT model estimates your ability and picks the question whose difficulty is closest to it, Thompson sampling chooses the topic, and Bayesian Knowledge Tracing tracks mastery per concept. It works offline as a PWA and is live on GitHub Pages." },
  { t: 'Research interests', go: 'research', k: 'research interests future phd study tabular foundation models memory llm', x: 'For the next couple of years I want to research flexible ML for tabular data, meaning foundation models that keep XGBoost-style flexibility but make training easier, and memory management for LLMs so long conversations stay consistent.' },
  { t: 'Skills', go: 'skills', k: 'skills stack tools technologies languages python sql frameworks', x: 'My core stack is Python and SQL with scikit-learn, XGBoost, LightGBM, CatBoost, PyTorch and TensorFlow; PostgreSQL, FastAPI and Flask for systems; Power BI, Tableau, Streamlit and advanced Excel for analytics; and LLMs, RAG, Gemini, LLaMA and Stable Diffusion for GenAI. I also know MATLAB and audio DSP.' },
  { t: 'Data and BI tools', go: 'skills', k: 'sql bi power excel tableau dashboard analytics reporting', x: 'For analysis and BI I use SQL (CTEs, window functions, RFM), PostgreSQL, Pandas, Power BI, Tableau, Streamlit, Plotly and advanced Excel. My supply-chain project traces 180K+ orders to $293M of revenue at risk in a six-page Power BI report, with a macro-free Excel version.' },
  { t: 'AI tools I use', go: 'skills', k: 'ai tools claude code cursor warp lovable replit julius coding assistants', x: 'I build with AI coding tools every day, including Claude Code, Cursor, Warp, Trae, Lovable, Replit and Julius AI.' },
  { t: 'Oracle certifications', go: 'credentials', k: 'oracle oci certification certified generative ai professional foundations associate score', x: 'I hold two Oracle Cloud Infrastructure 2025 certifications: AI Foundations Associate with 98% and Generative AI Professional with 96%, both issued in October 2025 and valid until October 2027.' },
  { t: 'Other certifications', go: 'credentials', k: 'nptel swayam jpmorgan deloitte forage simulation certificate course', x: 'I also completed NPTEL Human–Computer Interaction with 95% (Elite + Gold), SWAYAM Computer Application in Business with 94%, and the JPMorgan Chase Quantitative Research and Deloitte Data Analytics job simulations on Forage in November 2025.' },
  { t: 'JPMorgan simulation', go: 'credentials', k: 'jpmorgan quant quantitative credit risk fico commodity pricing finance', x: "In JPMorgan Chase's quantitative research simulation I analysed price data, priced a commodity storage contract, built a credit-risk model and bucketed FICO scores." },
  { t: 'Education', go: 'about', k: 'education degree university college cgpa gpa grades bca graduation scholarship', x: 'I studied a BCA (Hons) in Data Science at Jagran Lakecity University, Bhopal, graduating in 2026 with a CGPA of 8.9. I was on a 100% merit scholarship and received the Academic Excellence Award and the Chancellor’s Scholarship.' },
  { t: 'Leadership', go: 'experience', k: 'leadership team lead manage event hackathon committee venue', x: 'As Head of the Venue Committee I led a team of ten through two inter-university hackathons with 400+ attendees each, responsible for the event running smoothly from start to finish.' },
  { t: 'Product and design side', go: 'about', k: 'product manager pm design artist creative video editing documentary hci ux', x: "I think of myself as an engineer and, honestly, more of an artist who designs tech products that create real value. I edit videos and make documentaries for clients, I studied HCI on NPTEL, and long term I'd love to grow into product management." },
  { t: 'How I work', go: 'about', k: 'strengths why hire working style approach rigor communication', x: "I distrust results that look too good, I check them, and I explain them in plain language. At Gaurav Industries that meant turning kilograms of scrap into rupees for a director; on RetailIQ it meant throwing away a 0.99 AUC model because cross-validation disagreed." },
  { t: 'About this site', go: 'top', k: 'website site portfolio built how made webgl tech stack', x: 'This site is hand-written HTML, CSS and JavaScript with no framework. The hero is a custom WebGL2 particle field that denoises like a diffusion model, the ORBITUNE demo uses Web Audio HRTF panning, and this chat is BM25 retrieval over passages I wrote, running entirely in your browser.' },
  { t: 'Greeting', go: 'ask', k: 'hi hello hey namaste yo greetings', x: "Hi! Ask me about my projects, experience, skills, certifications or what I'd like to research. Every answer comes from passages on this site, so if something isn't covered I'll say so." },
];
