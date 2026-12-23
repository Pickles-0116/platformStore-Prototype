<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock3,
  Download,
  FileText,
  Info,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  createPurchasePlans,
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
const props = defineProps({ view: { type: String, default: 'purchase-orders' } })
const activeTab = computed(() => ({ 'purchase-orders': 'orders', 'purchase-plans': 'plans', 'purchase-inbound': 'inbound', purchase: 'orders' })[props.view] || 'orders')
const selectedRecord = ref(null)
const planWorkspaceOpen = ref(false)
const planQuery = ref('')
const planSupplierFilter = ref('all')
const planWarehouseFilter = ref('all')
const planDefaultEta = ref('')
const planDefaultWarehouse = ref('wh1')
const planDrafts = ref([])

const pendingLines = computed(() => platform.purchaseOrders.filter((line) => line.qty > line.plannedQty))
const purchaseInbound = computed(() => platform.inboundOrders.filter((order) => order.type === '采购入库'))
const currentRows = computed(() => (activeTab.value === 'orders' ? platform.purchaseOrders : activeTab.value === 'plans' ? platform.purchasePlans : purchaseInbound.value))
const query = ref('')
const statusFilter = ref('all')
const supplierFilter = ref('all')
const warehouseFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const statusOptions = computed(() => {
  if (activeTab.value === 'orders') return ['已计划', '部分计划', '待计划']
  return [...new Set(currentRows.value.map((item) => item.status).filter(Boolean))]
})
function rowStatus(item) {
  if (activeTab.value !== 'orders') return item.status
  if (item.plannedQty >= item.qty) return '已计划'
  return item.plannedQty > 0 ? '部分计划' : '待计划'
}
function rowDate(item) {
  return activeTab.value === 'orders' ? item.due : item.eta
}
function rowHaystack(item) {
  const lines = item.lines?.length ? item.lines : [item]
  return [item.id, item.poNo, item.sourceNo, item.source, item.batch, item.status, item.createdBy, supplierById(item.supplierId)?.name, ...lines.flatMap((line) => [productById(line.productId)?.code, productById(line.productId)?.name, productById(line.productId)?.spec, line.batch, line.remark])]
}
const filteredRows = computed(() =>
  currentRows.value.filter((item) =>
    textMatch(query.value, rowHaystack(item)) &&
    (statusFilter.value === 'all' || rowStatus(item) === statusFilter.value) &&
    (supplierFilter.value === 'all' || item.supplierId === supplierFilter.value || item.lines?.some((line) => line.supplierId === supplierFilter.value)) &&
    (warehouseFilter.value === 'all' || item.warehouseId === warehouseFilter.value) &&
    matchesDateRange(rowDate(item), dateFrom.value, dateTo.value),
  ),
)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || supplierFilter.value !== 'all' || warehouseFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  supplierFilter.value = 'all'
  warehouseFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
watch(activeTab, () => {
  resetFilters()
  page.value = 1
})
watch([query, statusFilter, supplierFilter, warehouseFilter, dateFrom, dateTo], () => {
  page.value = 1
})
const { page, pageSize, paged, total } = usePagination(filteredRows, 5)
function exportCurrent() {
  if (activeTab.value === 'orders') {
    const exportRows = filteredRows.value.flatMap((order) => (order.lines?.length ? order.lines : [order]).map((line) => [order.poNo, line.lineNo, supplierById(line.supplierId)?.name, productById(line.productId)?.code, productById(line.productId)?.name, line.qty, line.plannedQty, line.qty - line.plannedQty, order.due, order.erpStatus]))
    downloadCsv('采购订单明细.csv', ['ERP采购单号', '行号', '供应商', '商品编码', '商品名称', '采购数量', '已计划', '待计划', '到货时间', '状态'], exportRows)
  } else if (activeTab.value === 'plans') {
    const exportRows = filteredRows.value.flatMap((plan) => (plan.lines?.length ? plan.lines : [{ productId: plan.productId, supplierId: plan.supplierId, qty: plan.qty }]).map((line) => [plan.id, plan.poNo, supplierById(line.supplierId || plan.supplierId)?.name, productById(line.productId)?.name, line.plannedQty ?? line.qty, plan.eta, warehouseById(plan.warehouseId)?.name, plan.status]))
    downloadCsv('采购计划明细.csv', ['计划单号', '采购订单', '供应商', '商品名称', '数量', '到货时间', '仓库', '状态'], exportRows)
  } else {
    const exportRows = filteredRows.value.flatMap((order) => order.lines.map((line) => [order.id, supplierById(line.supplierId || order.supplierId)?.name, productById(line.productId)?.name, line.plannedQty, line.receivedQty, line.passedQty, order.eta, order.status]))
    downloadCsv('采购入库跟踪明细.csv', ['入库订单', '供应商', '商品', '计划数量', '实收', '合格', '预计到货', '状态'], exportRows)
  }
  pc.notify(`已导出筛选后的采购报表`, 'success')
}

const purchaseOrderColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 64 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 220 },
  { key: 'supplier', label: '供应商', type: 'stack', width: 138 },
  { key: 'qty', label: '采购数量', type: 'qty', align: 'right', width: 74 },
  { key: 'planned', label: '已计划', type: 'qty', align: 'right', width: 70 },
  { key: 'due', label: '约定到货', type: 'stack', width: 104 },
  { key: 'status', label: '计划状态', type: 'badge', width: 82 },
]

const purchasePlanColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 60 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 216 },
  { key: 'supplier', label: '供应商', type: 'stack', width: 138 },
  { key: 'qty', label: '计划数量', type: 'qty', align: 'right', width: 72 },
  { key: 'batch', label: '批次', type: 'mono', width: 104 },
  { key: 'qc', label: '质检要求', type: 'badge', width: 76 },
  { key: 'eta', label: '预计到货', type: 'stack', width: 100 },
]

const purchaseInboundColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 64 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 212 },
  { key: 'supplier', label: '供应商', type: 'stack', width: 136 },
  { key: 'batch', label: '批次', type: 'mono', width: 102 },
  { key: 'planned', label: '计划', type: 'qty', align: 'right', width: 58 },
  { key: 'received', label: '实收', type: 'qty', align: 'right', width: 58 },
  { key: 'passed', label: '合格', type: 'qty', align: 'right', width: 58 },
  { key: 'exception', label: '执行状态', type: 'badge', width: 86 },
]

const executionFilterOptions = [
  { value: 'all', label: '全部行' },
  { value: 'qc', label: '需检' },
  { value: 'exception', label: '待收 / 不合格' },
]

function orderSummary(item) {
  return compactLineSummary(item.lines, item)
}

function normalizeDateTime(value) {
  const text = String(value || '').replace('T', ' ').trim()
  const matched = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/)
  return matched ? `${matched[1]}T${matched[2]}` : ''
}

function openPlan(line = null) {
  planQuery.value = ''
  planSupplierFilter.value = 'all'
  planWarehouseFilter.value = 'all'
  const firstDraftLine = line || pendingLines.value[0]
  planDefaultEta.value = normalizeDateTime(firstDraftLine?.due || '')
  planDefaultWarehouse.value = firstDraftLine?.warehouseId || 'wh1'
  planDrafts.value = pendingLines.value.map((item) => ({
    lineId: item.id,
    selected: line ? item.id === line.id : true,
    qty: Number(item.qty) - Number(item.plannedQty || 0),
    eta: normalizeDateTime(item.due),
    warehouseId: item.warehouseId || 'wh1',
    batch: '',
  }))
  planPage.value = 1
  planWorkspaceOpen.value = true
}

const planSupplierOptions = computed(() => [...new Set(pendingLines.value.map((line) => line.supplierId).filter(Boolean))])
const planRows = computed(() =>
  pendingLines.value.map((line, index) => ({
    line,
    index,
    draft: planDrafts.value.find((draft) => draft.lineId === line.id),
  })),
)
const filteredPlanRows = computed(() => {
  const keyword = planQuery.value.trim().toLowerCase()
  return planRows.value.filter(({ line }) => {
    const supplier = supplierById(line.supplierId)
    const product = productById(line.productId)
    const haystack = `${line.id} ${line.poNo} ${line.lineNo} ${supplier?.name || ''} ${supplier?.code || ''} ${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${line.due || ''}`.toLowerCase()
    return (
      (!keyword || haystack.includes(keyword)) &&
      (planSupplierFilter.value === 'all' || line.supplierId === planSupplierFilter.value) &&
      (planWarehouseFilter.value === 'all' || line.warehouseId === planWarehouseFilter.value)
    )
  })
})
const {
  page: planPage,
  pageSize: planPageSize,
  paged: pagedPlanRows,
  total: planTotal,
} = usePagination(filteredPlanRows, 10)
const selectedPlanRows = computed(() => planRows.value.filter(({ draft }) => draft?.selected))
const selectedPlanQty = computed(() => selectedPlanRows.value.reduce((sum, { draft }) => sum + (Number(draft.qty) || 0), 0))
const selectedPlanSuppliers = computed(() => new Set(selectedPlanRows.value.map(({ line }) => line.supplierId).filter(Boolean)).size)
const planHasErrors = computed(() =>
  selectedPlanRows.value.some(({ line, draft }) => {
    const remaining = Number(line.qty) - Number(line.plannedQty || 0)
    return !Number.isFinite(Number(draft.qty)) || Number(draft.qty) <= 0 || Number(draft.qty) > remaining || !draft.eta || !draft.warehouseId
  }),
)
const planFiltersActive = computed(() => Boolean(planQuery.value || planSupplierFilter.value !== 'all' || planWarehouseFilter.value !== 'all'))

function resetPlanFilters() {
  planQuery.value = ''
  planSupplierFilter.value = 'all'
  planWarehouseFilter.value = 'all'
}
function togglePlanRow(draft) {
  draft.selected = !draft.selected
}
function togglePlanPage() {
  const drafts = pagedPlanRows.value.map(({ draft }) => draft).filter(Boolean)
  const allSelected = drafts.length > 0 && drafts.every((draft) => draft.selected)
  drafts.forEach((draft) => {
    draft.selected = !allSelected
  })
}
function selectAllFilteredPlanRows() {
  filteredPlanRows.value.forEach(({ draft }) => {
    if (draft) draft.selected = true
  })
}
function clearPlanSelection() {
  planDrafts.value.forEach((draft) => {
    draft.selected = false
  })
}
function applyPlanDefaults() {
  if (!planDefaultEta.value || !planDefaultWarehouse.value) {
    pc.notify('请先选择默认到货时间和收货仓库', 'warning')
    return
  }
  if (!selectedPlanRows.value.length) {
    pc.notify('请先勾选要应用的 ERP 待计划行', 'warning')
    return
  }
  selectedPlanRows.value.forEach(({ draft }) => {
    draft.eta = planDefaultEta.value
    draft.warehouseId = planDefaultWarehouse.value
  })
  pc.notify(`已将到货时间和收货仓库应用到 ${selectedPlanRows.value.length} 条已选商品行`, 'success')
}
function closePlanWorkspace() {
  planWorkspaceOpen.value = false
  planDrafts.value = []
}
function submitPlan() {
  if (!selectedPlanRows.value.length) {
    pc.notify('请至少勾选一条 ERP 待计划商品行', 'warning')
    return
  }
  if (planHasErrors.value) {
    pc.notify('存在无效的计划数量、到货时间或收货仓库，请先修正', 'danger')
    return
  }
  const supplierCount = selectedPlanSuppliers.value
  const result = createPurchasePlans(
    selectedPlanRows.value.map(({ line, draft }) => ({
      lineId: line.id,
      qty: Number(draft.qty),
      eta: draft.eta.replace('T', ' '),
      warehouseId: draft.warehouseId,
      batch: draft.batch.trim(),
    })),
    pc.account.value.displayName,
  )
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(`已发布 ${result.plans.length} 张采购计划，覆盖 ${supplierCount} 家供应商，生成 ${result.salesOrders.length} 张供应商销售订单和 ${result.inbounds.length} 张入库订单`, 'success')
  closePlanWorkspace()
  pc.navigate('purchase-plans')
}

watch([planQuery, planSupplierFilter, planWarehouseFilter], () => {
  planPage.value = 1
})

function supplierSalesForPlan(planId) {
  return platform.supplierSalesOrders.find((item) => item.planId === planId)
}

const detailConfig = computed(() => {
  if (!selectedRecord.value) return null
  const { type, item } = selectedRecord.value
  const supplier = supplierById(item.supplierId)
  const product = productById(item.productId)
  if (type === 'orders') {
    const lines = item.lines?.length
      ? item.lines
      : [{ ...item, id: item.id, lineNo: item.lineNo, productId: item.productId, supplierId: item.supplierId, qty: item.qty, plannedQty: item.plannedQty }]
    const qty = lines.reduce((sum, line) => sum + Number(line.qty || 0), 0)
    const planned = lines.reduce((sum, line) => sum + Number(line.plannedQty || 0), 0)
    return {
      eyebrow: 'ERP PURCHASE ORDER DETAIL', title: item.poNo, subtitle: `${lines.length} 条商品明细 · ${new Set(lines.map((line) => line.supplierId).filter(Boolean)).size || 1} 家供应商 · ${lines.length > 1 ? '多供应商集采订单' : product?.name}`, status: planned >= qty ? '已全部计划' : planned > 0 ? '部分计划' : '待计划', statusTone: planned >= qty ? 'success' : planned > 0 ? 'blue' : 'amber', statusNote: `ERP ${item.erpStatus} · 同步 ${item.syncAt}`,
      metrics: [{ label: '商品明细', value: lines.length, unit: '行' }, { label: '采购数量', value: qty, unit: '件' }, { label: '已计划', value: planned, unit: '件' }, { label: '待计划', value: qty - planned, unit: '件' }],
      mainTitle: 'ERP 采购订单明细', mainSubtitle: `${item.poNo} · ${lines.length} 条商品行 · 多供应商`,
      lineColumns: purchaseOrderColumns,
      lineRows: lines.map((line, index) => ({
        id: line.id || `${item.id}-${index}`,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(line.productId),
        supplier: { primary: supplierById(line.supplierId)?.name || '未指定供应商', secondary: supplierById(line.supplierId)?.code || '—' },
        qty: { value: line.qty, unit: '件' },
        planned: { value: line.plannedQty ?? 0, unit: '件' },
        due: { primary: String(line.due || item.due || '').replace(/^\d{4}-/, ''), secondary: warehouseById(item.warehouseId)?.name || '—' },
        status: line.plannedQty >= line.qty ? { label: '已计划', tone: 'success' } : line.plannedQty > 0 ? { label: '部分计划', tone: 'blue' } : { label: '待计划', tone: 'amber' },
        group: line.plannedQty < line.qty ? 'pending' : 'planned',
      })),
      lineSearchPlaceholder: '搜索 ERP 行号、商品、编码、规格、批次或供应商',
      lineFilterOptions: [{ value: 'all', label: '全部行' }, { value: 'pending', label: '待计划' }, { value: 'planned', label: '已计划' }],
      fields: [{ label: 'ERP 单号', value: item.poNo }, { label: '明细行数', value: `${lines.length} 行` }, { label: '供应商覆盖', value: `${new Set(lines.map((line) => line.supplierId).filter(Boolean)).size || 1} 家` }, { label: 'ERP 状态', value: item.erpStatus }],
      relatedTitle: '订单汇总', relatedFields: [{ label: '来源系统', value: 'ERP' }, { label: '计划进度', value: `${planned} / ${qty}` }, { label: '收货仓库', value: warehouseById(item.warehouseId)?.name }],
      timeline: [{ time: item.syncAt, text: `ERP 同步采购订单 ${item.poNo}，共 ${lines.length} 条商品行`, tone: 'blue' }, ...(planned ? [{ time: '09:12', text: `已发布采购计划 ${planned} 件`, tone: 'green' }] : [])],
    }
  }
  if (type === 'plans') {
    const sales = platform.supplierSalesOrders.find((row) => row.planId === item.id)
    const inbound = platform.inboundOrders.find((row) => row.linkedSalesOrderId === sales?.id || row.source.includes(item.id))
    const planLines = item.lines?.length ? item.lines : [{ ...item, id: item.id, productId: item.productId, supplierId: item.supplierId, plannedQty: item.qty }]
    return {
      eyebrow: 'PURCHASE PLAN DETAIL', title: item.id, subtitle: `${item.poNo} · ${planLines.length} 条商品明细 · ${supplier?.name || '多供应商'}`, status: item.status, statusTone: 'success', statusNote: `${item.createdBy} · ${item.publishedAt} 发布`,
      metrics: [{ label: '商品明细', value: planLines.length, unit: '行' }, { label: '计划数量', value: item.qty, unit: '件' }, { label: '供应商覆盖', value: new Set(planLines.map((line) => line.supplierId).filter(Boolean)).size || 1, unit: '家' }, { label: '到货仓库', value: warehouseById(item.warehouseId)?.name }],
      mainTitle: '采购计划商品明细', mainSubtitle: `${item.id} · ${planLines.length} 条商品行 · 合计 ${item.qty} 件`,
      lineColumns: purchasePlanColumns,
      lineRows: planLines.map((line, index) => ({
        id: line.id || `${item.id}-${index}`,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(line.productId),
        supplier: { primary: supplierById(line.supplierId || item.supplierId)?.name || supplier?.name || '多供应商', secondary: line.remark || '采购计划分配' },
        qty: { value: line.plannedQty ?? line.qty, unit: '件' },
        batch: line.batch,
        qc: line.qcRequired ? { label: '需检', tone: 'amber' } : { label: '免检', tone: 'neutral' },
        eta: { primary: line.eta || item.eta, secondary: warehouseById(item.warehouseId)?.name || '—' },
        group: line.qcRequired ? 'qc' : 'free',
      })),
      lineSearchPlaceholder: '搜索商品、编码、规格、批次、供应商或行备注',
      lineFilterOptions: [{ value: 'all', label: '全部行' }, { value: 'qc', label: '需检' }, { value: 'free', label: '免检' }],
      fields: [{ label: '采购计划', value: item.id }, { label: '来源采购订单', value: item.poNo }, { label: '明细行数', value: `${planLines.length} 行` }, { label: '发布人 / 时间', value: `${item.createdBy} · ${item.publishedAt}` }],
      relatedTitle: '上下游单据', relatedFields: [{ label: '供应商订单', value: sales?.id || '内部集采计划' }, { label: '入库订单', value: inbound?.id || '—' }, { label: '来源系统', value: 'ERP 采购订单 + 平台采购计划' }],
      timeline: [{ time: item.publishedAt, text: `发布采购计划 ${item.id}，共 ${planLines.length} 条商品行`, tone: 'green' }, ...(inbound ? [{ time: inbound.createdAt, text: `生成采购入库订单 ${inbound.id}`, tone: 'teal' }] : [])],
    }
  }
  const inbound = item
  return {
    eyebrow: 'PURCHASE INBOUND TRACKING', title: inbound.id, subtitle: `${inbound.sourceNo} · ${supplier?.name} · ${product?.name}`, status: inbound.status, statusTone: ORDER_STATUS_TONE[inbound.status] || 'neutral', statusNote: `预计到货 ${inbound.eta}`,
    metrics: [{ label: '计划数量', value: inbound.plannedQty, unit: product?.unit }, { label: '实收', value: inbound.receivedQty, unit: product?.unit }, { label: '合格', value: inbound.passedQty, unit: product?.unit }, { label: '上架', value: inbound.placedQty, unit: product?.unit }],
    mainTitle: '采购入库执行明细', mainSubtitle: `${inbound.lines.length} 条商品行 · ${inbound.plannedQty} ${product?.unit}`,
    lineColumns: purchaseInboundColumns,
    lineRows: inbound.lines.map((line, index) => ({
      id: line.id || `${inbound.id}-${index}`,
      lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
      product: productIdentity(line.productId),
      supplier: { primary: supplierById(line.supplierId || inbound.supplierId)?.name || '—', secondary: line.remark || orderSummary(inbound).meta },
      batch: line.batch,
      planned: { value: line.plannedQty, unit: '件' },
      received: { value: line.receivedQty, unit: '件' },
      passed: { value: line.passedQty, unit: '件' },
      exception: line.rejectedQty > 0 ? { label: `不合格 ${line.rejectedQty}`, tone: 'red' } : line.receivedQty < line.plannedQty ? { label: '待收', tone: 'amber' } : line.placedQty < line.passedQty ? { label: '待上架', tone: 'blue' } : { label: '已完成', tone: 'success' },
      group: [line.qcRequired ? 'qc' : '', line.rejectedQty > 0 || line.receivedQty < line.plannedQty ? 'exception' : ''].filter(Boolean),
    })),
    lineSearchPlaceholder: '搜索商品、编码、规格、批次、供应商或行备注',
    lineFilterOptions: executionFilterOptions,
    fields: [{ label: '入库订单', value: inbound.id }, { label: '来源单据', value: inbound.sourceNo }, { label: '供应商', value: supplier?.name }, { label: '仓库', value: warehouseById(inbound.warehouseId)?.name }],
    relatedTitle: '采购跟踪', relatedFields: [{ label: '供应商打标', value: inbound.linkedSupplierOutboundId || '—' }, { label: '预计到货', value: inbound.eta }, { label: '执行说明', value: '供应商打印与发货推进状态，PDA 完成实收、质检和上架' }],
    timeline: inbound.timeline || [],
  }
})

function shortStatus(status) {
  return status.replace('待供应商接单', '待供应商接单').replace('已打标待发货', '已打标待发货')
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">业务协同 · 数据来源 ERP</div>
        <h1>{{ activeTab === 'orders' ? '采购订单' : activeTab === 'plans' ? '采购计划' : '采购入库跟踪' }}</h1>
        <p>采购订单来自 ERP；采购计划发布后才对指定供应商开放销售订单，并同步生成采购入库订单。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="exportCurrent"><Download :size="16" />导出当前报表</button>
        <button v-if="pendingLines.length" class="button primary" @click="openPlan()"><Plus :size="16" />新建采购计划（{{ pendingLines.length }} 行待计划）</button>
      </div>
    </div>

    <section class="panel module-panel">
      <ReportFilterBar :result-count="filteredRows.length" :total="currentRows.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索单号、来源单、商品、编码、批次、供应商或制单人" /><button v-if="query" type="button" aria-label="清空采购报表搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="status in statusOptions" :key="status" :value="status">{{ status }}</option></select></label>
        <label class="report-select"><span>供应商</span><select v-model="supplierFilter"><option value="all">全部供应商</option><option v-for="supplier in platform.suppliers" :key="supplier.id" :value="supplier.id">{{ supplier.name }}</option></select></label>
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" /><span>{{ activeTab === 'orders' ? '约定到货' : '计划到货' }}</span>
          <input v-model="dateFrom" type="date" aria-label="采购日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="采购日期结束" />
        </div>
      </ReportFilterBar>
      <div v-if="activeTab === 'orders'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>ERP 采购订单 / 行</th><th>供应商</th><th>商品</th><th class="align-right">采购数量</th><th class="align-right">已计划</th><th class="align-right">待计划</th><th>约定到货</th><th>ERP 状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="line in paged" :key="line.id" class="clickable-row" @click="selectedRecord = { type: 'orders', item: line }">
              <td><div class="cell-primary"><strong>{{ line.poNo }}</strong><span>行 {{ line.lineNo }} · {{ line.id }}</span></div></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-amber"><Building2 :size="16" /></span><div><strong>{{ supplierById(line.supplierId)?.name }}</strong><span>{{ supplierById(line.supplierId)?.code }}</span></div></div></td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(line).title }}</strong><span>{{ orderSummary(line).meta }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ line.qty }}</strong><span>{{ line.unit }}</span></td>
              <td class="align-right qty-cell"><strong>{{ line.plannedQty }}</strong><span>{{ line.unit }}</span></td>
              <td class="align-right qty-cell" :class="{ 'text-warning': line.qty > line.plannedQty }"><strong>{{ line.qty - line.plannedQty }}</strong><span>{{ line.unit }}</span></td>
              <td><div class="cell-primary"><strong>{{ line.due }}</strong><span>{{ warehouseById(line.warehouseId)?.name }}</span></div></td>
              <td><span class="status-pill" :class="line.plannedQty >= line.qty ? 'tone-success' : line.plannedQty > 0 ? 'tone-blue' : 'tone-amber'">{{ line.plannedQty >= line.qty ? '已全部计划' : line.plannedQty > 0 ? '部分计划' : '待计划' }}</span><small class="cell-sub">{{ line.erpStatus }} · 同步 {{ line.syncAt }}</small></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'orders', item: line }">详情</button><button v-if="line.qty > line.plannedQty" class="button secondary small" @click.stop="openPlan(line)"><Plus :size="14" />创建计划</button><button v-else class="text-button" @click.stop="pc.navigate('purchase-plans')">查看计划<ArrowRight :size="14" /></button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'plans'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>采购计划</th><th>来源采购订单</th><th>供应商</th><th>物料</th><th class="align-right">计划数量</th><th>预计到货</th><th>收货仓库</th><th>供应商销售订单</th><th>发布人 / 时间</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="plan in paged" :key="plan.id" class="clickable-row" @click="selectedRecord = { type: 'plans', item: plan }">
              <td><div class="cell-primary"><strong>{{ plan.id }}</strong><span>批次 {{ plan.batch }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ plan.poNo }}</strong><span>{{ plan.poLineId }}</span></div></td>
              <td>{{ supplierById(plan.supplierId)?.name }}</td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(plan).title }}</strong><span>{{ orderSummary(plan).meta }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ plan.qty }}</strong><span>{{ productById(plan.productId)?.unit }}</span></td>
              <td>{{ plan.eta }}</td>
              <td>{{ warehouseById(plan.warehouseId)?.name }}</td>
              <td><template v-if="supplierSalesForPlan(plan.id)"><strong class="inline-code">{{ supplierSalesForPlan(plan.id).id }}</strong><span class="status-pill ml-6" :class="`tone-${ORDER_STATUS_TONE[supplierSalesForPlan(plan.id).status] || 'neutral'}`">{{ supplierSalesForPlan(plan.id).status }}</span></template></td>
              <td><div class="cell-primary"><strong>{{ plan.createdBy }}</strong><span>{{ plan.publishedAt }}</span></div></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'plans', item: plan }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>入库订单</th><th>供应商</th><th>物料</th><th class="align-right">计划数量</th><th class="align-right">实收</th><th class="align-right">合格</th><th>预计到货</th><th>采购视角状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedRecord = { type: 'inbound', item: order }">
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.source }}</span></div></td>
              <td>{{ supplierById(order.supplierId)?.name || '—' }}</td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(order).title }}</strong><span>{{ orderSummary(order).meta }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ order.plannedQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.receivedQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.passedQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td>{{ order.eta }}</td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ shortStatus(order.status) }}</span></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'inbound', item: order }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>供应商只能看到本供应商且已发布采购计划的订单；未计划数量不会出现在供应商端。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRecord = null" />

    <Teleport to="body">
      <div v-if="planWorkspaceOpen" class="workspace-picker-backdrop" @click.self="closePlanWorkspace">
        <section class="workspace-picker plan-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="返回采购订单" @click="closePlanWorkspace"><ArrowLeft :size="19" /></button>
              <div><span class="panel-kicker">PURCHASE PLAN WORKBENCH</span><h2>新建采购计划</h2><p>从 ERP 待计划行中勾选本次要下达的商品行，逐行确认计划数量、到货时间、收货仓库和供应商批次后统一发布。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="erp-sync-badge"><span></span>ERP 待计划数据 · 已同步</span><button class="button secondary small" aria-label="关闭采购计划工作台" @click="closePlanWorkspace"><X :size="15" />关闭</button></div>
          </header>

          <div class="plan-workspace-body">
            <section class="plan-command-strip">
              <div class="plan-draft-metrics">
                <div><small>已选 ERP 行</small><strong>{{ selectedPlanRows.length }} <em>/ {{ pendingLines.length }} 行</em></strong></div>
                <div><small>覆盖供应商</small><strong>{{ selectedPlanSuppliers }} <em>家</em></strong></div>
                <div><small>本次计划数量</small><strong>{{ selectedPlanQty }} <em>件</em></strong></div>
                <div><small>将生成</small><strong>{{ selectedPlanRows.length }} <em>张计划 + 供应商订单 + 入库单</em></strong></div>
              </div>
              <div class="plan-default-tools">
                <div class="plan-default-title"><strong>批量设置已选行</strong><small>不覆盖未勾选行，逐行仍可独立修改</small></div>
                <label><span>默认到货时间</span><input v-model="planDefaultEta" type="datetime-local" aria-label="默认计划到货时间" /></label>
                <label><span>默认收货仓库</span><select v-model="planDefaultWarehouse"><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }} · {{ warehouse.type }}</option></select></label>
                <button class="button secondary small" @click="applyPlanDefaults">应用到已选 {{ selectedPlanRows.length }} 行</button>
              </div>
            </section>

            <section class="workspace-picker-panel plan-source-panel">
              <ReportFilterBar :result-count="filteredPlanRows.length" :total="pendingLines.length" :active="planFiltersActive" @reset="resetPlanFilters">
                <label class="search-box"><Search :size="16" /><input v-model="planQuery" type="search" placeholder="搜索采购单号、行号、商品、编码、规格、供应商或承诺到货时间" /><button v-if="planQuery" type="button" aria-label="清空待计划行搜索" @click="planQuery = ''"><X :size="14" /></button></label>
                <label class="report-select"><span>供应商</span><select v-model="planSupplierFilter"><option value="all">全部供应商</option><option v-for="supplierId in planSupplierOptions" :key="supplierId" :value="supplierId">{{ supplierById(supplierId)?.name }}</option></select></label>
                <label class="report-select"><span>收货仓库</span><select v-model="planWarehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
              </ReportFilterBar>
              <div class="plan-selection-bar">
                <span>筛选结果 <strong>{{ filteredPlanRows.length }}</strong> 行，已选 <strong>{{ selectedPlanRows.length }}</strong> 行</span>
                <div><button class="text-button" @click="togglePlanPage">{{ pagedPlanRows.length && pagedPlanRows.every(({ draft }) => draft?.selected) ? '取消当前页' : '选中当前页' }}</button><button class="text-button" @click="selectAllFilteredPlanRows">全选筛选结果</button><button v-if="selectedPlanRows.length" class="text-button clear" @click="clearPlanSelection">清空已选</button></div>
              </div>

              <div class="workspace-picker-table-wrap plan-table-wrap">
                <table class="order-import-table plan-draft-table">
                  <thead>
                    <tr><th><input type="checkbox" :checked="pagedPlanRows.length > 0 && pagedPlanRows.every(({ draft }) => draft?.selected)" aria-label="全选当前页计划行" @change="togglePlanPage" /></th><th>ERP 来源行</th><th>商品 / 规格</th><th>供应商</th><th class="align-right">待计划</th><th class="align-right">本次计划数量</th><th>计划到货时间</th><th>收货仓库</th><th>供应商批次参考</th></tr>
                  </thead>
                  <tbody>
                    <tr v-for="{ line, draft } in pagedPlanRows" :key="line.id" :class="{ selected: draft?.selected, 'row-invalid': draft?.selected && (!Number(draft?.qty) || Number(draft?.qty) <= 0 || Number(draft?.qty) > line.qty - line.plannedQty) }" @click="togglePlanRow(draft)">
                      <td><input type="checkbox" :checked="draft?.selected" :aria-label="`选择计划行 ${line.id}`" @click.stop @change="togglePlanRow(draft)" /></td>
                      <td><div class="cell-primary"><strong>{{ line.poNo }}</strong><span>行 {{ line.lineNo }} · {{ line.id }} · 同步 {{ line.syncAt }}</span></div></td>
                      <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><FileText :size="16" /></span><div><strong>{{ productById(line.productId)?.name }}</strong><span>{{ productById(line.productId)?.code }} · {{ productById(line.productId)?.spec }}</span></div></div></td>
                      <td><div class="cell-primary"><strong>{{ supplierById(line.supplierId)?.name }}</strong><span>{{ supplierById(line.supplierId)?.code }}</span></div></td>
                      <td class="align-right qty-cell"><strong>{{ line.qty - line.plannedQty }}</strong><span>{{ line.unit }}</span></td>
                      <td class="align-right"><div class="plan-cell-input qty"><input v-model.number="draft.qty" type="number" min="1" :max="line.qty - line.plannedQty" :aria-label="`${productById(line.productId)?.name} 本次计划数量`" @click.stop /><span>{{ line.unit }}</span></div></td>
                      <td><input v-model="draft.eta" class="plan-cell-control" type="datetime-local" :aria-label="`${productById(line.productId)?.name} 计划到货时间`" @click.stop /></td>
                      <td><select v-model="draft.warehouseId" class="plan-cell-control" :aria-label="`${productById(line.productId)?.name} 收货仓库`" @click.stop><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></td>
                      <td><input v-model="draft.batch" class="plan-cell-control" type="text" :placeholder="`自动生成批次`" :aria-label="`${productById(line.productId)?.name} 供应商批次`" @click.stop /></td>
                    </tr>
                  </tbody>
                </table>
                <div v-if="!planTotal" class="line-table-empty"><Search :size="24" /><strong>没有符合条件的待计划行</strong><span>调整搜索关键词或供应商、仓库条件。</span><button v-if="planFiltersActive" class="text-button" @click="resetPlanFilters">清除筛选</button></div>
              </div>
              <TablePager v-model:page="planPage" v-model:page-size="planPageSize" :total="planTotal" />
            </section>
          </div>

          <footer class="workspace-picker-foot import-modal-foot plan-workspace-foot">
            <div><CheckSquare :size="17" /><span>已选 <strong>{{ selectedPlanRows.length }}</strong> 条 ERP 行，覆盖 <strong>{{ selectedPlanSuppliers }}</strong> 家供应商，计划数量 <strong>{{ selectedPlanQty }}</strong>；发布后生成对应供应商销售订单与采购入库订单。</span></div>
            <div><button class="button secondary" @click="closePlanWorkspace">取消</button><button class="button primary" :disabled="!selectedPlanRows.length || planHasErrors" @click="submitPlan"><Send :size="16" />发布 {{ selectedPlanRows.length }} 条计划并通知供应商</button></div>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>
