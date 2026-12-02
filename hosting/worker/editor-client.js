const form = document.querySelector("#editor");
const picker = document.querySelector("#section");
const fields = document.querySelector("#fields");
const feedback = document.querySelector("#save-status");
const save = form.querySelector("button");
const original = new Map();
let values = {};
let revision = "";

function renderSection() {
  fields.replaceChildren();
  for (const field of original.values()) {
    if (field.group !== picker.value) continue;
    const label = document.createElement("label");
    const labelText = document.createElement("span");
    const before = field.value.length > 78 ? field.value.slice(0, 77) + "…" : field.value;
    const names = { text: "Text", link: "Link", image: "Image URL", alt: "Image description" };
    labelText.textContent = names[field.kind] + " · " + before;
    const control = document.createElement(field.kind === "text" && field.value.length > 72 ? "textarea" : "input");
    control.value = values[field.key] ?? field.value;
    control.maxLength = field.kind === "text" || field.kind === "alt" ? 2400 : 1600;
    if (control.tagName === "TEXTAREA") control.rows = 3;
    if (field.kind === "image" || field.kind === "link") {
      control.inputMode = "url";
      control.required = true;
    }
    control.addEventListener("input", () => {
      if (control.value === field.value) delete values[field.key];
      else values[field.key] = control.value;
    });
    label.append(labelText, control);
    fields.append(label);
  }
}

picker.addEventListener("change", renderSection);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  save.disabled = true;
  picker.disabled = true;
  fields.inert = true;
  feedback.textContent = "Publishing…";
  try {
    const response = await fetch("/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revision, values }),
      signal: AbortSignal.timeout(10000)
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw Error(data.error || "Could not publish content. Verify your sign-in and try again.");
    revision = data.revision;
    values = data.values;
    renderSection();
    feedback.textContent = "Published. Refresh the public portfolio to see your changes.";
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    save.disabled = false;
    picker.disabled = false;
    fields.inert = false;
  }
});

async function loadEditor() {
  try {
    const response = await fetch("/admin/content", { cache: "no-store" });
    if (!response.ok) throw Error("Could not load editable content. Verify your sign-in and refresh.");
    const data = await response.json();
    revision = data.revision;
    values = data.values;
    for (const field of data.fields) original.set(field.key, field);
    for (const group of new Set(data.fields.map((field) => field.group))) {
      picker.add(new Option(group, group));
    }
    picker.disabled = false;
    save.disabled = false;
    renderSection();
    feedback.textContent = "";
  } catch (error) {
    feedback.textContent = error.message;
  }
}
loadEditor();
