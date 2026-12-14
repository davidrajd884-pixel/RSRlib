/**
 * RSRlib — Async Notifications (Supabase PostgreSQL)
 */
const NotificationsModule = (() => {
  let currentUser = null;
  let cachedNotifs = [];

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  function syncUnreadBadge(list) {
    const unread = list.filter(
      n => !n.read && (n.targetRole === "all" || n.targetRole === currentUser.role || currentUser.role === "admin")
    ).length;
    document.querySelectorAll(".notif-dot").forEach(el => {
      el.textContent = unread;
      el.style.display = unread > 0 ? "grid" : "none";
    });
  }

  async function refreshData() {
    try {
      cachedNotifs = await DB.getNotifications(currentUser.id);
      render();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  function render() {
    const list = cachedNotifs.filter(
      n => n.targetRole === "all" || n.targetRole === currentUser.role || currentUser.role === "admin"
    );
    syncUnreadBadge(list);

    const container = document.getElementById("notifs-list");
    if (!list.length) {
      container.innerHTML = Utils.renderEmptyState("No Notifications", "You're all caught up!");
      return;
    }

    container.innerHTML = list.map(n => `
      <div class="card-solid" style="display:flex;align-items:center;justify-content:space-between;gap:1rem;border-left:4px solid ${n.type === "warning" ? "var(--amber-500)" : "var(--primary-500)"};opacity:${n.read ? "0.75" : "1"};">
        <div>
          <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.2rem;">
            <strong class="fs-sm">${Utils.escapeHtml(n.title)}</strong>
            ${!n.read ? `<span class="badge badge-primary">New</span>` : ""}
            <span class="fs-xs text-muted">${Utils.formatDate(n.createdAt)}</span>
          </div>
          <p class="fs-sm text-secondary">${Utils.escapeHtml(n.message)}</p>
        </div>
        <button class="btn btn-ghost btn-sm" data-toggle-read="${n.id}">${n.read ? "Unread" : "Mark Read"}</button>
      </div>
    `).join("");

    container.querySelectorAll("[data-toggle-read]").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = cachedNotifs.find(x => String(x.id) === btn.dataset.toggleRead);
        if (item) {
          item.read = !item.read;
          DB.setLocalReadId(currentUser.id, item.id, item.read);
          render();
        }
      });
    });
  }

  function openComposeModal() {
    const modal = Utils.openModal(
      "Post Notice",
      `
        <form style="display:grid;gap:0.9rem;">
          <div class="form-group">
            <label class="form-label">Audience</label>
            <select id="nf-target" class="form-select">
              <option value="all">All Members</option>
              <option value="student">Students</option>
              <option value="faculty">Faculty</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Title *</label>
            <input type="text" id="nf-title" class="form-control" required>
          </div>
          <div class="form-group">
            <label class="form-label">Message *</label>
            <textarea id="nf-msg" class="form-textarea" rows="3" required></textarea>
          </div>
        </form>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-primary" id="send-notice-btn">Publish</button>`,
      "440px"
    );

    modal.querySelector("#send-notice-btn").addEventListener("click", async () => {
      const title = document.getElementById("nf-title").value.trim();
      const message = document.getElementById("nf-msg").value.trim();
      if (!title || !message) {
        Utils.showToast("Title and message are required.", "error");
        return;
      }
      try {
        await DB.createNotification({
          targetRole: document.getElementById("nf-target").value,
          title,
          message,
          type: "info"
        });
        Utils.closeModal();
        Utils.showToast("Notice published!", "success");
        await refreshData();
      } catch (err) {
        Utils.showToast(err.message, "error");
      }
    });
  }

  async function init(user) {
    currentUser = user;
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `
        <div style="display:flex;gap:0.6rem;">
          <button class="btn btn-secondary btn-sm" id="mark-all-read-btn">Mark All Read</button>
          ${isStaff() ? `<button class="btn btn-primary btn-sm" id="new-notice-btn">${Utils.Icons.plus}<span>Post Notice</span></button>` : ""}
        </div>
      `;
      document.getElementById("mark-all-read-btn").addEventListener("click", () => {
        cachedNotifs.forEach(n => {
          n.read = true;
          DB.setLocalReadId(currentUser.id, n.id, true);
        });
        render();
      });
      document.getElementById("new-notice-btn")?.addEventListener("click", openComposeModal);
    }
    await refreshData();
  }

  return { init };
})();
