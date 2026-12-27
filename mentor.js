import "./study-tracker.js";
import { auth, onAuthStateChanged, model, db, signOut } from "./firebase.js";

import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const sidebar = document.querySelector("#mentor-sidebar");
const sidebarToggleButtons = [...document.querySelectorAll("[data-sidebar-toggle]")];
const scrim = document.querySelector(".sidebar-scrim");
const toast = document.querySelector("#mentor-toast");
const promptField = document.querySelector("#mentor-prompt");
const conversation = document.querySelector("#conversation");
const emptyState = document.querySelector("#empty-state");
const chatHistoryList = document.querySelector("#chat-history-list");
const fileInput = document.querySelector("#attachment-input");
const attachmentList = document.querySelector("#attachment-list");
const voiceButton = document.querySelector("#voice-button");
const voiceStatus = document.querySelector("#voice-status");
const attachButton = document.querySelector("#attach-button");
const sendButton = document.querySelector(".send-button");
const attachments = [];
const chatHistory = [];
const chatSessions = [];
let currentSessionId = null;

async function saveChatMessage(user, sessionId, role, text) {
  await addDoc(collection(db, "users", user.uid, "chatHistory"), {
    role,
    text,
    sessionId,
    createdAt: serverTimestamp(),
  });
}

function renderChatSessions() {
  if (!chatSessions.length) {
    const emptyMessage = document.createElement("p");
    emptyMessage.textContent = "Your conversations will appear here.";
    chatHistoryList.replaceChildren(emptyMessage);
    return;
  }

  const buttons = [...chatSessions]
    .sort((left, right) => right.lastActivity - left.lastActivity)
    .map((session) => {
      const button = document.createElement("button");
      button.className = "history-chat";
      button.type = "button";
      button.dataset.sessionId = session.id;
      button.textContent = session.title;
      button.title = session.title;
      button.disabled = sendButton.disabled;
      button.classList.toggle("selected", session.id === currentSessionId);
      button.addEventListener("click", () => openChatSession(session.id));
      return button;
    });

  chatHistoryList.replaceChildren(...buttons);
}

function openChatSession(sessionId) {
  if (sendButton.disabled) {
    showNotice("Wait for the current reply to finish before changing chats.");
    return;
  }

  const session = chatSessions.find((item) => item.id === sessionId);
  if (!session) return;

  currentSessionId = session.id;
  chatHistory.splice(0, chatHistory.length, ...session.messages);
  conversation.replaceChildren();
  session.messages.forEach(({ role, text }) => {
    appendMessage(text, role === "model" ? "chat-message assistant" : "chat-message");
  });
  conversation.hidden = session.messages.length === 0;
  emptyState.hidden = session.messages.length > 0;
  promptField.placeholder = session.messages.length ? "Ask a follow-up question" : "Ask AI Mentor";
  conversation.scrollTop = conversation.scrollHeight;
  renderChatSessions();
  setSidebarOpen(false);
}

function addSavedMessage(sessionId, role, text) {
  let session = chatSessions.find((item) => item.id === sessionId);
  if (!session) {
    session = {
      id: sessionId,
      title: role === "user" ? text.slice(0, 60) : "New conversation",
      messages: [],
      lastActivity: Date.now(),
    };
    chatSessions.push(session);
  }

  session.messages.push({ role, text });
  session.lastActivity = Date.now();
  if (role === "user" && session.messages.filter((item) => item.role === "user").length === 1) {
    session.title = text.slice(0, 60);
  }
  renderChatSessions();
}

async function loadChatHistory(user) {
  try {
    const historyQuery = query(
      collection(db, "users", user.uid, "chatHistory"),
      orderBy("createdAt", "asc")
    );

    const snapshot = await getDocs(historyQuery);

    const sessions = new Map();
    snapshot.forEach((doc) => {
      const message = doc.data();
      if (!["user", "model"].includes(message.role) || typeof message.text !== "string") return;
      const sessionId = typeof message.sessionId === "string" && message.sessionId
        ? message.sessionId
        : "legacy";
      let session = sessions.get(sessionId);
      if (!session) {
        session = {
          id: sessionId,
          title: sessionId === "legacy" ? "Previous chat" : "New conversation",
          messages: [],
          lastActivity: 0,
        };
        sessions.set(sessionId, session);
      }

      session.messages.push({ role: message.role, text: message.text });
      if (message.role === "user" && session.title === "New conversation") {
        session.title = message.text.slice(0, 60);
      }
      session.lastActivity = Math.max(
        session.lastActivity,
        message.createdAt?.toMillis?.() || 0
      );
    });

    chatSessions.splice(0, chatSessions.length, ...sessions.values());
    renderChatSessions();
    const mostRecent = [...chatSessions].sort((left, right) => right.lastActivity - left.lastActivity)[0];
    if (mostRecent) openChatSession(mostRecent.id);
  } catch (error) {
    console.error("Could not load chat history:", error);
    showNotice("Could not load chat history. Check your connection and Firestore rules.");
  }
}

const maxAttachments = 8;
const maxAttachmentBytes = 14 * 1024 * 1024;
const supportedAttachmentTypes = new Set([
  "application/pdf",
  "application/json",
  "text/plain",
  "text/csv",
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/aac",
  "audio/flac",
  "audio/m4a",
  "audio/mp3",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/x-wav",
  "video/3gpp",
  "video/avi",
  "video/mp4",
  "video/mov",
  "video/mpeg",
  "video/mpg",
  "video/quicktime",
  "video/webm",
  "video/wmv",
  "video/x-flv",
]);
let toastTimeout;
let mediaRecorder;
let recordingStream;
let recordingChunks = [];
let discardRecording = false;

function showNotice(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3000);
}

function setSidebarOpen(open) {
  sidebar.classList.toggle("open", open);
  scrim.classList.toggle("visible", open);
  document.querySelector(".mobile-menu-open").setAttribute("aria-expanded", String(open));
}

sidebarToggleButtons.forEach((button) => {
  button.addEventListener("click", () => setSidebarOpen(!sidebar.classList.contains("open")));
});

document.querySelectorAll("[data-notice]").forEach((button) => {
  button.addEventListener("click", () => showNotice(button.dataset.notice));
});

document.querySelector("[data-new-chat]").addEventListener("click", () => {
  if (sendButton.disabled) {
    showNotice("Wait for the current reply to finish before starting a new chat.");
    return;
  }

  conversation.replaceChildren();
  conversation.hidden = true;
  emptyState.hidden = false;
  chatHistory.length = 0;
  currentSessionId = null;
  promptField.value = "";
  promptField.placeholder = "Ask AI Mentor";
  renderChatSessions();
  clearAttachments();
  if (mediaRecorder?.state === "recording") {
    discardRecording = true;
    mediaRecorder.stop();
  }
  promptField.focus();
  setSidebarOpen(false);
});

document.querySelector("[data-mentor-logout]").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  if (sendButton.disabled) {
    showNotice("Wait for the current reply to finish saving before logging out.");
    return;
  }

  button.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("index.html?mode=signin");
  } catch (error) {
    console.error("Could not sign out:", error);
    showNotice("Could not log out. Please try again.");
    button.disabled = false;
  }
});

function formatFileSize(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function attachmentType(file) {
  if (file.type.startsWith("image/")) return "Image";
  if (file.type.startsWith("video/")) return "Video";
  if (file.type.startsWith("audio/")) return "Voice recording";
  return "File";
}

function attachmentMimeType(file) {
  if (file.type) return file.type.split(";")[0].toLowerCase();
  const extension = file.name.split(".").pop().toLowerCase();
  return ({
    pdf: "application/pdf",
    txt: "text/plain",
    csv: "text/csv",
    json: "application/json",
  })[extension] || "";
}

function createAttachmentChip(attachment) {
  const chip = document.createElement("div");
  chip.className = "attachment-chip";

  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const iconPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  iconPath.setAttribute("d", "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6");
  icon.append(iconPath);

  const copy = document.createElement("span");
  copy.className = "attachment-copy";
  const name = document.createElement("strong");
  name.textContent = attachment.file.name;
  const detail = document.createElement("small");
  detail.textContent = `${attachment.type} · ${formatFileSize(attachment.file.size)}`;
  copy.append(name, detail);

  const remove = document.createElement("button");
  remove.className = "attachment-remove";
  remove.type = "button";
  remove.setAttribute("aria-label", `Remove ${attachment.file.name}`);
  remove.textContent = "×";
  remove.addEventListener("click", () => removeAttachment(attachment.id));

  chip.append(icon, copy);
  if (attachment.url && attachment.type === "Voice recording") {
    const player = document.createElement("audio");
    player.controls = true;
    player.preload = "none";
    player.src = attachment.url;
    player.setAttribute("aria-label", "Preview voice recording");
    chip.append(player);
  }
  chip.append(remove);
  return chip;
}

function renderAttachments() {
  attachmentList.replaceChildren(...attachments.map(createAttachmentChip));
  attachmentList.hidden = attachments.length === 0;
}

function addAttachments(files, urls = []) {
  let skipped = false;
  files.forEach((file, index) => {
    const mimeType = attachmentMimeType(file);
    const currentBytes = attachments.reduce((total, attachment) => total + attachment.file.size, 0);
    if (!supportedAttachmentTypes.has(mimeType)
      || file.size === 0
      || attachments.length >= maxAttachments
      || currentBytes + file.size > maxAttachmentBytes) {
      if (urls[index]) URL.revokeObjectURL(urls[index]);
      skipped = true;
      return;
    }

    attachments.push({
      id: crypto.randomUUID(),
      file,
      mimeType,
      type: attachmentType(file),
      url: urls[index] || null,
    });
  });
  renderAttachments();
  if (skipped) {
    showNotice("Some files were skipped. Use supported PDF, text, image, audio, or video files (14 MB total).");
  }
}

function removeAttachment(id) {
  const index = attachments.findIndex((attachment) => attachment.id === id);
  if (index === -1) return;
  const [removed] = attachments.splice(index, 1);
  if (removed.url) URL.revokeObjectURL(removed.url);
  renderAttachments();
}

function clearAttachments() {
  attachments.forEach((attachment) => {
    if (attachment.url) URL.revokeObjectURL(attachment.url);
  });
  attachments.length = 0;
  fileInput.value = "";
  renderAttachments();
}

attachButton.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  addAttachments([...fileInput.files]);
  fileInput.value = "";
});

function setRecordingState(isRecording) {
  voiceButton.classList.toggle("recording", isRecording);
  voiceButton.setAttribute("aria-pressed", String(isRecording));
  voiceButton.setAttribute("aria-label", isRecording ? "Stop voice recording" : "Start voice recording");
  voiceButton.title = isRecording ? "Stop voice recording" : "Record a voice message";
  voiceButton.querySelector("span").textContent = isRecording ? "Stop" : "Voice";
  voiceStatus.textContent = isRecording ? "Recording · select Stop when finished" : "Your study companion";
}

function releaseMicrophone() {
  recordingStream?.getTracks().forEach((track) => track.stop());
  recordingStream = null;
}

async function toggleVoiceRecording() {
  if (mediaRecorder?.state === "recording") {
    voiceButton.disabled = true;
    mediaRecorder.stop();
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showNotice("Voice recording isn't supported by this browser.");
    return;
  }

  voiceButton.disabled = true;
  voiceStatus.textContent = "Requesting microphone permission…";
  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    mediaRecorder = mimeType
      ? new MediaRecorder(recordingStream, { mimeType })
      : new MediaRecorder(recordingStream);
    recordingChunks = [];
    discardRecording = false;

    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) recordingChunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      releaseMicrophone();
      setRecordingState(false);
      voiceButton.disabled = false;

      if (discardRecording) {
        discardRecording = false;
        recordingChunks = [];
        return;
      }

      const blob = new Blob(recordingChunks, { type: mediaRecorder.mimeType || "audio/webm" });
      recordingChunks = [];
      if (!blob.size) {
        showNotice("No audio was recorded. Please try again.");
        return;
      }

      const extension = blob.type.includes("mp4") ? "m4a" : "webm";
      const file = new File([blob], `voice-message-${Date.now()}.${extension}`, { type: blob.type });
      addAttachments([file], [URL.createObjectURL(blob)]);
      showNotice("Voice recording added. It stays in this page and isn't uploaded.");
    });
    mediaRecorder.addEventListener("error", (event) => {
      console.error("Voice recording failed:", event.error);
      discardRecording = true;
      releaseMicrophone();
      setRecordingState(false);
      voiceButton.disabled = false;
      showNotice("Voice recording failed. Please check microphone access and try again.");
    });

    mediaRecorder.start();
    setRecordingState(true);
  } catch (error) {
    console.error("Could not access microphone:", error.name);
    releaseMicrophone();
    setRecordingState(false);
    showNotice(error.name === "NotAllowedError"
      ? "Allow microphone access in your browser to record a voice message."
      : "Couldn't start voice recording. Check your microphone and try again.");
  } finally {
    voiceButton.disabled = false;
  }
}

voiceButton.addEventListener("click", toggleVoiceRecording);

promptField.addEventListener("input", () => {
  promptField.style.height = "auto";
  promptField.style.height = `${Math.min(promptField.scrollHeight, 140)}px`;
});

function readAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error(`Could not read ${file.name}.`));
        return;
      }
      const separator = result.indexOf(",");
      if (separator === -1) {
        reject(new Error(`Could not encode ${file.name}.`));
        return;
      }
      resolve({
        name: file.name,
        mimeType: attachmentMimeType(file),
        data: result.slice(separator + 1),
      });
    }, { once: true });
    reader.addEventListener("error", () => reject(new Error(`Could not read ${file.name}.`)), { once: true });
    reader.readAsDataURL(file);
  });
}

function appendMessage(text, className) {
  const message = document.createElement("p");
  message.className = className;
  message.textContent = text;
  conversation.append(message);
  return message;
}

document.querySelector("#mentor-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = promptField.value.trim();
  const attachedFiles = [...attachments];
  if (!message && !attachedFiles.length) return;
  if (mediaRecorder?.state === "recording") {
    showNotice("Stop your voice recording before sending the message.");
    return;
  }

  emptyState.hidden = true;
  conversation.hidden = false;

  const prompt = message || "Please analyze the attached study material and help me understand it.";
  const pendingMessages = [];
  pendingMessages.push(appendMessage(message || "Please review the attached study material.", "chat-message"));
  promptField.value = "";
  promptField.style.height = "auto";
  promptField.placeholder = "Ask a follow-up question";

  if (attachedFiles.length) {
    const attachmentGroup = document.createElement("div");
    attachmentGroup.className = "chat-attachments";
    attachedFiles.forEach(({ file, type }) => {
      const item = document.createElement("span");
      item.className = "chat-attachment";
      item.textContent = `${type}: ${file.name}`;
      attachmentGroup.append(item);
    });
    conversation.append(attachmentGroup);
    pendingMessages.push(attachmentGroup);
  }

  const waiting = appendMessage("Thinking…", "chat-message assistant");
  conversation.scrollTop = conversation.scrollHeight;
  sendButton.disabled = true;
  attachButton.disabled = true;
  voiceButton.disabled = true;
  let savedUserMessage = false;
  let sessionId;

  try {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) throw new Error("Sign in with a verified account to use AI Mentor.");

    sessionId = currentSessionId || crypto.randomUUID();
    currentSessionId = sessionId;
    await saveChatMessage(user, sessionId, "user", prompt);
    savedUserMessage = true;
    addSavedMessage(sessionId, "user", prompt);
    chatHistory.push({ role: "user", text: prompt });

    const conversationContext = chatHistory
      .slice(0, -1)
      .map((item) => `${item.role}: ${item.text}`)
      .join("\n");
    const aiPrompt = `
You are AI Mentor, a friendly and intelligent study assistant.

Help students understand their subjects.
Explain difficult concepts in simple language.
Give examples wherever helpful.
Use step-by-step explanations for difficult questions.

Previous conversation:
${conversationContext}

Student's question:
${prompt}
`;

    const result = await model.generateContent(aiPrompt);
    const answer = result.response.text();

    if (!answer || !answer.trim()) {
      throw new Error("AI Mentor returned an empty response.");
    }

    waiting.textContent = answer;
    chatHistory.push({ role: "model", text: answer });
    try {
      await saveChatMessage(user, sessionId, "model", answer);
      addSavedMessage(sessionId, "model", answer);
    } catch (error) {
      console.error("Could not save AI Mentor reply:", error);
      showNotice("Your question is saved, but its reply could not be saved to chat history.");
    }

    if (chatHistory.length > 12) chatHistory.splice(0, chatHistory.length - 12);
    clearAttachments();
    conversation.scrollTop = conversation.scrollHeight;
  } catch (error) {
    if (savedUserMessage) {
      pendingMessages.slice(1).forEach((item) => item.remove());
    } else {
      pendingMessages.forEach((item) => item.remove());
    }
    waiting.remove();
    if (!conversation.childElementCount) {
      conversation.hidden = true;
      emptyState.hidden = false;
    }
    console.error("AI Mentor request failed:", error.message);
    showNotice(savedUserMessage
      ? "Your question is saved in chat history, but AI Mentor couldn't answer. Try again."
      : "Your message couldn't be saved. Check your connection and Firestore rules, then try again.");
    if (!savedUserMessage && !promptField.value.trim()) {
      promptField.value = message;
      promptField.style.height = "auto";
      promptField.style.height = `${Math.min(promptField.scrollHeight, 140)}px`;
    }
  } finally {
    sendButton.disabled = false;
    attachButton.disabled = false;
    voiceButton.disabled = false;
    renderChatSessions();
    promptField.focus();
  }
});

promptField.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    document.querySelector(".send-button").click();
  }
  if (event.key === "Escape" && sidebar.classList.contains("open")) setSidebarOpen(false);
});

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    window.location.replace("index.html?mode=signin");
    return;
  }

  const name = user.displayName || user.email || "Student";

  document.querySelector("[data-account-name]").textContent = name;

  document.querySelector("[data-account-initials]").textContent = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase())
    .join("");

  // Load student's previous chat history
  await loadChatHistory(user);
});

window.addEventListener("beforeunload", (event) => {
  if (!sendButton.disabled) return;
  event.preventDefault();
  event.returnValue = "";
});

window.addEventListener("pagehide", () => {
  if (mediaRecorder?.state === "recording") mediaRecorder.stop();
  releaseMicrophone();
  attachments.forEach((attachment) => {
    if (attachment.url) URL.revokeObjectURL(attachment.url);
  });
});
