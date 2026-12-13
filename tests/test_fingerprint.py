"""OS-3: snapshot fingerprints (scripts/knowledge/fingerprint.py) are stable, find changed rows and pass the schema."""
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts' / 'knowledge'))
import fingerprint as F
import kb

COLUMNS = ['kepoi_name', 'koi_prad', 'koi_disposition']


def write(path: Path, rows: list[list[str]], columns=COLUMNS) -> None:
    with path.open('w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(columns)
        w.writerows(rows)


def test_the_fingerprint_ignores_row_and_column_order():
    a = [{'k': '1', 'x': 'a'}, {'k': '2', 'x': 'b'}]
    b = [{'x': 'b', 'k': '2'}, {'x': 'a', 'k': '1'}]
    assert F.canonical(a, ('k',)) == F.canonical(b, ('k',))
    assert F.canonical(a, ('k',))[0] != F.canonical([{'k': '1', 'x': 'a'}, {'k': '2', 'x': 'c'}], ('k',))[0]


def test_a_change_is_found_row_by_row_and_passes_the_schema(tmp_path):
    table = tmp_path / 'koi.csv'
    folder = tmp_path / 'snapshots'
    write(table, [['K00001.01', '13.0', 'CONFIRMED'], ['K00002.01', '16.4', 'CANDIDATE']])
    first = F.fingerprint('koi-cumulative', 'kepler-koi-cumulative', table, ('kepoi_name',), True, folder, '2027-01-03')
    assert first['status'] == 'first' and first['previous'] is None and first['rows'] == 2
    F.record([first], folder)
    assert F.fingerprint('koi-cumulative', 'kepler-koi-cumulative', table, ('kepoi_name',), True, folder,
                         '2027-01-03') == first   # a rerun the same day keeps the record
    write(table, [['K00001.01', '13.0', 'CONFIRMED'], ['K00002.01', '16.4', 'FALSE POSITIVE'],
                  ['K00003.01', '2.1', 'CANDIDATE']])
    second = F.fingerprint('koi-cumulative', 'kepler-koi-cumulative', table, ('kepoi_name',), True, folder, '2027-02-03')
    assert second['status'] == 'changed' and second['previous'] == first['sha256']
    assert second['changes'] == {'added': 1, 'removed': 0, 'changed': 1}
    assert second['examples'] == {'added': ['K00003.01'], 'changed': ['K00002.01']}
    F.record([second], folder)
    third = F.fingerprint('koi-cumulative', 'kepler-koi-cumulative', table, ('kepoi_name',), True, folder, '2027-03-03')
    assert third['status'] == 'unchanged' and third['changes'] == {'added': 0, 'removed': 0, 'changed': 0}
    v = kb.validator('snapshot')
    for rec in (first, second, third):
        assert not list(v.iter_errors(rec)), rec


def test_every_table_names_a_registered_source():
    assert {source for _, source, *_ in F.TABLES} <= set(kb.load_sources())
