/**
 * Pre-configured realistic datasets for NEP 2020 compliant colleges and schools
 */

const DEMO_DATASETS = {
  nepEngineering: {
    name: "B.Tech Computer Science & AI (NEP 2020)",
    settings: {
      workingDays: 5,
      periodsPerDay: 7,
      periodDuration: 50,
      startTime: "09:00",
      lunchAfterPeriod: 4,
      lunchDuration: 45,
      labContinuousPeriods: 2
    },
    classes: [
      { id: 101, name: "CSE-A (3rd Sem)", semester: "3", department: "Computer Science" },
      { id: 102, name: "CSE-B (3rd Sem)", semester: "3", department: "Computer Science" },
      { id: 103, name: "AI & DS (3rd Sem)", semester: "3", department: "Artificial Intelligence" }
    ],
    teachers: [
      { id: 201, name: "Dr. Ravi Sharma", email: "ravi.sharma@college.edu", dept: "Computer Science", maxLoad: 18, absent: false },
      { id: 202, name: "Prof. Ananya Iyer", email: "ananya.iyer@college.edu", dept: "Computer Science", maxLoad: 18, absent: false },
      { id: 203, name: "Dr. Vikram Verma", email: "vikram.verma@college.edu", dept: "Information Tech", maxLoad: 16, absent: false },
      { id: 204, name: "Prof. Sneha Patel", email: "sneha.patel@college.edu", dept: "Artificial Intelligence", maxLoad: 18, absent: false },
      { id: 205, name: "Prof. Rahul Deshmukh", email: "rahul.d@college.edu", dept: "Computer Science", maxLoad: 18, absent: false },
      { id: 206, name: "Dr. Meera Nair", email: "meera.nair@college.edu", dept: "Humanities & Sciences", maxLoad: 14, absent: false },
      { id: 207, name: "Prof. Arjun Reddy", email: "arjun.reddy@college.edu", dept: "Mathematics", maxLoad: 16, absent: false }
    ],
    rooms: [
      { id: 301, name: "LH-101 (Smart Classroom)", type: "classroom", capacity: 70 },
      { id: 302, name: "LH-102 (Smart Classroom)", type: "classroom", capacity: 70 },
      { id: 303, name: "LH-103 (Lecture Hall)", type: "classroom", capacity: 80 },
      { id: 304, name: "Computing Lab 1 (High Performance)", type: "lab", capacity: 40 },
      { id: 305, name: "AI & IoT Research Lab", type: "lab", capacity: 35 }
    ],
    subjects: [
      // CSE-A Subjects
      { id: 401, classId: 101, teacherId: 201, name: "Data Structures & Algorithms", periods: 4, type: "theory", category: "Major", code: "CS301" },
      { id: 402, classId: 101, teacherId: 201, name: "Data Structures Lab", periods: 2, type: "lab", category: "Major Lab", code: "CS301P" },
      { id: 403, classId: 101, teacherId: 202, name: "Operating Systems", periods: 4, type: "theory", category: "Major", code: "CS302" },
      { id: 404, classId: 101, teacherId: 207, name: "Discrete Mathematical Structures", periods: 4, type: "theory", category: "Foundation", code: "MA301" },
      { id: 405, classId: 101, teacherId: 205, name: "Full Stack Web Development", periods: 3, type: "theory", category: "SEC", code: "SEC301" },
      { id: 406, classId: 101, teacherId: 205, name: "Web Development Lab", periods: 2, type: "lab", category: "SEC Lab", code: "SEC301P" },
      { id: 407, classId: 101, teacherId: 206, name: "Universal Human Values & Ethics", periods: 2, type: "theory", category: "VAC", code: "VAC301" },

      // CSE-B Subjects
      { id: 408, classId: 102, teacherId: 203, name: "Data Structures & Algorithms", periods: 4, type: "theory", category: "Major", code: "CS301" },
      { id: 409, classId: 102, teacherId: 203, name: "Data Structures Lab", periods: 2, type: "lab", category: "Major Lab", code: "CS301P" },
      { id: 410, classId: 102, teacherId: 202, name: "Operating Systems", periods: 4, type: "theory", category: "Major", code: "CS302" },
      { id: 411, classId: 102, teacherId: 207, name: "Discrete Mathematical Structures", periods: 4, type: "theory", category: "Foundation", code: "MA301" },
      { id: 412, classId: 102, teacherId: 205, name: "Full Stack Web Development", periods: 3, type: "theory", category: "SEC", code: "SEC301" },
      { id: 413, classId: 102, teacherId: 205, name: "Web Development Lab", periods: 2, type: "lab", category: "SEC Lab", code: "SEC301P" },
      { id: 414, classId: 102, teacherId: 206, name: "Universal Human Values & Ethics", periods: 2, type: "theory", category: "VAC", code: "VAC301" },

      // AI & DS Subjects
      { id: 415, classId: 103, teacherId: 204, name: "Principles of Artificial Intelligence", periods: 4, type: "theory", category: "Major", code: "AI301" },
      { id: 416, classId: 103, teacherId: 204, name: "AI & Python Lab", periods: 2, type: "lab", category: "Major Lab", code: "AI301P" },
      { id: 417, classId: 103, teacherId: 203, name: "Database Management Systems", periods: 4, type: "theory", category: "Minor", code: "CS303" },
      { id: 418, classId: 103, teacherId: 203, name: "DBMS Lab", periods: 2, type: "lab", category: "Minor Lab", code: "CS303P" },
      { id: 419, classId: 103, teacherId: 207, name: "Probability & Statistics for AI", periods: 4, type: "theory", category: "Foundation", code: "MA302" },
      { id: 420, classId: 103, teacherId: 206, name: "Cyber Ethics & IP Rights", periods: 2, type: "theory", category: "AEC", code: "AEC301" }
    ]
  },

  nepArtsScience: {
    name: "B.Sc / B.Com Multidisciplinary (NEP 2020)",
    settings: {
      workingDays: 5,
      periodsPerDay: 6,
      periodDuration: 55,
      startTime: "09:30",
      lunchAfterPeriod: 3,
      lunchDuration: 40,
      labContinuousPeriods: 2
    },
    classes: [
      { id: 111, name: "B.Sc Data Analytics - 1st Year", semester: "1", department: "Science" },
      { id: 112, name: "B.Com Financial Tech - 1st Year", semester: "1", department: "Commerce" }
    ],
    teachers: [
      { id: 211, name: "Dr. Sunita Kulkarni", email: "sunita.k@college.edu", dept: "Statistics", maxLoad: 16, absent: false },
      { id: 212, name: "Prof. Rajesh Menon", email: "rajesh.menon@college.edu", dept: "Computer Science", maxLoad: 16, absent: false },
      { id: 213, name: "Dr. Alok Gupta", email: "alok.gupta@college.edu", dept: "Commerce & Finance", maxLoad: 16, absent: false },
      { id: 214, name: "Prof. Priya Das", email: "priya.das@college.edu", dept: "Economics", maxLoad: 14, absent: false }
    ],
    rooms: [
      { id: 311, name: "Science Hall 201", type: "classroom", capacity: 60 },
      { id: 312, name: "Commerce Hall 202", type: "classroom", capacity: 60 },
      { id: 313, name: "Analytics & Computing Lab", type: "lab", capacity: 35 }
    ],
    subjects: [
      { id: 431, classId: 111, teacherId: 211, name: "Foundations of Data Analytics", periods: 4, type: "theory", category: "Major", code: "DA101" },
      { id: 432, classId: 111, teacherId: 212, name: "Python for Data Science Lab", periods: 2, type: "lab", category: "SEC Lab", code: "SEC101P" },
      { id: 433, classId: 111, teacherId: 214, name: "Managerial Economics", periods: 3, type: "theory", category: "Minor", code: "EC101" },
      { id: 434, classId: 112, teacherId: 213, name: "Corporate Financial Accounting", periods: 4, type: "theory", category: "Major", code: "FM101" },
      { id: 435, classId: 112, teacherId: 212, name: "FinTech Spreadsheets & Lab", periods: 2, type: "lab", category: "SEC Lab", code: "SEC102P" },
      { id: 436, classId: 112, teacherId: 214, name: "Macroeconomics Fundamentals", periods: 3, type: "theory", category: "Minor", code: "EC102" }
    ]
  }
};
