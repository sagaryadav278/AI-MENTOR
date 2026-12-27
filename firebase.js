import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";
import {
  initializeAppCheck,
  ReCaptchaV3Provider
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app-check.js";

import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-ai.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-storage.js";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  reload
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCLNknAnss3FTe3Q87QITYrc1SLjsYNWq0",
  authDomain: "ai-mentor-68a0d.firebaseapp.com",
  projectId: "ai-mentor-68a0d",
  storageBucket: "ai-mentor-68a0d.firebasestorage.app",
  messagingSenderId: "367618354890",
  appId: "1:367618354890:web:953f6b1208b98dd4104e33",
  measurementId: "G-CQHQPG80TT",
};

const app = initializeApp(firebaseConfig);
const recaptchaV3SiteKey = "6LeO8U0uAAAAAIrlen4JWBLW0nlzETNNx3qLKCsF";
const isLocalhost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
if (!isLocalhost) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(recaptchaV3SiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
// Initialize Firebase AI Logic
const ai = getAI(app, {
  backend: new GoogleAIBackend()
});

// Create Gemini model
const model = getGenerativeModel(ai, {
  model: "gemini-4-hydrogen"
});


export {
  auth,
  db,
  storage,
  ref,
  uploadBytes,
  getDownloadURL,
  model,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  reload
};
