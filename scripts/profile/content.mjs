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
      "> Software · Data · AI",
      "> Python · TypeScript · SQL",
      "> Apps, pipelines & AI agents",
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
  ],

  coffee: { label: "BUY ME A COFFEE" },

  menu: [
    { slug: "about", label: "ABOUT" },
    { slug: "whoami", label: "WHOAMI" },
    { slug: "stack", label: "STACK" },
    { slug: "stats", label: "STATS" },
    { slug: "arcade", label: "ARCADE" },
    { slug: "guestbook", label: "GUESTBOOK" },
  ],

  titles: [
    { slug: "about", label: "ABOUT ME" },
    { slug: "whoami", label: "WHOAMI" },
    { slug: "stack", label: "TECH STACK" },
    { slug: "stats", label: "GITHUB STATS" },
    { slug: "arcade", label: "ARCADE" },
    { slug: "guestbook", label: "GUESTBOOK" },
  ],

  dialog: {
    desktop: ["> Want to know more about Mateus?", "> Pick a question below!"],
    mobile: ["> Want to know more?", "> Pick a question below!"],
  },

  // neofetch-style card. Uptime is added by build.mjs.
  whoami: {
    info: [
      { key: "Location", value: "São Paulo, Brazil" },
      { key: "Focus", value: "Software · Data · AI · Automation" },
      { key: "Languages", value: "Python, TypeScript, JavaScript, SQL" },
      { key: "Frontend", value: "React, Next.js, Tailwind CSS" },
      { key: "Backend", value: "Node.js, NestJS, FastAPI, REST APIs" },
      { key: "Data", value: "PostgreSQL, pandas, Spark, Airflow, Power BI" },
      { key: "AI", value: "LLMs, RAG, AI agents, LangChain, LangGraph" },
      { key: "Cloud", value: "AWS, Docker, GitHub Actions, Linux" },
      { key: "Building", value: "Job Discovery, a career intelligence platform" },
      { key: "Speaks", value: "Portuguese, English, Spanish" },
    ],
    contact: [
      { key: "Email", value: "mateusmelo.info@gmail.com" },
      { key: "LinkedIn", value: "in/mateus-melo-746818364" },
      { key: "Portfolio", value: "hub.mateusmelo.workers.dev" },
    ],
  },

  arcade: {
    subtitle: "A MINI GAME ON MY PORTFOLIO, JUST FOR FUN",
    // Public ranking of the game on the portfolio. Update the version if the API changes.
    leaderboardUrl: "https://hub.mateusmelo.workers.dev/api/runner/v7/leaderboard",
  },

  // What software, full stack, data, AI and automation job postings ask for most.
  stack: [
    {
      slug: "languages",
      title: "LANGUAGES",
      color: "#ffd166",
      items: [
        { icon: "python", label: "Python" },
        { icon: "typescript", label: "TypeScript" },
        { icon: "javascript", label: "JavaScript" },
        { icon: "database", label: "SQL", color: "#8dd8ff" },
        { icon: "html5", label: "HTML" },
        { icon: "css", label: "CSS", color: "#a98bff" },
      ],
    },
    {
      slug: "frontend",
      title: "FRONTEND & MOBILE",
      color: "#8dd8ff",
      items: [
        { icon: "react", label: "React" },
        { icon: "nextdotjs", label: "Next.js" },
        { icon: "tailwindcss", label: "Tailwind" },
        { icon: "vite", label: "Vite" },
        { icon: "jest", label: "Jest", color: "#e8564a" },
        { icon: "flutter", label: "Flutter", color: "#5ec8f8" },
      ],
    },
    {
      slug: "backend",
      title: "BACKEND & APIS",
      color: "#91dfb4",
      items: [
        { icon: "nodedotjs", label: "Node.js" },
        { icon: "nestjs", label: "NestJS" },
        { icon: "express", label: "Express" },
        { icon: "fastapi", label: "FastAPI" },
        { icon: "django", label: "Django", color: "#44b78b" },
        { icon: "api", label: "REST APIs", color: "#91dfb4" },
      ],
    },
    {
      slug: "databases",
      title: "DATABASES",
      color: "#8dd8ff",
      items: [
        { icon: "postgresql", label: "PostgreSQL", color: "#6c93e8" },
        { icon: "mysql", label: "MySQL", color: "#5d9bd5" },
        { icon: "database", label: "SQL Server", color: "#e8564a" },
        { icon: "mongodb", label: "MongoDB" },
        { icon: "redis", label: "Redis" },
        { icon: "supabase", label: "Supabase" },
      ],
    },
    {
      slug: "data-engineering",
      title: "DATA ENGINEERING",
      color: "#c8b9ff",
      items: [
        { icon: "pandas", label: "pandas", color: "#c8b9ff" },
        { icon: "apachespark", label: "Spark" },
        { icon: "apacheairflow", label: "Airflow", color: "#3fa7f5" },
        { icon: "databricks", label: "Databricks" },
        { icon: "snowflake", label: "Snowflake" },
        { icon: "pipeline", label: "ETL / ELT", color: "#c8b9ff" },
      ],
    },
    {
      slug: "data-analysis",
      title: "DATA ANALYSIS & ML",
      color: "#ffd166",
      items: [
        { icon: "numpy", label: "NumPy", color: "#7fb3d8" },
        { icon: "jupyter", label: "Jupyter" },
        { icon: "scikitlearn", label: "scikit-learn" },
        { icon: "plotly", label: "Plotly" },
        { icon: "bars", label: "Power BI" },
        { icon: "sheet", label: "Excel", color: "#33c481" },
      ],
    },
    {
      slug: "ai",
      title: "AI ENGINEERING",
      color: "#ff9f5a",
      items: [
        { icon: "llm", label: "LLMs", color: "#ff9f5a" },
        { icon: "rag", label: "RAG", color: "#ff9f5a" },
        { icon: "agent", label: "AI Agents", color: "#ff9f5a" },
        { icon: "langchain", label: "LangChain", color: "#7fc8ff" },
        { icon: "langgraph", label: "LangGraph", color: "#7fc8ff" },
        { icon: "huggingface", label: "Hugging Face" },
      ],
    },
    {
      slug: "devops",
      title: "CLOUD, DEVOPS & AUTOMATION",
      color: "#ff8fb1",
      items: [
        { icon: "cloud", label: "AWS", color: "#ff9900" },
        { icon: "docker", label: "Docker", color: "#2496ed" },
        { icon: "git", label: "Git" },
        { icon: "githubactions", label: "Actions" },
        { icon: "linux", label: "Linux" },
        { icon: "n8n", label: "n8n" },
      ],
    },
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
