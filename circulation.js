/**
 * RSRlib — Clean Book Issue & Return Module
 */
const CirculationModule = (() => {
  function populateIssueForm() {
    const db = Storage.getDB();
    const mType = document.getElementById("issue-member-type").value;
    const memberSelect = document.getElementById("issue-member-id");
    const bookSelect = document.getElementById("issue-book-id");
    const dueInput = document.getElementById("issue-due-date");

    const members = (mType === "faculty" ? db.faculty : db.students).filter(m => m.status === "Active");
    memberSelect.innerHTML = members.map(m =>
      `<option value="${m.id}">${Utils.escapeHtml(m.name)} (${Utils.escapeHtml(m.rollNo || m.empId)})</option>`
    ).join("");

    bookSelect.innerHTML = db.books.map(b =>
      `<option value="${b.id}" ${b.availableCopies <= 0 ? "disabled" : ""}>${Utils.escapeHtml(b.title)} (${b.availableCopies} free)</option>`
    ).join("");

    const defaultDays = mType === "faculty" ? (db.settings.facultyLoanDays || 30) : (db.settings.studentLoanDays || 14);
    dueInput.value = Utils.addDaysISO(Utils.todayISO(), defaultDays);
  }

  function renderActiveLoans() {
    const db = Storage.getDB();
    const q = (document.getElementById("circ-search").value || "").trim().toLowerCase();
    const filter = document.getElementById("circ-filter").value;
    const rate = db.settings.finePerDay || 5;

    let loans = db.transactions.filter(t => t.status === "Issued").filter(t => {
      const book = db.books.find(b => b.id === t.bookId);
      const member = Storage.getMemberById(db, t.memberId, t.memberType);
      const late = Utils.daysLate(t.dueDate);
      const mQ = !q || (book && book.title.toLowerCase().includes(q)) || (member && member.name.toLowerCase().includes(q));
      const mF = filter === "ALL" || late > 0;
      return mQ && mF;
    });

    const tbody = document.getElementById("circ-tbody");
    if (!loans.length) {
      tbody.innerHTML = `<tr><td colspan="5">${Utils.renderEmptyState("No Active Loans", "Issue a book using the form on the right.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = loans.map(t => {
      const book = db.books.find(b => b.id === t.bookId);
      const member = Storage.getMemberById(db, t.memberId, t.memberType);
      const late = Utils.daysLate(t.dueDate);
      const fine = late * rate;

      return `
        <tr>
          <td><strong>${Utils.escapeHtml(book ? book.title : t.bookId)}</strong></td>
          <td>${Utils.escapeHtml(member ? member.name : t.memberId)}</td>
          <td>${Utils.formatDate(t.dueDate)}</td>
          <td>${late > 0 ? `<span class="badge badge-danger">${late}d Late (${db.settings.currency}${fine})</span>` : `<span class="badge badge-success">On Time</span>`}</td>
          <td><button class="btn btn-success btn-sm" data-return-txn="${t.id}">Return</button></td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-return-txn]").forEach(btn => btn.addEventListener("click", () => openReturnModal(btn.dataset.returnTxn)));
  }

  function openReturnModal(txnId) {
    const db = Storage.getDB();
    const txn = db.transactions.find(t => t.id === txnId);
    if (!txn) return;
    const book = db.books.find(b => b.id === txn.bookId);
    const today = Utils.todayISO();
    const late = Utils.daysLate(txn.dueDate, today);
    const fineAmt = late * (db.settings.finePerDay || 5);

    const modal = Utils.openModal(
      "Return Book",
      `
        <div style="display:grid;gap:0.85rem;">
          <p class="fs-sm">Confirm return of <strong>${Utils.escapeHtml(book?.title || txn.bookId)}</strong>?</p>
          ${fineAmt > 0 ? `
            <div class="alert alert-warning" style="margin:0;">
              <div><strong>Overdue Fine: ${db.settings.currency}${fineAmt}</strong> (${late} days late)</div>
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

    modal.querySelector("#confirm-return-btn").addEventListener("click", () => {
      const freshDb = Storage.getDB();
      const target = freshDb.transactions.find(t => t.id === txnId);
      target.status = "Returned";
      target.returnDate = today;

      const b = freshDb.books.find(x => x.id === target.bookId);
      if (b) b.availableCopies = Math.min(b.totalCopies, Number(b.availableCopies) + 1);

      if (fineAmt > 0) {
        const action = document.getElementById("ret-fine-action")?.value || "UNPAID";
        const isPaid = action.startsWith("PAID_");
        freshDb.fines.unshift({
          id: Storage.generateId("FIN"),
          txnId: target.id,
          memberId: target.memberId,
          memberType: target.memberType,
          bookId: target.bookId,
          daysLate: late,
          amount: fineAmt,
          status: isPaid ? "Paid" : "Unpaid",
          paidAt: isPaid ? today : null,
          method: action === "PAID_UPI" ? "UPI" : action === "PAID_CASH" ? "Cash" : "Pending"
        });
      }

      Storage.saveDB(freshDb);
      Utils.closeModal();
      Utils.showToast("Book returned and stock updated!", "success");
      populateIssueForm();
      renderActiveLoans();
    });
  }

  function handleIssueSubmit(e) {
    e.preventDefault();
    const db = Storage.getDB();
    const memberType = document.getElementById("issue-member-type").value;
    const memberId = document.getElementById("issue-member-id").value;
    const bookId = document.getElementById("issue-book-id").value;
    const dueDate = document.getElementById("issue-due-date").value;

    const member = Storage.getMemberById(db, memberId, memberType);
    const book = db.books.find(b => b.id === bookId);
    if (!member || !book || !dueDate || book.availableCopies <= 0) {
      Utils.showToast("Select a valid member and available book.", "error");
      return;
    }

    const activeHeld = db.transactions.filter(t => t.memberId === memberId && t.status === "Issued");
    if (activeHeld.length >= (member.maxBooks || 4)) {
      Utils.showToast(`${member.name} reached max borrow limit.`, "error");
      return;
    }

    book.availableCopies -= 1;
    db.transactions.unshift({
      id: Storage.generateId("TXN"),
      bookId, memberId, memberType,
      issueDate: Utils.todayISO(),
      dueDate, returnDate: null, status: "Issued", notes: ""
    });

    Storage.saveDB(db);
    Utils.showToast(`Issued "${book.title}" to ${member.name}!`, "success");
    populateIssueForm();
    renderActiveLoans();
  }

  function init() {
    document.getElementById("circ-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("issue-member-type").addEventListener("change", populateIssueForm);
    document.getElementById("issue-form").addEventListener("submit", handleIssueSubmit);
    document.getElementById("circ-search").addEventListener("input", renderActiveLoans);
    document.getElementById("circ-filter").addEventListener("change", renderActiveLoans);
    populateIssueForm();
    renderActiveLoans();
  }

  return { init };
})();
