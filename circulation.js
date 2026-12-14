/**
 * RSRlib — Async Issue & Return Desk (Supabase PostgreSQL)
 */
const CirculationModule = (() => {
  let cachedBooks = [];
  let cachedProfiles = [];
  let cachedTxns = [];
  let cachedSettings = { finePerDay: 5, studentLoanDays: 14, facultyLoanDays: 30, currency: "₹" };

  async function refreshAll() {
    try {
      const [books, profiles, txns, settings] = await Promise.all([
        DB.getBooks(),
        DB.getProfiles(),
        DB.getTransactions(),
        DB.getSettings()
      ]);
      cachedBooks = books;
      cachedProfiles = profiles;
      cachedTxns = txns;
      cachedSettings = settings;
      populateIssueForm();
      renderActiveLoans();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  function populateIssueForm() {
    const mType = document.getElementById("issue-member-type").value;
    const memberSelect = document.getElementById("issue-member-id");
    const bookSelect = document.getElementById("issue-book-id");
    const dueInput = document.getElementById("issue-due-date");

    const members = cachedProfiles.filter(m => m.role === mType && m.status === "Active");
    memberSelect.innerHTML = members.length
      ? members.map(m => `<option value="${m.id}">${Utils.escapeHtml(m.name)} (${Utils.escapeHtml(m.code || m.email)})</option>`).join("")
      : `<option value="">No active ${mType}s found</option>`;

    bookSelect.innerHTML = cachedBooks.map(b =>
      `<option value="${b.id}" ${b.availableCopies <= 0 ? "disabled" : ""}>${Utils.escapeHtml(b.title)} (${b.availableCopies} free)</option>`
    ).join("");

    const defaultDays = mType === "faculty" ? cachedSettings.facultyLoanDays : cachedSettings.studentLoanDays;
    dueInput.value = Utils.addDaysISO(Utils.todayISO(), defaultDays);
  }

  function renderActiveLoans() {
    const q = (document.getElementById("circ-search").value || "").trim().toLowerCase();
    const filter = document.getElementById("circ-filter").value;
    const rate = cachedSettings.finePerDay || 5;

    const loans = cachedTxns.filter(t => t.status === "Issued").filter(t => {
      const late = Utils.daysLate(t.dueDate);
      const mQ = !q ||
        (t.book && t.book.title.toLowerCase().includes(q)) ||
        (t.member && t.member.name.toLowerCase().includes(q));
      const mF = filter === "ALL" || late > 0;
      return mQ && mF;
    });

    const tbody = document.getElementById("circ-tbody");
    if (!loans.length) {
      tbody.innerHTML = `<tr><td colspan="5">${Utils.renderEmptyState("No Active Loans", "Issue a book using the form on the right.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = loans.map(t => {
      const late = Utils.daysLate(t.dueDate);
      const fine = late * rate;
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(t.book ? t.book.title : `#${t.bookId}`)}</strong></td>
          <td>${Utils.escapeHtml(t.member ? t.member.name : t.memberId)}</td>
          <td>${Utils.formatDate(t.dueDate)}</td>
          <td>${late > 0 ? `<span class="badge badge-danger">${late}d Late (${cachedSettings.currency}${fine})</span>` : `<span class="badge badge-success">On Time</span>`}</td>
          <td><button class="btn btn-success btn-sm" data-return-txn="${t.id}">Return</button></td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-return-txn]").forEach(btn => btn.addEventListener("click", () => openReturnModal(Number(btn.dataset.returnTxn))));
  }

  function openReturnModal(txnId) {
    const txn = cachedTxns.find(t => t.id === txnId);
    if (!txn) return;
    const today = Utils.todayISO();
    const late = Utils.daysLate(txn.dueDate, today);
    const fineAmt = late * (cachedSettings.finePerDay || 5);

    const modal = Utils.openModal(
      "Return Book",
      `
        <div style="display:grid;gap:0.85rem;">
          <p class="fs-sm">Confirm return of <strong>${Utils.escapeHtml(txn.book?.title || `#${txn.bookId}`)}</strong>?</p>
          ${fineAmt > 0 ? `
            <div class="alert alert-warning" style="margin:0;">
              <div><strong>Overdue Fine: ${cachedSettings.currency}${fineAmt}</strong> (${late} days late)</div>
            </div>
            <div class="form-group">
              <label class="form-label">Fine Payment</label>
              <select id="ret-fine-action" class="form-select">
                <option value="PAID_UPI">Paid via UPI</option>
                <option value="PAID_CASH">Paid via Cash</option>
                <option value="UNPAID">Mark Unpaid</option>
              </select>
            </div>
          ` : `<div class="alert alert-success" style="margin:0;">Returned on time — no fine!</div>`}
        </div>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-success" id="confirm-return-btn">Confirm Return</button>`,
      "440px"
    );

    modal.querySelector("#confirm-return-btn").addEventListener("click", async () => {
      const fineAction = document.getElementById("ret-fine-action")?.value || "UNPAID";
      try {
        await DB.returnBook({ txnId, fineAction, finePerDay: cachedSettings.finePerDay || 5 });
        Utils.closeModal();
        Utils.showToast("Book returned and stock updated!", "success");
        await refreshAll();
      } catch (err) {
        Utils.showToast(err.message, "error");
      }
    });
  }

  async function handleIssueSubmit(e) {
    e.preventDefault();
    const memberId = document.getElementById("issue-member-id").value;
    const bookId = Number(document.getElementById("issue-book-id").value);
    const dueDate = document.getElementById("issue-due-date").value;

    const member = cachedProfiles.find(m => m.id === memberId);
    const book = cachedBooks.find(b => b.id === bookId);
    if (!member || !book || !dueDate || book.availableCopies <= 0) {
      Utils.showToast("Select a valid member and available book.", "error");
      return;
    }

    const activeHeld = cachedTxns.filter(t => t.memberId === memberId && t.status === "Issued");
    if (activeHeld.length >= (member.maxBooks || 4)) {
      Utils.showToast(`${member.name} reached max borrow limit (${member.maxBooks}).`, "error");
      return;
    }

    try {
      await DB.issueBook({ bookId, memberId, dueDate });
      Utils.showToast(`Issued "${book.title}" to ${member.name}!`, "success");
      await refreshAll();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  async function init() {
    document.getElementById("circ-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("issue-member-type").addEventListener("change", populateIssueForm);
    document.getElementById("issue-form").addEventListener("submit", handleIssueSubmit);
    document.getElementById("circ-search").addEventListener("input", renderActiveLoans);
    document.getElementById("circ-filter").addEventListener("change", renderActiveLoans);
    await refreshAll();
  }

  return { init };
})();
