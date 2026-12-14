/**
 * RSRlib — Async Reports & Analytics (Supabase PostgreSQL)
 */
const ReportsModule = (() => {
  async function render() {
    try {
      const [books, txns] = await Promise.all([DB.getBooks(), DB.getTransactions()]);

      const deptCopies = {};
      books.forEach(b => { deptCopies[b.department] = (deptCopies[b.department] || 0) + Number(b.totalCopies); });
      Charts.renderBarChart(
        document.getElementById("rep-dept-bar"),
        Object.entries(deptCopies).map(([label, value]) => ({ label, value }))
      );

      const stuLoans = txns.filter(t => t.member?.role === "student").length;
      const facLoans = txns.filter(t => t.member?.role === "faculty").length;
      Charts.renderDonutChart(document.getElementById("rep-role-donut"), [
        { label: "Students", value: stuLoans, color: "#6366f1" },
        { label: "Faculty", value: facLoans, color: "#06b6d4" }
      ], { centerLabel: "Loans" });

      const counts = {};
      txns.forEach(t => { counts[t.bookId] = (counts[t.bookId] || 0) + 1; });
      const topBooks = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([bookId, count]) => ({ book: books.find(b => String(b.id) === String(bookId)), count }));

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
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  async function init() {
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" onclick="window.print()">Print Report</button>`;
    }
    await render();
  }

  return { init };
})();
