/**
 * RSRlib — Clean User Profile & Settings
 */
const ProfileModule = (() => {
  function init(user) {
    const db = Storage.getDB();

    document.getElementById("profile-avatar").textContent = Utils.initials(user.name);
    document.getElementById("profile-display-name").textContent = user.name;
    document.getElementById("profile-display-role").textContent = `${user.role.toUpperCase()} • ${user.department}`;

    document.getElementById("prof-name").value = user.name;
    document.getElementById("prof-email").value = user.email;
    document.getElementById("prof-phone").value = user.phone || "";
    document.getElementById("prof-dept").value = user.department || "CSE";

    const isAdmin = user.role === "admin";
    document.getElementById("pol-fine").value = db.settings.finePerDay;
    document.getElementById("pol-stu-days").value = db.settings.studentLoanDays;
    document.getElementById("pol-fac-days").value = db.settings.facultyLoanDays;
    document.getElementById("pol-stu-max").value = db.settings.studentMaxBooks;

    if (!isAdmin) {
      document.getElementById("policy-note").textContent = "Read-only (Admin only).";
      document.querySelectorAll("#policy-form input").forEach(inp => inp.setAttribute("disabled", "true"));
      document.getElementById("save-policy-btn").style.display = "none";
    }

    document.getElementById("profile-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("prof-name").value.trim();
      const phone = document.getElementById("prof-phone").value.trim();
      const dept = document.getElementById("prof-dept").value;
      if (!name) {
        Utils.showToast("Name cannot be empty.", "error");
        return;
      }

      const freshDb = Storage.getDB();
      const u = freshDb.users.find(x => x.id === user.id);
      if (u) {
        u.name = name;
        u.phone = phone;
        u.department = dept;
        Storage.setSession(u);
      }
      if (user.linkedId) {
        const rec = freshDb.students.find(s => s.id === user.linkedId) || freshDb.faculty.find(f => f.id === user.linkedId);
        if (rec) {
          rec.name = name;
          rec.phone = phone;
          rec.department = dept;
        }
      }
      Storage.saveDB(freshDb);
      document.getElementById("profile-display-name").textContent = name;
      document.getElementById("profile-avatar").textContent = Utils.initials(name);
      document.querySelectorAll(".sidebar-user-name").forEach(el => { el.textContent = name; });
      document.querySelectorAll(".sidebar-user .avatar, .topbar-actions .avatar").forEach(el => { el.textContent = Utils.initials(name); });
      Utils.showToast("Profile saved!", "success");
    });

    document.getElementById("policy-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const freshDb = Storage.getDB();
      freshDb.settings.finePerDay = Math.max(1, Number(document.getElementById("pol-fine").value) || 5);
      freshDb.settings.studentLoanDays = Math.max(1, Number(document.getElementById("pol-stu-days").value) || 14);
      freshDb.settings.facultyLoanDays = Math.max(1, Number(document.getElementById("pol-fac-days").value) || 30);
      freshDb.settings.studentMaxBooks = Math.max(1, Number(document.getElementById("pol-stu-max").value) || 4);
      Storage.saveDB(freshDb);
      Utils.showToast("Library rules saved!", "success");
    });

    const themeSel = document.getElementById("pref-theme");
    themeSel.value = Storage.getTheme();
    themeSel.addEventListener("change", () => {
      Storage.setTheme(themeSel.value);
      Utils.showToast(`Switched to ${themeSel.value} mode.`, "info");
    });

    document.getElementById("reset-demo-btn").addEventListener("click", async () => {
      const ok = await Utils.confirmAction({
        title: "Reset Local Data",
        message: "Restore starter data? Any custom changes will be cleared.",
        confirmText: "Reset",
        danger: true
      });
      if (!ok) return;
      Storage.resetDB();
      Utils.showToast("Starter data restored!", "success");
      setTimeout(() => window.location.reload(), 400);
    });
  }

  return { init };
})();
