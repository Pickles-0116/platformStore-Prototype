<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowUpFromLine,
  Building2,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Download,
  FileText,
  Info,
  PackageCheck,
  Plus,
  Search,
  Send,
  Truck,
  X,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  createShippingPlans,
  platform,
  productById,
  supplierById,
  warehouseById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { compactLineSummary, differenceTone, productIdentity } from '../../shared/orderPresentation'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const props = defineProps({ view: { type: String, default: 'sales-orders' } })
const activeTab = computed(() => ({ 'sales-orders': 'orders', 'sales-shipping': 'plans', 'sales-outbound': 'outbound', sales: 'orders' })[props.view] || 'orders')
const selectedRecord = ref(null)
const shippingWorkspaceOpen = ref(false)
const shippingQuery = ref('')
const shippingCustomerFilter = ref('all')
const shippingWarehouseFilter = ref('all')
const shippingDefaultDate = ref('')
const shippingDefaultWarehouse = ref('wh1')
const shippingDefaultAddress = ref('客户默认收货地址')
const shippingDrafts = ref([])

const pendingOrders = computed(() => platform.salesOrders.filter((order) => order.qty > order.plannedQty))
const salesOutboundRows = computed(() => platform.outboundOrders.filter((order) => order.type === '销售出库'))
const currentRows = computed(() => (activeTab.value === 'orders' ? platform.salesOrders : activeTab.value === 'plans' ? platform.shippingPlans : salesOutboundRows.value))
const query = ref('')
const statusFilter = ref('all')
const customerFilter = ref('all')
const warehouseFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const statusOptions = computed(() => [...new Set(currentRows.value.map((item) => item.status).filter(Boolean))])
const customerOptions = computed(() => [...new Set(currentRows.value.map((item) => item.customerName || item.targetName).filter(Boolean))])
function rowDate(item) {
  if (activeTab.value === 'orders') return item.due
  if (activeTab.value === 'plans') return item.shipDate
  return item.completedDate || item.createdAt
}
function rowHaystack(item) {
  const lines = item.lines?.length ? item.lines : [item]
  return [item.id, item.salesOrderId, item.sourceNo, item.source, item.customerName, item.targetName, item.address, item.createdBy, ...lines.flatMap((line) => [productById(line.productId)?.code, productById(line.productId)?.name, productById(line.productId)?.spec, line.batch, line.remark])]
}
const filteredRows = computed(() =>
  currentRows.value.filter((item) =>
    textMatch(query.value, rowHaystack(item)) &&
    (statusFilter.value === 'all' || item.status === statusFilter.value) &&
    (customerFilter.value === 'all' || (item.customerName || item.targetName) === customerFilter.value) &&
    (warehouseFilter.value === 'all' || item.warehouseId === warehouseFilter.value) &&
    matchesDateRange(rowDate(item), dateFrom.value, dateTo.value),
  ),
)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || customerFilter.value !== 'all' || warehouseFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  customerFilter.value = 'all'
  warehouseFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
watch(activeTab, () => {
  resetFilters()
  page.value = 1
})
watch([query, statusFilter, customerFilter, warehouseFilter, dateFrom, dateTo], () => {
  page.value = 1
})
const { page, pageSize, paged, total } = usePagination(filteredRows, 5)
const salesOrderColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 60 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 216 },
  { key: 'supplier', label: '供应来源', type: 'stack', width: 134 },
  { key: 'ordered', label: '订单数量', type: 'qty', align: 'right', width: 76 },
  { key: 'planned', label: '已计划', type: 'qty', align: 'right', width: 70 },
  { key: 'shipped', label: '已发货', type: 'qty', align: 'right', width: 70 },
  { key: 'status', label: '行状态', type: 'badge', width: 82 },
]

const shippingPlanColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 60 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 204 },
  { key: 'supplier', label: '供应来源', type: 'stack', width: 130 },
  { key: 'qty', label: '发货数量', type: 'qty', align: 'right', width: 70 },
  { key: 'warehouse', label: '发货仓 / 日期', type: 'stack', width: 110 },
  { key: 'order', label: '关联单据', type: 'stack', width: 130 },
  { key: 'status', label: '行状态', type: 'badge', width: 80 },
]

const salesOutboundColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 64 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 212 },
  { key: 'supplier', label: '供应来源', type: 'stack', width: 136 },
  { key: 'batch', label: '批次', type: 'mono', width: 102 },
  { key: 'requested', label: '申请', type: 'qty', align: 'right', width: 60 },
  { key: 'picked', label: '实发', type: 'qty', align: 'right', width: 60 },
  { key: 'diff', label: '差异', type: 'qty', align: 'right', width: 58 },
  { key: 'status', label: '执行状态', type: 'badge', width: 86 },
]

const salesStatusFilters = [
  { value: 'all', label: '全部行' },
  { value: 'pending', label: '待计划 / 待发' },
  { value: 'done', label: '已完成' },
]

function orderSummary(item) {
  return compactLineSummary(item.lines, item)
}

function exportCurrent() {
  if (activeTab.value === 'orders') {
    const rows = filteredRows.value.flatMap((order) => (order.lines?.length ? order.lines : [order]).map((line) => [order.id, order.customerName, productById(line.productId)?.code, productById(line.productId)?.name, line.orderedQty ?? line.qty, line.plannedQty, (line.orderedQty ?? line.qty) - line.plannedQty, order.due, order.status]))
    downloadCsv('销售订单明细.csv', ['销售订单', '客户', '商品编码', '商品名称', '订单数量', '已计划', '待计划', '交付日期', '状态'], rows)
  } else if (activeTab.value === 'plans') {
    const rows = filteredRows.value.flatMap((plan) => (plan.lines?.length ? plan.lines : [plan]).map((line) => [plan.id, plan.salesOrderId, plan.customerName, productById(line.productId)?.code, productById(line.productId)?.name, line.shippedQty ?? line.qty, warehouseById(plan.warehouseId)?.name, plan.shipDate, plan.outboundId]))
    downloadCsv('发货计划明细.csv', ['发货计划', '销售订单', '客户', '商品编码', '商品名称', '发货数量', '仓库', '计划日期', '关联出库单'], rows)
  } else {
    const rows = filteredRows.value.flatMap((order) => order.lines.map((line) => [order.id, order.sourceNo, order.targetName, productById(line.productId)?.code, productById(line.productId)?.name, line.requestedQty, line.pickedQty, warehouseById(order.warehouseId)?.name, order.status]))
    downloadCsv('销售出库跟踪明细.csv', ['出库订单', '销售订单', '客户', '商品编码', '商品名称', '申请数量', '已出库', '仓库', '状态'], rows)
  }
  pc.notify('已导出筛选后的销售报表', 'success')
}

const detailConfig = computed(() => {
  if (!selectedRecord.value) return null
  const { type, item } = selectedRecord.value
  const product = productById(item.productId)
  if (type === 'orders') {
    const lines = item.lines?.length ? item.lines : [{ ...item, id: item.id, lineNo: 10, productId: item.productId, orderedQty: item.qty, plannedQty: item.plannedQty, shippedQty: item.shippedQty }]
    const qty = lines.reduce((sum, line) => sum + Number(line.orderedQty ?? line.qty ?? 0), 0)
    const planned = lines.reduce((sum, line) => sum + Number(line.plannedQty ?? 0), 0)
    const shipped = lines.reduce((sum, line) => sum + Number(line.shippedQty ?? 0), 0)
    return {
      eyebrow: 'ERP SALES ORDER DETAIL', title: item.id, subtitle: `${item.customerName} · ${lines.length} 条商品明细 · ${item.due}`, status: item.status, statusTone: item.status === '已排发货' ? 'success' : 'amber', statusNote: `${item.erpStatus} · 同步 ${item.syncAt}`,
      metrics: [{ label: '商品明细', value: lines.length, unit: '行' }, { label: '订单数量', value: qty, unit: '件' }, { label: '已计划', value: planned, unit: '件' }, { label: '已发货', value: shipped, unit: '件' }],
      mainTitle: '销售订单商品明细', mainSubtitle: `${item.id} · ${lines.length} 条商品行 · 合计 ${qty} 件`,
      lineColumns: salesOrderColumns,
      lineRows: lines.map((line, index) => {
        const ordered = Number(line.orderedQty ?? line.qty ?? 0)
        const shippedQty = Number(line.shippedQty ?? 0)
        const supplier = supplierById(line.supplierId || productById(line.productId)?.supplierId)
        return {
          id: line.id || `${item.id}-${index}`,
          lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
          product: productIdentity(line.productId),
          supplier: { primary: supplier?.name || '默认供应来源', secondary: supplier?.code || '供应来源' },
          ordered: { value: ordered, unit: '件' },
          planned: { value: line.plannedQty ?? 0, unit: '件' },
          shipped: { value: shippedQty, unit: '件' },
          status: shippedQty >= ordered ? { label: '已发货', tone: 'success' } : (line.plannedQty ?? 0) > 0 ? { label: '已排发货', tone: 'blue' } : { label: '待计划', tone: 'amber' },
          group: [shippedQty >= ordered ? 'done' : 'pending', (line.plannedQty ?? 0) <= 0 ? 'unplanned' : ''].filter(Boolean),
        }
      }),
      lineSearchPlaceholder: '搜索行号、商品、编码、规格或供应来源',
      lineFilterOptions: salesStatusFilters,
      fields: [{ label: '销售订单', value: item.id }, { label: '客户', value: item.customerName }, { label: '明细行数', value: `${lines.length} 行` }, { label: '交付日期', value: item.due }],
      relatedTitle: '订单汇总', relatedFields: [{ label: '供应商来源', value: `${new Set(lines.map((line) => line.supplierId || productById(line.productId)?.supplierId).filter(Boolean)).size} 家` }, { label: '来源系统', value: 'ERP' }, { label: '订单状态', value: item.status }],
      timeline: [{ time: item.syncAt, text: `ERP 同步销售订单 ${item.id}，共 ${lines.length} 条商品行`, tone: 'blue' }, ...(planned ? [{ time: '09:26', text: `已排发货 ${planned} 件`, tone: 'green' }] : [])],
    }
  }
  if (type === 'plans') {
    const outbound = platform.outboundOrders.find((row) => row.id === item.outboundId)
    const planLines = item.lines?.length ? item.lines : [{ ...item, id: item.id, productId: item.productId, supplierId: product?.supplierId, plannedQty: item.qty, shippedQty: item.qty }]
    return {
      eyebrow: 'SHIPPING PLAN DETAIL', title: item.id, subtitle: `${item.salesOrderId} · ${item.customerName} · ${planLines.length} 条商品明细`, status: item.status, statusTone: 'success', statusNote: `${item.createdBy} · ${item.createdAt} 发布`,
      metrics: [{ label: '商品明细', value: planLines.length, unit: '行' }, { label: '发货数量', value: item.qty, unit: '件' }, { label: '发货仓库', value: warehouseById(item.warehouseId)?.name }, { label: '出库订单', value: item.outboundId }],
      mainTitle: '发货计划商品明细', mainSubtitle: `${item.id} · ${planLines.length} 条商品行 · 合计 ${item.qty} 件`,
      lineColumns: shippingPlanColumns,
      lineRows: planLines.map((line, index) => {
        const supplier = supplierById(line.supplierId || productById(line.productId)?.supplierId)
        return {
          id: line.id || `${item.id}-${index}`,
          lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
          product: productIdentity(line.productId),
          supplier: { primary: supplier?.name || '默认供应来源', secondary: supplier?.code || '供应来源' },
          qty: { value: line.shippedQty ?? line.qty ?? 0, unit: '件' },
          warehouse: { primary: warehouseById(item.warehouseId)?.name || '—', secondary: item.shipDate },
          order: { primary: item.outboundId || '待生成', secondary: item.salesOrderId },
          status: { label: '已排发货', tone: 'blue' },
          group: 'planned',
        }
      }),
      lineSearchPlaceholder: '搜索商品、编码、规格、批次或供应来源',
      lineFilterOptions: [{ value: 'all', label: '全部行' }, { value: 'planned', label: '已排发货' }],
      fields: [{ label: '发货计划', value: item.id }, { label: '来源销售订单', value: item.salesOrderId }, { label: '客户', value: item.customerName }, { label: '明细行数', value: `${planLines.length} 行` }],
      relatedTitle: '上下游单据', relatedFields: [{ label: '销售订单', value: item.salesOrderId }, { label: '出库订单', value: item.outboundId }, { label: '出库状态', value: outbound?.status || '—' }],
      timeline: [{ time: item.createdAt, text: `发布发货计划 ${item.id}，共 ${planLines.length} 条商品行`, tone: 'green' }, ...(outbound?.timeline || [])],
    }
  }
  const outbound = item
  return {
    eyebrow: 'SALES OUTBOUND TRACKING', title: outbound.id, subtitle: `${outbound.sourceNo} · ${outbound.targetName} · ${product?.name}`, status: outbound.status, statusTone: ORDER_STATUS_TONE[outbound.status] || 'neutral', statusNote: `${outbound.createdAt} 创建 · 发货仓 ${warehouseById(outbound.warehouseId)?.name}`,
    metrics: [{ label: '商品行数', value: outbound.lines.length, unit: '行' }, { label: '申请数量', value: outbound.requestedQty, unit: product?.unit }, { label: '实发数量', value: outbound.pickedQty, unit: product?.unit }, { label: '发货仓库', value: warehouseById(outbound.warehouseId)?.name }],
    mainTitle: '销售出库执行明细', mainSubtitle: `${outbound.lines.length} 条商品行 · 申请合计 ${outbound.requestedQty}`,
    lineColumns: salesOutboundColumns,
    lineRows: outbound.lines.map((line, index) => {
      const diff = Number(line.pickedQty || 0) - Number(line.requestedQty || 0)
      const supplier = supplierById(line.supplierId || productById(line.productId)?.supplierId)
      return {
        id: line.id || `${outbound.id}-${index}`,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(line.productId),
        supplier: { primary: supplier?.name || '默认供应来源', secondary: line.remark || '销售出库' },
        batch: line.batch || '自动批次',
        requested: { value: line.requestedQty, unit: '件' },
        picked: { value: line.pickedQty, unit: '件' },
        diff: { value: diff ? `${diff > 0 ? '+' : ''}${diff}` : '0', unit: '件', tone: differenceTone(diff) },
        status: line.pickedQty >= line.requestedQty ? { label: '已发完', tone: 'success' } : line.pickedQty > 0 ? { label: '部分实发', tone: 'amber' } : { label: '待拣货', tone: 'blue' },
        group: [line.pickedQty >= line.requestedQty ? 'done' : 'pending', diff !== 0 ? 'diff' : ''].filter(Boolean),
      }
    }),
    lineSearchPlaceholder: '搜索商品、编码、规格、批次、供应来源或行备注',
    lineFilterOptions: salesStatusFilters,
    fields: [{ label: '出库订单', value: outbound.id }, { label: '来源销售订单', value: outbound.sourceNo }, { label: '客户', value: outbound.targetName }, { label: '超发策略', value: outbound.allowOverIssue ? '允许留痕' : '不允许' }],
    relatedTitle: '销售跟踪', relatedFields: [{ label: '来源计划', value: outbound.source }, { label: '发货仓库', value: warehouseById(outbound.warehouseId)?.name }, { label: '执行终端', value: '独立 PDA' }],
    timeline: outbound.timeline || [],
  }
})

function defaultShipDate(order) {
  const matched = String(order?.due || '').match(/\d{4}-\d{2}-\d{2}/)
  return matched ? matched[0] : '2026-09-08'
}

function openPlan(order = null) {
  shippingQuery.value = ''
  shippingCustomerFilter.value = 'all'
  shippingWarehouseFilter.value = 'all'
  const firstLine = order || pendingOrders.value[0]
  shippingDefaultDate.value = defaultShipDate(firstLine)
  shippingDefaultWarehouse.value = firstLine?.productId === 'p7' ? 'wh2' : 'wh1'
  shippingDefaultAddress.value = '客户默认收货地址'
  shippingDrafts.value = pendingOrders.value.map((item) => ({
    orderId: item.id,
    selected: order ? item.id === order.id : true,
    qty: Number(item.qty) - Number(item.plannedQty || 0),
    shipDate: defaultShipDate(item),
    warehouseId: item.productId === 'p7' ? 'wh2' : 'wh1',
    address: '客户默认收货地址',
  }))
  shippingPage.value = 1
  shippingWorkspaceOpen.value = true
}

const shippingCustomerOptions = computed(() => [...new Set(pendingOrders.value.map((order) => order.customerName).filter(Boolean))])
const shippingRows = computed(() =>
  pendingOrders.value.map((order, index) => ({
    order,
    index,
    draft: shippingDrafts.value.find((draft) => draft.orderId === order.id),
  })),
)
const filteredShippingRows = computed(() => {
  const keyword = shippingQuery.value.trim().toLowerCase()
  return shippingRows.value.filter(({ order, draft }) => {
    const product = productById(order.productId)
    const haystack = `${order.id} ${order.customerName} ${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${order.due || ''} ${order.status || ''}`.toLowerCase()
    return (
      (!keyword || haystack.includes(keyword)) &&
      (shippingCustomerFilter.value === 'all' || order.customerName === shippingCustomerFilter.value) &&
      (shippingWarehouseFilter.value === 'all' || draft?.warehouseId === shippingWarehouseFilter.value)
    )
  })
})
const {
  page: shippingPage,
  pageSize: shippingPageSize,
  paged: pagedShippingRows,
  total: shippingTotal,
} = usePagination(filteredShippingRows, 10)
const selectedShippingRows = computed(() => shippingRows.value.filter(({ draft }) => draft?.selected))
const selectedShippingQty = computed(() => selectedShippingRows.value.reduce((sum, { draft }) => sum + (Number(draft.qty) || 0), 0))
const selectedShippingCustomers = computed(() => new Set(selectedShippingRows.value.map(({ order }) => order.customerName).filter(Boolean)).size)
const shippingHasErrors = computed(() =>
  selectedShippingRows.value.some(({ order, draft }) => {
    const remaining = Number(order.qty) - Number(order.plannedQty || 0)
    return !Number.isFinite(Number(draft.qty)) || Number(draft.qty) <= 0 || Number(draft.qty) > remaining || !draft.shipDate || !draft.warehouseId || !String(draft.address || '').trim()
  }),
)
const shippingFiltersActive = computed(() => Boolean(shippingQuery.value || shippingCustomerFilter.value !== 'all' || shippingWarehouseFilter.value !== 'all'))

function resetShippingFilters() {
  shippingQuery.value = ''
  shippingCustomerFilter.value = 'all'
  shippingWarehouseFilter.value = 'all'
}
function toggleShippingRow(draft) {
  draft.selected = !draft.selected
}
function toggleShippingPage() {
  const drafts = pagedShippingRows.value.map(({ draft }) => draft).filter(Boolean)
  const allSelected = drafts.length > 0 && drafts.every((draft) => draft.selected)
  drafts.forEach((draft) => {
    draft.selected = !allSelected
  })
}
function selectAllFilteredShippingRows() {
  filteredShippingRows.value.forEach(({ draft }) => {
    if (draft) draft.selected = true
  })
}
function clearShippingSelection() {
  shippingDrafts.value.forEach((draft) => {
    draft.selected = false
  })
}
function applyShippingDefaults() {
  if (!shippingDefaultDate.value || !shippingDefaultWarehouse.value || !shippingDefaultAddress.value.trim()) {
    pc.notify('请先填写默认发货日期、发货仓库和收货地址', 'warning')
    return
  }
  if (!selectedShippingRows.value.length) {
    pc.notify('请先勾选要应用的销售订单行', 'warning')
    return
  }
  selectedShippingRows.value.forEach(({ draft }) => {
    draft.shipDate = shippingDefaultDate.value
    draft.warehouseId = shippingDefaultWarehouse.value
    draft.address = shippingDefaultAddress.value
  })
  pc.notify(`已将发货日期、仓库和收货地址应用到 ${selectedShippingRows.value.length} 条已选行`, 'success')
}
function closeShippingWorkspace() {
  shippingWorkspaceOpen.value = false
  shippingDrafts.value = []
}
function submitPlan() {
  if (!selectedShippingRows.value.length) {
    pc.notify('请至少勾选一条待排发货销售订单行', 'warning')
    return
  }
  if (shippingHasErrors.value) {
    pc.notify('存在无效的发货数量、计划日期、仓库或地址，请先修正', 'danger')
    return
  }
  const customerCount = selectedShippingCustomers.value
  const result = createShippingPlans(
    selectedShippingRows.value.map(({ order, draft }) => ({
      salesOrderId: order.id,
      qty: Number(draft.qty),
      shipDate: draft.shipDate,
      warehouseId: draft.warehouseId,
      address: draft.address.trim(),
    })),
    pc.account.value.displayName,
  )
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(`已发布 ${result.plans.length} 张发货计划，覆盖 ${customerCount} 家客户，生成 ${result.outbounds.length} 张销售出库订单`, 'success')
  closeShippingWorkspace()
  pc.navigate('sales-shipping')
}

watch([shippingQuery, shippingCustomerFilter, shippingWarehouseFilter], () => {
  shippingPage.value = 1
})
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">业务协同 · 内部销售</div>
        <h1>{{ activeTab === 'orders' ? '销售订单' : activeTab === 'plans' ? '发货计划' : '销售出库跟踪' }}</h1>
        <p>销售订单来自 ERP，发货计划发布后生成仓储出库订单；供应商门户不属于内部销售模块。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="exportCurrent"><Download :size="16" />导出当前报表</button>
        <button v-if="pendingOrders.length" class="button primary" @click="openPlan()"><Plus :size="16" />新建发货计划（{{ pendingOrders.length }} 行待排）</button>
      </div>
    </div>

    <section class="panel module-panel">
      <ReportFilterBar :result-count="filteredRows.length" :total="currentRows.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索销售单、来源单、客户、商品、编码、批次或地址" /><button v-if="query" type="button" aria-label="清空销售报表搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="status in statusOptions" :key="status" :value="status">{{ status }}</option></select></label>
        <label class="report-select"><span>{{ activeTab === 'outbound' ? '客户 / 领用' : '客户' }}</span><select v-model="customerFilter"><option value="all">全部客户</option><option v-for="customer in customerOptions" :key="customer" :value="customer">{{ customer }}</option></select></label>
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" /><span>{{ activeTab === 'orders' ? '交付日期' : activeTab === 'plans' ? '计划出库' : '出库日期' }}</span>
          <input v-model="dateFrom" type="date" aria-label="销售日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="销售日期结束" />
        </div>
      </ReportFilterBar>
      <div v-if="activeTab === 'orders'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>ERP 销售订单</th><th>客户</th><th>商品</th><th class="align-right">订单数量</th><th class="align-right">已计划</th><th class="align-right">待计划</th><th>交付日期</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedRecord = { type: 'orders', item: order }">
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>同步 {{ order.syncAt }} · {{ order.erpStatus }}</span></div></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><Building2 :size="16" /></span><div><strong>{{ order.customerName }}</strong><span>客户档案</span></div></div></td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(order).title }}</strong><span>{{ orderSummary(order).meta }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ order.qty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.plannedQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td class="align-right qty-cell" :class="{ 'text-warning': order.qty > order.plannedQty }"><strong>{{ order.qty - order.plannedQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td class="nowrap-cell">{{ order.due }}</td>
              <td><span class="status-pill" :class="order.status === '已排发货' ? 'tone-success' : 'tone-warning'">{{ order.status }}</span></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'orders', item: order }">详情</button><button v-if="order.qty > order.plannedQty" class="button secondary small" @click.stop="openPlan(order)"><Plus :size="14" />创建发货计划</button><span v-else class="muted-inline">计划已生成</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'plans'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>发货计划</th><th>销售订单</th><th>客户</th><th>商品</th><th class="align-right">发货数量</th><th>发货仓</th><th>计划日期</th><th>关联出库订单</th><th>创建人</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="plan in paged" :key="plan.id" class="clickable-row" @click="selectedRecord = { type: 'plans', item: plan }">
              <td><strong>{{ plan.id }}</strong></td>
              <td><span class="inline-code">{{ plan.salesOrderId }}</span></td>
              <td>{{ plan.customerName }}</td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(plan).title }}</strong><span>{{ orderSummary(plan).meta }} · {{ plan.address }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ plan.qty }}</strong><span>{{ productById(plan.productId)?.unit }}</span></td>
              <td>{{ warehouseById(plan.warehouseId)?.name }}</td>
              <td class="nowrap-cell">{{ plan.shipDate }}</td>
              <td><span class="inline-code">{{ plan.outboundId }}</span></td>
              <td><div class="cell-primary"><strong>{{ plan.createdBy }}</strong><span>{{ plan.createdAt }}</span></div></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'plans', item: plan }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>出库订单</th><th>来源</th><th>客户</th><th>商品</th><th class="align-right">申请数量</th><th class="align-right">已出库</th><th>发货仓</th><th>仓储状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedRecord = { type: 'outbound', item: order }">
              <td><strong>{{ order.id }}</strong></td>
              <td><div class="cell-primary"><strong>{{ order.sourceNo }}</strong><span>{{ order.source }}</span></div></td>
              <td>{{ order.targetName }}</td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(order).title }}</strong><span>{{ orderSummary(order).meta }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ order.requestedQty }}</strong><span>{{ order.unit }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.pickedQty }}</strong><span>{{ order.unit }}</span></td>
              <td>{{ warehouseById(order.warehouseId)?.name }}</td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'outbound', item: order }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>其他出库类型，如生产领料、采购退货、报废出库，不在本模块建单，直接在仓储“出库订单”中创建。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRecord = null" />

    <Teleport to="body">
      <div v-if="shippingWorkspaceOpen" class="workspace-picker-backdrop" @click.self="closeShippingWorkspace">
        <section class="workspace-picker shipping-plan-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="返回销售订单" @click="closeShippingWorkspace"><ArrowLeft :size="19" /></button>
              <div><span class="panel-kicker">SHIPPING PLAN WORKBENCH</span><h2>新建销售发货计划</h2><p>从 ERP 待排发货销售订单行中选择本次排程范围，逐行确认发货数量、计划日期、发货仓库和收货地址后统一发布。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="erp-sync-badge"><span></span>ERP 待排数据 · 已同步</span><button class="button secondary small" aria-label="关闭发货计划工作台" @click="closeShippingWorkspace"><X :size="15" />关闭</button></div>
          </header>

          <div class="plan-workspace-body">
            <section class="plan-command-strip">
              <div class="plan-draft-metrics">
                <div><small>已选销售订单行</small><strong>{{ selectedShippingRows.length }} <em>/ {{ pendingOrders.length }} 行</em></strong></div>
                <div><small>覆盖客户</small><strong>{{ selectedShippingCustomers }} <em>家</em></strong></div>
                <div><small>本次发货数量</small><strong>{{ selectedShippingQty }} <em>件</em></strong></div>
                <div><small>将生成</small><strong>{{ selectedShippingRows.length }} <em>张发货计划 + 销售出库单</em></strong></div>
              </div>
              <div class="plan-default-tools shipping-default-tools">
                <div class="plan-default-title"><strong>批量设置已选行</strong><small>不覆盖未勾选行，逐行仍可独立修改</small></div>
                <label><span>默认发货日期</span><input v-model="shippingDefaultDate" type="date" aria-label="默认计划发货日期" /></label>
                <label><span>默认发货仓库</span><select v-model="shippingDefaultWarehouse"><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }} · {{ warehouse.type }}</option></select></label>
                <label><span>默认收货地址</span><input v-model="shippingDefaultAddress" type="text" aria-label="默认收货地址" /></label>
                <button class="button secondary small" @click="applyShippingDefaults">应用到已选 {{ selectedShippingRows.length }} 行</button>
              </div>
            </section>

            <section class="workspace-picker-panel plan-source-panel">
              <ReportFilterBar :result-count="filteredShippingRows.length" :total="pendingOrders.length" :active="shippingFiltersActive" @reset="resetShippingFilters">
                <label class="search-box"><Search :size="16" /><input v-model="shippingQuery" type="search" placeholder="搜索销售订单、客户、商品、编码、规格、交付日期或状态" /><button v-if="shippingQuery" type="button" aria-label="清空待排发货搜索" @click="shippingQuery = ''"><X :size="14" /></button></label>
                <label class="report-select"><span>客户</span><select v-model="shippingCustomerFilter"><option value="all">全部客户</option><option v-for="customer in shippingCustomerOptions" :key="customer" :value="customer">{{ customer }}</option></select></label>
                <label class="report-select"><span>发货仓库</span><select v-model="shippingWarehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
              </ReportFilterBar>
              <div class="plan-selection-bar">
                <span>筛选结果 <strong>{{ filteredShippingRows.length }}</strong> 行，已选 <strong>{{ selectedShippingRows.length }}</strong> 行</span>
                <div><button class="text-button" @click="toggleShippingPage">{{ pagedShippingRows.length && pagedShippingRows.every(({ draft }) => draft?.selected) ? '取消当前页' : '选中当前页' }}</button><button class="text-button" @click="selectAllFilteredShippingRows">全选筛选结果</button><button v-if="selectedShippingRows.length" class="text-button clear" @click="clearShippingSelection">清空已选</button></div>
              </div>

              <div class="workspace-picker-table-wrap plan-table-wrap">
                <table class="order-import-table plan-draft-table shipping-draft-table">
                  <thead><tr><th><input type="checkbox" :checked="pagedShippingRows.length > 0 && pagedShippingRows.every(({ draft }) => draft?.selected)" aria-label="全选当前页发货计划行" @change="toggleShippingPage" /></th><th>销售订单 / 客户</th><th>商品 / 规格</th><th class="align-right">待排发货</th><th class="align-right">本次发货数量</th><th>计划发货日期</th><th>发货仓库</th><th>收货地址</th></tr></thead>
                  <tbody>
                    <tr v-for="{ order, draft } in pagedShippingRows" :key="order.id" :class="{ selected: draft?.selected, 'row-invalid': draft?.selected && (!Number(draft?.qty) || Number(draft?.qty) <= 0 || Number(draft?.qty) > order.qty - order.plannedQty) }" @click="toggleShippingRow(draft)">
                      <td><input type="checkbox" :checked="draft?.selected" :aria-label="`选择发货计划行 ${order.id}`" @click.stop @change="toggleShippingRow(draft)" /></td>
                      <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.customerName }} · ERP 同步 {{ order.syncAt }}</span></div></td>
                      <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><Truck :size="16" /></span><div><strong>{{ productById(order.productId)?.name }}</strong><span>{{ productById(order.productId)?.code }} · {{ productById(order.productId)?.spec }}</span></div></div></td>
                      <td class="align-right qty-cell"><strong>{{ order.qty - order.plannedQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
                      <td class="align-right"><div class="plan-cell-input qty"><input v-model.number="draft.qty" type="number" min="1" :max="order.qty - order.plannedQty" :aria-label="`${productById(order.productId)?.name} 本次发货数量`" @click.stop /><span>{{ productById(order.productId)?.unit }}</span></div></td>
                      <td><input v-model="draft.shipDate" class="plan-cell-control" type="date" :aria-label="`${productById(order.productId)?.name} 计划发货日期`" @click.stop /></td>
                      <td><select v-model="draft.warehouseId" class="plan-cell-control" :aria-label="`${productById(order.productId)?.name} 发货仓库`" @click.stop><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></td>
                      <td><input v-model="draft.address" class="plan-cell-control" type="text" placeholder="收货地址" :aria-label="`${productById(order.productId)?.name} 收货地址`" @click.stop /></td>
                    </tr>
                  </tbody>
                </table>
                <div v-if="!shippingTotal" class="line-table-empty"><Search :size="24" /><strong>没有符合条件的待排发货行</strong><span>调整搜索关键词、客户或仓库条件。</span><button v-if="shippingFiltersActive" class="text-button" @click="resetShippingFilters">清除筛选</button></div>
              </div>
              <TablePager v-model:page="shippingPage" v-model:page-size="shippingPageSize" :total="shippingTotal" />
            </section>
          </div>

          <footer class="workspace-picker-foot import-modal-foot plan-workspace-foot">
            <div><CheckSquare :size="17" /><span>已选 <strong>{{ selectedShippingRows.length }}</strong> 条销售订单行，覆盖 <strong>{{ selectedShippingCustomers }}</strong> 家客户，计划发货数量 <strong>{{ selectedShippingQty }}</strong>；发布后生成对应发货计划和销售出库订单。</span></div>
            <div><button class="button secondary" @click="closeShippingWorkspace">取消</button><button class="button primary" :disabled="!selectedShippingRows.length || shippingHasErrors" @click="submitPlan"><Send :size="16" />发布 {{ selectedShippingRows.length }} 条计划并生成出库订单</button></div>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>
