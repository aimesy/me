// The report and all downloads work without JavaScript.
const nav = document.querySelector(".benchmark .category-nav");
const links = [...nav.querySelectorAll(".category-link")];
const sections = links.map(link => document.querySelector(link.hash));

// Words and Books share a row on wide screens. Prefer the requested anchor there.
function markSection() {
  const y = nav.getBoundingClientRect().bottom + 60;
  const hash = location.hash;
  let current = 0;
  for (let i = 1; i < sections.length; i++) {
    const top = sections[i].getBoundingClientRect().top;
    if (top > y) break;
    if (top !== sections[current].getBoundingClientRect().top || links[i].hash === hash) current = i;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    current = links.length - 1;
  }
  links.forEach((link, i) => {
    if (i === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
let pending = false;
function queueUpdate() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    markSection();
    pending = false;
  });
}
for (const type of ["scroll", "resize", "hashchange", "pageshow"]) {
  window.addEventListener(type, queueUpdate, { passive: true });
}
document.addEventListener("toggle", queueUpdate, true);
markSection();

// Filter only the visible rows of long tables. A CSV link always exports the full table.
for (const table of document.querySelectorAll(".benchmark table")) {
  const rows = [...table.tBodies[0].rows];
  if (rows.length < 45) continue;
  const name = table.getAttribute("aria-label").replaceAll("_", " ");
  const labels = rows.map(row => [...row.cells].map(cell => cell.textContent.trim()).join(" ").toLowerCase());
  const bar = document.createElement("div");
  bar.className = "study-search";
  const input = document.createElement("input");
  input.type = "search";
  input.setAttribute("aria-label", "Filter " + name);
  input.placeholder = "Filter " + name;
  input.autocomplete = "off";
  const output = document.createElement("output");
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "hbtn";
  reset.textContent = "Clear";
  reset.hidden = true;
  function filter() {
    const query = input.value.toLowerCase().trim();
    let count = 0;
    rows.forEach((row, i) => {
      row.hidden = !labels[i].includes(query);
      if (!row.hidden) count++;
    });
    reset.hidden = !input.value;
    output.textContent = query ? count + " of " + rows.length + " rows" : rows.length + " rows";
    queueUpdate();
  }
  input.addEventListener("input", filter);
  reset.addEventListener("click", () => {
    input.value = "";
    filter();
    input.focus();
  });
  bar.append(input, reset, output);
  table.parentNode.before(bar);
  filter();
}
