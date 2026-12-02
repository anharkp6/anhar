{
  const form = document.querySelector("#inquiry-form");
  const preferences = document.querySelector(".traffic-preferences");
  const endpoint = form?.dataset.endpoint || preferences?.dataset.endpoint;

  if (endpoint && preferences) {
    const consent = preferences.querySelector("input");
    const consentKey = "portfolio-traffic-consent";
    const sessionKey = "portfolio-visit";
    const sessionWindow = 30 * 60 * 1000;
    let visit;

    const read = (key) => {
      try { return sessionStorage.getItem(key); } catch { return null; }
    };
    const write = (key, value) => {
      try { sessionStorage.setItem(key, value); } catch { /* Storage is optional. */ }
    };
    const post = (data, options = {}) => fetch(endpoint, {
      method: "POST",
      body: new URLSearchParams(data),
      credentials: "omit",
      ...options
    });

    function startVisit() {
      const previous = read(sessionKey);
      const [id, last] = previous?.split(":") || [];
      visit = {
        id: crypto.randomUUID(),
        session: id && Date.now() - Number(last) < sessionWindow ? id : crypto.randomUUID(),
        visibleAt: document.hidden ? null : performance.now(),
        elapsed: 0
      };
      recordVisit();
    }

    function recordVisit() {
      if (!visit || !consent.checked) return;
      write(sessionKey, `${visit.session}:${Date.now()}`);
      const seconds = visit.elapsed + (visit.visibleAt === null ? 0 : performance.now() - visit.visibleAt);
      post({
        kind: "view",
        id: visit.id,
        session: visit.session,
        site: location.hostname,
        page: location.pathname,
        seconds: Math.floor(seconds / 1000)
      }, { keepalive: true }).catch(() => {});
    }

    consent.checked = read(consentKey) === "yes";
    preferences.hidden = false;
    consent.addEventListener("change", () => {
      write(consentKey, consent.checked ? "yes" : "no");
      if (consent.checked) startVisit();
      else {
        visit = undefined;
        write(sessionKey, "");
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (!visit) return;
      if (document.hidden && visit.visibleAt !== null) {
        visit.elapsed += performance.now() - visit.visibleAt;
        visit.visibleAt = null;
        recordVisit();
      } else if (!document.hidden && visit.visibleAt === null) {
        visit.visibleAt = performance.now();
      }
    });
    addEventListener("pagehide", recordVisit);
    setInterval(() => {
      if (!document.hidden) recordVisit();
    }, 30000);
    if (consent.checked) startVisit();

    if (form) {
      const button = form.querySelector("button");
      const status = form.querySelector(".inquiry-status");
      const campaign = new URLSearchParams(location.search);
      let inquiryId = crypto.randomUUID();
      form.querySelector("fieldset").disabled = false;
      button.disabled = false;
      document.querySelector("#inquiry-instructions").textContent =
        "Tell me about your project. I’ll use your details to respond to your inquiry.";
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const fields = new FormData(form);
        fields.set("kind", "inquiry");
        fields.set("id", inquiryId);
        fields.set("view", visit?.id || "");
        fields.set("source", campaign.get("utm_source") || form.dataset.inquirySource || "");
        fields.set("medium", campaign.get("utm_medium") || (form.dataset.inquirySource ? "chat" : ""));
        fields.set("campaign", campaign.get("utm_campaign") || "");
        button.disabled = true;
        status.textContent = "Sending…";
        try {
          const response = await post(fields, { signal: AbortSignal.timeout(15000) });
          const result = await response.json();
          if (!response.ok || !result.ok) throw new Error("Submission not confirmed");
          inquiryId = crypto.randomUUID();
          recordVisit();
          form.reset();
          delete form.dataset.inquirySource;
          status.textContent = "Thanks. Your inquiry was received.";
        } catch {
          status.textContent = "We couldn’t confirm delivery. Try again or use the contact links below.";
        } finally {
          button.disabled = false;
        }
      });
    }
  }
}
