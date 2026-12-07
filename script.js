/**
 * Jamila Bhavan-1 Gas Meter Management System — Web Application
 * Daily Account–inspired responsive banking portal (PC, Tablet & Mobile)
 * Single shared Firebase backend: gen-lang-client-0425904483
 * Named Firestore database: ai-studio-android-gasmeter-0005ebd2-00c8-44cb-be74-2744d2410367
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

// ==================================================
// 1. SINGLE SHARED FIREBASE BACKEND CONFIGURATION
// ==================================================
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBTA7f9ND894LipgBNNqQdEHOGXDQstN5Y",
  authDomain: "gen-lang-client-0425904483.firebaseapp.com",
  projectId: "gen-lang-client-0425904483",
  storageBucket: "gen-lang-client-0425904483.firebasestorage.app",
  messagingSenderId: "288429504074"
};

const FIRESTORE_DATABASE_ID = "ai-studio-android-gasmeter-0005ebd2-00c8-44cb-be74-2744d2410367";
const AUTHORIZED_ADMIN_EMAIL = "rejaul1722@gmail.com";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);

let db;
try {
  db = initializeFirestore(
    app,
    { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
    FIRESTORE_DATABASE_ID
  );
} catch (_) {
  db = getFirestore(app, FIRESTORE_DATABASE_ID);
}

setPersistence(auth, browserLocalPersistence).catch(() => {});

// ==================================================
// 2. CONSTANTS & APPLICATION STATE
// ==================================================
const FIXED_FLATS = [
  { flat: "A-2", meter: "261617108356" },
  { flat: "A-3", meter: "261617108354" },
  { flat: "A-4", meter: "261617108357" },
  { flat: "A-5", meter: "261617108352" },
  { flat: "A-6", meter: "261617108351" },
  { flat: "A-7", meter: "261617108350" },
  { flat: "A-8", meter: "261617108355" },

  { flat: "B-2", meter: "261617108343" },
  { flat: "B-4", meter: "261617108346" },
  { flat: "B-5", meter: "261617108348" },
  { flat: "B-6", meter: "261617108344" },
  { flat: "B-7", meter: "261617108345" },
  { flat: "B-8", meter: "261617108349" },

  { flat: "C-2", meter: "261617108360" },
  { flat: "C-3", meter: "261617108358" },
  { flat: "C-4", meter: "261617108361" },
  { flat: "C-5", meter: "261617108342" },
  { flat: "C-6", meter: "261617108359" },
  { flat: "C-7", meter: "261617108353" },
  { flat: "C-8", meter: "261617108347" },

  { flat: "D-1", meter: "261617108340" },
  { flat: "D-2", meter: "261617108335" },
  { flat: "D-3", meter: "261617108336" },
  { flat: "D-4", meter: "261617108338" },
  { flat: "D-5", meter: "261617108339" },
  { flat: "D-6", meter: "261617108334" },
  { flat: "D-7", meter: "261617108341" },
  { flat: "D-8", meter: "261617108337" }
];

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const PICKER_MONTHS = [
  "January 2026", "February 2026", "March 2026", "April 2026",
  "May 2026", "June 2026", "July 2026", "August 2026",
  "September 2026", "October 2026", "November 2026", "December 2026",
  "January 2027", "February 2027", "March 2027"
];

const ALLOWED_STATUSES = ["Active", "Paid", "Due", "Partial", "Overdue"];

const TAB_META = {
  dashboard: { title: "Dashboard", sub: "Jamila Bhavan-1 • Financial & Gas Consumption Overview" },
  flats: { title: "Flats & Meters", sub: "28 Fixed Flats • Blocks A, B, C, D & Billing History" },
  readings: { title: "Readings & Register", sub: "Monthly Meter Readings, Billing Calculation & A4 Register" },
  accounts: { title: "Accounts & Dues", sub: "Payment Collection, Paid/Unpaid Bills & Income/Expense" },
  reports: { title: "Reports & Settings", sub: "Monthly & Yearly Summaries, Rates, Backup & Admin Controls" }
};

let currentYear = 2026;
let currentMonthIndex = 8; // September 2026

let activeUser = null;
let isAdminUnlocked = true;
let activeTab = "dashboard";
let activeAccountsSubtab = "payments";
let activeFlatsBlock = "All";
let activeFlatsStatus = "All";
let activeRegisterFilter = "All";
let paymentScope = "month";
let selectedSummaryYear = 2026;

let syncState = { status: "syncing", message: "Connecting to Firebase..." };
let hasPendingCloudWrites = false;
let isRegisterExpanded = true;
let registerViewMode = window.innerWidth >= 900 ? "table" : "cards";
let entryModeIsNew = true;

// Duplicate-submit locks
let isSavingEntry = false;
let isSavingPayment = false;
let isSavingExpense = false;
let isSavingSettings = false;
let isRestoringJson = false;

// Cloud State Stores
let masterCustomersMap = {}; // key: UPPERCASE flat -> customer obj
let allMonthlyBills = [];
let allPayments = [];
let allExpenses = [];
let appSettings = {
  defaultGasRate: 290,
  defaultServiceCharge: 0,
  buildingName: "Jamila Bhavan-1",
  buildingAddress: "Model City, Mouchak, Kaliakair, Gazipur",
  collectorName: "Rezaul Haque"
};

let unsubCustomers = null;
let unsubBills = null;
let unsubPayments = null;
let unsubExpenses = null;
let unsubSettings = null;

// ==================================================
// 3. HELPER UTILITIES
// ==================================================
function getMonthString(mIdx = currentMonthIndex, yr = currentYear) {
  return `${MONTHS[mIdx]} ${yr}`;
}

function parseMonthOrder(monthStr) {
  const parts = String(monthStr || "").trim().split(/\s+/);
  if (parts.length !== 2) return 0;
  const mIdx = MONTHS.findIndex(m => m.toLowerCase() === parts[0].toLowerCase());
  const yr = parseInt(parts[1], 10);
  if (mIdx < 0 || !Number.isFinite(yr)) return 0;
  return yr * 12 + mIdx;
}

function round2(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function escapeHtml(raw) {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeClamp(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function normalizeStatus(raw) {
  const trimmed = String(raw || "").trim();
  return ALLOWED_STATUSES.find(s => s.toLowerCase() === trimmed.toLowerCase()) || "Active";
}

function toFirestoreDocId(raw) {
  const sanitized = String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  return (sanitized || "doc").slice(0, 128);
}

function formatMoney(num) {
  return Number(num || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatBdtShort(num) {
  return `৳${Math.round(Number(num || 0)).toLocaleString("en-US")}`;
}

function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { t.style.display = "none"; }, 3500);
}

function setSyncStatus(status, message) {
  syncState = { status, message };
  const dot = document.getElementById("adminChipDot");
  const text = document.getElementById("adminChipText");
  const banner = document.getElementById("adminSyncBox");
  const bannerText = document.getElementById("adminSyncStatusText");

  const effectiveStatus = !navigator.onLine ? "offline" : status;

  if (dot && text) {
    dot.className = "sync-dot " + (!isAdminUnlocked ? "locked" : effectiveStatus);
    if (!isAdminUnlocked) {
      text.textContent = "Locked (Read-Only)";
    } else if (!navigator.onLine) {
      text.textContent = hasPendingCloudWrites ? "Offline • Queued" : "Offline (Cached)";
    } else if (status === "synced") {
      text.textContent = "Saved • Synced";
    } else if (status === "syncing") {
      text.textContent = "Saving...";
    } else {
      text.textContent = "Sync Issue";
    }
  }
  if (banner && bannerText) {
    banner.className = "sync-status-banner " + effectiveStatus;
    bannerText.textContent = !navigator.onLine
      ? "Offline Mode — Changes are cached locally and will sync automatically when reconnected."
      : message;
  }
}

function requireAdminUnlocked() {
  if (!isAdminUnlocked) {
    showToast("Admin edits are locked (Read-Only). Unlock inside Admin controls.");
    openModal("adminModal");
    return false;
  }
  return true;
}

// ==================================================
// 4. FIRESTORE SERIALIZERS & FORMULA (EXACT PARITY)
// ==================================================
function computeBillFields(raw) {
  const previous = round2(safeClamp(raw.previous, 0, 100000000));
  const current = round2(safeClamp(raw.current, 0, 100000000));
  const explicitUnit = round2(safeClamp(raw.unit, 0, 10000000));
  const unit = explicitUnit > 0 ? explicitUnit : (current > previous ? round2(current - previous) : 0);
  const gasRate = round2(safeClamp(raw.gasRate > 0 ? raw.gasRate : 290, 0, 100000));
  const serviceCharge = round2(safeClamp(raw.serviceCharge, 0, 1000000));
  const previousDue = round2(safeClamp(raw.previousDue, 0, 10000000));
  const discount = round2(safeClamp(raw.discount, 0, 10000000));
  const lateFee = round2(safeClamp(raw.lateFee, 0, 10000000));
  const paid = round2(safeClamp(raw.paid, 0, 10000000));

  // Preserved formula: unit * gasRate + serviceCharge + previousDue + lateFee - discount
  const calculatedMonthBill = Math.max(0, round2(unit * gasRate + serviceCharge + previousDue + lateFee - discount));
  const rawBill = round2(safeClamp(raw.bill, 0, 10000000));
  const finalBill = (current > 0 || unit > 0) ? calculatedMonthBill : (rawBill > 0 ? rawBill : calculatedMonthBill);
  const finalDue = Math.max(0, round2(finalBill - paid));

  let status = normalizeStatus(raw.status);
  if (finalDue <= 0 && finalBill > 0) status = "Paid";
  else if (finalDue > 0 && paid > 0) status = "Partial";
  else if (finalDue > 0) status = "Due";

  return {
    flat: String(raw.flat || "").trim() || "A-2",
    meter: String(raw.meter || "").trim(),
    name: String(raw.name || "").trim(),
    mobile: String(raw.mobile || "").trim(),
    previous,
    current,
    unit: safeClamp(unit, 0, 10000000),
    gasRate,
    serviceCharge,
    previousDue,
    discount,
    lateFee,
    bill: safeClamp(finalBill, 0, 10000000),
    paid,
    due: safeClamp(finalDue, 0, 10000000),
    status: normalizeStatus(status),
    readingDate: String(raw.readingDate || "").trim().slice(0, 30),
    remarks: String(raw.remarks || "").trim().slice(0, 500)
  };
}

function buildCustomerCreateMap(uid, c) {
  const n = computeBillFields(c);
  return {
    userId: uid,
    flat: n.flat.slice(0, 20),
    meter: n.meter.slice(0, 40),
    name: n.name.slice(0, 100),
    mobile: n.mobile.slice(0, 30),
    previous: n.previous,
    current: n.current,
    unit: n.unit,
    gasRate: n.gasRate,
    serviceCharge: n.serviceCharge,
    previousDue: n.previousDue,
    discount: n.discount,
    lateFee: n.lateFee,
    bill: n.bill,
    paid: n.paid,
    due: n.due,
    status: n.status,
    readingDate: n.readingDate,
    remarks: n.remarks,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
}

function buildCustomerUpdateMap(c) {
  const n = computeBillFields(c);
  return {
    meter: n.meter.slice(0, 40),
    name: n.name.slice(0, 100),
    mobile: n.mobile.slice(0, 30),
    previous: n.previous,
    current: n.current,
    unit: n.unit,
    gasRate: n.gasRate,
    serviceCharge: n.serviceCharge,
    previousDue: n.previousDue,
    discount: n.discount,
    lateFee: n.lateFee,
    bill: n.bill,
    paid: n.paid,
    due: n.due,
    status: n.status,
    readingDate: n.readingDate,
    remarks: n.remarks,
    updatedAt: serverTimestamp()
  };
}

function buildMonthlyBillCreateMap(uid, b) {
  return {
    ...buildCustomerCreateMap(uid, b),
    billingMonth: (String(b.billingMonth || "").trim() || "September 2026").slice(0, 40)
  };
}

function buildMonthlyBillUpdateMap(b) {
  return buildCustomerUpdateMap(b);
}

function buildPaymentCreateMap(uid, p) {
  return {
    userId: uid,
    flat: (String(p.flat || "").trim() || "A-2").slice(0, 20),
    customer: (String(p.customer || "").trim() || "Customer").slice(0, 100),
    amount: round2(safeClamp(p.amount, 0.01, 10000000)),
    date: (String(p.date || "").trim() || new Date().toISOString().slice(0, 10)).slice(0, 30),
    billingMonth: String(p.billingMonth || "").trim().slice(0, 40),
    method: (String(p.method || "").trim() || "Cash").slice(0, 40),
    remarks: String(p.remarks || "").trim().slice(0, 500),
    clientTimestamp: Math.max(0, Number(p.clientTimestamp) || Date.now()),
    createdAt: serverTimestamp()
  };
}

function buildExpenseCreateMap(uid, exp) {
  return {
    userId: uid,
    title: (String(exp.title || "").trim() || "Expense").slice(0, 120),
    category: (String(exp.category || "").trim() || "Maintenance").slice(0, 50),
    amount: round2(safeClamp(exp.amount, 0.01, 10000000)),
    date: (String(exp.date || "").trim() || new Date().toISOString().slice(0, 10)).slice(0, 30),
    billingMonth: (String(exp.billingMonth || "").trim() || getMonthString()).slice(0, 40),
    remarks: String(exp.remarks || "").trim().slice(0, 500),
    clientTimestamp: Math.max(0, Number(exp.clientTimestamp) || Date.now()),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
}

function buildSettingsCreateMap(uid, s) {
  return {
    userId: uid,
    defaultGasRate: round2(safeClamp(s.defaultGasRate, 0, 100000)),
    defaultServiceCharge: round2(safeClamp(s.defaultServiceCharge, 0, 1000000)),
    buildingName: (String(s.buildingName || "Jamila Bhavan-1").trim() || "Jamila Bhavan-1").slice(0, 120),
    buildingAddress: String(s.buildingAddress || "Model City, Mouchak, Kaliakair, Gazipur").trim().slice(0, 200),
    collectorName: String(s.collectorName || "Rezaul Haque").trim().slice(0, 100),
    updatedAt: serverTimestamp()
  };
}

function buildSettingsUpdateMap(s) {
  return {
    defaultGasRate: round2(safeClamp(s.defaultGasRate, 0, 100000)),
    defaultServiceCharge: round2(safeClamp(s.defaultServiceCharge, 0, 1000000)),
    buildingName: (String(s.buildingName || "Jamila Bhavan-1").trim() || "Jamila Bhavan-1").slice(0, 120),
    buildingAddress: String(s.buildingAddress || "Model City, Mouchak, Kaliakair, Gazipur").trim().slice(0, 200),
    collectorName: String(s.collectorName || "Rezaul Haque").trim().slice(0, 100),
    updatedAt: serverTimestamp()
  };
}

/**
 * Stale-cache-safe upsert: queries server when online so existing docs
 * are never accidentally overwritten with setDoc (preserving createdAt).
 */
async function upsertDoc(docRef, createMap, updateMap) {
  let exists = false;
  if (navigator.onLine) {
    try {
      const srv = await getDocFromServer(docRef);
      exists = srv.exists();
    } catch (_) {
      try {
        const cacheSnap = await getDoc(docRef);
        exists = cacheSnap.exists();
      } catch (__) {
        exists = false;
      }
    }
  } else {
    try {
      const cacheSnap = await getDoc(docRef);
      exists = cacheSnap.exists();
    } catch (_) {
      exists = false;
    }
  }

  if (exists) {
    try {
      await updateDoc(docRef, updateMap);
    } catch (e) {
      if (e && e.code === "not-found") {
        await setDoc(docRef, createMap);
      } else {
        throw e;
      }
    }
  } else {
    try {
      await setDoc(docRef, createMap);
    } catch (e) {
      if (e && e.code === "permission-denied") {
        const srv = await getDocFromServer(docRef).catch(() => null);
        if (srv && srv.exists()) {
          await updateDoc(docRef, updateMap);
        } else {
          throw e;
        }
      } else {
        throw e;
      }
    }
  }
}

// ==================================================
// 5. ADMIN-ONLY AUTH & LIVE FIRESTORE LISTENERS
// ==================================================
function stopListeners() {
  if (unsubCustomers) { unsubCustomers(); unsubCustomers = null; }
  if (unsubBills) { unsubBills(); unsubBills = null; }
  if (unsubPayments) { unsubPayments(); unsubPayments = null; }
  if (unsubExpenses) { unsubExpenses(); unsubExpenses = null; }
  if (unsubSettings) { unsubSettings(); unsubSettings = null; }
}

function updateMetadataSyncBanner(snapshot) {
  if (!snapshot) return;
  hasPendingCloudWrites = Boolean(snapshot.metadata?.hasPendingWrites);
  if (hasPendingCloudWrites) {
    setSyncStatus("syncing", "Saving changes to Firebase...");
  } else if (syncState.status !== "error") {
    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
  }
}

function startListeners(uid) {
  stopListeners();
  setSyncStatus("syncing", "Connecting to Firebase Firestore...");

  const userDoc = doc(db, "users", uid);

  unsubCustomers = onSnapshot(
    collection(userDoc, "customers"),
    { includeMetadataChanges: true },
    (snapshot) => {
      const nextMap = {};
      snapshot.forEach(d => {
        const data = d.data();
        const flatKey = String(data.flat || d.id).trim().toUpperCase();
        nextMap[flatKey] = { ...data, flat: data.flat || d.id };
      });
      masterCustomersMap = nextMap;
      updateMetadataSyncBanner(snapshot);
      render();
    },
    (error) => {
      console.error("Customers snapshot error:", error);
      setSyncStatus("error", `Sync error: ${error.message}`);
    }
  );

  unsubBills = onSnapshot(
    collection(userDoc, "monthly_bills"),
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = [];
      snapshot.forEach(d => list.push({ id: d.id, ...d.data() }));
      allMonthlyBills = list;
      updateMetadataSyncBanner(snapshot);
      render();
    },
    (error) => {
      console.error("MonthlyBills snapshot error:", error);
      setSyncStatus("error", `Sync error: ${error.message}`);
    }
  );

  unsubPayments = onSnapshot(
    collection(userDoc, "payments"),
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = [];
      snapshot.forEach(d => {
        const data = d.data();
        const ts = Number(data.clientTimestamp) || (data.createdAt?.toMillis ? data.createdAt.toMillis() : 0);
        list.push({ id: d.id, ...data, clientTimestamp: ts });
      });
      list.sort((a, b) => (b.clientTimestamp || 0) - (a.clientTimestamp || 0));
      allPayments = list;
      updateMetadataSyncBanner(snapshot);
      render();
    },
    (error) => {
      console.error("Payments snapshot error:", error);
    }
  );

  unsubExpenses = onSnapshot(
    collection(userDoc, "expenses"),
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = [];
      snapshot.forEach(d => {
        const data = d.data();
        const ts = Number(data.clientTimestamp) || (data.createdAt?.toMillis ? data.createdAt.toMillis() : 0);
        list.push({ id: d.id, ...data, clientTimestamp: ts });
      });
      list.sort((a, b) => (b.clientTimestamp || 0) - (a.clientTimestamp || 0));
      allExpenses = list;
      updateMetadataSyncBanner(snapshot);
      render();
    },
    (error) => {
      console.error("Expenses snapshot error:", error);
    }
  );

  unsubSettings = onSnapshot(
    doc(userDoc, "settings", "billing_defaults"),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        appSettings = {
          defaultGasRate: Number(d.defaultGasRate) > 0 ? Number(d.defaultGasRate) : 290,
          defaultServiceCharge: Number(d.defaultServiceCharge) >= 0 ? Number(d.defaultServiceCharge) : 0,
          buildingName: d.buildingName || "Jamila Bhavan-1",
          buildingAddress: d.buildingAddress || "Model City, Mouchak, Kaliakair, Gazipur",
          collectorName: d.collectorName || "Rezaul Haque"
        };
        syncSettingsInputs();
        render();
      }
    },
    (error) => {
      console.error("Settings snapshot error:", error);
    }
  );
}

async function forceRefreshCloud() {
  if (!activeUser) return;
  setSyncStatus("syncing", "Refreshing from Firebase...");
  try {
    const userDoc = doc(db, "users", activeUser.uid);
    const [custSnap, billSnap, paySnap, expSnap, setSnap] = await Promise.all([
      getDocs(collection(userDoc, "customers")),
      getDocs(collection(userDoc, "monthly_bills")),
      getDocs(collection(userDoc, "payments")),
      getDocs(collection(userDoc, "expenses")),
      getDoc(doc(userDoc, "settings", "billing_defaults"))
    ]);

    const nextMap = {};
    custSnap.forEach(d => {
      const data = d.data();
      nextMap[String(data.flat || d.id).trim().toUpperCase()] = { ...data, flat: data.flat || d.id };
    });
    masterCustomersMap = nextMap;

    const bills = [];
    billSnap.forEach(d => bills.push({ id: d.id, ...d.data() }));
    allMonthlyBills = bills;

    const pays = [];
    paySnap.forEach(d => {
      const data = d.data();
      const ts = Number(data.clientTimestamp) || (data.createdAt?.toMillis ? data.createdAt.toMillis() : 0);
      pays.push({ id: d.id, ...data, clientTimestamp: ts });
    });
    pays.sort((a, b) => (b.clientTimestamp || 0) - (a.clientTimestamp || 0));
    allPayments = pays;

    const exps = [];
    expSnap.forEach(d => {
      const data = d.data();
      const ts = Number(data.clientTimestamp) || (data.createdAt?.toMillis ? data.createdAt.toMillis() : 0);
      exps.push({ id: d.id, ...data, clientTimestamp: ts });
    });
    exps.sort((a, b) => (b.clientTimestamp || 0) - (a.clientTimestamp || 0));
    allExpenses = exps;

    if (setSnap.exists()) {
      const d = setSnap.data();
      appSettings = {
        defaultGasRate: Number(d.defaultGasRate) > 0 ? Number(d.defaultGasRate) : 290,
        defaultServiceCharge: Number(d.defaultServiceCharge) >= 0 ? Number(d.defaultServiceCharge) : 0,
        buildingName: d.buildingName || "Jamila Bhavan-1",
        buildingAddress: d.buildingAddress || "Model City, Mouchak, Kaliakair, Gazipur",
        collectorName: d.collectorName || "Rezaul Haque"
      };
      syncSettingsInputs();
    }

    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    render();
    showToast("Live cloud data refreshed");
  } catch (e) {
    setSyncStatus("error", `Refresh failed: ${e.message}`);
    showToast("Cloud refresh failed: " + e.message);
  }
}

function showAuthMessage(html, isInfo = false) {
  const statusBox = document.getElementById("authStatusMsg");
  if (!statusBox) return;
  statusBox.innerHTML = html;
  statusBox.className = "auth-status-msg" + (isInfo ? " info" : "");
  statusBox.style.display = "block";
}

function hideAuthMessage() {
  const statusBox = document.getElementById("authStatusMsg");
  if (statusBox) statusBox.style.display = "none";
}

function setVerifyActionsVisible(visible) {
  const row = document.getElementById("verifyActionsRow");
  if (row) row.style.display = visible ? "flex" : "none";
}

async function handleEmailSignIn(e) {
  e.preventDefault();
  hideAuthMessage();
  setVerifyActionsVisible(false);

  if (window.location.protocol === "file:") {
    showAuthMessage("Firebase Authentication cannot run from a <code>file://</code> URL. Open via Firebase Hosting or a local HTTP server.");
    return;
  }

  const email = (document.getElementById("loginEmail").value || "").trim();
  const password = document.getElementById("loginPassword").value || "";
  if (!email || !password) {
    showAuthMessage("Please enter your admin email and password.");
    return;
  }

  if (email.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL) {
    showAuthMessage(`Access denied. Only the authorized administrator (<code>${AUTHORIZED_ADMIN_EMAIL}</code>) may sign in.`);
    return;
  }

  const btn = document.getElementById("emailSignInBtn");
  btn.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    console.error("Email Sign-In error:", err);
    if (err.code === "auth/operation-not-allowed") {
      showAuthMessage(`<strong>Email/Password Sign-In Disabled:</strong> Enable <strong>Email/Password</strong> in Firebase Console (<code>${FIREBASE_CONFIG.projectId}</code> → Authentication → Sign-in method).`);
    } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
      showAuthMessage("Incorrect admin email or password. Use <strong>Forgot / Reset Password?</strong> if needed.");
    } else if (err.code === "auth/too-many-requests") {
      showAuthMessage("Too many failed attempts. Wait a few minutes or reset your password.");
    } else {
      showAuthMessage("Sign-in failed: " + escapeHtml(err.message || err.code));
    }
  } finally {
    btn.disabled = false;
  }
}

async function handleForgotPassword() {
  hideAuthMessage();
  const email = (document.getElementById("loginEmail").value || "").trim();
  if (!email) {
    showAuthMessage("Enter your admin email address above first, then click <strong>Forgot / Reset Password?</strong>.");
    return;
  }
  if (email.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL) {
    showAuthMessage(`Password reset is restricted to the authorized administrator (<code>${AUTHORIZED_ADMIN_EMAIL}</code>).`);
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthMessage(`Password reset link sent to <strong>${escapeHtml(email)}</strong>. Check Inbox or Spam.`, true);
  } catch (err) {
    showAuthMessage("Unable to send reset email: " + escapeHtml(err.message || err.code));
  }
}

async function handleResendVerification() {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await sendEmailVerification(user);
    showAuthMessage(`Verification email sent to <strong>${escapeHtml(user.email || "")}</strong>.`, true);
  } catch (err) {
    showAuthMessage("Could not send verification email: " + escapeHtml(err.message || err.code));
  }
}

async function handleCheckVerified() {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await user.reload();
    if (user.emailVerified) {
      await handleVerifiedUserSession(user);
    } else {
      showAuthMessage("Email is not verified yet. Open the verification link in your inbox first.");
    }
  } catch (err) {
    showAuthMessage("Verification check failed: " + escapeHtml(err.message || err.code));
  }
}

async function isAuthorizedAdminUser(user) {
  if (!user) return false;
  const email = String(user.email || "").trim().toLowerCase();
  if (email === AUTHORIZED_ADMIN_EMAIL && user.emailVerified === true) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, "admins", user.uid));
    return adminSnap.exists();
  } catch (_) {
    return false;
  }
}

async function handleVerifiedUserSession(user) {
  const authScreen = document.getElementById("authScreen");
  const appShell = document.getElementById("appShell");

  if (!user.emailVerified) {
    try { await user.reload(); } catch (_) {}
  }

  const emailLower = String(user.email || "").trim().toLowerCase();
  if (emailLower === AUTHORIZED_ADMIN_EMAIL && user.emailVerified !== true) {
    stopListeners();
    activeUser = null;
    authScreen.style.display = "flex";
    appShell.style.display = "none";
    setVerifyActionsVisible(true);
    showAuthMessage(`<strong>Verification Required:</strong> Verify <code>${escapeHtml(user.email || "")}</code> from your inbox, then click <strong>I've verified</strong>.`);
    return;
  }

  const allowed = await isAuthorizedAdminUser(user);
  if (!allowed) {
    stopListeners();
    activeUser = null;
    masterCustomersMap = {};
    allMonthlyBills = [];
    allPayments = [];
    allExpenses = [];
    const deniedEmail = escapeHtml(user.email || "Unknown account");
    try { await signOut(auth); } catch (_) {}
    authScreen.style.display = "flex";
    appShell.style.display = "none";
    setVerifyActionsVisible(false);
    showAuthMessage(`<strong>Access Denied:</strong> <code>${deniedEmail}</code> is not an authorized administrator.`);
    return;
  }

  activeUser = user;
  hideAuthMessage();
  setVerifyActionsVisible(false);
  authScreen.style.display = "none";
  appShell.style.display = "flex";

  const name = user.displayName || appSettings.collectorName || "Jamila Bhavan Admin";
  const email = user.email || AUTHORIZED_ADMIN_EMAIL;
  const initial = name.trim().charAt(0).toUpperCase() || "R";

  document.getElementById("adminUserName").textContent = name;
  document.getElementById("adminUserEmail").textContent = email;
  document.getElementById("sidebarUserName").textContent = name;
  document.getElementById("sidebarUserEmail").textContent = email;
  document.getElementById("settingsAdminEmail").textContent = email;
  document.getElementById("adminProjectLabel").textContent = `Project: ${FIREBASE_CONFIG.projectId}`;
  document.getElementById("adminAvatarText").textContent = initial;
  document.getElementById("sidebarAvatarText").textContent = initial;

  startListeners(user.uid);
}

onAuthStateChanged(auth, async (user) => {
  const authScreen = document.getElementById("authScreen");
  const appShell = document.getElementById("appShell");

  if (user) {
    await handleVerifiedUserSession(user);
  } else {
    activeUser = null;
    stopListeners();
    masterCustomersMap = {};
    allMonthlyBills = [];
    allPayments = [];
    allExpenses = [];
    setVerifyActionsVisible(false);
    authScreen.style.display = "flex";
    appShell.style.display = "none";
  }
});

// ==================================================
// 6. BILLING COMPUTATIONS & FINANCIAL AGGREGATIONS
// ==================================================
function getCurrentMonthCustomers(month = getMonthString()) {
  return FIXED_FLATS.map(meta => {
    const existing = allMonthlyBills.find(b =>
      String(b.flat || "").trim().toUpperCase() === meta.flat.toUpperCase() &&
      String(b.billingMonth || "").trim().toLowerCase() === month.trim().toLowerCase()
    );

    if (existing) {
      return {
        ...computeBillFields({ ...existing, flat: meta.flat, meter: existing.meter || meta.meter }),
        hasSavedBill: true
      };
    }

    const master = masterCustomersMap[meta.flat.toUpperCase()];
    const billsForFlat = allMonthlyBills
      .filter(b => String(b.flat || "").trim().toUpperCase() === meta.flat.toUpperCase())
      .sort((a, b) => parseMonthOrder(b.billingMonth) - parseMonthOrder(a.billingMonth));
    const latestBill = billsForFlat[0];

    const prevReading = latestBill
      ? (Number(latestBill.current) > 0 ? Number(latestBill.current) : Number(latestBill.previous) || 0)
      : (master ? (Number(master.current) > 0 ? Number(master.current) : Number(master.previous) || 0) : 0);

    const prevDue = latestBill ? (Number(latestBill.due) || 0) : (master ? (Number(master.due) || 0) : 0);
    const tenantName = (master && master.name) ? master.name : ((latestBill && latestBill.name) ? latestBill.name : "");
    const mobileNumber = (master && master.mobile) ? master.mobile : ((latestBill && latestBill.mobile) ? latestBill.mobile : "");

    return {
      flat: meta.flat,
      meter: meta.meter,
      name: tenantName,
      mobile: mobileNumber,
      previous: round2(prevReading),
      current: 0,
      unit: 0,
      gasRate: appSettings.defaultGasRate || 290,
      serviceCharge: appSettings.defaultServiceCharge || 0,
      previousDue: round2(prevDue),
      discount: 0,
      lateFee: 0,
      bill: 0,
      paid: 0,
      due: round2(prevDue),
      status: prevDue > 0 ? "Due" : "Active",
      readingDate: "",
      remarks: "",
      hasSavedBill: false
    };
  });
}

function getMonthExpenses(month = getMonthString()) {
  return allExpenses.filter(e => String(e.billingMonth || "").trim().toLowerCase() === month.trim().toLowerCase());
}

function getDashboardStats(month = getMonthString()) {
  const billsForMonth = allMonthlyBills
    .filter(b => String(b.billingMonth || "").trim().toLowerCase() === month.trim().toLowerCase())
    .map(b => computeBillFields(b));

  const monthExpenses = getMonthExpenses(month);
  const totalFlats = FIXED_FLATS.length;
  const billedCount = billsForMonth.length;
  const totalUnits = round2(billsForMonth.reduce((acc, b) => acc + b.unit, 0));
  const totalBill = round2(billsForMonth.reduce((acc, b) => acc + b.bill, 0));
  const totalPaid = round2(billsForMonth.reduce((acc, b) => acc + b.paid, 0));
  const totalDue = round2(billsForMonth.reduce((acc, b) => acc + b.due, 0));
  const totalExpense = round2(monthExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0));
  const netBalance = round2(totalPaid - totalExpense);
  const paidCustomers = billsForMonth.filter(b => b.due <= 0 && b.bill > 0).length;
  const dueCustomers = billsForMonth.filter(b => b.due > 0).length;

  return {
    totalFlats,
    billedCount,
    totalUnits,
    totalBill,
    totalPaid,
    totalDue,
    totalExpense,
    expenseCount: monthExpenses.length,
    netBalance,
    paidCustomers,
    dueCustomers
  };
}

// ==================================================
// 7. DOM INITIALIZATION, NAVIGATION & EVENTS
// ==================================================
document.addEventListener("DOMContentLoaded", () => {
  populateFlatDropdowns();
  setupEvents();
  renderMonthPickerList();
  syncSettingsInputs();
  window.addEventListener("online", () => setSyncStatus(syncState.status, "Back online — syncing with Firebase..."));
  window.addEventListener("offline", () => setSyncStatus("offline", "Offline mode — local cache active"));
  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});

function switchTab(tabName) {
  if (!TAB_META[tabName]) return;
  activeTab = tabName;

  document.querySelectorAll(".tab-view").forEach(el => el.classList.remove("active"));
  const targetView = document.getElementById(`tab-${tabName}`);
  if (targetView) targetView.classList.add("active");

  document.querySelectorAll(".nav-item, .bottom-nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });

  document.getElementById("activeViewTitle").textContent = TAB_META[tabName].title;
  document.getElementById("activeViewSubtitle").textContent = TAB_META[tabName].sub;
  window.scrollTo({ top: 0, behavior: "smooth" });
  render();
}

function switchAccountsSubtab(subtab) {
  activeAccountsSubtab = subtab;
  document.querySelectorAll(".subtab-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.subtab === subtab);
  });
  document.querySelectorAll(".subtab-panel").forEach(p => p.classList.remove("active"));
  const panel = document.getElementById(`subtab-${subtab}`);
  if (panel) panel.classList.add("active");
}

function syncSettingsInputs() {
  const rateEl = document.getElementById("settingGasRate");
  const scEl = document.getElementById("settingServiceCharge");
  const colEl = document.getElementById("settingCollectorName");
  if (rateEl) rateEl.value = appSettings.defaultGasRate;
  if (scEl) scEl.value = appSettings.defaultServiceCharge;
  if (colEl) colEl.value = appSettings.collectorName || "Rezaul Haque";
}

function populateFlatDropdowns() {
  const sel1 = document.getElementById("entryFlat");
  const sel2 = document.getElementById("payFlat");
  sel1.innerHTML = "";
  sel2.innerHTML = "";

  FIXED_FLATS.forEach(f => {
    sel1.add(new Option(`${f.flat} (Meter: ${f.meter})`, f.flat));
    sel2.add(new Option(f.flat, f.flat));
  });

  sel1.addEventListener("change", () => loadFlatIntoEntry(sel1.value, entryModeIsNew));
  sel2.addEventListener("change", () => loadFlatIntoPayment(sel2.value));
}

function loadFlatIntoEntry(flat, isNewMode) {
  const list = getCurrentMonthCustomers();
  const c = list.find(item => item.flat === flat) || {
    flat, meter: "", gasRate: appSettings.defaultGasRate, serviceCharge: appSettings.defaultServiceCharge
  };
  const meta = FIXED_FLATS.find(f => f.flat === flat);

  document.getElementById("entryFlat").value = flat;
  document.getElementById("entryMeter").value = c.meter || (meta ? meta.meter : "");
  document.getElementById("entryName").value = c.name || "";
  document.getElementById("entryMobile").value = c.mobile || "";

  if (isNewMode) {
    const prevVal = c.current > 0 ? c.current : (c.previous || 0);
    document.getElementById("entryPrevious").value = prevVal === 0 ? "" : prevVal;
    document.getElementById("entryCurrent").value = "";
    document.getElementById("entryPrevDue").value = c.due || 0;
    document.getElementById("entryReceived").value = "";
  } else {
    document.getElementById("entryPrevious").value = c.previous === 0 ? "" : c.previous;
    document.getElementById("entryCurrent").value = c.current === 0 ? "" : c.current;
    document.getElementById("entryPrevDue").value = c.previousDue || 0;
    document.getElementById("entryReceived").value = c.paid === 0 ? "" : c.paid;
  }

  document.getElementById("entryRate").value = c.gasRate > 0 ? c.gasRate : (appSettings.defaultGasRate || 290);
  document.getElementById("entryServiceCharge").value = c.hasSavedBill ? (c.serviceCharge || 0) : (appSettings.defaultServiceCharge || 0);
  document.getElementById("entryDiscount").value = c.discount || 0;
  document.getElementById("entryLateFee").value = c.lateFee || 0;
  document.getElementById("entryDate").value = c.readingDate || new Date().toISOString().slice(0, 10);
  document.getElementById("entryRemarks").value = c.remarks || "";

  document.getElementById("entryModalTitle").textContent = `${isNewMode ? "New Meter Entry" : "Update Bill"} • ${getMonthString()}`;
  const badge = document.getElementById("entryModeBadge");
  badge.textContent = isNewMode ? "NEW" : "UPDATE";
  badge.className = "mode-badge " + (isNewMode ? "new" : "update");
  document.getElementById("saveEntryBtn").textContent = isNewMode ? "💾 Save & Sync Entry" : "💾 Update & Sync";

  updateEntryCalc();
}

function updateEntryCalc() {
  const prev = parseFloat(document.getElementById("entryPrevious").value) || 0;
  const curr = parseFloat(document.getElementById("entryCurrent").value) || 0;
  const rate = parseFloat(document.getElementById("entryRate").value) || 290;
  const sc = parseFloat(document.getElementById("entryServiceCharge").value) || 0;
  const prevDue = parseFloat(document.getElementById("entryPrevDue").value) || 0;
  const disc = parseFloat(document.getElementById("entryDiscount").value) || 0;
  const late = parseFloat(document.getElementById("entryLateFee").value) || 0;
  const paid = parseFloat(document.getElementById("entryReceived").value) || 0;

  const unit = Math.max(0, round2(curr - prev));
  const gasBill = round2(unit * rate);
  const extras = round2(sc + late - disc);
  const totalBill = Math.max(0, round2(gasBill + sc + prevDue + late - disc));
  const currentDue = Math.max(0, round2(totalBill - paid));

  document.getElementById("calcUnits").textContent = `${unit.toFixed(2)} Units`;
  document.getElementById("calcGasBill").textContent = `৳${formatMoney(gasBill)}`;
  document.getElementById("calcExtras").textContent = `৳${formatMoney(extras)}`;
  document.getElementById("calcPrevDue").textContent = `৳${formatMoney(prevDue)}`;
  document.getElementById("calcTotalBill").textContent = `৳${formatMoney(totalBill)}`;
  const dueEl = document.getElementById("calcCurrentDue");
  dueEl.textContent = `৳${formatMoney(currentDue)} (${currentDue <= 0 ? "PAID" : "DUE"})`;
  dueEl.className = currentDue <= 0 ? "text-success" : "text-maroon";
}

function loadFlatIntoPayment(flat) {
  const list = getCurrentMonthCustomers();
  const c = list.find(item => item.flat === flat);
  document.getElementById("payFlat").value = flat;
  document.getElementById("payMonthSubtitle").textContent = `For Bill: ${getMonthString()}`;
  document.getElementById("payCustomerName").textContent = (c && c.name) ? c.name : "Not Assigned";
  const due = c ? c.due : 0;
  const dueEl = document.getElementById("payOutstandingDue");
  dueEl.textContent = `৳${formatMoney(due)}`;
  dueEl.className = due > 0 ? "text-maroon" : "text-success";
  document.getElementById("payAmount").value = due > 0 ? due.toFixed(2) : "";
  document.getElementById("payDate").value = new Date().toISOString().slice(0, 10);
  document.getElementById("payRemarks").value = "";
}

function renderMonthPickerList() {
  const listEl = document.getElementById("monthOptionsList");
  const active = getMonthString();
  listEl.innerHTML = "";
  PICKER_MONTHS.forEach(m => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "month-option-btn" + (m === active ? " selected" : "");
    btn.textContent = m;
    btn.onclick = () => {
      const parts = m.split(" ");
      const idx = MONTHS.indexOf(parts[0]);
      const yr = parseInt(parts[1], 10);
      if (idx >= 0 && Number.isFinite(yr)) {
        currentMonthIndex = idx;
        currentYear = yr;
        closeModal("monthPickerModal");
        render();
        renderMonthPickerList();
      }
    };
    listEl.appendChild(btn);
  });
}

function toggleEditLock() {
  isAdminUnlocked = !isAdminUnlocked;
  const lockTxt = isAdminUnlocked ? "🔒 Lock Admin Edits (Read-Only)" : "🔓 Unlock Admin Edits";
  const btn1 = document.getElementById("toggleLockBtn");
  const btn2 = document.getElementById("settingsLockBtn");
  if (btn1) btn1.textContent = lockTxt;
  if (btn2) btn2.textContent = lockTxt;
  setSyncStatus(syncState.status, syncState.message);
  showToast(isAdminUnlocked ? "Admin editing unlocked" : "Read-Only Lock enabled");
}

async function copyAppShareLink() {
  const shareUrl = `${window.location.origin}${window.location.pathname}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("Web App link copied! Open on desktop or mobile browser.");
  } catch (_) {
    showToast(`App URL: ${shareUrl}`);
  }
}

function setupEvents() {
  // Navigation
  document.querySelectorAll(".nav-item, .bottom-nav-item").forEach(btn => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  document.querySelectorAll(".subtab-btn").forEach(btn => {
    btn.onclick = () => switchAccountsSubtab(btn.dataset.subtab);
  });

  // Auth form
  document.getElementById("emailSignInForm").onsubmit = handleEmailSignIn;
  document.getElementById("forgotPasswordBtn").onclick = handleForgotPassword;
  document.getElementById("resendVerificationBtn").onclick = handleResendVerification;
  document.getElementById("checkVerifiedBtn").onclick = handleCheckVerified;
  document.getElementById("authSignOutBtn").onclick = async () => { try { await signOut(auth); } catch (_) {} };
  document.getElementById("togglePasswordBtn").onclick = () => {
    const pwdInput = document.getElementById("loginPassword");
    const show = pwdInput.type === "password";
    pwdInput.type = show ? "text" : "password";
    document.getElementById("togglePasswordBtn").textContent = show ? "🙈" : "👁️";
  };

  // Sign out buttons
  const performSignOut = async () => {
    closeModal("adminModal");
    await signOut(auth);
  };
  document.getElementById("signOutBtn").onclick = performSignOut;
  document.getElementById("sidebarSignOutBtn").onclick = performSignOut;
  document.getElementById("settingsSignOutBtn").onclick = performSignOut;

  // Admin & Settings controls
  document.getElementById("adminChipBtn").onclick = () => openModal("adminModal");
  document.getElementById("refreshCloudBtn").onclick = forceRefreshCloud;
  document.getElementById("settingsRefreshBtn").onclick = forceRefreshCloud;
  document.getElementById("copyAppLinkBtn").onclick = copyAppShareLink;
  document.getElementById("settingsCopyLinkBtn").onclick = copyAppShareLink;
  document.getElementById("toggleLockBtn").onclick = toggleEditLock;
  document.getElementById("settingsLockBtn").onclick = toggleEditLock;

  // Month navigation
  document.getElementById("prevMonthBtn").onclick = () => {
    currentMonthIndex--;
    if (currentMonthIndex < 0) { currentMonthIndex = 11; currentYear--; }
    render();
    renderMonthPickerList();
  };
  document.getElementById("nextMonthBtn").onclick = () => {
    currentMonthIndex++;
    if (currentMonthIndex > 11) { currentMonthIndex = 0; currentYear++; }
    render();
    renderMonthPickerList();
  };
  document.getElementById("monthPickerTrigger").onclick = () => {
    renderMonthPickerList();
    openModal("monthPickerModal");
  };

  // Dashboard CTAs
  document.getElementById("dashNewEntryBtn").onclick = () => openEntryModal(FIXED_FLATS[0].flat, true);
  document.getElementById("dashRecordPayBtn").onclick = () => openPaymentModal(FIXED_FLATS[0].flat);
  document.getElementById("dashAddExpenseBtn").onclick = openExpenseModal;
  document.getElementById("dashDownloadPdfBtn").onclick = () => generateHighQualityPdf();
  document.getElementById("dashViewAllFlatsBtn").onclick = () => {
    activeFlatsBlock = "All";
    switchTab("flats");
  };
  document.getElementById("dashOpenDueTabBtn").onclick = () => {
    switchTab("accounts");
    switchAccountsSubtab("dues");
  };
  document.getElementById("dashViewAccountsBtn").onclick = () => {
    switchTab("accounts");
    switchAccountsSubtab("payments");
  };

  // Readings / Register actions
  document.getElementById("jumpToRateSettingsBtn").onclick = () => {
    switchTab("reports");
    setTimeout(() => document.getElementById("rateSettingsCard")?.scrollIntoView({ behavior: "smooth" }), 120);
  };
  document.getElementById("openNewEntryBtn").onclick = () => openEntryModal(FIXED_FLATS[0].flat, true);
  document.getElementById("openUpdateBtn").onclick = () => openEntryModal(FIXED_FLATS[0].flat, false);
  document.getElementById("openPaymentBtn").onclick = () => openPaymentModal(FIXED_FLATS[0].flat);
  document.getElementById("accountsRecordPaymentBtn").onclick = () => openPaymentModal(FIXED_FLATS[0].flat);
  document.getElementById("openExpenseModalBtn").onclick = openExpenseModal;
  document.getElementById("downloadPdfBtn").onclick = () => generateHighQualityPdf();
  document.getElementById("modalDownloadPdfBtn").onclick = () => generateHighQualityPdf();
  document.getElementById("printTableBtn").onclick = () => printMonthlyTableHtml();
  document.getElementById("modalPrintTableBtn").onclick = () => printMonthlyTableHtml();
  document.getElementById("registerPrintBtn").onclick = (e) => {
    e.stopPropagation();
    printMonthlyTableHtml();
  };

  // Payment scope & Yearly Summary selector
  document.getElementById("paymentScopeSelect").onchange = (e) => {
    paymentScope = e.target.value;
    renderAccountsTab();
  };
  document.getElementById("yearlySummaryYearSelect").onchange = (e) => {
    selectedSummaryYear = parseInt(e.target.value, 10) || 2026;
    renderYearlySummary();
  };

  // Copy Report Receipt
  document.getElementById("copyReportTextBtn").onclick = async () => {
    const txt = document.getElementById("receiptTextPreview").textContent || "";
    try {
      await navigator.clipboard.writeText(txt);
      showToast("Monthly receipt copied to clipboard");
    } catch (_) {
      showToast("Unable to copy automatically");
    }
  };

  // Backup Export / Copy / Restore
  document.getElementById("exportJsonBtn").onclick = () => {
    const json = buildExportJson();
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Jamila_Bhavan_Gas_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Backup JSON downloaded");
  };
  document.getElementById("copyJsonBtn").onclick = async () => {
    try {
      await navigator.clipboard.writeText(buildExportJson());
      showToast("Backup JSON copied to clipboard");
    } catch (_) {
      showToast("Clipboard permission denied");
    }
  };
  document.getElementById("pickJsonFileBtn").onclick = () => document.getElementById("importJsonFile").click();
  document.getElementById("importJsonFile").onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { document.getElementById("importJsonInput").value = String(reader.result || ""); };
    reader.readAsText(file);
  };
  document.getElementById("importJsonBtn").onclick = handleImportJson;

  // Collapsible Monthly Register & View Mode Switcher
  const toggleBtn = document.getElementById("registerToggleBtn");
  const viewModeBtn = document.getElementById("viewModeToggleBtn");

  function syncRegisterVisibility() {
    const flatsList = document.getElementById("flatsList");
    const flatsTableWrap = document.getElementById("flatsTableWrap");
    const toggleTitle = document.getElementById("toggleTitle");
    const toggleSubtitle = document.getElementById("toggleSubtitle");
    const toggleBadge = document.getElementById("toggleActionBadge");

    if (isRegisterExpanded) {
      flatsList.style.display = registerViewMode === "cards" ? "grid" : "none";
      flatsTableWrap.style.display = registerViewMode === "table" ? "block" : "none";
      viewModeBtn.style.display = "inline-flex";
      viewModeBtn.textContent = registerViewMode === "table" ? "🗂️ Cards View" : "📊 Table View";
      toggleTitle.textContent = "Monthly Billing Register";
      toggleSubtitle.textContent = "28 flats record • Click header to collapse";
      toggleBadge.textContent = "Hide ▲";
      toggleBtn.classList.add("expanded");
    } else {
      flatsList.style.display = "none";
      flatsTableWrap.style.display = "none";
      viewModeBtn.style.display = "none";
      toggleTitle.textContent = "Show Monthly Register";
      toggleSubtitle.textContent = "28 flats record • Click to expand complete register";
      toggleBadge.textContent = "Show ▼";
      toggleBtn.classList.remove("expanded");
    }
  }
  syncRegisterVisibility();

  toggleBtn.onclick = () => {
    isRegisterExpanded = !isRegisterExpanded;
    syncRegisterVisibility();
  };
  viewModeBtn.onclick = (e) => {
    e.stopPropagation();
    registerViewMode = registerViewMode === "table" ? "cards" : "table";
    syncRegisterVisibility();
  };

  // Search & Filters — Register
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  searchInput.oninput = () => {
    clearSearchBtn.style.display = searchInput.value ? "block" : "none";
    renderReadingsTab();
  };
  clearSearchBtn.onclick = () => {
    searchInput.value = "";
    clearSearchBtn.style.display = "none";
    renderReadingsTab();
  };

  document.querySelectorAll("#registerStatusFilterGroup .filter-chip").forEach(chip => {
    chip.onclick = () => {
      document.querySelectorAll("#registerStatusFilterGroup .filter-chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeRegisterFilter = chip.dataset.filter || "All";
      renderReadingsTab();
    };
  });

  // Search & Filters — Flats Directory
  const flatsSearchInput = document.getElementById("flatsSearchInput");
  const clearFlatsSearchBtn = document.getElementById("clearFlatsSearchBtn");
  flatsSearchInput.oninput = () => {
    clearFlatsSearchBtn.style.display = flatsSearchInput.value ? "block" : "none";
    renderFlatsTab();
  };
  clearFlatsSearchBtn.onclick = () => {
    flatsSearchInput.value = "";
    clearFlatsSearchBtn.style.display = "none";
    renderFlatsTab();
  };

  document.querySelectorAll("#blockFilterGroup .filter-chip").forEach(chip => {
    chip.onclick = () => {
      document.querySelectorAll("#blockFilterGroup .filter-chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeFlatsBlock = chip.dataset.block || "All";
      renderFlatsTab();
    };
  });
  document.querySelectorAll("#flatsStatusFilterGroup .filter-chip").forEach(chip => {
    chip.onclick = () => {
      document.querySelectorAll("#flatsStatusFilterGroup .filter-chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      activeFlatsStatus = chip.dataset.status || "All";
      renderFlatsTab();
    };
  });

  // Modal Backdrop / Escape close
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal.active").forEach(m => m.classList.remove("active"));
    }
  });
  document.querySelectorAll(".modal").forEach(modalEl => {
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) modalEl.classList.remove("active");
    });
  });

  // Live Calc & Form Submissions
  ["entryPrevious", "entryCurrent", "entryRate", "entryServiceCharge", "entryPrevDue", "entryDiscount", "entryLateFee", "entryReceived"]
    .forEach(id => document.getElementById(id).addEventListener("input", updateEntryCalc));

  document.getElementById("entryForm").onsubmit = handleSaveEntry;
  document.getElementById("paymentForm").onsubmit = handleSavePayment;
  document.getElementById("expenseForm").onsubmit = handleSaveExpense;
  document.getElementById("settingsForm").onsubmit = handleSaveSettings;
}

// ==================================================
// 8. FIRESTORE WRITE ACTIONS (WITH DUPLICATE GUARDS)
// ==================================================
async function handleSaveEntry(e) {
  e.preventDefault();
  if (!activeUser || !requireAdminUnlocked() || isSavingEntry) return;

  isSavingEntry = true;
  const btn = document.getElementById("saveEntryBtn");
  btn.disabled = true;

  const flat = document.getElementById("entryFlat").value;
  const month = getMonthString();
  const prev = parseFloat(document.getElementById("entryPrevious").value) || 0;
  const curr = parseFloat(document.getElementById("entryCurrent").value) || 0;
  const rate = parseFloat(document.getElementById("entryRate").value) || 290;
  const sc = parseFloat(document.getElementById("entryServiceCharge").value) || 0;
  const prevDue = parseFloat(document.getElementById("entryPrevDue").value) || 0;
  const disc = parseFloat(document.getElementById("entryDiscount").value) || 0;
  const late = parseFloat(document.getElementById("entryLateFee").value) || 0;
  const paid = parseFloat(document.getElementById("entryReceived").value) || 0;

  const record = computeBillFields({
    flat,
    meter: document.getElementById("entryMeter").value,
    name: document.getElementById("entryName").value,
    mobile: document.getElementById("entryMobile").value,
    previous: prev,
    current: curr,
    unit: Math.max(0, round2(curr - prev)),
    gasRate: rate,
    serviceCharge: sc,
    previousDue: prevDue,
    discount: disc,
    lateFee: late,
    paid,
    readingDate: document.getElementById("entryDate").value,
    remarks: document.getElementById("entryRemarks").value
  });

  const billObj = { ...record, billingMonth: month };

  try {
    setSyncStatus("syncing", `Saving Flat ${flat}...`);
    const uid = activeUser.uid;
    const userDoc = doc(db, "users", uid);
    const billRef = doc(userDoc, "monthly_bills", toFirestoreDocId(`${flat}_${month}`));
    const customerRef = doc(userDoc, "customers", toFirestoreDocId(flat));

    await Promise.all([
      upsertDoc(billRef, buildMonthlyBillCreateMap(uid, billObj), buildMonthlyBillUpdateMap(billObj)),
      upsertDoc(customerRef, buildCustomerCreateMap(uid, record), buildCustomerUpdateMap(record))
    ]);

    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    closeModal("entryModal");
    showToast(`Saved & synced bill for Flat ${flat} (${month})`);
  } catch (err) {
    console.error("Save entry error:", err);
    setSyncStatus("error", `Save failed: ${err.message}`);
    showToast(`Failed to save: ${err.message}`);
  } finally {
    isSavingEntry = false;
    btn.disabled = false;
  }
}

async function handleSavePayment(e) {
  e.preventDefault();
  if (!activeUser || !requireAdminUnlocked() || isSavingPayment) return;

  const flat = document.getElementById("payFlat").value;
  const amount = round2(parseFloat(document.getElementById("payAmount").value) || 0);
  if (amount <= 0) {
    showToast("Enter a valid payment amount");
    return;
  }

  isSavingPayment = true;
  const btn = document.getElementById("savePaymentBtn");
  btn.disabled = true;

  const month = getMonthString();
  const payDate = document.getElementById("payDate").value || new Date().toISOString().slice(0, 10);
  const method = document.getElementById("payMethod").value || "Cash";
  const remarks = document.getElementById("payRemarks").value || "";

  const currentList = getCurrentMonthCustomers(month);
  const baseCustomer = currentList.find(c => c.flat === flat) || {
    flat,
    meter: FIXED_FLATS.find(f => f.flat === flat)?.meter || "",
    gasRate: appSettings.defaultGasRate || 290,
    serviceCharge: appSettings.defaultServiceCharge || 0
  };

  const newPaid = round2((Number(baseCustomer.paid) || 0) + amount);
  const newDue = Math.max(0, round2((Number(baseCustomer.bill) || 0) - newPaid));
  const newStatus = newDue <= 0 ? "Paid" : "Partial";

  const updatedBill = computeBillFields({
    ...baseCustomer,
    paid: newPaid,
    due: newDue,
    status: newStatus
  });
  updatedBill.billingMonth = month;

  const nowTs = Date.now();
  const payId = toFirestoreDocId(`pay_${flat}_${nowTs}`);
  const paymentObj = {
    flat,
    customer: updatedBill.name || "Customer",
    amount,
    date: payDate,
    billingMonth: month,
    method,
    remarks,
    clientTimestamp: nowTs
  };

  try {
    setSyncStatus("syncing", `Recording payment for Flat ${flat}...`);
    const uid = activeUser.uid;
    const userDoc = doc(db, "users", uid);
    const billRef = doc(userDoc, "monthly_bills", toFirestoreDocId(`${flat}_${month}`));
    const payRef = doc(userDoc, "payments", payId);

    await Promise.all([
      upsertDoc(billRef, buildMonthlyBillCreateMap(uid, updatedBill), buildMonthlyBillUpdateMap(updatedBill)),
      setDoc(payRef, buildPaymentCreateMap(uid, paymentObj))
    ]);

    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    closeModal("paymentModal");
    showToast(`Payment of ৳${formatMoney(amount)} recorded for Flat ${flat}`);
  } catch (err) {
    console.error("Save payment error:", err);
    setSyncStatus("error", `Payment failed: ${err.message}`);
    showToast(`Payment error: ${err.message}`);
  } finally {
    isSavingPayment = false;
    btn.disabled = false;
  }
}

async function handleSaveExpense(e) {
  e.preventDefault();
  if (!activeUser || !requireAdminUnlocked() || isSavingExpense) return;

  const title = (document.getElementById("expTitle").value || "").trim();
  const category = document.getElementById("expCategory").value || "Maintenance";
  const amount = round2(parseFloat(document.getElementById("expAmount").value) || 0);
  const date = document.getElementById("expDate").value || new Date().toISOString().slice(0, 10);
  const remarks = (document.getElementById("expRemarks").value || "").trim();
  const month = getMonthString();

  if (!title || amount <= 0) {
    showToast("Enter a valid expense title and amount");
    return;
  }

  isSavingExpense = true;
  const btn = document.getElementById("saveExpenseBtn");
  btn.disabled = true;

  try {
    setSyncStatus("syncing", "Saving building expense...");
    const uid = activeUser.uid;
    const nowTs = Date.now();
    const expId = toFirestoreDocId(`exp_${nowTs}`);
    const ref = doc(db, "users", uid, "expenses", expId);

    await setDoc(ref, buildExpenseCreateMap(uid, {
      title,
      category,
      amount,
      date,
      billingMonth: month,
      remarks,
      clientTimestamp: nowTs
    }));

    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    closeModal("expenseModal");
    showToast(`Expense of ৳${formatMoney(amount)} saved (${month})`);
  } catch (err) {
    console.error("Save expense error:", err);
    setSyncStatus("error", `Expense save failed: ${err.message}`);
    showToast("Failed to save expense: " + err.message);
  } finally {
    isSavingExpense = false;
    btn.disabled = false;
  }
}

async function deleteExpenseRecord(expId) {
  if (!activeUser || !requireAdminUnlocked()) return;
  try {
    setSyncStatus("syncing", "Deleting expense...");
    await deleteDoc(doc(db, "users", activeUser.uid, "expenses", expId));
    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    showToast("Expense removed");
  } catch (err) {
    setSyncStatus("error", `Delete failed: ${err.message}`);
    showToast("Could not delete expense: " + err.message);
  }
}

async function handleSaveSettings(e) {
  e.preventDefault();
  if (!activeUser || !requireAdminUnlocked() || isSavingSettings) return;

  const defaultGasRate = round2(parseFloat(document.getElementById("settingGasRate").value) || 290);
  const defaultServiceCharge = round2(parseFloat(document.getElementById("settingServiceCharge").value) || 0);
  const collectorName = (document.getElementById("settingCollectorName").value || "Rezaul Haque").trim();

  isSavingSettings = true;
  const btn = document.getElementById("saveSettingsBtn");
  btn.disabled = true;

  const nextSettings = {
    ...appSettings,
    defaultGasRate,
    defaultServiceCharge,
    collectorName
  };

  try {
    setSyncStatus("syncing", "Saving billing rate settings...");
    const uid = activeUser.uid;
    const ref = doc(db, "users", uid, "settings", "billing_defaults");
    await upsertDoc(ref, buildSettingsCreateMap(uid, nextSettings), buildSettingsUpdateMap(nextSettings));
    appSettings = nextSettings;
    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    render();
    showToast(`Settings saved (Rate: ৳${defaultGasRate}/u, Service: ৳${defaultServiceCharge})`);
  } catch (err) {
    console.error("Save settings error:", err);
    setSyncStatus("error", `Settings error: ${err.message}`);
    showToast("Failed to save settings: " + err.message);
  } finally {
    isSavingSettings = false;
    btn.disabled = false;
  }
}

// ==================================================
// 9. RENDERING ALL 5 VIEWS
// ==================================================
function getBadgeInfo(c) {
  if (c.due <= 0 && c.bill > 0) return { cls: "paid", text: "PAID" };
  if (c.due > 0 && c.paid > 0) return { cls: "partial", text: "PARTIAL" };
  if (c.due > 0) return { cls: "due", text: "DUE" };
  return { cls: "active", text: "ACTIVE" };
}

function buildFlatCardElement(c) {
  const { cls, text } = getBadgeInfo(c);
  const card = document.createElement("div");
  card.className = "flat-card";
  card.innerHTML = `
    <div class="card-top">
      <div class="card-identity">
        <span class="flat-badge">${escapeHtml(c.flat)}</span>
        <div class="tenant-meta">
          <div class="tenant-name">${escapeHtml(c.name || "Unassigned")}</div>
          <div class="tenant-meter">Meter: ${escapeHtml(c.meter)}${c.mobile ? ` • ${escapeHtml(c.mobile)}` : ""}</div>
        </div>
      </div>
      <span class="status-badge ${cls}">${text}</span>
    </div>
    <div class="card-stats-strip">
      <div class="card-stat-cell">
        <span>Prev → Curr</span>
        <strong>${Math.round(c.previous)} → ${Math.round(c.current)}</strong>
      </div>
      <div class="card-stat-cell">
        <span>Units</span>
        <strong>${c.unit.toFixed(1)} u</strong>
      </div>
      <div class="card-stat-cell">
        <span>Total Bill</span>
        <strong>৳${c.bill.toFixed(0)}</strong>
      </div>
      <div class="card-stat-cell">
        <span>Due</span>
        <strong class="${c.due > 0 ? "text-maroon" : "text-success"}">৳${c.due.toFixed(0)}</strong>
      </div>
    </div>
    <div class="card-actions">
      <button class="btn btn-outline" type="button" data-action="hist" title="Flat History">📜 Hist</button>
      <button class="btn btn-whatsapp" type="button" data-action="wa" title="Send WhatsApp Bill">💬 Bill</button>
      <button class="btn btn-outline" type="button" data-action="new" title="New Reading">➕ New</button>
      <button class="btn btn-outline" type="button" data-action="edit" title="Update Bill">✏️ Edit</button>
      <button class="btn btn-primary" type="button" data-action="pay" title="Record Payment">💳 Pay</button>
    </div>
  `;
  card.querySelector('[data-action="hist"]').onclick = () => openFlatHistoryModal(c.flat);
  card.querySelector('[data-action="wa"]').onclick = () => sendWhatsApp(c.flat);
  card.querySelector('[data-action="new"]').onclick = () => openEntryModal(c.flat, true);
  card.querySelector('[data-action="edit"]').onclick = () => openEntryModal(c.flat, false);
  card.querySelector('[data-action="pay"]').onclick = () => openPaymentModal(c.flat);
  return card;
}

function render() {
  const month = getMonthString();
  document.getElementById("currentMonthLabel").textContent = month;
  document.querySelectorAll(".active-month-inline").forEach(el => { el.textContent = month; });

  renderDashboardTab(month);
  renderFlatsTab(month);
  renderReadingsTab(month);
  renderAccountsTab(month);
  renderReportsTab(month);
}

function renderDashboardTab(month = getMonthString()) {
  const stats = getDashboardStats(month);
  const monthCustomers = getCurrentMonthCustomers(month);

  document.getElementById("heroMonthTitle").textContent = month;
  document.getElementById("heroNetBalance").textContent = formatBdtShort(stats.netBalance);
  document.getElementById("heroRateBadge").textContent = `Default Rate: ৳${appSettings.defaultGasRate}/u • Service: ৳${appSettings.defaultServiceCharge}`;

  const pct = stats.totalBill > 0 ? Math.min(100, Math.round((stats.totalPaid / stats.totalBill) * 100)) : 0;
  document.getElementById("heroCollectionPct").textContent = `${pct}% Collected (${formatBdtShort(stats.totalPaid)} / ${formatBdtShort(stats.totalBill)})`;
  document.getElementById("heroCollectionBar").style.width = `${pct}%`;

  document.getElementById("statFlats").textContent = stats.totalFlats;
  document.getElementById("statUnits").innerHTML = `${stats.totalUnits.toFixed(1)} <small>u</small>`;
  document.getElementById("statBilledFlatsCount").textContent = `${stats.billedCount} of ${stats.totalFlats} flats billed`;
  document.getElementById("statBill").textContent = formatBdtShort(stats.totalBill);
  document.getElementById("statPaid").textContent = formatBdtShort(stats.totalPaid);
  document.getElementById("statPaidCount").textContent = stats.paidCustomers;
  document.getElementById("statDue").textContent = formatBdtShort(stats.totalDue);
  document.getElementById("statDueCount").textContent = stats.dueCustomers;
  document.getElementById("statExpense").textContent = formatBdtShort(stats.totalExpense);
  document.getElementById("statExpenseCount").textContent = `${stats.expenseCount} expense entries`;

  // Block A, B, C, D Breakdown
  const blockGrid = document.getElementById("blockSummaryGrid");
  blockGrid.innerHTML = "";
  ["A", "B", "C", "D"].forEach(blk => {
    const items = monthCustomers.filter(c => c.flat.toUpperCase().startsWith(blk + "-"));
    const units = items.reduce((a, x) => a + x.unit, 0);
    const bill = items.reduce((a, x) => a + x.bill, 0);
    const due = items.reduce((a, x) => a + x.due, 0);
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "block-tile";
    tile.innerHTML = `
      <div class="block-tile-head">
        <span>Block ${blk}</span>
        <span>${items.length} Flats</span>
      </div>
      <div class="block-tile-stats"><span>Units</span><strong>${units.toFixed(1)} u</strong></div>
      <div class="block-tile-stats"><span>Billed</span><strong>${formatBdtShort(bill)}</strong></div>
      <div class="block-tile-stats"><span>Due</span><strong class="${due > 0 ? "text-maroon" : "text-success"}">${formatBdtShort(due)}</strong></div>
    `;
    tile.onclick = () => {
      activeFlatsBlock = blk;
      document.querySelectorAll("#blockFilterGroup .filter-chip").forEach(ch => {
        ch.classList.toggle("active", ch.dataset.block === blk);
      });
      switchTab("flats");
    };
    blockGrid.appendChild(tile);
  });

  // Due Priority Queue (top 5)
  const dueListEl = document.getElementById("dashDueQueueList");
  const dueFlats = monthCustomers.filter(c => c.due > 0).sort((a, b) => b.due - a.due).slice(0, 5);
  dueListEl.innerHTML = "";
  if (dueFlats.length === 0) {
    dueListEl.innerHTML = `<p style="font-size:0.84rem;color:var(--text-muted);padding:12px 0;">No pending dues for ${escapeHtml(month)}.</p>`;
  } else {
    dueFlats.forEach(c => {
      const row = document.createElement("div");
      row.className = "compact-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">Flat ${escapeHtml(c.flat)} • ${escapeHtml(c.name || "Tenant")}</div>
          <div class="compact-row-sub">Bill: ৳${formatMoney(c.bill)} • Paid: ৳${formatMoney(c.paid)}</div>
        </div>
        <div class="compact-row-right">
          <strong class="text-maroon num">৳${formatMoney(c.due)}</strong>
          <button class="btn btn-xs btn-whatsapp" type="button" title="WhatsApp Reminder">💬</button>
          <button class="btn btn-xs btn-primary" type="button">Pay</button>
        </div>
      `;
      row.querySelector(".btn-whatsapp").onclick = () => sendWhatsApp(c.flat);
      row.querySelector(".btn-primary").onclick = () => openPaymentModal(c.flat);
      dueListEl.appendChild(row);
    });
  }

  // Recent Financial Activity (Payments + Expenses combined)
  const actEl = document.getElementById("dashRecentActivityList");
  const combined = [
    ...allPayments.map(p => ({
      type: "income",
      title: `Payment • Flat ${p.flat} (${p.customer || "Tenant"})`,
      sub: `${p.date} • ${p.method || "Cash"}${p.billingMonth ? ` • ${p.billingMonth}` : ""}`,
      amount: Number(p.amount) || 0,
      ts: p.clientTimestamp || 0
    })),
    ...allExpenses.map(ex => ({
      type: "expense",
      title: `Expense • ${ex.title}`,
      sub: `${ex.date} • ${ex.category || "Maintenance"} • ${ex.billingMonth}`,
      amount: Number(ex.amount) || 0,
      ts: ex.clientTimestamp || 0
    }))
  ].sort((a, b) => b.ts - a.ts).slice(0, 6);

  actEl.innerHTML = "";
  if (combined.length === 0) {
    actEl.innerHTML = `<p style="font-size:0.84rem;color:var(--text-muted);padding:12px 0;">No payment or expense transactions recorded yet.</p>`;
  } else {
    combined.forEach(item => {
      const row = document.createElement("div");
      row.className = "compact-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">${escapeHtml(item.title)}</div>
          <div class="compact-row-sub">${escapeHtml(item.sub)}</div>
        </div>
        <strong class="num ${item.type === "income" ? "text-success" : "text-maroon"}">
          ${item.type === "income" ? "+" : "−"}৳${formatMoney(item.amount)}
        </strong>
      `;
      actEl.appendChild(row);
    });
  }
}

function renderFlatsTab(month = getMonthString()) {
  const monthCustomers = getCurrentMonthCustomers(month);
  const q = (document.getElementById("flatsSearchInput").value || "").trim().toLowerCase();

  const filtered = monthCustomers.filter(c => {
    const matchBlock = activeFlatsBlock === "All" || c.flat.toUpperCase().startsWith(activeFlatsBlock + "-");
    const matchSearch = !q ||
      c.flat.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.meter.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q);
    const matchStatus = activeFlatsStatus === "Due"
      ? c.due > 0
      : activeFlatsStatus === "Paid"
        ? (c.due <= 0 && c.bill > 0)
        : activeFlatsStatus === "Partial"
          ? (c.due > 0 && c.paid > 0)
          : true;
    return matchBlock && matchSearch && matchStatus;
  });

  document.getElementById("flatsResultCountLabel").textContent = `${filtered.length} Flats`;
  const grid = document.getElementById("flatsDirectoryGrid");
  grid.innerHTML = "";
  filtered.forEach(c => grid.appendChild(buildFlatCardElement(c)));
}

function renderReadingsTab(month = getMonthString()) {
  document.getElementById("readingsRatePill").textContent =
    `Default Rate: ৳${appSettings.defaultGasRate}/u • Service Charge: ৳${appSettings.defaultServiceCharge}`;

  const search = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const monthCustomers = getCurrentMonthCustomers(month);

  const filtered = monthCustomers.filter(c => {
    const matchesSearch = !search ||
      c.flat.toLowerCase().includes(search) ||
      c.name.toLowerCase().includes(search) ||
      c.meter.toLowerCase().includes(search) ||
      c.mobile.toLowerCase().includes(search);

    const matchesFilter = activeRegisterFilter === "Due"
      ? c.due > 0
      : activeRegisterFilter === "Paid"
        ? (c.due <= 0 && c.bill > 0)
        : activeRegisterFilter === "Partial"
          ? (c.due > 0 && c.paid > 0)
          : true;

    return matchesSearch && matchesFilter;
  });

  document.getElementById("resultCountLabel").textContent = `${filtered.length} Flats`;

  const container = document.getElementById("flatsList");
  const tbody = document.getElementById("flatsTableBody");
  const tfoot = document.getElementById("flatsTableFoot");
  container.innerHTML = "";
  tbody.innerHTML = "";
  tfoot.innerHTML = "";

  let sumUnits = 0, sumPrevDue = 0, sumBill = 0, sumPaid = 0, sumDue = 0;

  filtered.forEach(c => {
    const { cls, text } = getBadgeInfo(c);
    sumUnits += c.unit;
    sumPrevDue += c.previousDue;
    sumBill += c.bill;
    sumPaid += c.paid;
    sumDue += c.due;

    container.appendChild(buildFlatCardElement(c));

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="flat-badge">${escapeHtml(c.flat)}</span></td>
      <td>
        <strong>${escapeHtml(c.name || "Unassigned")}</strong>
        ${c.mobile ? `<div style="font-size:0.74rem;color:var(--text-muted);">${escapeHtml(c.mobile)}</div>` : ""}
      </td>
      <td><code>${escapeHtml(c.meter)}</code></td>
      <td class="num">${c.previous.toFixed(2)}</td>
      <td class="num">${c.current.toFixed(2)}</td>
      <td class="num"><strong>${c.unit.toFixed(2)}</strong></td>
      <td class="num">৳${c.previousDue.toFixed(0)}</td>
      <td class="num"><strong>৳${c.bill.toFixed(0)}</strong></td>
      <td class="num text-success">${c.paid > 0 ? `৳${c.paid.toFixed(0)}` : "—"}</td>
      <td class="num"><strong class="${c.due > 0 ? "text-maroon" : "text-success"}">৳${c.due.toFixed(0)}</strong></td>
      <td><span class="status-badge ${cls}">${text}</span></td>
      <td>
        <div class="table-actions-cell">
          <button class="btn btn-xs btn-outline" type="button" data-action="hist" title="Flat History">📜</button>
          <button class="btn btn-xs btn-whatsapp" type="button" data-action="wa" title="WhatsApp Bill">💬</button>
          <button class="btn btn-xs btn-outline" type="button" data-action="new" title="New Entry">➕</button>
          <button class="btn btn-xs btn-outline" type="button" data-action="edit" title="Update">✏️</button>
          <button class="btn btn-xs btn-primary" type="button" data-action="pay" title="Record Payment">💳</button>
        </div>
      </td>
    `;
    tr.querySelector('[data-action="hist"]').onclick = () => openFlatHistoryModal(c.flat);
    tr.querySelector('[data-action="wa"]').onclick = () => sendWhatsApp(c.flat);
    tr.querySelector('[data-action="new"]').onclick = () => openEntryModal(c.flat, true);
    tr.querySelector('[data-action="edit"]').onclick = () => openEntryModal(c.flat, false);
    tr.querySelector('[data-action="pay"]').onclick = () => openPaymentModal(c.flat);
    tbody.appendChild(tr);
  });

  tfoot.innerHTML = `
    <tr>
      <td colspan="5">TOTAL (${filtered.length} Flats)</td>
      <td class="num">${sumUnits.toFixed(2)} u</td>
      <td class="num">৳${Math.round(sumPrevDue).toLocaleString("en-US")}</td>
      <td class="num">৳${Math.round(sumBill).toLocaleString("en-US")}</td>
      <td class="num text-success">৳${Math.round(sumPaid).toLocaleString("en-US")}</td>
      <td class="num text-maroon">৳${Math.round(sumDue).toLocaleString("en-US")}</td>
      <td colspan="2"></td>
    </tr>
  `;
}

function renderAccountsTab(month = getMonthString()) {
  const monthCustomers = getCurrentMonthCustomers(month);
  const stats = getDashboardStats(month);

  // 4A. Payment Collection & Ledger
  const scopedPayments = paymentScope === "month"
    ? allPayments.filter(p => String(p.billingMonth || "").trim().toLowerCase() === month.trim().toLowerCase())
    : allPayments;
  const scopedSum = scopedPayments.reduce((a, p) => a + (Number(p.amount) || 0), 0);

  document.getElementById("accountsPaymentSummaryBar").innerHTML = `
    <div><span>Transactions:</span> <strong>${scopedPayments.length}</strong></div>
    <div><span>Total Collected (${paymentScope === "month" ? escapeHtml(month) : "All Months"}):</span> <strong class="text-success">৳${formatMoney(scopedSum)}</strong></div>
  `;

  const payListEl = document.getElementById("accountsPaymentsList");
  payListEl.innerHTML = "";
  if (scopedPayments.length === 0) {
    payListEl.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">No payment transactions found.</p>`;
  } else {
    scopedPayments.forEach(p => {
      const row = document.createElement("div");
      row.className = "ledger-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">Flat ${escapeHtml(p.flat)} — ${escapeHtml(p.customer || "Customer")}</div>
          <div class="compact-row-sub">
            ${escapeHtml(p.date)} • ${escapeHtml(p.method || "Cash")}
            ${p.billingMonth ? ` • Bill: <strong>${escapeHtml(p.billingMonth)}</strong>` : ""}
            ${p.remarks ? ` • ${escapeHtml(p.remarks)}` : ""}
          </div>
        </div>
        <strong class="text-success num" style="font-size:1rem;">+৳${formatMoney(p.amount)}</strong>
      `;
      payListEl.appendChild(row);
    });
  }

  // 4B. Paid & Unpaid Bills
  const paidBills = monthCustomers.filter(c => c.due <= 0 && c.bill > 0);
  const unpaidBills = monthCustomers.filter(c => c.due > 0).sort((a, b) => b.due - a.due);

  document.getElementById("paidPanelCount").textContent = paidBills.length;
  document.getElementById("paidPanelTotal").textContent = formatBdtShort(paidBills.reduce((a, c) => a + c.paid, 0));
  document.getElementById("unpaidPanelCount").textContent = unpaidBills.length;
  document.getElementById("unpaidPanelTotal").textContent = formatBdtShort(unpaidBills.reduce((a, c) => a + c.due, 0));

  const paidListEl = document.getElementById("paidBillsList");
  paidListEl.innerHTML = "";
  if (paidBills.length === 0) {
    paidListEl.innerHTML = `<p style="font-size:0.84rem;color:var(--text-muted);padding:12px 0;">No fully paid flats yet for ${escapeHtml(month)}.</p>`;
  } else {
    paidBills.forEach(c => {
      const row = document.createElement("div");
      row.className = "compact-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">Flat ${escapeHtml(c.flat)} • ${escapeHtml(c.name || "Tenant")}</div>
          <div class="compact-row-sub">${c.unit.toFixed(1)} u • Bill ৳${formatMoney(c.bill)}</div>
        </div>
        <strong class="text-success num">৳${formatMoney(c.paid)}</strong>
      `;
      paidListEl.appendChild(row);
    });
  }

  const unpaidListEl = document.getElementById("unpaidBillsList");
  unpaidListEl.innerHTML = "";
  if (unpaidBills.length === 0) {
    unpaidListEl.innerHTML = `<p style="font-size:0.84rem;color:var(--text-muted);padding:12px 0;">All bills are settled for ${escapeHtml(month)}!</p>`;
  } else {
    unpaidBills.forEach(c => {
      const row = document.createElement("div");
      row.className = "compact-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">Flat ${escapeHtml(c.flat)} • ${escapeHtml(c.name || "Tenant")}</div>
          <div class="compact-row-sub">Bill ৳${formatMoney(c.bill)} • Paid ৳${formatMoney(c.paid)}</div>
        </div>
        <div class="compact-row-right">
          <strong class="text-maroon num">৳${formatMoney(c.due)}</strong>
          <button class="btn btn-xs btn-primary" type="button">Pay</button>
        </div>
      `;
      row.querySelector("button").onclick = () => openPaymentModal(c.flat);
      unpaidListEl.appendChild(row);
    });
  }

  // 4C. Due Collection Desk
  document.getElementById("dueDeskTotal").textContent = formatBdtShort(stats.totalDue);
  const dueDeskEl = document.getElementById("dueCollectionList");
  dueDeskEl.innerHTML = "";
  if (unpaidBills.length === 0) {
    dueDeskEl.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">Zero outstanding dues for ${escapeHtml(month)}.</p>`;
  } else {
    unpaidBills.forEach(c => {
      const row = document.createElement("div");
      row.className = "ledger-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">Flat ${escapeHtml(c.flat)} — ${escapeHtml(c.name || "Unassigned")}</div>
          <div class="compact-row-sub">
            Meter: ${escapeHtml(c.meter)}${c.mobile ? ` • ${escapeHtml(c.mobile)}` : ""} • Total Bill: ৳${formatMoney(c.bill)} • Paid: ৳${formatMoney(c.paid)}
          </div>
        </div>
        <div class="compact-row-right">
          <strong class="text-maroon num" style="font-size:1rem;">৳${formatMoney(c.due)}</strong>
          <button class="btn btn-xs btn-whatsapp" type="button" title="Send WhatsApp Bill">💬 Remind</button>
          <button class="btn btn-xs btn-primary" type="button">💳 Collect</button>
        </div>
      `;
      row.querySelector(".btn-whatsapp").onclick = () => sendWhatsApp(c.flat);
      row.querySelector(".btn-primary").onclick = () => openPaymentModal(c.flat);
      dueDeskEl.appendChild(row);
    });
  }

  // 4D. Monthly Income & Expense
  const monthExpenses = getMonthExpenses(month);
  document.getElementById("ieIncomeVal").textContent = formatBdtShort(stats.totalPaid);
  document.getElementById("ieExpenseVal").textContent = formatBdtShort(stats.totalExpense);
  document.getElementById("ieExpenseCountSub").textContent = `${monthExpenses.length} expense items in ${month}`;
  document.getElementById("ieNetVal").textContent = formatBdtShort(stats.netBalance);

  const expListEl = document.getElementById("expensesList");
  expListEl.innerHTML = "";
  if (monthExpenses.length === 0) {
    expListEl.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:24px 0;">No expenses recorded for ${escapeHtml(month)}.</p>`;
  } else {
    monthExpenses.forEach(ex => {
      const row = document.createElement("div");
      row.className = "ledger-row";
      row.innerHTML = `
        <div class="compact-row-left">
          <div class="compact-row-title">${escapeHtml(ex.title)}</div>
          <div class="compact-row-sub">${escapeHtml(ex.date)} • ${escapeHtml(ex.category)}${ex.remarks ? ` • ${escapeHtml(ex.remarks)}` : ""}</div>
        </div>
        <div class="compact-row-right">
          <strong class="text-maroon num">−৳${formatMoney(ex.amount)}</strong>
          <button class="btn btn-xs btn-outline" type="button" title="Delete expense">🗑️</button>
        </div>
      `;
      row.querySelector("button").onclick = () => deleteExpenseRecord(ex.id);
      expListEl.appendChild(row);
    });
  }
}

function renderReportsTab(month = getMonthString()) {
  const stats = getDashboardStats(month);
  document.getElementById("repMonth").textContent = month;
  document.getElementById("reTotalFlats").textContent = stats.totalFlats;
  document.getElementById("reTotalUnits").textContent = `${stats.totalUnits.toFixed(2)} u`;
  document.getElementById("reTotalBill").textContent = `৳${formatMoney(stats.totalBill)}`;
  document.getElementById("reTotalPaid").textContent = `৳${formatMoney(stats.totalPaid)}`;
  document.getElementById("reTotalDue").textContent = `৳${formatMoney(stats.totalDue)}`;
  document.getElementById("reTotalExpense").textContent = `৳${formatMoney(stats.totalExpense)}`;
  document.getElementById("reNetBalance").textContent = `৳${formatMoney(stats.netBalance)}`;
  document.getElementById("rePaidCount").textContent = stats.paidCustomers;
  document.getElementById("reDueCount").textContent = stats.dueCustomers;

  document.getElementById("receiptTextPreview").textContent = `================================
        JAMILA BHAVAN-1
 Gas Meter Management System
================================

Billing Month : ${month}

Total Flats   : ${stats.totalFlats}
Total Units   : ${stats.totalUnits.toFixed(2)} u
Total Billed  : ৳${stats.totalBill.toFixed(2)}
Collected     : ৳${stats.totalPaid.toFixed(2)}
Total Due     : ৳${stats.totalDue.toFixed(2)}
Expenses      : ৳${stats.totalExpense.toFixed(2)}
Net Cash Flow : ৳${stats.netBalance.toFixed(2)}
-------------------------------
Paid Flats    : ${stats.paidCustomers}
Due Flats     : ${stats.dueCustomers}

================================
Generated By: ${appSettings.collectorName || "Rezaul Haque"}
Jamila Bhavan-1 Management`;

  renderYearlySummary();
}

function renderYearlySummary() {
  const yr = selectedSummaryYear || currentYear || 2026;
  const tbody = document.getElementById("yearlySummaryBody");
  const tfoot = document.getElementById("yearlySummaryFoot");
  tbody.innerHTML = "";
  tfoot.innerHTML = "";

  let yrUnits = 0, yrBilled = 0, yrPaid = 0, yrExpense = 0, yrNet = 0, yrDue = 0;

  MONTHS.forEach(mName => {
    const label = `${mName} ${yr}`;
    const s = getDashboardStats(label);
    yrUnits += s.totalUnits;
    yrBilled += s.totalBill;
    yrPaid += s.totalPaid;
    yrExpense += s.totalExpense;
    yrNet += s.netBalance;
    yrDue += s.totalDue;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${escapeHtml(label)}</strong></td>
      <td class="num">${s.totalUnits.toFixed(2)}</td>
      <td class="num">৳${Math.round(s.totalBill).toLocaleString("en-US")}</td>
      <td class="num text-success">৳${Math.round(s.totalPaid).toLocaleString("en-US")}</td>
      <td class="num text-maroon">৳${Math.round(s.totalExpense).toLocaleString("en-US")}</td>
      <td class="num"><strong>৳${Math.round(s.netBalance).toLocaleString("en-US")}</strong></td>
      <td class="num ${s.totalDue > 0 ? "text-maroon" : "text-success"}">৳${Math.round(s.totalDue).toLocaleString("en-US")}</td>
    `;
    tbody.appendChild(tr);
  });

  tfoot.innerHTML = `
    <tr>
      <td>ANNUAL TOTAL (${yr})</td>
      <td class="num">${yrUnits.toFixed(2)} u</td>
      <td class="num">৳${Math.round(yrBilled).toLocaleString("en-US")}</td>
      <td class="num text-success">৳${Math.round(yrPaid).toLocaleString("en-US")}</td>
      <td class="num text-maroon">৳${Math.round(yrExpense).toLocaleString("en-US")}</td>
      <td class="num">৳${Math.round(yrNet).toLocaleString("en-US")}</td>
      <td class="num text-maroon">৳${Math.round(yrDue).toLocaleString("en-US")}</td>
    </tr>
  `;
}

// ==================================================
// 10. FLAT-WISE BILLING HISTORY MODAL
// ==================================================
function openFlatHistoryModal(flat) {
  const meta = FIXED_FLATS.find(f => f.flat.toUpperCase() === flat.toUpperCase()) || { flat, meter: "" };
  const master = masterCustomersMap[flat.toUpperCase()] || {};

  const flatBills = allMonthlyBills
    .filter(b => String(b.flat || "").trim().toUpperCase() === flat.toUpperCase())
    .map(b => ({ ...computeBillFields(b), billingMonth: b.billingMonth || "" }))
    .sort((a, b) => parseMonthOrder(b.billingMonth) - parseMonthOrder(a.billingMonth));

  const flatPayments = allPayments
    .filter(p => String(p.flat || "").trim().toUpperCase() === flat.toUpperCase());

  const totalBilled = flatBills.reduce((acc, b) => acc + b.bill, 0);
  const totalPaid = flatBills.reduce((acc, b) => acc + b.paid, 0);
  const latestDue = flatBills[0] ? flatBills[0].due : (Number(master.due) || 0);

  document.getElementById("flatHistoryTitle").textContent = `Flat ${flat} — Billing & Payment History`;
  document.getElementById("flatHistorySubtitle").textContent =
    `Tenant: ${master.name || flatBills[0]?.name || "Unassigned"} • Meter: ${meta.meter}${master.mobile ? ` • ${master.mobile}` : ""}`;

  const billsRows = flatBills.length === 0
    ? `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:16px;">No monthly bills recorded yet for Flat ${escapeHtml(flat)}.</td></tr>`
    : flatBills.map(b => {
      const { cls, text } = getBadgeInfo(b);
      return `
        <tr>
          <td><strong>${escapeHtml(b.billingMonth)}</strong></td>
          <td class="num">${b.previous.toFixed(1)} → ${b.current.toFixed(1)}</td>
          <td class="num">${b.unit.toFixed(1)} u</td>
          <td class="num">৳${Math.round(b.bill)}</td>
          <td class="num text-success">৳${Math.round(b.paid)}</td>
          <td class="num ${b.due > 0 ? "text-maroon" : "text-success"}">৳${Math.round(b.due)}</td>
          <td><span class="status-badge ${cls}">${text}</span></td>
        </tr>
      `;
    }).join("");

  const paymentsHtml = flatPayments.length === 0
    ? `<p style="font-size:0.84rem;color:var(--text-muted);">No payments recorded for Flat ${escapeHtml(flat)}.</p>`
    : flatPayments.map(p => `
      <div class="compact-row">
        <div class="compact-row-left">
          <div class="compact-row-title">${escapeHtml(p.date)} • ${escapeHtml(p.method || "Cash")}</div>
          <div class="compact-row-sub">${p.billingMonth ? `Month: ${escapeHtml(p.billingMonth)}` : ""}${p.remarks ? ` • ${escapeHtml(p.remarks)}` : ""}</div>
        </div>
        <strong class="text-success num">+৳${formatMoney(p.amount)}</strong>
      </div>
    `).join("");

  document.getElementById("flatHistoryBody").innerHTML = `
    <div class="flat-history-summary">
      <div><small>Total Billed (${flatBills.length} mos)</small><strong>৳${formatMoney(totalBilled)}</strong></div>
      <div><small>Total Paid</small><strong class="text-success">৳${formatMoney(totalPaid)}</strong></div>
      <div><small>Current Due</small><strong class="${latestDue > 0 ? "text-maroon" : "text-success"}">৳${formatMoney(latestDue)}</strong></div>
    </div>
    <div>
      <h4 style="font-size:0.9rem;color:var(--navy);margin-bottom:8px;">Monthly Bills</h4>
      <div class="flats-table-wrap">
        <table class="register-data-table" style="min-width:520px;">
          <thead>
            <tr>
              <th>Month</th>
              <th class="num">Readings</th>
              <th class="num">Units</th>
              <th class="num">Total Bill</th>
              <th class="num">Paid</th>
              <th class="num">Due</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${billsRows}</tbody>
        </table>
      </div>
    </div>
    <div>
      <h4 style="font-size:0.9rem;color:var(--navy);margin-bottom:8px;">Payment Transactions (${flatPayments.length})</h4>
      <div class="compact-list">${paymentsHtml}</div>
    </div>
  `;

  openModal("flatHistoryModal");
}

// ==================================================
// 11. WHATSAPP MESSAGE (EXACT PRESERVED FORMAT)
// ==================================================
function sendWhatsApp(flat) {
  const m = getMonthString();
  const c = getCurrentMonthCustomers(m).find(x => x.flat === flat);
  if (!c) return;

  if (!c.mobile) {
    showToast(`Mobile number not found for Flat ${c.flat}`);
    return;
  }

  const tenantName = (c.name || "").trim() || "Tenant";
  const unit = c.unit > 0 ? c.unit : Math.max(0, c.current - c.previous);
  const rate = c.gasRate > 0 ? c.gasRate : 290;
  const gasBill = unit * rate;
  const totalBill = c.bill > 0 ? c.bill : Math.max(0, gasBill + c.serviceCharge + c.previousDue + c.lateFee - c.discount);

  const message = `━━━━━━━━━━━━━━━━━━
JAMILA BHAVAN
GAS BILL
━━━━━━━━━━━━━━━━━━

Dear ${tenantName},

Flat: ${c.flat}
Meter: ${c.meter}
Billing Month: ${m}

Total Unit: ${unit.toFixed(2)}
Gas Bill: ৳${formatMoney(gasBill)}
Previous Due: ৳${formatMoney(c.previousDue)}

*💵 TOTAL BILL: ৳${formatMoney(totalBill)}*

Please pay the bill within the due time.

Thank you.
━━━━━━━━━━━━━━━━━━`;

  let cleanPhone = c.mobile.replace(/\D/g, "");
  if (cleanPhone && !cleanPhone.startsWith("88")) {
    cleanPhone = "88" + cleanPhone;
  }
  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  window.open(url, "_blank", "noopener");
}

// ==================================================
// 12. BACKUP & RESTORE (COMPATIBLE WITH ANDROID JSON)
// ==================================================
function buildExportJson() {
  const customers = FIXED_FLATS.map(meta => {
    const existing = masterCustomersMap[meta.flat.toUpperCase()];
    return existing ? computeBillFields({ ...existing, flat: meta.flat, meter: existing.meter || meta.meter }) : {
      flat: meta.flat, meter: meta.meter, name: "", mobile: "", previous: 0, current: 0,
      unit: 0, gasRate: 290, serviceCharge: 0, previousDue: 0, discount: 0, lateFee: 0,
      bill: 0, paid: 0, due: 0, status: "Active", readingDate: "", remarks: ""
    };
  });

  const monthlyBills = allMonthlyBills.map(b => ({
    ...computeBillFields(b),
    billingMonth: b.billingMonth || getMonthString()
  }));

  const paymentHistory = allPayments.map(p => ({
    flat: p.flat || "",
    customer: p.customer || "",
    amount: Number(p.amount) || 0,
    date: p.date || "",
    billingMonth: p.billingMonth || "",
    method: p.method || "Cash",
    remarks: p.remarks || ""
  }));

  const expenses = allExpenses.map(ex => ({
    title: ex.title || "",
    category: ex.category || "Maintenance",
    amount: Number(ex.amount) || 0,
    date: ex.date || "",
    billingMonth: ex.billingMonth || "",
    remarks: ex.remarks || ""
  }));

  return JSON.stringify({
    building: "Jamila Bhavan-1",
    version: "4.0",
    customers,
    monthlyBills,
    paymentHistory,
    expenses,
    settings: appSettings
  }, null, 2);
}

async function handleImportJson() {
  if (!activeUser || !requireAdminUnlocked() || isRestoringJson) return;
  const raw = (document.getElementById("importJsonInput").value || "").trim();
  if (!raw) {
    showToast("Paste or choose a JSON backup file first");
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (_) {
    showToast("Invalid JSON format");
    return;
  }

  isRestoringJson = true;
  const btn = document.getElementById("importJsonBtn");
  btn.disabled = true;

  const uid = activeUser.uid;
  const userDoc = doc(db, "users", uid);
  setSyncStatus("syncing", "Restoring backup to Firebase...");

  try {
    const tasks = [];
    if (Array.isArray(parsed.customers)) {
      parsed.customers.forEach(c => {
        if (!c.flat) return;
        const norm = computeBillFields(c);
        const ref = doc(userDoc, "customers", toFirestoreDocId(norm.flat));
        tasks.push(upsertDoc(ref, buildCustomerCreateMap(uid, norm), buildCustomerUpdateMap(norm)));
      });
    }
    if (Array.isArray(parsed.monthlyBills)) {
      parsed.monthlyBills.forEach(b => {
        if (!b.flat) return;
        const month = b.billingMonth || "September 2026";
        const norm = { ...computeBillFields(b), billingMonth: month };
        const ref = doc(userDoc, "monthly_bills", toFirestoreDocId(`${norm.flat}_${month}`));
        tasks.push(upsertDoc(ref, buildMonthlyBillCreateMap(uid, norm), buildMonthlyBillUpdateMap(norm)));
      });
    }
    if (Array.isArray(parsed.paymentHistory)) {
      const baseTs = Date.now();
      parsed.paymentHistory.forEach((p, idx) => {
        if (!p.flat || !(Number(p.amount) > 0)) return;
        const ts = baseTs + idx;
        const payId = toFirestoreDocId(`import_${p.flat}_${ts}`);
        const ref = doc(userDoc, "payments", payId);
        tasks.push(setDoc(ref, buildPaymentCreateMap(uid, { ...p, clientTimestamp: ts })));
      });
    }
    if (Array.isArray(parsed.expenses)) {
      const baseTs = Date.now();
      parsed.expenses.forEach((ex, idx) => {
        if (!ex.title || !(Number(ex.amount) > 0)) return;
        const ts = baseTs + idx;
        const expId = toFirestoreDocId(`import_exp_${ts}`);
        const ref = doc(userDoc, "expenses", expId);
        tasks.push(setDoc(ref, buildExpenseCreateMap(uid, { ...ex, clientTimestamp: ts })));
      });
    }
    if (parsed.settings && typeof parsed.settings === "object") {
      const setRef = doc(userDoc, "settings", "billing_defaults");
      tasks.push(upsertDoc(setRef, buildSettingsCreateMap(uid, parsed.settings), buildSettingsUpdateMap(parsed.settings)));
    }

    await Promise.all(tasks);
    setSyncStatus("synced", "Firebase Firestore Connected & Synced");
    showToast("Backup restored & synced to Firebase");
  } catch (err) {
    console.error("Restore error:", err);
    setSyncStatus("error", `Restore error: ${err.message}`);
    showToast("Restore failed: " + err.message);
  } finally {
    isRestoringJson = false;
    btn.disabled = false;
  }
}

// ==================================================
// 13. PRINT TABLE & A4 LANDSCAPE PDF EXPORT
// ==================================================
function printMonthlyTableHtml() {
  const month = getMonthString();
  const customers = getCurrentMonthCustomers(month);
  const stats = getDashboardStats(month);

  const rowsHtml = customers.map((c, idx) => {
    const unit = c.unit > 0 ? c.unit : Math.max(0, c.current - c.previous);
    const rate = c.gasRate > 0 ? c.gasRate : 290;
    const gasBill = unit * rate;
    const totalBill = c.bill > 0 ? c.bill : Math.max(0, gasBill + c.serviceCharge + c.previousDue + c.lateFee - c.discount);
    const currentDue = Math.max(0, totalBill - c.paid);
    const dueClass = currentDue > 0 ? "due" : "paid";
    const paidStr = c.paid > 0 ? Math.round(c.paid).toString() : "-";
    const dueStr = currentDue > 0 ? Math.round(currentDue).toString() : "0";

    return `
      <tr>
        <td class="c">${idx + 1}</td>
        <td class="c flat">${escapeHtml(c.flat)}</td>
        <td class="l">${escapeHtml(c.name || "-")}</td>
        <td class="c mono">${escapeHtml(c.meter)}</td>
        <td class="r">${c.previous.toFixed(2)}</td>
        <td class="r">${c.current.toFixed(2)}</td>
        <td class="r b">${unit.toFixed(2)}</td>
        <td class="r">${Math.round(gasBill)}</td>
        <td class="r">${Math.round(c.previousDue)}</td>
        <td class="r b">${Math.round(totalBill)}</td>
        <td class="r paid">${paidStr}</td>
        <td class="r ${dueClass}">${dueStr}</td>
        <td></td>
        <td></td>
      </tr>
    `;
  }).join("\n");

  const win = window.open("", "_blank");
  if (!win) {
    showToast("Allow popups to open the printable A4 table");
    return;
  }

  win.document.write(`<!DOCTYPE html>
  <html>
  <head>
  <meta charset="utf-8" />
  <title>Jamila Bhavan Monthly Gas Register - ${escapeHtml(month)}</title>
  <style>
    @page { size: A4 landscape; margin: 8mm; }
    body { font-family: Arial, sans-serif; margin: 0; color: #0f172a; font-size: 10px; }
    h1 { color: #0F2942; text-align: center; margin: 0 0 2px 0; font-size: 16px; }
    .sub { text-align: center; color: #475569; margin: 0 0 8px 0; font-size: 10px; }
    .meta { display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 6px; font-size: 10.5px; color: #0F2942; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th, td { border: 1px solid #94a3b8; padding: 4px 3px; word-wrap: break-word; }
    th { background-color: #EAF0F7; color: #0F2942; font-weight: bold; text-align: center; font-size: 9.5px; }
    tbody tr:nth-child(even) { background-color: #f8fafc; }
    .c { text-align: center; }
    .l { text-align: left; }
    .r { text-align: right; }
    .b { font-weight: bold; }
    .flat { font-weight: bold; color: #0F2942; }
    .mono { font-family: monospace; font-size: 9px; }
    .paid { color: #166534; font-weight: bold; }
    .due { color: #7C1D2E; font-weight: bold; }
    .total-row td { background-color: #EAF0F7; font-weight: bold; border-top: 2px solid #0F2942; }
    .sigs { display: flex; justify-content: space-between; margin-top: 28px; padding: 0 16px; font-size: 9.5px; color: #334155; }
    .sig-box { border-top: 1px solid #475569; width: 170px; text-align: center; padding-top: 4px; }
  </style>
  </head>
  <body>
    <h1>JAMILA BHAVAN-1 (GAS METER MANAGEMENT)</h1>
    <p class="sub">Model City, Mouchak, Kaliakair, Gazipur &nbsp;|&nbsp; Monthly Collection &amp; Meter Reading Register</p>
    <div class="meta">
      <span>Billing Month: ${escapeHtml(month)}</span>
      <span>Total Flats: ${stats.totalFlats} &nbsp;|&nbsp; Paid: ${stats.paidCustomers} &nbsp;|&nbsp; Due: ${stats.dueCustomers}</span>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width: 3%;">SL</th>
          <th style="width: 5%;">Flat</th>
          <th style="width: 14%;">Tenant Name</th>
          <th style="width: 11%;">Meter No</th>
          <th style="width: 6%;">Prev</th>
          <th style="width: 6%;">Curr</th>
          <th style="width: 6%;">Unit</th>
          <th style="width: 7%;">Gas Bill</th>
          <th style="width: 7%;">Prev Due</th>
          <th style="width: 8%;">Total Bill</th>
          <th style="width: 7%;">Paid (৳)</th>
          <th style="width: 7%;">Due (৳)</th>
          <th style="width: 6%;">Memo #</th>
          <th style="width: 7%;">Sign/Tick</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr class="total-row">
          <td colspan="6" class="l">TOTAL (${stats.totalFlats} Flats)</td>
          <td class="r">${stats.totalUnits.toFixed(2)}</td>
          <td colspan="2"></td>
          <td class="r">${Math.round(stats.totalBill)}</td>
          <td class="r paid">${Math.round(stats.totalPaid)}</td>
          <td class="r due">${Math.round(stats.totalDue)}</td>
          <td colspan="2"></td>
        </tr>
      </tbody>
    </table>
    <div class="sigs">
      <div class="sig-box">Prepared By: ${escapeHtml(appSettings.collectorName || "Rezaul Haque")}</div>
      <div class="sig-box">Verified / Collector Sign</div>
      <div class="sig-box">Building Owner Signature</div>
    </div>
    <script>window.onload = function(){ window.print(); };</script>
  </body>
  </html>`);
  win.document.close();
}

function generateHighQualityPdf() {
  if (typeof window.jspdf === "undefined" || typeof window.jspdf.jsPDF === "undefined") {
    showToast("PDF library is loading, please try again in a moment.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const docPdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4"
  });

  const billingMonth = getMonthString();
  const customers = getCurrentMonthCustomers(billingMonth);
  const totalFlats = customers.length;

  let totalUnits = 0, totalGasBill = 0, totalPrevDue = 0, totalBill = 0, totalPaid = 0, totalDue = 0;

  const tableData = customers.map(c => {
    const unit = c.unit > 0 ? c.unit : Math.max(0, c.current - c.previous);
    const rate = c.gasRate > 0 ? c.gasRate : 290;
    const gasBill = unit * rate;
    const b = c.bill > 0 ? c.bill : Math.max(0, gasBill + c.serviceCharge + c.previousDue + c.lateFee - c.discount);
    const due = Math.max(0, b - c.paid);

    totalUnits += unit;
    totalGasBill += gasBill;
    totalPrevDue += c.previousDue;
    totalBill += b;
    totalPaid += c.paid;
    totalDue += due;

    return [
      c.flat,
      c.name || "—",
      c.meter,
      c.previous.toFixed(2),
      c.current.toFixed(2),
      unit.toFixed(2),
      Math.round(gasBill).toString(),
      Math.round(c.previousDue).toString(),
      Math.round(b).toString(),
      c.paid > 0 ? Math.round(c.paid).toString() : "-",
      due > 0 ? Math.round(due).toString() : "0",
      "",
      ""
    ];
  });

  tableData.push([
    `TOTAL (${totalFlats})`, "", "", "", "",
    totalUnits.toFixed(2),
    Math.round(totalGasBill).toString(),
    Math.round(totalPrevDue).toString(),
    Math.round(totalBill).toString(),
    Math.round(totalPaid).toString(),
    Math.round(totalDue).toString(),
    "", ""
  ]);

  docPdf.autoTable({
    head: [[
      "Flat", "Tenant Name", "Meter No", "Prev", "Curr", "Unit",
      "Gas Bill", "Prev Due", "Total Bill", "Paid", "Due", "Memo #", "Sign / Tick"
    ]],
    body: tableData,
    startY: 28,
    margin: { top: 28, left: 10, right: 10, bottom: 22 },
    styles: {
      fontSize: 8,
      cellPadding: 1.8,
      lineColor: [200, 210, 220],
      lineWidth: 0.2,
      textColor: [15, 23, 42]
    },
    headStyles: {
      fillColor: [15, 41, 66],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      fontSize: 8.5
    },
    columnStyles: {
      0: { halign: "center", fontStyle: "bold", cellWidth: 16 },
      1: { halign: "left", cellWidth: 38 },
      2: { halign: "center", cellWidth: 30, fontSize: 7.5 },
      3: { halign: "right", cellWidth: 16 },
      4: { halign: "right", cellWidth: 16 },
      5: { halign: "right", fontStyle: "bold", cellWidth: 16 },
      6: { halign: "right", cellWidth: 20 },
      7: { halign: "right", cellWidth: 20 },
      8: { halign: "right", fontStyle: "bold", cellWidth: 24 },
      9: { halign: "right", cellWidth: 20 },
      10: { halign: "right", fontStyle: "bold", cellWidth: 20 },
      11: { halign: "center", cellWidth: 18 },
      12: { halign: "center", cellWidth: 18 }
    },
    didParseCell: function(data) {
      if (data.row.index === tableData.length - 1) {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fillColor = [234, 240, 247];
        data.cell.styles.textColor = [15, 41, 66];
      }
    },
    didDrawPage: function() {
      docPdf.setFontSize(14);
      docPdf.setFont("helvetica", "bold");
      docPdf.setTextColor(15, 41, 66);
      docPdf.text("JAMILA BHAVAN-1 (GAS METER MANAGEMENT)", 148.5, 10, { align: "center" });

      docPdf.setFontSize(8.5);
      docPdf.setFont("helvetica", "normal");
      docPdf.setTextColor(70, 80, 95);
      docPdf.text("Model City, Mouchak, Kaliakair, Gazipur  |  Monthly Collection & Meter Reading Sheet", 148.5, 15, { align: "center" });

      docPdf.setFontSize(9);
      docPdf.setFont("helvetica", "bold");
      docPdf.setTextColor(124, 29, 46);
      docPdf.text(`Billing Month: ${billingMonth}   |   Total Flats: ${totalFlats}`, 10, 23);

      docPdf.setFont("helvetica", "normal");
      docPdf.setTextColor(100, 100, 100);
      docPdf.text(`Page ${docPdf.internal.getNumberOfPages()}`, 287, 23, { align: "right" });

      const pageHeight = docPdf.internal.pageSize.height || 210;
      docPdf.setDrawColor(180, 190, 200);
      docPdf.line(10, pageHeight - 14, 287, pageHeight - 14);

      docPdf.setFontSize(7.5);
      docPdf.setTextColor(100, 110, 120);
      docPdf.text(`Generated on: ${new Date().toLocaleString()}  |  Jamila Bhavan-1 Gas Meter Management System`, 10, pageHeight - 9);

      docPdf.text(`Prepared By: ${appSettings.collectorName || "Rezaul Haque"}`, 30, pageHeight - 4);
      docPdf.text("Collector Sign: ____________________", 130, pageHeight - 4);
      docPdf.text("Owner Signature: ____________________", 220, pageHeight - 4);
    }
  });

  const fileName = `Jamila_Bhavan_Gas_Bill_${billingMonth.replace(/\s+/g, "_")}.pdf`;
  docPdf.save(fileName);
  showToast(`Downloaded: ${fileName}`);
}

// ==================================================
// 14. MODAL HELPERS
// ==================================================
function openEntryModal(flat, isNew) {
  if (!requireAdminUnlocked()) return;
  entryModeIsNew = isNew;
  loadFlatIntoEntry(flat, isNew);
  openModal("entryModal");
}

function openPaymentModal(flat) {
  if (!requireAdminUnlocked()) return;
  loadFlatIntoPayment(flat);
  openModal("paymentModal");
}

function openExpenseModal() {
  if (!requireAdminUnlocked()) return;
  document.getElementById("expenseMonthSubtitle").textContent = `For Month: ${getMonthString()}`;
  document.getElementById("expTitle").value = "";
  document.getElementById("expAmount").value = "";
  document.getElementById("expDate").value = new Date().toISOString().slice(0, 10);
  document.getElementById("expRemarks").value = "";
  openModal("expenseModal");
}

window.openModal = function(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
};

window.closeModal = function(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("active");
};
