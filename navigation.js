{
  const button = document.querySelector(".menu-toggle");
  const menu = document.querySelector("#site-menu");
  const links = [...menu.querySelectorAll(".menu-links a")];
  const image = menu.querySelector("img[data-src]");

  function markCurrent() {
    const threshold = innerHeight * .37;
    let current = links[0];
    for (const link of links) {
      if (document.querySelector(link.hash).getBoundingClientRect().top <= threshold) current = link;
      link.removeAttribute("aria-current");
    }
    current.setAttribute("aria-current", "location");
  }

  button.addEventListener("click", () => {
    markCurrent();
    if (image.dataset.src) {
      image.src = image.dataset.src;
      delete image.dataset.src;
    }
    menu.showModal();
    button.setAttribute("aria-expanded", "true");
  });
  menu.querySelector(".menu-close").addEventListener("click", () => menu.close());
  menu.addEventListener("click", (event) => {
    if (event.target === menu) menu.close();
  });
  menu.addEventListener("close", () => {
    button.setAttribute("aria-expanded", "false");
  });
  for (const link of links) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      menu.close();
      const section = document.querySelector(link.hash);
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      section.setAttribute("tabindex", "-1");
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: "start" });
    });
  }
  button.hidden = false;
  document.querySelector(".nav").classList.add("nav-enhanced");
}
