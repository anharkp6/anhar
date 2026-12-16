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
const buttons = all(".project-open");
const marquee = select(".marquee");
const footer = select(".footer-mark");
const dialog = select("#project-dialog");
let frame = 0;
let opener;
const hero = select(".hero");
const heroSequence = select(".hero-sequence");
const ticker = select(".experience-ticker-track");
const tickerCopy = ticker.firstElementChild.cloneNode(true);
tickerCopy.setAttribute("aria-hidden", "true");
ticker.append(tickerCopy);
const tickerToggle = select(".experience-ticker-toggle");

tickerToggle.addEventListener("click", () => {
  const paused = ticker.classList.toggle("is-paused");
  tickerToggle.textContent = paused ? "Resume motion" : "Pause motion";
});
const scenes = all("[data-scroll-scene]");
const nearbyScenes = new Set();
const sceneObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) nearbyScenes.add(entry.target);
    else nearbyScenes.delete(entry.target);
  }
  schedule();
}, { rootMargin: "20% 0px" });
scenes.forEach((scene) => sceneObserver.observe(scene));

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
  const heroTravel = Math.max(1, heroSequence.offsetHeight - hero.offsetHeight);
  const heroProgress = clamp(-heroSequence.getBoundingClientRect().top / heroTravel);
  set(hero, "--hero-progress", heroProgress.toFixed(3));

  const distance = Math.min(110, height * .14);
  const positions = [...nearbyScenes].map((scene) => {
    const rect = scene.getBoundingClientRect();
    const progress = clamp((height - rect.top) / (height + rect.height));
    const direction = scene.dataset.scrollScene === "reverse" ? -1 : 1;
    const span = scene.matches(".story-photo, .project-image") ? Math.min(distance, rect.height * .21) : distance;
    const offset = (progress - .5) * span * direction;
    return { scene, offset, progress };
  });
  for (const { scene, offset, progress } of positions) {
    set(scene, "--scene-y", `${offset.toFixed(1)}px`);
    set(scene, "--scene-position", progress.toFixed(3));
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

function resetMotion() {
  tickerToggle.hidden = reduced.matches;
  if (reduced.matches) {
    for (const element of [hero, ...scenes, marquee, footer]) {
      [...element.style].filter((property) => property.startsWith("--")).forEach((property) => element.style.removeProperty(property));
    }
  }
  schedule();
}

const projectInfo = {
  abcon: ["WordPress", "A brand growth consultancy in Dubai.", "https://abconbranding.com/"],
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
    art.className = `site-screenshot dialog-art ${button.dataset.project}`;
    const preview = button.querySelector(".project-image img").cloneNode();
    preview.sizes = "(max-width: 760px) 90vw, 620px";
    preview.loading = "eager";
    art.replaceChildren(preview);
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
addEventListener("resize", resetMotion);
reduced.addEventListener("change", resetMotion);
resetMotion();
