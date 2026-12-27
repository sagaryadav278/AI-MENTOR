import "./study-tracker.js";
import {
  addDoc,
  auth,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  onAuthStateChanged,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  signOut,
  where,
} from "./firebase.js";

const logoutButton = document.querySelector("[data-auth-logout]");
const toast = document.querySelector("#toast");
const recordButtons = [...document.querySelectorAll("[data-add-schedule], [data-log-study]")];
const records = { tasks: [], schedule: [], grades: [], studySessions: [], visits: [] };
let currentUser;
let toastTimeout;
let scheduleLoadFailed = false;
let taskLoadFailed = false;
let currentClassName = "";
let dailyTestRecord = null;

recordButtons.forEach((button) => {
  button.disabled = true;
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3200);
}

function userCollection(name) {
  return collection(db, "users", currentUser.uid, name);
}

async function recordDailyVisit() {
  const today = dateKey();
  const visitRef = doc(db, "users", currentUser.uid, "visits", today);
  await runTransaction(db, async (transaction) => {
    const visit = await transaction.get(visitRef);
    if (!visit.exists()) {
      transaction.set(visitRef, {
        dateKey: today,
        createdAt: serverTimestamp(),
      });
    }
  });
}

function setText(selector, value) {
  document.querySelector(selector).textContent = String(value);
}

function setAvatar(selector, value, photoURL) {
  const avatar = document.querySelector(selector);
  if (!photoURL) {
    avatar.textContent = value;
    return;
  }

  const image = document.createElement("img");
  image.src = photoURL;
  image.alt = "";
  avatar.replaceChildren(image);
}

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mondayOf(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - (result.getDay() + 6) % 7);
  return result;
}

function activityCategory(type) {
  const labels = {
    questions: "Questions",
    "study-hours": "Study hours",
    "paper-solving": "Paper solving",
    practice: "Practice",
    other: "Other",
  };
  return labels[type] || "Study activity";
}

function activitySubject(subject) {
  const labels = {
    physics: "Physics",
    chemistry: "Chemistry",
    mathematics: "Mathematics",
  };
  return labels[subject] || "Subject";
}

function renderTasks() {
  const taskList = document.querySelector(".task-list");
  taskList.replaceChildren();
  const empty = document.querySelector(".task-empty");
  empty.hidden = records.tasks.length > 0;
  empty.textContent = taskLoadFailed
    ? "Your class activities couldn't load. Check your connection and Firestore rules."
    : currentClassName
      ? `No study activities are available for ${currentClassName} yet.`
      : "Add your class in My profile to see activities for your grade.";

  records.tasks
    .slice()
    .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0))
    .forEach((task) => {
      const label = document.createElement("label");
      label.className = "task-item";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(task.completed);
      checkbox.setAttribute(
        "aria-label",
        task.completed ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`,
      );
      checkbox.addEventListener("change", async () => {
        const completed = checkbox.checked;
        checkbox.disabled = true;
        try {
          const todayKey = dateKey();
          await setDoc(doc(db, "users", currentUser.uid, "taskCompletions", task.id), {
            taskId: task.id,
            date: todayKey,
            completed,
            completedAt: completed ? serverTimestamp() : null,
            updatedAt: serverTimestamp(),
          });
          task.completed = completed;
          renderTasks();
          renderStats();
          showToast(task.completed ? "Nice work — task completed!" : "Task marked as in progress.");
        } catch (error) {
          console.error("Could not update task completion:", error);
          checkbox.checked = !completed;
          showToast("Couldn't save that task update. Please try again.");
        } finally {
          checkbox.disabled = false;
        }
      });

      const checkmark = document.createElement("span");
      checkmark.className = "custom-check";

      const text = document.createElement("span");
      text.className = "task-text";
      const title = document.createElement("strong");
      title.textContent = task.title;
      const details = document.createElement("small");
      details.textContent = [
        activitySubject(task.subject),
        activityCategory(task.category),
        task.durationMinutes ? `${task.durationMinutes} min` : "",
        task.dueDate ? `Due ${task.dueDate}` : "",
      ].filter(Boolean).join(" · ");
      text.append(title, details);
      if (task.description) {
        const description = document.createElement("p");
        description.className = "study-task-description";
        description.textContent = task.description;
        text.append(description);
      }

      const category = document.createElement("span");
      category.className = "class-tag";
      category.textContent = activityCategory(task.category);
      label.append(checkbox, checkmark, text, category);
      taskList.append(label);
    });

  setText(".task-count", records.tasks.length);
  setText("[data-task-count]", records.tasks.filter((task) => !task.completed).length);
}

function scheduleStart(entry) {
  if (!entry.date || !entry.time) return null;
  let time = String(entry.time).trim();
  const twelveHourTime = time.match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i);
  if (twelveHourTime) {
    let hour = Number(twelveHourTime[1]) % 12;
    if (twelveHourTime[3].toUpperCase() === "PM") hour += 12;
    time = `${String(hour).padStart(2, "0")}:${twelveHourTime[2]}`;
  } else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return null;
  }

  const start = new Date(`${entry.date}T${time}:00`);
  return Number.isNaN(start.getTime()) ? null : start;
}

function renderSchedule() {
  const list = document.querySelector(".schedule-list");
  list.replaceChildren();
  const now = Date.now();
  const entries = records.schedule
    .map((entry) => ({ entry, start: scheduleStart(entry) }))
    .sort((a, b) => {
      const aPast = a.start && a.start.getTime() < now;
      const bPast = b.start && b.start.getTime() < now;
      if (aPast !== bPast) return aPast ? 1 : -1;
      if (a.start && b.start) return aPast ? b.start - a.start : a.start - b.start;
      if (a.start) return -1;
      if (b.start) return 1;
      return (a.entry.time || "").localeCompare(b.entry.time || "");
    });
  document.querySelector(".schedule-empty").hidden = entries.length > 0;
  if (entries.length === 0) {
    document.querySelector(".schedule-empty").textContent = scheduleLoadFailed
      ? "Couldn't load your saved schedule. Check your connection and Firestore rules."
      : "Your schedule is empty. Add your classes here.";
  }

  entries.forEach(({ entry, start }, index) => {
    const item = document.createElement("div");
    item.className = "schedule-item";

    const time = document.createElement("time");
    const timeText = document.createElement("strong");
    timeText.textContent = start
      ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(start)
      : entry.time || "Time TBD";
    if (start) time.dateTime = start.toISOString();
    time.append(timeText);

    const line = document.createElement("span");
    line.className = `schedule-line ${["purple-line", "blue-line", "pink-line"][index % 3]}`;

    const detail = document.createElement("div");
    detail.className = "schedule-detail";
    const icon = document.createElement("span");
    icon.className = `subject-icon ${["math", "science", "english"][index % 3]}`;
    icon.textContent = (entry.className || "C").slice(0, 2);
    const copy = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = entry.className || "Untitled class";
    const metadata = document.createElement("p");
    const details = [];
    if (start) {
      details.push(new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(start));
    } else if (entry.day) {
      details.push(entry.day);
    }
    details.push(entry.room, entry.teacher);
    metadata.textContent = details.filter(Boolean).join(" · ") || "Class details not added";
    copy.append(title, metadata);
    detail.append(icon, copy);

    const tag = document.createElement("span");
    tag.className = "class-tag";
    if (start && start.getTime() < now) {
      tag.classList.add("past-tag");
      tag.textContent = "Past";
    } else if (Number.isInteger(entry.reminderMinutes)) {
      tag.textContent = entry.reminderMinutes === 0
        ? "At start"
        : `${entry.reminderMinutes}m reminder`;
    } else {
      tag.textContent = entry.day || "Scheduled";
    }
    item.append(time, line, detail, tag);
    list.append(item);
  });
}

function renderStats() {
  const taskCompleted = records.tasks.some((task) => task.completed);
  const completed = Number(
    taskCompleted
    || dailyTestRecord?.completedByActivity === true
    || dailyTestRecord?.passed === true
  );
  const total = records.tasks.length > 0 || dailyTestRecord ? 1 : 0;
  console.log("Dashboard task records:", records.tasks);
  console.log("Completed tasks:", completed);
  console.log("Total tasks:", total);
  setText(".completed-count", completed);
  setText(".task-total", total);
  setText(
    ".task-progress-label",
    total
      ? completed === total
        ? "Today's task completed — visit tomorrow"
        : `${total - completed} remaining`
      : "Add your first task"
  );
  const progressBar = document.querySelector(".progress-track span");

const progressPercentage = total
  ? (completed / total) * 100
  : 0;

progressBar.style.width = `${progressPercentage}%`;

progressBar.style.background =
  total > 0 && completed === total
    ? "#16a34a"
    : "#64748b";

progressBar.style.transition = "width 0.4s ease, background-color 0.4s ease";

  const average = records.grades.length
    ? records.grades.reduce((sum, grade) => sum + Number(grade.score || 0), 0) / records.grades.length
    : null;
  const examCount = new Set(records.grades.map((grade) =>
    grade.examName
      ? `${grade.examName}|${grade.examDate || ""}`
      : `legacy:${grade.id}`
  )).size;
  setText(".average-grade", average === null ? "—" : average.toFixed(1));
  document.querySelector(".grade-percent").hidden = average === null;
  setText(".grade-foot", average === null ? "Add your first completed exam" : `${examCount} exam${examCount === 1 ? "" : "s"} recorded`);
  setText(".exam-count-label", `${examCount} completed exam${examCount === 1 ? "" : "s"}`);
  document.querySelector(".grade-track span").style.width = `${average || 0}%`;

  const today = new Date();
  const weekStart = mondayOf(today);
  const minutesByDay = new Map();
  records.studySessions.forEach((session) => {
    const minutes = Number(session.minutes);
    if (Number.isFinite(minutes) && minutes > 0 && typeof session.dateKey === "string") {
      minutesByDay.set(session.dateKey, (minutesByDay.get(session.dateKey) || 0) + minutes);
    }
  });

  const chartColumns = [...document.querySelectorAll(".chart-column")];
  let weeklyMinutes = 0;
  const studiedDays = new Set();
  chartColumns.forEach((column, index) => {
    const day = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
    const key = dateKey(day);
    const minutes = minutesByDay.get(key) || 0;
    weeklyMinutes += minutes;
    if (minutes > 0) studiedDays.add(key);
    const bar = column.querySelector("i");
    bar.style.setProperty("--bar", `${Math.min(100, Math.max(4, minutes / 3.6))}%`);
    bar.classList.toggle("today-bar", key === dateKey(today));
    column.querySelector("span").textContent = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(day);
  });

  const hours = weeklyMinutes / 60;
  setText(".study-hours-value", hours.toFixed(1));
  setText(".weekly-hours", hours.toFixed(1));
  setText(".study-hours-foot", `${records.studySessions.length} study session${records.studySessions.length === 1 ? "" : "s"} logged`);
  document.querySelectorAll(".sparkline i").forEach((bar, index) => {
    const day = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
    const minutes = minutesByDay.get(dateKey(day)) || 0;
    bar.style.setProperty("--h", `${Math.min(100, Math.max(8, minutes / 3.6))}%`);
  });

  const visitedDays = [...new Set(records.visits
    .map((visit) => visit.dateKey)
    .filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key)))]
    .sort()
    .reverse();
  let streak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (const key of visitedDays) {
    if (key !== dateKey(cursor)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  setText(".streak-count", streak);
  setText(".streak-foot", `${visitedDays.length} total day${visitedDays.length === 1 ? "" : "s"} visited`);
  document.querySelectorAll(".streak-days i").forEach((day, index) => {
    const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
    day.classList.toggle("done", visitedDays.includes(dateKey(date)));
  });

  const chartTotal = document.querySelector(".chart-summary strong");
  if (chartTotal) chartTotal.setAttribute("aria-label", `${hours.toFixed(1)} study hours this week`);
}

function renderDashboard() {
  renderTasks();
  renderSchedule();
  renderStats();
}

async function loadUserDashboard(user) {
  currentUser = user;
  dailyTestRecord = null;
  const profileRef = doc(db, "users", user.uid);
  const profileSnapshot = await getDoc(profileRef);
  const profileData = profileSnapshot.exists() ? profileSnapshot.data() : {};
  const displayName = user.displayName || profileData.displayName || user.email || "Student";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase())
    .join("");

  setText(".student-copy strong", displayName);
  setAvatar(".avatar", initials, profileData.photoURL || user.photoURL);
  setAvatar(".top-avatar", initials, profileData.photoURL || user.photoURL);
  setText(".student-copy small", profileData.className || "Study account");
  setText(".dashboard-student-name", displayName.split(/\s+/)[0]);
  currentClassName = typeof profileData.className === "string" ? profileData.className.trim() : "";
  setText(".task-class-label", currentClassName ? `Your class: ${currentClassName}` : "Set your class in My profile");

  await setDoc(profileRef, {
    displayName,
    email: user.email || "",
    updatedAt: serverTimestamp(),
    ...(!profileSnapshot.exists() ? { createdAt: serverTimestamp() } : {}),
  }, { merge: true });

  let visitError;
  try {
    await recordDailyVisit();
  } catch (error) {
    visitError = error;
    console.error("Could not record daily visit:", error);
  }

  let recordLoadFailed = false;
  scheduleLoadFailed = false;
  taskLoadFailed = false;
  const collectionResults = await Promise.all(
    ["schedule", "grades", "studySessions"].map(async (name) => {
      try {
        const snapshot = await getDocs(userCollection(name));
        return { name, entries: snapshot.docs.map((record) => ({ id: record.id, ...record.data() })) };
      } catch (error) {
        console.error(`Could not load ${name}:`, error);
        return { name, entries: null };
      }
    })
  );
  collectionResults.forEach(({ name, entries }) => {
    if (entries === null) {
      recordLoadFailed = true;
      if (name === "schedule") scheduleLoadFailed = true;
      return;
    }
    records[name] = entries;
  });
  if (recordLoadFailed) {
    showToast("Some dashboard records couldn't load. Check your connection and Firestore rules.");
  }

  
records.tasks = [];

if (currentClassName) {
  try {
    const todayKey = dateKey();
    const todayPrefix = `${todayKey}_`;

    const [activitySnapshot, completionSnapshot] = await Promise.all([
      getDocs(
        query(
          collection(db, "studyTasks"),
          where("className", "==", currentClassName)
        )
      ),
      getDocs(userCollection("taskCompletions")),
    ]);

    const completions = new Map(
      completionSnapshot.docs
        .filter((record) =>
          record.id.startsWith(todayPrefix) || record.data().date === todayKey
        )
        .map((record) => [
          record.data().taskId
            || (record.id.startsWith(todayPrefix)
              ? record.id.slice(todayPrefix.length)
              : record.id),
          record.data().completed === true,
        ])
    );

    records.tasks = activitySnapshot.docs
      .map((record) => ({
        id: record.id,
        ...record.data(),
        completed: completions.get(record.id) || false,
      }))
      .filter((task) =>
        String(task.title || "").trim().toLocaleLowerCase()
        !== "physics practice task"
      );

  } catch (error) {
    taskLoadFailed = true;
    console.error("Could not load class study activities:", error);
    showToast("Class activities couldn't load. Check your profile class and Firestore rules.");
  }
}

  try {
    const todayKey = dateKey();
    const todayTest = await getDoc(
      doc(db, "users", currentUser.uid, "dailyTests", todayKey)
    );
    if (todayTest.exists()) {
      dailyTestRecord = todayTest.data();
    } else {
      const legacyTests = await Promise.all(
        ["physics", "chemistry", "mathematics"].map((subject) =>
          getDoc(doc(
            db,
            "users",
            currentUser.uid,
            "dailyTests",
            `${todayKey}_${subject}`
          ))
        )
      );
      const legacyRecords = legacyTests
        .filter((test) => test.exists())
        .map((test) => test.data());
      dailyTestRecord = legacyRecords.find((test) => test.status === "completed")
        || legacyRecords[0]
        || null;
    }
  } catch (error) {
    console.error("Could not load today's task status:", error);
    showToast("Today's task status couldn't load. Check your connection and Firestore rules.");
  }

  try {
    const visits = await getDocs(userCollection("visits"));
    records.visits = visits.docs.map((record) => ({ id: record.id, ...record.data() }));
  } catch (error) {
    visitError = error;
    console.error("Could not load daily visits:", error);
  }
  if (visitError) {
    showToast("Visit streak couldn't sync. Publish the latest Firestore rules and try again.");
  }
  renderDashboard();
}

async function addScheduleEntry() {
  const className = window.prompt("Class or event name:");
  if (className === null || !className.trim()) return;
  const time = window.prompt("Time (for example, 09:00 AM):");
  if (time === null || !time.trim()) return;
  const room = window.prompt("Room or location (optional):", "");
  if (room === null) return;
  const teacher = window.prompt("Teacher or notes (optional):", "");
  if (teacher === null) return;

  const entry = {
    className: className.trim(),
    time: time.trim(),
    room: room.trim(),
    teacher: teacher.trim(),
    createdAt: serverTimestamp(),
  };
  const savedEntry = await addDoc(userCollection("schedule"), entry);
  records.schedule.push({ ...entry, id: savedEntry.id });
  renderSchedule();
  showToast("Class saved to your personal schedule.");
}

let studyStartTime = null;
let studyInterval = null;
let trackedSeconds = 0;

async function logStudyTime() {
  if (!currentUser) return;

  const minutes = Math.floor(trackedSeconds / 60);

  if (minutes < 1) return;

  const session = {
    minutes,
    dateKey: dateKey(),
    createdAt: serverTimestamp()
  };

  try {
    const savedSession = await addDoc(
      userCollection("studySessions"),
      session
    );

    records.studySessions.push({
      ...session,
      id: savedSession.id
    });

    trackedSeconds -= minutes * 60;
    renderStats();

  } catch (error) {
    console.error("Could not save study time:", error);
  }
}


async function saveRecord(action) {
  try {
    await action();
  } catch (error) {
    console.error("Could not save personal dashboard record:", error);
    showToast("Couldn't save your record. Check your Firestore setup and try again.");
  }
}

document.querySelector("[data-add-schedule]").addEventListener("click", () => saveRecord(addScheduleEntry));
document.querySelectorAll("[data-log-study]").forEach((button) => {
  button.addEventListener("click", () => saveRecord(logStudyTime));
});


onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    if (user) {
      signOut(auth).catch((error) => {
        console.error("Could not sign out unverified account:", error.code);
      });
    }
    window.location.replace("index.html?mode=signin");
    return;
  }

  try {
    // Record today's visit (one record per day)
    const todayKey = dateKey(new Date());

    await setDoc(
      doc(db, "users", user.uid, "visits", todayKey),
      {
        dateKey: todayKey,
        visitedAt: serverTimestamp()
      },
      { merge: true }
    );

    await loadUserDashboard(user);

    recordButtons.forEach((button) => {
      button.disabled = false;
    });

  } catch (error) {
    console.error("Could not load personal dashboard records:", error);
    showToast("Couldn't load your records. Check your Firestore setup and try again.");
  }
});


logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error("Firebase sign-out error:", error.code);
    showToast("Couldn't log out. Please try again.");
    logoutButton.disabled = false;
  }
});
