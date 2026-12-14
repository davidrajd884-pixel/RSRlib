/**
 * RSRlib — Clean Book Catalog & CRUD
 */
const BooksModule = (() => {
  let currentView = "grid";
  let currentUser = null;

  function isStaff() {
    return currentUser && (currentUser.role === "admin" || currentUser.role === "librarian");
  }

  function populateFilters(db) {
    const deptSel = document.getElementById("filter-dept");
    const depts = [...new Set(db.books.map(b => b.department))].sort();
    const prevDept = deptSel.value;
    deptSel.innerHTML = `<option value="ALL">All Departments</option>` + depts.map(d => `<option value="${Utils.escapeHtml(d)}">${Utils.escapeHtml(d)}</option>`).join("");
    if (depts.includes(prevDept)) deptSel.value = prevDept;
  }

  function getFilteredBooks(db) {
    const q = (document.getElementById("book-search").value || "").trim().toLowerCase();
    const dept = document.getElementById("filter-dept").value;
    return db.books.filter(b => {
      const mQ = !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.isbn.toLowerCase().includes(q);
      const mDept = dept === "ALL" || b.department === dept;
      return mQ && mDept;
    });
  }

  function render() {
    const db = Storage.getDB();
    populateFilters(db);
    const list = getFilteredBooks(db);
    const container = document.getElementById("books-container");

    if (!list.length) {
      container.innerHTML = `<div class="card">${Utils.renderEmptyState("No Books Found", "Try clearing your search or adding a new book.")}</div>`;
      return;
    }

    if (currentView === "grid") {
      container.innerHTML = `<div class="books-grid">${list.map(b => `
        <article class="book-card">
          ${BookCovers.renderCover(b)}
          <div class="book-card-body">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;">
              <span class="badge badge-primary">${Utils.escapeHtml(b.department)}</span>
              <span class="badge ${b.availableCopies > 0 ? "badge-success" : "badge-danger"}">
                ${b.availableCopies}/${b.totalCopies} Free
              </span>
            </div>
            <h3 class="fw-700" style="font-size:0.96rem;line-height:1.3;">${Utils.escapeHtml(b.title)}</h3>
            <p class="fs-xs text-muted">${Utils.escapeHtml(b.author)}</p>
          </div>
          <div class="book-card-footer">
            <button class="btn btn-ghost btn-sm" data-view-book="${b.id}">${Utils.Icons.eye}<span>Details</span></button>
            <div style="display:flex;gap:0.35rem;">
              ${isStaff() ? `
                <button class="icon-btn" data-edit-book="${b.id}" title="Edit">${Utils.Icons.edit}</button>
                <button class="icon-btn text-danger" data-del-book="${b.id}" title="Delete">${Utils.Icons.trash}</button>
              ` : `
                <button class="btn btn-primary btn-sm" data-reserve-book="${b.id}">Reserve</button>
              `}
            </div>
          </div>
        </article>
      `).join("")}</div>`;
    } else {
      container.innerHTML = `
        <div class="card">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Title &amp; Author</th>
                  <th>Dept</th>
                  <th>Shelf</th>
                  <th>Copies</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${list.map(b => `
                  <tr>
                    <td>
                      <div class="fw-700">${Utils.escapeHtml(b.title)}</div>
                      <div class="fs-xs text-muted">${Utils.escapeHtml(b.author)}</div>
                    </td>
                    <td><span class="badge badge-primary">${Utils.escapeHtml(b.department)}</span></td>
                    <td>${Utils.escapeHtml(b.shelf)}</td>
                    <td><span class="badge ${b.availableCopies > 0 ? "badge-success" : "badge-danger"}">${b.availableCopies} / ${b.totalCopies}</span></td>
                    <td>
                      <div class="table-actions">
                        <button class="icon-btn" data-view-book="${b.id}" title="Details">${Utils.Icons.eye}</button>
                        ${isStaff() ? `
                          <button class="icon-btn" data-edit-book="${b.id}" title="Edit">${Utils.Icons.edit}</button>
                          <button class="icon-btn text-danger" data-del-book="${b.id}" title="Delete">${Utils.Icons.trash}</button>
                        ` : `
                          <button class="btn btn-primary btn-sm" data-reserve-book="${b.id}">Reserve</button>
                        `}
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    document.querySelectorAll("[data-view-book]").forEach(btn => btn.addEventListener("click", () => openBookDetails(btn.dataset.viewBook)));
    document.querySelectorAll("[data-edit-book]").forEach(btn => btn.addEventListener("click", () => openBookForm(btn.dataset.editBook)));
    document.querySelectorAll("[data-del-book]").forEach(btn => btn.addEventListener("click", () => deleteBook(btn.dataset.delBook)));
    document.querySelectorAll("[data-reserve-book]").forEach(btn => btn.addEventListener("click", () => reserveBook(btn.dataset.reserveBook)));
  }

  function openBookDetails(bookId) {
    const db = Storage.getDB();
    const b = db.books.find(x => x.id === bookId);
    if (!b) return;
    const modal = Utils.openModal(
      b.title,
      `
        <div style="display:grid;gap:0.85rem;">
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <span class="badge badge-primary">${Utils.escapeHtml(b.department)}</span>
            <span class="badge ${b.availableCopies > 0 ? "badge-success" : "badge-danger"}">${b.availableCopies} of ${b.totalCopies} Available</span>
          </div>
          <p class="text-secondary fs-sm">${Utils.escapeHtml(b.description || "No description provided.")}</p>
          <div class="fs-sm"><strong>Author:</strong> ${Utils.escapeHtml(b.author)}</div>
          <div class="fs-sm"><strong>ISBN:</strong> <span class="font-mono">${Utils.escapeHtml(b.isbn)}</span> • <strong>Shelf:</strong> ${Utils.escapeHtml(b.shelf)}</div>
        </div>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Close</button><button class="btn btn-primary" id="modal-reserve-btn">Reserve Book</button>`,
      "480px"
    );
    modal.querySelector("#modal-reserve-btn").addEventListener("click", () => {
      Utils.closeModal();
      reserveBook(b.id);
    });
  }

  function openBookForm(bookId = null) {
    const db = Storage.getDB();
    const book = bookId ? db.books.find(b => b.id === bookId) : null;
    const isEdit = Boolean(book);

    const modal = Utils.openModal(
      isEdit ? "Edit Book" : "Add New Book",
      `
        <form id="book-crud-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">Book Title *</label>
            <input type="text" id="bf-title" class="form-control" value="${Utils.escapeHtml(book?.title || "")}" required>
          </div>
          <div class="form-group full">
            <label class="form-label">Author *</label>
            <input type="text" id="bf-author" class="form-control" value="${Utils.escapeHtml(book?.author || "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">ISBN *</label>
            <input type="text" id="bf-isbn" class="form-control" value="${Utils.escapeHtml(book?.isbn || "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Department</label>
            <select id="bf-dept" class="form-select">
              ${["CSE", "AI&ML", "Data Science", "IT", "ECE"].map(d => `<option value="${d}" ${book?.department === d ? "selected" : ""}>${d}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <input type="text" id="bf-cat" class="form-control" value="${Utils.escapeHtml(book?.category || "Core")}">
          </div>
          <div class="form-group">
            <label class="form-label">Shelf *</label>
            <input type="text" id="bf-shelf" class="form-control" value="${Utils.escapeHtml(book?.shelf || "A-105")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Total Copies *</label>
            <input type="number" id="bf-total" class="form-control" value="${book?.totalCopies ?? 3}" min="1" required>
          </div>
          <div class="form-group">
            <label class="form-label">Available Copies *</label>
            <input type="number" id="bf-avail" class="form-control" value="${book?.availableCopies ?? 3}" min="0" required>
          </div>
        </form>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-primary" id="save-book-btn">${isEdit ? "Save" : "Add Book"}</button>`,
      "520px"
    );

    modal.querySelector("#save-book-btn").addEventListener("click", () => {
      const title = document.getElementById("bf-title").value.trim();
      const author = document.getElementById("bf-author").value.trim();
      const isbn = document.getElementById("bf-isbn").value.trim();
      const department = document.getElementById("bf-dept").value;
      const category = document.getElementById("bf-cat").value.trim() || "Core";
      const shelf = document.getElementById("bf-shelf").value.trim();
      const totalCopies = Number(document.getElementById("bf-total").value);
      const availableCopies = Number(document.getElementById("bf-avail").value);

      if (!title || !author || !isbn || !shelf) {
        Utils.showToast("Please fill in Title, Author, ISBN, and Shelf.", "error");
        return;
      }
      if (totalCopies < 1 || availableCopies < 0 || availableCopies > totalCopies) {
        Utils.showToast("Available copies must be between 0 and Total Copies.", "error");
        return;
      }

      const freshDb = Storage.getDB();
      if (isEdit) {
        const target = freshDb.books.find(b => b.id === bookId);
        Object.assign(target, { title, author, isbn, department, category, shelf, totalCopies, availableCopies });
        Utils.showToast(`Updated "${title}"`, "success");
      } else {
        freshDb.books.unshift({
          id: Storage.generateId("BK"),
          isbn, title, author, publisher: "Academic Press", year: 2024,
          category, department, shelf, totalCopies, availableCopies, rating: 4.7, description: ""
        });
        Utils.showToast(`Added "${title}"`, "success");
      }
      Storage.saveDB(freshDb);
      Utils.closeModal();
      render();
    });
  }

  async function deleteBook(bookId) {
    const db = Storage.getDB();
    const book = db.books.find(b => b.id === bookId);
    if (!book) return;
    if (db.transactions.some(t => t.bookId === bookId && t.status === "Issued")) {
      Utils.showToast("Cannot delete a book with active issued loans.", "error");
      return;
    }
    const ok = await Utils.confirmAction({ title: "Delete Book", message: `Remove "${book.title}"?`, confirmText: "Delete", danger: true });
    if (!ok) return;
    db.books = db.books.filter(b => b.id !== bookId);
    Storage.saveDB(db);
    Utils.showToast("Book removed.", "success");
    render();
  }

  function reserveBook(bookId) {
    const db = Storage.getDB();
    const book = db.books.find(b => b.id === bookId);
    if (!book) return;
    const memberType = currentUser.role === "faculty" ? "faculty" : "student";
    const memberId = currentUser.linkedId || (memberType === "faculty" ? "FAC-01" : "STU-01");
    if (db.reservations.some(r => r.bookId === bookId && r.memberId === memberId && (r.status === "Pending" || r.status === "Ready"))) {
      Utils.showToast("Already reserved.", "warning");
      return;
    }
    db.reservations.unshift({
      id: Storage.generateId("RES"),
      bookId, memberId, memberType,
      reservedAt: Utils.todayISO(),
      status: book.availableCopies > 0 ? "Ready" : "Pending",
      notes: ""
    });
    Storage.saveDB(db);
    Utils.showToast(`Reserved "${book.title}"!`, "success");
  }

  function init(user) {
    currentUser = user;
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl && isStaff()) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" id="add-book-btn">${Utils.Icons.plus}<span>Add Book</span></button>`;
      document.getElementById("add-book-btn").addEventListener("click", () => openBookForm());
    }
    document.getElementById("search-icon-slot").innerHTML = Utils.Icons.search;
    document.getElementById("book-search").addEventListener("input", render);
    document.getElementById("filter-dept").addEventListener("change", render);
    document.getElementById("view-grid-btn").addEventListener("click", (e) => {
      currentView = "grid";
      e.target.classList.add("active");
      document.getElementById("view-table-btn").classList.remove("active");
      render();
    });
    document.getElementById("view-table-btn").addEventListener("click", (e) => {
      currentView = "table";
      e.target.classList.add("active");
      document.getElementById("view-grid-btn").classList.remove("active");
      render();
    });
    render();
  }

  return { init };
})();
