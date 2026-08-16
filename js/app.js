/**
 * AI Smart Timetable Generator (NEP 2020) - Main Application Controller
 */

// Application State
const state = {
  settings: {
    workingDays: 5,
    periodsPerDay: 7,
    periodDuration: 50,
    startTime: "09:00",
    lunchAfterPeriod: 4,
    lunchDuration: 45,
    labContinuousPeriods: 2
  },
  classes: [],
  teachers: [],
  rooms: [],
  subjects: [],
  timetable: [],
  changes: [],
  activeTab: "dashboardTab",
  timetableViewMode: "class", // 'class' | 'faculty' | 'room' | 'master'
  selectedFilterEntityId: null,
  editingSlot: null
};

const STORAGE_KEY = "ai_smart_timetable_nep2020_v2";

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  loadStateFromStorage();
  
  // If first time visiting and empty, auto-load Engineering demo preset
  if (state.classes.length === 0 && state.teachers.length === 0) {
    loadPreset("nepEngineering", false);
  }

  setupEventListeners();
  updateAllUI();

  // Set default absence date to today
  const absenceDateInput = document.getElementById("absenceDate");
  if (absenceDateInput) {
    absenceDateInput.value = new Date().toISOString().split("T")[0];
  }
});

function setupEventListeners() {
  // Navigation Tabs
  document.querySelectorAll(".nav-tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;
      switchTab(targetTab);
    });
  });

  // Settings inputs
  const settingsInputs = [
    "workingDays", "periodsPerDay", "periodDuration", 
    "startTime", "lunchAfterPeriod", "lunchDuration", "labContinuousPeriods"
  ];
  settingsInputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("change", () => {
        state.settings[id] = el.type === "number" || el.tagName === "SELECT" ? parseInt(el.value) || el.value : el.value;
        saveStateToStorage();
        showToast("Settings updated.", "success");
      });
    }
  });
}

function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll(".nav-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tabId);
  });
  document.querySelectorAll(".tab-pane").forEach(pane => {
    pane.classList.toggle("active", pane.id === tabId);
  });

  // Refresh timetable view if switching to timetable tab
  if (tabId === "timetableTab") {
    renderTimetableView();
  }
}

/* ==========================================================================
   STORAGE & PRESETS
   ========================================================================== */

function saveStateToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Storage save failed:", e);
  }
}

function loadStateFromStorage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.assign(state, parsed);
    }
  } catch (e) {
    console.error("Storage load failed:", e);
  }
}

function loadPreset(presetKey, showNotification = true) {
  const preset = DEMO_DATASETS[presetKey];
  if (!preset) return;

  state.settings = { ...state.settings, ...preset.settings };
  state.classes = JSON.parse(JSON.stringify(preset.classes));
  state.teachers = JSON.parse(JSON.stringify(preset.teachers));
  state.rooms = JSON.parse(JSON.stringify(preset.rooms));
  state.subjects = JSON.parse(JSON.stringify(preset.subjects));
  state.timetable = [];
  state.changes = [];

  // Auto generate timetable for the demo preset
  try {
    const result = aiScheduler.generate({
      classes: state.classes,
      teachers: state.teachers,
      rooms: state.rooms,
      subjects: state.subjects,
      settings: state.settings
    });
    if (result.success) {
      state.timetable = result.timetable;
    }
  } catch (e) {
    console.warn("Auto-gen error during preset load:", e);
  }

  saveStateToStorage();
  syncSettingsForm();
  updateAllUI();

  if (showNotification) {
    showToast(`Loaded ${preset.name} dataset successfully!`, "success");
  }
}

function clearAllData() {
  if (!confirm("Are you sure you want to clear all classes, teachers, rooms, and subjects?")) return;
  state.classes = [];
  state.teachers = [];
  state.rooms = [];
  state.subjects = [];
  state.timetable = [];
  state.changes = [];
  saveStateToStorage();
  updateAllUI();
  showToast("All data cleared.", "warning");
}

function syncSettingsForm() {
  Object.keys(state.settings).forEach(key => {
    const el = document.getElementById(key);
    if (el) el.value = state.settings[key];
  });
}

/* ==========================================================================
   CRUD: CLASSES, TEACHERS, ROOMS, SUBJECTS
   ========================================================================== */

function addClass() {
  const name = document.getElementById("className").value.trim();
  const semester = document.getElementById("classSemester") ? document.getElementById("classSemester").value.trim() : "";
  const department = document.getElementById("classDepartment") ? document.getElementById("classDepartment").value.trim() : "";

  if (!name) {
    showToast("Please enter a class name.", "warning");
    return;
  }

  state.classes.push({
    id: Date.now(),
    name,
    semester: semester || "1",
    department: department || "General"
  });

  document.getElementById("className").value = "";
  saveStateToStorage();
  updateAllUI();
  showToast(`Class "${name}" added.`, "success");
}

function deleteClass(id) {
  state.classes = state.classes.filter(c => c.id !== id);
  state.subjects = state.subjects.filter(s => s.classId !== id);
  state.timetable = state.timetable.filter(t => t.classId !== id);
  saveStateToStorage();
  updateAllUI();
  showToast("Class and associated subjects removed.", "info");
}

function addTeacher() {
  const name = document.getElementById("teacherName").value.trim();
  const email = document.getElementById("teacherEmail").value.trim();
  const dept = document.getElementById("teacherDept") ? document.getElementById("teacherDept").value.trim() : "General";
  const maxLoad = document.getElementById("teacherMaxLoad") ? parseInt(document.getElementById("teacherMaxLoad").value) || 18 : 18;

  if (!name || !email) {
    showToast("Please enter teacher name and email address.", "warning");
    return;
  }

  state.teachers.push({
    id: Date.now(),
    name,
    email,
    dept: dept || "General",
    maxLoad,
    absent: false
  });

  document.getElementById("teacherName").value = "";
  document.getElementById("teacherEmail").value = "";
  saveStateToStorage();
  updateAllUI();
  showToast(`Faculty member "${name}" added.`, "success");
}

function toggleTeacherAbsent(id) {
  const teacher = state.teachers.find(t => t.id === id);
  if (!teacher) return;
  teacher.absent = !teacher.absent;
  saveStateToStorage();
  updateAllUI();
  showToast(`${teacher.name} marked ${teacher.absent ? "ABSENT" : "PRESENT"}.`, teacher.absent ? "warning" : "success");
}

function deleteTeacher(id) {
  state.teachers = state.teachers.filter(t => t.id !== id);
  state.subjects = state.subjects.filter(s => s.teacherId !== id);
  state.timetable = state.timetable.filter(t => t.teacherId !== id);
  saveStateToStorage();
  updateAllUI();
  showToast("Teacher removed.", "info");
}

function addRoom() {
  const name = document.getElementById("roomName").value.trim();
  const type = document.getElementById("roomType").value;
  const capacity = document.getElementById("roomCapacity") ? parseInt(document.getElementById("roomCapacity").value) || 60 : 60;

  if (!name) {
    showToast("Please enter a room name / number.", "warning");
    return;
  }

  state.rooms.push({
    id: Date.now(),
    name,
    type,
    capacity
  });

  document.getElementById("roomName").value = "";
  saveStateToStorage();
  updateAllUI();
  showToast(`Room "${name}" added.`, "success");
}

function deleteRoom(id) {
  state.rooms = state.rooms.filter(r => r.id !== id);
  state.timetable = state.timetable.filter(t => t.roomId !== id);
  saveStateToStorage();
  updateAllUI();
  showToast("Room removed.", "info");
}

function addSubject() {
  const classId = parseInt(document.getElementById("subjectClass").value);
  const teacherId = parseInt(document.getElementById("subjectTeacher").value);
  const name = document.getElementById("subjectName").value.trim();
  const code = document.getElementById("subjectCode") ? document.getElementById("subjectCode").value.trim() : "";
  const category = document.getElementById("subjectCategory") ? document.getElementById("subjectCategory").value : "Major";
  const periods = parseInt(document.getElementById("subjectPeriods").value) || 4;
  const type = document.getElementById("subjectType").value;

  if (!classId || !teacherId || !name) {
    showToast("Please select class, teacher, and enter subject name.", "warning");
    return;
  }

  state.subjects.push({
    id: Date.now(),
    classId,
    teacherId,
    name,
    code: code || name.substring(0, 4).toUpperCase(),
    category,
    periods,
    type
  });

  document.getElementById("subjectName").value = "";
  if (document.getElementById("subjectCode")) document.getElementById("subjectCode").value = "";
  saveStateToStorage();
  updateAllUI();
  showToast(`Subject "${name}" added.`, "success");
}

function deleteSubject(id) {
  state.subjects = state.subjects.filter(s => s.id !== id);
  state.timetable = state.timetable.filter(t => t.subjectId !== id);
  saveStateToStorage();
  updateAllUI();
  showToast("Subject removed.", "info");
}

/* ==========================================================================
   AI GENERATION CONTROLLER
   ========================================================================== */

function generateAITimetable() {
  if (state.classes.length === 0 || state.teachers.length === 0 || state.rooms.length === 0 || state.subjects.length === 0) {
    showToast("Please ensure classes, teachers, rooms, and subjects are configured first.", "error");
    return;
  }

  try {
    const startTime = performance.now();
    const result = aiScheduler.generate({
      classes: state.classes,
      teachers: state.teachers,
      rooms: state.rooms,
      subjects: state.subjects,
      settings: state.settings
    });

    const elapsed = Math.round(performance.now() - startTime);

    if (result.timetable && result.timetable.length > 0) {
      state.timetable = result.timetable;
      state.changes = [];
      saveStateToStorage();
      updateAllUI();

      switchTab("timetableTab");

      if (result.audit.isValid) {
        showToast(`✨ Timetable generated successfully with 0 conflicts in ${elapsed}ms!`, "success");
      } else {
        showToast(`Timetable generated with ${result.audit.conflicts.length} soft warnings.`, "warning");
      }
    } else {
      showToast("Scheduling failed: could not fit all subjects. Try increasing working days or reducing periods.", "error");
    }
  } catch (err) {
    showToast(err.message, "error");
    console.error("Scheduler Error:", err);
  }
}

/* ==========================================================================
   TEACHER ABSENCE & PROXY RESCHEDULING
   ========================================================================== */

function handleTeacherAbsence() {
  const teacherId = parseInt(document.getElementById("absentTeacherSelect").value);
  const date = document.getElementById("absenceDate").value;

  if (!teacherId || !date) {
    showToast("Please select the absent faculty member and date.", "warning");
    return;
  }

  if (state.timetable.length === 0) {
    showToast("Please generate a timetable first before rescheduling.", "warning");
    return;
  }

  // Calculate day index from date (0 = Monday, etc.)
  const dateObj = new Date(date);
  let jsDay = dateObj.getDay(); // 0 is Sunday, 1 is Monday...
  let dayIndex = jsDay === 0 ? 6 : jsDay - 1; // 0 = Mon, 1 = Tue...
  if (dayIndex >= state.settings.workingDays) {
    dayIndex = 0; // fallback to full week check if out of bounds
  }

  const result = substitutionEngine.findSubstitutesForAbsentTeacher({
    absentTeacherId: teacherId,
    date,
    dayIndex,
    timetable: state.timetable,
    teachers: state.teachers,
    rooms: state.rooms,
    subjects: state.subjects,
    settings: state.settings
  });

  if (result.affectedSlots.length === 0) {
    showToast(`No classes found scheduled for ${result.absentTeacher.name} on this day.`, "info");
    return;
  }

  // Apply substitutions to timetable
  const appliedChanges = substitutionEngine.applySubstitutions(state.timetable, result);
  state.changes = [...state.changes, ...appliedChanges];

  // Mark teacher absent
  const teacher = state.teachers.find(t => t.id === teacherId);
  if (teacher) teacher.absent = true;

  saveStateToStorage();
  updateAllUI();

  // Render Proxy Results & Email Notifications
  renderProxyResults(result);

  showToast(`🚨 ${appliedChanges.length} class(es) rescheduled with proxy faculty!`, "success");
}

function renderProxyResults(result) {
  const container = document.getElementById("proxyResultsArea");
  if (!container) return;

  container.style.display = "block";

  let html = `
    <div class="card-section" style="border-left: 5px solid var(--accent-rose);">
      <div class="card-header-flex">
        <div>
          <h3 class="card-title">🚨 Rescheduling Report: ${result.absentTeacher.name}</h3>
          <p class="card-subtitle">Date: ${result.date} | ${result.substitutions.length} slot(s) processed</p>
        </div>
        <span class="badge badge-rose">${result.substitutions.length} Sessions Covered</span>
      </div>
  `;

  result.substitutions.forEach((sub, idx) => {
    const slot = sub.slot;
    const proxy = sub.recommendedProxy;

    html += `
      <div class="proxy-result-card">
        <div class="proxy-header">
          <div>
            <strong>Period ${slot.period + 1}: ${slot.className} - ${slot.subject}</strong>
            <div style="font-size:12px; color:var(--text-muted);">Room: ${slot.room} | Type: ${slot.type.toUpperCase()}</div>
          </div>
          ${proxy ? `<span class="badge badge-emerald">✓ Proxy: ${proxy.name}</span>` : `<span class="badge badge-rose">No Free Proxy</span>`}
        </div>
        ${proxy ? `
          <div style="font-size:12px; color:var(--text-muted); margin-top:6px;">
            <strong>Why Recommended:</strong>
            <ul class="proxy-reasons-list">
              ${sub.matchReasons.map(r => `<li>${r}</li>`).join("")}
            </ul>
          </div>
        ` : `<p style="font-size:12px; color:#b91c1c;">All faculty are busy during Period ${slot.period + 1}.</p>`}
      </div>
    `;
  });

  html += `</div>`;

  // Render Email Mockups
  if (result.emails && result.emails.length > 0) {
    html += `
      <div class="card-section">
        <div class="card-header-flex">
          <div>
            <h3 class="card-title">📧 Prepared Proxy Email Notifications</h3>
            <p class="card-subtitle">Automated dispatch drafts ready for affected faculty</p>
          </div>
          <button class="btn btn-outline btn-sm" onclick="showToast('Mock email notifications dispatched to faculty!', 'success')">
            📨 Dispatch All Emails
          </button>
        </div>
    `;

    result.emails.forEach(email => {
      html += `
        <div class="email-mockup-card">
          <div class="email-meta-row"><strong>To:</strong> ${email.recipientName} &lt;${email.recipientEmail}&gt;</div>
          <div class="email-meta-row"><strong>Subject:</strong> ${email.subject}</div>
          <div class="email-content-box">${email.body}</div>
        </div>
      `;
    });

    html += `</div>`;
  }

  container.innerHTML = html;
}

/* ==========================================================================
   TIMETABLE VIEW RENDERING (Class, Faculty, Room, Master Matrix)
   ========================================================================== */

function setTimetableViewMode(mode) {
  state.timetableViewMode = mode;
  state.selectedFilterEntityId = null; // reset filter selection
  renderTimetableView();
}

function getPeriodTimings(periodIndex, settings) {
  const [startHour, startMin] = (settings.startTime || "09:00").split(":").map(Number);
  const duration = parseInt(settings.periodDuration) || 50;
  const lunchAfter = parseInt(settings.lunchAfterPeriod) || 4;
  const lunchDur = parseInt(settings.lunchDuration) || 45;

  let totalMinutes = startHour * 60 + startMin;

  for (let i = 0; i < periodIndex; i++) {
    totalMinutes += duration;
    if (i + 1 === lunchAfter) {
      totalMinutes += lunchDur;
    }
  }

  const pStartH = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const pStartM = String(totalMinutes % 60).padStart(2, "0");
  const endMinutes = totalMinutes + duration;
  const pEndH = String(Math.floor(endMinutes / 60)).padStart(2, "0");
  const pEndM = String(endMinutes % 60).padStart(2, "0");

  return `${pStartH}:${pStartM} - ${pEndH}:${pEndM}`;
}

function renderTimetableView() {
  const container = document.getElementById("timetableDisplayArea");
  if (!container) return;

  if (state.timetable.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding: 48px; color: var(--text-muted);">
        <div style="font-size:48px; margin-bottom:12px;">📅</div>
        <h3>No Timetable Generated Yet</h3>
        <p style="margin-top:6px;">Go to the <strong>AI Timetable Generator</strong> tab and click <em>Generate AI Timetable</em>, or load a demo dataset.</p>
        <button class="btn btn-primary" style="margin-top:16px;" onclick="switchTab('generatorTab')">Go to Generator</button>
      </div>
    `;
    return;
  }

  const daysCount = parseInt(state.settings.workingDays) || 5;
  const periodsCount = parseInt(state.settings.periodsPerDay) || 7;
  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  // Populate Filter Dropdown based on active view mode
  updateViewFilterDropdown();

  let title = "Class Timetable";
  let targetClass = null;
  let targetTeacher = null;
  let targetRoom = null;

  if (state.timetableViewMode === "class") {
    if (!state.selectedFilterEntityId && state.classes.length > 0) {
      state.selectedFilterEntityId = state.classes[0].id;
    }
    targetClass = state.classes.find(c => c.id === state.selectedFilterEntityId) || state.classes[0];
    title = targetClass ? `Weekly Schedule: ${targetClass.name}` : "Class Timetable";
  } else if (state.timetableViewMode === "faculty") {
    if (!state.selectedFilterEntityId && state.teachers.length > 0) {
      state.selectedFilterEntityId = state.teachers[0].id;
    }
    targetTeacher = state.teachers.find(t => t.id === state.selectedFilterEntityId) || state.teachers[0];
    title = targetTeacher ? `Faculty Schedule: ${targetTeacher.name} (${targetTeacher.dept})` : "Faculty Timetable";
  } else if (state.timetableViewMode === "room") {
    if (!state.selectedFilterEntityId && state.rooms.length > 0) {
      state.selectedFilterEntityId = state.rooms[0].id;
    }
    targetRoom = state.rooms.find(r => r.id === state.selectedFilterEntityId) || state.rooms[0];
    title = targetRoom ? `Room / Lab Occupancy: ${targetRoom.name}` : "Room Timetable";
  } else {
    title = "Master Institution Timetable Matrix";
  }

  let html = `
    <div id="printableTimetableCard">
      <div class="timetable-header-info">
        <div>
          <h3>${title}</h3>
          <p style="font-size:12px; color:var(--text-muted);">
            NEP 2020 Academic Framework | ${daysCount} Working Days | ${periodsCount} Periods / Day
          </p>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="window.print()">🖨️ Print / PDF</button>
          <button class="btn btn-outline btn-sm" onclick="exportCSV()">⬇ Export CSV</button>
        </div>
      </div>
  `;

  if (state.timetableViewMode !== "master") {
    // Single Entity Weekly Grid (Days as Rows, Periods as Columns)
    html += `
      <table class="grid-timetable">
        <thead>
          <tr>
            <th style="width:120px;">Day / Time</th>
    `;

    for (let p = 0; p < periodsCount; p++) {
      const timing = getPeriodTimings(p, state.settings);
      html += `
        <th>
          <div>Period ${p + 1}</div>
          <div style="font-size:11px; font-weight:normal; opacity:0.85;">${timing}</div>
        </th>
      `;
    }

    html += `</tr></thead><tbody>`;

    for (let d = 0; d < daysCount; d++) {
      html += `<tr><td class="day-header-cell">${dayNames[d]}</td>`;

      for (let p = 0; p < periodsCount; p++) {
        let matchingSlot = null;

        if (state.timetableViewMode === "class" && targetClass) {
          matchingSlot = state.timetable.find(s => s.classId === targetClass.id && s.day === d && s.period === p);
        } else if (state.timetableViewMode === "faculty" && targetTeacher) {
          matchingSlot = state.timetable.find(s => s.teacherId === targetTeacher.id && s.day === d && s.period === p);
        } else if (state.timetableViewMode === "room" && targetRoom) {
          matchingSlot = state.timetable.find(s => s.roomId === targetRoom.id && s.day === d && s.period === p);
        }

        html += `<td>${renderSlotCard(matchingSlot, state.timetableViewMode)}</td>`;
      }

      html += `</tr>`;
    }

    html += `</tbody></table>`;
  } else {
    // Master Matrix View (All classes listed)
    html += `
      <table class="grid-timetable">
        <thead>
          <tr>
            <th>Class / Section</th>
            <th>Day</th>
    `;
    for (let p = 0; p < periodsCount; p++) {
      html += `<th>P${p + 1}<br><small style="font-weight:normal;">${getPeriodTimings(p, state.settings)}</small></th>`;
    }
    html += `</tr></thead><tbody>`;

    state.classes.forEach(cls => {
      for (let d = 0; d < daysCount; d++) {
        html += `<tr>`;
        if (d === 0) {
          html += `<td rowspan="${daysCount}" class="day-header-cell" style="vertical-align:middle;"><b>${cls.name}</b></td>`;
        }
        html += `<td class="day-header-cell" style="font-size:12px;">${dayNames[d].substring(0, 3)}</td>`;

        for (let p = 0; p < periodsCount; p++) {
          const slot = state.timetable.find(s => s.classId === cls.id && s.day === d && s.period === p);
          html += `<td>${renderSlotCard(slot, "master")}</td>`;
        }
        html += `</tr>`;
      }
    });

    html += `</tbody></table>`;
  }

  html += `</div>`;
  container.innerHTML = html;
}

function renderSlotCard(slot, viewMode) {
  if (!slot) {
    return `<div class="slot-card free-slot">Free</div>`;
  }

  const isLab = slot.type === "lab";
  const isChanged = slot.changed;
  const cardClass = isChanged ? "rescheduled" : isLab ? "lab" : "theory";

  let badgeColor = "badge-indigo";
  if (slot.category === "Major") badgeColor = "badge-indigo";
  else if (slot.category === "Minor") badgeColor = "badge-purple";
  else if (slot.category === "SEC" || slot.category === "SEC Lab") badgeColor = "badge-cyan";
  else if (slot.category === "VAC" || slot.category === "AEC") badgeColor = "badge-emerald";
  else if (isLab) badgeColor = "badge-purple";

  return `
    <div class="slot-card ${cardClass}" onclick="openSlotEditModal('${slot.id}')" title="Click to swap or edit slot">
      <div class="slot-subject-title">
        ${slot.subjectCode ? `<span style="font-size:10px; color:var(--primary); font-weight:800;">${slot.subjectCode}</span> ` : ""}
        ${slot.subject}
      </div>
      <div class="slot-meta">
        ${viewMode !== "faculty" ? `<div class="slot-meta-item">👨‍🏫 ${slot.teacher}</div>` : ""}
        ${viewMode !== "class" ? `<div class="slot-meta-item">🏫 ${slot.className}</div>` : ""}
        ${viewMode !== "room" ? `<div class="slot-meta-item">🚪 ${slot.room}</div>` : ""}
      </div>
      <div class="slot-footer-badges">
        <span class="badge ${badgeColor}">${slot.category || (isLab ? "Lab" : "Theory")}</span>
        ${isChanged ? `<span class="badge badge-amber">🔄 PROXY</span>` : ""}
      </div>
    </div>
  `;
}

function updateViewFilterDropdown() {
  const select = document.getElementById("viewFilterSelect");
  const label = document.getElementById("viewFilterLabel");
  if (!select || !label) return;

  select.innerHTML = "";

  if (state.timetableViewMode === "class") {
    label.innerText = "Select Class / Section:";
    state.classes.forEach(c => {
      select.innerHTML += `<option value="${c.id}" ${c.id === state.selectedFilterEntityId ? "selected" : ""}>${c.name}</option>`;
    });
    select.style.display = "inline-block";
    label.style.display = "inline-block";
  } else if (state.timetableViewMode === "faculty") {
    label.innerText = "Select Faculty Member:";
    state.teachers.forEach(t => {
      select.innerHTML += `<option value="${t.id}" ${t.id === state.selectedFilterEntityId ? "selected" : ""}>${t.name} (${t.dept})</option>`;
    });
    select.style.display = "inline-block";
    label.style.display = "inline-block";
  } else if (state.timetableViewMode === "room") {
    label.innerText = "Select Room / Lab:";
    state.rooms.forEach(r => {
      select.innerHTML += `<option value="${r.id}" ${r.id === state.selectedFilterEntityId ? "selected" : ""}>${r.name} (${r.type})</option>`;
    });
    select.style.display = "inline-block";
    label.style.display = "inline-block";
  } else {
    select.style.display = "none";
    label.style.display = "none";
  }
}

function handleFilterEntityChange() {
  const select = document.getElementById("viewFilterSelect");
  if (select) {
    state.selectedFilterEntityId = parseInt(select.value) || select.value;
    renderTimetableView();
  }
}

/* ==========================================================================
   MANUAL SLOT SWAP / EDIT MODAL
   ========================================================================== */

function openSlotEditModal(slotId) {
  const slot = state.timetable.find(s => s.id === slotId);
  if (!slot) return;

  state.editingSlot = slot;

  document.getElementById("modalSlotSubject").innerText = `${slot.subject} (${slot.className})`;
  document.getElementById("modalSlotLocation").innerText = `Day ${slot.day + 1}, Period ${slot.period + 1} (${slot.room})`;

  // Populate teacher and room selects in modal
  const tSelect = document.getElementById("modalTeacherSelect");
  tSelect.innerHTML = "";
  state.teachers.forEach(t => {
    tSelect.innerHTML += `<option value="${t.id}" ${t.id === slot.teacherId ? "selected" : ""}>${t.name} (${t.dept})</option>`;
  });

  const rSelect = document.getElementById("modalRoomSelect");
  rSelect.innerHTML = "";
  state.rooms.forEach(r => {
    rSelect.innerHTML += `<option value="${r.id}" ${r.id === slot.roomId ? "selected" : ""}>${r.name} (${r.type})</option>`;
  });

  // Populate swap target period select
  const swapSelect = document.getElementById("modalSwapTargetSelect");
  swapSelect.innerHTML = `<option value="">-- Swap with another period --</option>`;
  const daysCount = parseInt(state.settings.workingDays) || 5;
  const periodsCount = parseInt(state.settings.periodsPerDay) || 7;
  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  for (let d = 0; d < daysCount; d++) {
    for (let p = 0; p < periodsCount; p++) {
      if (d === slot.day && p === slot.period) continue;
      const targetSlot = state.timetable.find(s => s.classId === slot.classId && s.day === d && s.period === p);
      const label = `${dayNames[d]}, P${p + 1}: ${targetSlot ? targetSlot.subject : "Free"}`;
      swapSelect.innerHTML += `<option value="${d}-${p}">${label}</option>`;
    }
  }

  document.getElementById("slotEditModal").classList.add("active");
}

function closeSlotModal() {
  document.getElementById("slotEditModal").classList.remove("active");
  state.editingSlot = null;
}

function saveSlotModalChanges() {
  if (!state.editingSlot) return;

  const newTeacherId = parseInt(document.getElementById("modalTeacherSelect").value);
  const newRoomId = parseInt(document.getElementById("modalRoomSelect").value);
  const swapTarget = document.getElementById("modalSwapTargetSelect").value;

  const teacher = state.teachers.find(t => t.id === newTeacherId);
  const room = state.rooms.find(r => r.id === newRoomId);

  if (swapTarget) {
    const [targetDay, targetPeriod] = swapTarget.split("-").map(Number);
    const targetSlot = state.timetable.find(
      s => s.classId === state.editingSlot.classId && s.day === targetDay && s.period === targetPeriod
    );

    if (targetSlot) {
      // Swap day and period
      const tempDay = state.editingSlot.day;
      const tempPeriod = state.editingSlot.period;

      state.editingSlot.day = targetDay;
      state.editingSlot.period = targetPeriod;
      targetSlot.day = tempDay;
      targetSlot.period = tempPeriod;
      targetSlot.changed = true;
    } else {
      // Move to free slot
      state.editingSlot.day = targetDay;
      state.editingSlot.period = targetPeriod;
    }
  }

  if (teacher) {
    state.editingSlot.teacherId = teacher.id;
    state.editingSlot.teacher = teacher.name;
  }

  if (room) {
    state.editingSlot.roomId = room.id;
    state.editingSlot.room = room.name;
    state.editingSlot.roomType = room.type;
  }

  state.editingSlot.changed = true;

  saveStateToStorage();
  closeSlotModal();
  updateAllUI();
  showToast("Slot updated successfully!", "success");
}

/* ==========================================================================
   EXPORT & BACKUP
   ========================================================================== */

function exportCSV() {
  if (state.timetable.length === 0) {
    showToast("Please generate a timetable first.", "warning");
    return;
  }

  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let csv = "Class,Day,Period,Timing,Subject Code,Subject Name,Category,Teacher,Room,Room Type,Status\n";

  state.timetable.forEach(slot => {
    const timing = getPeriodTimings(slot.period, state.settings);
    csv += [
      `"${slot.className}"`,
      `"${dayNames[slot.day] || slot.day + 1}"`,
      `"Period ${slot.period + 1}"`,
      `"${timing}"`,
      `"${slot.subjectCode || ""}"`,
      `"${slot.subject}"`,
      `"${slot.category || ""}"`,
      `"${slot.teacher}"`,
      `"${slot.room}"`,
      `"${slot.roomType}"`,
      `"${slot.changed ? "Proxy/Rescheduled" : "Normal"}"`
    ].join(",") + "\n";
  });

  downloadFile("AI_Timetable_NEP2020.csv", csv, "text/csv;charset=utf-8;");
  showToast("Timetable CSV exported successfully!", "success");
}

function exportJSONBackup() {
  const jsonStr = JSON.stringify(state, null, 2);
  downloadFile("Timetable_Database_Backup.json", jsonStr, "application/json");
  showToast("Full database backup downloaded.", "success");
}

function importJSONBackup(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (imported.classes && imported.teachers && imported.rooms && imported.subjects) {
        Object.assign(state, imported);
        saveStateToStorage();
        syncSettingsForm();
        updateAllUI();
        showToast("Database restored successfully!", "success");
      } else {
        showToast("Invalid backup file format.", "error");
      }
    } catch (err) {
      showToast("Error parsing JSON file.", "error");
    }
  };
  reader.readAsText(file);
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ==========================================================================
   UI UPDATERS & METRICS
   ========================================================================== */

function updateAllUI() {
  updateEntityTables();
  updateDropdowns();
  updateKPIMetrics();
  renderTimetableView();
  renderAnalyticsTab();
}

function updateKPIMetrics() {
  const setEl = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  };

  setEl("kpiClassCount", state.classes.length);
  setEl("kpiTeacherCount", state.teachers.length);
  setEl("kpiRoomCount", state.rooms.length);
  setEl("kpiSubjectCount", state.subjects.length);
  setEl("kpiSlotCount", state.timetable.length);
  setEl("kpiChangeCount", state.changes.length);
}

function updateEntityTables() {
  // Classes Table
  const cBody = document.getElementById("classTableBody");
  if (cBody) {
    cBody.innerHTML = state.classes.length ? "" : `<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">No classes added yet.</td></tr>`;
    state.classes.forEach((c, idx) => {
      cBody.innerHTML += `
        <tr>
          <td><strong>${idx + 1}</strong></td>
          <td><b>${c.name}</b></td>
          <td>${c.department || "General"}</td>
          <td style="text-align:right;">
            <button class="btn btn-danger btn-sm" onclick="deleteClass(${c.id})">Delete</button>
          </td>
        </tr>
      `;
    });
  }

  // Teachers Table
  const tBody = document.getElementById("teacherTableBody");
  if (tBody) {
    tBody.innerHTML = state.teachers.length ? "" : `<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">No teachers added yet.</td></tr>`;
    state.teachers.forEach((t, idx) => {
      tBody.innerHTML += `
        <tr>
          <td><strong>${idx + 1}</strong></td>
          <td><b>${t.name}</b></td>
          <td>${t.dept || "General"}</td>
          <td>${t.email}</td>
          <td>
            <span class="badge ${t.absent ? "badge-rose" : "badge-emerald"}">
              ${t.absent ? "ABSENT" : "PRESENT"}
            </span>
          </td>
          <td style="text-align:right; display:flex; gap:6px; justify-content:flex-end;">
            <button class="btn ${t.absent ? "btn-success" : "btn-outline"} btn-sm" onclick="toggleTeacherAbsent(${t.id})">
              ${t.absent ? "Mark Present" : "Mark Absent"}
            </button>
            <button class="btn btn-danger btn-sm" onclick="deleteTeacher(${t.id})">Delete</button>
          </td>
        </tr>
      `;
    });
  }

  // Rooms Table
  const rBody = document.getElementById("roomTableBody");
  if (rBody) {
    rBody.innerHTML = state.rooms.length ? "" : `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No rooms added yet.</td></tr>`;
    state.rooms.forEach((r, idx) => {
      rBody.innerHTML += `
        <tr>
          <td><strong>${idx + 1}</strong></td>
          <td><b>${r.name}</b></td>
          <td>
            <span class="badge ${r.type === "lab" ? "badge-purple" : "badge-indigo"}">
              ${r.type === "lab" ? "Laboratory" : "Classroom"}
            </span>
          </td>
          <td>${r.capacity || 60} Students</td>
          <td style="text-align:right;">
            <button class="btn btn-danger btn-sm" onclick="deleteRoom(${r.id})">Delete</button>
          </td>
        </tr>
      `;
    });
  }

  // Subjects Table
  const sBody = document.getElementById("subjectTableBody");
  if (sBody) {
    sBody.innerHTML = state.subjects.length ? "" : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">No subjects added yet.</td></tr>`;
    state.subjects.forEach((s, idx) => {
      const cls = state.classes.find(c => c.id === s.classId);
      const teacher = state.teachers.find(t => t.id === s.teacherId);
      sBody.innerHTML += `
        <tr>
          <td><strong>${idx + 1}</strong></td>
          <td><b>${s.name}</b> <small style="color:var(--primary);">(${s.code || ""})</small></td>
          <td>${cls ? cls.name : "N/A"}</td>
          <td>${teacher ? teacher.name : "N/A"}</td>
          <td><span class="badge badge-slate">${s.category || "Theory"}</span></td>
          <td><b>${s.periods}</b> periods/wk</td>
          <td style="text-align:right;">
            <button class="btn btn-danger btn-sm" onclick="deleteSubject(${s.id})">Delete</button>
          </td>
        </tr>
      `;
    });
  }
}

function updateDropdowns() {
  const populate = (id, list, defaultText) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = `<option value="">${defaultText}</option>`;
    list.forEach(item => {
      el.innerHTML += `<option value="${item.id}">${item.name}</option>`;
    });
  };

  populate("subjectClass", state.classes, "Select Class");
  populate("subjectTeacher", state.teachers, "Select Faculty");
  populate("absentTeacherSelect", state.teachers, "Select Absent Faculty");
}

function renderAnalyticsTab() {
  const container = document.getElementById("analyticsContent");
  if (!container) return;

  if (state.timetable.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:var(--text-muted);">Generate timetable to view faculty workload analytics.</p>`;
    return;
  }

  const days = parseInt(state.settings.workingDays) || 5;
  const periods = parseInt(state.settings.periodsPerDay) || 7;
  const stats = aiScheduler._computeScheduleStats(state.timetable, state.classes, state.teachers, state.rooms, state.subjects, days, periods);

  let html = `
    <div class="form-grid-2" style="margin-bottom:24px;">
      <div class="card-section">
        <h3 class="card-title">👨‍🏫 Faculty Workload Distribution</h3>
        <p class="card-subtitle">Assigned teaching hours vs maximum weekly load</p>
        <div style="margin-top:16px;">
  `;

  Object.values(stats.teacherLoads).forEach(t => {
    const pct = Math.min(100, Math.round((t.count / 18) * 100));
    html += `
      <div style="margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:4px;">
          <span><b>${t.name}</b> <small style="color:var(--text-muted);">(${t.dept || "General"})</small></span>
          <span><b>${t.count}</b> hrs/wk</span>
        </div>
        <div style="background:var(--bg-subtle); height:8px; border-radius:4px; overflow:hidden;">
          <div style="background:var(--primary); width:${pct}%; height:100%; border-radius:4px;"></div>
        </div>
      </div>
    `;
  });

  html += `
        </div>
      </div>

      <div class="card-section">
        <h3 class="card-title">🚪 Classroom & Lab Utilization</h3>
        <p class="card-subtitle">Occupancy rates across working days</p>
        <div style="margin-top:16px;">
  `;

  Object.values(stats.roomUtilization).forEach(r => {
    html += `
      <div style="margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:4px;">
          <span><b>${r.name}</b></span>
          <span><b>${r.percentage}%</b> (${r.count} slots)</span>
        </div>
        <div style="background:var(--bg-subtle); height:8px; border-radius:4px; overflow:hidden;">
          <div style="background:var(--accent-purple); width:${r.percentage}%; height:100%; border-radius:4px;"></div>
        </div>
      </div>
    `;
  });

  html += `
        </div>
      </div>
    </div>
  `;

  container.innerHTML = html;
}

/* ==========================================================================
   TOAST NOTIFICATIONS
   ========================================================================== */

function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerText = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
