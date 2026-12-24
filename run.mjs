// Writes every day of 2026 the British and the American way, and lets each reader say which day it is.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DuckDBInstance } from '@duckdb/node-api';
import { PGlite } from '@electric-sql/pglite';
import * as chrono from 'chrono-node';
import { format, isValid, parse, parseISO } from 'date-fns';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import { DateTime } from 'luxon';
import moment from 'moment';

dayjs.extend(customParseFormat);
moment.suppressDeprecationWarnings = true;

const year = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
const early = year.filter((iso) => Number(iso.slice(8)) <= 12);
const write = {
  british: (iso) => iso.split('-').reverse().join('/'),
  american: (iso) => iso.replace(/(\d+)-(\d+)-(\d+)/, '$2/$3/$1'),
};

const local = (date) => (date && isValid(date) ? format(date, 'yyyy-MM-dd') : null);
const each = (read) => (column) => column.map((text) => local(read(text)));

const db = await (await DuckDBInstance.create()).connect();
const pg = new PGlite();
const folder = mkdtempSync(join(tmpdir(), 'dates-'));

const readers = {
  'JavaScript new Date': each((text) => new Date(text)),
  'dayjs': each((text) => dayjs(text).toDate()),
  'moment': each((text) => moment(text).toDate()),
  'chrono-node': each((text) => chrono.parseDate(text)),
  'chrono-node, en.GB': each((text) => chrono.en.GB.parseDate(text)),
  'date-fns parseISO': each((text) => parseISO(text)),
  'luxon fromISO': each((text) => DateTime.fromISO(text).toJSDate()),
  'PostgreSQL ::date': async (column) => {
    const out = [];
    for (const text of column) out.push(await pg.query('select $1::text::date::text as day', [text]).then((r) => r.rows[0].day, () => null));
    return out;
  },
  'DuckDB read_csv': async (column) => {
    const file = join(folder, 'days.csv');
    writeFileSync(file, `day\n${column.join('\n')}\n`);
    return (await db.runAndReadAll(`select strftime(day, '%Y-%m-%d') from read_csv('${file}')`)).getRows().map(([day]) => day);
  },
};
// The same with a format. The dates below are American, the format says day first.
const withFormat = {
  "dayjs(text, 'DD/MM/YYYY')": (text) => dayjs(text, 'DD/MM/YYYY').toDate(),
  "dayjs(text, 'DD/MM/YYYY', true)": (text) => dayjs(text, 'DD/MM/YYYY', true).toDate(),
  "moment(text, 'DD/MM/YYYY')": (text) => moment(text, 'DD/MM/YYYY').toDate(),
  "luxon fromFormat(text, 'dd/MM/yyyy')": (text) => DateTime.fromFormat(text, 'dd/MM/yyyy').toJSDate(),
  "date-fns parse(text, 'dd/MM/yyyy')": (text) => parse(text, 'dd/MM/yyyy', new Date(2026, 0, 1)),
};

const columns = [];
for (const [days, truth] of [['year', year], ['days 1 to 12', early]])
  for (const style of ['british', 'american']) columns.push({ days, style, truth, text: truth.map(write[style]) });

function other(command, args) {
  const { stdout, stderr, status } = spawnSync(command, args, { input: JSON.stringify(columns.map((c) => c.text)), encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, PYTHONUTF8: '1' } });
  if (status !== 0) throw new Error(`${command}: ${stderr}`);
  return JSON.parse(stdout);
}
const python = other(process.env.PYTHON || 'python', ['read.py']);
const net = other('pwsh', ['-NoProfile', '-File', 'read.ps1']);

const count = (truth, read) => {
  const right = read.filter((day, i) => day === truth[i]).length;
  const refused = read.filter((day) => day === null).length;
  return { right, wrong: truth.length - right - refused, refused };
};
const results = {};
for (const [i, { days, style, truth, text }] of columns.entries()) {
  const found = { ...python[i], ...net[i] };
  for (const [name, read] of Object.entries(readers)) found[name] = await read(text);
  for (const [name, read] of Object.entries(found)) ((results[name] ??= {})[days] ??= {})[style] = count(truth, read);
}
const formats = {};
const american = year.map(write.american);
for (const [name, read] of Object.entries(withFormat)) formats[name] = count(year, each(read)(american));

writeFileSync('results.json', JSON.stringify({ guessed: results, 'told day first, given American dates': formats }, null, 2) + '\n');
const show = ({ right, wrong, refused }) => `${right} right, ${wrong} wrong, ${refused} refused`;
for (const [name, r] of Object.entries(results)) console.log(`${name}\n  year          british ${show(r.year.british)} | american ${show(r.year.american)}\n  days 1 to 12  british ${show(r['days 1 to 12'].british)} | american ${show(r['days 1 to 12'].american)}`);
console.log(formats);
