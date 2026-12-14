/**
 * RSRlib — Clean App Shell, Role-Filtered Navigation, Logout & Theme Toggle
 */
const AppShell = (() => {
  function initTheme() {
    document.documentElement.setAttribute("data-theme", Storage.getTheme());
  }

  function toggleTheme() {
    const next = Storage.getTheme() === "dark" ? "light" : "dark";
    Storage.setTheme(next);
    document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
      btn.innerHTML = next === "dark" ? Utils.Icons.sun : Utils.Icons.moon;
      btn.title = next === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
    });
  }

  function getNavItems(user, db) {
    const role = user.role;
    const unreadNotifs = db.notifications.filter(
      n => !n.read && (n.targetRole === "all" || n.targetRole === role || role === "admin")
    ).length;

    const dashMap = {
      admin: { label: "Admin Dashboard", href: "admin-dashboard.html", page: "admin-dashboard" },
      librarian: { label: "Librarian Dashboard", href: "librarian-dashboard.html", page: "librarian-dashboard" },
      student: { label: "Student Dashboard", href: "student-dashboard.html", page: "student-dashboard" },
      faculty: { label: "Faculty Dashboard", href: "faculty-dashboard.html", page: "faculty-dashboard" }
    };

    const primaryDash = dashMap[role] || dashMap.student;
    const isStaff = role === "admin" || role === "librarian";

    return [
      {
        title: "Library",
        items: [
          { ...primaryDash, icon: Utils.Icons.dashboard },
          { label: "Books", href: "books.html", page: "books", icon: Utils.Icons.book },
          ...(isStaff ? [
            { label: "Issue & Return", href: "circulation.html", page: "circulation", icon: Utils.Icons.swap },
            { label: "Students", href: "students.html", page: "students", icon: Utils.Icons.users },
            { label: "Faculty", href: "faculty.html", page: "faculty", icon: Utils.Icons.faculty }
          ] : []),
          { label: "Reservations", href: "reservations.html", page: "reservations", icon: Utils.Icons.bookmark },
          { label: "Fines", href: "fines.html", page: "fines", icon: Utils.Icons.rupee },
          { label: "History", href: "history.html", page: "history", icon: Utils.Icons.history }
        ]
      },
      {
        title: "Account",
        items: [
          { label: "Notifications", href: "notifications.html", page: "notifications", icon: Utils.Icons.bell, badge: unreadNotifs || null },
          ...(isStaff ? [
            { label: "Reports", href: "reports.html", page: "reports", icon: Utils.Icons.chart }
          ] : []),
          { label: "Settings", href: "profile.html", page: "profile", icon: Utils.Icons.settings }
        ]
      }
    ];
  }

  function initApp({ pageId, pageTitle, pageSubtitle = "", allowedRoles = null }) {
    initTheme();
    const user = Auth.requireSession(allowedRoles);
    if (!user) return null;

    // Show feedback if redirected from an unauthorized page
    const params = new URLSearchParams(window.location.search);
    if (params.get("denied") === "1") {
      setTimeout(() => {
        Utils.showToast(`Access restricted. Redirected to your ${user.role} dashboard.`, "warning", "Role Security");
      }, 150);
    }

    const db = Storage.getDB();
    const root = document.body.dataset.root || "..";
    const appShell = document.getElementById("app-shell");
    if (!appShell) return user;

    const existingMain = appShell.innerHTML;
    const navSections = getNavItems(user, db);
    const theme = Storage.getTheme();

    const unreadCount = db.notifications.filter(
      n => !n.read && (n.targetRole === "all" || n.targetRole === user.role || user.role === "admin")
    ).length;

    const navHtml = navSections.map(sec => `
      <div class="sidebar-section">${sec.title}</div>
      ${sec.items.map(item => `
        <a class="nav-link ${item.page === pageId ? "active" : ""}" href="${item.href}">
          <span class="nav-link-inner">${item.icon}<span>${item.label}</span></span>
          ${item.badge ? `<span class="nav-pill">${item.badge}</span>` : ""}
        </a>
      `).join("")}
    `).join("");

    appShell.innerHTML = `
      <div class="sidebar-overlay" id="sidebar-overlay"></div>
      <aside class="sidebar" id="app-sidebar">
        <a href="${root}/index.html" class="sidebar-brand">
          <img src="${root}/assets/logo.svg" alt="RSRlib Logo">
          <div>
            <div class="sidebar-brand-title">RSRlib</div>
            <span class="sidebar-brand-sub">RSR Engineering College</span>
          </div>
        </a>

        <nav class="sidebar-nav" aria-label="Primary Sidebar">
          ${navHtml}
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user">
            <div class="avatar">${Utils.initials(user.name)}</div>
            <div class="sidebar-user-meta">
              <div class="sidebar-user-name">${Utils.escapeHtml(user.name)}</div>
              <div class="sidebar-user-role">${Utils.escapeHtml(user.role)}</div>
            </div>
          </div>
          <button class="btn btn-danger btn-sm" id="logout-btn" style="width:100%;">
            ${Utils.Icons.logout}<span>Logout</span>
          </button>
        </div>
      </aside>

      <div class="app-main">
        <header class="topbar">
          <div class="topbar-left">
            <button class="icon-btn mobile-menu-btn" id="mobile-menu-btn" aria-label="Open menu">
              ${Utils.Icons.menu}
            </button>
            <div class="page-heading">${Utils.escapeHtml(pageTitle)}</div>
          </div>

          <div class="topbar-actions">
            <span class="badge badge-primary hide-xs" style="text-transform:capitalize;">${Utils.escapeHtml(user.role)}</span>
            <a href="notifications.html" class="icon-btn" title="Notifications" aria-label="Notifications">
              ${Utils.Icons.bell}
              ${unreadCount > 0 ? `<span class="notif-dot">${unreadCount}</span>` : ""}
            </a>
            <button class="icon-btn" data-theme-toggle title="Toggle Theme" aria-label="Toggle Theme">
              ${theme === "dark" ? Utils.Icons.sun : Utils.Icons.moon}
            </button>
            <a href="profile.html" class="avatar" title="${Utils.escapeHtml(user.name)}">${Utils.initials(user.name)}</a>
            <button class="btn btn-secondary btn-sm hide-xs" id="topbar-logout-btn" title="Logout">
              ${Utils.Icons.logout}<span>Logout</span>
            </button>
          </div>
        </header>

        <main class="page-content fade-up" id="page-main">
          ${pageSubtitle ? `
            <div class="page-banner">
              <div>
                <h1 style="font-size:1.4rem;font-weight:800;letter-spacing:-0.02em;">${Utils.escapeHtml(pageTitle)}</h1>
                <p class="page-subtitle">${Utils.escapeHtml(pageSubtitle)}</p>
              </div>
              <div id="page-header-actions"></div>
            </div>
          ` : ""}
          ${existingMain}
        </main>

        <footer class="app-footer">
          <span><strong>RSRlib</strong> — Your Knowledge. Your Library. One Smart Platform.</span>
          <span>RSR Engineering College</span>
        </footer>
      </div>
    `;

    const sidebar = document.getElementById("app-sidebar");
    const overlay = document.getElementById("sidebar-overlay");
    const toggleDrawer = (open) => {
      sidebar.classList.toggle("open", open);
      overlay.classList.toggle("open", open);
    };

    const handleLogout = async () => {
      const ok = await Utils.confirmAction({
        title: "Confirm Logout",
        message: "Are you sure you want to log out of RSRlib?",
        confirmText: "Logout",
        danger: true
      });
      if (ok) Auth.logout();
    };

    document.getElementById("mobile-menu-btn")?.addEventListener("click", () => toggleDrawer(true));
    overlay?.addEventListener("click", () => toggleDrawer(false));
    document.querySelectorAll("[data-theme-toggle]").forEach(btn => btn.addEventListener("click", toggleTheme));
    document.getElementById("logout-btn")?.addEventListener("click", handleLogout);
    document.getElementById("topbar-logout-btn")?.addEventListener("click", handleLogout);

    return user;
  }

  return { initTheme, toggleTheme, initApp };
})();
