"""Render both AMYC Data pages, inline charts and CSV links from one public study archive.

Run python3 scripts/build-benchmark.py after replacing the ZIP with the new
study export. Use --check to verify the checked-in pages without writing files.
Only explicitly selected quotations in benchmark/citations.json can appear.
"""
import argparse
import csv
import html
import io
import json
import re
import zipfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEMPLATES = ROOT / 'scripts/benchmark'
ROUTE = '/data/pangram/'
DIRECTORY = ROOT / ROUTE.strip('/')
ARCHIVE = DIRECTORY / 'pangram-study-tables.zip'
LANGUAGE_TABLES = ('words-by-language', 'books-by-language')
BREAKDOWNS = {'method', 'genre', 'sample_decade', 'sample_period', 'sample_year', 'subject', 'book', 'author'}
CHARTS = {**dict.fromkeys(BREAKDOWNS, 2), 'words-by-language': 2, 'books-by-language': 1,
          'weighting': 2, 'rechecks': 4}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def esc(value):
    return html.escape(str(value), quote=True)


def read_archive(path):
    with zipfile.ZipFile(path) as z:
        require(len(set(z.namelist())) == len(z.namelist()), 'Duplicate CSV filename')
        require(all(re.fullmatch(r'[a-zA-Z0-9_-]+\.csv', f) for f in z.namelist()), 'Expected CSV filenames')
        return {Path(f).stem: z.read(f) for f in z.namelist()}


def parse(raw):
    return list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))


def records(rows):
    return [dict(zip(rows[0], row, strict=True)) for row in rows[1:]]


def display(name, i, value):
    if ((i == 0 and name in ('sample_year', 'sample_decade')) or (i == 1 and name == 's3-coverage')
            or (name == 'edition-checks' and i in (2, 3)) or (name == 'new-edition-review' and i == 3)):
        return esc(value)
    return f'{int(value):,}' if re.fullmatch(r'-?\d+', value) else esc(value)


def preview(kind, table):
    tested = 'Words submitted' if kind == 'words' else 'Books tested'
    anchor = 's1' if kind == 'words' else 's2'
    groups = [(r['Language'], int(r[tested])) for r in records(table)]
    total = groups.pop()
    n = len(groups)
    visible = groups[:3]
    if n > 3:
        visible.append((f'{n - 3} others', sum(r[1] for r in groups[3:])))

    def row(label, count):
        pct = 100 * count / total[1]
        bar = '' if label == 'Total' else f'<span class="sample-bar" aria-hidden="true"><span style="width:{pct:.5f}%"></span></span>'
        return f'<tr><th scope="row">{esc(label)}</th><td>{bar}{count:,}</td></tr>'

    label = 'Words submitted by language' if kind == 'words' else 'Books sampled by language'
    count_label = 'Words' if kind == 'words' else 'Books'
    return f'''<div class="sample-{kind}">
            <table aria-label="{label}">
              <thead><tr><th scope="col">Language</th><th scope="col">{count_label}</th></tr></thead>
              <tbody>
                {chr(10).join('                ' + row(*r) for r in visible).lstrip()}
              </tbody>
              <tfoot>{row(*total)}</tfoot>
            </table>
            <a class="breakdown" href="{ROUTE}#{anchor}">All {n} languages <span aria-hidden="true">→</span></a>
          </div>'''


def interval_chart(row, estimates, scale):
    key = row[1].lower()
    values = estimates['full' if row[0] == 'Entire passage' else 'generated_segment']
    left, point, right = [2 + 120 * float(values[key + '_' + field]) / scale for field in ('lo', 'rate', 'hi')]
    return (f'<svg aria-hidden="true" viewBox="0 0 125 12"><path d="M2 6H122" stroke="#d5e2e2"></path>'
            f'<path d="M{left} 6H{right}" stroke="currentColor" stroke-width="3"></path>'
            f'<circle cx="{point}" cy="6" r="5" fill="currentColor"></circle></svg>')


def chart(number, maximum):
    width = 120 * number / max(1, maximum)
    return ('<svg aria-hidden="true" viewBox="0 0 120 8" preserveAspectRatio="none">'
            '<rect width="120" height="8" fill="#e5eeee"></rect>'
            f'<rect width="{width}" height="8" fill="currentColor"></rect></svg>')


def render_table(name, rows, estimates, scale):
    headers, data = rows[0], rows[1:]
    # Clarify the original export labels without changing the public CSV schema.
    if name == 'book-cluster-intervals':
        headers = headers[:2] + ['2.5th percentile', '97.5th percentile']
    elif name == 'word-summary':
        labels = {'95% lower per million': '2.5th percentile per million',
                  '95% upper per million': '97.5th percentile per million'}
        data = [[labels.get(label, label), value] for label, value in data]
    elif name == 'weighting':
        headers = headers[:2] + ['Rate by weight', 'Resampled 2.5th–97.5th percentiles']
    elif name == 'headlines':
        headers = ['Display label', 'API verdict', 'Excerpts']
    elif name == 'books-by-language':
        headers = [{'Books tested': 'Books sampled', 'Books flagged': 'Books with flags'}.get(h, h) for h in headers]
    elif name in ('sample_year', 'sample_decade'):
        headers = [headers[0].replace('Publication', 'Sampling')] + headers[1:]
    elif name == 'quality-coverage':
        headers = ['Books flagged for review' if h == 'Flagged books' else h for h in headers]
    elif name == 'scoring-coverage':
        labels = {'Exact match': 'Words matched after normalization', 'Unmatched': 'Unmatched words', 'Flagged': 'Flagged words'}
        headers = [labels.get(h, h) for h in headers]
    elif name == 'thresholds':
        labels = {'Books¹': 'Books with qualifying excerpts¹', 'Rate': 'Share of excerpts', 'Words¹': 'Words in qualifying excerpts¹'}
        headers = [labels.get(h, h) for h in headers]
    elif name == 'new-image-checks':
        data = [[r[0].replace('Final image check', 'Final OCR cross-check')] + r[1:] for r in data]
    title = name.replace('-', ' ')
    column = CHARTS.get(name)
    width = ''
    if column is not None:
        max_chars = max((len(display(name, column, r[column])) for r in data), default=1)
        width = f' style="--number-width:{max_chars}ch"'
        if name != 'weighting':
            maximum = max((int(r[column]) for r in data), default=1)
    result = [f'<div class="sheet" tabindex="0" role="region" aria-label="{esc(title.capitalize())}">'
              f'<table aria-label="{esc(title)}"{width}><thead>',
              '<tr>' + ''.join(f'<th scope="col">{esc(x)}</th>' for x in headers) + '</tr>',
              '</thead><tbody>']
    for row in data:
        require(len(row) == len(headers), 'Invalid row length in ' + name)
        flags = name in LANGUAGE_TABLES and int(row[column + 1]) > 0 and row[0] != 'Total'
        css = ' class="total"' if row[0] == 'Total' else ' class="has-flag"' if flags else ''
        cells = [f'<tr{css}><th scope="row">{display(name, 0, row[0])}</th>']
        for i, raw in enumerate(row[1:], 1):
            value = display(name, i, raw)
            css = ' class="flagged"' if flags and i == column + 1 else ''
            if i == column:
                svg = interval_chart(row, estimates, scale) if name == 'weighting' else chart(int(raw), maximum)
                value = f'{svg}<span class="bar-number">{value}</span>'
            cells.append(f'<td{css}>{value}</td>')
        result.append(''.join(cells) + '</tr>')
    result.append('</tbody></table></div>')
    return '\n'.join(result)


def retest_bars(rows):
    blocks = []
    peak = max(int(r[k]) for r in rows for k in ('Flagged', 'Flagged after'))
    top = max(10, (peak + 9) // 10 * 10)
    for r in rows:
        pages = esc(r['PDF pages'])
        before, after = int(r['Flagged']), int(r['Flagged after'])
        label = f'PDF pp. {pages}, flagged before OCR correction {before} words, after correction {after} words.'
        fields = [f'<div class="pair" role="img" aria-label="{label}"><b>pp. {pages}</b><div>']
        for style, value in [('', before), (' after', after)]:
            fields.append(f'<div class="track{style}"><div style="width:{100 * value / top:.2f}%"></div><strong>{value}</strong></div>')
        blocks.append(''.join(fields) + '</div></div>')
    return '\n      '.join(blocks)


def render_examples(citations, segments, retests):
    index = {(r['Book'], int(r['First PDF page of input']), int(r['Window'])): r for r in segments}
    result = ['''<section id="flagged-text" class="flag-examples" aria-label="Flagged text in context">
      <input type="radio" name="transcription" id="show-checked" checked>
      <input type="radio" name="transcription" id="show-ocr">
      <div class="transcription-controls">
        <label for="show-checked" class="hbtn">Checked text</label>
        <label for="show-ocr" class="hbtn">Original OCR</label>
        <span>Pangram’s original flags are highlighted. Each submission ended at its last highlighted word.</span>
      </div>''']
    used = set()
    for context in citations['context']:
        page = int(context['page'])
        retest = next(row for row in retests if row['PDF pages'].endswith('–' + str(page)))
        start = int(retest['PDF pages'].split('–')[0])
        excerpts = [x for x in citations['excerpts'] if x['page'] == start]
        work = esc(citations['source'][excerpts[0]['book']]['title'])
        heading = esc(context['title'])
        short = f'p. {int(context["printed"])} · PDF p. {page}'
        file = f'{ROUTE}excerpts/B13-{page}.jpg'
        require((ROOT / file[1:]).is_file(), 'Missing page excerpt')
        prior = esc(context['preceding'])
        if context['original'] != context['preceding']:
            prior = f'<span class="as-checked">{prior}</span><span class="as-ocr">{esc(context["original"])}</span>'
        result.append(f'''      <article class="source-context">
        <div class="source-heading">
          <h3><cite>{work}</cite> · {heading}</h3>
          <span>{short}</span>
          <a href="{file}" target="_blank" rel="noopener">View scan ↗</a>
        </div>
        <div class="source-score">
          <span>Original OCR <b>{int(retest['Flagged']):,} of {int(retest['Original words']):,} words flagged</b></span>
          <span>Retest <b>{int(retest['Flagged after']):,} of {int(retest['Rechecked words']):,} flagged</b></span>
        </div>
        <p class="source-before">{prior}</p>''')
        for j, excerpt in enumerate(excerpts):
            key = (excerpt['book'], start, excerpt['window'])
            require(key in index and key not in used, 'Unmatched or duplicate excerpt')
            used.add(key)
            r = index[key]
            count = int(r['ICU words'])
            require(count == int(r['Last word']) - int(r['First word']) + 1, 'Invalid segment length')
            content = esc(excerpt['text'])
            if 'checked' in excerpt:
                checked = esc(excerpt['checked'])
                content = f'<span class="as-checked">{checked}</span><span class="as-ocr">{content}</span>'
            tail = ''
            if j == len(excerpts) - 1:
                tail = f' <span class="following">{esc(context["following"])}</span>'
            result.append(f'''        <figure class="flag-example">
          <figcaption><b>{count:,} words</b><span>Words {int(r['First word']):,}–{int(r['Last word']):,}</span></figcaption>
          <blockquote dir="auto"><mark>{content}</mark>{tail}</blockquote>
          <div class="flag-size"><span>{esc(r['Confidence'])} confidence</span></div>
        </figure>''')
        result.append('      </article>')
    require(len(used) == len(citations['excerpts']), 'Missing quotation')
    return '\n'.join(result) + '\n    </section>'


def catalog_table(table, outcomes):
    """Display catalog fields verbatim. Only primary input IDs can contribute to a book."""
    data = records(table)
    groups = {}
    for entry in outcomes:
        bid = entry['book']
        n = groups.setdefault(bid, Counter())
        n['Inputs'] += 1
        n['Words'] += int(entry['words'])
        n['Flagged words'] += int(entry['marked'])
    require(len(data) == len(groups) and {r['Book ID'] for r in data} == set(groups), 'Missing or duplicate book')
    result = ['<div class="sheet title-list" role="region" tabindex="0" aria-label="Books sampled">'
              '<table aria-label="Book catalog"><thead><tr>']
    for name in ('Title and credit', 'Language', 'Year', 'Words', 'Tokens', 'Flagged words'):
        result.append(f'<th scope="col">{name}</th>')
    result.append('</tr></thead><tbody>')
    for item in data:
        book = item['Book ID']
        require(bool(re.fullmatch('[A-Za-z0-9_-]+', book)), 'Invalid ID')
        require(all(int(item[k]) == v for k, v in groups[book].items()), 'Book count mismatch for ' + book)
        require(item['Title'].strip() and int(item['Pangram tokens']) > 0, 'Missing title or tokens')
        lang, code = esc(item['Language']), esc(item['Language code'])
        flag = ' class="has-flag"' if int(item['Flagged words']) else ''
        detail = []
        for col in ('Book ID', 'Publisher', 'ISBN-13', 'Sample year', 'Edition year', 'Year source', 'Period', 'Subject',
                    'Genre', 'Cohort', 'Extraction', 'PDF pages used', 'Inputs', 'Scoring windows',
                    'Characters', 'UTF-8 bytes', 'Whitespace-separated strings', 'Pangram words',
                    'Flagged tokens', 'AI-assisted tokens', 'Aligned inputs', 'Estimated billing units'):
            value = item[col]
            if not value:
                continue
            if col not in ('Sample year', 'Edition year', 'ISBN-13', 'Book ID', 'Publisher') and value.isdecimal():
                value = f'{int(value):,}'
            if col == 'Book ID':
                value = f'<a href="#book-{book}">{book}</a>'
            else:
                value = f'<bdi dir="auto">{esc(value)}</bdi>'
            detail.append(f'<dt>{col}</dt><dd>{value}</dd>')
        result.append(f'<tr id="book-{book}"{flag}><th scope="row">'
                      '<details><summary>'
                      f'<bdi lang="{code}" dir="auto">{esc(item["Title"])}</bdi>'
                      f'<small><bdi dir="auto">{esc(item["Author or editor"])}</bdi></small>'
                      f'</summary><dl>{"".join(detail)}</dl></details></th>'
                      f'<td>{lang}</td><td>{esc(item["Sample year"])}</td>'
                      + ''.join(f'<td>{int(item[k]):,}</td>' for k in ('Words', 'Pangram tokens', 'Flagged words'))
                      + '</tr>')
    result.append('</tbody></table></div>')
    return '\n'.join(result)


def render(raw, citation):
    t = {k: parse(v) for k, v in raw.items()}
    outcomes = records(t['passage-outcomes'])
    words = sum(int(r['words']) for r in outcomes)
    flagged = sum(int(r['marked']) for r in outcomes)
    books = len({r['book'] for r in outcomes})
    languages = len({r['language'] for r in outcomes})
    marked_rows = [r for r in outcomes if int(r['marked'])]
    affected = {r['book'] for r in marked_rows}
    for name, n, f in zip(LANGUAGE_TABLES, (words, books), (flagged, len(affected))):
        require(len(t[name]) == languages + 2, 'Language count disagrees with outcomes')
        col = CHARTS[name]
        for i, expected in ((col, n), (col + 1, f)):
            require(int(t[name][-1][i]) == expected == sum(int(r[i]) for r in t[name][1:-1]), 'Mismatch in ' + name)
    for row, check in zip(records(t['length-check'])[:2],
                          [lambda v: v < 750, lambda v: v >= 750]):
        group = [r for r in outcomes if check(int(r['words']))]
        require(sum(int(r['marked']) for r in group) == int(row['Flagged words'])
                and sum(int(r['words']) for r in group) == int(row['Words']), 'Length groups')
    segments = records(t['flagged-spans'])
    require(sum(int(r['ICU words']) for r in segments) == flagged, 'Flagged span count mismatch')
    mismatches = [r for r in segments if r['ICU words'] != r['API words']]
    diff = ''
    if len(mismatches) == 1:
        m = mismatches[0]
        diff = f'The difference is in the segment with {int(m["ICU words"])} ICU words and {int(m["API words"])} Pangram words.'
    retests = records(t['ocr-before-after'])
    single = records(t['single-character'])[:-1]
    changed, = [r for r in single if int(r['Flagged before'])]
    require(sum(int(x['Words']) for x in single) == int(t['single-character'][-1][1]), 'Retest count')
    audit = records(t['unflagged-review'])
    corrected = [r for r in audit if r['Corrected words']]
    totals = records(t['unflagged-retests'])[-1]
    before = sum(int(r['Original words']) for r in corrected)
    after_controls = sum(int(r['Corrected words']) for r in corrected)
    require([len(audit), len(corrected), after_controls] ==
            [int(totals[k]) for k in ('Reviewed', 'Retests', 'Retested words')], 'Control counts')
    require(all(r['Retest'] == 'Human Written' and r['Generated'] == r['Assisted'] == '0'
                for r in corrected), 'Revisit the control summary')
    final = retests.pop()
    after = int(final['Rechecked words'])
    require(sorted((int(r['Original words']), int(r['Flagged'])) for r in retests) ==
            sorted((int(r['words']), int(r['marked'])) for r in marked_rows)
            and int(final['Flagged']) == flagged
            and int(final['Original words']) == sum(int(r['Original words']) for r in retests)
            and after == sum(int(r['Rechecked words']) for r in retests)
            and int(final['Flagged after']) == sum(int(r['Flagged after']) for r in retests) == 0,
            'Full OCR retests do not reconcile with the highlighted excerpts')
    adjusted_words = words - int(final['Original words']) + after
    adjusted_flagged = flagged - int(final['Flagged']) + int(final['Flagged after'])
    missed = [r for r in outcomes if int(r['matched_words']) != int(r['words'])]
    model = dict(t['parameters'][1:])['Pangram Bulk API'].split()[0].replace('pangram-', 'Pangram ')
    estimates = {r['endpoint']: r for r in records(t['pooled-estimates'])}
    scale = max(.002, *(float(estimates['generated_segment'][k + '_hi']) for k in ('word', 'passage', 'book')))
    source = citation['source']['B13']
    title = esc(source['title'])
    # This interpretation is specific to the observed verdict and segment pattern.
    # Stop rather than reuse the wording if a later release changes that pattern.
    require(affected == {'B13'} and len(marked_rows) == 2 and len(segments) == 5
            and all(r['prediction_short'] == 'Human' and r['full'] == 'False'
                    and int(r['num_ai_assisted_segments']) == 0
                    and r['headline'] == ('Mostly Human Written' if int(r['marked']) else 'Human Written')
                    and bool(int(r['num_ai_segments'])) == bool(int(r['marked'])) for r in outcomes)
            and sum(int(r['num_ai_segments']) for r in outcomes) == len(segments),
            'Revisit the verdict and uncertainty summary')
    by_book = Counter(r['book'] for r in outcomes)
    book_words = Counter()
    for r in outcomes:
        book_words[r['book']] += int(r['words'])
    remaining_rates = [flagged * 1e6 / (words - n) for k, n in book_words.items() if k not in affected]
    blurb = (f'{esc(model)} study of {len(outcomes):,} excerpts from {books:,} published books '
             f'in {languages} languages. Includes OCR retests, methods and downloadable results.')
    chin = next(int(r[2]) for r in t['words-by-language'][1:] if r[0] == 'Chinese')
    values = dict(
        title=esc(citation['title']), route=ROUTE, archive=ROUTE + ARCHIVE.name,
        downloads=f'{len(t)} CSVs', words=f'{words:,}', flagged=f'{flagged:,}', affected=f'{len(affected):,}',
        books=f'{books:,}', languages=languages, blurb=blurb, model=esc(model),
        adjusted_flagged=f'{adjusted_flagged:,}', adjusted_words=f'{adjusted_words:,}',
        chinese_share=f'{chin / words:.1%}',
        slash_page=esc(changed['PDF page of edit']), slash_pages=len(single),
        slash_range=esc(changed['Retest word positions']),
        slash_negatives=sum(r['Original classification'] == 'Human Written' for r in single),
        control_total=len(audit), control_changes=len(corrected), control_clean=len(audit) - len(corrected),
        control_before=f'{before:,}', control_after=f'{after_controls:,}',
        control_english=sum(r['Book'] == 'B13' for r in audit),
        retest_title=title, net_added=f'{after - int(final["Original words"]):,}',
        api_words=f'{sum(int(r["API words"]) for r in segments):,}', count_difference=diff,
        edits=sum(int(r['Edits']) for r in records(t['rechecks']) if r['Text'] == 'Corrected'),
        unmatched=f'{len(missed):,}', unmatched_words=f'{sum(int(r["words"]) for r in missed):,}',
        other_submissions=f'{len(outcomes) - by_book["B13"]:,}', other_books=f'{books - 1:,}',
        other_words=f'{words - book_words["B13"]:,}', omit_chance=f'{((books - 1) / books) ** books:.1%}',
        min_inputs=min(by_book.values()), max_inputs=max(by_book.values()),
        loo_low=f'{min(remaining_rates):.2f}', loo_high=f'{max(remaining_rates):.2f}',
        full=int(estimates['full']['positive']), submissions=f'{len(outcomes):,}',
        observed_defects=int(t['quality-sensitivity'][2][1]), interval_scale=f'{100 * scale:.3f}',
        examples=render_examples(citation, segments, retests), retest_bars=retest_bars(retests))
    files = {DIRECTORY / 'tables/book-catalog.csv': raw['book-catalog']}
    values.update(book_catalog=catalog_table(t['book-catalog'], outcomes),
                  token_count=f"{sum(int(r['Pangram tokens']) for r in records(t['book-catalog'])):,}")
    values["completion_note"] = ""
    if "new-charges" in t and "new-books" in t:
        supplement = [r for r in records(t["new-charges"]) if r["Batch"] == "Previously budget-limited inputs"]
        if supplement:
            require(len(supplement) == 1, "Repeated completion batch group")
            extra = supplement[0]
            books_row = records(t["new-books"])[-1]
            counts = records(t["new-coverage"])[-1]
            require(counts["Unsent words"] == counts["Unclassified words"] == "0"
                    and counts["Submitted words"] == counts["Eligible words"] == counts["Classified words"],
                    "Seven-language coverage does not reconcile")
            require(int(books_row["Books added"]) + int(books_row["Prior books extended"]) ==
                    int(books_row["Books submitted"]), "Book overlap mismatch")
            require(extra["Inputs"] == extra["Classified"], "Incomplete supplemental scoring")
            values["completion_note"] = (
                f'<p>All {int(books_row["Inputs"]):,} eligible passages in the seven-language expansion were scored. '
                f'They came from {int(books_row["Books added"]):,} additional books and '
                f'{int(books_row["Prior books extended"]):,} books already in the study.</p>'
                f'<p>The initial credit limit left {int(extra["Inputs"]):,} passages untested. '
                f'On December 16, 2026, {int(extra["Jobs"]):,} more batches covered those '
                f'{int(extra["Words sent"]):,} words of Ukrainian and Vietnamese. '
                f'The passages were selected before scoring. No earlier submission was repeated.</p>')
    values["excluded_inputs"] = ""
    if "new-qa-exclusions" in t:
        key = "new-qa-exclusions"
        files[DIRECTORY / "tables" / (key + ".csv")] = raw[key]
        values["excluded_inputs"] = '<h3>Withheld before testing</h3>' + render_table(key, t[key], estimates, scale) + '<a download href="tables/new-qa-exclusions.csv">CSV ↓</a>'
    values["extra_review"] = ""
    if "new-flag-review" in t:
        key = "new-flag-review"
        files[DIRECTORY / "tables" / (key + ".csv")] = raw[key]
        values["extra_review"] = '<h3>Additional flagged inputs</h3>' + render_table(key, t[key], estimates, scale) + '<a download href="tables/new-flag-review.csv">CSV ↓</a>'
    def fill(m):
        task, _, name = m[1].partition(':')
        if task == 'table':
            files[DIRECTORY / 'tables' / (name + '.csv')] = raw[name]
            return render_table(name, t[name], estimates, scale)
        if task == 'download':
            return (f'<div class="dl"><a download="{name}.csv" href="{ROUTE}tables/{name}.csv" '
                    f'aria-label="Download {name.replace("-", " ")} CSV">CSV ↓</a></div>')
        if task == 'preview':
            return preview(name, t[name + '-by-language'])
        return str(values[task])
    for key, path in [('catalog', DIRECTORY.parent / 'index.html'), ('report', DIRECTORY / 'index.html')]:
        template = (TEMPLATES / (key + '.html.in')).read_text(encoding='utf-8')
        body = re.sub(r'\{\{([a-z0-9_:-]+)\}\}', fill, template).rstrip()
        text = path.read_text(encoding='utf-8')
        text = re.sub(r'  <main .*?</main>', lambda m: body, text, flags=re.S)
        desc = ('Research reports and downloadable results on AI-text detection and changes to tentative court rulings.'
                if key == 'catalog' else re.sub('<[^>]+>', '', blurb))
        text = re.sub(r'(<meta (?:property|name)="(?:og:|twitter:)?description" content=")[^"]*', lambda m: m[1] + desc, text)
        files[path] = text.encode('utf-8')
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    files = render(read_archive(ARCHIVE), json.loads((TEMPLATES / 'citations.json').read_bytes()))
    for path, expected in files.items():
        if path.exists() and path.read_bytes() == expected:
            continue
        if args.check:
            raise SystemExit(f'Rebuild {path.relative_to(ROOT)} with python3 scripts/build-benchmark.py')
        path.write_bytes(expected)
        print('Updated', path.relative_to(ROOT))


if __name__ == '__main__':
    main()
