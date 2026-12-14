/**
 * RSRlib — Clean Role Dashboards (Admin, Librarian, Student, Faculty)
 */
const Dashboards = (() => {
  function renderAdmin() {
    const db = Storage.getDB();
    const activeIssues = db.transactions.filter(t => t.status === "Issued");
    const overdueCount = activeIssues.filter(t => Utils.daysLate(t.dueDate) > 0).length;
    const collected = db.fines.filter(f => f.status === "Paid").reduce((s, f) => s + f.amount, 0);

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
        <div><div class="stat-label">Books</div><div class="stat-value">${db.books.length}</div></div>
        <div class="stat-icon indigo">${Utils.Icons.book}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Members</div><div class="stat-value">${db.students.length + db.faculty.length}</div></div>
        <div class="stat-icon cyan">${Utils.Icons.users}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Issued / Overdue</div><div class="stat-value">${activeIssues.length} / <span class="text-danger">${overdueCount}</span></div></div>
        <div class="stat-icon amber">${Utils.Icons.swap}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Fines Collected</div><div class="stat-value">${db.settings.currency}${collected}</div></div>
        <div class="stat-icon emerald">${Utils.Icons.rupee}</div>
      </div>
    `;

    const deptCounts = {};
    db.books.forEach(b => {
      deptCounts[b.department] = (deptCounts[b.department] || 0) + Number(b.totalCopies);
    });
    Charts.renderBarChart(
      document.getElementById("admin-dept-chart"),
      Object.entries(deptCounts).map(([label, value]) => ({ label, value }))
    );

    const recentRows = db.transactions.slice(0, 5).map(t => {
      const book = db.books.find(b => b.id === t.bookId);
      const member = Storage.getMemberById(db, t.memberId, t.memberType);
      const late = t.status === "Issued" ? Utils.daysLate(t.dueDate) : 0;
      const badge = t.status === "Returned"
        ? `<span class="badge badge-success">Returned</span>`
        : late > 0
          ? `<span class="badge badge-danger">Overdue (${late}d)</span>`
          : `<span class="badge badge-info">Issued</span>`;
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(book ? book.title : t.bookId)}</strong></td>
          <td>${Utils.escapeHtml(member ? member.name : t.memberId)}</td>
          <td>${Utils.formatDate(t.dueDate)}</td>
          <td>${badge}</td>
        </tr>
      `;
    }).join("");

    document.getElementById("admin-recent-tbody").innerHTML = recentRows || `<tr><td colspan="4" class="text-muted">No transactions yet.</td></tr>`;
  }

  function renderLibrarian(user) {
    const db = Storage.getDB();
    const active = db.transactions.filter(t => t.status === "Issued");
    const overdue = active.filter(t => Utils.daysLate(t.dueDate) > 0);
    const pendingRes = db.reservations.filter(r => r.status === "Pending" || r.status === "Ready");
    const availableCopies = db.books.reduce((s, b) => s + Number(b.availableCopies), 0);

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
      const book = db.books.find(b => b.id === t.bookId);
      const member = Storage.getMemberById(db, t.memberId, t.memberType);
      const late = Utils.daysLate(t.dueDate);
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(book ? book.title : t.bookId)}</strong></td>
          <td>${Utils.escapeHtml(member ? member.name : t.memberId)}</td>
          <td><span class="badge badge-danger">${late}d Late</span></td>
          <td><button class="btn btn-success btn-sm" data-quick-return="${t.id}">Return</button></td>
        </tr>
      `;
    }).join("") : `<tr><td colspan="4" class="text-muted">No overdue loans right now.</td></tr>`;

    overdueBody.querySelectorAll("[data-quick-return]").forEach(btn => {
      btn.addEventListener("click", () => {
        quickReturnTransaction(btn.dataset.quickReturn);
        renderLibrarian(user);
      });
    });

    const resBody = document.getElementById("lib-res-tbody");
    resBody.innerHTML = pendingRes.length ? pendingRes.map(r => {
      const book = db.books.find(b => b.id === r.bookId);
      const member = Storage.getMemberById(db, r.memberId, r.memberType);
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(book ? book.title : r.bookId)}</strong></td>
          <td>${Utils.escapeHtml(member ? member.name : r.memberId)}</td>
          <td><span class="badge ${r.status === "Ready" ? "badge-success" : "badge-warning"}">${r.status}</span></td>
          <td>
            ${r.status === "Pending"
              ? `<button class="btn btn-primary btn-sm" data-mark-ready="${r.id}">Ready</button>`
              : `<a href="reservations.html" class="btn btn-secondary btn-sm">Open</a>`}
          </td>
        </tr>
      `;
    }).join("") : `<tr><td colspan="4" class="text-muted">No pending reservations.</td></tr>`;

    resBody.querySelectorAll("[data-mark-ready]").forEach(btn => {
      btn.addEventListener("click", () => {
        const currentDb = Storage.getDB();
        const item = currentDb.reservations.find(r => r.id === btn.dataset.markReady);
        if (item) {
          item.status = "Ready";
          Storage.saveDB(currentDb);
          Utils.showToast("Marked Ready for Pickup.", "success");
          renderLibrarian(user);
        }
      });
    });
  }

  function quickReturnTransaction(txnId) {
    const db = Storage.getDB();
    const txn = db.transactions.find(t => t.id === txnId);
    if (!txn || txn.status === "Returned") return;
    const today = Utils.todayISO();
    const late = Utils.daysLate(txn.dueDate, today);
    const fineAmt = late * (db.settings.finePerDay || 5);

    txn.status = "Returned";
    txn.returnDate = today;

    const book = db.books.find(b => b.id === txn.bookId);
    if (book) book.availableCopies = Math.min(book.totalCopies, Number(book.availableCopies) + 1);

    if (fineAmt > 0) {
      db.fines.unshift({
        id: Storage.generateId("FIN"),
        txnId: txn.id,
        memberId: txn.memberId,
        memberType: txn.memberType,
        bookId: txn.bookId,
        daysLate: late,
        amount: fineAmt,
        status: "Unpaid",
        paidAt: null,
        method: "Pending"
      });
    }

    Storage.saveDB(db);
    Utils.showToast(
      fineAmt > 0 ? `Returned. Fine ${db.settings.currency}${fineAmt} added.` : "Book returned!",
      fineAmt > 0 ? "warning" : "success"
    );
  }

  function renderMemberDashboard(user, mode) {
    const db = Storage.getDB();
    const memberId = user.linkedId || (mode === "faculty" ? "FAC-01" : "STU-01");
    const member = Storage.getMemberById(db, memberId, mode) || { maxBooks: mode === "faculty" ? 8 : 4, department: user.department };
    const myTxns = db.transactions.filter(t => t.memberId === memberId);
    const activeLoans = myTxns.filter(t => t.status === "Issued");
    const myRes = db.reservations.filter(r => r.memberId === memberId && (r.status === "Pending" || r.status === "Ready"));
    const rate = db.settings.finePerDay || 5;

    let unpaidFines = db.fines.filter(f => f.memberId === memberId && f.status === "Unpaid").reduce((s, f) => s + f.amount, 0);
    activeLoans.forEach(t => {
      const late = Utils.daysLate(t.dueDate);
      if (late > 0) unpaidFines += late * rate;
    });

    document.getElementById("dashboard-kpis").innerHTML = `
      <div class="stat-card">
        <div><div class="stat-label">Borrowed</div><div class="stat-value">${activeLoans.length} / ${member.maxBooks || 4}</div></div>
        <div class="stat-icon indigo">${Utils.Icons.book}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Reservations</div><div class="stat-value">${myRes.length}</div></div>
        <div class="stat-icon cyan">${Utils.Icons.bookmark}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Pending Fines</div><div class="stat-value ${unpaidFines > 0 ? "text-danger" : "text-success"}">${db.settings.currency}${unpaidFines}</div></div>
        <div class="stat-icon ${unpaidFines > 0 ? "rose" : "emerald"}">${Utils.Icons.rupee}</div>
      </div>
    `;

    const loansTbody = document.getElementById("member-loans-tbody");
    loansTbody.innerHTML = activeLoans.length ? activeLoans.map(t => {
      const book = db.books.find(b => b.id === t.bookId);
      const late = Utils.daysLate(t.dueDate);
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(book ? book.title : t.bookId)}</strong></td>
          <td>${Utils.formatDate(t.dueDate)}</td>
          <td>${late > 0
            ? `<span class="badge badge-danger">Overdue ${late}d</span>`
            : `<span class="badge badge-success">On Time</span>`}</td>
        </tr>
      `;
    }).join("") : `<tr><td colspan="3" class="text-muted">No borrowed books right now. <a href="books.html" class="text-primary-accent fw-600">Browse catalog</a></td></tr>`;

    const notifsEl = document.getElementById("member-notifs");
    const relevant = db.notifications.filter(n => n.targetRole === "all" || n.targetRole === mode).slice(0, 3);
    notifsEl.innerHTML = relevant.length ? relevant.map(n => `
      <div class="alert alert-${n.type === "warning" ? "warning" : "info"}" style="margin-bottom:0.65rem;">
        <div>
          <div class="fw-700 fs-sm">${Utils.escapeHtml(n.title)}</div>
          <div class="fs-xs text-secondary">${Utils.escapeHtml(n.message)}</div>
        </div>
      </div>
    `).join("") : `<p class="fs-sm text-muted">No new notices.</p>`;
  }

  return { renderAdmin, renderLibrarian, renderMemberDashboard };
})();
