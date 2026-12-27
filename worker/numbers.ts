import { APP, DIRECT, INSIDE } from './visits'

export interface Total {
  day: string
  page: string
  source: string
  n: number
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const sum = (rows: Total[]) => rows.reduce((all, r) => all + r.n, 0)

function byMost(rows: Total[], key: 'page' | 'source'): [string, number][] {
  const totals = new Map<string, number>()
  for (const r of rows) totals.set(r[key], (totals.get(r[key]) ?? 0) + r.n)
  return [...totals].sort((a, b) => b[1] - a[1])
}

const table = (heads: string[], rows: (string | number)[][]) =>
  `<table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((cell, i) => (i ? `<td>${cell}</td>` : `<th scope="row">${escape(String(cell))}</th>`)).join('')}</tr>`)
    .join('')}</tbody></table>`

/** The owner's page of totals. `days` lists every day it covers, newest first. */
export function numbersPage(rows: Total[], days: string[], nonce: string): string {
  const arrivals = rows.filter((r) => r.source !== INSIDE)
  const pages = rows.filter((r) => r.page !== APP)
  const opened = rows.filter((r) => r.page === APP)
  const on = (list: Total[], day: string) => sum(list.filter((r) => r.day === day))

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Website numbers</title>
<style nonce="${nonce}">
body{margin:0 auto;max-width:40rem;padding:24px 16px 64px;background:#14111f;color:#eeeaf8;font:16px/1.5 system-ui,sans-serif}
h1{font-size:24px}h2{font-size:18px;margin:32px 0 8px}p{color:#bdb5d1}
table{width:100%;border-collapse:collapse}th,td{padding:8px 0;border-bottom:1px solid #3a3352;text-align:right;font-variant-numeric:tabular-nums}
th:first-child{text-align:left;overflow-wrap:anywhere}th{font-weight:400}thead th{color:#bdb5d1;font-size:14px}
</style>
</head>
<body><main>
<h1>Website numbers, last ${days.length} days</h1>
${table(['', 'Total'], [['Visits', sum(arrivals)], ['Pages opened', sum(pages)], ['Went on to the app for the first time', sum(opened)]])}
<p>A visit is someone arriving from another site or typing the address. The same person coming back counts again. Most robots are left out, and so is any device that has opened this page.</p>
<h2>Where they came from</h2>
${table(['Site', 'Visits'], byMost(arrivals, 'source').slice(0, 25).map(([s, n]) => [s === DIRECT ? 'No link, or an app that doesn’t say' : s, n]))}
<h2>Pages</h2>
${table(['Page', 'Opened'], byMost(pages, 'page'))}
<h2>Each day</h2>
${table(['Day (UTC)', 'Visits', 'To the app'], days.map((day) => [day, on(arrivals, day), on(opened, day)]))}
</main></body></html>`
}
