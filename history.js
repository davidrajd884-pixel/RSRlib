/**
 * RSRlib — Async Borrowing History (Supabase PostgreSQL)
 */
const HistoryModule = (() => {
  let currentUser = null;
  let cachedTxns = [];

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  async function refreshData() {
    try {
      cachedTxns = await DB.getTransactions(isStaff() ? null : currentUser.id);
      render();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  function render() {
    const q = (document.getElementById("hist-search").value || "").trim().toLowerCase();
    const status = document.getElementById("hist-status").value;

    const list = cachedTxns.filter(t => {
      const mQ = !q ||
        (t.book && t.book.title.toLowerCase().includes(q)) ||
        (t.member && t.member.name.toLowerCase().includes(q));
      const mS = status === "ALL" || t.status === status;
      return mQ && mS;
    });

    const tbody = document.getElementById("hist-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5">${Utils.renderEmptyState("No Records", "Borrowing history will appear here.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(t => {
      const late = t.status === "Issued" ? Utils.daysLate(t.dueDate) : 0;
      const badge = t.status === "Returned"
        ? `<span class="badge badge-success">Returned</span>`
        : late > 0
          ? `<span class="badge badge-danger">Overdue (${late}d)</span>`
          : `<span class="badge badge-info">Issued</span>`;

      return `
        <tr>
          <td><strong>${Utils.escapeHtml(t.book?.title || `#${t.bookId}`)}</strong></td>
          <td>${Utils.escapeHtml(t.member?.name || t.memberId)}</td>
          <td>${Utils.formatDate(t.issueDate)}</td>
          <td>${t.returnDate ? Utils.formatDate(t.returnDate) : Utils.formatDate(t.dueDate)}</td>
          <td>${badge}</td>
        </tr>
      `;
    }).join("");
  }

  async function init(user) {
    currentUser = user;
    document.getElementById("hist-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("hist-search").addEventListener("input", render);
    document.getElementById("hist-status").addEventListener("change", render);
    await refreshData();
  }

  return { init };
})();
