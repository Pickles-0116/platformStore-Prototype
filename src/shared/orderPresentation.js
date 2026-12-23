import { productById, supplierById } from './platformStore'

export function productIdentity(productOrId, extra) {
  const product = typeof productOrId === 'string' ? productById(productOrId) : productOrId
  if (!product) return null
  return { name: product.name, code: product.code, meta: extra ?? product.spec }
}

export function lineSupplier(line) {
  const product = productById(line?.productId)
  const supplier = supplierById(line?.supplierId || product?.supplierId)
  return supplier?.name || '未指定供应商'
}

export function compactLineSummary(lines, fallback = {}) {
  const rows = Array.isArray(lines) && lines.length ? lines : [{ productId: fallback.productId, supplierId: fallback.supplierId }]
  const first = productById(rows[0]?.productId) || productById(fallback.productId)
  if (rows.length <= 1) {
    return {
      title: first?.name || '未指定商品',
      meta: first ? `${first.code} · ${first.spec}` : '—',
      count: 1,
      supplierCount: lines?.[0]?.supplierId || fallback.supplierId ? 1 : 0,
    }
  }
  const productIds = new Set(rows.map((line) => line.productId).filter(Boolean))
  const supplierIds = new Set(rows.map((line) => line.supplierId || productById(line.productId)?.supplierId).filter(Boolean))
  return {
    title: `${first?.name || '多种商品'} 等 ${productIds.size} 种商品`,
    meta: `${rows.length} 行 · ${supplierIds.size} 家供应商`,
    count: rows.length,
    supplierCount: supplierIds.size,
  }
}

export function differenceTone(diff) {
  const value = Number(diff || 0)
  return value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral'
}
