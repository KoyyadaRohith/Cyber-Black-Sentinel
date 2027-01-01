export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Features', to: '/features' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'FAQ & Support', to: '/faq' },
];

export const MODULES = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: 'LayoutDashboard',
    shortDesc: 'Get a quick overview of security activities and incident status.',
  },
  {
    id: 'log-analysis',
    name: 'Log Analysis',
    icon: 'FileSearch',
    shortDesc: 'Upload and analyse log files, detect anomalies and rule-based findings.',
  },
  {
    id: 'threat-detection',
    name: 'Threat Detection',
    icon: 'ShieldAlert',
    shortDesc: 'Investigate indicators (IP, domain, URL, hash) using WHOIS, VirusTotal and AbuseIPDB.',
  },
  {
    id: 'decode',
    name: 'Decode',
    icon: 'Code2',
    shortDesc: 'Decode/encode data, analyse hashes, inspect JWTs and use AES-256-GCM.',
  },
  {
    id: 'incident-management',
    name: 'Incident Management',
    icon: 'AlertTriangle',
    shortDesc: 'Create, update and manage security incidents with evidence.',
  },
  {
    id: 'automation-reports',
    name: 'Automation & Reports',
    icon: 'FileText',
    shortDesc: 'Generate, manage and store security reports with consolidated summaries.',
  },
];

export const BENEFITS = [
  {
    title: 'Centralized Operations',
    description: 'Unify log review, indicator checks, decoding, incidents and reporting in one workspace.',
    icon: 'Layers',
  },
  {
    title: 'Faster Investigation',
    description: 'Move seamlessly from flagged log findings to threat lookups and incident records.',
    icon: 'Zap',
  },
  {
    title: 'Improved Threat Visibility',
    description: 'Combine ML anomaly prioritization with deterministic Sigma/rule detections and IOC enrichment.',
    icon: 'Eye',
  },
  {
    title: 'Evidence-based Reporting',
    description: 'Export structured PDFs linked directly to preserved logs, lookups and incident evidence.',
    icon: 'FileCheck2',
  },
];

export const ABOUT_CARDS = [
  {
    title: 'Our Vision',
    description: 'To build a simple, efficient and practical SOC workspace.',
    icon: 'Target',
  },
  {
    title: 'Our Mission',
    description: 'To streamline security operations from analysis to reporting.',
    icon: 'Flag',
  },
  {
    title: 'The Problem',
    description: 'Security data is complex, scattered and time-consuming to analyse manually.',
    icon: 'AlertTriangle',
  },
  {
    title: 'Our Solution',
    description: 'A centralized platform that connects analysis, investigation, and reporting in one system.',
    icon: 'ShieldCheck',
  },
];

export const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload Logs',
    description: 'Import supported security log files.',
    icon: 'UploadCloud',
  },
  {
    step: '02',
    title: 'Analyse Activity',
    description: 'Identify normal events, ML anomalies and rule-based findings.',
    icon: 'BarChart3',
  },
  {
    step: '03',
    title: 'Investigate Threats',
    description: 'Check indicators using WHOIS, VirusTotal and AbuseIPDB.',
    icon: 'ShieldAlert',
  },
  {
    step: '04',
    title: 'Decode Data',
    description: 'Inspect hashes, JWTs, encoded data and encrypted content.',
    icon: 'Code2',
  },
  {
    step: '05',
    title: 'Manage Incidents',
    description: 'Create incidents and organise supporting evidence.',
    icon: 'AlertTriangle',
  },
  {
    step: '06',
    title: 'Generate Reports',
    description: 'Store, manage and consolidate security reports.',
    icon: 'FileText',
  },
];

export const FAQ_ITEMS = [
  {
    question: 'What is Cyber Black Sentinel?',
    answer:
      'Cyber Black Sentinel is a centralized web-based Security Operations Centre (SOC) workspace that unifies log analysis, threat detection, local decoding utilities, incident management, and PDF reporting in one platform.',
  },
  {
    question: 'Who is it designed for?',
    answer:
      'It is designed for students learning SOC operations, cybersecurity trainees, junior SOC analysts, and security analysts who need a clean, structured environment for routine investigation.',
  },
  {
    question: 'What are the main modules?',
    answer:
      'The platform consists of six core modules: Dashboard, Log Analysis, Threat Detection (WHOIS, VirusTotal, AbuseIPDB), Decode, Incident Management, and Automation & Reports.',
  },
  {
    question: 'What types of log files are supported?',
    answer:
      'Log Analysis automatically detects supported formats upon upload, including Windows Security/Sysmon JSONL, Zeek network JSONL logs, and Linux auditd logs, without requiring manual log-source selection.',
  },
  {
    question: 'Can I generate security reports?',
    answer:
      'Yes. You can export individual module PDFs (such as Log Analysis summaries, Threat Detection tool/overall PDFs, and Incident PDFs) as well as consolidated multi-source security summaries stored in the central Report Library.',
  },
  {
    question: 'How do I get started?',
    answer:
      'Click Get Started or Login once authentication and workspace modules are enabled in the next development phase to upload logs, investigate indicators, and manage incidents.',
  },
];
