<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowDownToLine,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Info,
  PackageCheck,
  Plus,
  Printer,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Boxes,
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
import { compactLineSummary, productIdentity } from '../../shared/orderPresentation'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'
import {
  ORDER_STATUS_TONE,
  areaById,
  createDirectInbound,
  deleteInboundOrder,
  mergeInboundOrdersForTransport,
  updateInboundOrder,
  locationById,
  platform,
  productById,
  recordLabelPrint,
  supplierById,
  warehouseById,
} from '../../shared/platformStore'

const pc = inject('pc')
const query = ref('')
const filter = ref('all')
const typeFilter = ref('all')
const warehouseFilter = ref('all')
const dateField = ref('created')
const dateFrom = ref('')
const dateTo = ref('')
const selectedId = ref('')
const editorOpen = ref(false)
const editingId = ref('')
const mergeOpen = ref(false)
const mergeSelectedIds = ref([])
const mergeForm = reactive({ priority: 'high' })
const labelPrintOpen = ref(false)
const orderImportOpen = ref(false)
const batchProductOpen = ref(false)
const csvImportOpen = ref(false)
const pickerLineKey = ref(null)
const productSearch = ref('')
let lineKey = 0

const sourceDocs = {
  生产完工入库: [
    { id: 'MO-260906-008', party: '压铸车间', warehouseId: 'wh2', label: 'MO-260906-008 · 电机端盖 · 完工 420 件', lines: [{ productId: 'p7', plannedQty: 420, batch: 'L260907-FG', qcRequired: true, remark: '压铸车间完工报工' }] },
    { id: 'MO-260906-012', party: '机加二线', warehouseId: 'wh1', label: 'MO-260906-012 · 304 不锈钢轴承座 · 完工 260 件', lines: [{ productId: 'p1', plannedQty: 260, batch: 'L260907-B2', qcRequired: true, remark: '机加完工入库' }] },
  ],
  销售退货入库: [
    { id: 'XT-260907-006', party: '苏州启衡自动化', warehouseId: 'wh2', label: 'XT-260907-006 · 苏州启衡自动化 · 退货 6 件', lines: [{ productId: 'p7', plannedQty: 6, batch: 'L260907-RT1', qcRequired: true, remark: '客户包装破损退回' }] },
    { id: 'XT-260907-007', party: '无锡远拓机电', warehouseId: 'wh1', label: 'XT-260907-007 · 无锡远拓机电 · 退货 12 件', lines: [{ productId: 'p2', plannedQty: 12, batch: 'L260907-RT2', qcRequired: true, remark: '规格选型错误退回' }] },
  ],
  采购退货重新入库: [
    { id: 'RT-260907-003', supplierId: 'sup1', party: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-003 · 华锐精密制造 · 返修返回 4 件', lines: [{ productId: 'p1', plannedQty: 4, batch: 'L260907-RT3', qcRequired: true, remark: '返修后重新入库' }] },
  ],
  其他入库: [{ id: '', party: '', warehouseId: 'wh1', label: '无来源单据 · 直接创建', lines: [] }],
}

sourceDocs.生产完工入库.push(
  { id: 'MO-260906-015', party: '机加一线', warehouseId: 'wh2', label: 'MO-260906-015 · 减速机安装座 · 完工 260 件', lines: [{ productId: 'p30', plannedQty: 260, batch: 'L260907-FG2', qcRequired: true, remark: '成品完工入库' }] },
  { id: 'MO-260906-018', party: '机加一线', warehouseId: 'wh2', label: 'MO-260906-018 · 输出轴套 · 完工 500 件', lines: [{ productId: 'p31', plannedQty: 500, batch: 'L260907-FG3', qcRequired: true, remark: '成品完工入库' }] },
  { id: 'MO-260906-021', party: '钣金车间', warehouseId: 'wh1', label: 'MO-260906-021 · 设备安装底板 · 完工 80 件', lines: [{ productId: 'p9', plannedQty: 80, batch: 'L260907-B3', qcRequired: true, remark: '钣金完工入库' }] },
  { id: 'MO-260906-024', party: '机加二线', warehouseId: 'wh1', label: 'MO-260906-024 · 齿轮组件 · 完工 120 套', lines: [{ productId: 'p10', plannedQty: 120, batch: 'L260907-G1', qcRequired: true, remark: '主动齿轮完工入库' }, { productId: 'p11', plannedQty: 120, batch: 'L260907-G2', qcRequired: true, remark: '从动齿轮配套入库' }] },
)
sourceDocs.销售退货入库.push(
  { id: 'XT-260907-010', party: '苏州启衡自动化', warehouseId: 'wh2', label: 'XT-260907-010 · 苏州启衡自动化 · 退货 4 件', lines: [{ productId: 'p30', plannedQty: 4, batch: 'L260907-RT4', qcRequired: true, remark: '外观磕碰退回' }] },
  { id: 'XT-260907-011', party: '无锡远拓机电', warehouseId: 'wh1', label: 'XT-260907-011 · 无锡远拓机电 · 退货 10 件', lines: [{ productId: 'p8', plannedQty: 10, batch: 'L260907-RT5', qcRequired: true, remark: '尺寸超差退回' }] },
  { id: 'XT-260907-012', party: '常州博远机械', warehouseId: 'wh1', label: 'XT-260907-012 · 常州博远机械 · 退货 12 件', lines: [{ productId: 'p13', plannedQty: 8, batch: 'L260907-RT6', qcRequired: false, remark: '多发退回' }, { productId: 'p16', plannedQty: 4, batch: 'L260907-RT7', qcRequired: false, remark: '多发退回' }] },
  { id: 'XT-260907-013', party: '南通启航装备', warehouseId: 'wh1', label: 'XT-260907-013 · 南通启航装备 · 退货 6 件', lines: [{ productId: 'p20', plannedQty: 6, batch: 'L260907-RT8', qcRequired: true, remark: '装配干涉退回' }] },
)
sourceDocs.采购退货重新入库.push(
  { id: 'RT-260907-004', supplierId: 'sup1', party: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-004 · 华锐精密制造 · 返修返回 8 件', lines: [{ productId: 'p2', plannedQty: 8, batch: 'L260907-RT9', qcRequired: true, remark: '表面处理后返回' }] },
  { id: 'RT-260907-005', supplierId: 'sup1', party: '华锐精密制造', warehouseId: 'wh1', label: 'RT-260907-005 · 华锐精密制造 · 补货返回 20 件', lines: [{ productId: 'p5', plannedQty: 20, batch: 'L260907-RT10', qcRequired: false, remark: '供应商补发' }] },
)
sourceDocs.其他入库.push(
  { id: 'ERP-OI-260907-001', party: '研发试制中心', warehouseId: 'wh1', label: 'ERP-OI-260907-001 · 研发试制中心 · 试制退料 18 件', lines: [{ productId: 'p8', plannedQty: 10, batch: 'L260907-TRY1', qcRequired: true, remark: '试制剩余退库' }, { productId: 'p14', plannedQty: 8, batch: 'L260907-TRY2', qcRequired: false, remark: '试制剩余退库' }] },
  { id: 'ERP-OI-260907-002', party: '设备动力部', warehouseId: 'wh1', label: 'ERP-OI-260907-002 · 设备动力部 · 备件退库 12 件', lines: [{ productId: 'p17', plannedQty: 8, batch: 'L260907-TRY3', qcRequired: false, remark: '维修备件退库' }, { productId: 'p23', plannedQty: 4, batch: 'L260907-TRY4', qcRequired: true, remark: '维修备件退库' }] },
  { id: 'ERP-OI-260907-003', party: '品质管理部', warehouseId: 'wh1', label: 'ERP-OI-260907-003 · 品质管理部 · 留样返回 6 件', lines: [{ productId: 'p20', plannedQty: 2, batch: 'L260907-TRY5', qcRequired: true, remark: '破坏性检测余量' }, { productId: 'p26', plannedQty: 4, batch: 'L260907-TRY6', qcRequired: false, remark: '留样退回' }] },
  { id: 'ERP-OI-260907-004', party: '售后服务部', warehouseId: 'wh1', label: 'ERP-OI-260907-004 · 售后服务部 · 返件入仓 9 件', lines: [{ productId: 'p21', plannedQty: 2, batch: 'L260907-TRY7', qcRequired: true, remark: '客户现场返件' }, { productId: 'p24', plannedQty: 7, batch: 'L260907-TRY8', qcRequired: false, remark: '随件线缆' }] },
)

const editor = reactive({
  type: '生产完工入库',
  warehouseId: 'wh2',
  eta: '2026-09-07',
  sourceDocId: 'MO-260906-008',
  party: '压铸车间',
  supplierId: '',
  remark: '',
  createTransportTask: true,
  destinationAreaId: 'arA',
  destinationLocationId: 'lA03',
  lines: [],
})

const editorLineQuery = ref('')
const editorLineFilter = ref('all')
const bulkQty = ref('')

const types = Object.keys(sourceDocs)
const nextOrderNo = computed(() => `RK-260907-${String(platform.counters.inbound).padStart(3, '0')}`)
const nextSeq = computed(() => platform.counters.inbound)
const currentDocs = computed(() => sourceDocs[editor.type] || [])
const destinationAreas = computed(() => platform.areas.filter((area) => area.warehouseId === editor.warehouseId))
const destinationLocations = computed(() => platform.locations.filter((location) => location.areaId === editor.destinationAreaId))
function resetInboundDestination() {
  const area = platform.areas.find((item) => item.warehouseId === editor.warehouseId)
  editor.destinationAreaId = area?.id || ''
  editor.destinationLocationId = platform.locations.find((item) => item.areaId === area?.id)?.id || ''
}
function resetInboundDestinationLocation() {
  editor.destinationLocationId = platform.locations.find((item) => item.areaId === editor.destinationAreaId)?.id || ''
}
const orderImportOrders = computed(() =>
  currentDocs.value
    .filter((doc) => doc.id)
    .map((doc, index) => ({
      ...doc,
      type: editor.type,
      customerName: editor.type === '销售退货入库' ? doc.party : '',
      warehouseName: warehouseById(doc.warehouseId)?.name,
      date: `2026-09-0${7 - (index % 2)}`,
      status: '已审核',
      erpDocType: editor.type === '销售退货入库' ? 'ERP 销售退货单' : editor.type === '生产完工入库' ? 'ERP 生产订单' : 'ERP 业务单据',
    })),
)
const inboundCsvColumns = [
  { key: 'code', label: '商品编码', required: true },
  { key: 'qty', label: '数量', required: true },
  { key: 'batch', label: '批次号', required: false },
  { key: 'qc', label: '是否质检', required: false },
  { key: 'remark', label: '行备注', required: false },
]
const inboundCsvSample = [
  ['MAT-304-BRG', '40', '', '是', 'ERP 试制退料'],
  ['MAT-ALU-6061', '25', '', '是', 'ERP 试制退料'],
]
const filteredProducts = computed(() => {
  const keyword = productSearch.value.trim().toLowerCase()
  if (!keyword) return platform.products
  return platform.products.filter((item) => `${item.code} ${item.name} ${item.spec} ${item.category}`.toLowerCase().includes(keyword))
})
const pickerLine = computed(() => editor.lines.find((line) => line._key === pickerLineKey.value))
const totalPlanned = computed(() => editor.lines.reduce((sum, line) => sum + (Number(line.plannedQty) || 0), 0))
const unitSummary = computed(() => {
  const groups = {}
  editor.lines.forEach((line) => {
    const unit = productById(line.productId)?.unit || '件'
    groups[unit] = (groups[unit] || 0) + (Number(line.plannedQty) || 0)
  })
  return Object.entries(groups).map(([unit, qty]) => `${qty} ${unit}`).join(' · ') || '0 件'
})

const pendingStatuses = ['待供应商接单', '待打标', '备货中', '已打标待发货', '待发货', '已发货', '在途待收货', '待收货', '部分收货', '待质检', '待上架']
const editorLineEntries = computed(() => {
  const keyword = editorLineQuery.value.trim().toLowerCase()
  return editor.lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => {
      if (editorLineFilter.value === 'qc' && !line.qcRequired) return false
      if (editorLineFilter.value === 'exception' && line.productId && Number(line.plannedQty) > 0) return false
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

const counts = computed(() => ({
  all: platform.inboundOrders.length,
  pending: platform.inboundOrders.filter((item) => pendingStatuses.includes(item.status)).length,
  qc: platform.inboundOrders.filter((item) => item.status === '待质检').length,
  done: platform.inboundOrders.filter((item) => item.status === '已完成').length,
}))

const filteredOrders = computed(() => {
  return platform.inboundOrders.filter((order) => {
    let filterMatch = true
    if (filter.value === 'pending') filterMatch = pendingStatuses.includes(order.status)
    if (filter.value === 'qc') filterMatch = order.status === '待质检'
    if (filter.value === 'done') filterMatch = order.status === '已完成'
    const haystack = [order.id, order.type, order.sourceNo, order.source, order.createdBy, supplierById(order.supplierId)?.name, order.customerName, ...order.lines.flatMap((line) => [productById(line.productId)?.code, productById(line.productId)?.name, productById(line.productId)?.spec, line.batch, line.remark])]
    const dateValue = dateField.value === 'eta' ? order.eta : dateField.value === 'completed' ? order.completedDate || order.eta || order.createdAt : order.createdAt
    return filterMatch && textMatch(query.value, haystack) && (typeFilter.value === 'all' || order.type === typeFilter.value) && (warehouseFilter.value === 'all' || order.warehouseId === warehouseFilter.value) && matchesDateRange(dateValue, dateFrom.value, dateTo.value)
  })
})
const inboundTypes = computed(() => [...new Set(platform.inboundOrders.map((order) => order.type).filter(Boolean))])
const inboundFiltersActive = computed(() => Boolean(query.value || filter.value !== 'all' || typeFilter.value !== 'all' || warehouseFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetInboundFilters() {
  query.value = ''
  filter.value = 'all'
  typeFilter.value = 'all'
  warehouseFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
watch([query, filter, typeFilter, warehouseFilter, dateField, dateFrom, dateTo], () => {
  inboundPage.value = 1
})
const { page: inboundPage, pageSize: inboundPageSize, paged: pagedInboundOrders, total: inboundTotal } = usePagination(filteredOrders, 5)

function exportInboundReport() {
  downloadCsv(
    '入库订单报表.csv',
    ['入库订单', '类型', '来源单号', '商品行数', '计划数量', '实收数量', '合格数量', '不合格数量', '已上架数量', '仓库', '状态', '制单人', '创建时间'],
    filteredOrders.value.map((order) => [
      order.id,
      order.type,
      order.sourceNo,
      order.lines.length,
      order.plannedQty,
      order.receivedQty,
      order.passedQty,
      order.rejectedQty,
      order.placedQty,
      warehouseById(order.warehouseId)?.name,
      order.status,
      order.createdBy || '系统',
      order.createdAt,
    ]),
  )
  pc.notify(`已导出 ${filteredOrders.value.length} 条入库订单`, 'success')
}

function handleLabelPrinted({ total, barcodeLines = [] }) {
  if (!selectedOrder.value) return
  const result = recordLabelPrint(selectedOrder.value.id, 'inbound', total, pc.account.value.displayName, roleLabelMap[pc.account.value.role] || '仓库管理员', barcodeLines)
  if (result.ok) pc.notify(`${selectedOrder.value.id} 已创建标签打印任务，共 ${total} 张；条码台账已同步，可在基础数据「条码管理」查看和补打`, 'success')
  labelPrintOpen.value = false
}

const roleLabelMap = {
  super_admin: '超级管理员',
  manual_admin: '手工仓管理员',
  smart_admin: '智能仓管理员',
}

const selectedOrder = computed(() => platform.inboundOrders.find((item) => item.id === selectedId.value))
const selectedLocation = computed(() => {
  if (!selectedOrder.value) return null
  const match = platform.inventory.find((item) => item.batch === selectedOrder.value.lines[0]?.batch && item.productId === selectedOrder.value.lines[0]?.productId)
  return match ? locationById(match.locationId) : null
})

const inboundDetailColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 64 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 216 },
  { key: 'supplier', label: '供应商', type: 'stack', width: 140 },
  { key: 'batch', label: '批次', type: 'mono', width: 104 },
  { key: 'planned', label: '计划', type: 'qty', align: 'right', width: 60 },
  { key: 'received', label: '实收', type: 'qty', align: 'right', width: 60 },
  { key: 'passed', label: '合格', type: 'qty', align: 'right', width: 60 },
  { key: 'result', label: '质检 / 上架', type: 'badge', width: 88 },
]

const detailConfig = computed(() => {
  const order = selectedOrder.value
  if (!order) return null
  return {
    eyebrow: 'INBOUND DETAIL',
    title: order.id,
    subtitle: `${order.type} · ${order.sourceNo} · ${order.createdBy || '系统'} 创建`,
    status: order.status,
    statusTone: ORDER_STATUS_TONE[order.status] || 'neutral',
    statusNote: `计划到货 ${order.eta} · ${order.source}`,
    metrics: [
      { label: '商品行数', value: order.lines.length, unit: '行' },
      { label: '计划数量', value: order.plannedQty },
      { label: '实收 / 合格', value: `${order.receivedQty} / ${order.passedQty}` },
      { label: '不合格 / 已上架', value: `${order.rejectedQty} / ${order.placedQty}` },
    ],
    mainTitle: '商品明细',
    mainSubtitle: `${order.lines.length} 行 · ${compactLineSummary(order.lines, order).meta} · 合计 ${order.plannedQty} 件`,
    lineColumns: inboundDetailColumns,
    lineRows: order.lines.map((line, index) => {
      const product = productById(line.productId)
      const supplier = supplierById(line.supplierId || order.supplierId)
      const rejected = Number(line.rejectedQty || 0)
      const passed = Number(line.passedQty || 0)
      const placed = Number(line.placedQty || 0)
      const received = Number(line.receivedQty || 0)
      const planned = Number(line.plannedQty || 0)
      let result
      if (rejected > 0) result = { label: `不合格 ${rejected}`, tone: 'red' }
      else if (received < planned) result = { label: `待收 ${planned - received}`, tone: 'amber' }
      else if (placed < passed) result = { label: `待上架 ${passed - placed}`, tone: 'blue' }
      else result = { label: line.qcRequired ? '检毕已上架' : '已上架', tone: 'success' }
      return {
        id: line.id,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(product, `${product?.spec || '—'}${line.qcRequired ? ' · 需检' : ' · 免检'}`),
        supplier: { primary: supplier?.name || order.customerName || '内部来源', secondary: line.remark || supplier?.code || '—' },
        batch: line.batch || '—',
        planned: { value: planned, unit: product?.unit || '件' },
        received: { value: received, unit: product?.unit || '件' },
        passed: { value: passed, unit: product?.unit || '件' },
        result,
        group: [line.qcRequired ? 'qc' : '', rejected > 0 || received < planned || placed < passed ? 'exception' : ''].filter(Boolean),
      }
    }),
    lineSearchPlaceholder: '搜索行号、商品、编码、规格、批次、供应商或来源备注',
    lineFilterOptions: [
      { value: 'all', label: '全部行' },
      { value: 'exception', label: '待收 / 待上架 / 不合格' },
      { value: 'qc', label: '需检' },
    ],
    fields: [
      { label: '供应商 / 来源单位', value: supplierById(order.supplierId)?.name || order.customerName || '内部来源' },
      { label: '收货仓库', value: `${warehouseById(order.warehouseId)?.name || '—'}${selectedLocation.value ? ` · 首次上架 ${selectedLocation.value.code}` : ''}` },
      { label: '搬运终点', value: typeof order.transportDestination === 'object' ? order.transportDestination?.label || '—' : order.transportDestination || '—' },
      { label: '关联搬运任务', value: order.transportTaskId || '未发起' },
      { label: '来源单据', value: order.sourceNo },
      { label: '质检策略', value: order.lines.some((line) => line.qcRequired) ? '含需检商品行' : '整单免检' },
      ...(order.remark ? [{ label: '整单备注', value: order.remark }] : []),
    ],
    relatedTitle: '执行信息',
    relatedFields: [
      { label: '供应商覆盖', value: `${compactLineSummary(order.lines, order).supplierCount} 家` },
      { label: '现场执行', value: 'PDA 收货、质检、上架' },
      { label: '标签数量', value: `${order.lines.reduce((sum, line) => sum + Number(line.plannedQty || 0), 0)} 张` },
    ],
    timelineTitle: '单据轨迹',
    timeline: order.timeline || [],
    footerNote: '现场动作请在独立 PDA 端完成',
  }
})

function makeLine(source = {}) {
  const product = productById(source.productId)
  return {
    _key: ++lineKey,
    productId: source.productId || '',
    plannedQty: source.plannedQty || 1,
    batch: source.batch || '',
    qcRequired: source.qcRequired ?? product?.qc ?? true,
    remark: source.remark || '',
    sourceNo: source.sourceNo || '',
    sourceLineNo: source.sourceLineNo || '',
  }
}

function applySource(docId) {
  const doc = currentDocs.value.find((item) => item.id === docId)
  if (!doc) {
    editor.party = ''
    editor.supplierId = ''
    editor.lines = [makeLine()]
    return
  }
  editor.warehouseId = doc.warehouseId
  editor.party = doc.party || ''
  editor.supplierId = doc.supplierId || ''
  editor.lines = doc.lines.length ? doc.lines.map((line, index) => makeLine({ ...line, sourceNo: doc.id, sourceLineNo: String((index + 1) * 10) })) : [makeLine()]
}

function onTypeChange() {
  const first = currentDocs.value[0]
  editor.sourceDocId = first?.id || ''
  editor.remark = ''
  applySource(editor.sourceDocId)
}

function toggleMergeInbound(order) {
  if (order.status !== '待上架') return
  mergeSelectedIds.value = mergeSelectedIds.value.includes(order.id) ? mergeSelectedIds.value.filter((id) => id !== order.id) : [...mergeSelectedIds.value, order.id]
}
function submitInboundMerge() {
  if (mergeSelectedIds.value.length < 2) return pc.notify('请至少选择两张待上架入库单合并发起搬运', 'warning')
  const result = mergeInboundOrdersForTransport(mergeSelectedIds.value, { priority: mergeForm.priority, fromLabel: '入库交接点', toLabel: '上架目标库位（PDA备货确认）', requiresConfirm: true }, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`已合并 ${mergeSelectedIds.value.length} 张入库单为 ${result.task.id}，共 ${result.task.lineCount} 行；由PDA备货员扫码确认`, 'success')
  mergeOpen.value = false
  mergeSelectedIds.value = []
}
function openCreate() {
  editingId.value = ''
  Object.assign(editor, {
    type: '生产完工入库',
    warehouseId: 'wh2',
    eta: '2026-09-07',
    sourceDocId: 'MO-260906-008',
    party: '压铸车间',
    supplierId: '',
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
function openEditInbound() {
  const order = selectedOrder.value
  if (!order) return
  if (['已完成', '已关闭'].includes(order.status) || Number(order.receivedQty || 0) > 0 || Number(order.placedQty || 0) > 0) return pc.notify('已收货或已完成的入库单不能编辑', 'warning')
  editingId.value = order.id
  Object.assign(editor, { type: order.type, warehouseId: order.warehouseId, eta: order.eta?.slice(0, 10) || '2026-09-07', sourceDocId: order.sourceNo || currentDocs.value[0]?.id || '', party: order.customerName || supplierById(order.supplierId)?.name || '内部来源', supplierId: order.supplierId || '', remark: order.remark || '', createTransportTask: order.createTransportTask !== false, destinationAreaId: editor.destinationAreaId, destinationLocationId: editor.destinationLocationId, lines: order.lines.map((line) => ({ ...line, _key: ++lineKey })) })
  editorOpen.value = true
  selectedId.value = ''
}
function removeInbound() {
  const order = selectedOrder.value
  if (!order) return
  const result = deleteInboundOrder(order.id, pc.account.value.displayName)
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
    pc.notify('请输入大于 0 的批量计划数量', 'warning')
    return
  }
  if (!editorLineEntries.value.length) {
    pc.notify('当前筛选结果没有商品明细', 'warning')
    return
  }
  editorLineEntries.value.forEach(({ line }) => {
    line.plannedQty = qty
  })
  pc.notify(`已将当前筛选结果 ${editorLineEntries.value.length} 行的计划数量设为 ${qty}`, 'success')
}

function removeLine(key) {
  if (editor.lines.length === 1) {
    pc.notify('入库订单至少保留一条商品明细', 'warning')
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
  pickerLine.value.qcRequired = product.qc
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
      existing.plannedQty = Number(existing.plannedQty || 0) + Number(source.plannedQty || 0)
      existing.remark = [existing.remark, source.remark].filter(Boolean).join('；')
    } else {
      editor.lines.push(makeLine({ ...source, productId: source.productId, qcRequired: source.qcRequired ?? product.qc }))
    }
  }
}

function importFromOrders(orders) {
  const imported = []
  orders.forEach((order) => {
    order.lines.forEach((line, index) => {
      const product = productById(line.productId)
      imported.push({
        productId: line.productId,
        plannedQty: Number(line.plannedQty ?? line.qty ?? 0),
        batch: line.batch || '',
        qcRequired: line.qcRequired ?? product?.qc ?? true,
        remark: [order.id, line.remark].filter(Boolean).join(' · '),
        sourceNo: order.id,
        sourceLineNo: String((index + 1) * 10),
      })
    })
  })
  editor.lines = []
  appendImportedLines(imported)
  orderImportOpen.value = false
  pc.notify(`已从 ${orders.length} 张来源订单合并导入 ${imported.length} 条商品明细`, 'success')
}

function importFromProducts(products) {
  appendImportedLines(
    products.map((product) => ({
      productId: product.id,
      plannedQty: 1,
      batch: '',
      qcRequired: product.qc,
      remark: '批量选品导入',
      sourceNo: '批量选品',
    })),
  )
  batchProductOpen.value = false
  pc.notify(`已批量导入 ${products.length} 个商品，数量默认为 1，可在明细中批量修改`, 'success')
}

function importFromCsv(rows) {
  const imported = []
  const invalid = []
  rows.forEach((row, index) => {
    const code = String(row['商品编码'] || '').trim().toUpperCase()
    const product = platform.products.find((item) => item.code.toUpperCase() === code)
    const qty = Number(row['数量'])
    if (!product || !Number.isFinite(qty) || qty <= 0) {
      invalid.push(`第 ${index + 2} 行`)
      return
    }
    const qcText = String(row['是否质检'] || '').trim().toLowerCase()
    imported.push({
      productId: product.id,
      plannedQty: qty,
      batch: String(row['批次号'] || '').trim(),
      qcRequired: qcText ? ['是', 'y', 'yes', '1', 'true', '需检'].includes(qcText) : product.qc,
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
    ['行号', '商品编码', '商品名称', '规格型号', '单位', '批次号', '计划数量', '是否质检', '行备注', '来源单据'],
    editor.lines.map((line, index) => [
      (index + 1) * 10,
      productById(line.productId)?.code || '',
      productById(line.productId)?.name || '',
      productById(line.productId)?.spec || '',
      productById(line.productId)?.unit || '',
      line.batch || autoBatch(line),
      line.plannedQty,
      line.qcRequired ? '是' : '否',
      line.remark || '',
      line.sourceNo || '',
    ]),
  )
  pc.notify(`已导出 ${editor.lines.length} 条商品明细`, 'success')
}

function autoBatch(line) {
  const index = editor.lines.findIndex((item) => item._key === line._key)
  return `L260907-${String(nextSeq.value).padStart(3, '0')}-${String(index + 1).padStart(2, '0')}`
}

function validateEditor() {
  if (!editor.warehouseId || !editor.eta) return '请选择收货仓库和计划到货日期'
  if (editor.type !== '其他入库' && !editor.sourceDocId) return '请选择来源业务单据'
  if (!editor.lines.length) return '请至少添加一条商品明细'
  for (let index = 0; index < editor.lines.length; index++) {
    const line = editor.lines[index]
    if (!line.productId) return `第 ${index + 1} 行尚未选择商品`
    if (!Number.isFinite(Number(line.plannedQty)) || Number(line.plannedQty) <= 0) return `第 ${index + 1} 行计划数量必须大于 0`
  }
  return ''
}

function saveInbound(draft = false) {
  const error = validateEditor()
  if (error) {
    pc.notify(error, 'danger')
    return
  }
  const doc = currentDocs.value.find((item) => item.id === editor.sourceDocId)
  if (editingId.value) {
    const updated = updateInboundOrder(editingId.value, { remark: editor.remark, eta: editor.eta, lines: editor.lines.map((line) => ({ id: line.id, lineNo: line.lineNo, productId: line.productId, plannedQty: Number(line.plannedQty), batch: line.batch, qcRequired: line.qcRequired, remark: line.remark })) }, pc.account.value.displayName)
    if (!updated.ok) return pc.notify(updated.message, 'danger')
    pc.notify(`${updated.order.id} 已修改并同步未执行搬运任务`, 'success')
    closeEditor()
    selectedId.value = updated.order.id
    return
  }
  const result = createDirectInbound(
    {
      type: editor.type,
      warehouseId: editor.warehouseId,
      eta: editor.eta,
      source: doc?.id ? `来源单据 ${doc.id}` : '仓储 PC 直接创建',
      sourceNo: doc?.id || '',
      party: editor.party,
      customerName: editor.type === '销售退货入库' ? editor.party : '',
      supplierId: editor.supplierId,
      remark: editor.remark,
      draft,
      createTransportTask: editor.createTransportTask,
      transportDestination: {
        label: `${warehouseById(editor.warehouseId)?.name || ''} / ${areaById(editor.destinationAreaId)?.name || ''} / ${locationById(editor.destinationLocationId)?.code || '目标库位待定'}`,
        areaId: editor.destinationAreaId,
        locationId: editor.destinationLocationId,
        node: editor.destinationLocationId === 'lA03' ? 'N-A01' : 'N-MID',
      },
      lines: editor.lines.map((line) => ({
        productId: line.productId,
        plannedQty: Number(line.plannedQty),
        batch: line.batch,
        qcRequired: line.qcRequired,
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

function typeLabel(type) {
  return { 生产完工入库: '生产车间', 销售退货入库: '退货客户', 采购退货重新入库: '供应商', 其他入库: '来源单位 / 部门' }[type] || '来源单位'
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">仓储执行 · 所有入库来源</div>
        <h1>入库订单</h1>
        <p>采购来源由采购计划自动生成；生产完工、销售退货、其他入库在完整订单工作台中创建，支持多商品行、行级批次与质检。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportInboundReport"><Download :size="16" />导出报表</button><button class="button secondary" @click="mergeOpen = !mergeOpen">合并发起搬运</button><button class="button primary" @click="openCreate"><Plus :size="16" />新建入库订单</button></div>
    </div>
    <section v-if="mergeOpen" class="panel" style="padding:14px 18px;display:flex;flex-wrap:wrap;gap:12px;align-items:end">
      <div style="flex:1 1 100%;font-weight:700">合并入库搬运：勾选多张已完成收货质检、状态为待上架的入库单，统一安排上架搬运；容器和目标库位由PDA备货时确认。</div>
      <label class="report-select"><span>优先级</span><select v-model="mergeForm.priority"><option value="normal">普通</option><option value="high">加急</option><option value="urgent">急单</option></select></label>
      <button class="button primary" @click="submitInboundMerge">确认合并发起（已选 {{ mergeSelectedIds.length }} 张）</button>
    </section>

    <section class="panel module-panel">
      <div class="list-toolbar">
        <div class="ledger-tabs order-filter-tabs">
          <button :class="{ active: filter === 'all' }" @click="filter = 'all'">全部 <span>{{ counts.all }}</span></button>
          <button :class="{ active: filter === 'pending' }" @click="filter = 'pending'">待执行 <span>{{ counts.pending }}</span></button>
          <button :class="{ active: filter === 'qc' }" @click="filter = 'qc'">待质检 <span>{{ counts.qc }}</span></button>
          <button :class="{ active: filter === 'done' }" @click="filter = 'done'">已完成 <span>{{ counts.done }}</span></button>
        </div>
        <label class="search-box order-search"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索入库单、商品、批次、供应商或来源单" /><button v-if="query" type="button" aria-label="清空搜索" @click="query = ''"><X :size="14" /></button></label>
      </div>
      <ReportFilterBar :result-count="filteredOrders.length" :total="platform.inboundOrders.length" :active="inboundFiltersActive" @reset="resetInboundFilters">
        <label class="report-select"><span>入库类型</span><select v-model="typeFilter"><option value="all">全部类型</option><option v-for="type in inboundTypes" :key="type" :value="type">{{ type }}</option></select></label>
        <label class="report-select"><span>收货仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" />
          <select v-model="dateField" aria-label="入库时间类型"><option value="created">创建日期</option><option value="eta">计划到货日期</option><option value="completed">完成 / 到货日期</option></select>
          <input v-model="dateFrom" type="date" aria-label="入库日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="入库日期结束" />
        </div>
      </ReportFilterBar>

      <div class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th v-if="mergeOpen">选择</th><th>入库订单</th><th>类型 / 来源</th><th>商品明细</th><th>供应商 / 来源单位</th><th class="align-right">计划数量</th><th class="align-right">实收 / 合格</th><th>收货仓库</th><th>状态</th><th></th></tr></thead>
          <tbody>
            <tr v-for="order in pagedInboundOrders" :key="order.id" class="clickable-row" @click="selectedId = order.id">
              <td v-if="mergeOpen" @click.stop><input type="checkbox" :disabled="order.status !== '待上架'" :checked="mergeSelectedIds.includes(order.id)" :aria-label="`选择合并入库单 ${order.id}`" @change="toggleMergeInbound(order)" /></td>
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.createdAt }} · {{ order.createdBy || '系统' }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ order.type }}</strong><span>{{ order.source }}</span></div></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><PackageCheck :size="16" /></span><div class="order-lines-summary"><strong>{{ compactLineSummary(order.lines, order).title }}</strong><span>{{ compactLineSummary(order.lines, order).meta }}</span></div></div></td>
              <td><div class="cell-primary"><strong>{{ supplierById(order.supplierId)?.name || order.customerName || '内部来源' }}</strong><span>{{ order.sourceNo }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ order.plannedQty }}</strong><span>{{ productById(order.lines[0]?.productId)?.unit || '件' }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.receivedQty }} / {{ order.passedQty }}</strong><span>{{ productById(order.lines[0]?.productId)?.unit || '件' }}</span></td>
              <td>{{ warehouseById(order.warehouseId)?.name }}</td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td><button class="text-button" @click.stop="selectedId = order.id">详情</button></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!filteredOrders.length" class="empty-state"><span><Search :size="24" /></span><strong>没有匹配的入库订单</strong><p>调整筛选或搜索条件。</p><button class="button secondary small" @click="query = ''; filter = 'all'">清除筛选</button></div>
      </div>
      <TablePager v-model:page="inboundPage" v-model:page-size="inboundPageSize" :total="inboundTotal" />
    </section>

    <div class="module-note"><Info :size="16" /><span>单据编号由系统按规则生成，业务人员只能选择来源业务单据，不能手工修改内部单号。PDA 负责实收、质检、上架并更新本页状态。</span></div>

    <!-- Full-page inbound order workbench -->
    <Teleport to="body">
      <div v-if="editorOpen" class="order-editor-backdrop">
        <section class="order-editor">
          <header class="order-editor-head workspace-head">
            <div class="order-editor-title">
              <button class="icon-button" aria-label="返回入库订单" @click="closeEditor"><ArrowLeft :size="19" /></button>
              <div><span class="panel-kicker">{{ editingId ? 'EDIT INBOUND ORDER' : 'NEW INBOUND ORDER' }}</span><h2>{{ editingId ? `编辑入库订单 ${editingId}` : '新建入库订单' }}</h2><p>{{ editingId ? '修改数量、批次或备注后保存，未执行的关联搬运任务同步更新。' : '先确认来源和仓库，再维护商品明细；提交后由 PDA 执行。' }}</p></div>
            </div>
            <div class="order-editor-meta">
              <div><small>系统单号</small><strong>{{ nextOrderNo }}</strong><em>保存后自动生成</em></div>
              <div><small>制单人</small><strong>{{ pc.account.value.displayName }}</strong><em>{{ pc.account.value.username }}</em></div>
              <div><small>业务日期</small><strong>2026-09-07</strong><em>白班</em></div>
              <span class="status-pill tone-neutral">草稿</span>
            </div>
          </header>

          <div class="order-editor-steps">
            <div class="active"><span>1</span><div><strong>基本信息</strong><small>类型、仓库、来源单据</small></div></div>
            <ChevronRight :size="17" />
            <div class="active"><span>2</span><div><strong>商品明细</strong><small>多商品、多批次、行级质检</small></div></div>
            <ChevronRight :size="17" />
            <div><span>3</span><div><strong>提交下达</strong><small>生成单号并同步 PDA / PC</small></div></div>
          </div>

          <div class="order-editor-body">
            <section class="editor-section">
              <div class="editor-section-head"><div><span>01</span><strong>基本信息</strong></div><small>内部单号自动生成，来源业务单据通过选择带入</small></div>
              <div class="order-basic-grid">
                <label class="form-field"><span>入库类型 <b>*</b></span><select v-model="editor.type" @change="onTypeChange"><option v-for="type in types" :key="type">{{ type }}</option></select></label>
                <label class="form-field"><span>收货仓库 <b>*</b></span><select v-model="editor.warehouseId" @change="resetInboundDestination"><option v-for="wh in platform.warehouses" :key="wh.id" :value="wh.id">{{ wh.name }} · {{ wh.type }}</option></select></label>
                <label class="form-field"><span>计划到货日期 <b>*</b></span><input v-model="editor.eta" type="date" /></label>
                <label class="form-field"><span>{{ typeLabel(editor.type) }} <b v-if="editor.type !== '其他入库'">*</b></span><input v-model="editor.party" type="text" :disabled="editor.type !== '其他入库'" :placeholder="editor.type === '其他入库' ? '请输入来源部门或单位' : ''" /></label>
                <label class="form-field span-2"><span>{{ editor.type === '其他入库' ? '来源业务单据（无）' : '来源业务单据' }} <b v-if="editor.type !== '其他入库'">*</b></span><select v-if="editor.type !== '其他入库'" v-model="editor.sourceDocId" @change="applySource(editor.sourceDocId)"><option v-for="doc in currentDocs" :key="doc.id" :value="doc.id">{{ doc.label }}</option></select><input v-else value="无来源单据 · 仓储直接创建" type="text" disabled /></label>
                <label class="form-field"><span>搬运目标库区 <b>*</b></span><select v-model="editor.destinationAreaId" @change="resetInboundDestinationLocation"><option value="">请选择</option><option v-for="area in destinationAreas" :key="area.id" :value="area.id">{{ area.name }} · {{ area.type }}</option></select></label>
                <label class="form-field"><span>搬运目标库位 <b>*</b></span><select v-model="editor.destinationLocationId"><option value="">请选择</option><option v-for="loc in destinationLocations" :key="loc.id" :value="loc.id">{{ loc.code }} · {{ loc.type }}</option></select></label>
                <label class="form-field span-2" style="flex-direction:row;align-items:center;gap:8px;padding-top:22px"><input v-model="editor.createTransportTask" type="checkbox" style="width:16px;height:16px" /><span style="color:var(--teal);font-weight:700;font-size:12px">立即创建搬运任务（默认勾选；收货质检前待前置）</span></label>
                <label class="form-field span-2"><span>整单备注</span><input v-model="editor.remark" type="text" placeholder="例如：返修后重新入库，需重点检查外观与尺寸" /></label>
              </div>
              <div class="editor-inline-note"><Info :size="15" /><span>切换入库类型后，来源单据选项及可带入的商品行会随之变化。来源单号不可手工填写。</span></div>
            </section>

            <section class="editor-section lines-section">
              <div class="editor-section-head">
                <div><span>02</span><strong>商品明细</strong><em>{{ editor.lines.length }} 行 · {{ unitSummary }}</em></div>
                <div class="line-toolbar-actions">
                  <button class="button secondary small" @click="orderImportOpen = true"><FileText :size="15" />按订单导入</button>
                  <button class="button secondary small" @click="batchProductOpen = true"><Boxes :size="15" />按商品批量选</button>
                  <button class="button secondary small" @click="csvImportOpen = true"><Upload :size="15" />导入明细</button>
                  <button class="button secondary small" @click="exportCurrentLines"><Download :size="15" />导出明细</button>
                  <button class="button primary small" @click="addLine"><Plus :size="15" />添加空行</button>
                </div>
              </div>
              <div class="line-workbench-bar">
                <label class="line-table-search">
                  <Search :size="15" />
                  <input v-model="editorLineQuery" type="search" placeholder="在本单中搜索商品、编码、规格、批次、备注或来源单" />
                  <button v-if="editorLineQuery" type="button" aria-label="清空编辑明细搜索" @click="editorLineQuery = ''"><X :size="13" /></button>
                </label>
                <div class="line-table-filters">
                  <button :class="{ active: editorLineFilter === 'all' }" @click="editorLineFilter = 'all'">全部 {{ editor.lines.length }}</button>
                  <button :class="{ active: editorLineFilter === 'qc' }" @click="editorLineFilter = 'qc'">需检 {{ editor.lines.filter((line) => line.qcRequired).length }}</button>
                  <button :class="{ active: editorLineFilter === 'exception' }" @click="editorLineFilter = 'exception'">缺商品 / 数量异常 {{ editor.lines.filter((line) => !line.productId || Number(line.plannedQty) <= 0).length }}</button>
                </div>
                <div class="bulk-qty-tool">
                  <input v-model.number="bulkQty" type="number" min="1" placeholder="批量计划数量" aria-label="批量设置计划数量" />
                  <button class="button secondary small" @click="applyBulkQty">应用到筛选结果</button>
                </div>
              </div>
              <div class="line-grid-wrap">
                <table class="line-grid">
                  <thead><tr><th>行号</th><th class="product-col">商品 <b>*</b></th><th>规格型号</th><th>单位</th><th>批次号</th><th class="qty-col">计划数量 <b>*</b></th><th>行级质检</th><th>行备注</th><th></th></tr></thead>
                  <tbody>
                    <tr v-for="{ line, index } in pagedEditorLineEntries" :key="line._key">
                      <td><span class="line-no">{{ String((index + 1) * 10).padStart(2, '0') }}</span></td>
                      <td class="product-col"><button class="product-picker-trigger" :class="{ empty: !line.productId }" @click="openPicker(line)"><span class="mini-icon tone-teal"><PackageCheck :size="16" /></span><span v-if="productById(line.productId)"><strong>{{ productById(line.productId).name }}</strong><small>{{ productById(line.productId).code }}</small></span><span v-else><strong>点击选择商品</strong><small>搜索编码、名称或规格</small></span></button></td>
                      <td><span class="line-spec">{{ productById(line.productId)?.spec || '选择商品后自动带出' }}</span></td>
                      <td><span class="line-unit">{{ productById(line.productId)?.unit || '—' }}</span></td>
                      <td><input v-model="line.batch" class="line-input batch-input" type="text" :placeholder="`自动 ${autoBatch(line)}`" /><small v-if="productById(line.productId)?.batch" class="line-hint">批次管理商品</small></td>
                      <td><input v-model.number="line.plannedQty" class="line-input qty-input" type="number" min="1" step="1" /></td>
                      <td><label class="line-check"><input v-model="line.qcRequired" type="checkbox" /><span>{{ line.qcRequired ? '需检' : '免检' }}</span></label></td>
                      <td><input v-model="line.remark" class="line-input remark-input" type="text" placeholder="行备注（可选）" /></td>
                      <td><button class="line-delete" title="删除商品行" aria-label="删除商品行" @click="removeLine(line._key)"><Trash2 :size="16" /></button></td>
                    </tr>
                    <tr v-if="!pagedEditorLineEntries.length"><td colspan="9" class="line-grid-empty">当前筛选条件下没有商品行，请调整关键词或筛选。</td></tr>
                  </tbody>
                </table>
              </div>
              <TablePager v-if="editor.lines.length" v-model:page="editorLinePage" v-model:page-size="editorLinePageSize" :total="editorLineTotal" />
              <button class="add-line-dashed" @click="addLine"><Plus :size="17" /><span><strong>添加商品行</strong><small>同一订单可录入多个商品、多个批次，每行独立设置数量、批次与质检要求</small></span></button>
            </section>

            <section class="editor-section editor-extra-grid">
              <div class="editor-policy-card"><span class="tone-teal"><ShieldCheck :size="19" /></span><div><strong>单号与来源规则</strong><p>内部单号在下达时由系统生成；生产完工、退货等必须从有效来源单据选择，避免业务人员手工输错单号。</p></div></div>
              <div class="editor-policy-card"><span class="tone-amber"><FileText :size="19" /></span><div><strong>草稿、下达与搬运发起</strong><p>“保存草稿”不生成任务；提交下达后进入待收货。<label style="display:inline-flex;align-items:center;gap:5px;margin-top:6px;color:var(--teal);font-weight:700"><input v-model="editor.createTransportTask" type="checkbox" />立即创建搬运任务（默认勾选；收货质检完成前为待前置）</label></p></div></div>
            </section>
          </div>

          <footer class="order-editor-foot workspace-foot">
            <div class="editor-summary"><span><strong>{{ editor.lines.length }}</strong> 条商品行</span><i></i><span>计划合计 <strong>{{ unitSummary }}</strong></span><i></i><span>单号 <strong>{{ nextOrderNo }}</strong> 自动生成</span><em v-if="editor.lines.some((line) => line.qcRequired)"><ShieldCheck :size="14" />含需质检商品</em></div>
            <div class="editor-actions"><button class="button secondary" @click="closeEditor">取消</button><button v-if="!editingId" class="button secondary" @click="saveInbound(true)"><Save :size="16" />保存草稿</button><button class="button primary" @click="saveInbound(false)"><FilePlus2 :size="16" />{{ editingId ? '保存修改' : '提交并下达入库订单' }}</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <OrderImportModal
      :open="orderImportOpen"
      title="按订单选择导入入库明细"
      :subtitle="`来源类型：${editor.type} · 数据已与 ERP / MES 同步，可跨页多选并合并到当前入库订单`"
      :orders="orderImportOrders"
      @close="orderImportOpen = false"
      @confirm="importFromOrders"
    />
    <ProductBatchModal
      :open="batchProductOpen"
      title="按商品批量选择入库明细"
      :products="platform.products"
      @close="batchProductOpen = false"
      @confirm="importFromProducts"
    />
    <CsvImportModal
      :open="csvImportOpen"
      title="导入入库商品明细"
      template-name="入库商品明细导入模板.csv"
      :columns="inboundCsvColumns"
      :sample-rows="inboundCsvSample"
      :instructions="['商品编码必须是基础数据中已存在的编码，例如 MAT-304-BRG。', '数量必须为大于 0 的数字；批次号留空时由系统自动生成。', '是否质检可填“是/否”，留空时按商品默认质检属性。']"
      @close="csvImportOpen = false"
      @confirm="importFromCsv"
    />

    <!-- Product picker -->
    <Teleport to="body">
      <div v-if="pickerLineKey !== null" class="workspace-picker-backdrop">
        <section class="workspace-picker single-product-workspace product-picker-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title"><button class="icon-button" aria-label="返回入库订单编辑" @click="pickerLineKey = null"><ArrowLeft :size="19" /></button><div><span class="panel-kicker">PRODUCT CATALOG</span><h2>选择商品</h2><p>为第 {{ editor.lines.findIndex((line) => line._key === pickerLineKey) + 1 }} 行选择商品；点击商品即可带入当前入库明细行。</p></div></div>
            <div class="workspace-picker-head-actions"><button class="button secondary small" aria-label="关闭商品选择" @click="pickerLineKey = null"><X :size="15" />关闭</button></div>
          </header>
          <div class="workspace-picker-body">
            <section class="workspace-picker-panel single-product-panel">
              <ReportFilterBar :result-count="filteredProducts.length" :total="platform.products.length" :active="Boolean(productSearch)" @reset="productSearch = ''">
                <label class="search-box"><Search :size="16" /><input v-model="productSearch" type="search" placeholder="搜索商品编码、名称、规格或分类" autofocus /><button v-if="productSearch" type="button" aria-label="清空商品搜索" @click="productSearch = ''"><X :size="14" /></button></label>
              </ReportFilterBar>
              <div class="product-picker-list workspace-product-picker-list">
                <button v-for="product in filteredProducts" :key="product.id" class="product-picker-item" :class="{ selected: pickerLine?.productId === product.id }" @click="chooseProduct(product)">
                  <span class="mini-icon tone-teal"><PackageCheck :size="18" /></span>
                  <span class="product-picker-copy"><small>{{ product.code }} · {{ product.category }} · {{ supplierById(product.supplierId)?.name || '通用物料' }}</small><strong>{{ product.name }}</strong><em>{{ product.spec }} · {{ product.unit }}</em></span>
                  <span class="product-picker-tags"><i v-if="product.batch">批次</i><i v-if="product.qc">需检</i></span>
                  <CheckCircle2 v-if="pickerLine?.productId === product.id" :size="18" />
                </button>
                <div v-if="!filteredProducts.length" class="product-picker-empty"><Search :size="24" /><strong>没有匹配的商品</strong><span>请调整搜索关键词。</span></div>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><PackageCheck :size="17" /><span>当前入库单已选 <strong>{{ editor.lines.length }}</strong> 行；这里只替换第 {{ editor.lines.findIndex((line) => line._key === pickerLineKey) + 1 }} 行的商品，不改变其他明细。</span></div>
            <div><button class="button secondary" @click="pickerLineKey = null">取消</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <DetailWorkspace :open="!!selectedOrder" v-bind="detailConfig || {}" @close="selectedId = ''">
      <template #actions>
        <button class="button secondary small" @click="openEditInbound">编辑单据</button>
        <button class="button handoff small" @click="removeInbound">删除单据</button>
        <button class="button secondary small" @click="labelPrintOpen = true"><Printer :size="15" />打印标签（{{ selectedOrder?.lines.reduce((sum, line) => sum + Number(line.plannedQty || 0), 0) }} 张）</button>
      </template>
    </DetailWorkspace>

    <LabelPrintModal
      :open="labelPrintOpen"
      :order="selectedOrder"
      direction="inbound"
      @close="labelPrintOpen = false"
      @printed="handleLabelPrinted"
    />
  </section>
</template>
