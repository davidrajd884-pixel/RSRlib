/**
 * RSRlib — Async Student & Faculty Management (Supabase PostgreSQL)
 */
const MembersModule = (() => {
  let memberType = "student";
  let cachedMembers = [];
  let cachedTxns = [];

  async function refreshData() {
    const tbody = document.getElementById("members-tbody");
    tbody.innerHTML = `<tr><td colspan="6" class="text-muted">Loading...</td></tr>`;
    try {
      const [profiles, txns] = await Promise.all([
        DB.getProfiles(memberType),
        DB.getTransactions()
      ]);
      cachedMembers = profiles;
      cachedTxns = txns;
      render();
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-danger">${Utils.escapeHtml(err.message)}</td></tr>`;
    }
  }

  function render() {
    const q = (document.getElementById("member-search").value || "").trim().toLowerCase();
    const dept = document.getElementById("member-dept-filter").value;

    const list = cachedMembers.filter(m => {
      const code = (m.code || "").toLowerCase();
      const mQ = !q || m.name.toLowerCase().includes(q) || code.includes(q) || m.email.toLowerCase().includes(q);
      const mDept = dept === "ALL" || m.department === dept;
      return mQ && mDept;
    });

    const tbody = document.getElementById("members-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6">${Utils.renderEmptyState("No Members Found", "Members registered in Supabase Auth appear here.")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map(m => {
      const loans = cachedTxns.filter(t => t.memberId === m.id && t.status === "Issued").length;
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
          <td><span class="font-mono fs-xs fw-600">${Utils.escapeHtml(m.code || "—")}</span></td>
          <td><span class="badge badge-primary">${Utils.escapeHtml(m.department)}</span></td>
          <td><strong>${loans}</strong> / ${m.maxBooks}</td>
          <td><span class="badge ${m.status === "Active" ? "badge-success" : "badge-danger"}">${m.status}</span></td>
          <td>
            <div class="table-actions">
              <button class="icon-btn" data-edit-member="${m.id}" title="Edit">${Utils.Icons.edit}</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-edit-member]").forEach(b => b.addEventListener("click", () => openMemberForm(b.dataset.editMember)));
  }

  function openMemberForm(id = null) {
    const m = id ? cachedMembers.find(x => x.id === id) : null;
    const isEdit = Boolean(m);
    const isFac = memberType === "faculty";

    const modal = Utils.openModal(
      isEdit ? `Edit ${isFac ? "Faculty" : "Student"}` : `Register ${isFac ? "Faculty" : "Student"}`,
      `
        <form id="member-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">Full Name *</label>
            <input type="text" id="mf-name" class="form-control" value="${Utils.escapeHtml(m?.name || "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">${isFac ? "Employee ID *" : "Roll Number *"}</label>
            <input type="text" id="mf-code" class="form-control" value="${Utils.escapeHtml(m?.code || "")}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Department</label>
            <select id="mf-dept" class="form-select">
              ${["CSE", "AI&ML", "Data Science", "IT", "ECE"].map(d => `<option value="${d}" ${m?.department === d ? "selected" : ""}>${d}</option>`).join("")}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Email *</label>
            <input type="email" id="mf-email" class="form-control" value="${Utils.escapeHtml(m?.email || "")}" ${isEdit ? "disabled" : ""} required>
          </div>
          ${!isEdit ? `
            <div class="form-group full">
              <label class="form-label">Initial Password *</label>
              <input type="password" id="mf-pass" class="form-control" value="password123" required>
            </div>
          ` : ""}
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
      `<button class="btn btn-secondary" onclick="Utils.closeModal()">Cancel</button><button class="btn btn-primary" id="save-member-btn">${isEdit ? "Save" : "Create Account"}</button>`,
      "500px"
    );

    modal.querySelector("#save-member-btn").addEventListener("click", async () => {
      const name = document.getElementById("mf-name").value.trim();
      const code = document.getElementById("mf-code").value.trim();
      const department = document.getElementById("mf-dept").value;
      const email = document.getElementById("mf-email").value.trim();
      const maxBooks = Number(document.getElementById("mf-limit").value) || (isFac ? 8 : 4);
      const status = document.getElementById("mf-status").value;

      if (!name || !code || (!isEdit && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
        Utils.showToast("Enter valid Name, ID, and Email.", "error");
        return;
      }

      try {
        if (isEdit) {
          await DB.updateProfile(id, { name, code, department, maxBooks, status });
          Utils.showToast(`Updated ${name}`, "success");
        } else {
          const password = document.getElementById("mf-pass").value || "password123";
          await DB.createMember({ name, email, password, role: memberType, department, code, maxBooks, status });
          Utils.showToast(`Registered ${name} in Supabase!`, "success");
        }
        Utils.closeModal();
        await refreshData();
      } catch (err) {
        Utils.showToast(err.message, "error");
      }
    });
  }

  async function init(type) {
    memberType = type;
    const actionsEl = document.getElementById("page-header-actions");
    if (actionsEl) {
      actionsEl.innerHTML = `<button class="btn btn-primary btn-sm" id="add-member-btn">${Utils.Icons.plus}<span>Add ${type === "faculty" ? "Faculty" : "Student"}</span></button>`;
      document.getElementById("add-member-btn").addEventListener("click", () => openMemberForm());
    }
    document.getElementById("member-search-icon").innerHTML = Utils.Icons.search;
    document.getElementById("member-search").addEventListener("input", render);
    document.getElementById("member-dept-filter").addEventListener("change", render);
    await refreshData();
  }

  return { init };
})();
