import "./study-tracker.js";
import {
  addDoc,
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDocs,
  onAuthStateChanged,
  serverTimestamp,
  signOut,
} from "./firebase.js";

const form = document.querySelector("#session-form");
const nameField = document.querySelector("#session-name");
const dateField = document.querySelector("#session-date");
const timeField = document.querySelector("#session-time");
const locationField = document.querySelector("#session-location");
const notesField = document.querySelector("#session-notes");
const reminderField = document.querySelector("#session-reminder");
const saveButton = document.querySelector("#save-session");
const formStatus = document.querySelector("#form-status");
const sessionList = document.querySelector("#session-list");
const emptyState = document.querySelector("#schedule-empty");
const noResults = document.querySelector("#schedule-no-results");
const searchField = document.querySelector("#schedule-search");
const reminderStatus = document.querySelector("#reminder-status");
const enableReminderButtons = [
  document.querySelector("#enable-reminders"),
  document.querySelector("#enable-reminders-inline"),
];
const toast = document.querySelector("#schedule-toast");
const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
let currentUser;
let sessions = [];
let toastTimeout;
let reminderInterval;
let reminderAudioContext;
const remindedSessions = new Set();

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

dateField.min = localDateValue();

function setFormStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3600);
}

function userSchedule() {
  return collection(db, "users", currentUser.uid, "schedule");
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase()).join("") || "ST";
}

function setUserIdentity(user) {
  const name = user.displayName || user.email || "Student";
  const userInitials = initials(name);
  document.querySelector("[data-user-name]").textContent = name;
  document.querySelector("[data-user-avatar]").textContent = userInitials;
  document.querySelector("[data-user-avatar-top]").textContent = userInitials;
}

function startDateTime(session) {
  if (!session.date || !session.time) return null;
  const start = new Date(`${session.date}T${session.time}:00`);
  return Number.isNaN(start.getTime()) ? null : start;
}

function sessionDateLabel(session) {
  const date = startDateTime(session);
  if (!date) return { day: "—", month: "saved" };
  return {
    day: new Intl.DateTimeFormat(undefined, { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat(undefined, { month: "short" }).format(date),
  };
}

function reminderDescription(minutes) {
  const value = Number(minutes);
  if (!value) return "At start time";
  return value === 60 ? "1 hour before" : `${value} minutes before`;
}

function renderSessions() {
  const query = searchField.value.trim().toLocaleLowerCase();
  const sorted = sessions.slice().sort((a, b) => {
    const aTime = startDateTime(a)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bTime = startDateTime(b)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
  sessionList.replaceChildren();

  const matches = sorted.filter((session) =>
    [session.className, session.room, session.teacher, session.date]
      .some((value) => String(value || "").toLocaleLowerCase().includes(query))
  );

  matches.forEach((session) => {
    const item = document.createElement("article");
    item.className = "session-item";
    const badge = document.createElement("time");
    badge.className = "session-date-badge";
    const label = sessionDateLabel(session);
    const day = document.createElement("strong");
    day.textContent = label.day;
    const month = document.createElement("span");
    month.textContent = label.month;
    badge.append(day, month);

    const copy = document.createElement("div");
    copy.className = "session-copy";
    const title = document.createElement("h3");
    title.textContent = session.className || "Study session";
    const detail = document.createElement("p");
    const start = startDateTime(session);
    const formattedDate = start
      ? new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(start)
      : "Date not set";
    detail.textContent = [formattedDate, session.room].filter(Boolean).join(" · ");
    copy.append(title, detail);
    if (session.teacher) {
      const notes = document.createElement("p");
      notes.className = "session-notes";
      notes.textContent = session.teacher;
      copy.append(notes);
    }
    const reminder = document.createElement("span");
    reminder.className = "session-reminder";
    reminder.textContent = `◷ ${reminderDescription(session.reminderMinutes ?? 0)}`;
    copy.append(reminder);

    const actions = document.createElement("div");
    actions.className = "session-actions";
    const time = document.createElement("time");
    time.className = "session-time";
    time.textContent = start
      ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(start)
      : (session.time || "Time TBD");
    const remove = document.createElement("button");
    remove.className = "session-delete";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${session.className || "study session"}`);
    remove.addEventListener("click", () => removeSession(session, remove));
    actions.append(time, remove);
    item.append(badge, copy, actions);
    sessionList.append(item);
  });

  emptyState.hidden = sessions.length > 0;
  noResults.hidden = sessions.length === 0 || matches.length > 0;
  document.querySelector("#session-count").textContent =
    `${sessions.length} session${sessions.length === 1 ? "" : "s"}`;
}

function updateReminderAvailability() {
  const supported = "Notification" in window;
  const permission = supported ? Notification.permission : "unsupported";
  const soundSupported = Boolean(window.AudioContext || window.webkitAudioContext);
  const soundEnabled = reminderAudioContext?.state === "running";
  const ready = permission === "granted" && (soundEnabled || !soundSupported);
  if (ready) {
    reminderStatus.textContent = "Popup notifications and beep are on";
  } else if (permission === "granted") {
    reminderStatus.textContent = "Popup notifications are on; enable sound for a beep";
  } else if (permission === "denied") {
    reminderStatus.textContent = "Browser popups are blocked; in-page reminders still work";
  } else if (permission === "unsupported") {
    reminderStatus.textContent = soundSupported
      ? soundEnabled ? "Beep reminders are on; browser popups are unavailable" : "Enable sound for beep reminders"
      : "Browser reminders are not available";
  } else {
    reminderStatus.textContent = soundEnabled
      ? "Beep is on; enable popup notifications"
      : "Popup and sound reminders are off";
  }
  enableReminderButtons.forEach((button) => {
    button.disabled = ready;
    if (button.id === "enable-reminders") {
      button.classList.toggle("enabled", ready || soundEnabled);
      button.title = ready ? "Popup and sound reminders are enabled" : "Enable popup and sound reminders";
      button.setAttribute("aria-label", button.title);
    } else {
      button.textContent = ready ? "Reminders enabled" : "Enable popup and sound";
    }
  });
}

async function prepareReminderAudio() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return false;

  try {
    if (!reminderAudioContext) reminderAudioContext = new AudioContextConstructor();
    if (reminderAudioContext.state !== "running") await reminderAudioContext.resume();
    return reminderAudioContext.state === "running";
  } catch (error) {
    console.error("Could not enable reminder sound:", error);
    return false;
  }
}

function playReminderSound() {
  if (!reminderAudioContext || reminderAudioContext.state !== "running") return;
  try {
    const startAt = reminderAudioContext.currentTime;
    [0, 0.28].forEach((offset) => {
      const tone = reminderAudioContext.createOscillator();
      const volume = reminderAudioContext.createGain();
      const toneStart = startAt + offset;
      tone.type = "sine";
      tone.frequency.setValueAtTime(880, toneStart);
      volume.gain.setValueAtTime(0.0001, toneStart);
      volume.gain.exponentialRampToValueAtTime(0.16, toneStart + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, toneStart + 0.2);
      tone.connect(volume);
      volume.connect(reminderAudioContext.destination);
      tone.start(toneStart);
      tone.stop(toneStart + 0.21);
    });
  } catch (error) {
    console.error("Could not play study reminder sound:", error);
    showToast("A study reminder is due, but its beep could not play.");
  }
}

async function enableReminders() {
  try {
    const soundEnabled = await prepareReminderAudio();
    let permission = "unsupported";
    if ("Notification" in window) {
      permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
    }
    updateReminderAvailability();
    if (permission === "granted" && soundEnabled) {
      checkReminders();
      showToast("Popup notifications and beep reminders are enabled.");
    } else if (permission === "granted") {
      showToast("Popup notifications are enabled. Sound may be blocked by your browser.");
    } else if (permission === "denied") {
      showToast(soundEnabled
        ? "Beep and in-page reminders are enabled. Allow browser notifications for system popups."
        : "Allow notifications and sound in browser settings to enable reminders.");
    } else if (soundEnabled) {
      showToast("Beep and in-page reminders are enabled.");
    } else {
      showToast("This browser could not enable reminder sound or popup notifications.");
    }
  } catch (error) {
    console.error("Could not enable browser reminders:", error);
    showToast("Couldn't enable reminders. Check your browser sound and notification settings.");
  }
}

function checkReminders() {
  const now = Date.now();
  sessions.forEach((session) => {
    const start = startDateTime(session);
    if (!start || start.getTime() < now - 60_000) return;
    const reminderAt = start.getTime() - Math.max(0, Number(session.reminderMinutes) || 0) * 60_000;
    const reminderKey = `${session.id}:${start.getTime()}`;
    if (reminderAt > now || remindedSessions.has(reminderKey)) return;

    remindedSessions.add(reminderKey);
    const title = session.className || "Study session";
    playReminderSound();
    showToast(`Study reminder: ${title} starts now.`);
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const notification = new Notification("Study session coming up", {
        body: `${title} starts now.`,
        tag: reminderKey,
      });
      notification.addEventListener("click", () => {
        window.focus();
        notification.close();
      });
    } catch (error) {
      console.error("Could not display study reminder:", error);
      showToast("A study reminder was due, but the browser couldn't display it.");
    }
  });
}

async function removeSession(session, button) {
  if (!window.confirm(`Remove "${session.className || "this session"}" from your schedule?`)) return;
  button.disabled = true;
  try {
    await deleteDoc(doc(db, "users", currentUser.uid, "schedule", session.id));
    sessions = sessions.filter((entry) => entry.id !== session.id);
    renderSessions();
    showToast("Study session removed.");
  } catch (error) {
    console.error("Could not remove study session:", error);
    showToast("Couldn't remove this session. Check your connection and try again.");
    button.disabled = false;
  }
}

async function loadSessions() {
  const snapshot = await getDocs(userSchedule());
  sessions = snapshot.docs.map((record) => ({ id: record.id, ...record.data() }));
  renderSessions();
  checkReminders();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !form.reportValidity()) return;
  const start = new Date(`${dateField.value}T${timeField.value}:00`);
  if (Number.isNaN(start.getTime()) || start.getTime() <= Date.now()) {
    setFormStatus("Choose a future date and time for this session.", true);
    return;
  }
  prepareReminderAudio().then(updateReminderAvailability);

  const session = {
    className: nameField.value.trim(),
    time: timeField.value,
    room: locationField.value.trim(),
    teacher: notesField.value.trim(),
    date: dateField.value,
    reminderMinutes: Number(reminderField.value),
    createdAt: serverTimestamp(),
  };
  if (!session.className) {
    setFormStatus("Enter a name for your study session.", true);
    nameField.focus();
    return;
  }

  saveButton.disabled = true;
  saveButton.setAttribute("aria-busy", "true");
  setFormStatus("Saving your session…");
  try {
    const saved = await addDoc(userSchedule(), session);
    sessions.push({ ...session, id: saved.id });
    renderSessions();
    checkReminders();
    form.reset();
    dateField.min = localDateValue();
    reminderField.value = "0";
    setFormStatus("");
    showToast("Study session saved to your account.");
  } catch (error) {
    console.error("Could not save study session:", error);
    setFormStatus("Couldn't save this session. Check Firestore access and try again.", true);
  } finally {
    saveButton.disabled = false;
    saveButton.removeAttribute("aria-busy");
  }
});

searchField.addEventListener("input", renderSessions);
enableReminderButtons.forEach((button) => button.addEventListener("click", enableReminders));
document.addEventListener("pointerdown", () => {
  prepareReminderAudio().then(updateReminderAvailability);
}, { once: true });
document.querySelector("#focus-session-form").addEventListener("click", () => {
  nameField.focus();
  document.querySelector("#session-form").scrollIntoView({ behavior: "smooth", block: "center" });
});
menuToggle.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sidebar.classList.contains("open")) {
    sidebar.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});

document.querySelector("[data-auth-logout]").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error("Could not log out:", error);
    showToast("Couldn't log out. Please try again.");
    button.disabled = false;
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    window.location.replace("index.html?mode=signin");
    return;
  }
  currentUser = user;
  setUserIdentity(user);
  try {
    await loadSessions();
    updateReminderAvailability();
    if (!reminderInterval) reminderInterval = window.setInterval(checkReminders, 1_000);
  } catch (error) {
    console.error("Could not load study schedule:", error);
    setFormStatus("Your saved schedule couldn't load. Check your connection and Firestore rules.", true);
    updateReminderAvailability();
  }
});
