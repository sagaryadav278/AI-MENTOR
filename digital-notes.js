import {
  auth,
  db,
  doc,
  getDoc,
  onAuthStateChanged,
  signOut,
} from "./firebase.js";

const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
const logoutButton = document.querySelector("[data-auth-logout]");
const form = document.querySelector("#digital-notes-form");
const classField = document.querySelector("#notes-class");
const subjectField = document.querySelector("#notes-subject");
const chapterField = document.querySelector("#notes-chapter");
const submitButton = document.querySelector("#notes-submit");
const formStatus = document.querySelector("#notes-form-status");
const profileLink = document.querySelector("#notes-profile-link");
const result = document.querySelector("#notes-result");
const resultTopic = document.querySelector("#notes-result-topic");
let currentUser = null;
let profileClassName = "";

function setStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function setUserIdentity(user, className = "") {
  const name = user.displayName || user.email || "Student";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase()).join("") || "ST";

  document.querySelector("[data-user-name]").textContent = name;
  document.querySelector("[data-user-avatar]").textContent = initials;
  document.querySelector("[data-user-avatar-top]").textContent = initials;
  document.querySelector("[data-user-class]").textContent = className || "Study account";
}

menuToggle.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!currentUser || !profileClassName) {
    setStatus("Your profile class must load before you can submit.", true);
    return;
  }

  const className = classField.value;
  const subject = subjectField.value;
  const chapter = chapterField.value.trim();
  if (className !== profileClassName || !subject || !chapter) {
    setStatus("Choose a subject and enter a chapter before submitting.", true);
    return;
  }

  const subjectLabel = subjectField.selectedOptions[0].textContent;
  resultTopic.textContent = `${className} · ${subjectLabel} · ${chapter}`;
  result.hidden = false;
  setStatus("Your selection was submitted.");
});

form.addEventListener("input", () => {
  result.hidden = true;
  setStatus("");
});

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    if (user) {
      signOut(auth).catch((error) => {
        console.error("Could not sign out unverified account:", error);
      });
    }
    window.location.replace("index.html?mode=signin");
    return;
  }

  currentUser = user;
  setUserIdentity(user);
  try {
    const profileSnapshot = await getDoc(doc(db, "users", user.uid));
    const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
    profileClassName = typeof profile.className === "string"
      ? profile.className.trim()
      : "";
    setUserIdentity(user, profileClassName);

    if (!profileClassName) {
      classField.replaceChildren(new Option("Set a class in My Profile", ""));
      profileLink.hidden = false;
      setStatus("Add your class to your profile before choosing notes.", true);
      return;
    }

    classField.replaceChildren(new Option(profileClassName, profileClassName));
    classField.disabled = false;
    submitButton.disabled = false;
  } catch (error) {
    console.error("Could not load the student's profile class:", error);
    setStatus("Couldn't load your class. Check your connection and try again.", true);
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error("Could not sign out:", error);
    setStatus("Couldn't sign out. Please try again.", true);
    logoutButton.disabled = false;
  }
});
