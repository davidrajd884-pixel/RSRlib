/**
 * RSRlib — Clean Data Layer (localStorage now, easy to swap for REST API / DB later)
 * Tip for DB migration: Replace getDB()/saveDB() calls with async fetch() endpoints.
 */
const Storage = (() => {
  const DB_KEY = "rsrlib_db_v2";
  const THEME_KEY = "rsrlib_theme";
  const SESSION_KEY = "rsrlib_session";

  function dateOffset(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d.toISOString().split("T")[0];
  }

  // Minimal starter records for clean UI & easy database migration
  function createSeedData() {
    return {
      version: 2,
      books: [
        {
          id: "BK-101",
          isbn: "978-0262046305",
          title: "Introduction to Algorithms (CLRS)",
          author: "Thomas H. Cormen",
          publisher: "MIT Press",
          year: 2022,
          category: "Algorithms",
          department: "CSE",
          shelf: "A-101",
          totalCopies: 5,
          availableCopies: 3,
          rating: 4.9,
          description: "Core textbook on data structures, graph algorithms, and dynamic programming."
        },
        {
          id: "BK-102",
          isbn: "978-1119456339",
          title: "Operating System Concepts",
          author: "Abraham Silberschatz",
          publisher: "Wiley",
          year: 2021,
          category: "Systems",
          department: "CSE",
          shelf: "A-104",
          totalCopies: 4,
          availableCopies: 2,
          rating: 4.8,
          description: "Processes, CPU scheduling, memory management, and file systems."
        },
        {
          id: "BK-103",
          isbn: "978-0133594140",
          title: "Computer Networking: A Top-Down Approach",
          author: "James F. Kurose, Keith W. Ross",
          publisher: "Pearson",
          year: 2021,
          category: "Networking",
          department: "IT",
          shelf: "B-202",
          totalCopies: 2,
          availableCopies: 0,
          rating: 4.7,
          description: "Protocol layers, TCP/IP, routing, and wireless networking."
        },
        {
          id: "BK-104",
          isbn: "978-0262035613",
          title: "Deep Learning",
          author: "Ian Goodfellow",
          publisher: "MIT Press",
          year: 2020,
          category: "AI & ML",
          department: "AI&ML",
          shelf: "C-301",
          totalCopies: 3,
          availableCopies: 2,
          rating: 4.8,
          description: "Foundations of neural networks, CNNs, and sequence modeling."
        }
      ],
      students: [
        { id: "STU-01", rollNo: "23RSR1A0501", name: "Aarav Sharma", email: "student@rsr.edu", phone: "+91 98765 43210", department: "CSE", year: "3rd Year", semester: "Sem 5", status: "Active", maxBooks: 4, joinedAt: dateOffset(-90) },
        { id: "STU-02", rollNo: "23RSR1A0514", name: "Priya Nair", email: "priya.nair@rsr.edu", phone: "+91 98765 43211", department: "CSE", year: "3rd Year", semester: "Sem 5", status: "Active", maxBooks: 4, joinedAt: dateOffset(-85) },
        { id: "STU-03", rollNo: "24RSR1A6608", name: "Rohan Verma", email: "rohan.verma@rsr.edu", phone: "+91 98765 43212", department: "AI&ML", year: "2nd Year", semester: "Sem 3", status: "Active", maxBooks: 4, joinedAt: dateOffset(-60) }
      ],
      faculty: [
        { id: "FAC-01", empId: "RSR-FAC-101", name: "Dr. Meenakshi Rao", email: "faculty@rsr.edu", phone: "+91 94401 11220", department: "CSE", designation: "Professor & HOD", specialization: "Distributed Systems", status: "Active", maxBooks: 8, joinedAt: dateOffset(-300) },
        { id: "FAC-02", empId: "RSR-FAC-104", name: "Prof. Rajeshwar Nair", email: "rajeshwar.n@rsr.edu", phone: "+91 94401 11221", department: "AI&ML", designation: "Associate Professor", specialization: "Deep Learning", status: "Active", maxBooks: 8, joinedAt: dateOffset(-240) }
      ],
      users: [
        { id: "USR-ADMIN", name: "Admin User", email: "admin@rsr.edu", password: "password123", role: "admin", department: "Administration", code: "RSR-ADM-01", phone: "+91 90000 10001", linkedId: null },
        { id: "USR-LIB", name: "Librarian Desk", email: "librarian@rsr.edu", password: "password123", role: "librarian", department: "Central Library", code: "RSR-LIB-02", phone: "+91 90000 10002", linkedId: null },
        { id: "USR-STU-01", name: "Aarav Sharma", email: "student@rsr.edu", password: "password123", role: "student", department: "CSE", code: "23RSR1A0501", phone: "+91 98765 43210", linkedId: "STU-01" },
        { id: "USR-FAC-01", name: "Dr. Meenakshi Rao", email: "faculty@rsr.edu", password: "password123", role: "faculty", department: "CSE", code: "RSR-FAC-101", phone: "+91 94401 11220", linkedId: "FAC-01" }
      ],
      transactions: [
        { id: "TXN-1001", bookId: "BK-101", memberId: "STU-01", memberType: "student", issueDate: dateOffset(-18), dueDate: dateOffset(-4), returnDate: null, status: "Issued", notes: "Algorithms Lab" },
        { id: "TXN-1002", bookId: "BK-102", memberId: "FAC-01", memberType: "faculty", issueDate: dateOffset(-5), dueDate: dateOffset(25), returnDate: null, status: "Issued", notes: "Course reference" },
        { id: "TXN-1003", bookId: "BK-104", memberId: "STU-02", memberType: "student", issueDate: dateOffset(-22), dueDate: dateOffset(-8), returnDate: dateOffset(-6), status: "Returned", notes: "Late return settled" }
      ],
      fines: [
        { id: "FIN-201", txnId: "TXN-1003", memberId: "STU-02", memberType: "student", bookId: "BK-104", daysLate: 2, amount: 10, status: "Paid", paidAt: dateOffset(-6), method: "UPI" }
      ],
      reservations: [
        { id: "RES-301", bookId: "BK-103", memberId: "STU-01", memberType: "student", reservedAt: dateOffset(-1), status: "Pending", notes: "Need for CN Lab" }
      ],
      notifications: [
        { id: "NTF-01", targetRole: "student", title: "Overdue Book Reminder", message: "Introduction to Algorithms (CLRS) is past its due date. Please return soon.", type: "warning", createdAt: dateOffset(0), read: false },
        { id: "NTF-02", targetRole: "all", title: "Welcome to RSRlib", message: "RSR Engineering College Smart Library is ready for semester book checkouts.", type: "info", createdAt: dateOffset(-1), read: false }
      ],
      settings: {
        collegeName: "RSR Engineering College",
        libraryName: "RSRlib Central Library",
        finePerDay: 5,
        studentLoanDays: 14,
        facultyLoanDays: 30,
        studentMaxBooks: 4,
        facultyMaxBooks: 8,
        currency: "₹"
      }
    };
  }

  function getDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        const seed = createSeedData();
        localStorage.setItem(DB_KEY, JSON.stringify(seed));
        return seed;
      }
      return JSON.parse(raw);
    } catch (err) {
      console.error("Failed reading DB from localStorage:", err);
      const seed = createSeedData();
      localStorage.setItem(DB_KEY, JSON.stringify(seed));
      return seed;
    }
  }

  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    return db;
  }

  function resetDB() {
    const seed = createSeedData();
    localStorage.setItem(DB_KEY, JSON.stringify(seed));
    return seed;
  }

  function generateId(prefix) {
    return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  function getTheme() {
    return localStorage.getItem(THEME_KEY) || "light";
  }

  function setTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.setAttribute("data-theme", theme);
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      code: user.code,
      phone: user.phone || "",
      linkedId: user.linkedId || null
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
  }

  function getMemberById(db, memberId, memberType) {
    if (memberType === "faculty") {
      return db.faculty.find(f => f.id === memberId) || null;
    }
    return db.students.find(s => s.id === memberId) || db.faculty.find(f => f.id === memberId) || null;
  }

  return {
    getDB,
    saveDB,
    resetDB,
    generateId,
    getTheme,
    setTheme,
    getSession,
    setSession,
    getMemberById,
    dateOffset
  };
})();
