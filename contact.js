const inquiryForm = document.querySelector("#inquiry-form");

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
  location.href = `${inquiryForm.getAttribute("action")}?subject=${subject}&body=${encodeURIComponent(body)}`;
});
