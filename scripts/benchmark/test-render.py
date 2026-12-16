"""Exercise all summary fields in memory. No fixtures reach the published archive."""
import csv
import io
import json
import runpy
from pathlib import Path

module = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'build-benchmark.py'))
data = module['read_archive'](module['ARCHIVE'])
directory = module['DIRECTORY']
citations = json.loads((module['TEMPLATES'] / 'citations.json').read_bytes())


def update(name, rows):
    buf = io.StringIO()
    csv.writer(buf).writerows(rows)
    data[name] = buf.getvalue().encode()


outcomes = module['parse'](data['passage-outcomes'])
cols = outcomes[0].index
rows = outcomes[1:]
n = len({r[cols('book')] for r in rows}) + 1
languages = len({r[cols('language')] for r in rows}) + 1
words = sum(int(r[cols('words')]) for r in rows) + 790
flags = sum(int(r[cols('marked')]) for r in rows)
record = next(r for r in rows if int(r[cols('marked')]) == 0).copy()
for field, value in [('book', 'test'), ('language', 'test'), ('words', '790'), ('matched_words', '790')]:
    record[cols(field)] = value
update('passage-outcomes', outcomes + [record])
books_table = module['parse'](data['book-catalog'])
test_book = books_table[1].copy()
for field, value in [('Book ID', 'test'), ('Language', 'Test'), ('Words', '790'), ('Inputs', '1'),
                     ('Pangram tokens', '1021'), ('Flagged words', '0'), ('Title', 'A < B & C')]:
    test_book[books_table[0].index(field)] = value
update('book-catalog', books_table + [test_book])
lengths = module['parse'](data['length-check'])
for row in lengths[-2:]:
    for k, delta in ((1, 1), (2, 1), (3, 790)):
        row[k] = str(int(row[k]) + delta)
update('length-check', lengths)
for name in module['LANGUAGE_TABLES']:
    table = module['parse'](data[name])
    appendix = ['Test', '1', '0', '1', '0%']
    table[-1][1] = str(n)
    if name.startswith('words'):
        appendix = ['Test', '1', '790', '0', '0%', '0']
        table[-1][2] = str(words)
    update(name, table[:-1] + [appendix, table[-1]])

files = module['render'](data, citations)
catalog = files[directory.parent / 'index.html'].decode()
report = files[directory / 'index.html'].decode()
for body in [catalog, report]:
    assert f'study of {len(rows) + 1:,} excerpts from {n:,} published books in {languages} languages' in body
    assert 'API verdict: “Human”' not in body and 'as the short verdict' not in body
    assert f'{len(data)} CSVs' in body
assert catalog.count(f'All {languages} languages') == 2
for number in [n, words, languages]:
    assert f'<b>{number:,}</b>' in catalog
for number, unit in [(words, 'words'), (n, 'books')]:
    assert f'<td>{number:,}</td>' in catalog
assert f'{flags * 1e6 / words:.2f}' in report
assert f'0 of {words - 983 - 966 + 1081 + 1096:,} words highlighted' in report
assert report.index('id="s3"') < report.index('id="flagged-text"') < report.index('id="s1"')
assert 'Mostly Human Written' not in report[report.index('id="overview"'):report.index('id="s3"')]
assert 'Flagged</th>' not in catalog and 'Mostly Human Written' not in catalog
assert report.count('<th scope="row">Test</th>') == 2
assert report.count('id="book-') == n
assert 'A &lt; B &amp; C' in report
tokens = sum(int(r[books_table[0].index('Pangram tokens')]) for r in books_table[1:]) + 1021
assert f'{tokens:,} Pangram tokens' in report
assert files[directory / 'tables/book-catalog.csv'] == data['book-catalog']
for invalid in [books_table[1:], books_table[1:] + [test_book, test_book]]:
    update('book-catalog', [books_table[0]] + invalid)
    try:
        module['render'](data, citations)
        raise AssertionError('Inconsistent title list')
    except ValueError as error:
        assert 'duplicate book' in str(error)
print('Updated totals, rates, tables, previews and descriptions verified in memory.')

# Publication and catalog dates are dates, not measured quantities.
for table, col in [('edition-checks', 2), ('edition-checks', 3), ('new-edition-review', 3)]:
    assert module['display'](table, col, '2025') == '2025'
assert module['display']('edition-checks', 5, '12345') == '12,345'
assert 'CATALOG YEARS' not in report
assert f'{len(rows) + 1:,} excerpts' in report
assert f'Probability of a draw omitting B13: {((n - 1) / n) ** n:.1%}' in report
assert 'id="uncertainty"' in report
assert 'Book-level sensitivity' in report
for filler in ('does not estimate the chance', 'do not rank languages', 'population confidence limits',
               'cannot isolate the effect', 'cannot establish a false-positive rate'):
    assert filler not in report
assert 'prediction_short' in report and 'API verdict: Human' not in report
assert 'Display label' in report and 'longer label' not in report
assert 'Word: share of words in qualifying excerpts.' in report
assert 'id="titles">Books sampled' in report
assert '2.5th percentile</th>' in report and '97.5th percentile</th>' in report
assert '95% lower' not in report and '95% upper' not in report
assert files[directory / 'tables/book-cluster-intervals.csv'] == data['book-cluster-intervals']
assert f'{words - sum(int(r[cols("words")]) for r in rows if r[cols("book")] == "B13"):,} (' in report
if b'Previously budget-limited inputs' in data.get('new-charges', b''):
    assert 'passages untested' in report and 'Ukrainian and Vietnamese' in report
    assert 'No earlier submission was repeated.' in report
