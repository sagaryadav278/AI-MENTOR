import {
  auth,
  db,
  doc,
  getDoc,
  onAuthStateChanged,
  serverTimestamp,
  setDoc,
  updateProfile,
} from "./firebase.js";

const form = document.querySelector("#profile-form");
const nameField = document.querySelector("#profile-name");
const emailField = document.querySelector("#profile-email");
const classField = document.querySelector("#profile-class");
const schoolField = document.querySelector("#profile-school");
const studentIdField = document.querySelector("#profile-student-id");
const bioField = document.querySelector("#profile-bio");
const photoInput = document.querySelector("#profile-photo-input");
const photoImage = document.querySelector("#profile-image");
const photoInitials = document.querySelector("#profile-initials");
const saveButton = document.querySelector("#profile-save");
const statusMessage = document.querySelector("#profile-status");
const maxPhotoBytes = 5 * 1024 * 1024;
let currentUser;
let savedProfile = {};
let selectedPhoto;
let previewUrl;

form.querySelectorAll("input, textarea").forEach((field) => {
  field.disabled = true;
});
setStatus("Loading your profile…");

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function setFormEnabled(enabled) {
  form.querySelectorAll("input, textarea").forEach((field) => {
    field.disabled = !enabled;
  });
  saveButton.disabled = !enabled;
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase())
    .join("") || "ST";
}

function showPhoto(url) {
  photoInitials.textContent = initials(nameField.value || "Student");
  if (!url) {
    photoImage.hidden = true;
    photoImage.removeAttribute("src");
    return;
  }
  photoImage.src = url;
  photoImage.hidden = false;
}

nameField.addEventListener("input", () => {
  if (photoImage.hidden) photoInitials.textContent = initials(nameField.value || "Student");
});

photoInput.addEventListener("change", () => {
  const file = photoInput.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > maxPhotoBytes) {
    photoInput.value = "";
    setStatus("Choose a JPG, PNG, or WebP image smaller than 5 MB.", true);
    return;
  }

  if (previewUrl) URL.revokeObjectURL(previewUrl);
  selectedPhoto = file;
  previewUrl = URL.createObjectURL(file);
  showPhoto(previewUrl);
  setStatus("Photo selected. Save changes to upload it.");
});

async function loadProfile(user) {
  currentUser = user;
  nameField.value = user.displayName || "";
  emailField.value = user.email || "";
  showPhoto(user.photoURL || "");

  const profileRef = doc(db, "users", user.uid);
  const snapshot = await getDoc(profileRef);
  savedProfile = snapshot.exists() ? snapshot.data() : {};

  nameField.value = user.displayName || savedProfile.displayName || "";
  emailField.value = user.email || "";
  classField.value = savedProfile.className || "";
  schoolField.value = savedProfile.schoolName || "";
  studentIdField.value = savedProfile.studentId || "";
  bioField.value = savedProfile.bio || "";
  showPhoto(savedProfile.photoURL || user.photoURL || "");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  if (!form.reportValidity()) return;

  const displayName = nameField.value.trim();
  if (!displayName) {
    setStatus("Enter your name before saving.", true);
    nameField.focus();
    return;
  }

  saveButton.disabled = true;
  saveButton.setAttribute("aria-busy", "true");
  setStatus("Saving your profile…");
  const profileRef = doc(db, "users", currentUser.uid);
  let profileSaved = false;
  let authProfileSaved = false;

  try {
    const profileData = {
      displayName,
      email: currentUser.email || "",
      className: classField.value.trim(),
      schoolName: schoolField.value.trim(),
      studentId: studentIdField.value.trim(),
      bio: bioField.value.trim(),
      updatedAt: serverTimestamp(),
    };
    if (!savedProfile.createdAt) {
      const snapshot = await getDoc(profileRef);
      if (snapshot.exists()) {
        savedProfile = snapshot.data();
      } else {
        profileData.createdAt = serverTimestamp();
      }
    }

    await setDoc(profileRef, profileData, { merge: true });
    savedProfile = { ...savedProfile, ...profileData };
    profileSaved = true;
    await updateProfile(currentUser, { displayName });
    authProfileSaved = true;

    if (selectedPhoto) {
  const cloudinaryURL =
    "https://api.cloudinary.com/v1_1/i9xwjnwf/image/upload";

  const uploadData = new FormData();

  uploadData.append("file", selectedPhoto);
  uploadData.append("upload_preset", "ai_mentor_profiles");
  uploadData.append("folder", `ai-mentor/profiles/${currentUser.uid}`);

  const response = await fetch(cloudinaryURL, {
    method: "POST",
    body: uploadData
  });

  if (!response.ok) {
    throw new Error("Cloudinary upload failed");
  }

  const result = await response.json();
  const photoURL = result.secure_url;

  await setDoc(profileRef, {
    photoURL,
    updatedAt: serverTimestamp()
  }, { merge: true });

  savedProfile.photoURL = photoURL;
  selectedPhoto = null;
  photoInput.value = "";

  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;

  showPhoto(photoURL);
}

    setStatus("Profile saved to your account.");
  } catch (error) {
    console.error("Could not save student profile:", error);
    const message = !profileSaved
      ? "Couldn't save your profile. Check your connection and Firestore rules, then try again."
      : !authProfileSaved
        ? "Profile details were saved, but the sign-in name could not be updated."
        : "Profile details were saved, but the photo could not be saved. Check Firebase Storage setup.";
    setStatus(message, true);
  } finally {
    saveButton.disabled = false;
    saveButton.removeAttribute("aria-busy");
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    window.location.replace("index.html?mode=signin");
    return;
  }

  try {
    await loadProfile(user);
    setFormEnabled(true);
    setStatus("");
  } catch (error) {
    console.error("Could not load student profile:", error);
    setFormEnabled(true);
    setStatus("Saved details couldn't load. You can still edit your profile and try saving.", true);
  }
});

window.addEventListener("pagehide", () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
});
