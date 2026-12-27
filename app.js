const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
const toast = document.querySelector("#toast");
const searchInput = document.querySelector("#dashboard-search");
const searchableCards = [...document.querySelectorAll("[data-search]")];
let toastTimeout;

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
}).format(new Date()).toLocaleUpperCase();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

menuToggle.addEventListener("click", () => {
  const isOpen = sidebar.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (!link.getAttribute("href")?.startsWith("#")) return;
    event.preventDefault();
    document.querySelector(".nav-link.active")?.classList.remove("active");
    link.classList.add("active");
    const page = link.dataset.page;
    document.querySelector("#current-page").textContent = page;
    document.title = `AI Study Mentor | ${page}`;
    if (window.innerWidth <= 720) {
      sidebar.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
    if (page !== "Dashboard") showToast(`${page} is ready for you.`);
  });
});

searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim().toLocaleLowerCase();
  let visibleCount = 0;
  searchableCards.forEach((card) => {
    const matches = !query || card.dataset.search.toLocaleLowerCase().includes(query) || card.textContent.toLocaleLowerCase().includes(query);
    card.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  document.querySelector("#empty-search").hidden = visibleCount > 0;
});

document.querySelectorAll("[data-toast]").forEach((button) => {
  button.addEventListener("click", () => showToast(button.dataset.toast));
});

document.querySelectorAll(".task-item input").forEach((checkbox) => {
  checkbox.addEventListener("change", () => {
    const remaining = document.querySelectorAll(".task-item input:not(:checked)").length;
    document.querySelector(".task-count").textContent = String(remaining);
    if (checkbox.checked) showToast("Nice work — task completed!");
  });
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === "Escape" && sidebar.classList.contains("open")) {
    sidebar.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});
