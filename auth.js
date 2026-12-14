/**
 * RSRlib — Role-Based Authentication, Registration, Logout & Access Guards
 */
const Auth = (() => {
  const ROLE_DASHBOARDS = {
    admin: "pages/admin-dashboard.html",
    librarian: "pages/librarian-dashboard.html",
    student: "pages/student-dashboard.html",
    faculty: "pages/faculty-dashboard.html"
  };

  function getRootPrefix() {
    return document.body.dataset.root || ".";
  }

  function getDashboardPath(role) {
    const rel = ROLE_DASHBOARDS[role] || ROLE_DASHBOARDS.student;
    const prefix = getRootPrefix();
    return prefix === ".." ? rel.replace(/^pages\//, "") : rel;
  }

  function login(email, password) {
    const db = Storage.getDB();
    const user = db.users.find(
      u => u.email.toLowerCase() === String(email).trim().toLowerCase() && u.password === password
    );
    if (!user) {
      return { ok: false, error: "Invalid email or password." };
    }
    Storage.setSession(user);
    return { ok: true, user };
  }

  function register({ name, email, password, role, department, code, phone }) {
    // Public registration only permits Student or Faculty roles for security
    const safeRole = role === "faculty" ? "faculty" : "student";
    const db = Storage.getDB();
    const cleanEmail = String(email).trim().toLowerCase();
    if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: "An account with this email already exists." };
    }

    let linkedId = null;
    if (safeRole === "student") {
      linkedId = Storage.generateId("STU");
      db.students.unshift({
        id: linkedId,
        rollNo: code || `25RSR1A${Math.floor(1000 + Math.random() * 8999)}`,
        name: name.trim(),
        email: cleanEmail,
        phone: phone || "",
        department: department || "CSE",
        year: "1st Year",
        semester: "Sem 1",
        status: "Active",
        maxBooks: db.settings.studentMaxBooks || 4,
        joinedAt: Utils.todayISO()
      });
    } else {
      linkedId = Storage.generateId("FAC");
      db.faculty.unshift({
        id: linkedId,
        empId: code || `RSR-FAC-${Math.floor(200 + Math.random() * 799)}`,
        name: name.trim(),
        email: cleanEmail,
        phone: phone || "",
        department: department || "CSE",
        designation: "Faculty",
        specialization: "Computer Science",
        status: "Active",
        maxBooks: db.settings.facultyMaxBooks || 8,
        joinedAt: Utils.todayISO()
      });
    }

    const newUser = {
      id: Storage.generateId("USR"),
      name: name.trim(),
      email: cleanEmail,
      password,
      role: safeRole,
      department: department || "CSE",
      code: code || linkedId,
      phone: phone || "",
      linkedId
    };

    db.users.push(newUser);
    Storage.saveDB(db);
    Storage.setSession(newUser);
    return { ok: true, user: newUser };
  }

  function logout() {
    Storage.setSession(null);
    const prefix = getRootPrefix();
    window.location.href = `${prefix}/auth.html?loggedout=1`;
  }

  /**
   * Enforces authentication and role-based access control (RBAC) on every protected page.
   * Redirects unauthenticated users to auth.html, and unauthorized roles to their own dashboard.
   */
  function requireSession(allowedRolesParam) {
    const prefix = getRootPrefix();
    const session = Storage.getSession();

    if (!session) {
      window.location.href = `${prefix}/auth.html?auth=required`;
      return null;
    }

    // Verify session user still exists in persistent store
    const db = Storage.getDB();
    const validUser = db.users.find(u => u.id === session.id && u.role === session.role);
    if (!validUser) {
      Storage.setSession(null);
      window.location.href = `${prefix}/auth.html?auth=required`;
      return null;
    }

    const attrRoles = document.body.dataset.allowedRoles;
    const allowedRoles = allowedRolesParam || (attrRoles ? attrRoles.split(",").map(r => r.trim()) : null);

    if (allowedRoles && allowedRoles.length && !allowedRoles.includes(validUser.role)) {
      const targetDash = getDashboardPath(validUser.role);
      window.location.href = `${targetDash}?denied=1`;
      return null;
    }

    return validUser;
  }

  return {
    login,
    register,
    logout,
    requireSession,
    getDashboardPath
  };
})();
