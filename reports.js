/**
 * RSRlib — Clean Reports & Analytics
 */
const ReportsModule = (() => {
  function render() {
    const db = Storage.getDB();

    const deptCopies = {};
    db.books.forEach(b => { deptCopies[b.department] = (deptCopies[b.department] || 0) + Number(b.totalCopies); });
    Charts.renderBarChart(
      document.getElementById("rep-dept-bar"),
      Object.entries(deptCopies).map(([label, value]) => ({ label, value }))
    );

    const stuLoans = db.transactions.filter(t => t.memberType === "student").length;
    const facLoans = db.transactions.filter(t => t.memberType === "faculty").length;
    Charts.renderDonutChart(document.getElementById("rep-role-donut"), [
      { label: "Students", value: stuLoans, color: "#6366f1" },
      { label: "Faculty", value: facLoans, color: "#06b6d4" }
    ], { centerLabel: "Loans" });

    const counts = {};
    db.transactions.forEach(t => { counts[t.bookId] = (counts[t.bookId] || 0) + 1; });
    const topBooks = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([bookId, count]) => ({ book: db.books.find(b => b.id === bookId), count }));

    const maxC = Math.max(1, ...topBooks.map(x => x.count));
    document.getElementById("rep-top-books").innerHTML = topBooks.length ? topBooks.map(item => `
      <div style="display:grid;gap:0.3rem;">
        <div style="display:flex;justify-content:space-between;font-size:0.86rem;">
          <span class="fw-600">${Utils.escapeHtml(item.book?.title || "Book")}</span>
          <strong class="text-primary-accent">${item.count} loans</strong>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${Math.round((item.count / maxC) * 100)}%;"></div>
        </div>
      </div>
    `).join("") : `<p class="fs-sm text-muted">No borrowing activity recorded yet.</p>`;
  }

  function init() {
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" onclick="window.print()">Print Report</button>`;
    }
    render();
  }

  return { init };
})();
