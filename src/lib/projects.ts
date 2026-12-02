export type ProjectCategory = "personal" | "course";

export type Project = {
  title: string;
  description: string;
  tech: string[];
  category: ProjectCategory;
  /** Shows an "In progress" badge; omit for finished projects. */
  status?: "in-progress";
  /** Shown in the "Featured projects" row on the home page. */
  featured?: boolean;
  github?: string;
  demo?: string;
};

export const projects: Project[] = [
  {
    title: "Personal Website",
    description:
      "This site — built with Next.js App Router, Tailwind CSS, and a markdown-powered blog with tag filtering.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS"],
    category: "personal",
    github: "https://github.com/kwei-zhang/ZJN",
  },
  {
    title: "Interview Pal",
    description:
      "An invite-only interview prep workspace covering the LeetCode Top Interview 150, STAR behavioral stories, and system design, with live voice mock interviews led by an OpenAI interviewer that verifies Python solutions with Code Interpreter.",
    tech: ["Next.js", "TypeScript", "OpenAI Realtime"],
    category: "personal",
    featured: true,
    github: "https://github.com/kwei-zhang/Interview-Pal",
    demo: "https://www.kwei.me/interview/",
  },
  {
    title: "ZhiJN Desk Pet",
    description:
      "A Raspberry Pi desktop pet robot connected to AI: an animated face on a small screen, voice conversations, and servo gestures it picks for itself, with camera vision and smart-home tools next on the roadmap.",
    tech: ["Raspberry Pi", "OpenAI API", "Voice AI", "Servos"],
    category: "personal",
    featured: true,
    status: "in-progress",
    github: "https://github.com/kwei-zhang/ZhiJN",
  },
  {
    title: "Wanderlit",
    description:
      "A world map that lights up one place at a time, only after I've actually traveled there in person, turning real trips into a glowing record of everywhere I've been.",
    tech: ["Web App", "Interactive Map", "Geolocation"],
    category: "personal",
    status: "in-progress",
  },
  {
    title: "LeaseLens",
    description:
      "An AI lease analysis tool that uses RAG and citation-grounded reasoning to review residential lease clauses and flag potential tenant-law issues.",
    tech: ["Next.js", "TypeScript", "RAG", "SQLite"],
    category: "course",
    featured: true,
    github: "https://github.com/zane-wan/LeaseLens",
    demo: "https://leaselens.website/",
  },
  {
    title: "ESP32 BPM Monitor",
    description:
      "An ESP32-based heart rate monitoring system that samples ECG/PPG sensor data, detects heartbeat peaks, calculates BPM, and streams timestamped readings to Firebase Realtime Database.",
    tech: ["ESP32", "Arduino", "Firebase", "WiFi", "NTP"],
    category: "course",
    github: "",
    demo: "",
  },
  {
    title: "CS140 Pintos Operating System",
    description:
      "An instructional operating system extended with priority scheduling, user program support with system calls, and virtual memory with demand paging.",
    tech: ["C", "x86", "QEMU"],
    category: "course",
  },
  {
    title: "Course Hub",
    description:
      "A cloud-native course resource management platform with role-based access control, secure file uploads, metadata search, and admin monitoring.",
    tech: ["Next.js", "TypeScript", "Node.js", "PostgreSQL", "Kubernetes"],
    category: "course",
    github: "https://github.com/kwei-zhang/CourseHub",
    // demo: "https://chalatus.com/login",
  },
  {
    title: "SpheriChem",
    description:
      "A deep learning project for molecular property prediction that compares CNN, graph neural network, and spherical convolution approaches on the QM7b dataset.",
    tech: ["Python", "PyTorch", "Pandas", "Jupyter"],
    category: "course",
    github: "https://github.com/njzfjiang/SpheriChem",
    demo: "",
  },
  {
    title: "Project Momentum",
    description:
      "An AI-powered productivity platform that organizes tasks into personalized schedules, integrates with Google Calendar, and supports real-time video collaboration.",
    tech: ["Vue", "TypeScript", "Express", "Redis", "MySQL"],
    github: "https://github.com/chaunguyenm/project-momentum",
    // demo: "https://momentum-app.ca",
    category: "course",
  },
  {
    title: "CS336 Language Modeling from Scratch",
    description:
      "A from-scratch language modeling project implementing core LLM components, including tokenization, transformer modules, training utilities, and evaluation workflows.",
    tech: ["Python", "PyTorch", "Fine-tuning", "LLM"],
    github: "https://github.com/orgs/kwei-learning/repositories",
    demo: "",
    category: "course",
  }

];
