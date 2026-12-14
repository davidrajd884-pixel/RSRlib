/**
 * RSRlib — Async Supabase PostgreSQL Data Adapter
 * Maps PostgreSQL snake_case tables to clean frontend objects.
 */
const DB = (() => {
  function client() {
    const sb = SB.getClient();
    if (!sb) throw new Error("Supabase client is not initialized. Check your internet connection or supabase-config.js.");
    return sb;
  }

  function mapBook(row) {
    return {
      id: row.id,
      isbn: row.isbn,
      title: row.title,
      author: row.author,
      publisher: row.publisher || "Academic Press",
      year: row.edition_year || 2024,
      category: row.category || "Core",
      department: row.department || "CSE",
      shelf: row.shelf,
      totalCopies: row.total_copies,
      availableCopies: row.available_copies,
      description: row.description || ""
    };
  }

  function mapProfile(row) {
    return {
      id: row.id,
      name: row.full_name,
      email: row.email,
      role: row.role,
      code: row.member_code || "",
      rollNo: row.role === "student" ? (row.member_code || "") : undefined,
      empId: row.role !== "student" ? (row.member_code || "") : undefined,
      department: row.department || "CSE",
      phone: row.phone || "",
      year: row.academic_year || "1st Year",
      maxBooks: row.max_books || (row.role === "faculty" ? 8 : 4),
      status: row.status || "Active",
      joinedAt: row.created_at ? row.created_at.split("T")[0] : ""
    };
  }

  function mapTransaction(row) {
    return {
      id: row.id,
      bookId: row.book_id,
      memberId: row.member_id,
      issueDate: row.issue_date,
      dueDate: row.due_date,
      returnDate: row.return_date,
      status: row.status,
      notes: row.notes || "",
      book: row.books ? mapBook(row.books) : null,
      member: row.profiles ? mapProfile(row.profiles) : null
    };
  }

  function mapFine(row) {
    return {
      id: row.id,
      txnId: row.transaction_id,
      memberId: row.member_id,
      bookId: row.book_id,
      daysLate: row.days_late,
      amount: row.amount,
      status: row.status,
      method: row.payment_method || "Pending",
      paidAt: row.paid_at,
      book: row.books ? mapBook(row.books) : null,
      member: row.profiles ? mapProfile(row.profiles) : null
    };
  }

  function mapReservation(row) {
    return {
      id: row.id,
      bookId: row.book_id,
      memberId: row.member_id,
      reservedAt: row.reserved_at,
      status: row.status,
      notes: row.notes || "",
      book: row.books ? mapBook(row.books) : null,
      member: row.profiles ? mapProfile(row.profiles) : null
    };
  }

  function mapNotification(row) {
    return {
      id: row.id,
      targetRole: row.target_role,
      targetUserId: row.target_user_id,
      title: row.title,
      message: row.message,
      type: row.type,
      read: row.is_read,
      createdAt: row.created_at ? row.created_at.split("T")[0] : Utils.todayISO()
    };
  }

  function mapSettings(row) {
    return {
      collegeName: row.college_name || "RSR Engineering College",
      libraryName: row.library_name || "RSRlib Central Library",
      finePerDay: row.fine_per_day ?? 5,
      studentLoanDays: row.student_loan_days ?? 14,
      facultyLoanDays: row.faculty_loan_days ?? 30,
      studentMaxBooks: row.student_max_books ?? 4,
      facultyMaxBooks: row.faculty_max_books ?? 8,
      currency: row.currency || "₹"
    };
  }

  // ---------------- BOOKS ----------------
  async function getBooks() {
    const { data, error } = await client().from("books").select("*").order("id", { ascending: false });
    if (error) throw error;
    return (data || []).map(mapBook);
  }

  async function createBook(book) {
    const { data, error } = await client().from("books").insert({
      isbn: book.isbn,
      title: book.title,
      author: book.author,
      publisher: book.publisher || "Academic Press",
      edition_year: book.year || 2024,
      category: book.category || "Core",
      department: book.department || "CSE",
      shelf: book.shelf,
      total_copies: book.totalCopies,
      available_copies: book.availableCopies,
      description: book.description || ""
    }).select().single();
    if (error) throw error;
    return mapBook(data);
  }

  async function updateBook(id, fields) {
    const payload = {};
    if (fields.title !== undefined) payload.title = fields.title;
    if (fields.author !== undefined) payload.author = fields.author;
    if (fields.isbn !== undefined) payload.isbn = fields.isbn;
    if (fields.department !== undefined) payload.department = fields.department;
    if (fields.category !== undefined) payload.category = fields.category;
    if (fields.shelf !== undefined) payload.shelf = fields.shelf;
    if (fields.totalCopies !== undefined) payload.total_copies = fields.totalCopies;
    if (fields.availableCopies !== undefined) payload.available_copies = fields.availableCopies;
    if (fields.description !== undefined) payload.description = fields.description;

    const { data, error } = await client().from("books").update(payload).eq("id", id).select().single();
    if (error) throw error;
    return mapBook(data);
  }

  async function deleteBook(id) {
    const { error } = await client().from("books").delete().eq("id", id);
    if (error) throw error;
  }

  // ---------------- PROFILES / MEMBERS ----------------
  async function getProfiles(roleFilter = null) {
    let q = client().from("profiles").select("*").order("created_at", { ascending: false });
    if (roleFilter) q = q.eq("role", roleFilter);
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(mapProfile);
  }

  async function getProfileById(id) {
    const { data, error } = await client().from("profiles").select("*").eq("id", id).single();
    if (error) throw error;
    return mapProfile(data);
  }

  async function updateProfile(id, fields) {
    const payload = {};
    if (fields.name !== undefined) payload.full_name = fields.name;
    if (fields.code !== undefined) payload.member_code = fields.code;
    if (fields.department !== undefined) payload.department = fields.department;
    if (fields.phone !== undefined) payload.phone = fields.phone;
    if (fields.maxBooks !== undefined) payload.max_books = fields.maxBooks;
    if (fields.status !== undefined) payload.status = fields.status;

    const { data, error } = await client().from("profiles").update(payload).eq("id", id).select().single();
    if (error) throw error;
    return mapProfile(data);
  }

  async function createMember({ name, email, password, role, department, code, maxBooks, status }) {
    const eph = SB.createEphemeralClient();
    if (!eph) throw new Error("Unable to initialize auth client.");
    const { data, error } = await eph.auth.signUp({
      email,
      password: password || "password123",
      options: {
        data: {
          full_name: name,
          role: role === "faculty" ? "faculty" : "student",
          member_code: code,
          department
        }
      }
    });
    if (error) throw error;
    if (data.user) {
      // Staff policy updates max_books / status if needed
      await updateProfile(data.user.id, { maxBooks, status, code, department, name });
    }
    return data;
  }

  // ---------------- TRANSACTIONS ----------------
  async function getTransactions(memberId = null) {
    let q = client()
      .from("transactions")
      .select("*, books(*), profiles(*)")
      .order("id", { ascending: false });
    if (memberId) q = q.eq("member_id", memberId);
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(mapTransaction);
  }

  async function issueBook({ bookId, memberId, dueDate, notes = "" }) {
    // 1. Verify current available copies
    const { data: bookRow, error: bErr } = await client().from("books").select("*").eq("id", bookId).single();
    if (bErr) throw bErr;
    if (bookRow.available_copies <= 0) throw new Error("No available copies for this book.");

    // 2. Insert transaction
    const { data: txn, error: tErr } = await client().from("transactions").insert({
      book_id: bookId,
      member_id: memberId,
      issue_date: Utils.todayISO(),
      due_date: dueDate,
      status: "Issued",
      notes
    }).select("*, books(*), profiles(*)").single();
    if (tErr) throw tErr;

    // 3. Decrement available copies
    const { error: uErr } = await client()
      .from("books")
      .update({ available_copies: Math.max(0, bookRow.available_copies - 1) })
      .eq("id", bookId);
    if (uErr) throw uErr;

    return mapTransaction(txn);
  }

  async function returnBook({ txnId, fineAction = "UNPAID", finePerDay = 5 }) {
    const { data: txn, error: tErr } = await client()
      .from("transactions")
      .select("*, books(*)")
      .eq("id", txnId)
      .single();
    if (tErr) throw tErr;
    if (txn.status === "Returned") return mapTransaction(txn);

    const today = Utils.todayISO();
    const late = Utils.daysLate(txn.due_date, today);
    const fineAmt = late * finePerDay;

    const { data: updated, error: uErr } = await client()
      .from("transactions")
      .update({ status: "Returned", return_date: today })
      .eq("id", txnId)
      .select("*, books(*), profiles(*)")
      .single();
    if (uErr) throw uErr;

    // Increment available copies
    if (txn.books) {
      const nextCopies = Math.min(txn.books.total_copies, txn.books.available_copies + 1);
      await client().from("books").update({ available_copies: nextCopies }).eq("id", txn.book_id);
    }

    // Create fine row if overdue
    if (fineAmt > 0) {
      const isPaid = fineAction.startsWith("PAID_");
      const method = fineAction === "PAID_UPI" ? "UPI" : fineAction === "PAID_CASH" ? "Cash" : "Pending";
      await client().from("fines").insert({
        transaction_id: txn.id,
        member_id: txn.member_id,
        book_id: txn.book_id,
        days_late: late,
        amount: fineAmt,
        status: isPaid ? "Paid" : "Unpaid",
        payment_method: method,
        paid_at: isPaid ? today : null
      });
    }

    return mapTransaction(updated);
  }

  // ---------------- FINES ----------------
  async function getFines(memberId = null) {
    let q = client()
      .from("fines")
      .select("*, books(*), profiles(*)")
      .order("id", { ascending: false });
    if (memberId) q = q.eq("member_id", memberId);
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(mapFine);
  }

  async function updateFineStatus(fineId, status, method) {
    const { data, error } = await client()
      .from("fines")
      .update({
        status,
        payment_method: method,
        paid_at: Utils.todayISO()
      })
      .eq("id", fineId)
      .select()
      .single();
    if (error) throw error;
    return mapFine(data);
  }

  // ---------------- RESERVATIONS ----------------
  async function getReservations(memberId = null) {
    let q = client()
      .from("reservations")
      .select("*, books(*), profiles(*)")
      .order("id", { ascending: false });
    if (memberId) q = q.eq("member_id", memberId);
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(mapReservation);
  }

  async function createReservation({ bookId, memberId, status = "Pending", notes = "" }) {
    const { data, error } = await client()
      .from("reservations")
      .insert({
        book_id: bookId,
        member_id: memberId,
        reserved_at: Utils.todayISO(),
        status,
        notes
      })
      .select("*, books(*), profiles(*)")
      .single();
    if (error) throw error;
    return mapReservation(data);
  }

  async function updateReservationStatus(id, status) {
    const { data, error } = await client()
      .from("reservations")
      .update({ status })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return mapReservation(data);
  }

  // ---------------- NOTIFICATIONS ----------------
  function getLocalReadIds(userId) {
    try {
      return new Set(JSON.parse(localStorage.getItem(`rsrlib_read_notifs_${userId}`) || "[]"));
    } catch {
      return new Set();
    }
  }

  function setLocalReadId(userId, notifId, isRead) {
    const set = getLocalReadIds(userId);
    if (isRead) set.add(String(notifId));
    else set.delete(String(notifId));
    localStorage.setItem(`rsrlib_read_notifs_${userId}`, JSON.stringify([...set]));
  }

  async function getNotifications(userId) {
    const { data, error } = await client()
      .from("notifications")
      .select("*")
      .order("id", { ascending: false });
    if (error) throw error;
    const localReads = userId ? getLocalReadIds(userId) : new Set();
    return (data || []).map(row => {
      const n = mapNotification(row);
      if (localReads.has(String(n.id))) n.read = true;
      return n;
    });
  }

  async function createNotification({ targetRole, title, message, type = "info" }) {
    const { data, error } = await client()
      .from("notifications")
      .insert({ target_role: targetRole, title, message, type })
      .select()
      .single();
    if (error) throw error;
    return mapNotification(data);
  }

  // ---------------- SETTINGS ----------------
  async function getSettings() {
    const { data, error } = await client().from("library_settings").select("*").eq("id", 1).single();
    if (error) throw error;
    return mapSettings(data);
  }

  async function updateSettings(fields) {
    const { data, error } = await client()
      .from("library_settings")
      .update({
        fine_per_day: fields.finePerDay,
        student_loan_days: fields.studentLoanDays,
        faculty_loan_days: fields.facultyLoanDays,
        student_max_books: fields.studentMaxBooks,
        updated_at: new Date().toISOString()
      })
      .eq("id", 1)
      .select()
      .single();
    if (error) throw error;
    return mapSettings(data);
  }

  return {
    getBooks,
    createBook,
    updateBook,
    deleteBook,
    getProfiles,
    getProfileById,
    updateProfile,
    createMember,
    getTransactions,
    issueBook,
    returnBook,
    getFines,
    updateFineStatus,
    getReservations,
    createReservation,
    updateReservationStatus,
    getNotifications,
    createNotification,
    getLocalReadIds,
    setLocalReadId,
    getSettings,
    updateSettings
  };
})();
