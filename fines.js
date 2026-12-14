/**
 * RSRlib — Clean Fines & Payment Records
 */
const FinesModule = (() => {
  let currentUser = null;

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  function render() {
    const db = Storage.getDB();
    const rate = db.settings.finePerDay || 5;
    const currency = db.settings.currency || "₹";

    const liveOverdue = db.transactions
      .filter(t => t.status === "Issued" && Utils.daysLate(t.dueDate) > 0)
      .filter(t => isStaff() || t.memberId === currentUser.linkedId)
      .map(t => ({
        txn: t,
        late: Utils.daysLate(t.dueDate),
        amount: Utils.daysLate(t.dueDate) * rate,
        book: db.books.find(b => b.id === t.bookId),
        member: Storage.getMemberById(db, t.memberId, t.memberType)
      }));

    const ledgerFines = db.fines.filter(f => isStaff() || f.memberId === currentUser.linkedId);
    const totalCollected = ledgerFines.filter(f => f.status === "Paid").reduce((s, f) => s + f.amount, 0);
    const totalUnpaid = ledgerFines.filter(f => f.status === "Unpaid").reduce((s, f) => s + f.amount, 0);
    const totalLive = liveOverdue.reduce((s, o) => s + o.amount, 0);

    document.getElementById("fines-stats").innerHTML = `
      <div class="stat-card">
        <div><div class="stat-label">Collected</div><div class="stat-value text-success">${currency}${totalCollected}</div></div>
        <div class="stat-icon emerald">${Utils.Icons.check}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Unpaid Ledger</div><div class="stat-value text-danger">${currency}${totalUnpaid}</div></div>
        <div class="stat-icon rose">${Utils.Icons.rupee}</div>
      </div>
      <div class="stat-card">
        <div><div class="stat-label">Accruing Live</div><div class="stat-value text-warning">${currency}${totalLive}</div></div>
        <div class="stat-icon amber">${Utils.Icons.alert}</div>
      </div>
    `;

    const liveTbody = document.getElementById("live-fines-tbody");
    liveTbody.innerHTML = liveOverdue.length ? liveOverdue.map(o => `
      <tr>
        <td><strong>${Utils.escapeHtml(o.book?.title || o.txn.bookId)}</strong></td>
        <td>${Utils.escapeHtml(o.member?.name || o.txn.memberId)}</td>
        <td><span class="badge badge-danger">${o.late} days</span></td>
        <td class="fw-700">${currency}${o.amount}</td>
      </tr>
    `).join("") : `<tr><td colspan="4" class="text-muted">No overdue books accruing fines.</td></tr>`;

    const statusFilter = document.getElementById("fine-status-filter").value;
    const filtered = ledgerFines.filter(f => statusFilter === "ALL" || f.status === statusFilter);
    const ledgerBody = document.getElementById("ledger-fines-tbody");

    if (!filtered.length) {
      ledgerBody.innerHTML = `<tr><td colspan="5" class="text-muted">No fine records yet.</td></tr>`;
      return;
    }

    ledgerBody.innerHTML = filtered.map(f => {
      const book = db.books.find(b => b.id === f.bookId);
      const member = Storage.getMemberById(db, f.memberId, f.memberType);
      const badgeCls = f.status === "Paid" ? "badge-success" : f.status === "Waived" ? "badge-info" : "badge-danger";
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(member?.name || f.memberId)}</strong></td>
          <td>${Utils.escapeHtml(book?.title || f.bookId)}</td>
          <td class="fw-700">${currency}${f.amount}</td>
          <td><span class="badge ${badgeCls}">${f.status}</span></td>
          <td>
            <div class="table-actions">
              ${f.status === "Unpaid" && isStaff() ? `
                <button class="btn btn-success btn-sm" data-pay-fine="${f.id}">Pay</button>
                <button class="btn btn-ghost btn-sm" data-waive-fine="${f.id}">Waive</button>
              ` : `<span class="fs-xs text-muted">${Utils.escapeHtml(f.method || "Done")}</span>`}
            </div>
          </td>
        </tr>
      `;
    }).join("");

    ledgerBody.querySelectorAll("[data-pay-fine]").forEach(b => b.addEventListener("click", () => payFine(b.dataset.payFine)));
    ledgerBody.querySelectorAll("[data-waive-fine]").forEach(b => b.addEventListener("click", () => waiveFine(b.dataset.waiveFine)));
  }

  function payFine(fineId) {
    const db = Storage.getDB();
    const fine = db.fines.find(f => f.id === fineId);
    if (!fine) return;
    fine.status = "Paid";
    fine.paidAt = Utils.todayISO();
    fine.method = "UPI";
    Storage.saveDB(db);
    Utils.showToast("Fine marked as Paid!", "success");
    render();
  }

  function waiveFine(fineId) {
    const db = Storage.getDB();
    const fine = db.fines.find(f => f.id === fineId);
    if (!fine) return;
    fine.status = "Waived";
    fine.paidAt = Utils.todayISO();
    fine.method = "Waived";
    Storage.saveDB(db);
    Utils.showToast("Fine waived.", "info");
    render();
  }

  function init(user) {
    currentUser = user;
    document.getElementById("fine-status-filter").addEventListener("change", render);
    render();
  }

  return { init };
})();
