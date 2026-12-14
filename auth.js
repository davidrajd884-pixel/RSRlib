/**
 * RSRlib — Role-Based Authentication, Registration, Logout & Access Guards (Supabase Auth)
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

  async function login(email, password, expectedRole = null) {
    const sb = SB.getClient();
    if (!sb) return { ok: false, error: "Supabase client failed to load. Check network connection." };

    const { data, error } = await sb.auth.signInWithPassword({
      email: String(email).trim(),
      password
    });

    if (error || !data.user) {
      return { ok: false, error: error?.message || "Invalid email or password." };
    }

    try {
      const profile = await DB.getProfileById(data.user.id);
      if (!profile) {
        await sb.auth.signOut();
        return { ok: false, error: "User profile not found in database." };
      }
      if (profile.status === "Suspended") {
        await sb.auth.signOut();
        return { ok: false, error: "This account is suspended. Contact the library admin." };
      }
      if (expectedRole && profile.role !== expectedRole) {
        await sb.auth.signOut();
        Storage.setSession(null);
        return {
          ok: false,
          error: `Role mismatch: this account belongs to ${profile.role}, not ${expectedRole}.`
        };
      }

      Storage.setSession(profile);
      return { ok: true, user: profile };
    } catch (err) {
      await sb.auth.signOut();
      return { ok: false, error: err.message || "Failed to load user profile." };
    }
  }

  async function register({ name, email, password, role, department, code, phone }) {
    const sb = SB.getClient();
    if (!sb) return { ok: false, error: "Supabase client failed to load." };

    const safeRole = role === "faculty" ? "faculty" : "student";
    const { data, error } = await sb.auth.signUp({
      email: String(email).trim(),
      password,
      options: {
        data: {
          full_name: name.trim(),
          role: safeRole,
          member_code: code.trim(),
          department: department || "CSE"
        }
      }
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    // If Supabase email confirmation is enabled, session is null until verified
    if (!data.session) {
      return { ok: true, needsConfirmation: true, user: null };
    }

    try {
      if (phone) {
        await DB.updateProfile(data.user.id, { phone });
      }
      const profile = await DB.getProfileById(data.user.id);
      Storage.setSession(profile);
      return { ok: true, needsConfirmation: false, user: profile };
    } catch (err) {
      return { ok: false, error: err.message || "Profile setup failed." };
    }
  }

  async function logout() {
    const sb = SB.getClient();
    if (sb) {
      try { await sb.auth.signOut(); } catch {}
    }
    Storage.setSession(null);
    const prefix = getRootPrefix();
    window.location.href = `${prefix}/auth.html?loggedout=1`;
  }

  async function getActiveUser() {
    const sb = SB.getClient();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) {
      Storage.setSession(null);
      return null;
    }
    try {
      const profile = await DB.getProfileById(user.id);
      if (!profile || profile.status === "Suspended") {
        await sb.auth.signOut();
        Storage.setSession(null);
        return null;
      }
      Storage.setSession(profile);
      return profile;
    } catch {
      return null;
    }
  }

  async function requireSession(allowedRolesParam) {
    const prefix = getRootPrefix();
    const user = await getActiveUser();

    if (!user) {
      window.location.href = `${prefix}/auth.html?auth=required`;
      return null;
    }

    const attrRoles = document.body.dataset.allowedRoles;
    const allowedRoles = allowedRolesParam || (attrRoles ? attrRoles.split(",").map(r => r.trim()) : null);

    if (allowedRoles && allowedRoles.length && !allowedRoles.includes(user.role)) {
      window.location.href = `${getDashboardPath(user.role)}?denied=1`;
      return null;
    }

    return user;
  }

  return {
    login,
    register,
    logout,
    getActiveUser,
    requireSession,
    getDashboardPath
  };
})();
