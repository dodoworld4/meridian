export function csvEscape(value: string): string {
  const safe = /^[\t\r\n]|^\s*[=+\-@]/.test(value) ? "'" + value : value;
  return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}
