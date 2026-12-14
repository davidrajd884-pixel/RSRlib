/**
 * RSRlib — Async User Profile & Library Rules (Supabase PostgreSQL)
 */
const ProfileModule = (() => {
  async function init(user) {
    document.getElementById("profile-avatar").textContent = Utils.initials(user.name);
    document.getElementById("profile-display-name").textContent = user.name;
    document.getElementById("profile-display-role").textContent = `${user.role.toUpperCase()} • ${user.department}`;

    document.getElementById("prof-name").value = user.name;
    document.getElementById("prof-email").value = user.email;
    document.getElementById("prof-phone").value = user.phone || "";
    document.getElementById("prof-dept").value = user.department || "CSE";

    try {
      const settings = await DB.getSettings();
      document.getElementById("pol-fine").value = settings.finePerDay;
      document.getElementById("pol-stu-days").value = settings.studentLoanDays;
      document.getElementById("pol-fac-days").value = settings.facultyLoanDays;
      document.getElementById("pol-stu-max").value = settings.studentMaxBooks;
    } catch (err) {
      Utils.showToast(err.message, "error");
    }

    const isAdmin = user.role === "admin";
    if (!isAdmin) {
      document.getElementById("policy-note").textContent = "Read-only (Admin only).";
      document.querySelectorAll("#policy-form input").forEach(inp => inp.setAttribute("disabled", "true"));
      document.getElementById("save-policy-btn").style.display = "none";
    }

    document.getElementById("profile-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("prof-name").value.trim();
      const phone = document.getElementById("prof-phone").value.trim();
      const department = document.getElementById("prof-dept").value;
      if (!name) {
        Utils.showToast("Name cannot be empty.", "error");
        return;
      }

      try {
        const updated = await DB.updateProfile(user.id, { name, phone, department });
        Storage.setSession(updated);
        document.getElementById("profile-display-name").textContent = name;
        document.getElementById("profile-avatar").textContent = Utils.initials(name);
        document.querySelectorAll(".sidebar-user-name").forEach(el => { el.textContent = name; });
        document.querySelectorAll(".sidebar-user .avatar, .topbar-actions .avatar").forEach(el => { el.textContent = Utils.initials(name); });
        Utils.showToast("Profile saved to Supabase!", "success");
      } catch (err) {
        Utils.showToast(err.message, "error");
      }
    });

    document.getElementById("policy-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await DB.updateSettings({
          finePerDay: Math.max(1, Number(document.getElementById("pol-fine").value) || 5),
          studentLoanDays: Math.max(1, Number(document.getElementById("pol-stu-days").value) || 14),
          facultyLoanDays: Math.max(1, Number(document.getElementById("pol-fac-days").value) || 30),
          studentMaxBooks: Math.max(1, Number(document.getElementById("pol-stu-max").value) || 4)
        });
        Utils.showToast("Library rules saved!", "success");
      } catch (err) {
        Utils.showToast(err.message, "error");
      }
    });

    const themeSel = document.getElementById("pref-theme");
    themeSel.value = Storage.getTheme();
    themeSel.addEventListener("change", () => {
      Storage.setTheme(themeSel.value);
      Utils.showToast(`Switched to ${themeSel.value} mode.`, "info");
    });

    const resetBtn = document.getElementById("reset-demo-btn");
    if (resetBtn) {
      resetBtn.style.display = "none";
      resetBtn.parentElement.querySelector(".card-header").innerHTML = `<h2 class="card-title">Database Status</h2>`;
      resetBtn.insertAdjacentHTML("afterend", `<p class="fs-sm text-success fw-600">Connected to live Supabase PostgreSQL (${Utils.escapeHtml(SupabaseConfig.url)})</p>`);
    }
  }

  return { init };
})();
