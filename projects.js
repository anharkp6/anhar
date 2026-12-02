const filter = document.querySelector(".directory-filter");
const industry = document.querySelector("#industry");
const count = document.querySelector("#project-count");
const cards = document.querySelectorAll(".directory-card");

function updateProjects() {
  let visible = 0;
  for (const card of cards) {
    card.hidden = industry.value !== "" && card.dataset.industry !== industry.value;
    if (!card.hidden) visible++;
  }
  count.textContent = `${visible} ${visible === 1 ? "project" : "projects"}`;
}

industry.addEventListener("change", updateProjects);
updateProjects();
filter.hidden = false;
