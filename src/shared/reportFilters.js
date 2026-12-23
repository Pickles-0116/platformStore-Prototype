export const BUSINESS_DATE = '2026-09-07'

export function dateOnly(value, fallback = BUSINESS_DATE) {
  const text = String(value ?? '').trim()
  if (text === '未完成' || text === '—') return ''
  const matched = text.match(/\d{4}-\d{2}-\d{2}/)
  if (matched) return matched[0]
  return fallback
}

export function displayDateTime(value, fallbackDate = BUSINESS_DATE) {
  const text = String(value ?? '').trim()
  if (!text) return '—'
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.replace('T', ' ')
  return `${fallbackDate} ${text}`
}

export function matchesDateRange(value, from, to, fallback = BUSINESS_DATE) {
  const date = dateOnly(value, fallback)
  return (!from || date >= from) && (!to || date <= to)
}

export function textMatch(keyword, values) {
  const query = String(keyword ?? '').trim().toLowerCase()
  if (!query) return true
  return values.filter((value) => value !== null && value !== undefined).join(' ').toLowerCase().includes(query)
}
