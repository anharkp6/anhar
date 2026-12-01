const root = document.documentElement;
root.classList.add("js");

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(min-width: 900px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)");
const select = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const clamp = (value) => Math.min(1, Math.max(0, value));
const set = (element, name, value) => element.style.setProperty(name, value);
const work = select(".work");
const pin = select(".work-pin");
const gallery = select(".gallery");
const projects = all(".project");
const buttons = all(".project-open");
const portal = select(".perspective");
const words = all(".portal-words p");
const stack = all("[data-stack]");
const hero = select(".hero");
const marquee = select(".marquee");
const portrait = select(".portrait");
const footer = select(".footer-mark");
const dialog = select("#project-dialog");
let travel = 0;
let frame = 0;
let opener;

const reveal = new IntersectionObserver((entries, observer) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("visible");
    observer.unobserve(entry.target);
  }
}, { threshold: 0.04 });
all("[data-reveal]").forEach((element) => reveal.observe(element));

function draw() {
  frame = 0;
  if (reduced.matches) return;

  const height = innerHeight;
  const heroProgress = clamp(-hero.getBoundingClientRect().top / height);
  set(hero, "--hero-shift", `${heroProgress * 115}px`);
  set(hero, "--hero-scale", 1.06 + heroProgress * .16);

  const portalProgress = clamp(-portal.getBoundingClientRect().top / Math.max(1, portal.offsetHeight - height));
  set(portal, "--portal-size", `${clamp((portalProgress - .10) / .56) * 75}%`);
  set(portal, "--portal-opacity", clamp((portalProgress - .26) / .12));
  const activeWord = Math.min(words.length - 1, Math.max(0, Math.floor((portalProgress - .31) / .22)));
  words.forEach((word, index) => word.classList.toggle("active", index === activeWord));

  const progress = desktop.matches ? clamp(-work.getBoundingClientRect().top / Math.max(1, travel)) : 1;
  set(work, "--gallery-shift", `${-progress * travel}px`);
  set(work, "--gallery-progress", progress);
  projects.forEach((project) => {
    const rect = project.getBoundingClientRect();
    const amount = desktop.matches
      ? Math.min(clamp((innerWidth - rect.left) / (rect.width * .75)), clamp((height - rect.top) / (rect.height * .55)))
      : clamp((height - rect.top) / (rect.height * .6));
    set(project, "--inset", `${(1 - amount) * 12}%`);
    set(project, "--zoom", 1 + (1 - amount) * .26);
  });

  stack.forEach((card, index) => {
    const next = stack[index + 1];
    const currentTop = card.getBoundingClientRect().top;
    const overlap = next ? clamp((height - next.getBoundingClientRect().top) / (height * .85)) : 0;
    set(card, "--card-scale", 1 - overlap * .08);
    set(card, "--card-light", 1 - overlap * .23);
    set(card, "--shape-turn", `${clamp((height - currentTop) / height) * 78 - 35}deg`);
    set(card, "--shape-y", `${clamp((height - currentTop) / height) * -52}px`);
  });

  const tape = 1 - clamp(marquee.getBoundingClientRect().top / height);
  set(marquee, "--marquee-left", `${-4 - tape * 18}vw`);
  set(marquee, "--marquee-right", `${-23 + tape * 19}vw`);

  const imageProgress = clamp((height - portrait.getBoundingClientRect().top) / (height * .75));
  set(portrait, "--portrait-inset", `${(1 - imageProgress) * 15}%`);
  set(portrait, "--portrait-zoom", 1 + (1 - imageProgress) * .18);

  const closing = clamp((height - footer.getBoundingClientRect().top) / Math.max(1, footer.offsetHeight * .8));
  set(footer, "--footer-inset", `${(1 - closing) * 98}%`);
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function sizeGallery() {
  const edge = parseFloat(getComputedStyle(pin).paddingRight);
  travel = desktop.matches ? Math.max(0, gallery.offsetWidth - pin.clientWidth + edge * 2) : 0;
  set(work, "--travel", `${travel}px`);
  if (reduced.matches) {
    [work, hero, portal, marquee, portrait, footer, ...stack, ...projects].forEach((element) => {
      [...element.style].filter((property) => property.startsWith("--") && property !== "--index").forEach((property) => element.style.removeProperty(property));
    });
  }
  schedule();
}

function goToProject(index) {
  const project = projects[index];
  if (!desktop.matches) {
    gallery.scrollTo({ left: project.offsetLeft - projects[0].offsetLeft, behavior: reduced.matches ? "instant" : "smooth" });
    return;
  }
  const offset = Math.min(travel, project.offsetLeft - projects[0].offsetLeft);
  const top = scrollY + work.getBoundingClientRect().top + offset;
  scrollTo({ top, behavior: "smooth" });
}

all("[data-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const origin = projects[0].offsetLeft;
    const position = desktop.matches ? clamp(-work.getBoundingClientRect().top / Math.max(1, travel)) * travel : gallery.scrollLeft;
    const current = projects.reduce((closest, project, index) => {
      const distance = Math.abs(Math.min(desktop.matches ? travel : gallery.scrollWidth - gallery.clientWidth, project.offsetLeft - origin) - position);
      return distance < closest.distance ? { index, distance } : closest;
    }, { index: 0, distance: Infinity }).index;
    const next = (current + Number(button.dataset.step) + projects.length) % projects.length;
    goToProject(next);
  });
});

const projectInfo = {
  abcon: ["WordPress", "A brand growth consultancy in Dubai. This is also the motion reference for this portfolio.", "https://abconbranding.com/"],
  expansion: ["HubSpot CMS", "A website for a global employment and expansion services provider.", "https://www.globalexpansion.com/"],
  velsera: ["HubSpot CMS", "A website for a precision medicine and bioinformatics company.", "https://velsera.com/"],
  braintrust: ["HubSpot CMS", "A website for a talent platform that connects companies with skilled professionals.", "https://www.usebraintrust.com/"]
};

buttons.forEach((button, index) => {
  button.addEventListener("focus", () => {
    const rect = button.getBoundingClientRect();
    if (rect.left < 0 || rect.right > innerWidth) goToProject(index);
  });
  button.addEventListener("click", () => {
    opener = button;
    const [platform, summary, url] = projectInfo[button.dataset.project];
    const title = button.querySelector("h3").textContent;
    const art = select(".dialog-art");
    art.className = `dialog-art ${button.dataset.project}`;
    art.textContent = title;
    select(".dialog-copy .eyebrow").textContent = platform;
    select("#dialog-title").textContent = title;
    select(".dialog-summary").textContent = summary;
    select(".dialog-link").href = url;
    dialog.showModal();
  });
});
select(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));

addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", sizeGallery);
desktop.addEventListener("change", sizeGallery);
reduced.addEventListener("change", sizeGallery);
sizeGallery();

const inquiryForm = select("#inquiry-form");
const emailContact = select('.contact a[href^="mailto:"]');

inquiryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = new FormData(inquiryForm);
  const name = fields.get("name").trim();
  const email = fields.get("email").trim();
  const company = fields.get("company").trim();
  const service = fields.get("service");
  const details = fields.get("details").trim();
  const body = [
    `Name: ${name}`,
    `Email: ${email}`,
    `Company: ${company || "Not provided"}`,
    `Service: ${service}`,
    "",
    details
  ].join("\r\n");
  const subject = encodeURIComponent("Portfolio project inquiry");
  location.href = `${emailContact.href}?subject=${subject}&body=${encodeURIComponent(body)}`;
});
inquiryForm.hidden = false;
