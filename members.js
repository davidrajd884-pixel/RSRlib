/**
 * RSRlib — Clean Student & Faculty Management
 */
const MembersModule = (() => {
  let memberType = "student";

  function getCollection(db) {
    return memberType === "faculty" ? db.faculty : db.students;
  }

  function setCollection(db, list) {
    if (memberType === "faculty") db.faculty = list;
    else db.students = list;
  }

  function render() {
    const db = Storage.getDB();
    const q = (document.getElementById("member-search").value || "").trim().toLowerCase();
    const dept = document.getElementById("member-dept-filter").value;

    const list = getCollection(db).filter(m => {
      const code = (m.rollNo || m.empId || "").toLowerCase();
      const mQ = !q || m.name.toLowerCase().includes(q) || code.includes(q) || m.email.toLowerCase().includes(q);
      const mDept = dept === "ALL" || m.department === dept;
      return mQ && mDept;
    });

    const tbody = document.getElementById("members-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6">${Utils.renderEmptyState("No Members Found", "Try another search or register a new member.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(m => {
      const loans = db.transactions.filter(t => t.memberId === m.id && t.status === "Issued").length;
      const code = memberType === "faculty" ? m.empId : m.rollNo;

      return `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:0.7rem;">
              <div class="avatar">${Utils.initials(m.name)}</div>
              <div>
                <div class="fw-700">${Utils.escapeHtml(m.name)}</div>
                <div class="fs-xs text-muted">${Utils.escapeHtml(m.email)}</div>
              </div>
            </div>
          </td>
          <td><span class="font-mono fs-xs fw-600">${Utils.escapeHtml(code)}</span></td>
          <td><span class="badge badge-primary">${Utils.escapeHtml(m.department)}</span></td>
          <td><strong>${loans}</strong> / ${m.maxBooks}</td>
          <td><span class="badge ${m.status === "Active" ? "badge-success" : "badge-danger"}">${m.status}</span></td>
          <td>
            <div class="table-actions">
              <button class="icon-btn" data-edit-member="${m.id}" title="Edit">${Utils.Icons.edit}</button>
              <button class="icon-btn text-danger" data-del-member="${m.id}" title="Delete">${Utils.Icons.trash}</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-edit-member]").forEach(b => b.addEventListener("click", () => openMemberForm(b.dataset.editMember)));
    tbody.querySelectorAll("[data-del-member]").forEach(b => b.addEventListener("click", () => deleteMember(b.dataset.delMember)));
  }

  function openMemberForm(id = null) {
    const db = Storage.getDB();
    const list = getCollection(db);
    const m = id ? list.find(x => x.id === id) : null;
    const isEdit = Boolean(m);
    const isFac = memberType === "faculty";

    const modal = Utils.openModal(
      isEdit ? `Edit ${isFac ? "Faculty" : "Student"}` : `Add ${isFac ? "Faculty" : "Student"}`,
      `
        <form id="member-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">Full Name *</label>
            <input type="text" id="mf-name" class="form-control" value="${Utils.escapeHtml(m?.name || "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">${isFac ? "Employee ID *" : "Roll Number *"}</label>
            <input type="text" id="mf-code" class="form-control" value="${Utils.escapeHtml(m ? (m.empId || m.rollNo) : "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Department</label>
            <select id="mf-dept" class="form-select">
              ${["CSE", "AI&ML", "Data Science", "IT", "ECE"].map(d => `<option value="${d}" ${m?.department === d ? "selected" : ""}>${d}</option>`).join("")}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Email *</label>
            <input type="email" id="mf-email" class="form-control" value="${Utils.escapeHtml(m?.email || "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Max Books</label>
            <input type="number" id="mf-limit" class="form-control" value="${m?.maxBooks || (isFac ? 8 : 4)}" min="1">
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="mf-status" class="form-select">
              <option value="Active" ${m?.status !== "Suspended" ? "selected" : ""}>Active</option>
              <option value="Suspended" ${m?.status === "Suspended" ? "selected" : ""}>Suspended</option>
            </select>
          </div>
        </form>
      `,
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-primary" id="save-member-btn">${isEdit ? "Save" : "Register"}</button>`,
      "500px"
    );

    modal.querySelector("#save-member-btn").addEventListener("click", () => {
      const name = document.getElementById("mf-name").value.trim();
      const code = document.getElementById("mf-code").value.trim();
      const department = document.getElementById("mf-dept").value;
      const email = document.getElementById("mf-email").value.trim();
      const maxBooks = Number(document.getElementById("mf-limit").value) || (isFac ? 8 : 4);
      const status = document.getElementById("mf-status").value;

      if (!name || !code || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        Utils.showToast("Enter valid Name, ID, and Email.", "error");
        return;
      }

      const freshDb = Storage.getDB();
      const currentList = getCollection(freshDb);
      const record = {
        id: isEdit ? id : Storage.generateId(isFac ? "FAC" : "STU"),
        name, email, phone: m?.phone || "", department, maxBooks, status,
        joinedAt: m?.joinedAt || Utils.todayISO(),
        ...(isFac ? { empId: code, designation: m?.designation || "Faculty" } : { rollNo: code, year: m?.year || "1st Year" })
      };

      if (isEdit) {
        currentList[currentList.findIndex(x => x.id === id)] = record;
        Utils.showToast(`Updated ${name}`, "success");
      } else {
        currentList.unshift(record);
        Utils.showToast(`Added ${name}`, "success");
      }
      setCollection(freshDb, currentList);
      Storage.saveDB(freshDb);
      Utils.closeModal();
      render();
    });
  }

  async function deleteMember(id) {
    const db = Storage.getDB();
    const list = getCollection(db);
    const m = list.find(x => x.id === id);
    if (!m) return;
    if (db.transactions.some(t => t.memberId === id && t.status === "Issued")) {
      Utils.showToast("Member still has issued books.", "error");
      return;
    }
    const ok = await Utils.confirmAction({ title: "Remove Member", message: `Remove ${m.name}?`, confirmText: "Remove", danger: true });
    if (!ok) return;
    setCollection(db, list.filter(x => x.id !== id));
    Storage.saveDB(db);
    Utils.showToast("Member removed.", "success");
    render();
  }

  function init(type) {
    memberType = type;
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" id="add-member-btn">${Utils.Icons.plus}<span>Add ${type === "faculty" ? "Faculty" : "Student"}</span></button>`;
      document.getElementById("add-member-btn").addEventListener("click", () => openMemberForm());
    }
    document.getElementById("member-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("member-search").addEventListener("input", render);
    document.getElementById("member-dept-filter").addEventListener("change", render);
    render();
  }

  return { init };
})();
