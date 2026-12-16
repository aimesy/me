import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectsSource = readFileSync(new URL("../assets/projects.js", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const indexSource = readFileSync(new URL("../index.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const fictionSource = readFileSync(new URL("../fiction/index.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const contactSource = readFileSync(new URL("../contact/index.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const statsSource = readFileSync(new URL("../stats/index.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const stylesSource = readFileSync(new URL("../assets/styles.css", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const builderSource = readFileSync(new URL("./build-project-data.mjs", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const dataSource = readFileSync(new URL("../data/index.html", import.meta.url), "utf8");
const benchmarkSource = readFileSync(new URL("../data/pangram/index.html", import.meta.url), "utf8");
const refreshWorkflowSource = readFileSync(new URL("../.github/workflows/project-data.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const pagesWorkflowSource = readFileSync(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");

for (const retiredDependency of [
  "archive/cases-index.ndjson",
  "archive/cases/",
  "loadSfscDockets",
  "loadSfscCaseRecord",
  "SFSC docket search is unavailable",
  "@duckdb/duckdb-wasm",
  "data/tentatives-",
  "registerFileBuffer",
  "githubCommitsUrl",
  "releaseAssetPrefix",
  "data/common/shards/documents/manifest.json",
]) {
  assert.equal(
    projectsSource.includes(retiredDependency),
    false,
    `projects.js must not use the retired SFSC Pages dependency: ${retiredDependency}`,
  );
}

assert.match(indexSource, /data-sfsc-search/);
assert.doesNotMatch(indexSource, /data-sfsc-results/, "the SFSC panel must not return to a canned one-row search result");
assert.match(indexSource, /<div class="title-block">\s*<h1>Projects<\/h1>\s*<\/div>/);
assert.doesNotMatch(indexSource, /class="mini-pill"/);
assert.match(indexSource, /<link rel="icon" href="data:,">/);
assert.match(fictionSource, /<link rel="icon" href="data:,">/);
assert.match(contactSource, /<link rel="icon" href="data:,">/);
assert.match(statsSource, /<link rel="icon" href="data:,">/);
assert.match(statsSource, /src="https:\/\/sfsc\.amyc\.us\/#statistics"/);
assert.match(statsSource, /src="https:\/\/kcsc\.amyc\.us\/\?scope=statistics"/);
assert.match(statsSource, /frame-src https:\/\/sfsc\.amyc\.us https:\/\/kcsc\.amyc\.us/);
assert.match(statsSource, /Choose Attorney rankings or Judgment rankings below/);
assert.equal((statsSource.match(/<details class="data-project"[^>]*data-persist-open/g) || []).length, 2);
assert.equal((statsSource.match(/class="data-display-frame"/g) || []).length, 2);
assert.match(statsSource, /id="sfsc-statistics"[^>]*data-persist-open open/);
assert.match(statsSource, /id="kcsc-statistics"[^>]*data-persist-open>/);
assert.match(statsSource, /assets\/data-index\.css\?v=3/);
assert.match(statsSource, /assets\/data-index\.js\?v=2/);
assert.match(contactSource, /<title>Amy C<\/title>/);
for (const [source, activePage] of [
  [indexSource, "/"],
  [statsSource, "/stats/"],
  [dataSource, "/data/"],
  [benchmarkSource, "/data/"],
  [fictionSource, "/fiction/"],
  [contactSource, "/contact/"],
]) {
  assert.match(source, /href="\/"[^>]*>Projects<\/a>/);
  assert.match(source, /href="\/stats\/"[^>]*>Stats<\/a>/);
  assert.match(source, /href="\/data\/"[^>]*>Data<\/a>/);
  assert.match(source, /href="\/fiction\/"[^>]*>Fiction<\/a>/);
  assert.match(source, /href="\/contact\/"[^>]*>Contact<\/a>/);
  assert.match(source, new RegExp(`href="${activePage}"[^>]*aria-current="page"`));
  assert.match(source, /<html lang="en" data-amyc-public-records-footer="off">/);
  assert.match(source, /<body class="amyc-has-public-records-footer">/);
  assert.match(source, /<div class="amyc-public-records-footer" role="contentinfo" aria-label="Copyright">&copy; Amy Chattopadhyay<\/div>/);
}
assert.doesNotMatch(contactSource, /Amy Chattopadhyay\. Public court data, research tools, and other inquiries\./);
assert.doesNotMatch(fictionSource, /<p class="lede">Ocilentra, a science fiction book I completed in 2015 as a teenager\.<\/p>/);
assert.doesNotMatch(contactSource, /<form\b|assets\/contact\.js|I build public court archives/);
assert.match(contactSource, /<h2 id="contact-info-title">Contact information<\/h2>/);
assert.match(contactSource, /mailto:me@amyc\.us/);
assert.match(contactSource, /mailto:db@amyc\.us/);
assert.match(contactSource, /https:\/\/github\.com\/aimesy/);
assert.match(projectsSource, /input\.setAttribute\("aria-label", `Search \$\{mode\.label\}`\)/);
assert.match(projectsSource, /sfscSearchMode === "dockets" \? sfscDocketSearchUrl\(query\) : sfscRulingSearchUrl\(query\)/);
assert.match(projectsSource, /\$\('\[data-sfsc-form\]'\)\?\.addEventListener\("submit"/);
assert.match(indexSource, /<form class="mini-tools" data-sfsc-form role="search">/);
assert.match(indexSource, /data-sfsc-search aria-label="Search tentative rulings"/);
assert.match(indexSource, /data-mini-search="tentatives" aria-label="Search counties"/);
assert.match(indexSource, /data-mini-list="tentatives" aria-live="polite"/);
assert.match(indexSource, /data-mini-more="tentatives" aria-controls="tentatives-county-list">Load more<\/button>/);
const projectSection = (id) => {
  const start = indexSource.indexOf(`<section class="project`);
  const projectStart = indexSource.indexOf(`id="${id}"`, start);
  assert.notEqual(projectStart, -1, `${id} project card must exist`);
  const sectionStart = indexSource.lastIndexOf("<section", projectStart);
  const sectionEnd = indexSource.indexOf("</section>", projectStart);
  assert.notEqual(sectionEnd, -1, `${id} project card must be complete`);
  return indexSource.slice(sectionStart, sectionEnd + "</section>".length);
};
// The SFSC card nests <section> blocks, so slice it up to the next card.
const sfscSection = indexSource.slice(
  indexSource.lastIndexOf("<section", indexSource.indexOf('id="sfsc"')),
  indexSource.indexOf('<section class="project" id="tentatives">'),
);
assert.match(sfscSection, /<section class="project has-live-panel" id="sfsc">/);
// Each tab owns its rows: tentative material never shows under Dockets.
const rulingsView = sfscSection.slice(
  sfscSection.indexOf('<div data-sfsc-view="rulings">'),
  sfscSection.indexOf('<div data-sfsc-view="dockets" hidden>'),
);
const docketsView = sfscSection.slice(sfscSection.indexOf('<div data-sfsc-view="dockets" hidden>'));
assert.ok(rulingsView.length > 0 && docketsView.length > 0, "the SFSC panel must have Tentatives and Dockets views");
const sfscPanelOrder = ["data-sfsc-recent", "data-sfsc-upcoming", "data-sfsc-departments"].map((marker) => rulingsView.indexOf(marker));
assert.ok(sfscPanelOrder.every((index) => index > 0), "the Tentatives view keeps recent, upcoming, and department rows");
assert.deepEqual(
  [...sfscPanelOrder].sort((a, b) => a - b),
  sfscPanelOrder,
  "the Tentatives view leads with recent tentatives, then upcoming hearings and department totals",
);
assert.match(docketsView, /data-sfsc-prefixes/);
assert.doesNotMatch(docketsView, /data-sfsc-docket-stats/, "the Dockets view lists case records by prefix only");
assert.doesNotMatch(docketsView, /data-sfsc-recent|data-sfsc-upcoming|data-sfsc-departments/, "tentative rows stay out of the Dockets view");
assert.ok(
  sfscSection.indexOf('data-sfsc-mode="rulings"') < sfscSection.indexOf('data-sfsc-mode="dockets"'),
  "Tentatives is the first SFSC tab",
);
assert.match(projectsSource, /let sfscSearchMode = "rulings";/);
assert.match(projectsSource, /view\.hidden = view\.dataset\.sfscView !== sfscSearchMode;/);
// The panel uses the shared mini table and result rows, not its own visual language.
assert.match(projectsSource, /<a class="mini-result mini-result-row" href=/, "a recent ruling row links to the ruling as a whole");
assert.doesNotMatch(projectsSource, />View<\/a>/, "the outcome, not a View button, fills a ruling row's action slot");
assert.match(projectsSource, /class="mini-row mini-row-link"/);
assert.doesNotMatch(stylesSource, /\.sfsc-(?:chip|card|tone|outcome|tile|bar|jump)/, "the SFSC panel keeps the site's shared panel formatting");
assert.doesNotMatch(sfscSection, /rankings" tabindex|data-sfsc-judgments/, "rankings stay on the Stats page, not in the SFSC panel");
assert.match(
  sfscSection,
  /as the <a href="\/stats\/#sfsc-statistics">judgment<\/a> and <a href="\/stats\/#sfsc-statistics">attorney<\/a> rankings attest\./,
  "the SFSC copy must link judgment and attorney to the rankings on the Stats page",
);
assert.match(stylesSource, /\.sfsc-panel \{[^}]*contain: size;/, "the SFSC panel must take the copy column's height and scroll inside it");
for (const match of stylesSource.matchAll(/\.project\.has-live-panel \{[^}]*grid-template-columns:\s*([^;]+);/g)) {
  assert.equal(match[1].trim(), "1fr", "the SFSC panel keeps the shared project column width so card edges align");
}
assert.match(
  stylesSource,
  /@media \(max-width: 820px\) \{\s*\/\*[^*]*\*\/\s*\.project\.has-live-panel \.sfsc-panel \{\s*display: none;/,
  "the SFSC panel is not shown on single-column screens",
);
for (const rulingSource of ["raw/dept", "tentatives.parquet", "tentative_dispositions"]) {
  assert.equal(projectsSource.includes(rulingSource), false, `projects.js must read rulings from project-data.json, not ${rulingSource}`);
}
const tentativesSection = projectSection("tentatives");
const themesSection = projectSection("themes");
const kcscSection = projectSection("kcsc");
assert.doesNotMatch(tentativesSection, /class="chip warn"/);
assert.doesNotMatch(themesSection, /class="chip warn"/);
assert.match(themesSection, /data-theme-toggle>Theme Selector<\/button>/);
assert.match(themesSection, /href="https:\/\/github\.com\/aimesy\/themes">Repository<\/a>/);
assert.match(kcscSection, /<span class="chip warn">BETA<\/span>/);
assert.match(
  projectsSource,
  /metric\(target === "kcsc" \? "Documents Indexed" : "files", formatNumber\(target === "kcsc" \? metrics\.documents : metrics\.mirroredFiles \|\| metrics\.documents\)\)/,
  "KCSC must show document index rows without changing unrelated file metrics",
);
assert.ok(indexSource.indexOf('id="kcsc"') < indexSource.indexOf('id="nysc"'), "KCSC must appear above NYSC");
// Cards are grouped Judicial, Municipal, then Other. Within a group, publicly
// accessible projects sit above the pending ones.
const PROJECT_GROUPS = [
  ["judicial", "Judicial", ["sfsc", "tentatives", "kcsc", "nysc", "ndcs"]],
  ["municipal", "Municipal", ["mfa", "cfhe-data"]],
  ["other", "Other", ["themes"]],
];
const projectCardIds = (source) => [...source.matchAll(/<section class="project(?: [^"]*)?" id="([^"]+)">/g)].map((match) => match[1]);
assert.deepEqual(
  projectCardIds(indexSource),
  PROJECT_GROUPS.flatMap(([, , ids]) => ids),
  "every project card belongs to exactly one group, in group order",
);
const groupStarts = [...indexSource.matchAll(/<section class="project-group" id="([a-z]+)" aria-labelledby="group-\1">/g)];
assert.deepEqual(groupStarts.map((match) => match[1]), PROJECT_GROUPS.map(([key]) => key), "the Projects page groups cards Judicial, Municipal, then Other");
groupStarts.forEach((match, index) => {
  const [key, label, ids] = PROJECT_GROUPS[index];
  const groupSource = indexSource.slice(match.index, groupStarts[index + 1]?.index ?? indexSource.indexOf("</main>"));
  assert.match(groupSource, new RegExp(`^<section[^>]*>\\s*<h2 class="project-group-head" id="group-${key}">${label}</h2>`), `the ${label} group opens with its heading`);
  assert.deepEqual(projectCardIds(groupSource), ids, `the ${label} group lists ${ids.join(", ")}`);
});
// One category control heads the page and links every group, in group order,
// to its section. Its highlight follows the group in view.
assert.match(
  indexSource,
  new RegExp(`<main class="app-shell project-index">\\s*<nav class="category-nav" aria-label="Project categories">\\s*<div class="category-control">\\s*<span class="category-indicator" aria-hidden="true"></span>\\s*${PROJECT_GROUPS.map(([key, label]) => `<a class="category-link" href="#${key}">${label}</a>`).join("\\s*")}\\s*</div>\\s*</nav>\\s*<section class="project-group" id="${PROJECT_GROUPS[0][0]}"`),
  "the category control heads the Projects page and links each group",
);
assert.match(stylesSource, /\.category-nav \{[^}]*position: sticky;/, "the category control stays in view while the page scrolls");
assert.match(stylesSource, /\.project-index \{\s*display: flex;/, "the page is a flex column, since a sticky grid item is held to its own row");
assert.match(stylesSource, /\.category-nav \+ \.project-group > \.project-group-head \{[^}]*clip-path: inset\(50%\);/, "the first group's label stays available to screen readers");
assert.match(projectsSource, /link\.setAttribute\("aria-current", "true"\)/, "the control marks the group in view");
// The bar and group labels use EB Garamond's own small caps, self-hosted (the
// CSP allows fonts from this origin only) with its license beside it.
const smallCapsFont = new URL("../assets/fonts/eb-garamond-semibold-sc.woff2", import.meta.url);
assert.ok(existsSync(smallCapsFont), "the small-caps font file must exist");
assert.ok(existsSync(new URL("../assets/fonts/EBGaramond-OFL.txt", import.meta.url)), "the font's OFL license must ship with it");
assert.match(indexSource, /<link rel="preload" href="assets\/fonts\/eb-garamond-semibold-sc\.woff2" as="font" type="font\/woff2" crossorigin>/);
assert.match(stylesSource, /@font-face \{\s*font-family: "EB Garamond";\s*src: url\("fonts\/eb-garamond-semibold-sc\.woff2"\) format\("woff2"\);/);
assert.match(stylesSource, /\.category-link,\s*\.project-group-head \{\s*font: 600 [^;]*"EB Garamond"[^;]*;\s*font-variant-caps: small-caps;/, "the bar and labels set true small caps, with full capitals, from the self-hosted face");
const mfaSection = projectSection("mfa");
assert.match(mfaSection, /<span class="chip warn">BETA<\/span>/, "the MFA card is marked Beta");
assert.match(mfaSection, /<a class="hbtn" href="https:\/\/mfa\.amyc\.us\/">Viewer<\/a>/);
assert.match(mfaSection, /<div class="project-note">/, "the MFA card carries a project description");
assert.match(projectSection("cfhe-data"), /<div class="project-note">/, "the CFHE card carries a project description");
assert.match(projectsSource, /const TENTATIVES_PAGE_SIZE = 9;/);
assert.match(projectsSource, /const visible = filtered\.slice\(0, tentativesVisibleCount\);/);
assert.match(projectsSource, /tentativesVisibleCount \+= TENTATIVES_PAGE_SIZE;[\s\S]*renderTentativesSearch\(\);/);
assert.match(stylesSource, /\.mini-load-more\[hidden\]\s*\{\s*display:\s*none;/);
for (const repositoryHref of [
  "https://github.com/aimesy/themes",
]) {
  assert.match(indexSource, new RegExp(`href="${repositoryHref}">Repository<\\/a>`));
}

for (const repo of ["tentatives", "nysc", "nysc-data", "ndcs-data", "kcsc-data", "sfsc", "sfsc-data", "civproidx", "mfa-data"]) {
  assert.ok(!indexSource.includes(`https://github.com/aimesy/${repo}\"`), `${repo} must not expose a private Repository button`);
}
assert.match(projectsSource, /https:\/\/sfsc-data\.amyc\.us\/master\/archive\/case-directory\/manifest\.json/);
assert.match(indexSource, /connect-src[^;]*https:\/\/sfsc-data\.amyc\.us/);
const liveReposStart = projectsSource.indexOf("const LIVE_REPOS = {");
const liveReposEnd = projectsSource.indexOf("\n};", liveReposStart);
assert.notEqual(liveReposStart, -1, "LIVE_REPOS must exist");
assert.notEqual(liveReposEnd, -1, "LIVE_REPOS must have a complete object body");
const liveReposSource = projectsSource.slice(liveReposStart, liveReposEnd + 3);
assert.doesNotMatch(liveReposSource, /cividx/);
assert.match(liveReposSource, /nysc:[\s\S]*manifestPaths: \["data\/common\/manifest\.json"\]/);
assert.doesNotMatch(liveReposSource, /archive\/case-directory|shards\/documents|releaseAssetPrefix/);
assert.match(projectsSource, /const PROJECT_KEYS = \["sfsc", "tentatives", "themes", "kcsc", "nysc", "mfa", "cfhe", "ndcs", "civproidx"\];/);
// MFA and CFHE show live boxes: MFA from the hourly builder (mfa-data is private
// and its Worker has no open path), CFHE also live from its public audit summary.
assert.match(mfaSection, /data-metrics="mfa"/);
assert.match(projectSection("cfhe-data"), /data-metrics="cfhe"/);
assert.match(projectsSource, /const MFA_JURISDICTIONS_TOTAL = \d+;/, "the MFA jurisdictions box keeps one denominator constant");
assert.match(liveReposSource, /cfhe: \{ repo: "aimesy\/cfhe-data", branch: "master", summaryPath: "data\/processed\/audit_summary\.json" \}/);
assert.doesNotMatch(liveReposSource, /repo: "aimesy\/mfa-data"/, "projects.js must not fetch the private MFA release");
assert.match(builderSource, /mfa: buildMfa\(previous\)/);
assert.match(builderSource, /cfhe: buildCfhe\(previous\)/);
assert.match(refreshWorkflowSource, /- name: Check out MFA data[\s\S]*repository: aimesy\/mfa-data[\s\S]*path: mfa-data/);
assert.match(refreshWorkflowSource, /- name: Check out CFHE data[\s\S]*repository: aimesy\/cfhe-data[\s\S]*path: cfhe-data/);
assert.match(refreshWorkflowSource, /MFA_DATA_REPO: \.\.\/mfa-data/);
assert.match(refreshWorkflowSource, /CFHE_DATA_REPO: \.\.\/cfhe-data/);
assert.match(builderSource, /themes: buildThemes\(previous\)/);
assert.match(refreshWorkflowSource, /- name: Check out Themes[\s\S]*repository: aimesy\/themes[\s\S]*path: themes/);
assert.match(refreshWorkflowSource, /THEMES_REPO: \.\.\/themes/);

// Ocilentra has its own site; the Fiction tab is a plain project card.
assert.match(fictionSource, /<section class="project no-preview" id="ocilentra">/);
assert.doesNotMatch(fictionSource, /preview-stack|<iframe|<object|map-switcher/, "the Fiction tab has no side panel or embedded reader");
assert.match(fictionSource, /<div class="project-note">/, "the Fiction card carries the novel's blurb");
assert.match(fictionSource, /<a class="hbtn" href="https:\/\/ocilentra\.com\/">Read online<\/a>/);
assert.doesNotMatch(fictionSource, />Contents<\/a>|ocilentra\.com\/read\//, "the Fiction card does not link the contents page");
assert.doesNotMatch(fictionSource, /frame-src/);
assert.doesNotMatch(stylesSource, /fiction-project|map-switcher|reader-embed/, "retired Fiction side-panel styles stay removed");

function cssColor(name) {
  const match = stylesSource.match(new RegExp(`--${name}:\\s*#([0-9a-f]{6})`, "i"));
  assert.ok(match, `CSS color --${name} must exist`);
  return match[1];
}

function relativeLuminance(hex) {
  const channels = hex.match(/../g).map((value) => Number.parseInt(value, 16) / 255);
  const linear = channels.map((value) => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return (0.2126 * linear[0]) + (0.7152 * linear[1]) + (0.0722 * linear[2]);
}

function contrastRatio(foreground, background) {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

assert.ok(
  contrastRatio(cssColor("ink-3"), cssColor("paper")) >= 4.5,
  "the local ink-3 fallback must contrast with the local paper fallback",
);
assert.ok(
  contrastRatio(cssColor("ink-3"), cssColor("paper-2")) >= 4.5,
  "the local ink-3 fallback must contrast with the local paper-2 fallback",
);

function checkSharedTheme(source, page) {
  const matches = [...source.matchAll(/https:\/\/aimesy\.github\.io\/themes\/src\/(theme\.css|theme-bar\.css|bug-report\.css|theme\.js|bug-report\.js)"/g)];
  assert.equal(matches.length, 5, `${page} must reference five hosted shared theme assets`);
  assert.deepEqual(
    new Set(matches.map((match) => match[1])),
    new Set(["theme.css", "theme-bar.css", "bug-report.css", "theme.js", "bug-report.js"]),
    `${page} must reference the complete shared theme asset set`,
  );
  assert.doesNotMatch(source, /cdn\.jsdelivr\.net\/gh\/aimesy\/themes/i);
  assert.ok(
    source.indexOf("assets/styles.css") < source.indexOf("/src/theme.css"),
    `${page} must load shared theme CSS after local viewer CSS`,
  );
  assert.ok(
    source.indexOf("/src/theme.css") < source.indexOf("/src/theme-bar.css"),
    `${page} must load the shared theme bar after theme tokens`,
  );
  assert.equal((source.match(/class="status-strip amyc-theme-bar"/g) || []).length, 1);
}

checkSharedTheme(indexSource, "index.html");
checkSharedTheme(fictionSource, "fiction/index.html");
checkSharedTheme(contactSource, "contact/index.html");
checkSharedTheme(statsSource, "stats/index.html");
checkSharedTheme(dataSource, "data/index.html");
checkSharedTheme(benchmarkSource, "data/pangram/index.html");

// Data and the benchmark stay inside the same site, with actual HTML tables.
const reportPath = "/data/pangram/";
const reportTitle = "Pangram 4.1 on Published Book Excerpts";
assert.ok(dataSource.includes(`<a href="${reportPath}">${reportTitle}</a>`));
assert.match(dataSource, /<aside class="preview-stack"/);
assert.ok(benchmarkSource.includes(`<h1>${reportTitle}</h1>`));
assert.doesNotMatch(benchmarkSource, /<iframe\b|data:text\/csv|data:application\/zip/);
execFileSync("python3", [fileURLToPath(new URL("./build-benchmark.py", import.meta.url)), "--check"]);
const cited = JSON.parse(readFileSync(new URL("./benchmark/citations.json", import.meta.url)));
assert.equal((benchmarkSource.match(/<figure class="flag-example">/g) || []).length, cited.excerpts.length);
assert.ok(benchmarkSource.indexOf('id="flagged-text"') < benchmarkSource.indexOf('id="s1"'));
for (const page of [dataSource, benchmarkSource]) {
  for (const [, href] of page.matchAll(/href="(?:\/data\/pangram\/)?#([^"]+)"/g)) {
    assert.ok(benchmarkSource.includes(`id="${href}"`), `Missing report anchor #${href}`);
  }
  for (const [, asset] of page.matchAll(/(?:href|src)="(\/(?:assets|data)\/[^"#?]+\.(?:csv|zip|css|js))/g)) {
    assert.ok(existsSync(new URL(".." + asset, import.meta.url)), `Missing ${asset}`);
  }
}


assert.doesNotMatch(refreshWorkflowSource, /actions\/(?:configure-pages|upload-pages-artifact|deploy-pages)@/);
assert.doesNotMatch(refreshWorkflowSource, /^\s+(?:pages|id-token):\s*write\s*$/m);
assert.match(refreshWorkflowSource, /^\s+actions:\s*write\s*$/m);
assert.match(
  refreshWorkflowSource,
  /git fetch origin main[\s\S]*git rebase origin\/main[\s\S]*node scripts\/check-projects-static\.mjs[\s\S]*node scripts\/check-shared-theme\.mjs[\s\S]*git push origin HEAD:main/,
);
assert.match(refreshWorkflowSource, /id: page_base[\s\S]*git rev-parse HEAD/);
assert.match(
  refreshWorkflowSource,
  /git diff --quiet "\$PAGE_BASE_SHA\.\.origin\/main" --[\s\S]*scripts\/build-project-data\.mjs/,
);
assert.match(refreshWorkflowSource, /node scripts\/check-shared-theme\.mjs/);
const tentativesCheckoutStart = refreshWorkflowSource.indexOf("      - name: Check out Tentatives");
const tentativesCheckoutEnd = refreshWorkflowSource.indexOf("\n      - name:", tentativesCheckoutStart + 1);
assert.notEqual(tentativesCheckoutStart, -1, "the Tentatives checkout must exist");
assert.notEqual(tentativesCheckoutEnd, -1, "the Tentatives checkout must have a complete step");
const tentativesCheckoutSource = refreshWorkflowSource.slice(tentativesCheckoutStart, tentativesCheckoutEnd);
assert.match(tentativesCheckoutSource, /sparse-checkout:\s*\|[\s\S]*README\.md[\s\S]*LIVE\.md/);
assert.match(tentativesCheckoutSource, /sparse-checkout-cone-mode:\s*false/);
assert.doesNotMatch(tentativesCheckoutSource, /^\s+(?:archive|data)(?:\/|\s|$)/m);
assert.match(
  refreshWorkflowSource,
  /if: steps\.commit\.outputs\.pushed == 'true' \|\| github\.event_name == 'workflow_dispatch'[\s\S]*gh workflow run pages\.yml --repo "\$\{\{ github\.repository \}\}" --ref main/,
);
assert.match(pagesWorkflowSource, /concurrency:\s*[\s\S]*group: pages\s*[\s\S]*cancel-in-progress: true/);
assert.equal((pagesWorkflowSource.match(/actions\/deploy-pages@/g) || []).length, 1);
assert.match(
  pagesWorkflowSource,
  /node scripts\/check-projects-static\.mjs[\s\S]*node scripts\/check-shared-theme\.mjs[\s\S]*actions\/upload-pages-artifact@/,
);

const buildSfscStart = builderSource.indexOf("function buildSfsc(");
const buildSfscEnd = builderSource.indexOf("\nfunction buildTentatives(", buildSfscStart);
assert.notEqual(buildSfscStart, -1, "buildSfsc must exist");
assert.notEqual(buildSfscEnd, -1, "buildSfsc must have a complete function body");
const buildSfscSource = builderSource.slice(buildSfscStart, buildSfscEnd);
assert.doesNotMatch(buildSfscSource, /archive\/cases-index\.ndjson|archive\/document-index\.ndjson|archive\/cases\//);
assert.doesNotMatch(buildSfscSource, /searchSamples/);
assert.match(buildSfscSource, /data\/case-table-stats\.json/);
assert.match(buildSfscSource, /archive\/case-directory\/manifest\.json/);
assert.match(buildSfscSource, /readRepoFile\(config\.sfscData,/);
assert.equal(
  buildSfscSource.includes("caseTableStats?.cases"),
  false,
  "the partial case-table statistics must never supply the SFSC case total",
);
assert.equal(
  projectsSource.includes("caseTableStats.cases"),
  false,
  "browser refreshes must never use the partial case-table count as the SFSC case total",
);

const sfscConfig = {};
const sfscDataConfig = {};
const builderContext = {
  config: { sfsc: sfscConfig, sfscData: sfscDataConfig },
  readRepoFile(repo, path) {
    if (repo !== sfscDataConfig) return "";
    if (path === "data/case-table-stats.json") {
      return JSON.stringify({ case_documents: 4082942, docket_entries: 9092102 });
    }
    if (path === "archive/case-directory/manifest.json") {
      return JSON.stringify({
        case_count: 1012384,
        restricted_count: 192671,
        indexed_count: 0,
        source_counts: { case_json_rows: 408062, case_table_rows: 1205055, case_index_rows: 326330 },
      });
    }
    return "";
  },
  parseLiveTable: () => new Map(),
  parseSfsc: () => ({ departments: [], tentativeRulings: 0 }),
  parseJson: (value) => value ? JSON.parse(value) : null,
  liveCount: () => 0,
  liveBytes: () => 0,
  repoHead: () => "test-ref",
  repoUpdatedAt: () => "2026-07-10T00:00:00Z",
  repoFileSize: () => 0,
};
vm.createContext(builderContext);
vm.runInContext(`${buildSfscSource}\nthis.sfscProject = buildSfsc();`, builderContext);
assert.equal(builderContext.sfscProject.metrics.cases, 1012384);
assert.equal(builderContext.sfscProject.metrics.documents, 4082942);
assert.equal(builderContext.sfscProject.metrics.docketEntries, 9092102);
assert.equal("searchSamples" in builderContext.sfscProject, false);

const buildTentativesStart = builderSource.indexOf("function buildTentatives(");
const buildTentativesEnd = builderSource.indexOf("\nfunction countCivProIdxCitationsFromManifests()", buildTentativesStart);
assert.notEqual(buildTentativesStart, -1, "buildTentatives must exist");
assert.notEqual(buildTentativesEnd, -1, "buildTentatives must have a complete function body");
const buildTentativesSource = builderSource.slice(buildTentativesStart, buildTentativesEnd);
assert.doesNotMatch(
  buildTentativesSource,
  /captures\.ndjson|listRepoFiles|sumRepoFileSizes|rulings\.parquet|tentativesCaptureStats/,
  "the project-data refresh must use Tentatives summaries instead of traversing its archive",
);
assert.doesNotMatch(builderSource, /function tentativesCaptureStats\(/);

vm.runInContext(`this.sfscNonRegressingProject = buildSfsc({
  projects: { sfsc: { metrics: { cases: 1265222 } } },
});`, builderContext);
assert.equal(
  builderContext.sfscNonRegressingProject.metrics.cases,
  1012384,
  "the scheduled build must use current canonical SFSC case count even when the cached total includes restricted rows",
);

const liveHelperSource = ["numberText", "parseBytes", "parseLiveTable", "liveCount", "liveBytes"].map((name) => {
  const start = builderSource.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} must exist`);
  return builderSource.slice(start, builderSource.indexOf("\n}\n", start) + 3);
}).join("\n");
const sfscLiveTable = (rulings) => `| Metric | Count |\n|---|---:|\n| Tentative rulings | ${rulings} |\n`;
const liveContext = {
  config: { sfsc: sfscConfig, sfscData: sfscDataConfig },
  dataLive: sfscLiveTable("384,308"),
  readRepoFile(repo, path) {
    if (path !== "LIVE.md") return "";
    return repo === sfscDataConfig ? liveContext.dataLive : sfscLiveTable("382,361");
  },
  parseSfsc: () => ({ departments: [], tentativeRulings: 0 }),
  parseJson: (value) => value ? JSON.parse(value) : null,
  repoHead: () => "test-ref",
  repoUpdatedAt: () => "2026-10-04T00:00:00Z",
  repoFileSize: () => 0,
};
vm.createContext(liveContext);
vm.runInContext(`${liveHelperSource}\n${buildSfscSource}
this.fromData = buildSfsc();
this.dataLive = "";
this.fromFallback = buildSfsc();`, liveContext);
assert.equal(liveContext.fromData.metrics.tentativeRulings, 384308,
  "sfsc-data's LIVE.md, rewritten by each daily publication, must supply SFSC tentative rulings first");
assert.equal(liveContext.fromFallback.metrics.tentativeRulings, 382361,
  "aimesy/sfsc's committed LIVE.md must remain the fallback");

// A LIVE.md whose document and docket rows lag the case table stats must not
// hold the committed counts back.
const laggingLiveContext = {
  config: { sfsc: sfscConfig, sfscData: sfscDataConfig },
  readRepoFile(repo, path) {
    if (repo !== sfscDataConfig) return "";
    if (path === "LIVE.md") {
      return "| Metric | Count |\n|---|---:|\n| Documents indexed | 4,082,942 |\n| Docket entries | 9,092,102 |\n";
    }
    if (path === "data/case-table-stats.json") {
      return JSON.stringify({ case_documents: 6524689, docket_entries: 28247819 });
    }
    return "";
  },
  parseSfsc: () => ({ departments: [], tentativeRulings: 0 }),
  parseJson: (value) => value ? JSON.parse(value) : null,
  repoHead: () => "test-ref",
  repoUpdatedAt: () => "2026-11-09T00:00:00Z",
  repoFileSize: () => 0,
};
vm.createContext(laggingLiveContext);
vm.runInContext(`${liveHelperSource}\n${buildSfscSource}
this.lagging = buildSfsc();
this.measured = buildSfsc(null, { measuredAt: "2026-11-09T19:58:26Z", bytes: 6073195931136, documents: 6126494 });
this.carried = buildSfsc({
  projects: { sfsc: { archiveMeasuredAt: "2026-11-01T00:00:00Z", metrics: { archiveBytes: 5000000000000, archiveDocuments: 6000000 } } },
});
this.replaced = buildSfsc(
  { projects: { sfsc: { archiveMeasuredAt: "2026-11-01T00:00:00Z", metrics: { archiveBytes: 5000000000000, archiveDocuments: 6000000 } } } },
  { measuredAt: "2026-11-09T19:58:26Z", bytes: 6073195931136, documents: 6126494 },
);`, laggingLiveContext);
assert.equal(laggingLiveContext.lagging.metrics.documents, 6524689,
  "the case table stats must supply SFSC documents when LIVE.md lags them");
assert.equal(laggingLiveContext.lagging.metrics.docketEntries, 28247819,
  "the case table stats must supply SFSC docket entries when LIVE.md lags them");
assert.equal(laggingLiveContext.lagging.metrics.archiveBytes, 0);
assert.equal(laggingLiveContext.lagging.archiveMeasuredAt, null);
assert.equal(laggingLiveContext.measured.metrics.archiveBytes, 6073195931136);
assert.equal(laggingLiveContext.measured.metrics.archiveDocuments, 6126494);
assert.equal(laggingLiveContext.measured.archiveMeasuredAt, "2026-11-09T19:58:26Z");
assert.equal(laggingLiveContext.carried.metrics.archiveBytes, 5000000000000,
  "a refresh without the archive file must keep the committed archive size");
assert.equal(laggingLiveContext.carried.metrics.archiveDocuments, 6000000);
assert.equal(laggingLiveContext.carried.archiveMeasuredAt, "2026-11-01T00:00:00Z");
assert.equal(laggingLiveContext.replaced.metrics.archiveBytes, 6073195931136,
  "a newer archive measurement must replace the committed one");
assert.match(builderSource, /buildSfsc\(previous, readSfscArchive\(\)\)/,
  "the scheduled build must pass the archive measurement to buildSfsc");
const sfscArchive = JSON.parse(readFileSync(new URL("../assets/sfsc-archive.json", import.meta.url), "utf8"));
assert.deepEqual(Object.keys(sfscArchive).sort(), ["bytes", "documents", "measuredAt", "schema"],
  "the archive file carries totals only");
assert.ok(Number.isSafeInteger(sfscArchive.bytes) && sfscArchive.bytes > 0);
assert.ok(Number.isSafeInteger(sfscArchive.documents) && sfscArchive.documents > 0);
assert.ok(!Number.isNaN(new Date(sfscArchive.measuredAt).getTime()));
const sfscDataCheckoutStart = refreshWorkflowSource.indexOf("      - name: Check out SFSC data");
const sfscDataCheckoutSource = refreshWorkflowSource.slice(
  sfscDataCheckoutStart,
  refreshWorkflowSource.indexOf("\n      - name:", sfscDataCheckoutStart + 1),
);
assert.match(sfscDataCheckoutSource, /sparse-checkout:\s*\|[\s\S]*^\s+LIVE\.md$/m,
  "the refresh must check out sfsc-data's LIVE.md");

// The NYSC archive size comes from GitHub release assets. A listing that times
// out must be retried, and a listing that stays unreadable must keep the
// committed totals instead of publishing a 0 MB archive.
const releaseStart = builderSource.indexOf("// A release listing that could not be read");
const releaseEnd = builderSource.indexOf("\nfunction groupCount(", releaseStart);
assert.notEqual(releaseStart, -1, "the release asset helpers must exist");
assert.notEqual(releaseEnd, -1, "the release asset helpers must precede groupCount");
const releaseSource = builderSource.slice(releaseStart, releaseEnd);
assert.match(releaseSource, /const RELEASE_PAGE_SIZE = 10;/,
  "aimesy/nysc-data release pages larger than 10 time out with a 504");
const releasePage = (count, firstNumber) => Array.from({ length: count }, (_, index) => ({
  tag_name: index % 2 ? `raw-webcivil-${firstNumber + index}` : `docs-${firstNumber + index}`,
  assets: [{ size: 1000 }, { size: 24 }],
}));
const releaseResponse = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const releaseContext = {
  process: { env: { GH_TOKEN: "test-token" } },
  console: { warn(message) { releaseContext.warnings.push(String(message)); } },
  warnings: [],
  requests: [],
  pauses: [],
  script: [],
  async fetchPage(url, options) {
    releaseContext.requests.push({ url, authorization: options.headers.Authorization });
    const next = releaseContext.script.shift();
    if (next instanceof Error) throw next;
    return next;
  },
  async pause(ms) { releaseContext.pauses.push(ms); },
};
vm.createContext(releaseContext);
vm.runInContext(`${releaseSource}
this.readReleases = () => githubReleaseAssetStats("aimesy/nysc-data", "docs-", fetchPage, pause);
this.mergeReleaseAssetStats = mergeReleaseAssetStats;`, releaseContext);
const runReleaseScript = async (script) => {
  Object.assign(releaseContext, { script: [...script], requests: [], pauses: [], warnings: [] });
  return releaseContext.readReleases();
};

const recovered = await runReleaseScript([
  releaseResponse(504, { message: "timeout" }),
  new Error("socket hang up"),
  releaseResponse(200, releasePage(10, 0)),
  releaseResponse(200, releasePage(3, 10)),
]);
assert.deepEqual({ ...recovered }, { assets: 14, bytes: 14 * 512 },
  "only assets on releases with the docs- prefix count, across every page");
assert.deepEqual(releaseContext.requests.map((request) => request.url), [
  "https://api.github.com/repos/aimesy/nysc-data/releases?per_page=10&page=1",
  "https://api.github.com/repos/aimesy/nysc-data/releases?per_page=10&page=1",
  "https://api.github.com/repos/aimesy/nysc-data/releases?per_page=10&page=1",
  "https://api.github.com/repos/aimesy/nysc-data/releases?per_page=10&page=2",
], "a 504 and a dropped connection must each be retried on the same page");
assert.ok(releaseContext.requests.every((request) => request.authorization === "Bearer test-token"),
  "the private repo needs the token on every request");
assert.equal(releaseContext.pauses.length, 2, "each retry waits first");
assert.equal(releaseContext.warnings.length, 0);

const timedOut = await runReleaseScript([
  releaseResponse(200, releasePage(10, 0)),
  releaseResponse(504, {}),
  releaseResponse(504, {}),
  releaseResponse(504, {}),
]);
assert.deepEqual({ ...timedOut }, { failed: true },
  "a page that never answers must report failure, never the partial sum");
assert.equal(releaseContext.requests.length, 4);
assert.equal(releaseContext.warnings.length, 1);

const refused = await runReleaseScript([releaseResponse(404, { message: "Not Found" })]);
assert.deepEqual({ ...refused }, { failed: true });
assert.equal(releaseContext.requests.length, 1, "a refusal is not retried");
assert.equal(releaseContext.pauses.length, 0);

const notAList = await runReleaseScript([
  releaseResponse(200, { message: "unexpected" }),
  releaseResponse(200, { message: "unexpected" }),
  releaseResponse(200, { message: "unexpected" }),
]);
assert.deepEqual({ ...notAList }, { failed: true });

const empty = await runReleaseScript([releaseResponse(200, [])]);
assert.deepEqual({ ...empty }, { assets: 0, bytes: 0 });

const mergeRelease = (metrics, stats, previousMetrics) =>
  ({ ...releaseContext.mergeReleaseAssetStats({ metrics: { ...metrics } }, stats, previousMetrics).metrics });
assert.deepEqual(
  mergeRelease({ mirroredFiles: 30235, documentBytes: 0 }, { failed: true }, { mirroredFiles: 121043, documentBytes: 106108524630 }),
  { mirroredFiles: 121043, documentBytes: 106108524630 },
  "a failed release listing must keep the committed archive size and file count",
);
assert.deepEqual(
  mergeRelease({ mirroredFiles: 30235, documentBytes: 0 }, { failed: true }, undefined),
  { mirroredFiles: 30235, documentBytes: 0 },
);
assert.deepEqual(
  mergeRelease({ mirroredFiles: 30235, documentBytes: 0 }, { assets: 121043, bytes: 106108524630 }, { mirroredFiles: 5, documentBytes: 5 }),
  { mirroredFiles: 121043, documentBytes: 106108524630 },
);
assert.deepEqual(
  mergeRelease({ mirroredFiles: 447, documentBytes: 4028161 }, {}, { mirroredFiles: 9000, documentBytes: 9000000000 }),
  { mirroredFiles: 447, documentBytes: 4028161 },
  "a project without release assets keeps the figures from its own repo",
);
assert.match(builderSource, /\}, releaseStats, previousMetrics\);\n\}/,
  "buildPublicDataProject must pass the committed metrics to the release merge");

// aimesy/nysc-data replaced archive/document-index.ndjson with shards whose
// manifest carries the row count.
const documentArchiveStart = builderSource.indexOf("function documentArchiveStats(");
const documentArchiveSource = builderSource.slice(
  documentArchiveStart,
  builderSource.indexOf("\n}\n", documentArchiveStart) + 3,
);
const documentArchiveContext = {
  files: {},
  readRepoFile: (repo, filePath) => documentArchiveContext.files[filePath] || "",
  parseNdjson: (text) => text.split("\n").filter(Boolean).map((line) => JSON.parse(line)),
  parseJson: (text) => (text ? JSON.parse(text) : null),
  caseKeyFromRecord: (row) => row.case || "",
};
vm.createContext(documentArchiveContext);
vm.runInContext(`${documentArchiveSource}
this.read = () => documentArchiveStats({});`, documentArchiveContext);
documentArchiveContext.files = { "archive/document-index/manifest.json": JSON.stringify({ rows: 241608, shard_count: 256 }) };
assert.deepEqual({ ...documentArchiveContext.read() }, { cases: 0, documents: 241608, documentBytes: 0 },
  "the shard manifest must supply the document count when the single index file is gone");
documentArchiveContext.files = {
  "archive/document-index.ndjson": '{"case":"a","bytes_len":10}\n{"case":"a","content_length":5}\n',
  "archive/document-index/manifest.json": JSON.stringify({ rows: 241608 }),
};
assert.deepEqual({ ...documentArchiveContext.read() }, { cases: 1, documents: 2, documentBytes: 15 },
  "a single index file, where a repo still has one, stays the source");
documentArchiveContext.files = {};
assert.deepEqual({ ...documentArchiveContext.read() }, { cases: 0, documents: 0, documentBytes: 0 });
const nyscCheckoutStart = refreshWorkflowSource.indexOf("      - name: Check out NYSC data");
const nyscCheckoutSource = refreshWorkflowSource.slice(
  nyscCheckoutStart,
  refreshWorkflowSource.indexOf("\n      - name:", nyscCheckoutStart + 1),
);
assert.match(nyscCheckoutSource, /^\s+archive\/document-index\/manifest\.json$/m,
  "the refresh must check out the NYSC document index shard manifest");

const feedStart = builderSource.indexOf("const SFSC_FEED_DAYS");
const feedEnd = builderSource.indexOf("\nfunction buildSfsc(", feedStart);
assert.notEqual(feedStart, -1, "the SFSC feed builder must exist");
assert.notEqual(feedEnd, -1, "the SFSC feed builder must precede buildSfsc");
const feedSource = builderSource.slice(feedStart, feedEnd);
assert.doesNotMatch(feedSource, /archive\/|\.parquet|judgment-rankings/, "the SFSC feed reads raw tentative captures only");
const captureFiles = {
  "raw/dept302/2026-10-05-000100.json": {
    scraped_at: "2026-10-02T00:01:00Z",
    rulings: [{
      "Case Number": "CGC26000001",
      "Case Title": "ALPHA VS. BETA",
      "Court Date": "2026-10-05 09:00 AM",
      "Calendar Matter": "Demurrer",
      Judge: "A. Judge",
      Rulings: "Set for Law and Motion/Discovery Calendar on Monday, October 5, 2026, Line 1. Defendant's demurrer is overruled.",
    }],
  },
  "raw/dept302/2026-10-05-030000.json": {
    scraped_at: "2026-10-03T03:00:00Z",
    rulings: [
      {
        "Case Number": "CGC26000001",
        "Case Title": "ALPHA VS. BETA",
        "Court Date": "2026-10-05 09:00 AM",
        "Calendar Matter": "Demurrer",
        Judge: "A. Judge",
        Rulings: "Set for Law and Motion/Discovery Calendar on Monday, October 5, 2026, Line 1. Defendant's demurrer is sustained with leave to amend. For the 9:00 a.m. calendar, all attorneys and parties may appear remotely.",
      },
      {
        "Case Number": "CGC26000003",
        "Case Title": "DELTA VS. EPSILON",
        "Court Date": "2026-10-05 09:00 AM",
        "Calendar Matter": "Motion to strike",
        Rulings: "(PART 2 OF 2) (Tentative ruling continued from previous entry) 8. No later than October 13.",
      },
    ],
  },
  "raw/dept204/2026-10-05-000025.json": {
    scraped_at: "2026-10-02T00:00:25Z",
    rulings: [{
      "Case Number": "PES26000002",
      "Case Title": "ESTATE OF X",
      "Court Date": "2026-10-05 09:00 AM",
      "Calendar Matter": "Petition",
      Rulings: "Grant without hearing.",
    }],
  },
  "raw/dept301/2026-10-02-000047.json": {
    scraped_at: "2026-10-01T00:00:47Z",
    rulings: [{
      "Case Number": "CGC26000004",
      "Case Title": "GAMMA VS. ZETA",
      "Court Date": "2026-10-02 09:00 AM",
      "Calendar Matter": "MOTION TO COMPEL",
      Judge: "B. Judge",
      Rulings: "PLAINTIFF GAMMA's MOTION TO COMPEL. Plaintiff Gamma's motion to compel is granted in part.",
    }],
  },
  "raw/deptundefined/2015-11-05-150208.json": { scraped_at: "2015-11-05T00:00:00Z", rulings: [] },
};
const feedContext = {
  config: { sfscData: {} },
  listRepoFiles: (repo, prefix, options) => {
    assert.equal(prefix, "raw/");
    assert.equal(options?.tree, true);
    return Object.keys(captureFiles);
  },
  readRepoFile: (repo, path) => (captureFiles[path] ? JSON.stringify(captureFiles[path]) : ""),
  parseJson: (value) => (value ? JSON.parse(value) : null),
};
vm.createContext(feedContext);
vm.runInContext(`${feedSource}\nthis.feed = buildSfscFeed();`, feedContext);
const { feed } = feedContext;
assert.deepEqual(JSON.parse(JSON.stringify(feed.days)), [
  { date: "2026-10-05", total: 3, departments: [{ department: "302", count: 2 }, { department: "204", count: 1 }] },
  { date: "2026-10-02", total: 1, departments: [{ department: "301", count: 1 }] },
]);
assert.equal(feed.rulings.length, 2, "probate rulings are counted but not quoted, and continuation fragments are skipped");
assert.equal(feed.rulings[0].caseNumber, "CGC26000001");
assert.equal(feed.rulings[0].text, "Defendant's demurrer is sustained with leave to amend.", "the later capture wins and calendar boilerplate is trimmed");
assert.equal(feed.rulings[0].outcome.key, "sustained-leave");
assert.equal(feed.rulings[0].time, "09:00 AM");
assert.equal(feed.rulings[1].text, "Plaintiff Gamma's motion to compel is granted in part.", "a caption echo that decides nothing is dropped");
assert.equal(feed.rulings[1].outcome.key, "partial");

const parseCountStart = projectsSource.indexOf("function parseCount(");
const liveMetricsEnd = projectsSource.indexOf("\nfunction renderLiveMetricValues(", parseCountStart);
assert.notEqual(parseCountStart, -1, "parseCount must exist");
assert.notEqual(liveMetricsEnd, -1, "SFSC runtime metric functions must exist");
const liveMetricSources = projectsSource.slice(parseCountStart, liveMetricsEnd);
const runtimeContext = {
  PUBLIC_DATA_KEYS: new Set(["ndcs", "nysc", "kcsc"]),
  projectData: {
    projects: {
      sfsc: {
        metrics: { cases: 1265222, documents: 4082942, docketEntries: 9092102 },
        charts: { rulingsByDepartment: [] },
      },
      kcsc: {
        metrics: { cases: 662520, documents: 0, mirroredFiles: 662528 },
        charts: {},
      },
    },
  },
};
vm.createContext(runtimeContext);
vm.runInContext(`${liveMetricSources}\napplyLiveMetrics("sfsc", new Map([
  ["case records", "1,012,384"],
]));
applySfscAggregateSources({
  rulingManifest: null,
  caseTableStats: { case_documents: 4082942, docket_entries: 9092102 },
  caseDirectoryManifest: null,
});`, runtimeContext);
assert.equal(
  runtimeContext.projectData.projects.sfsc.metrics.cases,
  1012384,
  "a current live table must correct the cached SFSC count when the manifest is unavailable",
);

vm.runInContext(`applySfscAggregateSources({
  caseDirectoryManifest: { case_count: 1012384, restricted_count: 192671, source_counts: { case_table_rows: 1205055 } },
});
applyPublicDataManifests("kcsc", new Map([["data/manifest.json", {
  archive: { cases: 662520 }, features: { documents: { rows: 15024602 } },
}]]));`, runtimeContext);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.cases, 1012384);
assert.equal(runtimeContext.projectData.projects.kcsc.metrics.documents, 15024602);

// The viewer's manifest and table stats date from its last deploy. When the
// build has counted more since, the card keeps the built figures, and the
// department chart still comes from the manifest.
Object.assign(runtimeContext.projectData.projects.sfsc.metrics, {
  tentativeRulings: 386366,
  documents: 6524689,
  docketEntries: 28247819,
});
vm.runInContext(`applyLiveMetrics("sfsc", new Map([
  ["tentative rulings", "386,249"],
  ["documents indexed", "6,500,000"],
  ["docket entries", "28,000,000"],
]));
applySfscAggregateSources({
  rulingManifest: { departments: [
    { department: "302", name: "Dept. 302", rulings: 300000, latest: "2026-11-06" },
    { department: "501", name: "Dept. 501", rulings: 86249, latest: "2026-11-06" },
  ] },
  caseTableStats: { case_documents: 6500000, docket_entries: 28000000 },
  caseDirectoryManifest: null,
});`, runtimeContext);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.tentativeRulings, 386366);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.documents, 6524689);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.docketEntries, 28247819);
assert.equal(runtimeContext.projectData.projects.sfsc.charts.rulingsByDepartment.length, 2);
vm.runInContext(`applySfscAggregateSources({
  rulingManifest: { departments: [{ department: "302", name: "Dept. 302", rulings: 386400 }] },
  caseTableStats: { case_documents: 6524700, docket_entries: 28247900 },
  caseDirectoryManifest: null,
});`, runtimeContext);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.tentativeRulings, 386400, "a manifest ahead of the build raises the count");
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.documents, 6524700);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.docketEntries, 28247900);

// The aimesy/nysc-data common tables are older than the built figures, so the
// live manifest must not lower the documents, files, or archive size on the card.
runtimeContext.projectData.projects.nysc = {
  metrics: { cases: 231173, documents: 241608, mirroredFiles: 121043, documentBytes: 106108524630, snapshots: 427056 },
  charts: {},
};
vm.runInContext(`applyPublicDataManifests("nysc", new Map([
  ["data/common/manifest.json", {
    summary: { bytes: 1952333864 },
    tables: { cases: { rows: 231173 }, documents: { rows: 195388 } },
  }],
  ["archive/case-directory/manifest.json", { scan: { result_files: 30000, document_byte_files: 235 } }],
]));`, runtimeContext);
assert.deepEqual(JSON.parse(JSON.stringify(runtimeContext.projectData.projects.nysc.metrics)), {
  cases: 231173,
  documents: 241608,
  mirroredFiles: 121043,
  documentBytes: 106108524630,
  snapshots: 427056,
});
vm.runInContext(`applyPublicDataManifests("nysc", new Map([["data/common/manifest.json", {
  summary: { bytes: 106108524631 },
  tables: { cases: { rows: 231174 }, documents: { rows: 241609 } },
}]]));`, runtimeContext);
assert.deepEqual(JSON.parse(JSON.stringify(runtimeContext.projectData.projects.nysc.metrics)), {
  cases: 231174,
  documents: 241609,
  mirroredFiles: 121043,
  documentBytes: 106108524631,
  snapshots: 427056,
}, "a live manifest ahead of the build still raises the card's figures");

// The SFSC card shows the whole archive in decimal gigabytes with the count of
// PDFs it holds, and a live refresh leaves both figures alone.
const formatterStart = projectsSource.indexOf("const formatNumber =");
const formatterEnd = projectsSource.indexOf("\nconst shortHash", formatterStart);
const metricStart = projectsSource.indexOf("function metric(");
const metricEnd = projectsSource.indexOf("\n}\n", metricStart) + 3;
const renderMetricsStart = projectsSource.indexOf("function renderMetrics(");
const renderMetricsEnd = projectsSource.indexOf("\n}\n", renderMetricsStart) + 3;
for (const [name, index] of [["formatNumber", formatterStart], ["shortHash", formatterEnd], ["metric", metricStart], ["renderMetrics", renderMetricsStart]]) {
  assert.notEqual(index, -1, `${name} must exist`);
}
const sfscTiles = { innerHTML: "" };
const renderContext = {
  Intl,
  PUBLIC_DATA_KEYS: new Set(),
  $: (selector) => (selector === '[data-metrics="sfsc"]' ? sfscTiles : null),
};
vm.createContext(renderContext);
vm.runInContext([
  projectsSource.slice(formatterStart, formatterEnd),
  projectsSource.slice(metricStart, metricEnd),
  projectsSource.slice(renderMetricsStart, renderMetricsEnd),
].join("\n"), renderContext);
const sfscTileText = (metrics) => {
  renderContext.metrics = metrics;
  vm.runInContext('renderMetrics("sfsc", metrics);', renderContext);
  return [...sfscTiles.innerHTML.matchAll(/<b>([^<]*)<\/b>\s*<span>([^<]*)<\/span>/g)].map((match) => `${match[1]} ${match[2]}`);
};
assert.deepEqual(sfscTileText({
  tentativeRulings: 386366,
  cases: 1457267,
  documents: 6524689,
  documentBytes: 85544927232,
  archiveBytes: 6073195931136,
  archiveDocuments: 6126494,
}), [
  "386,366 rulings",
  "1,457,267 case records",
  "6,524,689 documents indexed",
  "6,126,494 documents archived",
  "6,073 GB archive size",
]);
assert.deepEqual(sfscTileText({
  tentativeRulings: 386366,
  cases: 1457267,
  documents: 6524689,
  documentBytes: 85544927232,
}), [
  "386,366 rulings",
  "1,457,267 case records",
  "6,524,689 documents indexed",
  "80 GB archive size",
], "without an archive measurement the card falls back to the viewer's own size");
runtimeContext.projectData.projects.sfsc.metrics.archiveBytes = 6073195931136;
runtimeContext.projectData.projects.sfsc.metrics.archiveDocuments = 6126494;
vm.runInContext(`applyLiveMetrics("sfsc", new Map([
  ["documents indexed", "6,524,689"],
  ["documents archived", "94,867"],
  ["archive size", "83,110 MB"],
]));`, runtimeContext);
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.archiveBytes, 6073195931136,
  "the viewer's LIVE.md must not overwrite the archive size");
assert.equal(runtimeContext.projectData.projects.sfsc.metrics.archiveDocuments, 6126494,
  "the viewer's LIVE.md must not overwrite the archive document count");

const functionStart = projectsSource.indexOf("function sfscDocketSearchUrl");
const functionEnd = projectsSource.indexOf("\n}\n", functionStart);
assert.notEqual(functionStart, -1, "sfscDocketSearchUrl must exist");
assert.notEqual(functionEnd, -1, "sfscDocketSearchUrl must have a complete function body");

const functionSource = projectsSource.slice(functionStart, functionEnd + 2);
const context = { encodeURIComponent };
vm.createContext(context);
vm.runInContext(`
  const SFSC_BASE_URL = "https://sfsc.amyc.us/";
  ${functionSource}
  this.emptyUrl = sfscDocketSearchUrl();
  this.queryUrl = sfscDocketSearchUrl("  CGC 26 277384  ");
`, context);

assert.equal(context.emptyUrl, "https://sfsc.amyc.us/#/cases");
assert.equal(context.queryUrl, "https://sfsc.amyc.us/#/cases?q=CGC%2026%20277384");

const rulingFunctionStart = projectsSource.indexOf("function sfscRulingSearchUrl");
const rulingFunctionEnd = projectsSource.indexOf("\n}\n", rulingFunctionStart);
assert.notEqual(rulingFunctionStart, -1, "sfscRulingSearchUrl must exist");
assert.notEqual(rulingFunctionEnd, -1, "sfscRulingSearchUrl must have a complete function body");
const rulingFunctionSource = projectsSource.slice(rulingFunctionStart, rulingFunctionEnd + 2);
const rulingContext = { encodeURIComponent };
vm.createContext(rulingContext);
vm.runInContext(`
  const SFSC_BASE_URL = "https://sfsc.amyc.us/";
  ${rulingFunctionSource}
  this.emptyUrl = sfscRulingSearchUrl();
  this.queryUrl = sfscRulingSearchUrl("  demurrer & injunction  ");
`, rulingContext);

assert.equal(rulingContext.emptyUrl, "https://sfsc.amyc.us/#q=");
assert.equal(rulingContext.queryUrl, "https://sfsc.amyc.us/#q=demurrer%20%26%20injunction");

console.log("Project integration checks passed.");
