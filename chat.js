{
  const launcher = document.querySelector(".chat-launch");
  const chat = document.querySelector("#portfolio-chat");
  const chatLog = chat.querySelector(".chat-log");
  const chatForm = chat.querySelector(".chat-input");
  const question = chat.querySelector("#chat-question");
  const inquiry = document.querySelector("#inquiry-form");
  const services = [
    [/hubspot|hubl|hubdb|cms hub/i, "HubSpot CMS development", "Anhar builds custom HubSpot themes, modules, and templates with HubL and HubDB."],
    [/wordpress|woocommerce/i, "WordPress development", "Anhar builds and customizes WordPress sites with content clients can edit."],
    [/speed|performance|optim[izs]+|core web vitals/i, "Website performance", "Anhar can help improve page speed and address front-end performance issues."],
    [/figma|front.?end|javascript|animation|responsive/i, "Front-end development", "Anhar turns designs into responsive websites and builds accessible interactions and scroll animations."],
    [/shopify|storefront|e.?commerce/i, "Other", "Anhar customizes Shopify storefront layouts and theme sections."]
  ];
  let service = "";
  let projectDetails = "";

  function message(text, visitor = false) {
    const note = document.createElement("p");
    note.className = visitor ? "chat-message chat-visitor" : "chat-message";
    note.textContent = text;
    chatLog.append(note);
    return note;
  }

  function link(note, text, href) {
    const action = document.createElement("a");
    action.href = href;
    action.textContent = text;
    if (href.startsWith("#")) action.addEventListener("click", () => chat.close());
    note.append(document.createElement("br"), action);
  }

  function offerInquiry(note) {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "chat-handoff";
    action.textContent = "Review inquiry form";
    action.addEventListener("click", () => {
      const select = inquiry.elements.namedItem("service");
      const details = inquiry.elements.namedItem("details");
      if (!select.value && service) select.value = service;
      if (!details.value.trim() && projectDetails) details.value = projectDetails;
      inquiry.dataset.inquirySource = "Portfolio assistant";
      chat.close();
      location.hash = "contact";
      const name = inquiry.elements.namedItem("name");
      if (!name.matches(":disabled")) name.focus({ preventScroll: true });
    });
    note.append(document.createElement("br"), action);
  }

  function reply(text) {
    message(text, true);
    const match = services.find(([pattern]) => pattern.test(text));
    if (match) service = match[1];
    if (text.length > 22 && !/^(see projects|start a project)$/i.test(text)) projectDetails = text;

    if (/^(see projects|view work)$|portfolio|case stud|past work|examples/i.test(text)) {
      link(message("See selected builds and links to live HubSpot and WordPress projects."), "Explore selected work", "#work");
    } else if (/email|contact|speak|human/i.test(text) && !match) {
      const note = message("You can send an inquiry for Anhar to review, or email him directly.");
      offerInquiry(note);
      link(note, "Email Anhar", document.querySelector('.contact a[href^="mailto:"]').getAttribute("href"));
    } else if (/price|budget|cost|quote|timeline|how long/i.test(text) && !match) {
      offerInquiry(message("Pricing and timing depend on the scope. Share what you need, your deadline, and any example links so Anhar can follow up."));
    } else if (match) {
      offerInquiry(message(match[2] + " If that sounds like your project, you can review and send an inquiry."));
    } else if (/start|project|need|want|build|help/i.test(text)) {
      offerInquiry(message("Tell me what you’re building, or open the inquiry form to share your goals and contact details with Anhar."));
    } else {
      offerInquiry(message("I can help with HubSpot, WordPress, front-end development, and website performance. Try one of those topics, or open the inquiry form to ask Anhar directly."));
    }
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  launcher.addEventListener("click", () => {
    chat.showModal();
    question.focus();
  });
  chat.querySelector(".chat-close").addEventListener("click", () => chat.close());
  chat.addEventListener("click", (event) => {
    if (event.target === chat) chat.close();
  });
  chat.querySelectorAll("[data-chat-question]").forEach((button) => {
    button.addEventListener("click", () => reply(button.dataset.chatQuestion));
  });
  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = question.value.trim();
    if (!text) return;
    question.value = "";
    reply(text);
  });
  launcher.hidden = false;
}
