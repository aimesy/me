// visibility: public
// Render from the same cards and snapshot as the directory on every Pages deploy.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const read = file => readFileSync(file, "utf8");
const source = read("index.html");
const data = JSON.parse(read("assets/project-data.json"));
const date = new Date(data.generatedAt).toISOString().substring(0, 10);
const base = "https://amyc.us";
const paths = ["/", "/stats/", "/data/", "/data/pangram/", "/fiction/", "/contact/"];
const labels = {
  cases: "Case records", documents: "Documents indexed", tentativeRulings: "Rulings",
  parsedCounties: "Counties", jurisdictions: "Jurisdictions", reports: "Reports",
  feePrograms: "Fee programs", units: "Units permitted", throughYear: "Data through",
  duplicateUnits: "Duplicate units removed", mirroredFiles: "Files"
};
const fields = {
  sfsc: ["cases", "documents", "tentativeRulings"],
  tentatives: ["tentativeRulings", "parsedCounties", "documents"],
  kcsc: ["cases", "documents"], nysc: ["cases", "documents"], ndcs: ["cases", "mirroredFiles"],
  mfa: ["jurisdictions", "reports", "feePrograms"],
  "cfhe-data": ["jurisdictions", "units", "duplicateUnits", "throughYear"], themes: []
};
const shell = source.split("<main ")[0]
  .replaceAll('href="assets/', 'href="/assets/')
  .replace(/ +<link rel="preload".*| +<script src="assets\/projects.js".*| +<span>LIVE .*| aria-current="page"/g, "")
  .replace('class="hbtn active"', 'class="hbtn"');
const footer = source.substring(source.indexOf('<footer class="contact">'));
const cards = [...source.matchAll(/<section class="project(?: [^"]+)?" id="([\w-]+)">([\s\S]*?)<\/section>/g)];
assert.deepEqual(cards.map(m => m[1]).sort(), Object.keys(fields).sort());
for (const [, id, card] of cards) {
  const path = "/projects/" + id + "/";
  assert(card.includes('href="' + path + '"'));
  const heading = card.match(/<h3><a [^>]+>([^<]+)<\/a><\/h3>/)[1];
  const title = (id === "tentatives" ? "California Tentative Rulings and Decisions" : heading) + " | AMYC.US";
  const summary = card.match(/<p>([^<]+)<\/p>/)[1];
  const note = card.match(/<div class="project-note">[\s\S]*?<\/div>/)[0];
  const links = card.match(/<div class="links" [^>]+>[\s\S]*?<\/div>/)[0];
  const metrics = data.projects[id === "cfhe-data" ? "cfhe" : id].metrics;
  const rows = fields[id].map(key => {
    const n = metrics[key];
    if (!Number.isSafeInteger(n) || n <= 0) return "";
    return '<div><dt>'+labels[key]+'</dt><dd>'+(key === "throughYear" ? n : n.toLocaleString("en-US"))+'</dd></div>';
  }).join("");
  const stats = rows ? '<h2>Project data · '+date+'</h2><dl>'+rows+'</dl>' : "";
  const head = shell.replace(/<title>.*?<\/title>/, '<title>'+title+'</title>')
    .replace(/((?:og|twitter):title" content=")[^"]+"/g, '$1'+title+'"')
    .replace(/(description" content=")[^"]+"/g, '$1'+summary+'"')
    .replaceAll('"https://amyc.us/"', '"'+base+path+'"')
    .replace('<h1>Projects</h1>', '<h1>'+heading+'</h1>')
    .replace('</head>', '<link rel="stylesheet" href="/assets/project-page.css">\n</head>');
  const html = head + '<main class="project-detail"><a href="/#'+id+'">All projects</a>'+
    '<p>'+summary+'</p>'+links+stats+note+'</main>\n'+footer;
  mkdirSync("."+path, {recursive:true});
  writeFileSync("."+path+"index.html", html);
  paths.push(path);
}
for (const path of paths) {
  const page = read("."+path+"index.html");
  assert(page.includes('rel="canonical" href="'+base+path+'"') && !/noindex/i.test(page), path);
}
writeFileSync("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  paths.map(path=>'  <url><loc>'+base+path+'</loc></url>\n').join("")+'</urlset>\n');
