
import { auth, db, onAuthStateChanged } from "./firebase.js";

import {
  collection,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let currentUser = null;
let lastActivity = Date.now();
let lastCheck = Date.now();
let pendingSeconds = 0;
let saving = false;

const INACTIVITY_LIMIT = 60 * 1000;
const SAVE_INTERVAL = 60;

function isPageActive() {
  return document.visibilityState === "visible" && document.hasFocus();
}

function recordActivity() {
  lastActivity = Date.now();
}

function getDateKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

async function saveStudyTime() {
  if (!currentUser || saving || pendingSeconds < 1) return;

  saving = true;

  const secondsToSave = pendingSeconds;
  pendingSeconds = 0;

  try {
    await addDoc(
      collection(db, "users", currentUser.uid, "studySessions"),
      {
        seconds: secondsToSave,
        minutes: secondsToSave / 60,
        dateKey: getDateKey(),
        source: "automatic",
        createdAt: serverTimestamp()
      }
    );
  } catch (error) {
    console.error("Could not save automatic study time:", error);
    pendingSeconds += secondsToSave;
  } finally {
    saving = false;
  }
}

function trackTime() {
  const now = Date.now();
  const elapsedSeconds = Math.floor((now - lastCheck) / 1000);
  lastCheck = now;

  if (
    currentUser &&
    isPageActive() &&
    now - lastActivity <= INACTIVITY_LIMIT
  ) {
    pendingSeconds += elapsedSeconds;
  }

  if (pendingSeconds >= SAVE_INTERVAL) {
    saveStudyTime();
  }
}

["pointerdown", "keydown", "scroll", "touchstart"].forEach((eventName) => {
  document.addEventListener(eventName, recordActivity, { passive: true });
});

document.addEventListener("visibilitychange", () => {
  lastCheck = Date.now();
  if (document.visibilityState === "visible") recordActivity();
  else saveStudyTime();
});

window.addEventListener("focus", () => {
  lastCheck = Date.now();
  recordActivity();
});

window.addEventListener("blur", () => {
  saveStudyTime();
});

window.addEventListener("pagehide", () => {
  trackTime();
  saveStudyTime();
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  lastActivity = Date.now();
  lastCheck = Date.now();
});

setInterval(trackTime, 1000);
