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
  if (table.closest(".title-list")) {
    setupCatalog(table, rows);
    continue;
  }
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

// Keep every title, detail and download available with scripting disabled.
function setupCatalog(table, rows) {
  const frame = table.parentElement;
  const digits = text => Number(text.replaceAll(",", ""));
  const normalize = text => text.toLowerCase().normalize("NFKC").replace(/\s+/g, " ").trim();
  const index = rows.map(row => {
    const cells = [...row.cells];
    const terms = [...row.querySelectorAll("summary bdi, dd, td")].map(node => node.textContent);
    return {
      row,
      label: normalize(terms.join(" ")),
      title: row.querySelector("summary bdi").textContent,
      language: cells[1].textContent,
      year: digits(cells[2].textContent),
      words: digits(cells[3].textContent),
      tokens: digits(cells[4].textContent),
      flagged: digits(cells[5].textContent),
    };
  });
  const bar = document.createElement("div");
  bar.className = "study-search title-tools";
  const search = document.createElement("input");
  search.type = "search";
  search.autocomplete = "off";
  search.placeholder = "Title, author, ISBN, subject or ID";
  search.setAttribute("aria-label", "Search book metadata");
  const selector = (label, choices) => {
    const select = document.createElement("select");
    select.setAttribute("aria-label", label);
    for (const [value, title] of choices) select.add(new Option(title, value));
    return select;
  };
  const languages = [...new Set(index.map(item => item.language))].sort();
  const language = selector("Filter by language", [["", "All languages"], ...languages.map(s => [s, s])]);
  const order = selector("Sort books", [
    ["", "Flagged words ↓"], ["words", "Words ↓"], ["tokens", "Tokens ↓"],
    ["year", "Year ↑"], ["title", "Title A–Z"],
  ]);
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "hbtn";
  clear.textContent = "Clear";
  const status = document.createElement("output");
  status.setAttribute("aria-live", "polite");
  bar.append(search, language, order, clear, status);
  frame.before(bar);
  const format = n => n.toLocaleString("en-US");
  function filter() {
    const query = normalize(search.value);
    let n = 0, words = 0, tokens = 0, flagged = 0;
    for (const item of index) {
      const hidden = Boolean((language.value && language.value !== item.language) || !item.label.includes(query));
      item.row.hidden = hidden;
      if (!hidden) {
        n++;
        words += item.words;
        tokens += item.tokens;
        flagged += item.flagged;
      }
    }
    status.textContent = language.value || query
      ? [format(n) + " of " + format(rows.length) + " books", format(words) + " words", format(tokens) + " tokens",
         format(flagged) + " flagged words"].join(" · ") : "";
    clear.hidden = !language.value && !search.value && !order.value;
    frame.scrollTop = frame.scrollLeft = 0;
    queueUpdate();
  }
  function sort() {
    const by = order.value;
    const list = index.slice();
    if (by) list.sort((a, b) => {
      if (by === "title") return a.title.localeCompare(b.title);
      if (by === "year") return a.year - b.year;
      return b[by] - a[by];
    });
    table.tBodies[0].append(...list.map(item => item.row));
    filter();
  }
  function reset() {
    search.value = language.value = order.value = "";
    sort();
  }
  search.addEventListener("input", filter);
  language.addEventListener("change", filter);
  order.addEventListener("change", sort);
  clear.addEventListener("click", () => { reset(); search.focus(); });
  function openLink() {
    const item = index.find(entry => "#" + entry.row.id === location.hash);
    if (!item) return;
    if (item.row.hidden) reset();
    item.row.querySelector("details").open = true;
    item.row.scrollIntoView({block: "start", inline: "nearest"});
    queueUpdate();
  }
  window.addEventListener("hashchange", openLink);
  filter();
  openLink();
}
