/**
 * RSRlib — Async Role Dashboards (Supabase PostgreSQL)
 */
const Dashboards = (() => {
  async function renderAdmin() {
    try {
      const [books, profiles, transactions, fines, settings] = await Promise.all([
        DB.getBooks(),
        DB.getProfiles(),
        DB.getTransactions(),
        DB.getFines(),
        DB.getSettings()
      ]);

      const membersCount = profiles.filter(p => p.role === "student" || p.role === "faculty").length;
      const activeIssues = transactions.filter(t => t.status === "Issued");
      const overdueCount = activeIssues.filter(t => Utils.daysLate(t.dueDate) > 0).length;
      const collected = fines.filter(f => f.status === "Paid").reduce((s, f) => s + f.amount, 0);

      const actionsEl = document.getElementById("page-header-actions");
      if (actionsEl) {
        actionsEl.innerHTML = `
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
            <a href="books.html" class="btn btn-primary btn-sm">${Utils.Icons.plus}<span>Books</span></a>
            <a href="circulation.html" class="btn btn-secondary btn-sm">${Utils.Icons.swap}<span>Issue / Return</span></a>
          </div>
        `;
      }

      document.getElementById("dashboard-kpis").innerHTML = `
        <div class="stat-card">
          <div><div class="stat-label">Books</div><div class="stat-value">${books.length}</div></div>
          <div class="stat-icon indigo">${Utils.Icons.book}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Members</div><div class="stat-value">${membersCount}</div></div>
          <div class="stat-icon cyan">${Utils.Icons.users}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Issued / Overdue</div><div class="stat-value">${activeIssues.length} / <span class="text-danger">${overdueCount}</span></div></div>
          <div class="stat-icon amber">${Utils.Icons.swap}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Fines Collected</div><div class="stat-value">${settings.currency}${collected}</div></div>
          <div class="stat-icon emerald">${Utils.Icons.rupee}</div>
        </div>
      `;

      const deptCounts = {};
      books.forEach(b => {
        deptCounts[b.department] = (deptCounts[b.department] || 0) + Number(b.totalCopies);
      });
      Charts.renderBarChart(
        document.getElementById("admin-dept-chart"),
        Object.entries(deptCounts).map(([label, value]) => ({ label, value }))
      );

      const recentRows = transactions.slice(0, 5).map(t => {
        const late = t.status === "Issued" ? Utils.daysLate(t.dueDate) : 0;
        const badge = t.status === "Returned"
          ? `<span class="badge badge-success">Returned</span>`
          : late > 0
            ? `<span class="badge badge-danger">Overdue (${late}d)</span>`
            : `<span class="badge badge-info">Issued</span>`;
        return `
          <tr>
            <td><strong>${Utils.escapeHtml(t.book ? t.book.title : `#${t.bookId}`)}</strong></td>
            <td>${Utils.escapeHtml(t.member ? t.member.name : t.memberId)}</td>
            <td>${Utils.formatDate(t.dueDate)}</td>
            <td>${badge}</td>
          </tr>
        `;
      }).join("");

      document.getElementById("admin-recent-tbody").innerHTML = recentRows || `<tr><td colspan="4" class="text-muted">No transactions yet.</td></tr>`;
    } catch (err) {
      Utils.showToast(err.message || "Failed loading dashboard", "error");
    }
  }

  async function renderLibrarian(user) {
    try {
      const [books, transactions, reservations, settings] = await Promise.all([
        DB.getBooks(),
        DB.getTransactions(),
        DB.getReservations(),
        DB.getSettings()
      ]);

      const active = transactions.filter(t => t.status === "Issued");
      const overdue = active.filter(t => Utils.daysLate(t.dueDate) > 0);
      const pendingRes = reservations.filter(r => r.status === "Pending" || r.status === "Ready");
      const availableCopies = books.reduce((s, b) => s + Number(b.availableCopies), 0);

      document.getElementById("dashboard-kpis").innerHTML = `
        <div class="stat-card">
          <div><div class="stat-label">Available Copies</div><div class="stat-value">${availableCopies}</div></div>
          <div class="stat-icon indigo">${Utils.Icons.book}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Issued Loans</div><div class="stat-value">${active.length}</div></div>
          <div class="stat-icon cyan">${Utils.Icons.swap}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Overdue</div><div class="stat-value text-danger">${overdue.length}</div></div>
          <div class="stat-icon rose">${Utils.Icons.alert}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Reservations</div><div class="stat-value">${pendingRes.length}</div></div>
          <div class="stat-icon amber">${Utils.Icons.bookmark}</div>
        </div>
      `;

      const overdueBody = document.getElementById("lib-overdue-tbody");
      overdueBody.innerHTML = overdue.length ? overdue.map(t => {
        const late = Utils.daysLate(t.dueDate);
        return `
          <tr>
            <td><strong>${Utils.escapeHtml(t.book ? t.book.title : `#${t.bookId}`)}</strong></td>
            <td>${Utils.escapeHtml(t.member ? t.member.name : t.memberId)}</td>
            <td><span class="badge badge-danger">${late}d Late</span></td>
            <td><button class="btn btn-success btn-sm" data-quick-return="${t.id}">Return</button></td>
          </tr>
        `;
      }).join("") : `<tr><td colspan="4" class="text-muted">No overdue loans right now.</td></tr>`;

      overdueBody.querySelectorAll("[data-quick-return]").forEach(btn => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await DB.returnBook({ txnId: Number(btn.dataset.quickReturn), fineAction: "UNPAID", finePerDay: settings.finePerDay });
            Utils.showToast("Book returned!", "success");
            await renderLibrarian(user);
          } catch (err) {
            Utils.showToast(err.message, "error");
            btn.disabled = false;
          }
        });
      });

      const resBody = document.getElementById("lib-res-tbody");
      resBody.innerHTML = pendingRes.length ? pendingRes.map(r => `
        <tr>
          <td><strong>${Utils.escapeHtml(r.book ? r.book.title : `#${r.bookId}`)}</strong></td>
          <td>${Utils.escapeHtml(r.member ? r.member.name : r.memberId)}</td>
          <td><span class="badge ${r.status === "Ready" ? "badge-success" : "badge-warning"}">${r.status}</span></td>
          <td>
            ${r.status === "Pending"
              ? `<button class="btn btn-primary btn-sm" data-mark-ready="${r.id}">Ready</button>`
              : `<a href="reservations.html" class="btn btn-secondary btn-sm">Open</a>`}
          </td>
        </tr>
      `).join("") : `<tr><td colspan="4" class="text-muted">No pending reservations.</td></tr>`;

      resBody.querySelectorAll("[data-mark-ready]").forEach(btn => {
        btn.addEventListener("click", async () => {
          try {
            await DB.updateReservationStatus(Number(btn.dataset.markReady), "Ready");
            Utils.showToast("Marked Ready for Pickup.", "success");
            await renderLibrarian(user);
          } catch (err) {
            Utils.showToast(err.message, "error");
          }
        });
      });
    } catch (err) {
      Utils.showToast(err.message || "Failed loading dashboard", "error");
    }
  }

  async function renderMemberDashboard(user, mode) {
    try {
      const [myTxns, myResList, myFines, notifs, settings] = await Promise.all([
        DB.getTransactions(user.id),
        DB.getReservations(user.id),
        DB.getFines(user.id),
        DB.getNotifications(user.id),
        DB.getSettings()
      ]);

      const activeLoans = myTxns.filter(t => t.status === "Issued");
      const myRes = myResList.filter(r => r.status === "Pending" || r.status === "Ready");
      const rate = settings.finePerDay || 5;

      let unpaidFines = myFines.filter(f => f.status === "Unpaid").reduce((s, f) => s + f.amount, 0);
      activeLoans.forEach(t => {
        const late = Utils.daysLate(t.dueDate);
        if (late > 0) unpaidFines += late * rate;
      });

      document.getElementById("dashboard-kpis").innerHTML = `
        <div class="stat-card">
          <div><div class="stat-label">Borrowed</div><div class="stat-value">${activeLoans.length} / ${user.maxBooks || 4}</div></div>
          <div class="stat-icon indigo">${Utils.Icons.book}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Reservations</div><div class="stat-value">${myRes.length}</div></div>
          <div class="stat-icon cyan">${Utils.Icons.bookmark}</div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Pending Fines</div><div class="stat-value ${unpaidFines > 0 ? "text-danger" : "text-success"}">${settings.currency}${unpaidFines}</div></div>
          <div class="stat-icon ${unpaidFines > 0 ? "rose" : "emerald"}">${Utils.Icons.rupee}</div>
        </div>
      `;

      const loansTbody = document.getElementById("member-loans-tbody");
      loansTbody.innerHTML = activeLoans.length ? activeLoans.map(t => {
        const late = Utils.daysLate(t.dueDate);
        return `
          <tr>
            <td><strong>${Utils.escapeHtml(t.book ? t.book.title : `#${t.bookId}`)}</strong></td>
            <td>${Utils.formatDate(t.dueDate)}</td>
            <td>${late > 0
              ? `<span class="badge badge-danger">Overdue ${late}d</span>`
              : `<span class="badge badge-success">On Time</span>`}</td>
          </tr>
        `;
      }).join("") : `<tr><td colspan="3" class="text-muted">No borrowed books right now. <a href="books.html" class="text-primary-accent fw-600">Browse catalog</a></td></tr>`;

      const notifsEl = document.getElementById("member-notifs");
      const relevant = notifs.filter(n => n.targetRole === "all" || n.targetRole === mode).slice(0, 3);
      notifsEl.innerHTML = relevant.length ? relevant.map(n => `
        <div class="alert alert-${n.type === "warning" ? "warning" : "info"}" style="margin-bottom:0.65rem;">
          <div>
            <div class="fw-700 fs-sm">${Utils.escapeHtml(n.title)}</div>
            <div class="fs-xs text-secondary">${Utils.escapeHtml(n.message)}</div>
          </div>
        </div>
      `).join("") : `<p class="fs-sm text-muted">No new notices.</p>`;
    } catch (err) {
      Utils.showToast(err.message || "Failed loading dashboard", "error");
    }
  }

  return { renderAdmin, renderLibrarian, renderMemberDashboard };
})();
