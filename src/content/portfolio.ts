import type { EssenceId } from './essences'

export type Media = { kind: 'image' | 'pdf'; src: string; label: string }
type Link = { href: string; label: string }

export type PortfolioEntry = {
  title: string
  context?: string
  dates?: string
  description?: string
  items?: readonly string[]
  media?: readonly Media[]
  verification?: Link
}

export type Project = {
  id: string
  name: string
  category: string
  role?: string
  status?: string
  overview: string
  description?: string
  featured?: boolean
  problem?: string
  solution?: string
  features: readonly string[]
  technology: readonly string[]
  architecture?: string
  contributions?: readonly string[]
  challenges?: string
  impact?: readonly string[]
  gallery?: readonly Media[]
  demo?: string
  source?: string
}

export type PortfolioSectionData = {
  archiveTitle: string
  intro?: string
  groups?: readonly { title: string; items: readonly string[] }[]
  entries?: readonly PortfolioEntry[]
  projects?: readonly Project[]
  timeline?: boolean
  closing?: string
}

export type PortfolioContent = {
  schemaVersion: number
  owner?: { id: string; username: string; updatedAt?: string; appearance: import('../features/realm/accountData').AvatarAppearance }
  academicHighlight?: { value: string; verification: 'reported' | 'verified' }
  profile: {
    displayName: string
    title: string
    tagline: string
    biography?: string
    availability: string
    github: string
    linkedin: string
    email: string
    photo?: string
    websites?: readonly string[]
    resume?: { href: string; fileName: string }
  }
  sections: Record<EssenceId, PortfolioSectionData>
}

export interface PortfolioContentProvider {
  getPortfolio(): PortfolioContent
}

const academicCgpa = '9.2/10'
const kampusKartMilestones = ['1,200+ books sold', '70+ orders within two weeks', '₹22,000+ revenue in one reported month']
const availability = 'Open to software engineering internships and technical collaborations.'

const localPortfolio: PortfolioContent = {
  schemaVersion: 2,
  academicHighlight: { value: academicCgpa, verification: 'reported' },
  profile: {
    displayName: 'Ganesh Vanamala',
    title: 'Software Engineering | Computer Science Undergraduate',
    tagline: 'Building meaningful software through technology, innovation and leadership.',
    availability,
    github: 'https://github.com/ganeshvanamala',
    linkedin: 'https://linkedin.com/in/ganeshvanamala',
    email: 'ganeshvanamala16@gmail.com',
  },
  sections: {
    education: {
      archiveTitle: 'The Foundation',
      timeline: true,
      entries: [
        { title: 'KL University', context: 'B.Tech in Computer Science and Engineering Honours', dates: '2024–2028 · Pursuing', description: `Reported CGPA · ${academicCgpa}` },
        { title: 'Excellencia Junior College, Hyderabad', context: 'Mathematics, Physics and Chemistry (MPC)', dates: '2022–2024' },
        { title: 'Delhi Public School, Warangal', context: 'Class X', dates: '2022' },
      ],
      groups: [{ title: 'Academic interests', items: ['Software engineering', 'Data structures and algorithms', 'Cloud computing', 'Artificial intelligence', 'System design'] }],
    },
    projects: {
      archiveTitle: 'The Sacred Creations',
      projects: [
        {
          id: 'codefora', name: 'CodeFora', role: 'Founder', category: 'Collaborative Developer Platform',
          overview: 'A browser-based workspace where developers can write code together, communicate, and build projects.',
          problem: 'Pair programming and technical interviews often require separate tools for editing, talking, drawing, and running code.',
          solution: 'Bring shared files, an editor, audio, and execution into a single browser room.',
          features: ['Real-time collaborative editing across files', 'Multi-file workspaces and live web previews', 'Remote code execution through Judge0', 'WebRTC voice and a shared canvas', 'Problem library and automated grading', 'Room visibility and host controls', 'Context-aware AI assistant'],
          technology: ['React', 'Vite', 'Tailwind CSS', 'Monaco', 'Yjs', 'WebSockets', 'Socket.IO', 'Node.js', 'Express', 'Firebase', 'WebRTC', 'Judge0'],
          architecture: 'The React client embeds Monaco. Yjs synchronizes documents over WebSockets, while Socket.IO carries presence and other short-lived events. The Node.js backend uses Firebase for identity and room records and delegates execution to Judge0.',
          challenges: 'The project documents its use of conflict-free document synchronization and per-file subscriptions to manage concurrent edits and reduce unnecessary synchronization.',
          demo: 'https://codefora.online', source: 'https://github.com/ganeshvanamala/Codefora',
        },
        {
          id: 'kampuskart', name: 'KampusKart', role: 'Founder', category: 'Student-Focused Academic Marketplace',
          overview: 'An academic commerce platform for discovering and ordering workbooks and other printed educational materials.',
          problem: 'Students need a convenient way to find course materials, request custom printing, and see the status of an order.',
          solution: 'Combine a workbook catalogue, custom PDF uploads, a cart, checkout, and an order timeline.',
          features: ['Workbook catalogue by year and semester', 'Custom PDF uploads with printing options', 'Persistent cart and checkout', 'Student accounts and order history', 'Order status tracking and administration'],
          technology: ['React', 'Vite', 'Tailwind CSS', 'Node.js', 'Express', 'MongoDB Atlas', 'Mongoose', 'Cloudinary', 'JWT'],
          architecture: 'A React storefront calls an Express API for accounts, catalogue, cart, and orders. MongoDB stores records, and Cloudinary hosts uploads.',
          impact: kampusKartMilestones,
          demo: 'https://kampuskart.online', source: 'https://github.com/ganeshvanamala/KampusKart',
        },
        {
          id: 'su-ai', name: 'SU AI', category: 'AI Productivity and Automation', status: 'Research and development in progress',
          overview: 'A local-first productivity assistant designed to analyze desktop activity, understand work patterns, and assist with reports and professional writing.',
          problem: 'Turning a day’s desktop activity into a readable account of work takes time and can expose sensitive personal records.',
          solution: 'Keep activity records on the device and use AI to help with analysis and drafting. Publishing requires human approval.',
          features: ['Desktop activity monitoring', 'Activity and work-pattern analysis', 'Productivity reports', 'AI-assisted content drafting', 'Human-approved publishing workflows'],
          technology: ['Python', 'SQLite', 'Tkinter', 'OpenRouter', 'Git'],
        },
      ],
    },
    experience: {
      archiveTitle: 'Beyond the Classroom',
      intro: 'Practical experience from building software, developing products, and carrying out independent research.',
      entries: [
        { title: 'CodeFora', items: ['Collaborative software development', 'Product development', 'Technical problem-solving', 'Real-time application development'] },
        { title: 'KampusKart', items: ['Entrepreneurship', 'Academic commerce product development', 'Real-world problem-solving', 'Business and technology integration'] },
        { title: 'SU AI', items: ['Independent research and development', 'AI integration', 'Productivity automation', 'Local-first software development'] },
      ],
    },
    'technical-skills': {
      archiveTitle: 'The Arsenal of Knowledge',
      intro: 'This toolkit includes technologies used in collaborative projects and subjects I study independently. The proficiency notes describe my current level.',
      groups: [
        { title: 'Programming', items: ['Python', 'Java', 'JavaScript', 'C'] },
        { title: 'Frontend', items: ['HTML', 'CSS', 'React', 'Tailwind CSS', 'Vite'] },
        { title: 'Backend', items: ['Node.js', 'Express.js', 'FastAPI', 'Spring Boot', 'REST APIs'] },
        { title: 'Databases', items: ['SQL', 'MySQL', 'PostgreSQL', 'MongoDB'] },
        { title: 'Cloud and deployment', items: ['AWS', 'Vercel', 'Render', 'Cloudinary'] },
        { title: 'Developer tools', items: ['Git', 'GitHub', 'VS Code'] },
        { title: 'Computer science', items: ['Data structures and algorithms', 'System design', 'Problem-solving'] },
      ],
      entries: [
        { title: 'Strong foundation', description: 'Python' },
        { title: 'Working knowledge', description: 'SQL, data structures and algorithms, and system design' },
        { title: 'Developing proficiency', description: 'AWS, Git, and GitHub' },
        { title: 'Currently learning', description: 'Java, JavaScript, React, backend frameworks, MongoDB, and generative AI' },
      ],
    },
    achievements: {
      archiveTitle: 'The Chronicles of Triumph',
      entries: [
        { title: 'AWS Certified Cloud Practitioner', context: 'Certification · Amazon Web Services', dates: 'Reported validity through June 19, 2029' },
        { title: 'Introduction to Machine Learning', context: 'Course credential · NPTEL and IIT Madras' },
        { title: 'GitHub Copilot', context: 'Learning credential · Microsoft Learn' },
        { title: 'Cambridge Linguaskill', context: 'Language assessment · Reported level B2' },
        { title: 'CodeChef', context: 'Competitive programming', description: 'Reported rating · 1388' },
        { title: 'Academic CGPA', context: 'KL University', description: `Reported CGPA · ${academicCgpa}` },
        { title: 'KampusKart business milestones', context: 'Team-reported figures', items: kampusKartMilestones },
      ],
    },
    leadership: {
      archiveTitle: 'The Chronicles of Influence',
      entries: [
        { title: 'President — MEGHA / AWS Cloud Computing Club', context: 'KL University', dates: '2026–2027', items: ['Community leadership and cloud computing education', 'Technical initiatives, workshops, and peer learning', 'Coordination of the Technical, Public Relations, and Design wings'] },
        { title: 'Founder — KampusKart', items: ['Entrepreneurial leadership and product vision', 'Student-focused business development', 'Real-world problem-solving'] },
        { title: 'Founder — CodeFora', items: ['Technical leadership and product innovation', 'Collaborative software development', 'Developer-focused platform development'] },
      ],
      groups: [{ title: 'Leadership approach', items: ['Entrepreneurship', 'Product vision', 'Technical decision-making', 'Team management', 'Community building', 'Strategic planning', 'Initiative and ownership'] }],
    },
    vision: {
      archiveTitle: 'Beyond the Horizon',
      intro: 'To become a versatile software engineer, innovator and entrepreneur who builds meaningful technology, solves real-world problems and empowers others through innovation.',
      entries: [{ title: 'Open to collaboration', description: 'Software engineering internships, technical collaborations, and innovative projects.' }],
      groups: [{ title: 'Future goals', items: [
        'Build scalable, reliable and impactful software systems.',
        'Explore intelligent systems and AI-powered automation.',
        'Develop practical cloud infrastructure and architecture expertise.',
        'Transform innovative ideas into sustainable products.',
        'Build communities that encourage collaboration and continuous learning.',
      ] }],
      closing: 'Mastery is not a destination, but an endless journey of discovery.',
    },
  },
}

export const portfolioProvider: PortfolioContentProvider = { getPortfolio: () => localPortfolio }
