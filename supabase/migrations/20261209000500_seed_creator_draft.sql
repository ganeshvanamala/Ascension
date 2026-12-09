-- The approved local portfolio seeds an editable draft. Publication requires an Admin action.
select ascension_private.store_creator_draft($ascension_draft$
{
  "profile": {
    "displayName": "Ganesh Vanamala",
    "title": "Software Engineering | Computer Science Undergraduate",
    "tagline": "Building meaningful software through technology, innovation and leadership.",
    "availability": "Open to software engineering internships and technical collaborations.",
    "github": "https://github.com/ganeshvanamala",
    "linkedin": "https://linkedin.com/in/ganeshvanamala",
    "email": "ganeshvanamala16@gmail.com"
  },
  "academicHighlight": {
    "value": "9.2/10",
    "verification": "reported"
  },
  "archives": {
    "education": {
      "archiveTitle": "The Foundation",
      "timeline": true,
      "items": [
        {
          "key": "entry-0",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "KL University",
            "context": "B.Tech in Computer Science and Engineering Honours",
            "dates": "2024–2028 · Pursuing",
            "description": "Reported CGPA · 9.2/10"
          }
        },
        {
          "key": "entry-1",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Excellencia Junior College, Hyderabad",
            "context": "Mathematics, Physics and Chemistry (MPC)",
            "dates": "2022–2024"
          }
        },
        {
          "key": "entry-2",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Delhi Public School, Warangal",
            "context": "Class X",
            "dates": "2022"
          }
        },
        {
          "key": "group-0",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Academic interests",
            "items": [
              "Software engineering",
              "Data structures and algorithms",
              "Cloud computing",
              "Artificial intelligence",
              "System design"
            ]
          }
        }
      ]
    },
    "projects": {
      "archiveTitle": "The Sacred Creations",
      "items": [
        {
          "key": "codefora",
          "kind": "project",
          "visible": true,
          "content": {
            "id": "codefora",
            "name": "CodeFora",
            "role": "Founder",
            "category": "Collaborative Developer Platform",
            "overview": "A browser-based workspace where developers can write code together, communicate, and build projects.",
            "problem": "Pair programming and technical interviews often require separate tools for editing, talking, drawing, and running code.",
            "solution": "Bring shared files, an editor, audio, and execution into a single browser room.",
            "features": [
              "Real-time collaborative editing across files",
              "Multi-file workspaces and live web previews",
              "Remote code execution through Judge0",
              "WebRTC voice and a shared canvas",
              "Problem library and automated grading",
              "Room visibility and host controls",
              "Context-aware AI assistant"
            ],
            "technology": [
              "React",
              "Vite",
              "Tailwind CSS",
              "Monaco",
              "Yjs",
              "WebSockets",
              "Socket.IO",
              "Node.js",
              "Express",
              "Firebase",
              "WebRTC",
              "Judge0"
            ],
            "architecture": "The React client embeds Monaco. Yjs synchronizes documents over WebSockets, while Socket.IO carries presence and other short-lived events. The Node.js backend uses Firebase for identity and room records and delegates execution to Judge0.",
            "challenges": "The project documents its use of conflict-free document synchronization and per-file subscriptions to manage concurrent edits and reduce unnecessary synchronization.",
            "demo": "https://codefora.online",
            "source": "https://github.com/ganeshvanamala/Codefora"
          }
        },
        {
          "key": "kampuskart",
          "kind": "project",
          "visible": true,
          "content": {
            "id": "kampuskart",
            "name": "KampusKart",
            "role": "Founder",
            "category": "Student-Focused Academic Marketplace",
            "overview": "An academic commerce platform for discovering and ordering workbooks and other printed educational materials.",
            "problem": "Students need a convenient way to find course materials, request custom printing, and see the status of an order.",
            "solution": "Combine a workbook catalogue, custom PDF uploads, a cart, checkout, and an order timeline.",
            "features": [
              "Workbook catalogue by year and semester",
              "Custom PDF uploads with printing options",
              "Persistent cart and checkout",
              "Student accounts and order history",
              "Order status tracking and administration"
            ],
            "technology": [
              "React",
              "Vite",
              "Tailwind CSS",
              "Node.js",
              "Express",
              "MongoDB Atlas",
              "Mongoose",
              "Cloudinary",
              "JWT"
            ],
            "architecture": "A React storefront calls an Express API for accounts, catalogue, cart, and orders. MongoDB stores records, and Cloudinary hosts uploads.",
            "impact": [
              "1,200+ books sold",
              "70+ orders within two weeks",
              "₹22,000+ revenue in one reported month"
            ],
            "demo": "https://kampuskart.online",
            "source": "https://github.com/ganeshvanamala/KampusKart"
          }
        },
        {
          "key": "su-ai",
          "kind": "project",
          "visible": true,
          "content": {
            "id": "su-ai",
            "name": "SU AI",
            "category": "AI Productivity and Automation",
            "status": "Research and development in progress",
            "overview": "A local-first productivity assistant designed to analyze desktop activity, understand work patterns, and assist with reports and professional writing.",
            "problem": "Turning a day’s desktop activity into a readable account of work takes time and can expose sensitive personal records.",
            "solution": "Keep activity records on the device and use AI to help with analysis and drafting. Publishing requires human approval.",
            "features": [
              "Desktop activity monitoring",
              "Activity and work-pattern analysis",
              "Productivity reports",
              "AI-assisted content drafting",
              "Human-approved publishing workflows"
            ],
            "technology": [
              "Python",
              "SQLite",
              "Tkinter",
              "OpenRouter",
              "Git"
            ]
          }
        }
      ]
    },
    "experience": {
      "archiveTitle": "Beyond the Classroom",
      "intro": "Practical experience from building software, developing products, and carrying out independent research.",
      "items": [
        {
          "key": "entry-0",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "CodeFora",
            "items": [
              "Collaborative software development",
              "Product development",
              "Technical problem-solving",
              "Real-time application development"
            ]
          }
        },
        {
          "key": "entry-1",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "KampusKart",
            "items": [
              "Entrepreneurship",
              "Academic commerce product development",
              "Real-world problem-solving",
              "Business and technology integration"
            ]
          }
        },
        {
          "key": "entry-2",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "SU AI",
            "items": [
              "Independent research and development",
              "AI integration",
              "Productivity automation",
              "Local-first software development"
            ]
          }
        }
      ]
    },
    "technical-skills": {
      "archiveTitle": "The Arsenal of Knowledge",
      "intro": "This toolkit includes technologies used in collaborative projects and subjects I study independently. The proficiency notes describe my current level.",
      "items": [
        {
          "key": "entry-0",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Strong foundation",
            "description": "Python"
          }
        },
        {
          "key": "entry-1",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Working knowledge",
            "description": "SQL, data structures and algorithms, and system design"
          }
        },
        {
          "key": "entry-2",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Developing proficiency",
            "description": "AWS, Git, and GitHub"
          }
        },
        {
          "key": "entry-3",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Currently learning",
            "description": "Java, JavaScript, React, backend frameworks, MongoDB, and generative AI"
          }
        },
        {
          "key": "group-0",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Programming",
            "items": [
              "Python",
              "Java",
              "JavaScript",
              "C"
            ]
          }
        },
        {
          "key": "group-1",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Frontend",
            "items": [
              "HTML",
              "CSS",
              "React",
              "Tailwind CSS",
              "Vite"
            ]
          }
        },
        {
          "key": "group-2",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Backend",
            "items": [
              "Node.js",
              "Express.js",
              "FastAPI",
              "Spring Boot",
              "REST APIs"
            ]
          }
        },
        {
          "key": "group-3",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Databases",
            "items": [
              "SQL",
              "MySQL",
              "PostgreSQL",
              "MongoDB"
            ]
          }
        },
        {
          "key": "group-4",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Cloud and deployment",
            "items": [
              "AWS",
              "Vercel",
              "Render",
              "Cloudinary"
            ]
          }
        },
        {
          "key": "group-5",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Developer tools",
            "items": [
              "Git",
              "GitHub",
              "VS Code"
            ]
          }
        },
        {
          "key": "group-6",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Computer science",
            "items": [
              "Data structures and algorithms",
              "System design",
              "Problem-solving"
            ]
          }
        }
      ]
    },
    "achievements": {
      "archiveTitle": "The Chronicles of Triumph",
      "items": [
        {
          "key": "entry-0",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "AWS Certified Cloud Practitioner",
            "context": "Certification · Amazon Web Services",
            "dates": "Reported validity through June 19, 2029"
          }
        },
        {
          "key": "entry-1",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Introduction to Machine Learning",
            "context": "Course credential · NPTEL and IIT Madras"
          }
        },
        {
          "key": "entry-2",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "GitHub Copilot",
            "context": "Learning credential · Microsoft Learn"
          }
        },
        {
          "key": "entry-3",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Cambridge Linguaskill",
            "context": "Language assessment · Reported level B2"
          }
        },
        {
          "key": "entry-4",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "CodeChef",
            "context": "Competitive programming",
            "description": "Reported rating · 1388"
          }
        },
        {
          "key": "entry-5",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Academic CGPA",
            "context": "KL University",
            "description": "Reported CGPA · 9.2/10"
          }
        },
        {
          "key": "entry-6",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "KampusKart business milestones",
            "context": "Team-reported figures",
            "items": [
              "1,200+ books sold",
              "70+ orders within two weeks",
              "₹22,000+ revenue in one reported month"
            ]
          }
        }
      ]
    },
    "leadership": {
      "archiveTitle": "The Chronicles of Influence",
      "items": [
        {
          "key": "entry-0",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "President — MEGHA / AWS Cloud Computing Club",
            "context": "KL University",
            "dates": "2026–2027",
            "items": [
              "Community leadership and cloud computing education",
              "Technical initiatives, workshops, and peer learning",
              "Coordination of the Technical, Public Relations, and Design wings"
            ]
          }
        },
        {
          "key": "entry-1",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Founder — KampusKart",
            "items": [
              "Entrepreneurial leadership and product vision",
              "Student-focused business development",
              "Real-world problem-solving"
            ]
          }
        },
        {
          "key": "entry-2",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Founder — CodeFora",
            "items": [
              "Technical leadership and product innovation",
              "Collaborative software development",
              "Developer-focused platform development"
            ]
          }
        },
        {
          "key": "group-0",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Leadership approach",
            "items": [
              "Entrepreneurship",
              "Product vision",
              "Technical decision-making",
              "Team management",
              "Community building",
              "Strategic planning",
              "Initiative and ownership"
            ]
          }
        }
      ]
    },
    "vision": {
      "archiveTitle": "Beyond the Horizon",
      "intro": "To become a versatile software engineer, innovator and entrepreneur who builds meaningful technology, solves real-world problems and empowers others through innovation.",
      "closing": "Mastery is not a destination, but an endless journey of discovery.",
      "items": [
        {
          "key": "entry-0",
          "kind": "entry",
          "visible": true,
          "content": {
            "title": "Open to collaboration",
            "description": "Software engineering internships, technical collaborations, and innovative projects."
          }
        },
        {
          "key": "group-0",
          "kind": "group",
          "visible": true,
          "content": {
            "title": "Future goals",
            "items": [
              "Build scalable, reliable and impactful software systems.",
              "Explore intelligent systems and AI-powered automation.",
              "Develop practical cloud infrastructure and architecture expertise.",
              "Transform innovative ideas into sustainable products.",
              "Build communities that encourage collaboration and continuous learning."
            ]
          }
        }
      ]
    }
  }
}
$ascension_draft$::jsonb, 0);
