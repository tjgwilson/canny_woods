const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector(".site-nav");
const header = document.querySelector(".site-header");

if (header && menu && nav) {
  document.documentElement.classList.add("js-ready");

  function updateHeader() {
    header.classList.toggle("is-compact", window.scrollY > 64);
  }

  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("pageshow", updateHeader);
  updateHeader();

  function showMenu(open) {
    nav.classList.toggle("is-open", open);
    menu.setAttribute("aria-expanded", String(open));
  }

  menu.addEventListener("click", () => showMenu(menu.getAttribute("aria-expanded") === "false"));
  header.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      showMenu(false);
      menu.focus();
    }
  });
}

const enquiryForm = document.querySelector(".enquiry-form");
const enquiryEmail = document.querySelector("#enquiry-email");

if (enquiryForm && enquiryEmail) {
  const name = enquiryForm.elements.namedItem("name");
  const topic = enquiryForm.elements.namedItem("topic");
  const message = enquiryForm.elements.namedItem("message");
  const status = enquiryForm.querySelector(".enquiry-status");
  const requestedTopic = new URLSearchParams(window.location.search).get("topic");

  if (Array.from(topic.options).some((option) => option.value === requestedTopic)) {
    topic.value = requestedTopic;
  }

  enquiryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const subject = "Canny Park Wood – " + topic.selectedOptions[0].textContent;
    const body = "Name: " + name.value.trim() + "\r\n\r\n" + message.value.trim().replace(/\r?\n/g, "\r\n");
    status.textContent = "If a draft did not open, use the email address above.";
    window.location.href = enquiryEmail.href + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  });

  enquiryForm.hidden = false;
}

const pictures = Array.from(document.querySelectorAll("[data-photo]"));

if (pictures.length && typeof window.HTMLDialogElement?.prototype.showModal === "function") {
  const dialog = document.createElement("dialog");
  dialog.className = "photo-dialog";
  dialog.setAttribute("aria-label", "Photo viewer");
  dialog.innerHTML = `
    <div class="photo-toolbar">
      <div>
        <button type="button" data-step="-1">Previous</button>
        <button type="button" data-step="1">Next</button>
      </div>
      <button type="button" data-close autofocus>Close</button>
    </div>
    <figure>
      <img alt="">
      <figcaption aria-live="polite"></figcaption>
    </figure>
  `;
  document.body.append(dialog);

  const preview = dialog.querySelector("img");
  const caption = dialog.querySelector("figcaption");
  const previous = dialog.querySelector('[data-step="-1"]');
  const next = dialog.querySelector('[data-step="1"]');
  const close = dialog.querySelector("[data-close]");
  let activeIndex = 0;
  let opener;

  function showPicture(index) {
    if (index < 0 || index >= pictures.length) return;

    activeIndex = index;
    const link = pictures[activeIndex];
    const description = link.querySelector("img").alt;
    preview.alt = description;
    preview.src = link.href;
    caption.textContent = link.dataset.caption || description;
    previous.disabled = index === 0;
    next.disabled = index === pictures.length - 1;

    if ((document.activeElement === previous && previous.disabled) ||
        (document.activeElement === next && next.disabled)) {
      close.focus();
    }
  }

  pictures.forEach((link, index) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      showPicture(index);
      dialog.showModal();
    });
  });

  previous.addEventListener("click", () => showPicture(activeIndex - 1));
  next.addEventListener("click", () => showPicture(activeIndex + 1));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => opener?.focus());
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") showPicture(activeIndex - 1);
    if (event.key === "ArrowRight") showPicture(activeIndex + 1);
  });
}
