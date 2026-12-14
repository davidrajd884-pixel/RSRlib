/**
 * RSRlib — Clean Borrowing History
 */
const HistoryModule = (() => {
  let currentUser = null;

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  function render() {
    const db = Storage.getDB();
    const q = (document.getElementById("hist-search").value || "").trim().toLowerCase();
    const status = document.getElementById("hist-status").value;
    const myId = currentUser.linkedId || (currentUser.role === "faculty" ? "FAC-01" : "STU-01");

    const list = db.transactions.filter(t => {
      if (!isStaff() && t.memberId !== myId) return false;
      const book = db.books.find(b => b.id === t.bookId);
      const member = Storage.getMemberById(db, t.memberId, t.memberType);
      const mQ = !q || (book && book.title.toLowerCase().includes(q)) || (member && member.name.toLowerCase().includes(q));
      const mS = status === "ALL" || t.status === status;
      return mQ && mS;
    });

    const tbody = document.getElementById("hist-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5">${Utils.renderEmptyState("No Records", "Borrowing history will appear here.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(t => {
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
          <td><strong>${Utils.escapeHtml(book?.title || t.bookId)}</strong></td>
          <td>${Utils.escapeHtml(member?.name || t.memberId)}</td>
          <td>${Utils.formatDate(t.issueDate)}</td>
          <td>${t.returnDate ? Utils.formatDate(t.returnDate) : Utils.formatDate(t.dueDate)}</td>
          <td>${badge}</td>
        </tr>
      `;
    }).join("");
  }

  function init(user) {
    currentUser = user;
    document.getElementById("hist-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("hist-search").addEventListener("input", render);
    document.getElementById("hist-status").addEventListener("change", render);
    render();
  }

  return { init };
})();
