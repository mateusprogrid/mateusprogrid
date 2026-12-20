// Text and data shown in the profile images. Edit here, then run build.mjs.

export default {
  header: {
    chip: "HELLO, WORLD!",
    name: "MATEUS MELO",
    role: "Software Developer & Tech Entrepreneur",
    mission: "Building Technology, Digital Products & Businesses",
    tagline: "Software Engineering · Data · AI · Innovation",
    dialogue: [
      "> Hello, I'm Mateus!",
      "> I build apps & automations",
      "> Python · TypeScript · JS",
      "> Exploring data & applied AI",
      "> Turning tech into value",
    ],
  },

  buttons: [
    { slug: "play", label: "PLAY BYTE RUN", primary: true, play: true },
    { slug: "portfolio", label: "PORTFOLIO", icon: "globe" },
  ],

  socials: [
    { slug: "linkedin", label: "LinkedIn", icon: "linkedin" },
    { slug: "email", label: "Email", icon: "gmail" },
    { slug: "instagram", label: "Instagram", icon: "instagram" },
    { slug: "whatsapp", label: "WhatsApp", icon: "whatsapp" },
  ],

  coffee: { label: "BUY ME A COFFEE" },

  menu: [
    { slug: "about", label: "ABOUT" },
    { slug: "projects", label: "PROJECTS" },
    { slug: "arcade", label: "ARCADE" },
    { slug: "stack", label: "STACK" },
    { slug: "stats", label: "STATS" },
    { slug: "guestbook", label: "GUESTBOOK" },
  ],

  titles: [
    { slug: "about", label: "ABOUT ME" },
    { slug: "projects", label: "FEATURED PROJECTS" },
    { slug: "arcade", label: "ARCADE" },
    { slug: "stack", label: "TECH STACK" },
    { slug: "stats", label: "GITHUB STATS" },
    { slug: "guestbook", label: "GUESTBOOK" },
  ],

  dialog: {
    desktop: ["> Want to know more about Mateus?", "> Pick a question below!"],
    mobile: ["> Want to know more?", "> Pick a question below!"],
  },

  projects: [
    {
      slug: "area-pro",
      title: "AREAPRO",
      acute: 0,
      tagline: ["Turns measurements into material", "quantities and renovation cost estimates."],
      tags: ["Flutter", "Dart", "Material 3"],
      status: "RELEASED · v1.0.0",
      cta: "VIEW REPOSITORY",
      sprite: "ruler",
      colors: { body: "#1f56c2", accent: "#2f6fe4", dark: "#123c8f" },
    },
    {
      slug: "job-discovery",
      title: "JOB DISCOVERY",
      tagline: ["Compares requirements from real job", "postings to decide what to study next."],
      tags: ["Python", "React", "TypeScript", "PostgreSQL", "Gemini"],
      status: "IN DEVELOPMENT · CODE NOT PUBLIC",
      cta: "READ THE CASE STUDY",
      sprite: "magnifier",
      colors: { body: "#c45f1c", accent: "#ec8434", dark: "#8c3f0e" },
    },
    {
      slug: "pex-meteors",
      title: "PEX METEORS",
      tagline: ["Arcade shooter with 14 levels, built", "from scratch with the Canvas API."],
      tags: ["JavaScript", "HTML5 Canvas", "CSS"],
      status: "PLAYABLE IN THE BROWSER",
      cta: "VIEW REPOSITORY",
      sprite: "ship",
      colors: { body: "#3a2a86", accent: "#6a4fe0", dark: "#241a5c" },
    },
    {
      slug: "medieval-runner",
      title: "MEDIEVAL RUNNER",
      tagline: ["Endless runner with jump physics and", "animated sprites, made for the browser."],
      tags: ["JavaScript", "Canvas API", "CSS"],
      status: "PLAYABLE IN THE BROWSER",
      cta: "VIEW REPOSITORY",
      sprite: "sword",
      colors: { body: "#23744a", accent: "#35a368", dark: "#14502f" },
    },
  ],

  arcade: {
    subtitle: "A RUNNER GAME I BUILT FOR MY PORTFOLIO",
    // Public ranking of the game on the portfolio. Update the version if the API changes.
    leaderboardUrl: "https://hub.mateusmelo.workers.dev/api/runner/v7/leaderboard",
  },

  stack: [
    {
      slug: "languages",
      title: "LANGUAGES",
      color: "#ffd166",
      items: [
        { icon: "python", label: "Python" },
        { icon: "typescript", label: "TypeScript" },
        { icon: "javascript", label: "JavaScript" },
        { icon: "openjdk", label: "Java" },
        { icon: "database", label: "SQL", color: "#8dd8ff" },
        { icon: "dart", label: "Dart" },
      ],
    },
    {
      slug: "frontend",
      title: "FRONTEND",
      color: "#8dd8ff",
      items: [
        { icon: "react", label: "React" },
        { icon: "nextdotjs", label: "Next.js" },
        { icon: "tailwindcss", label: "Tailwind" },
        { icon: "html5", label: "HTML" },
        { icon: "css", label: "CSS", color: "#a98bff" },
      ],
    },
    {
      slug: "backend",
      title: "BACKEND & APIS",
      color: "#91dfb4",
      items: [
        { icon: "nodedotjs", label: "Node.js" },
        { icon: "nestjs", label: "NestJS" },
        { icon: "django", label: "Django", color: "#44b78b" },
        { icon: "fastapi", label: "FastAPI" },
        { icon: "springboot", label: "Spring Boot" },
        { icon: "api", label: "REST APIs", color: "#91dfb4" },
      ],
    },
    {
      slug: "data",
      title: "DATA & BI",
      color: "#c8b9ff",
      items: [
        { icon: "database", label: "SQL Server", color: "#e8564a" },
        { icon: "mysql", label: "MySQL", color: "#5d9bd5" },
        { icon: "postgresql", label: "PostgreSQL", color: "#6c93e8" },
        { icon: "snowflake", label: "Snowflake" },
        { icon: "pandas", label: "pandas", color: "#c8b9ff" },
        { icon: "bars", label: "Power BI" },
      ],
    },
    {
      slug: "ai-automation",
      title: "AI & AUTOMATION",
      color: "#ff9f5a",
      items: [
        { icon: "googlegemini", label: "Gemini", color: "#a98bff" },
        { icon: "langchain", label: "LangChain", color: "#7fc8ff" },
        { icon: "scikitlearn", label: "scikit-learn" },
        { icon: "selenium", label: "Selenium" },
        { icon: "googleappsscript", label: "Apps Script" },
        { icon: "sap", label: "SAP" },
      ],
    },
    {
      slug: "tools",
      title: "MOBILE, CLOUD & TOOLS",
      color: "#ff8fb1",
      items: [
        { icon: "flutter", label: "Flutter", color: "#5ec8f8" },
        { icon: "git", label: "Git" },
        { icon: "githubactions", label: "Actions" },
        { icon: "docker", label: "Docker", color: "#2496ed" },
        { icon: "cloudflareworkers", label: "Cloudflare" },
        { icon: "linux", label: "Linux" },
      ],
    },
  ],

  quests: [
    { kind: "MAIN", title: "Job Discovery", detail: "Python · React · TypeScript · PostgreSQL · Gemini", status: "IN PROGRESS", color: "#ffd166" },
    { kind: "SIDE", title: "Personal Finance System", detail: "React · TypeScript · Next.js", status: "IN PROGRESS", color: "#8dd8ff" },
    { kind: "STUDY", title: "LLMs, AI agents & RAG", detail: "Applied AI for real business problems", status: "LEARNING", color: "#c8b9ff" },
    { kind: "CLASS", title: "Systems Analysis & Development", detail: "USCS · São Caetano do Sul", status: "JUL 2027", color: "#91dfb4" },
  ],

  guestbook: {
    heading: "Leave your mark!",
    lines: ["Click to open a pre-filled issue.", "A GitHub Action adds you to the board", "and closes the issue for you."],
  },

  footer: {
    title: "THANKS FOR VISITING!",
    cta: "Continue on my portfolio",
  },
};
