# Day or month?

Is 03/04/2026 in March or in April? Most programs take a guess and don't tell you. This repository writes every day of 2026 the British way (day first) and the American way (month first), and lets 17 readers say which day it is.

| Reader | 365 British dates: wrong | refused | 365 American dates: wrong | refused |
|---|---|---|---|---|
| dateutil `parse` | 132 | 0 | 0 | 0 |
| dateparser `parse` | 132 | 0 | 0 | 0 |
| pandas `to_datetime` | 0 | all | 0 | 0 |
| pandas, `errors='coerce'` | 132 | 221 | 0 | 0 |
| pandas, `format='mixed'` | 132 | 0 | 0 | 0 |
| polars `str.to_date` | 0 | 0 | 0 | all |
| JavaScript `new Date` | 132 | 221 | 0 | 0 |
| dayjs | 132 | 221 | 0 | 0 |
| moment | 132 | 221 | 0 | 0 |
| chrono-node | 132 | 0 | 0 | 0 |
| chrono-node, `en.GB` | 0 | 0 | 132 | 0 |
| .NET `DateTime.Parse`, en-US | 132 | 221 | 0 | 0 |
| .NET `DateTime.Parse`, en-GB | 0 | 0 | 132 | 221 |
| PostgreSQL `::date`, as installed | 132 | 221 | 0 | 0 |
| DuckDB `read_csv` | 0 | 0 | 0 | 0 |
| date-fns `parseISO` | 0 | all | 0 | all |
| luxon `fromISO` | 0 | all | 0 | all |

Why 132: on the first twelve days of each month both ways of reading give a real date. That is 144 days, and on 12 of them (1 January, 2 February and so on) day and month are the same number.

How the three that read a column decide:

- **pandas** takes the format from the first date, and refuses the column when a later one doesn't fit. Here the first date is 1 January, so the British file fails on its 13th line.
- **polars** reads the day first, and refuses the column when that doesn't fit.
- **DuckDB** looks at the start of the file. In a file of 30,001 dates where only the last one settled it, it stopped with an error for the American file and read the British one right.

A file with only days up to 12 settles nothing. Then DuckDB and polars get 132 of 144 American dates wrong, and pandas 132 of 144 British ones, without an error.

## A format helps only when it is strict

The same 365 American dates, read with a format that says day first:

| Call | Wrong | Refused |
|---|---|---|
| `dayjs(text, 'DD/MM/YYYY')` | 353 | 0 |
| `dayjs(text, 'DD/MM/YYYY', true)` | 132 | 221 |
| `moment(text, 'DD/MM/YYYY')` | 132 | 221 |
| luxon `fromFormat(text, 'dd/MM/yyyy')` | 132 | 221 |
| date-fns `parse(text, 'dd/MM/yyyy')` | 132 | 221 |

Without `true`, dayjs makes 4 January 2027 out of 04/13/2026: month 13 becomes January of the next year.

## Decide for the column

`order.mjs` looks for one date above 12 and says `day first`, `month first`, `mixed` or `unknown`. With `unknown`, ask whoever made the file.

## Run it

```
npm ci
pip install -r requirements.txt
node run.mjs     # also needs PowerShell 7, for .NET
npm test
```

The versions are in `package-lock.json` and `requirements.txt`, the counts in `results.json`.

## Limits

- Dates with slashes and a year of four digits. Other separators can be read differently.
- Each reader with its defaults, on a machine set to US English.
- PostgreSQL runs as PGlite. Its default is `DateStyle` "ISO, MDY", and an installation can be set up differently.

AI tools helped me write the code and this text. The code is under the MIT License.
