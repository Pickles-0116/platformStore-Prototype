<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowUpFromLine,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Boxes,
  Download,
  FilePlus2,
  FileText,
  Info,
  PackageCheck,
  Plus,
  Printer,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-vue-next'
import OrderImportModal from '../components/OrderImportModal.vue'
import ProductBatchModal from '../components/ProductBatchModal.vue'
import CsvImportModal from '../components/CsvImportModal.vue'
import TablePager from '../components/TablePager.vue'
import LabelPrintModal from '../components/LabelPrintModal.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { compactLineSummary, differenceTone, productIdentity } from '../../shared/orderPresentation'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'
import {
  ORDER_STATUS_TONE,
  createDirectOutbound,
  createMergedTransportTask,
  deleteOutboundOrder,
  inventoryAvailable,
  platform,
  productById,
  recordLabelPrint,
  supplierById,
  warehouseById,
  updateOutboundOrder,
} from '../../shared/platformStore'

const pc = inject('pc')
const query = ref('')
const mergeOpen = ref(false)
const mergeSelectedIds = ref([])
const mergeForm = reactive({ fromLabel: '一号仓 / C区 / C区-01', toLabel: '装配一线交接点', priority: 'high' })
const filter = ref('all')
const typeFilter = ref('all')
const warehouseFilter = ref('all')
const dateField = ref('created')
const dateFrom = ref('')
const dateTo = ref('')
const selectedId = ref('')
const editorOpen = ref(false)
const editingId = ref('')
const labelPrintOpen = ref(false)
const orderImportOpen = ref(false)
const batchProductOpen = ref(false)
const csvImportOpen = ref(false)
const pickerLineKey = ref(null)
const productSearch = ref('')
let lineKey = 0

const sourceDocs = {
  生产领料: [
    { id: 'MO-260907-03', target: '装配一线', warehouseId: 'wh1', label: 'MO-260907-03 · 电机端盖 · 装配一线', lines: [{ productId: 'p3', requestedQty: 120, remark: '装配领用' }, { productId: 'p4', requestedQty: 80, remark: '配套领用' }] },
    { id: 'MO-260907-04', target: '装配二线', warehouseId: 'wh1', label: 'MO-260907-04 · 减速机安装座 · 装配二线', lines: [{ productId: 'p5', requestedQty: 240, remark: '装配领用' }] },
  ],
  采购退货出库: [
    { id: 'RT-260907-002', target: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-002 · 华锐精密制造 · 退货 20 件', lines: [{ productId: 'p1', requestedQty: 20, remark: '尺寸复检不合格退货' }] },
  ],
  报废出库: [
    { id: 'BF-260907-001', target: '质量部 · 报废处理', warehouseId: 'wh1', label: 'BF-260907-001 · 质量异常报废 · 骨架油封 18 件', lines: [{ productId: 'p6', requestedQty: 18, remark: '质检不合格，审批报废' }] },
  ],
  其他出库: [{ id: '', target: '', warehouseId: 'wh1', label: '无来源单据 · 直接创建', lines: [] }],
}

sourceDocs.生产领料.push(
  { id: 'MO-260907-06', target: '装配一线', warehouseId: 'wh1', label: 'MO-260907-06 · 电机端盖 · 装配一线 · 3 条领料', lines: [{ productId: 'p3', requestedQty: 100, remark: '轴承装配' }, { productId: 'p5', requestedQty: 160, remark: '端盖紧固' }, { productId: 'p6', requestedQty: 80, remark: '密封装配' }] },
  { id: 'MO-260907-09', target: '装配二线', warehouseId: 'wh1', label: 'MO-260907-09 · 减速机安装座 · 装配二线 · 2 条领料', lines: [{ productId: 'p3', requestedQty: 80, remark: '轴承压装' }, { productId: 'p4', requestedQty: 64, remark: '减振配套' }] },
  { id: 'MO-260907-12', target: '机加一线', warehouseId: 'wh1', label: 'MO-260907-12 · 输出轴套 · 机加一线 · 2 条领料', lines: [{ productId: 'p5', requestedQty: 120, remark: '工装紧固' }, { productId: 'p2', requestedQty: 24, remark: '夹具定位' }] },
  { id: 'MO-260907-15', target: '装配一线', warehouseId: 'wh1', label: 'MO-260907-15 · 齿轮组件 · 装配一线 · 2 条领料', lines: [{ productId: 'p3', requestedQty: 60, remark: '齿轮轴支撑' }, { productId: 'p4', requestedQty: 40, remark: '减振垫配套' }] },
)
sourceDocs.采购退货出库.push(
  { id: 'RT-260907-006', target: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-006 · 华锐精密制造 · 退货 10 件', lines: [{ productId: 'p2', requestedQty: 10, remark: '尺寸超差退货' }] },
  { id: 'RT-260907-007', target: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-007 · 华锐精密制造 · 退货 36 件', lines: [{ productId: 'p5', requestedQty: 24, remark: '螺纹通规不合格' }, { productId: 'p4', requestedQty: 12, remark: '硬度不合格' }] },
  { id: 'RT-260907-008', target: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-008 · 华锐精密制造 · 退货 5 件', lines: [{ productId: 'p1', requestedQty: 5, remark: '外观裂纹退货' }] },
  { id: 'RT-260907-009', target: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-009 · 华锐精密制造 · 退货 12 件', lines: [{ productId: 'p3', requestedQty: 12, remark: '包装破损退货' }] },
)
sourceDocs.报废出库.push(
  { id: 'BF-260907-003', target: '质量部 · 报废处理', warehouseId: 'wh1', label: 'BF-260907-003 · 质量异常报废 · 压铸毛坯 16 件', lines: [{ productId: 'p7', requestedQty: 16, remark: '气孔超标报废' }] },
  { id: 'BF-260907-004', target: '质量部 · 报废处理', warehouseId: 'wh1', label: 'BF-260907-004 · 质量异常报废 · 轴承 22 件', lines: [{ productId: 'p3', requestedQty: 22, remark: '游隙超差报废' }] },
  { id: 'BF-260907-005', target: '质量部 · 报废处理', warehouseId: 'wh1', label: 'BF-260907-005 · 质量异常报废 · 铝支架 9 件', lines: [{ productId: 'p2', requestedQty: 9, remark: '氧化层脱落报废' }] },
  { id: 'BF-260907-006', target: '质量部 · 报废处理', warehouseId: 'wh1', label: 'BF-260907-006 · 质量异常报废 · 隔振垫 30 件', lines: [{ productId: 'p4', requestedQty: 30, remark: '老化开裂报废' }] },
)
sourceDocs.其他出库.push(
  { id: 'ERP-OO-260907-001', target: '研发试制中心', warehouseId: 'wh1', label: 'ERP-OO-260907-001 · 研发试制中心 · 试制领用', lines: [{ productId: 'p3', requestedQty: 20, remark: '新品试制领用' }, { productId: 'p4', requestedQty: 12, remark: '新品试制领用' }] },
  { id: 'ERP-OO-260907-002', target: '设备动力部', warehouseId: 'wh1', label: 'ERP-OO-260907-002 · 设备动力部 · 维修领用', lines: [{ productId: 'p5', requestedQty: 48, remark: '设备检修领用' }, { productId: 'p2', requestedQty: 6, remark: '防护罩维修' }] },
  { id: 'ERP-OO-260907-003', target: '品质管理部', warehouseId: 'wh1', label: 'ERP-OO-260907-003 · 品质管理部 · 检测采样', lines: [{ productId: 'p4', requestedQty: 10, remark: '来料抽检' }, { productId: 'p6', requestedQty: 8, remark: '性能试验' }] },
  { id: 'ERP-OO-260907-004', target: '行政部 · 展会样品', warehouseId: 'wh1', label: 'ERP-OO-260907-004 · 行政部 · 展会样品', lines: [{ productId: 'p1', requestedQty: 4, remark: '展会展示样品' }, { productId: 'p2', requestedQty: 4, remark: '展会展示样品' }] },
)

const editor = reactive({
  type: '生产领料',
  warehouseId: 'wh1',
  shipDate: '2026-09-07',
  sourceDocId: 'MO-260907-03',
  targetName: '装配一线',
  remark: '',
  transportDestinationLabel: '本仓 / 出库复核站 / 出库交接点',
  createTransportTask: true,
  lines: [],
})

const editorLineQuery = ref('')
const editorLineFilter = ref('all')
const bulkQty = ref('')

const types = Object.keys(sourceDocs)
const nextOrderNo = computed(() => `CK-260907-${String(platform.counters.warehouseOutbound).padStart(3, '0')}`)
const currentDocs = computed(() => sourceDocs[editor.type] || [])
const orderImportOrders = computed(() =>
  currentDocs.value
    .filter((doc) => doc.id)
    .map((doc, index) => ({
      ...doc,
      type: editor.type,
      party: doc.target,
      warehouseName: warehouseById(doc.warehouseId)?.name,
      date: `2026-09-0${7 - (index % 2)}`,
      status: '已审核',
      erpDocType: editor.type === '生产领料' ? 'ERP 生产订单用料计划' : editor.type === '采购退货出库' ? 'ERP 采购退货单' : editor.type === '报废出库' ? 'ERP 报废申请单' : 'ERP 其他出库申请',
    })),
)
const outboundCsvColumns = [
  { key: 'code', label: '商品编码', required: true },
  { key: 'qty', label: '申请数量', required: true },
  { key: 'batch', label: '批次策略', required: false },
  { key: 'remark', label: '行备注', required: false },
]
const outboundCsvSample = [
  ['MAT-BRG-6205', '120', '', 'ERP 生产领料'],
  ['MAT-NBR-35', '80', '', 'ERP 生产领料'],
]
const filteredProducts = computed(() => {
  const keyword = productSearch.value.trim().toLowerCase()
  if (!keyword) return platform.products
  return platform.products.filter((item) => `${item.code} ${item.name} ${item.spec} ${item.category}`.toLowerCase().includes(keyword))
})
const pickerLine = computed(() => editor.lines.find((line) => line._key === pickerLineKey.value))
const totalRequested = computed(() => editor.lines.reduce((sum, line) => sum + (Number(line.requestedQty) || 0), 0))
const unitSummary = computed(() => {
  const groups = {}
  editor.lines.forEach((line) => {
    const unit = productById(line.productId)?.unit || '件'
    groups[unit] = (groups[unit] || 0) + (Number(line.requestedQty) || 0)
  })
  return Object.entries(groups).map(([unit, qty]) => `${qty} ${unit}`).join(' · ') || '0 件'
})

const counts = computed(() => ({
  all: platform.outboundOrders.length,
  pending: platform.outboundOrders.filter((item) => item.status === '待拣货').length,
  sales: platform.outboundOrders.filter((item) => item.type === '销售出库').length,
  done: platform.outboundOrders.filter((item) => item.status === '已完成').length,
}))

const editorLineEntries = computed(() => {
  const keyword = editorLineQuery.value.trim().toLowerCase()
  return editor.lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => {
      const available = line.productId ? availableFor(line) : 0
      if (editorLineFilter.value === 'shortage' && (!line.productId || available >= Number(line.requestedQty || 0))) return false
      if (editorLineFilter.value === 'empty' && line.productId) return false
      if (!keyword) return true
      const product = productById(line.productId)
      return `${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${line.batch || ''} ${line.remark || ''} ${line.sourceNo || ''}`.toLowerCase().includes(keyword)
    })
})
const {
  page: editorLinePage,
  pageSize: editorLinePageSize,
  paged: pagedEditorLineEntries,
  total: editorLineTotal,
} = usePagination(editorLineEntries, 20)
watch([editorLineQuery, editorLineFilter], () => {
  editorLinePage.value = 1
})

const filteredOrders = computed(() => {
  return platform.outboundOrders.filter((order) => {
    let filterMatch = true
    if (filter.value === 'pending') filterMatch = order.status === '待拣货'
    if (filter.value === 'done') filterMatch = order.status === '已完成'
    if (filter.value === 'sales') filterMatch = order.type === '销售出库'
    const haystack = [order.id, order.type, order.sourceNo, order.source, order.targetName, order.createdBy, ...order.lines.flatMap((line) => [productById(line.productId)?.code, productById(line.productId)?.name, productById(line.productId)?.spec, line.batch, line.remark])]
    const dateValue = dateField.value === 'completed' ? order.completedDate || order.createdAt : order.createdAt
    return filterMatch && textMatch(query.value, haystack) && (typeFilter.value === 'all' || order.type === typeFilter.value) && (warehouseFilter.value === 'all' || order.warehouseId === warehouseFilter.value) && matchesDateRange(dateValue, dateFrom.value, dateTo.value)
  })
})
const outboundTypes = computed(() => [...new Set(platform.outboundOrders.map((order) => order.type).filter(Boolean))])
const outboundFiltersActive = computed(() => Boolean(query.value || filter.value !== 'all' || typeFilter.value !== 'all' || warehouseFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetOutboundFilters() {
  query.value = ''
  filter.value = 'all'
  typeFilter.value = 'all'
  warehouseFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
watch([query, filter, typeFilter, warehouseFilter, dateField, dateFrom, dateTo], () => {
  outboundPage.value = 1
})
const { page: outboundPage, pageSize: outboundPageSize, paged: pagedOutboundOrders, total: outboundTotal } = usePagination(filteredOrders, 5)

function exportOutboundReport() {
  downloadCsv(
    '出库订单报表.csv',
    ['出库订单', '类型', '来源单号', '客户/领用单位', '商品行数', '申请数量', '实发数量', '仓库', '超发策略', '状态', '制单人', '创建时间'],
    filteredOrders.value.map((order) => [
      order.id,
      order.type,
      order.sourceNo,
      order.targetName,
      order.lines.length,
      order.requestedQty,
      order.pickedQty,
      warehouseById(order.warehouseId)?.name,
      order.allowOverIssue ? '允许留痕' : '不允许',
      order.status,
      order.createdBy || '系统',
      order.createdAt,
    ]),
  )
  pc.notify(`已导出 ${filteredOrders.value.length} 条出库订单`, 'success')
}

const roleLabelMap = {
  super_admin: '超级管理员',
  manual_admin: '手工仓管理员',
  smart_admin: '智能仓管理员',
}

function handleLabelPrinted({ total, barcodeLines = [] }) {
  if (!selectedOrder.value) return
  const result = recordLabelPrint(selectedOrder.value.id, 'outbound', total, pc.account.value.displayName, roleLabelMap[pc.account.value.role] || '仓库管理员', barcodeLines)
  if (result.ok) pc.notify(`${selectedOrder.value.id} 已创建标签打印任务，共 ${total} 张；条码台账已同步，可在基础数据「条码管理」查看和补打`, 'success')
  labelPrintOpen.value = false
}

const selectedOrder = computed(() => platform.outboundOrders.find((item) => item.id === selectedId.value))

const outboundDetailColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 64 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 216 },
  { key: 'supplier', label: '供应来源', type: 'stack', width: 140 },
  { key: 'batch', label: '批次策略', type: 'mono', width: 104 },
  { key: 'requested', label: '申请', type: 'qty', align: 'right', width: 60 },
  { key: 'picked', label: '实发', type: 'qty', align: 'right', width: 60 },
  { key: 'diff', label: '差异', type: 'qty', align: 'right', width: 58 },
  { key: 'status', label: '执行状态', type: 'badge', width: 88 },
]

const detailConfig = computed(() => {
  const order = selectedOrder.value
  if (!order) return null
  const summary = compactLineSummary(order.lines, order)
  return {
    eyebrow: 'OUTBOUND DETAIL',
    title: order.id,
    subtitle: `${order.type} · ${order.sourceNo} · ${order.createdBy || '系统'} 创建`,
    status: order.status,
    statusTone: ORDER_STATUS_TONE[order.status] || 'neutral',
    statusNote: `${order.createdAt} 创建 · ${order.source}`,
    metrics: [
      { label: '商品行数', value: order.lines.length, unit: '行' },
      { label: '申请数量', value: order.requestedQty },
      { label: '实发数量', value: order.pickedQty },
      { label: '超发策略', value: order.allowOverIssue ? '允许留痕' : '不允许' },
    ],
    mainTitle: '商品明细',
    mainSubtitle: `${order.lines.length} 行 · ${summary.meta} · 申请合计 ${order.requestedQty} 件`,
    lineColumns: outboundDetailColumns,
    lineRows: order.lines.map((line, index) => {
      const product = productById(line.productId)
      const supplier = supplierById(line.supplierId || product?.supplierId)
      const requested = Number(line.requestedQty || 0)
      const picked = Number(line.pickedQty || 0)
      const diff = picked - requested
      return {
        id: line.id,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(product),
        supplier: { primary: supplier?.name || '默认供应来源', secondary: line.remark || supplier?.code || '—' },
        batch: line.batch || '自动分配',
        requested: { value: requested, unit: product?.unit || '件' },
        picked: { value: picked, unit: product?.unit || '件' },
        diff: { value: diff ? `${diff > 0 ? '+' : ''}${diff}` : '0', unit: product?.unit || '件', tone: differenceTone(diff) },
        status: picked >= requested ? { label: '已发完', tone: 'success' } : picked > 0 ? { label: '部分实发', tone: 'amber' } : { label: '待拣货', tone: 'blue' },
        group: [picked >= requested ? 'done' : 'pending', diff !== 0 ? 'diff' : ''].filter(Boolean),
      }
    }),
    lineSearchPlaceholder: '搜索行号、商品、编码、规格、批次、供应来源或行备注',
    lineFilterOptions: [
      { value: 'all', label: '全部行' },
      { value: 'pending', label: '待拣货 / 部分实发' },
      { value: 'diff', label: '数量有差异' },
      { value: 'done', label: '已发完' },
    ],
    fields: [
      { label: '客户 / 领用单位', value: order.targetName },
      { label: '发货仓库', value: warehouseById(order.warehouseId)?.name || '—' },
      { label: '仓内搬运终点', value: typeof order.transportDestination === 'object' ? order.transportDestination?.label || '—' : order.transportDestination || `${warehouseById(order.warehouseId)?.name || ''} / 出库复核站` },
      { label: '关联搬运任务', value: order.transportTaskId || '未发起' },
      { label: '来源单据', value: order.sourceNo },
      { label: '超发策略', value: order.allowOverIssue ? '允许超发，差异留痕' : '不允许超发' },
      ...(order.remark ? [{ label: '整单备注', value: order.remark }] : []),
    ],
    relatedTitle: '执行信息',
    relatedFields: [
      { label: '供应商覆盖', value: `${summary.supplierCount} 家` },
      { label: '现场执行', value: 'PDA 拣货、复核、出库' },
      { label: '标签数量', value: `${order.lines.reduce((sum, line) => sum + Number(line.pickedQty > 0 ? line.pickedQty : line.requestedQty || 0), 0)} 张` },
    ],
    timelineTitle: '单据轨迹',
    timeline: order.timeline || [],
    footerNote: '现场动作请在独立 PDA 端完成',
  }
})

function makeLine(source = {}) {
  return {
    _key: ++lineKey,
    productId: source.productId || '',
    requestedQty: source.requestedQty || 1,
    batch: source.batch || '',
    remark: source.remark || '',
    sourceNo: source.sourceNo || '',
    sourceLineNo: source.sourceLineNo || '',
  }
}

function applySource(docId) {
  const doc = currentDocs.value.find((item) => item.id === docId)
  if (!doc) {
    editor.targetName = ''
    editor.lines = [makeLine()]
    return
  }
  editor.warehouseId = doc.warehouseId
  editor.targetName = doc.target || ''
  editor.lines = doc.lines.length ? doc.lines.map((line, index) => makeLine({ ...line, sourceNo: doc.id, sourceLineNo: String((index + 1) * 10) })) : [makeLine()]
}

function onTypeChange() {
  const first = currentDocs.value[0]
  editor.sourceDocId = first?.id || ''
  editor.remark = ''
  applySource(editor.sourceDocId)
}

function toggleMergeOrder(order) {
  if (order.status !== '待拣货') return
  mergeSelectedIds.value = mergeSelectedIds.value.includes(order.id) ? mergeSelectedIds.value.filter((id) => id !== order.id) : [...mergeSelectedIds.value, order.id]
}
function submitMergedTransport() {
  if (mergeSelectedIds.value.length < 2) return pc.notify('请至少选择两张待拣货出库单合并发起搬运', 'warning')
  const result = createMergedTransportTask({ sourceOrderIds: mergeSelectedIds.value, fromLabel: mergeForm.fromLabel, toLabel: mergeForm.toLabel, priority: mergeForm.priority }, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`已合并 ${mergeSelectedIds.value.length} 张出库单为 ${result.task.id}，共 ${result.task.lineCount} 行；实际容器与装货由PDA备货员处理`, 'success')
  mergeOpen.value = false
  mergeSelectedIds.value = []
}
function openCreate() {
  editingId.value = ''
  Object.assign(editor, {
    type: '生产领料',
    warehouseId: 'wh1',
    shipDate: '2026-09-07',
    sourceDocId: 'MO-260907-03',
    targetName: '装配一线',
    remark: '',
    lines: [],
  })
  lineKey = 0
  editorLineQuery.value = ''
  editorLineFilter.value = 'all'
  bulkQty.value = ''
  editorLinePage.value = 1
  applySource(editor.sourceDocId)
  editorOpen.value = true
}

function closeEditor() {
  editingId.value = ''
  editorOpen.value = false
  pickerLineKey.value = null
  productSearch.value = ''
}
function openEditOutbound() {
  const order = selectedOrder.value
  if (!order) return
  if (order.status !== '待拣货' || Number(order.pickedQty || 0) > 0) return pc.notify('只有待拣货且尚未实发的出库单可以编辑', 'warning')
  editingId.value = order.id
  Object.assign(editor, { type: order.type, warehouseId: order.warehouseId, shipDate: order.createdAt || '2026-09-07', sourceDocId: order.sourceNo || currentDocs.value[0]?.id || '', targetName: order.targetName || '', remark: order.remark || '', transportDestinationLabel: order.transportDestination || '本仓 / 出库复核站 / 出库交接点', createTransportTask: order.createTransportTask !== false, lines: order.lines.map((line) => ({ ...line, _key: ++lineKey })) })
  editorOpen.value = true
  selectedId.value = ''
}
function removeOutbound() {
  const order = selectedOrder.value
  if (!order) return
  const result = deleteOutboundOrder(order.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`${order.id} 已删除，未执行的关联搬运任务已取消`, 'success')
  selectedId.value = ''
}

function addLine() {
  editor.lines.push(makeLine())
}

function applyBulkQty() {
  const qty = Number(bulkQty.value)
  if (!Number.isFinite(qty) || qty <= 0) {
    pc.notify('请输入大于 0 的批量申请数量', 'warning')
    return
  }
  if (!editorLineEntries.value.length) {
    pc.notify('当前筛选结果没有商品明细', 'warning')
    return
  }
  editorLineEntries.value.forEach(({ line }) => {
    line.requestedQty = qty
  })
  pc.notify(`已将当前筛选结果 ${editorLineEntries.value.length} 行的申请数量设为 ${qty}`, 'success')
}

function removeLine(key) {
  if (editor.lines.length === 1) {
    pc.notify('出库订单至少保留一条商品明细', 'warning')
    return
  }
  editor.lines = editor.lines.filter((line) => line._key !== key)
}

function openPicker(line) {
  pickerLineKey.value = line._key
  productSearch.value = ''
}

function chooseProduct(product) {
  if (!pickerLine.value) return
  pickerLine.value.productId = product.id
  pickerLineKey.value = null
}

function appendImportedLines(newLines) {
  editor.lines = editor.lines.filter((line) => line.productId)
  for (const source of newLines) {
    const product = productById(source.productId)
    if (!product) continue
    const batch = String(source.batch || '').trim()
    const existing = batch ? editor.lines.find((line) => line.productId === source.productId && line.batch === batch) : null
    if (existing) {
      existing.requestedQty = Number(existing.requestedQty || 0) + Number(source.requestedQty || 0)
      existing.remark = [existing.remark, source.remark].filter(Boolean).join('；')
    } else {
      editor.lines.push(makeLine({ ...source, productId: source.productId }))
    }
  }
}

function importFromOrders(orders) {
  const imported = []
  orders.forEach((order) => {
    order.lines.forEach((line, index) => {
      imported.push({
        productId: line.productId,
        requestedQty: Number(line.requestedQty ?? line.plannedQty ?? line.qty ?? 0),
        batch: line.batch || '',
        remark: [order.id, line.remark].filter(Boolean).join(' · '),
        sourceNo: order.id,
        sourceLineNo: String((index + 1) * 10),
      })
    })
  })
  editor.lines = []
  appendImportedLines(imported)
  orderImportOpen.value = false
  pc.notify(`已从 ${orders.length} 张 ERP / 来源订单合并导入 ${imported.length} 条商品明细`, 'success')
}

function importFromProducts(products) {
  appendImportedLines(
    products.map((product) => ({
      productId: product.id,
      requestedQty: 1,
      batch: '',
      remark: '批量选品导入',
      sourceNo: '批量选品',
    })),
  )
  batchProductOpen.value = false
  pc.notify(`已批量导入 ${products.length} 个商品，申请数量默认为 1，可继续批量调整`, 'success')
}

function importFromCsv(rows) {
  const imported = []
  const invalid = []
  rows.forEach((row, index) => {
    const code = String(row['商品编码'] || '').trim().toUpperCase()
    const product = platform.products.find((item) => item.code.toUpperCase() === code)
    const qty = Number(row['申请数量'])
    if (!product || !Number.isFinite(qty) || qty <= 0) {
      invalid.push(`第 ${index + 2} 行`)
      return
    }
    imported.push({
      productId: product.id,
      requestedQty: qty,
      batch: String(row['批次策略'] || '').trim(),
      remark: String(row['行备注'] || '').trim(),
      sourceNo: 'CSV导入',
    })
  })
  if (imported.length) appendImportedLines(imported)
  csvImportOpen.value = false
  if (invalid.length) pc.notify(`已导入 ${imported.length} 行；${invalid.join('、')} 商品编码或数量无效，已跳过`, imported.length ? 'warning' : 'danger')
  else pc.notify(`已从 CSV 导入 ${imported.length} 条商品明细`, 'success')
}

function exportCurrentLines() {
  if (!editor.lines.some((line) => line.productId)) {
    pc.notify('当前没有可导出的商品明细', 'warning')
    return
  }
  downloadCsv(
    `${nextOrderNo.value}_商品明细.csv`,
    ['行号', '商品编码', '商品名称', '规格型号', '单位', '当前可用库存', '申请数量', '批次策略', '行备注', '来源单据'],
    editor.lines.map((line, index) => [
      (index + 1) * 10,
      productById(line.productId)?.code || '',
      productById(line.productId)?.name || '',
      productById(line.productId)?.spec || '',
      productById(line.productId)?.unit || '',
      availableFor(line),
      line.requestedQty,
      line.batch || '自动分配',
      line.remark || '',
      line.sourceNo || '',
    ]),
  )
  pc.notify(`已导出 ${editor.lines.length} 条商品明细`, 'success')
}

function availableFor(line) {
  return line.productId ? inventoryAvailable(line.productId, editor.warehouseId) : 0
}

function validateEditor() {
  if (!editor.warehouseId || !editor.shipDate) return '请选择发货仓库和计划出库日期'
  if (editor.type !== '其他出库' && !editor.sourceDocId) return '请选择来源业务单据'
  if (!editor.targetName.trim()) return '请填写领用单位、客户或用途'
  if (!editor.lines.length) return '请至少添加一条商品明细'
  for (let index = 0; index < editor.lines.length; index++) {
    const line = editor.lines[index]
    if (!line.productId) return `第 ${index + 1} 行尚未选择商品`
    if (!Number.isFinite(Number(line.requestedQty)) || Number(line.requestedQty) <= 0) return `第 ${index + 1} 行申请数量必须大于 0`
  }
  return ''
}

function saveOutbound(draft = false) {
  const error = validateEditor()
  if (error) {
    pc.notify(error, 'danger')
    return
  }
  const doc = currentDocs.value.find((item) => item.id === editor.sourceDocId)
  if (editingId.value) {
    const updated = updateOutboundOrder(editingId.value, { targetName: editor.targetName, remark: editor.remark, transportDestination: editor.transportDestinationLabel?.includes('/') ? editor.transportDestinationLabel : `${warehouseById(editor.warehouseId)?.name || ''} / ${editor.transportDestinationLabel}`, lines: editor.lines.map((line) => ({ id: line.id, lineNo: line.lineNo, productId: line.productId, requestedQty: Number(line.requestedQty), batch: line.batch, remark: line.remark, sourceNo: line.sourceNo, sourceLineNo: line.sourceLineNo })) }, pc.account.value.displayName)
    if (!updated.ok) return pc.notify(updated.message, 'danger')
    pc.notify(`${updated.order.id} 已修改并同步未执行搬运任务`, 'success')
    closeEditor()
    selectedId.value = updated.order.id
    return
  }
  const result = createDirectOutbound(
    {
      type: editor.type,
      warehouseId: editor.warehouseId,
      source: doc?.id ? `来源单据 ${doc.id}` : '仓储 PC 直接创建',
      sourceNo: doc?.id || '',
      targetName: editor.targetName,
      remark: editor.remark,
      draft,
      createTransportTask: editor.createTransportTask,
      transportDestination: `${warehouseById(editor.warehouseId)?.name || ''} / ${editor.transportDestinationLabel}`,
      allowOverIssue: editor.type === '生产领料',
      lines: editor.lines.map((line) => ({
        productId: line.productId,
        requestedQty: Number(line.requestedQty),
        batch: line.batch,
        remark: line.remark,
        sourceNo: line.sourceNo,
        sourceLineNo: line.sourceLineNo,
      })),
    },
    pc.account.value.displayName,
  )
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(`${result.order.id} 已${draft ? '保存为草稿' : '创建并下达'}，共 ${result.order.lines.length} 条商品明细`, 'success')
  closeEditor()
  selectedId.value = result.order.id
}

function targetLabel(type) {
  return { 生产领料: '领用车间 / 产线', 采购退货出库: '退货供应商', 报废出库: '报废处理部门', 其他出库: '领用部门 / 用途' }[type] || '领用单位'
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">仓储执行 · 所有出库来源</div>
        <h1>出库订单</h1>
        <p>销售出库由销售发货计划生成；生产领料、采购退货、报废和其他出库使用完整订单工作台创建，支持多商品行、可用库存提示和草稿。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportOutboundReport"><Download :size="16" />导出报表</button><button class="button secondary" @click="mergeOpen = !mergeOpen">合并发起搬运</button><button class="button primary" @click="openCreate"><Plus :size="16" />新建出库订单</button></div>
    </div>

    <section v-if="mergeOpen" class="panel" style="padding:14px 18px;display:flex;flex-wrap:wrap;gap:12px;align-items:end">
      <div style="flex:1 1 100%;font-weight:700">合并发起搬运：在下方列表勾选多张待拣货出库单，填写共同起点、终点和优先级；容器由PDA备货员现场绑定。</div>
      <label class="report-select"><span>共同起点</span><input v-model="mergeForm.fromLabel" style="height:32px;padding:0 8px;border:1px solid var(--line-strong);border-radius:6px" /></label>
      <label class="report-select"><span>共同终点</span><input v-model="mergeForm.toLabel" style="height:32px;padding:0 8px;border:1px solid var(--line-strong);border-radius:6px" /></label>
      <label class="report-select"><span>优先级</span><select v-model="mergeForm.priority"><option value="normal">普通</option><option value="high">加急</option><option value="urgent">急单</option></select></label>
      <button class="button primary" @click="submitMergedTransport">确认合并发起（已选 {{ mergeSelectedIds.length }} 张，{{ filteredOrders.filter((o) => mergeSelectedIds.includes(o.id)).reduce((sum, o) => sum + o.lines.length, 0) }} 行）</button>
    </section>

    <section class="panel module-panel">
      <div class="list-toolbar">
        <div class="ledger-tabs order-filter-tabs">
          <button :class="{ active: filter === 'all' }" @click="filter = 'all'">全部 <span>{{ counts.all }}</span></button>
          <button :class="{ active: filter === 'pending' }" @click="filter = 'pending'">待拣货 <span>{{ counts.pending }}</span></button>
          <button :class="{ active: filter === 'sales' }" @click="filter = 'sales'">销售出库 <span>{{ counts.sales }}</span></button>
          <button :class="{ active: filter === 'done' }" @click="filter = 'done'">已完成 <span>{{ counts.done }}</span></button>
        </div>
        <label class="search-box order-search"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索出库单、商品、批次、客户或领用单位" /><button v-if="query" type="button" aria-label="清空搜索" @click="query = ''"><X :size="14" /></button></label>
      </div>
      <ReportFilterBar :result-count="filteredOrders.length" :total="platform.outboundOrders.length" :active="outboundFiltersActive" @reset="resetOutboundFilters">
        <label class="report-select"><span>出库类型</span><select v-model="typeFilter"><option value="all">全部类型</option><option v-for="type in outboundTypes" :key="type" :value="type">{{ type }}</option></select></label>
        <label class="report-select"><span>发货仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" />
          <select v-model="dateField" aria-label="出库时间类型"><option value="created">创建日期</option><option value="completed">出库完成日期</option></select>
          <input v-model="dateFrom" type="date" aria-label="出库日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="出库日期结束" />
        </div>
      </ReportFilterBar>
      <div class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th v-if="mergeOpen">选择</th><th>出库订单</th><th>类型 / 来源</th><th>商品明细</th><th>客户 / 领用单位</th><th class="align-right">申请数量</th><th class="align-right">实发数量</th><th>发货仓库</th><th>状态</th><th></th></tr></thead>
          <tbody>
            <tr v-for="order in pagedOutboundOrders" :key="order.id" class="clickable-row" @click="selectedId = order.id">
              <td v-if="mergeOpen" @click.stop><input type="checkbox" :disabled="order.status !== '待拣货'" :checked="mergeSelectedIds.includes(order.id)" :aria-label="`选择合并单据 ${order.id}`" @change="toggleMergeOrder(order)" /></td>
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.createdAt }} · {{ order.createdBy || '系统' }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ order.type }}</strong><span>{{ order.source }}</span></div></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-blue"><PackageCheck :size="16" /></span><div class="order-lines-summary"><strong>{{ compactLineSummary(order.lines, order).title }}</strong><span>{{ compactLineSummary(order.lines, order).meta }}</span></div></div></td>
              <td><div class="cell-primary"><strong>{{ order.targetName }}</strong><span>{{ order.allowOverIssue ? '允许超发留痕' : '不允许超发' }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ order.requestedQty }}</strong><span>{{ productById(order.lines[0]?.productId)?.unit || '件' }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.pickedQty }}</strong><span>{{ productById(order.lines[0]?.productId)?.unit || '件' }}</span></td>
              <td>{{ warehouseById(order.warehouseId)?.name }}</td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td><button class="text-button" @click.stop="selectedId = order.id">详情</button></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!filteredOrders.length" class="empty-state"><span><Search :size="24" /></span><strong>没有匹配的出库订单</strong><p>调整筛选或搜索条件。</p><button class="button secondary small" @click="query = ''; filter = 'all'">清除筛选</button></div>
      </div>
      <TablePager v-model:page="outboundPage" v-model:page-size="outboundPageSize" :total="outboundTotal" />
    </section>

    <div class="module-note"><Info :size="16" /><span>销售出库默认不允许超发；生产领料允许超发留痕，但不得超过可用库存。内部单号由系统生成，来源单号从有效业务单据选择。</span></div>

    <!-- Full-page outbound order workbench -->
    <Teleport to="body">
      <div v-if="editorOpen" class="order-editor-backdrop">
        <section class="order-editor">
          <header class="order-editor-head workspace-head">
            <div class="order-editor-title"><button class="icon-button" aria-label="返回出库订单" @click="closeEditor"><ArrowLeft :size="19" /></button><div><span class="panel-kicker">{{ editingId ? 'EDIT OUTBOUND ORDER' : 'NEW OUTBOUND ORDER' }}</span><h2>{{ editingId ? `编辑出库订单 ${editingId}` : '新建出库订单' }}</h2><p>{{ editingId ? '修改商品行、申请数量、终点或备注后保存，未执行的关联搬运任务同步更新。' : '选择业务来源后维护多条商品行；系统根据仓库实时提示可用库存。' }}</p></div></div>
            <div class="order-editor-meta"><div><small>系统单号</small><strong>{{ nextOrderNo }}</strong><em>保存后自动生成</em></div><div><small>制单人</small><strong>{{ pc.account.value.displayName }}</strong><em>{{ pc.account.value.username }}</em></div><div><small>业务日期</small><strong>2026-09-07</strong><em>白班</em></div><span class="status-pill tone-neutral">草稿</span></div>
          </header>
          <div class="order-editor-steps"><div class="active"><span>1</span><div><strong>基本信息</strong><small>类型、仓库、来源单据</small></div></div><ChevronRight :size="17" /><div class="active"><span>2</span><div><strong>商品明细</strong><small>多商品、批次策略、可用库存</small></div></div><ChevronRight :size="17" /><div><span>3</span><div><strong>提交下达</strong><small>生成单号并同步 PDA</small></div></div></div>

          <div class="order-editor-body">
            <section class="editor-section">
              <div class="editor-section-head"><div><span>01</span><strong>基本信息</strong></div><small>内部出库单号自动生成，来源业务单据不可手工输入</small></div>
              <div class="order-basic-grid">
                <label class="form-field"><span>出库类型 <b>*</b></span><select v-model="editor.type" @change="onTypeChange"><option v-for="type in types" :key="type">{{ type }}</option></select></label>
                <label class="form-field"><span>发货仓库 <b>*</b></span><select v-model="editor.warehouseId"><option v-for="wh in platform.warehouses" :key="wh.id" :value="wh.id">{{ wh.name }} · {{ wh.type }}</option></select></label>
                <label class="form-field"><span>计划出库日期 <b>*</b></span><input v-model="editor.shipDate" type="date" /></label>
                <label class="form-field"><span>{{ targetLabel(editor.type) }} <b>*</b></span><input v-model="editor.targetName" type="text" :placeholder="editor.type === '其他出库' ? '例如 行政部 / 样品领用' : ''" /></label>
                <label class="form-field span-2"><span>仓内搬运终点 <b>*</b></span><select v-model="editor.transportDestinationLabel"><option>本仓 / 出库复核站 / 出库交接点</option><option>本仓 / 装车月台</option><option>本仓 / 线边交接点</option><option>本仓 / 报废暂存交接点</option><option>本仓 / 退货交接月台</option></select></label>
                <label class="form-field span-2" style="flex-direction:row;align-items:center;gap:8px;padding-top:22px"><input v-model="editor.createTransportTask" type="checkbox" style="width:16px;height:16px" /><span style="color:var(--teal);font-weight:700;font-size:12px">立即创建搬运任务（默认勾选；创建后待PDA扫码备货）</span></label>
                <label class="form-field span-2"><span>{{ editor.type === '其他出库' ? '来源业务单据（无）' : '来源业务单据' }} <b v-if="editor.type !== '其他出库'">*</b></span><select v-if="editor.type !== '其他出库'" v-model="editor.sourceDocId" @change="applySource(editor.sourceDocId)"><option v-for="doc in currentDocs" :key="doc.id" :value="doc.id">{{ doc.label }}</option></select><input v-else value="无来源单据 · 仓储直接创建" type="text" disabled /></label>
                <label class="form-field span-2"><span>整单备注</span><input v-model="editor.remark" type="text" placeholder="例如：装配急单，请优先备料" /></label>
              </div>
              <div class="editor-inline-note" :class="{ amber: editor.type === '生产领料' }"><Info :size="15" /><span>{{ editor.type === '生产领料' ? '生产领料允许实发数量大于申请数量，超出部分由 PDA 记录超发留痕；库存不足仍会阻止。' : '当前出库类型不允许超过申请数量；可用库存不足时 PDA 将阻止出库。' }}</span></div>
            </section>

            <section class="editor-section lines-section">
              <div class="editor-section-head"><div><span>02</span><strong>商品明细</strong><em>{{ editor.lines.length }} 行 · {{ unitSummary }}</em></div><div class="line-toolbar-actions"><button class="button secondary small" @click="orderImportOpen = true"><FileText :size="15" />按订单导入</button><button class="button secondary small" @click="batchProductOpen = true"><Boxes :size="15" />按商品批量选</button><button class="button secondary small" @click="csvImportOpen = true"><Upload :size="15" />导入明细</button><button class="button secondary small" @click="exportCurrentLines"><Download :size="15" />导出明细</button><button class="button primary small" @click="addLine"><Plus :size="15" />添加空行</button></div></div>
              <div class="line-workbench-bar">
                <label class="line-table-search">
                  <Search :size="15" />
                  <input v-model="editorLineQuery" type="search" placeholder="在本单中搜索商品、编码、规格、批次、备注或来源单" />
                  <button v-if="editorLineQuery" type="button" aria-label="清空编辑明细搜索" @click="editorLineQuery = ''"><X :size="13" /></button>
                </label>
                <div class="line-table-filters">
                  <button :class="{ active: editorLineFilter === 'all' }" @click="editorLineFilter = 'all'">全部 {{ editor.lines.length }}</button>
                  <button :class="{ active: editorLineFilter === 'shortage' }" @click="editorLineFilter = 'shortage'">库存不足 {{ editor.lines.filter((line) => line.productId && availableFor(line) < Number(line.requestedQty || 0)).length }}</button>
                  <button :class="{ active: editorLineFilter === 'empty' }" @click="editorLineFilter = 'empty'">缺商品 {{ editor.lines.filter((line) => !line.productId).length }}</button>
                </div>
                <div class="bulk-qty-tool">
                  <input v-model.number="bulkQty" type="number" min="1" placeholder="批量申请数量" aria-label="批量设置申请数量" />
                  <button class="button secondary small" @click="applyBulkQty">应用到筛选结果</button>
                </div>
              </div>
              <div class="line-grid-wrap">
                <table class="line-grid outbound-line-grid">
                  <thead><tr><th>行号</th><th class="product-col">商品 <b>*</b></th><th>规格型号</th><th>单位</th><th class="stock-col">当前可用库存</th><th class="qty-col">申请数量 <b>*</b></th><th>批次策略</th><th>行备注</th><th></th></tr></thead>
                  <tbody>
                    <tr v-for="{ line, index } in pagedEditorLineEntries" :key="line._key">
                      <td><span class="line-no">{{ String((index + 1) * 10).padStart(2, '0') }}</span></td>
                      <td class="product-col"><button class="product-picker-trigger" :class="{ empty: !line.productId }" @click="openPicker(line)"><span class="mini-icon tone-blue"><PackageCheck :size="16" /></span><span v-if="productById(line.productId)"><strong>{{ productById(line.productId).name }}</strong><small>{{ productById(line.productId).code }}</small></span><span v-else><strong>点击选择商品</strong><small>搜索编码、名称或规格</small></span></button></td>
                      <td><span class="line-spec">{{ productById(line.productId)?.spec || '选择商品后自动带出' }}</span></td>
                      <td><span class="line-unit">{{ productById(line.productId)?.unit || '—' }}</span></td>
                      <td><div v-if="line.productId" class="stock-hint" :class="{ danger: availableFor(line) <= 0 }"><strong>{{ availableFor(line) }}</strong><small>{{ productById(line.productId)?.unit }} · {{ warehouseById(editor.warehouseId)?.name }}</small></div><span v-else class="line-spec">—</span></td>
                      <td><input v-model.number="line.requestedQty" class="line-input qty-input" type="number" min="1" step="1" /></td>
                      <td><input v-model="line.batch" class="line-input batch-input" type="text" placeholder="留空自动分配批次" /></td>
                      <td><input v-model="line.remark" class="line-input remark-input" type="text" placeholder="行备注（可选）" /></td>
                      <td><button class="line-delete" title="删除商品行" aria-label="删除商品行" @click="removeLine(line._key)"><Trash2 :size="16" /></button></td>
                    </tr>
                    <tr v-if="!pagedEditorLineEntries.length"><td colspan="9" class="line-grid-empty">当前筛选条件下没有商品行，请调整关键词或筛选。</td></tr>
                  </tbody>
                </table>
              </div>
              <TablePager v-if="editor.lines.length" v-model:page="editorLinePage" v-model:page-size="editorLinePageSize" :total="editorLineTotal" />
              <button class="add-line-dashed" @click="addLine"><Plus :size="17" /><span><strong>添加商品行</strong><small>生产领料可一次登记多种原材料；每行独立选择商品、申请数量和批次策略</small></span></button>
            </section>

            <section class="editor-section editor-extra-grid">
              <div class="editor-policy-card"><span class="tone-blue"><ShieldCheck :size="19" /></span><div><strong>库存实时校验</strong><p>商品行的可用库存按当前发货仓库实时计算。可用量不足时在录入阶段即提示，PDA 执行前还会再次校验。</p></div></div>
              <div class="editor-policy-card"><span class="tone-amber"><Truck :size="19" /></span><div><strong>单据下达与搬运发起</strong><p>保存草稿不生成任务；提交下达后订单进入待拣货。<label style="display:inline-flex;align-items:center;gap:5px;margin-top:6px;color:var(--teal);font-weight:700"><input v-model="editor.createTransportTask" type="checkbox" />立即创建搬运任务（默认勾选；创建后待PDA备货扫码）</label></p></div></div>
            </section>
          </div>

          <footer class="order-editor-foot workspace-foot"><div class="editor-summary"><span><strong>{{ editor.lines.length }}</strong> 条商品行</span><i></i><span>申请合计 <strong>{{ unitSummary }}</strong></span><i></i><span>单号 <strong>{{ editingId || nextOrderNo }}</strong> {{ editingId ? '正在编辑' : '自动生成' }}</span><em v-if="editor.type === '生产领料'"><ShieldCheck :size="14" />允许超发留痕</em></div><div class="editor-actions"><button class="button secondary" @click="closeEditor">取消</button><button v-if="!editingId" class="button secondary" @click="saveOutbound(true)"><Save :size="16" />保存草稿</button><button class="button primary" @click="saveOutbound(false)"><FilePlus2 :size="16" />{{ editingId ? '保存修改' : '提交并下达出库订单' }}</button></div></footer>
        </section>
      </div>
    </Teleport>

    <OrderImportModal
      :open="orderImportOpen"
      title="按订单选择导入出库明细"
      :subtitle="`来源类型：${editor.type} · 数据已与 ERP 同步，可多选订单并合并商品明细到当前出库订单`"
      :orders="orderImportOrders"
      @close="orderImportOpen = false"
      @confirm="importFromOrders"
    />
    <ProductBatchModal
      :open="batchProductOpen"
      title="按商品批量选择出库明细"
      :products="platform.products"
      :stock-warehouse-id="editor.warehouseId"
      @close="batchProductOpen = false"
      @confirm="importFromProducts"
    />
    <CsvImportModal
      :open="csvImportOpen"
      title="导入出库商品明细"
      template-name="出库商品明细导入模板.csv"
      :columns="outboundCsvColumns"
      :sample-rows="outboundCsvSample"
      :instructions="['商品编码必须是基础数据中已存在的编码，例如 MAT-BRG-6205。', '申请数量必须为大于 0 的数字；批次策略可留空，由 PDA 自动按可用批次分配。', '导入后系统会按当前发货仓库逐行提示可用库存。']"
      @close="csvImportOpen = false"
      @confirm="importFromCsv"
    />

    <!-- Product picker -->
    <Teleport to="body">
      <div v-if="pickerLineKey !== null" class="workspace-picker-backdrop">
        <section class="workspace-picker single-product-workspace product-picker-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title"><button class="icon-button" aria-label="返回出库订单编辑" @click="pickerLineKey = null"><ArrowLeft :size="19" /></button><div><span class="panel-kicker">PRODUCT CATALOG</span><h2>选择出库商品</h2><p>为第 {{ editor.lines.findIndex((line) => line._key === pickerLineKey) + 1 }} 行选择商品；列表同步显示当前发货仓可用库存。</p></div></div>
            <div class="workspace-picker-head-actions"><span class="status-pill tone-blue">{{ warehouseById(editor.warehouseId)?.name }}</span><button class="button secondary small" aria-label="关闭商品选择" @click="pickerLineKey = null"><X :size="15" />关闭</button></div>
          </header>
          <div class="workspace-picker-body">
            <section class="workspace-picker-panel single-product-panel">
              <ReportFilterBar :result-count="filteredProducts.length" :total="platform.products.length" :active="Boolean(productSearch)" @reset="productSearch = ''">
                <label class="search-box"><Search :size="16" /><input v-model="productSearch" type="search" placeholder="搜索商品编码、名称、规格或分类" autofocus /><button v-if="productSearch" type="button" aria-label="清空商品搜索" @click="productSearch = ''"><X :size="14" /></button></label>
              </ReportFilterBar>
              <div class="product-picker-list workspace-product-picker-list"><button v-for="product in filteredProducts" :key="product.id" class="product-picker-item" :class="{ selected: pickerLine?.productId === product.id }" @click="chooseProduct(product)"><span class="mini-icon tone-blue"><PackageCheck :size="18" /></span><span class="product-picker-copy"><small>{{ product.code }} · {{ product.category }} · {{ supplierById(product.supplierId)?.name || '通用物料' }}</small><strong>{{ product.name }}</strong><em>{{ product.spec }} · {{ product.unit }}</em></span><span class="product-picker-stock" :class="{ danger: inventoryAvailable(product.id, editor.warehouseId) <= 0 }">可用 {{ inventoryAvailable(product.id, editor.warehouseId) }}</span><CheckCircle2 v-if="pickerLine?.productId === product.id" :size="18" /></button><div v-if="!filteredProducts.length" class="product-picker-empty"><Search :size="24" /><strong>没有匹配的商品</strong><span>请调整搜索关键词。</span></div></div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><PackageCheck :size="17" /><span>当前出库单已选 <strong>{{ editor.lines.length }}</strong> 行；这里只替换第 {{ editor.lines.findIndex((line) => line._key === pickerLineKey) + 1 }} 行的商品，不改变其他明细。</span></div>
            <div><button class="button secondary" @click="pickerLineKey = null">取消</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <DetailWorkspace :open="!!selectedOrder" v-bind="detailConfig || {}" @close="selectedId = ''">
      <template #actions>
        <button class="button secondary small" @click="openEditOutbound">编辑单据</button>
        <button class="button handoff small" @click="removeOutbound">删除单据</button>
        <button class="button secondary small" @click="labelPrintOpen = true"><Printer :size="15" />打印标签（{{ selectedOrder?.lines.reduce((sum, line) => sum + Number(line.pickedQty > 0 ? line.pickedQty : line.requestedQty || 0), 0) }} 张）</button>
      </template>
    </DetailWorkspace>

    <LabelPrintModal
      :open="labelPrintOpen"
      :order="selectedOrder"
      direction="outbound"
      @close="labelPrintOpen = false"
      @printed="handleLabelPrinted"
    />
  </section>
</template>
