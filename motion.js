const root = document.documentElement;
root.classList.add("js");

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const select = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const clamp = (value) => Math.min(1, Math.max(0, value));
const set = (element, name, value) => {
  const next = String(value);
  if (element.style.getPropertyValue(name) !== next) element.style.setProperty(name, next);
};
const work = select(".work");
const gallery = select(".gallery");
const projects = all(".project");
const buttons = all(".project-open");
const hero = select(".hero");
const story = select(".story-grid");
const marquee = select(".marquee");
const footer = select(".footer-mark");
const dialog = select("#project-dialog");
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
  set(hero, "--hero-shift", `${heroProgress * 34}px`);
  set(hero, "--hero-scale", 1.04 + heroProgress * .09);

  const storyRect = story.getBoundingClientRect();
  if (storyRect.bottom >= 0 && storyRect.top < height) {
    const distance = Math.max(1, storyRect.height);
    set(story, "--story-progress", clamp((height * .65 - storyRect.top) / distance));
  }

  const tape = 1 - clamp(marquee.getBoundingClientRect().top / height);
  set(marquee, "--marquee-left", `${-4 - tape * 18}vw`);
  set(marquee, "--marquee-right", `${-23 + tape * 19}vw`);

  const closing = clamp((height - footer.getBoundingClientRect().top) / Math.max(1, footer.offsetHeight * .8));
  set(footer, "--footer-inset", `${(1 - closing) * 98}%`);
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function galleryPosition() {
  const end = Math.max(1, gallery.scrollWidth - gallery.clientWidth);
  set(work, "--gallery-progress", clamp(gallery.scrollLeft / end));
}

function resetMotion() {
  if (reduced.matches) {
    for (const element of [hero, story, marquee, footer]) {
      [...element.style].filter((property) => property.startsWith("--")).forEach((property) => element.style.removeProperty(property));
    }
  }
  galleryPosition();
  schedule();
}

all("[data-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const end = gallery.scrollWidth - gallery.clientWidth;
    const step = Number(button.dataset.step);
    let next = gallery.scrollLeft + step * (projects[1].offsetLeft - projects[0].offsetLeft);
    if (step > 0 && gallery.scrollLeft >= end - 2) next = 0;
    if (step < 0 && gallery.scrollLeft <= 2) next = end;
    gallery.scrollTo({ left: next, behavior: reduced.matches ? "instant" : "smooth" });
  });
});

const projectInfo = {
  abcon: ["WordPress", "A brand growth consultancy in Dubai. This is also the motion reference for this portfolio.", "https://abconbranding.com/"],
  expansion: ["HubSpot CMS", "A website for a global employment and expansion services provider.", "https://www.globalexpansion.com/"],
  velsera: ["HubSpot CMS", "A website for a precision medicine and bioinformatics company.", "https://velsera.com/"],
  braintrust: ["HubSpot CMS", "A website for a talent platform that connects companies with skilled professionals.", "https://www.usebraintrust.com/"]
};

buttons.forEach((button) => {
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
gallery.addEventListener("scroll", galleryPosition, { passive: true });
addEventListener("resize", resetMotion);
reduced.addEventListener("change", resetMotion);
resetMotion();
