/**
 * RSRlib — Clean Book Reservations
 */
const ReservationsModule = (() => {
  let currentUser = null;

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  function render() {
    const db = Storage.getDB();
    const q = (document.getElementById("res-search").value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("res-status-filter").value;
    const myMemberId = currentUser.linkedId || (currentUser.role === "faculty" ? "FAC-01" : "STU-01");

    const list = db.reservations
      .filter(r => isStaff() || r.memberId === myMemberId)
      .filter(r => {
        const book = db.books.find(b => b.id === r.bookId);
        const member = Storage.getMemberById(db, r.memberId, r.memberType);
        const mQ = !q || (book && book.title.toLowerCase().includes(q)) || (member && member.name.toLowerCase().includes(q));
        const mS = statusFilter === "ALL" || r.status === statusFilter;
        return mQ && mS;
      });

    const tbody = document.getElementById("res-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5">${Utils.renderEmptyState("No Reservations", "Place a reservation using the button above.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(r => {
      const book = db.books.find(b => b.id === r.bookId);
      const member = Storage.getMemberById(db, r.memberId, r.memberType);
      const badgeCls = r.status === "Ready" ? "badge-success" : r.status === "Pending" ? "badge-warning" : r.status === "Fulfilled" ? "badge-info" : "badge-neutral";

      return `
        <tr>
          <td><strong>${Utils.escapeHtml(book?.title || r.bookId)}</strong></td>
          <td>${Utils.escapeHtml(member?.name || r.memberId)}</td>
          <td>${Utils.formatDate(r.reservedAt)}</td>
          <td><span class="badge ${badgeCls}">${r.status}</span></td>
          <td>
            <div class="table-actions">
              ${isStaff() && r.status === "Pending" ? `<button class="btn btn-primary btn-sm" data-ready-res="${r.id}">Ready</button>` : ""}
              ${isStaff() && (r.status === "Ready" || r.status === "Pending") ? `<button class="btn btn-success btn-sm" data-fulfill-res="${r.id}">Issue</button>` : ""}
              ${(r.status === "Pending" || r.status === "Ready") ? `<button class="btn btn-ghost btn-sm text-danger" data-cancel-res="${r.id}">Cancel</button>` : `<span class="fs-xs text-muted">Done</span>`}
            </div>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-ready-res]").forEach(b => b.addEventListener("click", () => updateStatus(b.dataset.readyRes, "Ready")));
    tbody.querySelectorAll("[data-cancel-res]").forEach(b => b.addEventListener("click", () => updateStatus(b.dataset.cancelRes, "Cancelled")));
    tbody.querySelectorAll("[data-fulfill-res]").forEach(b => b.addEventListener("click", () => fulfillReservation(b.dataset.fulfillRes)));
  }

  function updateStatus(resId, status) {
    const db = Storage.getDB();
    const res = db.reservations.find(r => r.id === resId);
    if (!res) return;
    res.status = status;
    Storage.saveDB(db);
    Utils.showToast(`Reservation marked ${status}.`, "info");
    render();
  }

  function fulfillReservation(resId) {
    const db = Storage.getDB();
    const res = db.reservations.find(r => r.id === resId);
    if (!res) return;
    const book = db.books.find(b => b.id === res.bookId);
    if (!book || book.availableCopies <= 0) {
      Utils.showToast("No available copy on shelf right now.", "error");
      return;
    }
    book.availableCopies -= 1;
    res.status = "Fulfilled";
    const days = res.memberType === "faculty" ? (db.settings.facultyLoanDays || 30) : (db.settings.studentLoanDays || 14);
    db.transactions.unshift({
      id: Storage.generateId("TXN"),
      bookId: res.bookId,
      memberId: res.memberId,
      memberType: res.memberType,
      issueDate: Utils.todayISO(),
      dueDate: Utils.addDaysISO(Utils.todayISO(), days),
      returnDate: null,
      status: "Issued",
      notes: ""
    });
    Storage.saveDB(db);
    Utils.showToast(`Issued "${book.title}"!`, "success");
    render();
  }

  function openNewReservationModal() {
    const db = Storage.getDB();
    const members = [...db.students.map(s => ({ ...s, type: "student" })), ...db.faculty.map(f => ({ ...f, type: "faculty" }))];

    const modal = Utils.openModal(
      "New Reservation",
      `
        <form style="display:grid;gap:0.9rem;">
          <div class="form-group">
            <label class="form-label">Select Book</label>
            <select id="nr-book" class="form-select">
              ${db.books.map(b => `<option value="${b.id}">${Utils.escapeHtml(b.title)} (${b.availableCopies} free)</option>`).join("")}
            </select>
          </div>
          ${isStaff() ? `
            <div class="form-group">
              <label class="form-label">Select Member</label>
              <select id="nr-member" class="form-select">
                ${members.map(m => `<option value="${m.id}|${m.type}">${Utils.escapeHtml(m.name)}</option>`).join("")}
              </select>
            </div>
          ` : ""}
        </form>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-primary" id="submit-res-btn">Reserve</button>`,
      "440px"
    );

    modal.querySelector("#submit-res-btn").addEventListener("click", () => {
      const freshDb = Storage.getDB();
      const bookId = document.getElementById("nr-book").value;
      let memberId = currentUser.linkedId || (currentUser.role === "faculty" ? "FAC-01" : "STU-01");
      let memberType = currentUser.role === "faculty" ? "faculty" : "student";
      if (isStaff()) {
        const val = document.getElementById("nr-member").value.split("|");
        memberId = val[0];
        memberType = val[1];
      }
      const book = freshDb.books.find(b => b.id === bookId);
      freshDb.reservations.unshift({
        id: Storage.generateId("RES"),
        bookId, memberId, memberType,
        reservedAt: Utils.todayISO(),
        status: book && book.availableCopies > 0 ? "Ready" : "Pending",
        notes: ""
      });
      Storage.saveDB(freshDb);
      Utils.closeModal();
      Utils.showToast("Reservation placed!", "success");
      render();
    });
  }

  function init(user) {
    currentUser = user;
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" id="new-res-btn">${Utils.Icons.plus}<span>Reserve Book</span></button>`;
      document.getElementById("new-res-btn").addEventListener("click", openNewReservationModal);
    }
    document.getElementById("res-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("res-search").addEventListener("input", render);
    document.getElementById("res-status-filter").addEventListener("change", render);
    render();
  }

  return { init };
})();
