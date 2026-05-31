/* ══════════════════════════════════════════════════════════════
   CareFlow CMS — app.js
   Supabase + Vanilla JS SPA with LocalStorage offline cache

   SETUP:
   1. Paste your Supabase credentials below.
   2. Run the SQL from the bottom of this file in your Supabase
      SQL Editor to create the required tables.
══════════════════════════════════════════════════════════════ */

// ─── SUPABASE CONFIG ─────────────────────────────────────────
const SUPABASE_URL      = 'https://yhwlmnielmkzavtkqnua.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlod2xtbmllbG1remF2dGtxbnVhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyMjA5NjAsImV4cCI6MjA5NTc5Njk2MH0.OkX8Of2BQepOlejUYDhNpBSKgq02w-HHRlH8EEI8_zc';
// ─────────────────────────────────────────────────────────────

const { createClient } = supabase;
let db = null; // Supabase client — initialized after DOM ready

/* ═══════════════════════════════════════════════════════════
   APP STATE
═══════════════════════════════════════════════════════════ */
const State = {
  patients:     [],
  appointments: [],
  invoices:     [],           // Client-side local storage only
  currentPage:  'dashboard',  // 'dashboard' | 'patients' | 'appointments' | 'billing'
  apptFilter:   'all',        // 'all' | 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled'
  isOnline:     navigator.onLine,
  offlineQueue: [],           // Queue for write operations when offline
  sortPatients: { col: 'created_at', dir: 'desc' },
  sortAppts:    { col: 'appointment_date', dir: 'asc' },
  currentLang:  localStorage.getItem('cms_lang') || 'en'
};

/* ═══════════════════════════════════════════════════════════
   LOCALIZATION DICTIONARY (English & Amharic)
═══════════════════════════════════════════════════════════ */
const Translations = {
  en: {
    appTitle: "CareFlow — Clinic Management System",
    offlineMessage: "You are offline. Data will be cached locally and synced when your connection is restored.",
    btnSyncNow: "Sync Now",
    logoSub: "Clinic Management",
    navDashboard: "Dashboard",
    navPatients: "Patients",
    navAppointments: "Appointments",
    navBilling: "Billing",
    statusConnecting: "Connecting…",
    titleDashboard: "Dashboard",
    welcomeDoctor: "Good morning, Doctor 👋",
    welcomeSubtitle: "Here's what's happening at the clinic today.",
    statTotalPatients: "Total Patients",
    statTodayAppointments: "Today's Appointments",
    statPending: "Pending Appointments",
    statCompleted: "Completed Today",
    upcomingAppointments: "Upcoming Appointments",
    viewAll: "View all →",
    quickActions: "Quick Actions",
    qaRegisterPatient: "Register Patient",
    qaBookAppointment: "Book Appointment",
    qaCreateInvoice: "Create Invoice",
    qaRefreshData: "Refresh Data",
    patientRegistrationTitle: "Patient Registration",
    patientRegistrationSubtitle: "Manage and register clinic patients.",
    btnNewPatient: "New Patient",
    legendRegisterPatient: "Register New Patient",
    lblFullName: "Full Name",
    lblPhone: "Phone Number",
    lblAge: "Age",
    lblGender: "Gender",
    lblMedicalHistory: "Medical History",
    optSelect: "Select…",
    optMale: "Male",
    optFemale: "Female",
    optOther: "Other",
    optPreferNot: "Prefer not to say",
    btnCancel: "Cancel",
    btnSavePatient: "Save Patient",
    registeredPatients: "Registered Patients",
    thName: "Name",
    thPhone: "Phone",
    thAge: "Age",
    thGender: "Gender",
    thMedicalHistory: "Medical History",
    thRegistered: "Registered",
    thActions: "Actions",
    appointmentSchedulingTitle: "Appointment Scheduling",
    appointmentSchedulingSubtitle: "Book and manage patient appointments.",
    btnNewAppointment: "New Appointment",
    legendBookAppointment: "Book New Appointment",
    lblSelectPatient: "Patient",
    optChoosePatient: "Select patient…",
    lblDate: "Date",
    lblTime: "Time",
    lblStatus: "Status",
    optPending: "Pending",
    optConfirmed: "Confirmed",
    optCompleted: "Completed",
    optCancelled: "Cancelled",
    lblNotes: "Notes",
    btnBookAppointment: "Book Appointment",
    filterAll: "All",
    allAppointments: "All Appointments",
    thPatient: "Patient",
    thDate: "Date",
    thTime: "Time",
    thStatus: "Status",
    billingTitle: "Billing",
    billingSubtitle: "Generate and manage patient invoices.",
    btnNewInvoice: "New Invoice",
    legendCreateInvoice: "Create Invoice",
    lblServiceDescription: "Service Description",
    lblAmount: "Amount (ETB)",
    lblPaymentStatus: "Payment Status",
    optUnpaid: "Unpaid",
    optPaid: "Paid",
    optPartial: "Partial",
    btnCreateInvoice: "Create Invoice",
    invoiceHistory: "Invoice History",
    thInvoiceNum: "Invoice #",
    thService: "Service",
    thAmount: "Amount",
    emptyBillingState: "No invoices yet. Create your first invoice above.",
    confirmDeleteTitle: "Confirm Delete",
    confirmDeleteBody: "Are you sure you want to delete this record? This action cannot be undone.",
    btnDelete: "Delete",
    search_placeholder: "Search patients by name or phone..."
  },
  am: {
    appTitle: "ኬርፍሎው — የክሊኒክ አስተዳደር ስርዓት",
    offlineMessage: "ከመስመር ውጭ ነዎት። የኢንተርኔት ግንኙነት ሲመለስ መረጃው ይመሳሰላል።",
    btnSyncNow: "አሁን አመሳስል",
    logoSub: "የክሊኒክ አስተዳደር",
    navDashboard: "ዳሽቦርድ",
    navPatients: "ታካሚዎች",
    navAppointments: "ቀጠሮዎች",
    navBilling: "ክፍያ",
    statusConnecting: "በማገናኘት ላይ…",
    titleDashboard: "ዳሽቦርድ",
    welcomeDoctor: "እንደምን አደሩ፣ ዶክተር 👋",
    welcomeSubtitle: "ዛሬ በክሊኒኩ ውስጥ ምን እየተከናወነ እንዳለ ይመልከቱ።",
    statTotalPatients: "ጠቅላላ ታካሚዎች",
    statTodayAppointments: "የዛሬ ቀጠሮዎች",
    statPending: "በጥበቃ ላይ ያሉ ቀጠሮዎች",
    statCompleted: "ዛሬ የተጠናቀቁ",
    upcomingAppointments: "የሚመጡ ቀጠሮዎች",
    viewAll: "ሁሉንም አሳይ →",
    quickActions: "ፈጣን ተግባራት",
    qaRegisterPatient: "ታካሚ መዝግብ",
    qaBookAppointment: "ቀጠሮ ያዝ",
    qaCreateInvoice: "ደረሰኝ ቁረጥ",
    qaRefreshData: "መረጃ አድስ",
    patientRegistrationTitle: "የታካሚዎች ምዝገባ",
    patientRegistrationSubtitle: "የክሊኒኩን ታካሚዎች ይመዝግቡ እና ያስተዳድሩ።",
    btnNewPatient: "አዲስ ታካሚ",
    legendRegisterPatient: "አዲስ ታካሚ መመዝገቢያ",
    lblFullName: "ሙሉ ስም",
    lblPhone: "የስልክ ቁጥር",
    lblAge: "ዕድሜ",
    lblGender: "ጾታ",
    lblMedicalHistory: "የህክምና ታሪክ",
    optSelect: "ይምረጡ…",
    optMale: "ወንድ",
    optFemale: "ሴት",
    optOther: "ሌላ",
    optPreferNot: "ባይገለጽ ይመረጣል",
    btnCancel: "ሰርዝ",
    btnSavePatient: "ታካሚውን አስቀምጥ",
    registeredPatients: "የተመዘገቡ ታካሚዎች",
    thName: "ስም",
    thPhone: "ስልክ",
    thAge: "ዕድሜ",
    thGender: "ጾታ",
    thMedicalHistory: "የህክምና ታሪክ",
    thRegistered: "የተመዘገቡበት ቀን",
    thActions: "እርምጃዎች",
    appointmentSchedulingTitle: "የቀጠሮ አስተዳደር",
    appointmentSchedulingSubtitle: "የታካሚዎችን ቀጠሮ ይያዙ እና ያስተዳድሩ።",
    btnNewAppointment: "አዲስ ቀጠሮ",
    legendBookAppointment: "አዲስ ቀጠሮ መያዣ",
    lblSelectPatient: "ታካሚ",
    optChoosePatient: "ታካሚ ይምረጡ…",
    lblDate: "ቀን",
    lblTime: "ሰዓት",
    lblStatus: "ሁኔታ",
    optPending: "በጥበቃ ላይ",
    optConfirmed: "የተረጋገጠ",
    optCompleted: "የተጠናቀቀ",
    optCancelled: "የተሰረዘ",
    lblNotes: "ማስታወሻዎች",
    btnBookAppointment: "ቀጠሮውን መዝግብ",
    filterAll: "ሁሉም",
    allAppointments: "ሁሉም ቀጠሮዎች",
    thPatient: "ታካሚ",
    thDate: "ቀን",
    thTime: "ሰዓት",
    thStatus: "ሁኔታ",
    billingTitle: "ክፍያ እና ደረሰኝ",
    billingSubtitle: "የታካሚዎችን ደረሰኝ ያመነጩ እና ያስተዳድሩ።",
    btnNewInvoice: "አዲስ ደረሰኝ",
    legendCreateInvoice: "ደረሰኝ መፍጠሪያ",
    lblServiceDescription: "የአገልግሎት ዓይነት",
    lblAmount: "የገንዘብ መጠን (ETB)",
    lblPaymentStatus: "የክፍያ ሁኔታ",
    optUnpaid: "ያልተከፈለ",
    optPaid: "የተከፈለ",
    optPartial: "በከፊል የተከፈለ",
    btnCreateInvoice: "ደረሰኝ ፍጠር",
    invoiceHistory: "የደረሰኞች ታሪክ",
    thInvoiceNum: "የደረሰኝ ቁጥር #",
    thService: "አገልግሎት",
    thAmount: "መጠን",
    emptyBillingState: "እስካሁን ምንም ደረሰኝ አልተቆረጠም። ከአዲስ ደረሰኝ ይፍጠሩ።",
    confirmDeleteTitle: "መሰረዙን ያረጋግጡ",
    confirmDeleteBody: "ይህንን መረጃ በእርግጠኝነት መሰረዝ ይፈልጋሉ? ይህ ተግባር ሊመለስ አይችልም።",
    btnDelete: "ስርዝ",
    search_placeholder: "ታካሚዎችን በስም ወይም በስልክ ይፈልጉ..."
  }
};

/* ═══════════════════════════════════════════════════════════
   LOCALIZATION APPLICATION ENGINE
═══════════════════════════════════════════════════════════ */
function updateUIStrings() {
  const currentLang = State.currentLang || 'en';
  const dict = Translations[currentLang];
  
  if (!dict) return;

  // Translate text content elements
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (dict[key]) {
      const svg = el.querySelector('svg');
      if (svg) {
        const textNode = Array.from(el.childNodes).find(node => node.nodeType === Node.TEXT_NODE);
        if (textNode) textNode.textContent = dict[key];
      } else {
        el.textContent = dict[key];
      }
    }
  });

  // Translate input placeholders
  document.querySelectorAll('[data-i18n-holder]').forEach(el => {
    const key = el.dataset.i18nHolder;
    if (dict[key]) {
      el.placeholder = dict[key];
    }
  });
  
  // Keep navigation context headers running smoothly
  const titles = {
    dashboard: dict.navDashboard,
    patients: dict.navPatients,
    appointments: dict.navAppointments,
    billing: dict.navBilling
  };
  const topBarTitle = document.getElementById('topbar-title');
  if (topBarTitle && titles[State.currentPage]) {
    topBarTitle.textContent = titles[State.currentPage];
  }
}

function handleLanguageToggleClick() {
  const newLang = State.currentLang === 'en' ? 'am' : 'en';
  State.currentLang = newLang;
  localStorage.setItem('cms_lang', newLang);
  
  const langBtn = document.getElementById('langToggle');
  if (langBtn) {
    langBtn.textContent = newLang === 'en' ? '🇪🇹 አማርኛ' : '🇬🇧 English';
  }
  
  updateUIStrings();
}

/* ═══════════════════════════════════════════════════════════
   DARK MODE CONTROLLER
═══════════════════════════════════════════════════════════ */
function initTheme() {
  const savedTheme = localStorage.getItem('cms_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.body.classList.toggle('dark-mode', savedTheme === 'dark');
  
  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) {
    themeBtn.textContent = savedTheme === 'dark' ? '☀️ Light' : '🌙 Dark';
  }
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  document.documentElement.setAttribute('data-theme', newTheme);
  document.body.classList.toggle('dark-mode', newTheme === 'dark');
  localStorage.setItem('cms_theme', newTheme);
  
  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) {
    themeBtn.textContent = newTheme === 'dark' ? '☀️ Light' : '🌙 Dark';
  }
}

/* ═══════════════════════════════════════════════════════════
   OFFLINE QUEUE (LocalStorage Cache)
═══════════════════════════════════════════════════════════ */
const LS_QUEUE_KEY   = 'cms_offline_queue';
const LS_INVOICE_KEY = 'cms_invoices';

function loadOfflineQueue() {
  try {
    State.offlineQueue = JSON.parse(localStorage.getItem(LS_QUEUE_KEY) || '[]');
  } catch (e) {
    State.offlineQueue = [];
  }
}

function saveOfflineQueue() {
  localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(State.offlineQueue));
}

function enqueueOffline(type, table, payload, offlineId = null) {
  State.offlineQueue.push({
    type,
    table,
    payload,
    offlineId,
    timestamp: Date.now()
  });
  saveOfflineQueue();
  updateSyncBtn();
}

/* ═══════════════════════════════════════════════════════════
   SUPABASE CLIENT INITIALIZER & CORE HELPERS
═══════════════════════════════════════════════════════════ */
async function initSupabase() {
  try {
    db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    setDbStatus('connecting');
    const { error } = await db.from('patients').select('id').limit(1);
    if (error) throw error;
    setDbStatus('connected');
    return true;
  } catch (err) {
    setDbStatus('disconnected');
    console.warn('[Supabase] Initialization failed instance:', err.message);
    return false;
  }
}

function setDbStatus(status) {
  const dot   = document.getElementById('status-dot');
  const label = document.getElementById('status-label');
  const dict  = Translations[State.currentLang || 'en'];
  const map   = {
    connected:    ['connected',    'Database connected'],
    disconnected: ['disconnected', 'Not connected'],
    connecting:   ['connecting',   dict?.statusConnecting || 'Connecting…'],
  };
  if (!dot || !label) return;
  dot.className = `status-dot ${map[status][0]}`;
  label.textContent = map[status][1];
}

async function dbInsert(table, data) {
  const { data: result, error } = await db.from(table).insert(data).select().single();
  if (error) throw error;
  return result;
}

async function dbDelete(table, id) {
  const { error } = await db.from(table).delete().eq('id', id);
  if (error) throw error;
}

async function dbUpdate(table, id, data) {
  const { data: result, error } = await db.from(table).update(data).eq('id', id).select().single();
  if (error) throw error;
  return result;
}

/* ═══════════════════════════════════════════════════════════
   DATA SYNCHRONIZATION ENGINE
═══════════════════════════════════════════════════════════ */
async function syncOfflineQueue() {
  if (!State.isOnline || !db || State.offlineQueue.length === 0) return;

  showToast(`Syncing ${State.offlineQueue.length} offline record(s)…`, 'info');

  const errors = [];
  const remaining = [];
  const idMap = {}; // Maps temp offline patient IDs to real database UUIDs

  for (const item of State.offlineQueue) {
    try {
      if (item.type === 'insert') {
        let finalPayload = { ...item.payload };

        // Handle dependency: replace temp offline patient ID with real structural db reference UUID
        if (item.table === 'appointments' && finalPayload.patient_id && idMap[finalPayload.patient_id]) {
          finalPayload.patient_id = idMap[finalPayload.patient_id];
        }

        const { data: result, error } = await db.from(item.table).insert(finalPayload).select().single();
        if (error) throw error;

        // If a patient was registered offline, cache its mapping index context
        if (item.offlineId && result && result.id) {
          idMap[item.offlineId] = result.id;
        }
      }
    } catch (err) {
      console.error('[Sync] Processing entity failed:', err);
      errors.push(item);
      remaining.push(item);
    }
  }

  State.offlineQueue = remaining;
  saveOfflineQueue();
  updateSyncBtn();

  if (errors.length === 0) {
    showToast('All offline data synced successfully.', 'success');
    await fetchAll();
  } else {
    showToast(`${errors.length} record(s) failed to sync.`, 'error');
  }
}

function updateSyncBtn() {
  const btn = document.getElementById('sync-now-btn');
  const dict = Translations[State.currentLang || 'en'];
  if (!btn) return;
  if (State.offlineQueue.length > 0 && State.isOnline) {
    btn.classList.remove('hidden');
    btn.textContent = `${dict?.btnSyncNow || 'Sync Now'} (${State.offlineQueue.length})`;
  } else {
    btn.classList.add('hidden');
  }
}

/* ═══════════════════════════════════════════════════════════
   DATA FETCH OPERATIONS
═══════════════════════════════════════════════════════════ */
async function fetchAll() {
  await Promise.all([fetchPatients(), fetchAppointments()]);
  renderDashboard();
}

async function fetchPatients() {
  if (!db) return;
  try {
    const { data, error } = await db
      .from('patients')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    State.patients = data || [];
    renderPatientsTable();
    populatePatientDropdowns();
    updateDashboardStats();
  } catch (err) {
    console.error('[fetchPatients]', err);
    showToast('Could not load patients.', 'error');
  }
}

async function fetchAppointments() {
  if (!db) return;
  try {
    const { data, error } = await db
      .from('appointments')
      .select(`
        id, patient_id, appointment_date, appointment_time, status, notes, created_at,
        patients ( full_name, phone )
      `)
      .order('appointment_date', { ascending: true })
      .order('appointment_time', { ascending: true });
    if (error) throw error;
    State.appointments = data || [];
    renderAppointmentsTable();
    renderUpcomingList();
    updateDashboardStats();
  } catch (err) {
    console.error('[fetchAppointments]', err);
    showToast('Could not load appointments.', 'error');
  }
}

/* ═══════════════════════════════════════════════════════════
   PATIENT REGISTRATION (CRUD)
═══════════════════════════════════════════════════════════ */
async function handlePatientSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const data = getFormData(form);

  if (!validatePatientForm(data)) return;

  setButtonLoading('save-patient-btn', true);

  const payload = {
    full_name:       data.full_name.trim(),
    phone:           data.phone.trim(),
    age:             parseInt(data.age),
    gender:          data.gender,
    medical_history: data.medical_history.trim() || null
  };

  // Offline mitigation tracking
  if (!State.isOnline || !db) {
    const tempId = `offline_${Date.now()}`;
    const offlineRecord = {
      ...payload,
      id: tempId,
      created_at: new Date().toISOString()
    };
    State.patients.unshift(offlineRecord);
    enqueueOffline('insert', 'patients', payload, tempId);
    
    renderPatientsTable();
    populatePatientDropdowns();
    updateDashboardStats();
    
    showToast('Patient registered locally (Offline).', 'warning');
    form.reset();
    closeFormCard('patient-form-card');
    setButtonLoading('save-patient-btn', false);
    return;
  }

  try {
    const result = await dbInsert('patients', payload);
    State.patients.unshift(result);
    renderPatientsTable();
    populatePatientDropdowns();
    updateDashboardStats();
    showToast('Patient registered successfully.', 'success');
    form.reset();
    closeFormCard('patient-form-card');
    renderDashboard();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  } finally {
    setButtonLoading('save-patient-btn', false);
  }
}

async function deletePatient(id) {
  confirmAction('Delete Patient', 'Are you sure you want to delete this patient and all associated appointments?', async () => {
    // If it's a completely offline record, remove it directly from local state arrays
    if (String(id).startsWith('offline_')) {
      State.patients = State.patients.filter(p => p.id !== id);
      State.appointments = State.appointments.filter(a => a.patient_id !== id);
      State.offlineQueue = State.offlineQueue.filter(item => 
        item.offlineId !== id && !(item.table === 'appointments' && item.payload.patient_id === id)
      );
      saveOfflineQueue();
      updateSyncBtn();
      renderPatientsTable();
      renderAppointmentsTable();
      populatePatientDropdowns();
      updateDashboardStats();
      renderUpcomingList();
      showToast('Offline patient record removed.', 'success');
      return;
    }

    if (!State.isOnline || !db) {
      showToast('Cannot delete production records while offline.', 'warning');
      return;
    }
    try {
      await dbDelete('patients', id);
      State.patients = State.patients.filter(p => p.id !== id);
      State.appointments = State.appointments.filter(a => a.patient_id !== id);
      renderPatientsTable();
      renderAppointmentsTable();
      populatePatientDropdowns();
      updateDashboardStats();
      renderUpcomingList();
      showToast('Patient record deleted.', 'success');
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    }
  });
}

/* ═══════════════════════════════════════════════════════════
   APPOINTMENT SCHEDULING (CRUD)
═══════════════════════════════════════════════════════════ */
async function handleApptSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const data = getFormData(form);

  if (!validateApptForm(data)) return;

  setButtonLoading('save-appt-btn', true);

  const payload = {
    patient_id:       data.patient_id,
    appointment_date: data.appointment_date,
    appointment_time: data.appointment_time,
    status:           data.status || 'Pending',
    notes:            data.notes.trim() || null
  };

  // Offline fallback implementation
  if (!State.isOnline || !db) {
    const parentPatient = State.patients.find(p => p.id === data.patient_id);
    const offlineRecord = {
      ...payload,
      id: `offline_${Date.now()}`,
      created_at: new Date().toISOString(),
      patients: parentPatient ? { full_name: parentPatient.full_name, phone: parentPatient.phone } : null
    };
    State.appointments.push(offlineRecord);
    enqueueOffline('insert', 'appointments', payload);
    
    renderAppointmentsTable();
    renderUpcomingList();
    updateDashboardStats();
    
    showToast('Appointment saved locally (Offline).', 'warning');
    form.reset();
    closeFormCard('appt-form-card');
    setButtonLoading('save-appt-btn', false);
    return;
  }

  try {
    const result = await dbInsert('appointments', payload);
    const parentPatient = State.patients.find(p => p.id === payload.patient_id);
    result.patients = parentPatient ? { full_name: parentPatient.full_name, phone: parentPatient.phone } : null;
    
    State.appointments.push(result);
    State.appointments.sort((a, b) => 
      new Date(`${a.appointment_date}T${a.appointment_time}`) - new Date(`${b.appointment_date}T${b.appointment_time}`)
    );
    
    renderAppointmentsTable();
    renderUpcomingList();
    updateDashboardStats();
    showToast('Appointment booked successfully.', 'success');
    form.reset();
    closeFormCard('appt-form-card');
    renderDashboard();
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  } finally {
    setButtonLoading('save-appt-btn', false);
  }
}

async function updateApptStatus(id, newStatus) {
  if (String(id).startsWith('offline_')) {
    const appt = State.appointments.find(a => a.id === id);
    if (appt) appt.status = newStatus;
    
    State.offlineQueue.forEach(item => {
      if (item.table === 'appointments' && item.type === 'insert' && 
          item.payload.appointment_date === appt.appointment_date && 
          item.payload.appointment_time === appt.appointment_time) {
        item.payload.status = newStatus;
      }
    });
    saveOfflineQueue();
    renderAppointmentsTable();
    renderUpcomingList();
    updateDashboardStats();
    showToast(`Offline appointment status marked as "${newStatus}".`, 'success');
    return;
  }

  if (!State.isOnline || !db) {
    showToast('Cannot change remote status states while offline.', 'warning');
    return;
  }
  try {
    await dbUpdate('appointments', id, { status: newStatus });
    const appt = State.appointments.find(a => a.id === id);
    if (appt) appt.status = newStatus;
    renderAppointmentsTable();
    renderUpcomingList();
    updateDashboardStats();
    showToast(`Status updated to "${newStatus}".`, 'success');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

async function deleteAppointment(id) {
  confirmAction('Delete Appointment', 'Remove this appointment permanently?', async () => {
    if (String(id).startsWith('offline_')) {
      const appt = State.appointments.find(a => a.id === id);
      State.appointments = State.appointments.filter(a => a.id !== id);
      State.offlineQueue = State.offlineQueue.filter(item => 
        !(item.table === 'appointments' && item.payload.appointment_date === appt.appointment_date && item.payload.appointment_time === appt.appointment_time)
      );
      saveOfflineQueue();
      updateSyncBtn();
      renderAppointmentsTable();
      renderUpcomingList();
      updateDashboardStats();
      showToast('Offline appointment request canceled.', 'success');
      return;
    }

    if (!State.isOnline || !db) {
      showToast('Cannot delete production entries while offline.', 'warning');
      return;
    }
    try {
      await dbDelete('appointments', id);
      State.appointments = State.appointments.filter(a => a.id !== id);
      renderAppointmentsTable();
      renderUpcomingList();
      updateDashboardStats();
      showToast('Appointment deleted.', 'success');
    } catch (err) {
      showToast(`Error: ${err.message}`, 'error');
    }
  });
}

/* ═══════════════════════════════════════════════════════════
   BILLING MODULE (LocalStorage Driven)
═══════════════════════════════════════════════════════════ */
function loadInvoices() {
  try {
    State.invoices = JSON.parse(localStorage.getItem(LS_INVOICE_KEY) || '[]');
  } catch (e) {
    State.invoices = [];
  }
}

function saveInvoices() {
  localStorage.setItem(LS_INVOICE_KEY, JSON.stringify(State.invoices));
}

function handleInvoiceSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const data = getFormData(form);

  if (!data.patient_id) { showToast('Please select a patient.', 'warning'); return; }
  if (!data.service.trim()) { showToast('Service description is required.', 'warning'); return; }
  if (!data.amount || isNaN(parseFloat(data.amount))) { showToast('Enter a valid amount.', 'warning'); return; }

  const targetPatient = State.patients.find(p => p.id === data.patient_id);

  const invoice = {
    id:             `INV-${Date.now()}`,
    patient_id:     data.patient_id,
    patient_name:   targetPatient ? targetPatient.full_name : 'Unknown Patient',
    service:        data.service.trim(),
    amount:         parseFloat(data.amount).toFixed(2),
    payment_status: data.payment_status || 'Unpaid',
    notes:          data.notes.trim() || null,
    created_at:     new Date().toISOString()
  };

  State.invoices.unshift(invoice);
  saveInvoices();
  renderBillingTable();
  updateBillingRecordCount();
  showToast('Invoice generated successfully.', 'success');
  form.reset();
  closeFormCard('invoice-form-card');
}

function deleteInvoice(id) {
  confirmAction('Delete Invoice', 'Remove this billing entry permanently?', () => {
    State.invoices = State.invoices.filter(inv => inv.id !== id);
    saveInvoices();
    renderBillingTable();
    updateBillingRecordCount();
    showToast('Invoice deleted.', 'success');
  });
}

async function updateInvoiceStatus(id, newStatus) {
  const invoice = State.invoices.find(i => i.id === id);
  if (invoice) {
    invoice.payment_status = newStatus;
    saveInvoices();
    renderBillingTable();
    showToast(`Invoice marked as "${newStatus}".`, 'success');
  }
}

/* ═══════════════════════════════════════════════════════════
   INTERFACE RENDER: DASHBOARD CARD METRICS & OVERVIEWS
═══════════════════════════════════════════════════════════ */
function renderDashboard() {
  updateDashboardStats();
  renderUpcomingList();
}

function updateDashboardStats() {
  const currentLang = State.currentLang || 'en';
  const dict = Translations[currentLang];
  const todayStr = new Date().toISOString().split('T')[0];

  const totalPatients     = State.patients.length;
  const todayAppointments = State.appointments.filter(a => a.appointment_date === todayStr).length;
  const pendingCount      = State.appointments.filter(a => a.status === 'Pending').length;
  const completedToday    = State.appointments.filter(a => a.appointment_date === todayStr && a.status === 'Completed').length;

  setEl('stat-total-patients',  totalPatients);
  setEl('stat-today-appts',     todayAppointments);
  setEl('stat-pending',         pendingCount);
  setEl('stat-completed',       completedToday);

  // Update navigation badges dynamically
  setNavBadge('badge-patients', totalPatients > 0 ? totalPatients : '');
  setNavBadge('badge-appointments', pendingCount > 0 ? pendingCount : '');
}

function renderUpcomingList() {
  const container = document.getElementById('upcoming-list');
  if (!container) return;

  const todayStr = new Date().toISOString().split('T')[0];
  
  const upcoming = State.appointments
    .filter(a => a.appointment_date >= todayStr && a.status !== 'Cancelled' && a.status !== 'Completed')
    .sort((a, b) => {
      const dateA = new Date(`${a.appointment_date}T${a.appointment_time}`);
      const dateB = new Date(`${b.appointment_date}T${b.appointment_time}`);
      return dateA - dateB;
    })
    .slice(0, 6);

  if (upcoming.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="4" width="18" height="18" rx="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        <p>No upcoming appointments scheduled.</p>
      </div>`;
    return;
  }

  container.innerHTML = upcoming.map(appt => {
    const patientName = appt.patients ? appt.patients.full_name : 'Unknown Patient';
    const dateFormatted = formatDate(appt.appointment_date);
    const timeFormatted = formatTime(appt.appointment_time);
    return `
      <div class="upcoming-item">
        <div class="upcoming-time-col">
          <span class="upcoming-time">${timeFormatted}</span>
          <span class="upcoming-date-label">${dateFormatted}</span>
        </div>
        <div class="upcoming-info">
          <div class="upcoming-name">${escHtml(patientName)}</div>
          <div class="upcoming-meta">${statusBadge(appt.status)}</div>
        </div>
      </div>`;
  }).join('');
}

/* ═══════════════════════════════════════════════════════════
   INTERFACE RENDER: PATIENTS SYSTEM TABLE
═══════════════════════════════════════════════════════════ */
function renderPatientsTable(filterText = '') {
  const tbody = document.getElementById('patients-tbody');
  if (!tbody) return;

  let records = [...State.patients];

  // Apply filtering matching inputs
  if (filterText.trim()) {
    const query = filterText.toLowerCase();
    records = records.filter(p => 
      p.full_name.toLowerCase().includes(query) || (p.phone && p.phone.toLowerCase().includes(query))
    );
  }

  // Handle column sorting attributes
  const { col, dir } = State.sortPatients;
  records.sort((a, b) => {
    let valA = (a[col] ?? '').toString().toLowerCase();
    let valB = (b[col] ?? '').toString().toLowerCase();
    if (col === 'age') {
      return dir === 'asc' ? (a.age - b.age) : (b.age - a.age);
    }
    return dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
  });

  // Track counts
  document.getElementById('patient-record-count').textContent = `${records.length} record${records.length !== 1 ? 's' : ''}`;

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr class="table-empty-row">
        <td colspan="7">
          <div class="empty-state">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
            </svg>
            <p>No patient records match the lookup filter.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = records.map(p => `
    <tr data-id="${p.id}">
      <td>
        <span class="cell-name">
          ${escHtml(p.full_name)}
          ${String(p.id).startsWith('offline_') ? '<small style="color:var(--amber-600);font-weight:500;margin-left:4px;">(Offline)</small>' : ''}
        </span>
      </td>
      <td><span class="cell-mono">${escHtml(p.phone || '—')}</span></td>
      <td>${p.age ?? '—'}</td>
      <td>${p.gender ? genderBadge(p.gender) : '—'}</td>
      <td><span class="cell-history" title="${escHtml(p.medical_history || '')}">${escHtml(p.medical_history || '—')}</span></td>
      <td><span class="cell-mono">${formatDate(p.created_at)}</span></td>
      <td>
        <div class="td-actions">
          <button class="btn btn-icon delete" title="Delete patient" onclick="deletePatient('${p.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
              <path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
            </svg>
          </button>
        </div>
      </td>
    </tr>`).join('');
}

/* ═══════════════════════════════════════════════════════════
   INTERFACE RENDER: APPOINTMENTS SYSTEM TABLE
═══════════════════════════════════════════════════════════ */
function renderAppointmentsTable() {
  const tbody = document.getElementById('appointments-tbody');
  if (!tbody) return;

  let records = [...State.appointments];

  // Apply quick action chips filter values
  if (State.apptFilter !== 'all') {
    records = records.filter(a => a.status === State.apptFilter);
  }

  // Handle system column headers sort definitions
  const { col, dir } = State.sortAppts;
  records.sort((a, b) => {
    let valA = col === 'full_name' ? (a.patients?.full_name || '') : (a[col] ?? '');
    let valB = col === 'full_name' ? (b.patients?.full_name || '') : (b[col] ?? '');
    valA = valA.toString().toLowerCase();
    valB = valB.toString().toLowerCase();
    return dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
  });

  document.getElementById('appt-record-count').textContent = `${records.length} record${records.length !== 1 ? 's' : ''}`;

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr class="table-empty-row">
        <td colspan="6">
          <div class="empty-state">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="3" y="4" width="18" height="18" rx="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <p>No active appointments match this tracking queue context.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = records.map(a => {
    const patientName = a.patients ? escHtml(a.patients.full_name) : '<em>Unknown Patient</em>';
    const states = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
    const options = states.map(s => `<option value="${s}" ${a.status === s ? 'selected' : ''}>${s}</option>`).join('');

    return `
      <tr data-id="${a.id}">
        <td>
          <span class="cell-name">
            ${patientName}
            ${String(a.id).startsWith('offline_') ? '<small style="color:var(--amber-600);font-weight:500;margin-left:4px;">(Offline)</small>' : ''}
          </span>
        </td>
        <td><span class="cell-mono">${formatDate(a.appointment_date)}</span></td>
        <td><span class="cell-mono">${formatTime(a.appointment_time)}</span></td>
        <td>
          <select class="appt-status-select" data-id="${a.id}" aria-label="Change appointment status">
            ${options}
          </select>
        </td>
        <td><span class="cell-history" title="${escHtml(a.notes || '')}">${escHtml(a.notes || '—')}</span></td>
        <td>
          <div class="td-actions">
            <button class="btn btn-icon delete" title="Cancel appointment" onclick="deleteAppointment('${a.id}')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
                <path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  // Re-bind change triggers to dynamic status selector components
  document.querySelectorAll('.appt-status-select').forEach(select => {
    select.addEventListener('change', e => {
      updateApptStatus(e.target.dataset.id, e.target.value);
    });
  });

  styleApptStatusSelects();
}

function styleApptStatusSelects() {
  document.querySelectorAll('.appt-status-select').forEach(select => {
    select.style.cssText = `
      padding: 4px 28px 4px 10px;
      border-radius: 99px;
      font-size: 0.74rem;
      font-weight: 600;
      border: 1.5px solid transparent;
      outline: none;
      cursor: pointer;
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 8px center;
    `;
    
    const colors = {
      Pending:   { bg: '#fffbeb', color: '#92400e', border: '#fde68a' },
      Confirmed: { bg: '#eff6ff', color: '#1e40af', border: '#bfdbfe' },
      Completed: { bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
      Cancelled: { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' }
    };
    
    const scheme = colors[select.value] || colors['Pending'];
    select.style.background = `${scheme.bg} url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 8px center`;
    select.style.color       = scheme.color;
    select.style.borderColor = scheme.border;
  });
}

/* ═══════════════════════════════════════════════════════════
   INTERFACE RENDER: BILLING INVOICES TABLE
═══════════════════════════════════════════════════════════ */
function renderBillingTable() {
  const tbody = document.getElementById('billing-tbody');
  if (!tbody) return;

  if (State.invoices.length === 0) {
    tbody.innerHTML = `
      <tr class="table-empty-row">
        <td colspan="7">
          <div class="empty-state">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>
            </svg>
            <p data-i18n=\"emptyBillingState\">No invoices yet. Create your first invoice above.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = State.invoices.map(inv => `
    <tr data-id="${inv.id}">
      <td><span class="cell-mono" style="font-size:0.78rem;">${escHtml(inv.id)}</span></td>
      <td><span class="cell-name">${escHtml(inv.patient_name)}</span></td>
      <td>${escHtml(inv.service)}</td>
      <td><strong style="font-family:var(--font-mono); font-weight:600;">ETB ${escHtml(inv.amount)}</strong></td>
      <td>${statusBadge(inv.payment_status)}</td>
      <td><span class="cell-mono">${formatDate(inv.created_at)}</span></td>
      <td>
        <div class="td-actions">
          <select class="inv-status-select" data-id="${inv.id}" aria-label="Update invoice status"
            style="font-size:0.78rem; padding:4px 8px; border-radius:6px; border:1px solid var(--gray-200); background:var(--white); color:var(--gray-700); cursor:pointer;">
            <option value="Unpaid"  ${inv.payment_status === 'Unpaid'  ? 'selected' : ''}>Unpaid</option>
            <option value="Paid"    ${inv.payment_status === 'Paid'    ? 'selected' : ''}>Paid</option>
            <option value="Partial" ${inv.payment_status === 'Partial' ? 'selected' : ''}>Partial</option>
          </select>
          <button class="btn btn-icon delete" title="Delete invoice" onclick="deleteInvoice('${inv.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
              <path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
            </svg>
          </button>
        </div>
      </td>
    </tr>`).join('');

  document.querySelectorAll('.inv-status-select').forEach(select => {
    select.addEventListener('change', e => {
      updateInvoiceStatus(e.target.dataset.id, e.target.value);
    });
  });
}

function updateBillingRecordCount() {
  const el = document.getElementById('billing-record-count');
  if (el) el.textContent = `${State.invoices.length} invoice${State.invoices.length !== 1 ? 's' : ''}`;
}

/* ═══════════════════════════════════════════════════════════
   FORM DROP-DOWN MANAGEMENT HELPERS
═══════════════════════════════════════════════════════════ */
function populatePatientDropdowns() {
  const selectors = ['a-patient', 'inv-patient'];
  selectors.forEach(id => {
    const dropdown = document.getElementById(id);
    if (!dropdown) return;

    const savedSelection = dropdown.value;
    dropdown.innerHTML = '<option value="" data-i18n="optChoosePatient">Select patient…</option>';

    State.patients
      .sort((a, b) => a.full_name.localeCompare(b.full_name))
      .forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        const offlineIndicator = String(p.id).startsWith('offline_') ? ' (Offline)' : '';
        option.textContent = `${p.full_name}${offlineIndicator} ${p.phone ? ' · ' + p.phone : ''}`;
        dropdown.appendChild(option);
      });

    if (savedSelection) dropdown.value = savedSelection;
  });
}

/* ═══════════════════════════════════════════════════════════
   UI INPUT VALIDATION ARCHITECTURE
═══════════════════════════════════════════════════════════ */
function validatePatientForm(data) {
  clearErrors();
  let isValid = true;

  if (!data.full_name.trim()) { setError('err-p-name', 'Full name is required.'); setInputError('p-name'); isValid = false; }
  if (!data.phone.trim()) { setError('err-p-phone', 'Phone number is required.'); setInputError('p-phone'); isValid = false; }
  if (!data.age || parseInt(data.age) < 0 || parseInt(data.age) > 120) { setError('err-p-age', 'Enter a valid age (0–120).'); setInputError('p-age'); isValid = false; }
  if (!data.gender) { setError('err-p-gender', 'Please select a gender configuration.'); setInputError('p-gender'); isValid = false; }

  return isValid;
}

function validateApptForm(data) {
  clearErrors();
  let isValid = true;

  if (!data.patient_id) { setError('err-a-patient', 'Please select a patient.'); setInputError('a-patient'); isValid = false; }
  if (!data.appointment_date) { setError('err-a-date', 'Appointment date is required.'); setInputError('a-date'); isValid = false; }
  if (!data.appointment_time) { setError('err-a-time', 'Appointment time is required.'); setInputError('a-time'); isValid = false; }

  return isValid;
}

function clearErrors() {
  document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
  document.querySelectorAll('.form-input.error, .form-select.error').forEach(el => el.classList.remove('error'));
}

function setError(id, msg) {
  const el = document.getElementById(id);
  if (el) el.textContent = msg;
}

function setInputError(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('error');
}

/* ═══════════════════════════════════════════════════════════
   ROUTING & SINGLE PAGE APPLICATION NAVIGATION ENGINE
═══════════════════════════════════════════════════════════ */
function navigateTo(pageId, contextualAction = null) {
  // Toggle visibility grids matching pages
  document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
  const activeTarget = document.getElementById(`page-${pageId}`);
  if (activeTarget) activeTarget.classList.add('active');

  // Track active visual markers throughout sidebars
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.page === pageId);
  });

  State.currentPage = pageId;
  updateUIStrings();
  closeMobileSidebar();

  // Route sub-action panel triggers
  if (contextualAction === 'new-patient') {
    openFormCard('patient-form-card');
  } else if (contextualAction === 'new-appointment') {
    openFormCard('appt-form-card');
  } else if (contextualAction === 'new-invoice') {
    openFormCard('invoice-form-card');
  }




   else if (contextualAction === 'new-invoice') {
    openFormCard('invoice-form-card');
  }

  // ← ADD THIS RIGHT HERE, after the closing brace above
  if (pageId === 'pharmacy') {
    if (typeof window.PharmacyInventory !== 'undefined') {
      PharmacyInventory.init();
    }
  }




  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ═══════════════════════════════════════════════════════════
   FORM MODAL EXPANSIONS
═══════════════════════════════════════════════════════════ */
function openFormCard(id) {
  const card = document.getElementById(id);
  if (card) {
    card.classList.add('open');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function closeFormCard(id) {
  const card = document.getElementById(id);
  if (card) card.classList.remove('open');
}

/* ═══════════════════════════════════════════════════════════
   TOAST NOTIFICATION COMPONENT
═══════════════════════════════════════════════════════════ */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const glyphs = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
  const alertNode = document.createElement('div');
  alertNode.className = `toast ${type}`;
  alertNode.innerHTML = `
    <span class="toast-icon">${glyphs[type] || glyphs.info}</span>
    <span class="toast-msg">${escHtml(message)}</span>
  `;

  container.appendChild(alertNode);

  const cleanup = () => {
    alertNode.classList.add('removing');
    alertNode.addEventListener('animationend', () => alertNode.remove(), { once: true });
  };

  const runtimeBoundary = setTimeout(cleanup, 4000);

  alertNode.addEventListener('click', () => {
    clearTimeout(runtimeBoundary);
    cleanup();
  });
}

/* ═══════════════════════════════════════════════════════════
   DELETION CONFIRMATION INTERFACE MODAL
═══════════════════════════════════════════════════════════ */
let _pendingConfirm = null;

function confirmAction(title, body, onConfirmCallback) {
  setEl('modal-title', title);
  setEl('modal-body', body);
  _pendingConfirm = onConfirmCallback;
  document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('confirm-modal').classList.add('hidden');
  _pendingConfirm = null;
}

/* ═══════════════════════════════════════════════════════════
   RESPONSIVE LAYOUT MOBILE SIDEBARS
═══════════════════════════════════════════════════════════ */
function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('active');
}

/* ═══════════════════════════════════════════════════════════
   BUTTON LOADING ANIMATION SPINNERS
═══════════════════════════════════════════════════════════ */
function setButtonLoading(elementId, isLoading) {
  const button = document.getElementById(elementId);
  if (!button) return;
  const standardLabel = button.querySelector('.btn-label');
  const loaderSpinner = button.querySelector('.btn-spinner');

  button.disabled = isLoading;
  if (standardLabel) standardLabel.classList.toggle('hidden', isLoading);
  if (loaderSpinner)  loaderSpinner.classList.toggle('hidden', !isLoading);
}

/* ═══════════════════════════════════════════════════════════
   GLOBAL LOOKUP BAR PIPELINES
═══════════════════════════════════════════════════════════ */
function handleGlobalSearch(searchText) {
  if (!searchText.trim()) return;
  navigateTo('patients');
  const inlineSearchField = document.getElementById('patient-search');
  if (inlineSearchField) {
    inlineSearchField.value = searchText;
    renderPatientsTable(searchText);
  }
}

/* ═══════════════════════════════════════════════════════════
   UTILITY & DATA STRUCTURING TRANSFORMATION EXTENSIONS
═══════════════════════════════════════════════════════════ */
function getFormData(formElement) {
  const dataObject = new FormData(formElement);
  const dataJson = {};
  dataObject.forEach((val, key) => {
    dataJson[key] = val;
  });
  return dataJson;
}

function setEl(id, text) {
  const target = document.getElementById(id);
  if (target) target.textContent = text;
}

function setNavBadge(id, counterValue) {
  const badgeElement = document.getElementById(id);
  if (!badgeElement) return;
  badgeElement.textContent = counterValue;
  badgeElement.style.display = counterValue ? 'block' : 'none';
}

function escHtml(unsafeString) {
  if (!unsafeString) return '';
  return String(unsafeString)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(isoDateTimeString) {
  if (!isoDateTimeString) return '—';
  try {
    const parsingToken = isoDateTimeString.includes('T') ? isoDateTimeString : isoDateTimeString + 'T00:00:00';
    const d = new Date(parsingToken);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch (e) {
    return isoDateTimeString;
  }
}

function formatTime(raw24HourTimeString) {
  if (!raw24HourTimeString) return '—';
  try {
    const [hours, minutes] = raw24HourTimeString.split(':');
    const numericHours = parseInt(hours);
    const suffix = numericHours >= 12 ? 'PM' : 'AM';
    const computed12HourFormat = numericHours % 12 || 12;
    return `${computed12HourFormat}:${minutes} ${suffix}`;
  } catch (e) {
    return raw24HourTimeString;
  }
}

function statusBadge(statusString) {
  if (!statusString) return '';
  return `<span class="badge badge-${statusString.toLowerCase()}">${escHtml(statusString)}</span>`;
}

function genderBadge(genderString) {
  const palette = {
    Male:                  { bg: '#eff6ff', text: '#1e40af' },
    Female:                { bg: '#fdf2f8', text: '#9d174d' },
    Other:                 { bg: '#f0fdf4', text: '#14532d' },
    'Prefer not to say':   { bg: '#f8fafc', text: '#475569' }
  };
  const design = palette[genderString] || palette['Other'];
  return `<span style="background:${design.bg}; color:${design.text}; padding:2px 9px; border-radius:99px; font-size:0.74rem; font-weight:600;">${escHtml(genderString)}</span>`;
}

/* ═══════════════════════════════════════════════════════════
   CORE RUNTIME ORCHESTRATOR INITIALIZER
═══════════════════════════════════════════════════════════ */
async function init() {

  // ── AUTH: build client early so auth.js can use it ──────────
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.db = db;  // expose globally for auth.js

  const isAuthenticated = await AuthController.init();
  if (!isAuthenticated) {
    // Auth gate: expose postAuthInit so the login success
    // callback can resume the app after sign-in
    window.postAuthInit = async () => {
      initTheme();
      updateUIStrings();
      loadOfflineQueue();
      loadInvoices();
      updateSyncBtn();
      renderBillingTable();
      setDbStatus('connecting');
      const ok = await db.from('patients').select('id').limit(1)
        .then(r => { if (!r.error) { setDbStatus('connected'); return true; } throw r.error; })
        .catch(() => { setDbStatus('disconnected'); return false; });
      if (ok) await fetchAll();
    };
    return;
  }

  // ── Already authenticated — run full init ───────────────────
  State.currentLang = localStorage.getItem('cms_lang') || 'en';
  initTheme();
  // ... rest of your existing init() code unchanged from here ...





  // 1. Initialize states, theme attributes, and languages right away
  State.currentLang = localStorage.getItem('cms_lang') || 'en';
  initTheme();
  updateUIStrings();
  
  // Set correct label text matching the active state language configuration
  const langBtn = document.getElementById('langToggle');
  if (langBtn) {
    langBtn.textContent = State.currentLang === 'en' ? '🇪🇹 አማርኛ' : '🇬🇧 English';
  }

  // 2. Bind layout click listener events to the exact IDs present in your HTML file
  document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);
  document.getElementById('langToggle')?.addEventListener('click', handleLanguageToggleClick);

  // Set header calendar panel text
  const calendarHeaderEl = document.getElementById('header-date');
  if (calendarHeaderEl) {
    calendarHeaderEl.textContent = new Date().toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  // Enforce today's default input parameters inside forms calendar selector
  const defaultDateInput = document.getElementById('a-date');
  if (defaultDateInput) defaultDateInput.valueAsDate = new Date();

  // Load systemic cache states
  loadOfflineQueue();
  loadInvoices();
  updateSyncBtn();
  renderBillingTable();
  updateBillingRecordCount();

  // Connect to live production database instance
  const isConnectedToSupabase = await initSupabase();
  if (isConnectedToSupabase) {
    await fetchAll();
  } else {
    showToast('Running in offline mode. Data is read-only until connected.', 'warning');
    renderPatientsTable();
    renderAppointmentsTable();
    renderBillingTable();
    updateDashboardStats();
    renderUpcomingList();
  }

  // ─── SPA ROUTING NAVIGATION SYSTEM INTERFACE LISTENERS ─────
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(link.dataset.page);
    });
  });

  document.querySelectorAll('.panel-link[data-page]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(link.dataset.page);
    });
  });

  document.querySelectorAll('.quick-action-btn[data-page]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.page, btn.dataset.action || null);
    });
  });

  document.getElementById('qa-refresh')?.addEventListener('click', async () => {
    if (!State.isOnline || !db) { showToast('Cannot refresh while offline.', 'warning'); return; }
    showToast('Refreshing data queues…', 'info');
    await fetchAll();
  });

  // ─── EXPANSION CARDS OVERLAYS POPUPS ───────────────────────
  document.getElementById('toggle-patient-form-btn')?.addEventListener('click', () => {
    const card = document.getElementById('patient-form-card');
    if (card.classList.contains('open')) closeFormCard('patient-form-card');
    else openFormCard('patient-form-card');
  });
  document.getElementById('cancel-patient-btn')?.addEventListener('click', () => {
    closeFormCard('patient-form-card');
    document.getElementById('patient-form').reset();
    clearErrors();
  });

  document.getElementById('toggle-appt-form-btn')?.addEventListener('click', () => {
    const card = document.getElementById('appt-form-card');
    if (card.classList.contains('open')) closeFormCard('appt-form-card');
    else openFormCard('appt-form-card');
  });
  document.getElementById('cancel-appt-btn')?.addEventListener('click', () => {
    closeFormCard('appt-form-card');
    document.getElementById('appt-form').reset();
    clearErrors();
  });

  document.getElementById('create-invoice-btn')?.addEventListener('click', () => {
    const card = document.getElementById('invoice-form-card');
    if (card.classList.contains('open')) closeFormCard('invoice-form-card');
    else openFormCard('invoice-form-card');
  });
  document.getElementById('cancel-invoice-btn')?.addEventListener('click', () => {
    closeFormCard('invoice-form-card');
    document.getElementById('invoice-form').reset();
  });

  // ─── FORM CRUD HANDLERS SUBMISSIONS ────────────────────────
  document.getElementById('patient-form')?.addEventListener('submit', handlePatientSubmit);
  document.getElementById('appt-form')?.addEventListener('submit', handleApptSubmit);
  document.getElementById('invoice-form')?.addEventListener('submit', handleInvoiceSubmit);

  // ─── INLINE REALTIME DATA LOOKUPS INTERFACE LISTENERS ──────
  document.getElementById('patient-search')?.addEventListener('input', e => {
    renderPatientsTable(e.target.value);
  });

  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      State.apptFilter = chip.dataset.filter;
      renderAppointmentsTable();
    });
  });

  // ─── COLUMN TABLES SYSTEM MANUAL SORTING LISTENER CLUSTERS ──
  document.querySelectorAll('#patients-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (State.sortPatients.col === col) {
        State.sortPatients.dir = State.sortPatients.dir === 'asc' ? 'desc' : 'asc';
      } else {
        State.sortPatients = { col, dir: 'asc' };
      }
      renderPatientsTable(document.getElementById('patient-search')?.value || '');
    });
  });

  document.querySelectorAll('#appointments-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (State.sortAppts.col === col) {
        State.sortAppts.dir = State.sortAppts.dir === 'asc' ? 'desc' : 'asc';
      } else {
        State.sortAppts = { col, dir: 'asc' };
      }
      renderAppointmentsTable();
    });
  });

  // ─── TOP GLOBAL INPUT LOOKUPS SEARCH BAR PIPELINES ─────────
  const globalSearchBarInput = document.getElementById('global-search');
  let debouncerTimerToken;
  globalSearchBarInput?.addEventListener('input', e => {
    clearTimeout(debouncerTimerToken);
    debouncerTimerToken = setTimeout(() => handleGlobalSearch(e.target.value), 300);
  });
  globalSearchBarInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleGlobalSearch(e.target.value);
  });

  // ─── CONFIRMATION INTERFACE MODAL LISTENERS ────────────────
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-confirm-btn')?.addEventListener('click', () => {
    if (_pendingConfirm) _pendingConfirm();
    closeModal();
  });
  document.getElementById('confirm-modal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });

  // ─── MOBILE LAYOUT COMPONENT ACTIONS RESPONSIVE TRIGGERS ──
  document.getElementById('hamburger-btn')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-overlay').classList.toggle('active');
  });
  document.getElementById('sidebar-overlay')?.addEventListener('click', closeMobileSidebar);

  // ─── NETWORK STATUS CHANGES DISPATCH EVENT BINDINGS ────────
  document.getElementById('sync-now-btn')?.addEventListener('click', syncOfflineQueue);

  window.addEventListener('online', () => {
    State.isOnline = true;
    document.getElementById('offline-banner').classList.add('hidden');
    showToast('Network link connection re-established! Syncing live cache queues…', 'success');
    updateSyncBtn();
    syncOfflineQueue();
    initSupabase().then(ok => ok && fetchAll());
  });
  
  window.addEventListener('offline', () => {
    State.isOnline = false;
    document.getElementById('offline-banner').classList.remove('hidden');
    updateSyncBtn();
    showToast('Your system link connection dropped. Changes will be cached locally.', 'warning');
  });

  // Check initial state criteria
  if (!navigator.onLine) {
    document.getElementById('offline-banner').classList.remove('hidden');
  }

  // Global window keyboard listener actions escape tracking
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeFormCard('patient-form-card');
      closeFormCard('appt-form-card');
      closeFormCard('invoice-form-card');
      closeModal();
      closeMobileSidebar();
    }
  });

  // Translate labels completely after initialization finishes
  updateUIStrings();
}

// Ensure init execution operates only after DOM definitions load completely
document.addEventListener('DOMContentLoaded', init);

/* ═══════════════════════════════════════════════════════════════════
   SUPABASE BACKEND PRODUCTION SCHEMA INITIALIZATION SCRIPTS (SQL)
   
   Execute this clean relational setup directly inside your Supabase 
   SQL Editor dashboard instance to deploy matching entities.

-- 1. PATIENTS TABLE
CREATE TABLE IF NOT EXISTS public.patients (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name        TEXT NOT NULL,
  phone            TEXT NOT NULL,
  age              INTEGER NOT NULL CHECK (age >= 0 AND age <= 120),
  gender           TEXT NOT NULL CHECK (gender IN ('Male','Female','Other','Prefer not to say')),
  medical_history  TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. APPOINTMENTS TABLE
CREATE TABLE IF NOT EXISTS public.appointments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id        UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  appointment_date  DATE NOT NULL,
  appointment_time  TIME NOT NULL,
  status            TEXT NOT NULL DEFAULT 'Pending'
                    CHECK (status IN ('Pending','Confirmed','Completed','Cancelled')),
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id
  ON public.appointments(patient_id);

CREATE INDEX IF NOT EXISTS idx_appointments_date
  ON public.appointments(appointment_date);

-- 4. ROW LEVEL SECURITY (enable for production)
ALTER TABLE public.patients     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- For development/demo: allow all operations (replace with auth policies in production)
CREATE POLICY "Allow all" ON public.patients     FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON public.appointments FOR ALL USING (true) WITH CHECK (true);
═══════════════════════════════════════════════════════════════════ */
