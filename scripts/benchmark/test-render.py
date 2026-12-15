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
    assert f'{n:,} books containing {words:,} words in {languages} languages' in body
    assert f'{len(data)} CSVs' in body
assert catalog.count(f'All {languages} languages') == 2
for number in [n, words, languages]:
    assert f'<b>{number:,}</b>' in catalog
for number, unit in [(words, 'words'), (n, 'books')]:
    assert f'out of {number:,} {unit}' in report
    assert f'<td>{number:,}</td>' in catalog
assert f'{flags * 1e6 / words:.2f} flagged words per million' in report
assert report.count('<th scope="row">Test</th>') == 2
print('Updated totals, rates, tables, previews and descriptions verified in memory.')
