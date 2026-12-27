import {
  auth,
  collection,
  db,
  doc,
  getDocs,
  onAuthStateChanged,
  serverTimestamp,
  signOut,
  writeBatch,
} from "./firebase.js";

const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
const logoutButton = document.querySelector("[data-auth-logout]");
const form = document.querySelector("#exam-entry-form");
const examNameField = document.querySelector("#exam-name");
const examDateField = document.querySelector("#exam-date");
const subjectRows = document.querySelector("#grade-subject-rows");
const addSubjectButton = document.querySelector("#add-grade-subject");
const saveButton = document.querySelector("#save-exam-button");
const formStatus = document.querySelector("#grade-form-status");
const subjectAnalysisList = document.querySelector("#subject-analysis-list");
const analysisEmpty = document.querySelector("#analysis-empty");
const analysisCount = document.querySelector("#analysis-count");
const historyList = document.querySelector("#exam-history-list");
const historyEmpty = document.querySelector("#history-empty");
const historyNoResults = document.querySelector("#history-no-results");
const gradeSearch = document.querySelector("#grade-search");
const loadStatus = document.querySelector("#grades-load-status");
const toast = document.querySelector("#grades-toast");
const maxSubjectsPerExam = 12;
let currentUser;
let gradeRecords = [];
let toastTimeout;

function userGrades() {
  return collection(db, "users", currentUser.uid, "grades");
}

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

function formatDate(dateValue) {
  if (typeof dateValue === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    const date = new Date(`${dateValue}T12:00:00`);
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  }

  if (dateValue && typeof dateValue.toDate === "function") {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(dateValue.toDate());
  }

  if (dateValue && Number.isFinite(dateValue.seconds)) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(dateValue.seconds * 1000));
  }

  return "Date not available";
}

function recordDateValue(record) {
  if (typeof record.examDate === "string") return record.examDate;
  if (Number.isFinite(record.createdAt?.seconds)) {
    return new Date(record.createdAt.seconds * 1000).toISOString().slice(0, 10);
  }
  return "";
}

function getValidGradeRecords() {
  return gradeRecords.filter((record) =>
    typeof record.subject === "string"
    && record.subject.trim()
    && Number.isFinite(Number(record.score))
    && Number(record.score) >= 0
    && Number(record.score) <= 100
  );
}

function calculateSubjectAverages(records) {
  const subjects = new Map();

  records.forEach((record) => {
    const subjectName = record.subject.trim();
    const key = subjectName.toLocaleLowerCase();
    const totalMarks = Number(record.totalMarks);
    const marksObtained = Number(record.marksObtained);
    const hasRawMarks = Number.isFinite(totalMarks)
      && totalMarks > 0
      && Number.isFinite(marksObtained)
      && marksObtained >= 0;
    const subject = subjects.get(key) || {
      name: subjectName,
      marksObtained: 0,
      totalMarks: 0,
      exams: 0,
    };

    subject.marksObtained += hasRawMarks ? marksObtained : Number(record.score);
    subject.totalMarks += hasRawMarks ? totalMarks : 100;
    subject.exams += 1;
    subjects.set(key, subject);
  });

  return [...subjects.values()]
    .map((subject) => ({
      ...subject,
      average: (subject.marksObtained / subject.totalMarks) * 100,
    }))
    .sort((a, b) => b.average - a.average || a.name.localeCompare(b.name));
}

function renderSummary(records, subjects) {
  const overallAverage = records.length
    ? records.reduce((sum, record) => sum + Number(record.score), 0) / records.length
    : null;
  document.querySelector("#overall-average").textContent =
    overallAverage === null ? "—" : `${overallAverage.toFixed(1)}%`;
  const examCount = new Set(records.map((record) =>
    `${record.examName || "Grade entry"}|${record.examDate || recordDateValue(record)}`
  )).size;
  document.querySelector("#overall-average-note").textContent =
    `${examCount} exam${examCount === 1 ? "" : "s"} · ${records.length} subject result${records.length === 1 ? "" : "s"}`;

  if (subjects.length >= 2) {
    const strongest = subjects[0];
    const weakest = subjects[subjects.length - 1];
    if (strongest.average === weakest.average) {
      document.querySelector("#strongest-subject").textContent = "Subjects tied";
      document.querySelector("#strongest-score").textContent =
        `${strongest.average.toFixed(1)}% average across your subjects`;
      document.querySelector("#weakest-subject").textContent = "No clear weak subject";
      document.querySelector("#weakest-score").textContent = "Your subject averages are currently tied";
      return;
    }
    document.querySelector("#strongest-subject").textContent = strongest.name;
    document.querySelector("#strongest-score").textContent =
      `${strongest.average.toFixed(1)}% average across ${strongest.exams} exam${strongest.exams === 1 ? "" : "s"}`;
    document.querySelector("#weakest-subject").textContent = weakest.name;
    document.querySelector("#weakest-score").textContent =
      `${weakest.average.toFixed(1)}% average across ${weakest.exams} exam${weakest.exams === 1 ? "" : "s"}`;
    return;
  }

  document.querySelector("#strongest-subject").textContent =
    subjects.length ? subjects[0].name : "—";
  document.querySelector("#strongest-score").textContent =
    subjects.length ? `${subjects[0].average.toFixed(1)}% average` : "Add results for at least two subjects";
  document.querySelector("#weakest-subject").textContent = "—";
  document.querySelector("#weakest-score").textContent =
    subjects.length ? "Add another subject to compare" : "Your lowest subject average";
}

function renderSubjectAnalysis(subjects) {
  subjectAnalysisList.replaceChildren();
  analysisCount.textContent = `${subjects.length} subject${subjects.length === 1 ? "" : "s"}`;
  analysisEmpty.hidden = subjects.length > 0;

  subjects.forEach((subject, index) => {
    const item = document.createElement("article");
    item.className = "subject-analysis-item";
    if (subjects.length > 1 && index === 0) item.classList.add("strongest");
    if (subjects.length > 1 && index === subjects.length - 1) item.classList.add("weakest");

    const top = document.createElement("div");
    top.className = "subject-analysis-top";
    const name = document.createElement("strong");
    name.textContent = subject.name;
    const average = document.createElement("span");
    average.textContent = `${subject.average.toFixed(1)}%`;
    top.append(name, average);

    const progress = document.createElement("div");
    progress.className = "subject-progress";
    progress.setAttribute("role", "img");
    progress.setAttribute("aria-label", `${subject.name}: ${subject.average.toFixed(1)} percent average`);
    const fill = document.createElement("span");
    fill.style.width = `${Math.min(100, Math.max(0, subject.average))}%`;
    progress.append(fill);

    const meta = document.createElement("div");
    meta.className = "subject-analysis-meta";
    const marks = document.createElement("span");
    marks.textContent =
      `${subject.marksObtained.toFixed(1)} / ${subject.totalMarks.toFixed(1)} marks`;
    const exams = document.createElement("span");
    exams.textContent = `${subject.exams} exam${subject.exams === 1 ? "" : "s"}`;
    meta.append(marks, exams);
    item.append(top, progress, meta);
    subjectAnalysisList.append(item);
  });
}

function renderHistory(records) {
  const search = gradeSearch.value.trim().toLocaleLowerCase();
  const visibleRecords = [...records]
    .sort((a, b) => recordDateValue(b).localeCompare(recordDateValue(a)))
    .filter((record) => [
      record.examName || "Grade entry",
      record.subject || "",
      record.examDate || "",
    ].some((value) => value.toLocaleLowerCase().includes(search)));

  historyList.replaceChildren();
  visibleRecords.forEach((record) => {
    const item = document.createElement("article");
    item.className = "exam-history-entry";
    const copy = document.createElement("div");
    copy.className = "exam-history-copy";
    const title = document.createElement("strong");
    title.textContent = record.examName || "Grade entry";
    const detail = document.createElement("span");
    detail.textContent = `${record.subject} · ${formatDate(record.examDate || record.createdAt)}`;
    copy.append(title, detail);

    const score = document.createElement("span");
    score.className = "exam-history-score";
    if (Number.isFinite(Number(record.marksObtained))
      && Number.isFinite(Number(record.totalMarks))) {
      score.textContent =
        `${record.marksObtained} / ${record.totalMarks} · ${Number(record.score).toFixed(1)}%`;
    } else {
      score.textContent = `${Number(record.score).toFixed(1)}%`;
    }

    item.append(copy, score);
    historyList.append(item);
  });

  historyEmpty.hidden = records.length > 0;
  historyNoResults.hidden = records.length === 0 || visibleRecords.length > 0;
}

function renderGrades() {
  const validRecords = getValidGradeRecords();
  const subjects = calculateSubjectAverages(validRecords);
  renderSummary(validRecords, subjects);
  renderSubjectAnalysis(subjects);
  renderHistory(gradeRecords);
}

function setUserIdentity(user) {
  const name = user.displayName || user.email || "Student";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase()).join("") || "ST";
  document.querySelector("[data-user-name]").textContent = name;
  document.querySelector("[data-user-avatar]").textContent = initials;
  document.querySelector("[data-user-avatar-top]").textContent = initials;
}

function addSubjectRow() {
  const row = document.createElement("div");
  row.className = "grade-subject-row";

  const subjectField = document.createElement("label");
  subjectField.className = "subject-entry-field";
  const subjectLabel = document.createElement("span");
  subjectLabel.textContent = "Subject";
  const subjectInput = document.createElement("input");
  subjectInput.className = "grade-subject-name";
  subjectInput.type = "text";
  subjectInput.maxLength = 80;
  subjectInput.placeholder = "e.g. Physics";
  subjectInput.required = true;
  subjectField.append(subjectLabel, subjectInput);

  const marks = document.createElement("div");
  marks.className = "subject-mark-fields";
  [
    ["Marks earned", "grade-marks-earned"],
    ["Total marks", "grade-total-marks"],
  ].forEach(([labelText, className]) => {
    const field = document.createElement("label");
    field.className = "subject-entry-field";
    const label = document.createElement("span");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.className = className;
    input.type = "number";
    input.min = className === "grade-total-marks" ? "0.01" : "0";
    input.step = "any";
    input.placeholder = "0";
    input.required = true;
    field.append(label, input);
    marks.append(field);
  });

  const removeButton = document.createElement("button");
  removeButton.className = "remove-subject-row";
  removeButton.type = "button";
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", "Remove subject");
  removeButton.addEventListener("click", () => {
    if (subjectRows.children.length <= 1) {
      setFormStatus("An exam needs at least one subject.", true);
      return;
    }
    row.remove();
    addSubjectButton.disabled = subjectRows.children.length >= maxSubjectsPerExam;
  });

  row.append(subjectField, marks, removeButton);
  subjectRows.append(row);
  addSubjectButton.disabled = subjectRows.children.length >= maxSubjectsPerExam;
}

function getExamSubjects() {
  const names = new Set();
  const subjectResults = [];

  for (const row of subjectRows.querySelectorAll(".grade-subject-row")) {
    const subject = row.querySelector(".grade-subject-name").value.trim();
    const marksObtained = row.querySelector(".grade-marks-earned").valueAsNumber;
    const totalMarks = row.querySelector(".grade-total-marks").valueAsNumber;

    if (!subject) {
      return { error: "Enter a name for every subject." };
    }
    const subjectKey = subject.toLocaleLowerCase();
    if (names.has(subjectKey)) {
      return { error: `Remove the duplicate ${subject} subject or combine its marks.` };
    }
    if (!Number.isFinite(marksObtained) || !Number.isFinite(totalMarks)
      || marksObtained < 0 || totalMarks <= 0 || marksObtained > totalMarks) {
      return { error: `Check the marks entered for ${subject}. Marks earned must be between 0 and the total.` };
    }

    names.add(subjectKey);
    subjectResults.push({
      subject,
      marksObtained,
      totalMarks,
      score: Number(((marksObtained / totalMarks) * 100).toFixed(2)),
    });
  }

  return { subjectResults };
}

async function saveExam(event) {
  event.preventDefault();
  const examName = examNameField.value.trim();
  const examDate = examDateField.value;
  const { subjectResults, error } = getExamSubjects();

  if (!examName || !examDate) {
    setFormStatus("Enter the exam name and date.", true);
    return;
  }
  if (error) {
    setFormStatus(error, true);
    return;
  }
  if (!subjectResults || subjectResults.length === 0) {
    setFormStatus("Add at least one subject with its marks.", true);
    return;
  }
  if (!currentUser) {
    setFormStatus("Sign in to save your exam results.", true);
    return;
  }

  saveButton.disabled = true;
  addSubjectButton.disabled = true;
  setFormStatus("Saving your exam results…");

  try {
    const batch = writeBatch(db);
    const subjectCollection = userGrades();
    const savedResults = subjectResults.map((result) => {
      const grade = {
        ...result,
        examName,
        examDate,
        createdAt: serverTimestamp(),
      };
      const gradeRef = doc(subjectCollection);
      batch.set(gradeRef, grade);
      return { ...grade, id: gradeRef.id };
    });

    await batch.commit();
    gradeRecords.push(...savedResults);
    renderGrades();
    form.reset();
    examDateField.value = localDateValue();
    subjectRows.replaceChildren();
    addSubjectRow();
    setFormStatus("Exam results saved to your personal account.");
    showToast("Your exam results were saved.");
  } catch (error) {
    console.error("Could not save exam results:", error);
    setFormStatus("Couldn't save the exam. Check your connection and Firestore rules, then try again.", true);
  } finally {
    saveButton.disabled = false;
    addSubjectButton.disabled = subjectRows.children.length >= maxSubjectsPerExam;
  }
}

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

menuToggle.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

addSubjectButton.addEventListener("click", () => {
  if (subjectRows.children.length < maxSubjectsPerExam) addSubjectRow();
});
form.addEventListener("submit", saveExam);
gradeSearch.addEventListener("input", () => renderHistory(gradeRecords));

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

  currentUser = user;
  setUserIdentity(user);
  examDateField.value = localDateValue();
  saveButton.disabled = false;
  addSubjectRow();

  try {
    const snapshot = await getDocs(userGrades());
    gradeRecords = snapshot.docs.map((record) => ({
      id: record.id,
      ...record.data(),
    }));
    renderGrades();
  } catch (error) {
    console.error("Could not load personal exam results:", error);
    loadStatus.textContent = "Your saved exam results couldn't load. Check your connection and Firestore rules.";
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error("Could not sign out:", error);
    showToast("Couldn't sign out. Please try again.");
    logoutButton.disabled = false;
  }
});
