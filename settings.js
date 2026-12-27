import {
  auth,
  onAuthStateChanged,
  signOut,
} from "./firebase.js";

const feedbackForm = document.querySelector("#feedback-form");
const feedbackCategory = document.querySelector("#feedback-category");
const feedbackMessage = document.querySelector("#feedback-message");
const feedbackButton = document.querySelector("#send-feedback-button");
const feedbackStatus = document.querySelector("#feedback-status");
const accountEmail = document.querySelector("#account-email");
const logoutButton = document.querySelector("[data-auth-logout]");
const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
let currentUser = null;

function setFeedbackStatus(message, isError = false) {
  feedbackStatus.textContent = message;
  feedbackStatus.classList.toggle("error", isError);
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase())
    .join("") || "ST";
}

function setUserIdentity(user) {
  const name = user.displayName || user.email?.split("@")[0] || "Student";
  const initials = getInitials(name);
  document.querySelectorAll("[data-user-avatar], [data-user-avatar-top]")
    .forEach((avatar) => {
      avatar.textContent = initials;
    });
  document.querySelector("[data-user-name]").textContent = name;
  document.querySelector("[data-user-email]").textContent = user.email || "Study account";
  accountEmail.textContent = user.email || "Signed-in student";
}

feedbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !currentUser.emailVerified) {
    setFeedbackStatus("Sign in with a verified account before sending feedback.", true);
    return;
  }

  const category = feedbackCategory.value;
  const message = feedbackMessage.value.trim();
  if (!message || message.length > 2000) {
    setFeedbackStatus("Choose a feedback type and enter a message of up to 2,000 characters.", true);
    return;
  }

  const categoryLabel = feedbackCategory.selectedOptions[0].textContent.trim();
  const subject = `AI Study Mentor feedback: ${categoryLabel}`;
  const body = [
    `Feedback type: ${categoryLabel}`,
    `From: ${currentUser.email}`,
    "",
    message,
  ].join("\n");
  const composeUrl = new URL("https://mail.google.com/mail/");
  composeUrl.searchParams.set("view", "cm");
  composeUrl.searchParams.set("fs", "1");
  composeUrl.searchParams.set("to", "sagaryadavsy2008@gmail.com");
  composeUrl.searchParams.set("su", subject);
  composeUrl.searchParams.set("body", body);
  setFeedbackStatus("Opening Gmail compose. Review your feedback and press Send there.");
  window.location.assign(composeUrl.toString());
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

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error("Could not log out:", error);
    logoutButton.disabled = false;
    setFeedbackStatus("Couldn't log out. Please try again.", true);
  }
});

onAuthStateChanged(auth, (user) => {
  if (!user || !user.emailVerified) {
    window.location.replace("index.html?mode=signin");
    return;
  }
  currentUser = user;
  setUserIdentity(user);
  feedbackButton.disabled = false;
});
