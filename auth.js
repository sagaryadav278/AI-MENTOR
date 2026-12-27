import {
  auth,
  db,
  doc,
  setDoc,
  serverTimestamp,
  onAuthStateChanged,
  sendEmailVerification,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  reload
} from "./firebase.js";

const signupForm = document.querySelector("#signup-form");
const signinForm = document.querySelector("#signin-form");
const forgotForm = document.querySelector("#forgot-form");
const forms = { signup: signupForm, signin: signinForm, forgot: forgotForm };
const formTitle = document.querySelector("#form-title");
const formDescription = document.querySelector("#form-description");
const feedback = document.querySelector("#auth-feedback");

const formCopy = {
  signup: ["Create your account", "Your study space is just a few details away."],
  signin: ["Welcome back", "Log in to continue to your study space."],
  forgot: ["Reset your password", "We'll help you get back to your study space."],
};

const authErrors = {
  "auth/email-already-in-use": "An account already uses this email. Try logging in instead.",
  "auth/firebase-app-check-token-is-invalid": "Firebase App Check rejected the reCAPTCHA token. Verify the reCAPTCHA v3 key and App Check provider configuration in Firebase Console.",
  "auth/invalid-credential": "The email or password isn't correct. Please try again.",
  "auth/invalid-email": "Enter a valid email address and try again.",
  "auth/network-request-failed": "Couldn't connect to the authentication service. Check your connection and try again.",
  "auth/operation-not-allowed": "Email and password sign-in isn't enabled for this Firebase project yet.",
  "auth/too-many-requests": "Too many attempts. Please wait a little and try again.",
  "auth/weak-password": "Choose a stronger password with at least 6 characters.",
  "auth/user-disabled": "This account is disabled. Contact the site administrator for help.",
  "auth/user-not-found": "No account was found for this email.",
  "auth/wrong-password": "The password isn't correct. Please try again.",
};

function showFeedback(message, success = false) {
  feedback.textContent = message;
  feedback.hidden = false;
  feedback.classList.toggle("success", success);
}

function showForm(name) {
  Object.entries(forms).forEach(([key, form]) => {
    form.hidden = key !== name;
  });
  formTitle.textContent = formCopy[name][0];
  formDescription.textContent = formCopy[name][1];
  feedback.hidden = true;
  feedback.textContent = "";
  feedback.classList.remove("success");
  forms[name].querySelector("input")?.focus();
}

function showAuthError(error) {
  console.error("Firebase Authentication error:", error.code);
  showFeedback(authErrors[error.code] || "Authentication failed. Please try again.");
}

function setSubmitting(form, isSubmitting) {
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = isSubmitting;
  submitButton.setAttribute("aria-busy", String(isSubmitting));
}

document.querySelectorAll("[data-show-form]").forEach((button) => {
  button.addEventListener("click", () => showForm(button.dataset.showForm));
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const password = signupForm.elements.password.value;
  const confirmPassword = signupForm.elements["confirm-password"].value;

  if (password !== confirmPassword) {
    showFeedback("Your passwords don't match. Please check them and try again.");
    signupForm.elements["confirm-password"].focus();
    return;
  }

  setSubmitting(signupForm, true);

  try {
    const { user } = await createUserWithEmailAndPassword(
      auth,
      signupForm.elements.email.value.trim(),
      password
    );

    await updateProfile(user, {
      displayName: signupForm.elements.name.value.trim()
    });
    await setDoc(doc(db, "users", user.uid), {
  uid: user.uid,
  name: signupForm.elements.name.value.trim(),
  email: user.email,
  createdAt: serverTimestamp()
});

    await sendEmailVerification(user);

    await signOut(auth);

    showFeedback(
      "Account created! Please check your email and click the verification link before logging in.",
      true
    );

  } catch (error) {
    showAuthError(error);
  } finally {
    setSubmitting(signupForm, false);
  }
});

// LOGIN FUNCTION
signinForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  setSubmitting(signinForm, true);

  try {
    const { user } = await signInWithEmailAndPassword(
      auth,
      signinForm.elements.email.value.trim(),
      signinForm.elements.password.value
    );

    await reload(user);

    if (!user.emailVerified) {

  try {
    await sendEmailVerification(user);

    showFeedback(
      "A new verification email has been sent! Please check your inbox and spam folder.",
      true
    );

  } catch (error) {
    showAuthError(error);
  }

  await signOut(auth);
  return;
}


    window.location.assign("dashboard.html");

  } catch (error) {
    showAuthError(error);
  } finally {
    setSubmitting(signinForm, false);
  }
});


// FORGOT PASSWORD FUNCTION
forgotForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  setSubmitting(forgotForm, true);

  try {
    await sendPasswordResetEmail(
      auth,
      forgotForm.elements.email.value.trim()
    );

    showFeedback(
      "If an account exists for that email, Firebase has sent a password reset link.",
      true
    );

  } catch (error) {
    showAuthError(error);
  } finally {
    setSubmitting(forgotForm, false);
  }
});

onAuthStateChanged(auth, (user) => {
  if (user?.emailVerified) window.location.replace("dashboard.html");
});

const requestedForm = new URLSearchParams(window.location.search).get("mode");
if (requestedForm === "signin" || requestedForm === "forgot") showForm(requestedForm);