<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Info,
  MapPin,
  Route,
  ScanBarcode,
  Search,
  Warehouse,
  X,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  locationById,
  platform,
  productById,
  supplierById,
  warehouseById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { compactLineSummary, productIdentity } from '../../shared/orderPresentation'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const selectedOrder = ref(null)
const query = ref('')
const statusFilter = ref('all')
const warehouseFilter = ref('all')
const typeFilter = ref('all')
const dateField = ref('created')
const dateFrom = ref('')
const dateTo = ref('')
const transferColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 60 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 200 },
  { key: 'supplier', label: '供应商来源', type: 'stack', width: 124 },
  { key: 'batch', label: '批次', type: 'mono', width: 100 },
  { key: 'qty', label: '调拨数量', type: 'qty', align: 'right', width: 68 },
  { key: 'from', label: '调出位置', type: 'stack', width: 112 },
  { key: 'to', label: '调入位置', type: 'stack', width: 112 },
  { key: 'status', label: '行状态', type: 'badge', width: 82 },
]
function orderSummary(order) {
  return compactLineSummary(order.lines, order)
}
const detailConfig = computed(() => {
  const order = selectedOrder.value
  if (!order) return null
  const fromLoc = locationById(order.fromLocationId)
  const toLoc = locationById(order.toLocationId)
  const fromWh = warehouseById(order.fromWarehouseId)
  const toWh = warehouseById(order.toWarehouseId)
  const lines = order.lines?.length ? order.lines : [{ ...order, id: order.id, lineNo: 10, productId: order.productId, qty: order.qty, batch: order.batch, unit: order.unit }]
  return {
    eyebrow: 'TRANSFER ORDER DETAIL',
    title: order.id,
    subtitle: `${fromWh?.name} ${fromLoc?.code} → ${toWh?.name} ${toLoc?.code}`,
    status: order.status,
    statusTone: ORDER_STATUS_TONE[order.status] || 'neutral',
    statusNote: `${order.createdAt} 创建${order.completedAt ? ` · ${order.completedAt} 完成` : ''}`,
    metrics: [
      { label: '商品行数', value: lines.length, unit: '行' },
      { label: '调拨数量', value: lines.reduce((sum, line) => sum + Number(line.qty || 0), 0), unit: order.unit },
      { label: '调出库位', value: fromLoc?.code || '—' },
      { label: '调入库位', value: toLoc?.code || '—' },
    ],
    mainTitle: '调拨明细与位置',
    mainSubtitle: `${lines.length} 行 · 合计 ${order.qty} ${order.unit}`,
    lineColumns: transferColumns,
    lineRows: lines.map((line, index) => {
      const supplier = supplierById(line.supplierId || productById(line.productId)?.supplierId)
      return {
        id: line.id || `${order.id}-${index}`,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(line.productId),
        supplier: { primary: supplier?.name || '默认供应来源', secondary: supplier?.code || '来源' },
        batch: line.batch || '—',
        qty: { value: line.qty, unit: line.unit || '件' },
        from: { primary: `${fromWh?.name || '—'} · ${fromLoc?.code || '—'}`, secondary: fromLoc?.type || '调出库位' },
        to: { primary: `${toWh?.name || '—'} · ${toLoc?.code || '—'}`, secondary: toLoc?.type || '调入库位' },
        status: { label: order.status === '已完成' ? '已移位' : '待执行', tone: order.status === '已完成' ? 'success' : 'amber' },
        group: order.status === '已完成' ? 'done' : 'pending',
      }
    }),
    lineSearchPlaceholder: '搜索行号、商品、编码、规格、批次、供应商或库位',
    lineFilterOptions: [{ value: 'all', label: '全部行' }, { value: 'pending', label: '待执行' }, { value: 'done', label: '已完成' }],
    fields: [{ label: '调拨类型', value: fromWh?.id === toWh?.id ? '库内移位' : '跨仓调拨' }, { label: '创建人', value: order.createdBy }, { label: '创建时间', value: order.createdAt }, { label: '完成时间', value: order.completedAt || '—' }],
    relatedTitle: 'PDA 执行口径',
    relatedFields: [{ label: '执行终端', value: '独立 PDA' }, { label: '库存变化', value: order.status === '已完成' ? '源库位已扣减，目标库位已增加' : '尚未过账，库存不变' }, { label: '任务状态', value: order.status }],
    timeline: [{ time: order.createdAt, text: `创建调拨订单 ${order.id}`, tone: 'teal' }, ...(order.completedAt ? [{ time: order.completedAt, text: `PDA 完成调拨并生成库存流水`, tone: 'green' }] : [{ time: '待执行', text: '等待 PDA 扫描调出与调入位置', tone: 'amber' }])],
  }
})
function transferType(order) {
  return order.fromWarehouseId === order.toWarehouseId ? '库内移位' : '跨仓调拨'
}
const filteredOrders = computed(() =>
  platform.transferOrders.filter((order) => {
    const lines = order.lines?.length ? order.lines : [order]
    const haystack = [order.id, order.batch, order.createdBy, warehouseById(order.fromWarehouseId)?.name, warehouseById(order.toWarehouseId)?.name, locationById(order.fromLocationId)?.code, locationById(order.toLocationId)?.code, ...lines.flatMap((line) => [productById(line.productId)?.code, productById(line.productId)?.name, productById(line.productId)?.spec, line.batch])]
    const dateValue = dateField.value === 'completed' ? order.completedAt || '未完成' : order.createdAt
    return (
      textMatch(query.value, haystack) &&
      (statusFilter.value === 'all' || order.status === statusFilter.value) &&
      (warehouseFilter.value === 'all' || order.fromWarehouseId === warehouseFilter.value || order.toWarehouseId === warehouseFilter.value) &&
      (typeFilter.value === 'all' || transferType(order) === typeFilter.value) &&
      matchesDateRange(dateValue, dateFrom.value, dateTo.value)
    )
  }),
)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || warehouseFilter.value !== 'all' || typeFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  warehouseFilter.value = 'all'
  typeFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
const { page, pageSize, paged, total } = usePagination(filteredOrders, 5)
watch([query, statusFilter, warehouseFilter, typeFilter, dateField, dateFrom, dateTo], () => {
  page.value = 1
})
function exportReport() {
  const rows = filteredOrders.value.flatMap((order) => (order.lines?.length ? order.lines : [order]).map((line) => [order.id, productById(line.productId)?.code, productById(line.productId)?.name, line.batch, line.qty, line.unit || order.unit, warehouseById(order.fromWarehouseId)?.name, locationById(order.fromLocationId)?.code, warehouseById(order.toWarehouseId)?.name, locationById(order.toLocationId)?.code, order.status]))
  downloadCsv('调拨订单明细.csv', ['调拨单', '商品编码', '商品名称', '批次', '数量', '单位', '调出仓', '调出库位', '调入仓', '调入库位', '状态'], rows)
  pc.notify(`已导出 ${rows.length} 条调拨商品明细`, 'success')
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">仓储执行 · 库内移位与仓间调拨</div>
        <h1>调拨管理</h1>
        <p>PC 负责调拨单据与状态，PDA 扫码完成调出和调入。跨仓调拨可配置在途状态，调拨不改变库存归属前不动账。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportReport"><Download :size="16" />导出报表</button><button class="button secondary" @click="pc.notify('PDA 端已同步待执行调拨任务', 'info')"><ScanBarcode :size="16" />查看 PDA 调拨任务说明</button></div>
    </div>

    <section class="panel module-panel">
      <div class="panel-head"><div><span class="panel-kicker">TRANSFER ORDERS</span><h2>调拨订单列表</h2></div><span class="count-badge">{{ platform.transferOrders.length }} 笔</span></div>
      <ReportFilterBar :result-count="filteredOrders.length" :total="platform.transferOrders.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索调拨单、商品、编码、批次、库位或创建人" /><button v-if="query" type="button" aria-label="清空调拨搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>调拨类型</span><select v-model="typeFilter"><option value="all">全部类型</option><option value="库内移位">库内移位</option><option value="跨仓调拨">跨仓调拨</option></select></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option value="待执行">待执行</option><option value="已完成">已完成</option></select></label>
        <label class="report-select"><span>涉及仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" /><select v-model="dateField" aria-label="调拨时间类型"><option value="created">创建日期</option><option value="completed">完成日期</option></select>
          <input v-model="dateFrom" type="date" aria-label="调拨日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="调拨日期结束" />
        </div>
      </ReportFilterBar>
      <div class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>调拨单号</th><th>商品</th><th>批次</th><th class="align-right">调拨数量</th><th>调出位置</th><th></th><th>调入位置</th><th>状态</th><th>创建 / 完成时间</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedOrder = order">
              <td><strong>{{ order.id }}</strong></td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(order).title }}</strong><span>{{ orderSummary(order).meta }}</span></div></td>
              <td><span v-if="!order.lines?.length || order.lines.length === 1" class="mono-tag">{{ order.batch }}</span><span v-else class="muted-inline">{{ order.lines.length }} 个批次</span></td>
              <td class="align-right qty-cell"><strong>{{ order.qty }}</strong><span>{{ order.unit }}</span></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-amber"><MapPin :size="16" /></span><div><strong>{{ warehouseById(order.fromWarehouseId)?.name }} · {{ locationById(order.fromLocationId)?.code }}</strong><span>{{ locationById(order.fromLocationId)?.type }}</span></div></div></td>
              <td><ArrowRight :size="18" class="muted-icon" /></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><MapPin :size="16" /></span><div><strong>{{ warehouseById(order.toWarehouseId)?.name }} · {{ locationById(order.toLocationId)?.code }}</strong><span>{{ locationById(order.toLocationId)?.type }}</span></div></div></td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td><div class="cell-primary"><strong>{{ order.createdAt }} 创建</strong><span>{{ order.completedAt ? `${order.completedAt} 完成` : '等待 PDA 扫码执行' }}</span></div></td>
              <td><button class="text-button" @click.stop="selectedOrder = order">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>调拨与普通出库不同：库内移位只改变库位；跨仓调拨需先在调出仓确认，再到调入仓扫码入库。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedOrder = null" />
  </section>
</template>
