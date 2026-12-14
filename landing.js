/**
 * RSRlib — Landing Page Interactions (Live Supabase Catalog + Role Auth Check)
 */
(async () => {
  AppShell.initTheme();
  const themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    themeBtn.innerHTML = Storage.getTheme() === "dark" ? Utils.Icons.sun : Utils.Icons.moon;
    themeBtn.addEventListener("click", AppShell.toggleTheme);
  }

  const searchIcon = document.getElementById("landing-search-icon");
  if (searchIcon) searchIcon.innerHTML = Utils.Icons.search;

  const session = await Auth.getActiveUser();
  const authActions = document.getElementById("landing-auth-actions");

  if (session && authActions) {
    authActions.innerHTML = `
      <a href="${Auth.getDashboardPath(session.role)}" class="btn btn-primary btn-sm">My Dashboard</a>
      <button type="button" id="landing-logout-btn" class="btn btn-danger btn-sm">Logout</button>
    `;
    document.getElementById("landing-logout-btn").addEventListener("click", () => Auth.logout());
  }

  document.querySelectorAll("[data-quick-role]").forEach(btn => {
    const role = btn.dataset.quickRole;
    btn.textContent = (session && session.role === role) ? "Open Dashboard" : "Sign In";
    btn.addEventListener("click", () => {
      if (session && session.role === role) {
        window.location.href = Auth.getDashboardPath(role);
      } else {
        window.location.href = `auth.html?role=${encodeURIComponent(role)}`;
      }
    });
  });

  const grid = document.getElementById("landing-books-grid");
  const searchInput = document.getElementById("landing-search");
  const deptSelect = document.getElementById("landing-dept");

  Utils.renderLoadingSkeleton(grid, 4);
  let books = [];
  try {
    books = await DB.getBooks();
  } catch (err) {
    grid.innerHTML = `<div style="grid-column:1/-1;">${Utils.renderEmptyState("Unable to Load Catalog", err.message || "Check Supabase connection.")}</div>`;
    return;
  }

  function renderPreview() {
    const q = (searchInput.value || "").trim().toLowerCase();
    const dept = deptSelect.value;
    const filtered = books.filter(b => {
      const matchDept = dept === "ALL" || b.department === dept;
      const matchQ = !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q);
      return matchDept && matchQ;
    }).slice(0, 4);

    if (!filtered.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;">${Utils.renderEmptyState("No Books Found", "Try another search term.")}</div>`;
      return;
    }

    grid.innerHTML = filtered.map(b => `
      <article class="book-card">
        ${BookCovers.renderCover(b)}
        <div class="book-card-body">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
            <span class="badge badge-primary">${Utils.escapeHtml(b.department)}</span>
            <span class="badge ${b.availableCopies > 0 ? "badge-success" : "badge-danger"}">
              ${b.availableCopies > 0 ? `${b.availableCopies} Free` : "Out"}
            </span>
          </div>
          <h3 class="fw-700" style="font-size:0.96rem;line-height:1.3;">${Utils.escapeHtml(b.title)}</h3>
          <p class="fs-xs text-muted">${Utils.escapeHtml(b.author)}</p>
        </div>
        <div class="book-card-footer">
          <span class="fs-xs text-muted">Shelf ${Utils.escapeHtml(b.shelf)}</span>
          <a href="${session ? "pages/books.html" : "auth.html?auth=required"}" class="btn btn-secondary btn-sm">${session ? "View" : "Sign In"}</a>
        </div>
      </article>
    `).join("");
  }

  searchInput?.addEventListener("input", renderPreview);
  deptSelect?.addEventListener("change", renderPreview);
  renderPreview();
})();
