// Escape spreadsheet formula prefixes and quote every CSV cell.
export function csvCell(value: unknown): string {
  let v = String(value ?? '')
  if (/^[\s\uFEFF]*[=+\-@]/.test(v) || /^[\t\r\n]/.test(v)) v = "'" + v
  return '"' + v.replaceAll('"', '""') + '"'
}
export function toCSV(headers:string[],rows:unknown[][]):string {
  return '\uFEFF'+[headers,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')
}
export function downloadCSV(name: string, headers: string[], rows: unknown[][]) {
  const url=URL.createObjectURL(new Blob([toCSV(headers,rows)],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download=`sentinelx-${name}-${new Date().toISOString().slice(0,10)}.csv`
  document.body.appendChild(link);link.click();link.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
