/**
 * RSRlib — Async Book Reservations (Supabase PostgreSQL)
 */
const ReservationsModule = (() => {
  let currentUser = null;
  let cachedReservations = [];
  let cachedBooks = [];
  let cachedMembers = [];
  let cachedSettings = { studentLoanDays: 14, facultyLoanDays: 30 };

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  async function refreshData() {
    try {
      const targetId = isStaff() ? null : currentUser.id;
      const promises = [
        DB.getReservations(targetId),
        DB.getBooks(),
        DB.getSettings()
      ];
      if (isStaff()) promises.push(DB.getProfiles());
      const [res, books, settings, profiles] = await Promise.all(promises);
      cachedReservations = res;
      cachedBooks = books;
      cachedSettings = settings;
      cachedMembers = profiles ? profiles.filter(p => p.role === "student" || p.role === "faculty") : [];
      render();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  function render() {
    const q = (document.getElementById("res-search").value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("res-status-filter").value;

    const list = cachedReservations.filter(r => {
      const mQ = !q ||
        (r.book && r.book.title.toLowerCase().includes(q)) ||
        (r.member && r.member.name.toLowerCase().includes(q));
      const mS = statusFilter === "ALL" || r.status === statusFilter;
      return mQ && mS;
    });

    const tbody = document.getElementById("res-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5">${Utils.renderEmptyState("No Reservations", "Place a reservation using the button above.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(r => {
      const badgeCls = r.status === "Ready" ? "badge-success" : r.status === "Pending" ? "badge-warning" : r.status === "Fulfilled" ? "badge-info" : "badge-neutral";
      return `
        <tr>
          <td><strong>${Utils.escapeHtml(r.book?.title || `#${r.bookId}`)}</strong></td>
          <td>${Utils.escapeHtml(r.member?.name || r.memberId)}</td>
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

    tbody.querySelectorAll("[data-ready-res]").forEach(b => b.addEventListener("click", () => changeStatus(Number(b.dataset.readyRes), "Ready")));
    tbody.querySelectorAll("[data-cancel-res]").forEach(b => b.addEventListener("click", () => changeStatus(Number(b.dataset.cancelRes), "Cancelled")));
    tbody.querySelectorAll("[data-fulfill-res]").forEach(b => b.addEventListener("click", () => fulfillReservation(Number(b.dataset.fulfillRes))));
  }

  async function changeStatus(id, status) {
    try {
      await DB.updateReservationStatus(id, status);
      Utils.showToast(`Reservation marked ${status}.`, "info");
      await refreshData();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  async function fulfillReservation(resId) {
    const res = cachedReservations.find(r => r.id === resId);
    if (!res) return;
    const book = cachedBooks.find(b => b.id === res.bookId);
    if (!book || book.availableCopies <= 0) {
      Utils.showToast("No available copy on shelf right now.", "error");
      return;
    }
    const role = res.member?.role || "student";
    const days = role === "faculty" ? cachedSettings.facultyLoanDays : cachedSettings.studentLoanDays;
    try {
      await DB.issueBook({
        bookId: res.bookId,
        memberId: res.memberId,
        dueDate: Utils.addDaysISO(Utils.todayISO(), days),
        notes: `Fulfilled reservation #${res.id}`
      });
      await DB.updateReservationStatus(res.id, "Fulfilled");
      Utils.showToast(`Issued "${book.title}"!`, "success");
      await refreshData();
    } catch (err) {
      Utils.showToast(err.message, "error");
    }
  }

  function openNewReservationModal() {
    const modal = Utils.openModal(
      "New Reservation",
      `
        <form style="display:grid;gap:0.9rem;">
          <div class="form-group">
            <label class="form-label">Select Book</label>
            <select id="nr-book" class="form-select">
              ${cachedBooks.map(b => `<option value="${b.id}">${Utils.escapeHtml(b.title)} (${b.availableCopies} free)</option>`).join("")}
            </select>
          </div>
          ${isStaff() ? `
            <div class="form-group">
              <label class="form-label">Select Member</label>
              <select id="nr-member" class="form-select">
                ${cachedMembers.map(m => `<option value="${m.id}">${Utils.escapeHtml(m.name)} (${m.role})</option>`).join("")}
              </select>
            </div>
          ` : ""}
        </form>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-primary" id="submit-res-btn">Reserve</button>`,
      "440px"
    );

    modal.querySelector("#submit-res-btn").addEventListener("click", async () => {
      const bookId = Number(document.getElementById("nr-book").value);
      const memberId = isStaff() ? document.getElementById("nr-member").value : currentUser.id;
      const book = cachedBooks.find(b => b.id === bookId);
      if (!book || !memberId) return;

      try {
        await DB.createReservation({
          bookId,
          memberId,
          status: book.availableCopies > 0 ? "Ready" : "Pending"
        });
        Utils.closeModal();
        Utils.showToast("Reservation placed!", "success");
        await refreshData();
      } catch (err) {
        Utils.showToast(err.message, "error");
      }
    });
  }

  async function init(user) {
    currentUser = user;
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" id="new-res-btn">${Utils.Icons.plus}<span>Reserve Book</span></button>`;
      document.getElementById("new-res-btn").addEventListener("click", openNewReservationModal);
    }
    document.getElementById("res-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("res-search").addEventListener("input", render);
    document.getElementById("res-status-filter").addEventListener("change", render);
    await refreshData();
  }

  return { init };
})();
