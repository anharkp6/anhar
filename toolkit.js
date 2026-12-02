{
  const toolkit = document.querySelector(".toolkit");
  const choices = [...toolkit.querySelectorAll(".toolkit-choice")];
  const scrollMode = matchMedia("(min-width: 850px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)");
  let selectedManually = false;
  let frame = 0;
  let previousProgress;

  toolkit.addEventListener("change", () => { selectedManually = true; });
  toolkit.addEventListener("focusin", () => { selectedManually = true; });
  toolkit.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".toolkit-tile")) selectedManually = true;
  });

  function updateToolkit() {
    frame = 0;
    if (!scrollMode.matches) return;
    const distance = Math.max(1, toolkit.offsetHeight - innerHeight);
    const progress = Math.max(0, Math.min(1, -toolkit.getBoundingClientRect().top / distance));
    if (progress === previousProgress) return;
    previousProgress = progress;
    toolkit.style.setProperty("--tool-progress", progress);
    if (!selectedManually) {
      const index = Math.min(choices.length - 1, Math.floor(progress * choices.length));
      choices[index].checked = true;
    }
  }

  function scheduleToolkitUpdate() {
    if (!frame) frame = requestAnimationFrame(updateToolkit);
  }

  function setToolkitMode() {
    toolkit.classList.toggle("is-scrollable", scrollMode.matches);
    scheduleToolkitUpdate();
  }

  addEventListener("scroll", scheduleToolkitUpdate, { passive: true });
  addEventListener("resize", scheduleToolkitUpdate);
  scrollMode.addEventListener("change", setToolkitMode);
  setToolkitMode();
}
