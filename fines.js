/**
 * RSRlib — Async Fines & Payment Records (Supabase PostgreSQL)
 */
const FinesModule = (() => {
  let currentUser = null;
  let cachedTxns = [];
  let cachedFines = [];
  let cachedSettings = { finePerDay: 5, currency: "₹" };

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  async function refreshData() {
    try {
      const targetId = isStaff() ? null : currentUser.id;
      const [txns, fines, settings] = await Promise.all([
        DB.getTransactions(targetId),
        DB.getFines(targetId),
        DB.getSettings()
      ]);
      cachedTxns = txns;
      cachedFines = fines;
      cachedSettings = settings;
      render();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  function render() {
    const rate = cachedSettings.finePerDay || 5;
    const currency = cachedSettings.currency || "₹";

    const liveOverdue = cachedTxns
      .filter(t => t.status === "Issued" && Utils.daysLate(t.dueDate) > 0)
      .map(t => ({
        txn: t,
        late: Utils.daysLate(t.dueDate),
        amount: Utils.daysLate(t.dueDate) * rate
      }));

    const totalCollected = cachedFines.filter(f => f.status === "Paid").reduce((s, f) => s + f.amount, 0);
    const totalUnpaid = cachedFines.filter(f => f.status === "Unpaid").reduce((s, f) => s + f.amount, 0);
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
        <td><strong>${Utils.escapeHtml(o.txn.book?.title || `#${o.txn.bookId}`)}</strong></td>
        <td>${Utils.escapeHtml(o.txn.member?.name || o.txn.memberId)}</td>
        <td><span class="badge badge-danger">${o.late} days</span></td>
        <td class="fw-700">${currency}${o.amount}</td>
      </tr>
    `).join("") : `<tr><td colspan="4" class="text-muted">No overdue books accruing fines.</td></tr>`;

    const statusFilter = document.getElementById("fine-status-filter").value;
    const filtered = cachedFines.filter(f => statusFilter === "ALL" || f.status === statusFilter);
    const ledgerBody = document.getElementById("ledger-fines-tbody");

    if (!filtered.length) {
      ledgerBody.innerHTML = `<tr><td colspan="5" class="text-muted">No fine records yet.</td></tr>`;
      return;
    }

    ledgerBody.innerHTML = filtered.map(f => {
      const badgeCls = f.status === "Paid" ? "badge-success" : f.status === "Waived" ? "badge-info" : "badge-danger";
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(f.member?.name || f.memberId)}</strong></td>
          <td>${Utils.escapeHtml(f.book?.title || `#${f.bookId}`)}</td>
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

    ledgerBody.querySelectorAll("[data-pay-fine]").forEach(b => b.addEventListener("click", async () => {
      try {
        await DB.updateFineStatus(Number(b.dataset.payFine), "Paid", "UPI");
        Utils.showToast("Fine marked as Paid!", "success");
        await refreshData();
      } catch (err) { Utils.showToast(err.message, "error"); }
    }));
    ledgerBody.querySelectorAll("[data-waive-fine]").forEach(b => b.addEventListener("click", async () => {
      try {
        await DB.updateFineStatus(Number(b.dataset.waiveFine), "Waived", "Waived");
        Utils.showToast("Fine waived.", "info");
        await refreshData();
      } catch (err) { Utils.showToast(err.message, "error"); }
    }));
  }

  async function init(user) {
    currentUser = user;
    document.getElementById("fine-status-filter").addEventListener("change", render);
    await refreshData();
  }

  return { init };
})();
