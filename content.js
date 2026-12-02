{
  const endpoint = "https://anhar-portfolio-intake.widebean3.chatgpt.site/content";
  const attributes = new Map([
    ["text", "contentText"], ["link", "contentLink"], ["image", "contentImage"], ["alt", "contentAlt"]
  ]);

  function applyContent(entries) {
    for (const [kind, property] of attributes) {
      for (const element of document.querySelectorAll(`[data-content-${kind}]`)) {
        const value = entries[element.dataset[property]];
        if (typeof value !== "string") continue;
        if (kind === "text") {
          if (element.hasAttribute("data-content-leading")) {
            element.firstChild.nodeValue = value + " ";
          } else {
            element.textContent = value;
          }
        } else if (kind === "image") {
          element.removeAttribute("srcset");
          if (element.dataset.src) element.dataset.src = value;
          else element.src = value;
        } else {
          element.setAttribute(kind === "link" ? "href" : "alt", value);
        }
      }
    }
  }

  fetch(endpoint, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(4000) })
    .then((response) => response.ok ? response.json() : null)
    .then((data) => { if (data?.values) applyContent(data.values); })
    .catch(() => {});
}
