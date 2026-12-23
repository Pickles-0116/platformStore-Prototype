<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  Boxes,
  Database,
  Download,
  Info,
  Layers3,
  MapPin,
  Package,
  Plus,
  Search,
  Upload,
  Warehouse,
  X,
} from 'lucide-vue-next'
import {
  areaById,
  containerById,
  createMasterRecord,
  importMasterRecords,
  locationById,
  platform,
  productById,
  supplierById,
  warehouseById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import CsvImportModal from '../components/CsvImportModal.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'

const pc = inject('pc')
const props = defineProps({ view: { type: String, default: 'master-products' } })
const activeTab = computed(() => ({ 'master-products': 'products', 'master-warehouses': 'warehouses', 'master-areas': 'areas', 'master-locations': 'locations', 'master-containers': 'containers', master: 'products' })[props.view] || 'products')
const query = ref('')
const classFilter = ref('all')
const statusFilter = ref('all')
const warehouseFilter = ref('all')
const selectedRecord = ref(null)
const createOpen = ref(false)
const csvOpen = ref(false)
const recordForm = reactive({})
const activeLabel = computed(() => ({ products: '商品', warehouses: '仓库', areas: '库区', locations: '库位', containers: '容器' })[activeTab.value] || '主数据')

const importConfigs = {
  products: {
    title: '批量导入商品主数据',
    templateName: '商品主数据导入模板.csv',
    columns: [
      { key: 'code', label: '商品编码', required: true },
      { key: 'name', label: '商品名称', required: true },
      { key: 'spec', label: '规格型号', required: true },
      { key: 'category', label: '商品分类', required: true },
      { key: 'unit', label: '基本单位', required: true },
      { key: 'supplier', label: '默认供应商编码', required: false },
      { key: 'batch', label: '批次管理', required: false },
      { key: 'qc', label: '质检要求', required: false },
      { key: 'status', label: '状态', required: false },
    ],
    sampleRows: [['MAT-DEMO-001', '示例精密垫片', '304 / φ20×2', '机加工件', '件', 'S003', '是', '否', '启用']],
    instructions: ['商品编码不能与现有商品重复；默认供应商编码必须已存在，可留空。', '批次管理、质检要求填“是/否”，状态填“启用/停用”。', '一行代表一个商品；校验失败的行会跳过并返回原因。'],
  },
  warehouses: {
    title: '批量导入仓库主数据',
    templateName: '仓库主数据导入模板.csv',
    columns: [
      { key: 'code', label: '仓库编码', required: true },
      { key: 'name', label: '仓库名称', required: true },
      { key: 'type', label: '仓库类型', required: true },
      { key: 'address', label: '地址', required: true },
      { key: 'manager', label: '负责人', required: true },
      { key: 'status', label: '状态', required: false },
    ],
    sampleRows: [['WH-03', '三号仓', '线边仓', 'B 厂区 1 号楼', '周航', '启用']],
    instructions: ['仓库编码必须唯一，仓库类型可使用原料仓、成品仓、线边仓等。', '地址和负责人必填；状态留空默认启用。'],
  },
  areas: {
    title: '批量导入库区主数据',
    templateName: '库区主数据导入模板.csv',
    columns: [
      { key: 'code', label: '库区编码', required: true },
      { key: 'name', label: '库区名称', required: true },
      { key: 'warehouse', label: '所属仓库编码', required: true },
      { key: 'type', label: '库区类型', required: true },
      { key: 'capacity', label: '容量参考', required: false },
      { key: 'route', label: '路线节点', required: false },
      { key: 'status', label: '状态', required: false },
    ],
    sampleRows: [['D', 'D区', 'WH-01', '合格存储区', '300 件', '主通道南侧', '启用']],
    instructions: ['所属仓库编码必须是系统中的有效仓库编码，例如 WH-01。', '库区编码不能重复；状态留空默认启用。'],
  },
  locations: {
    title: '批量导入库位主数据',
    templateName: '库位主数据导入模板.csv',
    columns: [
      { key: 'code', label: '库位编码', required: true },
      { key: 'area', label: '所属库区编码', required: true },
      { key: 'type', label: '库位类型', required: true },
      { key: 'capacity', label: '容量参考', required: false },
      { key: 'pickOrder', label: '拣选顺序', required: false },
      { key: 'status', label: '状态', required: false },
    ],
    sampleRows: [['D区-01', 'D', '重型货架', '120 件', '100', '启用']],
    instructions: ['所属库区编码必须是系统中的有效库区编码，例如 A、B、D。', '拣选顺序填数字；库位编码不能重复。'],
  },
  containers: {
    title: '批量导入容器主数据',
    templateName: '容器主数据导入模板.csv',
    columns: [
      { key: 'code', label: '容器编码', required: true },
      { key: 'type', label: '容器类型', required: true },
      { key: 'capacity', label: '容量', required: true },
      { key: 'status', label: '容器状态', required: false },
      { key: 'location', label: '当前库位编码', required: false },
      { key: 'product', label: '当前商品编码', required: false },
      { key: 'qty', label: '装载数量', required: false },
      { key: 'batch', label: '批次', required: false },
    ],
    sampleRows: [['CNT-P-006', '标准托盘', '60 件', '空闲', '出库暂存-01', '', '0', '']],
    instructions: ['容器编码不能重复；容器状态可填占用或空闲。', '绑定商品时，商品编码必须存在，装载数量与批次同步填写。'],
  },
}
const importConfig = computed(() => importConfigs[activeTab.value])

function defaultRecordForm(type) {
  if (type === 'products') return { code: '', name: '', spec: '', category: '机加工件', unit: '件', supplierId: '', batch: true, qc: false, template: '物料标准标签', status: '启用' }
  if (type === 'warehouses') return { code: '', name: '', type: '原料及通用件仓', address: '', manager: '', status: '启用' }
  if (type === 'areas') return { code: '', name: '', warehouseId: platform.warehouses[0]?.id || '', type: '合格存储区', capacity: '', route: '', status: '启用' }
  if (type === 'locations') return { code: '', areaId: platform.areas[0]?.id || '', type: '重型货架', capacity: '', pickOrder: (platform.locations.length + 1) * 10, status: '启用' }
  return { code: '', type: '标准托盘', capacity: '60 件', status: '空闲', locationId: '', productId: '', qty: 0, batch: '' }
}

function openCreate() {
  Object.keys(recordForm).forEach((key) => delete recordForm[key])
  Object.assign(recordForm, defaultRecordForm(activeTab.value))
  createOpen.value = true
}
function submitRecord() {
  const result = createMasterRecord(activeTab.value, { ...recordForm }, pc.account.value.displayName)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  createOpen.value = false
  pc.notify(`${activeLabel.value} ${result.record.code} 已新增并写入共享主数据`, 'success')
}
function importMasterRows(rows) {
  const result = importMasterRecords(activeTab.value, rows, pc.account.value.displayName)
  csvOpen.value = false
  if (!result.created.length) {
    pc.notify(result.errors[0] || result.message || '导入失败', 'danger')
    return
  }
  pc.notify(`已导入 ${result.created.length} 条${activeLabel.value}主数据${result.errors.length ? `，跳过 ${result.errors.length} 条异常数据` : ''}`, result.errors.length ? 'warning' : 'success')
}

const tabs = computed(() => {
  const base = [
    { id: 'products', label: '商品', icon: Boxes, count: platform.products.length },
    { id: 'warehouses', label: '仓库', icon: Warehouse, count: platform.warehouses.length },
  ]
  if (pc.role.value !== 'manual_admin') {
    base.push({ id: 'areas', label: '库区', icon: Layers3, count: platform.areas.length })
  }
  base.push(
    { id: 'locations', label: '库位', icon: MapPin, count: platform.locations.length },
    { id: 'containers', label: '容器', icon: Package, count: platform.containers.length },
  )
  return base
})

function keywordMatch(values) {
  const keyword = query.value.trim().toLowerCase()
  return !keyword || values.join(' ').toLowerCase().includes(keyword)
}

const productRows = computed(() => platform.products.filter((item) => keywordMatch([item.code, item.name, item.spec, item.category]) && (classFilter.value === 'all' || item.category === classFilter.value) && (statusFilter.value === 'all' || item.status === statusFilter.value)))
const warehouseRows = computed(() => platform.warehouses.filter((item) => keywordMatch([item.code, item.name, item.type, item.address]) && (classFilter.value === 'all' || item.type === classFilter.value) && (statusFilter.value === 'all' || item.status === statusFilter.value)))
const areaRows = computed(() => platform.areas.filter((item) => keywordMatch([item.code, item.name, item.type, warehouseById(item.warehouseId)?.name || '']) && (classFilter.value === 'all' || item.type === classFilter.value) && (warehouseFilter.value === 'all' || item.warehouseId === warehouseFilter.value) && (statusFilter.value === 'all' || item.status === statusFilter.value)))
const locationRows = computed(() => platform.locations.filter((item) => keywordMatch([item.code, item.type, areaById(item.areaId)?.name || '', warehouseById(areaById(item.areaId)?.warehouseId)?.name || '']) && (classFilter.value === 'all' || item.type === classFilter.value) && (warehouseFilter.value === 'all' || areaById(item.areaId)?.warehouseId === warehouseFilter.value) && (statusFilter.value === 'all' || item.status === statusFilter.value)))
const containerRows = computed(() => platform.containers.filter((item) => keywordMatch([item.code, item.type, item.status, productById(item.productId)?.name || '']) && (classFilter.value === 'all' || item.type === classFilter.value) && (statusFilter.value === 'all' || item.status === statusFilter.value)))
const currentRows = computed(() => ({ products: productRows, warehouses: warehouseRows, areas: areaRows, locations: locationRows, containers: containerRows })[activeTab.value]?.value || [])
const totalRows = computed(() => ({ products: platform.products, warehouses: platform.warehouses, areas: platform.areas, locations: platform.locations, containers: platform.containers })[activeTab.value] || [])
const classOptions = computed(() => (activeTab.value === 'products' ? [...new Set(platform.products.map((item) => item.category).filter(Boolean))] : activeTab.value === 'warehouses' ? [...new Set(platform.warehouses.map((item) => item.type).filter(Boolean))] : activeTab.value === 'areas' ? [...new Set(platform.areas.map((item) => item.type).filter(Boolean))] : activeTab.value === 'locations' ? [...new Set(platform.locations.map((item) => item.type).filter(Boolean))] : [...new Set(platform.containers.map((item) => item.type).filter(Boolean))]))
const statusOptions = computed(() => (activeTab.value === 'containers' ? ['占用', '空闲'] : ['启用', '停用']))
const classLabel = computed(() => (activeTab.value === 'products' ? '商品分类' : activeTab.value === 'warehouses' ? '仓库类型' : '类型'))
const filtersActive = computed(() => Boolean(query.value || classFilter.value !== 'all' || statusFilter.value !== 'all' || (['areas', 'locations'].includes(activeTab.value) && warehouseFilter.value !== 'all')))
function resetFilters() {
  query.value = ''
  classFilter.value = 'all'
  statusFilter.value = 'all'
  warehouseFilter.value = 'all'
}
watch(activeTab, () => {
  resetFilters()
  page.value = 1
})
watch([query, classFilter, statusFilter, warehouseFilter], () => {
  page.value = 1
})
const { page, pageSize, paged, total } = usePagination(currentRows, 8)

function exportCurrent() {
  if (activeTab.value === 'products') downloadCsv('商品主数据.csv', ['商品编码', '商品名称', '规格', '分类', '单位', '批次', '质检', '状态'], currentRows.value.map((item) => [item.code, item.name, item.spec, item.category, item.unit, item.batch ? '是' : '否', item.qc ? '是' : '否', item.status]))
  else if (activeTab.value === 'warehouses') downloadCsv('仓库主数据.csv', ['仓库编码', '仓库名称', '类型', '地址', '负责人', '状态'], currentRows.value.map((item) => [item.code, item.name, item.type, item.address, item.manager, item.status]))
  else if (activeTab.value === 'areas') downloadCsv('库区主数据.csv', ['库区编码', '名称', '仓库', '类型', '容量', '路线节点', '状态'], currentRows.value.map((item) => [item.code, item.name, warehouseById(item.warehouseId)?.name, item.type, item.capacity, item.route, item.status]))
  else if (activeTab.value === 'locations') downloadCsv('库位主数据.csv', ['库位编码', '仓库', '库区', '类型', '容量', '拣选顺序', '状态'], currentRows.value.map((item) => [item.code, warehouseById(areaById(item.areaId)?.warehouseId)?.name, areaById(item.areaId)?.name, item.type, item.capacity, item.pickOrder, item.status]))
  else downloadCsv('容器主数据.csv', ['容器编码', '类型', '容量', '状态', '当前位置', '当前商品', '数量'], currentRows.value.map((item) => [item.code, item.type, item.capacity, item.status, locationById(item.locationId)?.code, productById(item.productId)?.name || '', item.qty]))
  pc.notify(`已导出 ${currentRows.value.length} 条主数据`, 'success')
}

const detailConfig = computed(() => {
  if (!selectedRecord.value) return null
  const { type, item } = selectedRecord.value
  if (type === 'products') {
    const stocks = platform.inventory.filter((row) => row.productId === item.id)
    return {
      eyebrow: 'PRODUCT MASTER DETAIL',
      title: item.name,
      subtitle: `${item.code} · ${item.category} · ${item.spec}`,
      status: item.status,
      statusTone: 'success',
      statusNote: `${item.batch ? '批次管理' : '非批次管理'} · ${item.qc ? '需要质检' : '免检商品'}`,
      metrics: [
        { label: '库存批次', value: stocks.length, unit: '批' },
        { label: '可用数量', value: stocks.filter((r) => r.status === '可用').reduce((sum, r) => sum + r.qty, 0), unit: item.unit },
        { label: '所在仓库', value: new Set(stocks.map((r) => r.warehouseId)).size, unit: '个' },
        { label: '默认标签', value: item.template },
      ],
      mainTitle: '商品档案与库存分布',
      mainSubtitle: `${item.code} · ${stocks.length} 个库存批次`,
      cards: [
        { index: '01', title: '基础规格', badge: item.category, fields: [{ label: '商品编码', value: item.code }, { label: '商品名称', value: item.name }, { label: '规格型号', value: item.spec, wide: true }, { label: '商品分类', value: item.category }, { label: '基本单位', value: item.unit }, { label: '默认标签模板', value: item.template }, { label: '默认供应商', value: supplierById(item.supplierId)?.name || '未指定', wide: true }] },
        { index: '02', title: '业务规则', fields: [{ label: '批次管理', value: item.batch ? '启用' : '不启用' }, { label: '质检要求', value: item.qc ? '需质检' : '免检' }, { label: '主数据状态', value: item.status }, { label: '库存状态', value: stocks.some((r) => r.status === '待检') ? '存在待检批次' : '全部为可用或零库存', wide: true }] },
        ...stocks.map((row, index) => ({ index: String((index + 3) * 10), title: `${warehouseById(row.warehouseId)?.name} · ${locationById(row.locationId)?.code}`, subtitle: containerById(row.containerId)?.code || '无容器 · 直接上架', badge: row.status, badgeTone: row.status === '可用' ? 'success' : 'warning', fields: [{ label: '批次', value: row.batch }, { label: '账面数量', value: `${row.qty} ${item.unit}` }, { label: '库位类型', value: locationById(row.locationId)?.type || '—' }, { label: '最近更新', value: row.updatedAt }] })),
      ],
      fields: [{ label: '商品 ID', value: item.id }, { label: '分类', value: item.category }, { label: '基本单位', value: item.unit }, { label: '批次/质检', value: `${item.batch ? '批次' : '非批次'} / ${item.qc ? '需检' : '免检'}` }],
      relatedTitle: '库存口径',
      relatedFields: [{ label: '库存批次数', value: stocks.length }, { label: '待检批次数', value: stocks.filter((r) => r.status === '待检').length }, { label: '主数据状态', value: item.status }],
    }
  }
  if (type === 'warehouses') {
    const areas = platform.areas.filter((row) => row.warehouseId === item.id)
    const locations = platform.locations.filter((row) => areas.some((area) => area.id === row.areaId))
    const stocks = platform.inventory.filter((row) => row.warehouseId === item.id)
    return {
      eyebrow: 'WAREHOUSE DETAIL', title: item.name, subtitle: `${item.code} · ${item.type} · ${item.address}`, status: item.status, statusTone: 'success', statusNote: `负责人 ${item.manager}`,
      metrics: [{ label: '库区', value: areas.length, unit: '个' }, { label: '库位', value: locations.length, unit: '个' }, { label: '库存批次', value: stocks.length, unit: '批' }, { label: '启用库位', value: locations.filter((r) => r.status === '启用').length, unit: '个' }],
      mainTitle: '仓库下空间配置', mainSubtitle: `${areas.length} 个库区 · ${locations.length} 个库位`,
      cards: [{ index: '01', title: '仓库主档', badge: item.type, fields: [{ label: '仓库编码', value: item.code }, { label: '仓库名称', value: item.name }, { label: '仓库类型', value: item.type }, { label: '负责人', value: item.manager }, { label: '地址', value: item.address, wide: true }] }, ...areas.map((area, index) => ({ index: String((index + 2) * 10), title: area.name, subtitle: warehouseById(area.warehouseId)?.name, badge: area.type, fields: [{ label: '库区编码', value: area.code }, { label: '容量参考', value: area.capacity }, { label: '路线节点', value: area.route }, { label: '库位数量', value: locations.filter((loc) => loc.areaId === area.id).length }, { label: '状态', value: area.status }] }))],
      fields: [{ label: '仓库 ID', value: item.id }, { label: '类型', value: item.type }, { label: '负责人', value: item.manager }, { label: '状态', value: item.status }],
      relatedFields: [{ label: '库存批次数', value: stocks.length }, { label: '可用库存合计', value: stocks.filter((r) => r.status === '可用').reduce((sum, r) => sum + r.qty, 0) }, { label: '启用库区', value: areas.filter((r) => r.status === '启用').length }],
    }
  }
  if (type === 'areas') {
    const wh = warehouseById(item.warehouseId)
    const locations = platform.locations.filter((row) => row.areaId === item.id)
    const stocks = platform.inventory.filter((row) => row.areaId === item.id)
    return {
      eyebrow: 'AREA DETAIL', title: item.name, subtitle: `${wh?.name} · ${item.type}`, status: item.status, statusTone: 'success', statusNote: `路线节点 ${item.route}`,
      metrics: [{ label: '库位数量', value: locations.length, unit: '个' }, { label: '库存批次', value: stocks.length, unit: '批' }, { label: '容量参考', value: item.capacity }, { label: '状态', value: item.status }],
      mainTitle: '库区下库位配置', mainSubtitle: `${item.code} · ${locations.length} 个库位`,
      cards: [{ index: '01', title: '库区主档', badge: item.type, fields: [{ label: '库区编码', value: item.code }, { label: '所属仓库', value: wh?.name }, { label: '库区类型', value: item.type }, { label: '容量参考', value: item.capacity }, { label: '路线节点', value: item.route, wide: true }] }, ...locations.map((loc, index) => ({ index: String((index + 2) * 10), title: loc.code, subtitle: `${loc.type} · 容量 ${loc.capacity}`, badge: loc.status, badgeTone: 'success', fields: [{ label: '库位类型', value: loc.type }, { label: '容量参考', value: loc.capacity }, { label: '拣选顺序', value: loc.pickOrder }, { label: '库存批次', value: stocks.filter((r) => r.locationId === loc.id).length }] }))],
      fields: [{ label: '库区 ID', value: item.id }, { label: '所属仓库', value: wh?.name }, { label: '类型', value: item.type }, { label: '状态', value: item.status }],
      relatedFields: [{ label: '库位数', value: locations.length }, { label: '启用库位', value: locations.filter((r) => r.status === '启用').length }, { label: '库存批次数', value: stocks.length }],
    }
  }
  if (type === 'locations') {
    const area = areaById(item.areaId)
    const wh = warehouseById(area?.warehouseId)
    const stocks = platform.inventory.filter((row) => row.locationId === item.id)
    return {
      eyebrow: 'LOCATION DETAIL', title: item.code, subtitle: `${wh?.name} · ${area?.name} · ${item.type}`, status: item.status, statusTone: 'success', statusNote: `容量参考 ${item.capacity}`,
      metrics: [{ label: '库存批次', value: stocks.length, unit: '批' }, { label: '在库数量', value: stocks.reduce((sum, r) => sum + r.qty, 0), unit: '件' }, { label: '占用容器', value: stocks.filter((r) => r.containerId).length, unit: '个' }, { label: '拣选顺序', value: item.pickOrder }],
      mainTitle: '库位库存明细', mainSubtitle: `${item.code} · ${stocks.length} 个批次`,
      cards: [{ index: '01', title: '库位主档', badge: item.type, fields: [{ label: '库位编码', value: item.code }, { label: '所属仓库', value: wh?.name }, { label: '所属库区', value: area?.name }, { label: '库位类型', value: item.type }, { label: '容量参考', value: item.capacity }, { label: '拣选顺序', value: item.pickOrder }] }, ...stocks.map((row, index) => ({ index: String((index + 2) * 10), title: productById(row.productId)?.name, subtitle: `批次 ${row.batch} · 容器 ${containerById(row.containerId)?.code || '无'}`, badge: row.status, badgeTone: row.status === '可用' ? 'success' : 'warning', fields: [{ label: '商品编码', value: productById(row.productId)?.code }, { label: '数量', value: `${row.qty} ${productById(row.productId)?.unit}` }, { label: '容器', value: containerById(row.containerId)?.code || '无容器' }, { label: '更新时间', value: row.updatedAt }] }))],
      fields: [{ label: '库位 ID', value: item.id }, { label: '仓库', value: wh?.name }, { label: '库区', value: area?.name }, { label: '状态', value: item.status }],
      relatedFields: [{ label: '库位类型', value: item.type }, { label: '容量', value: item.capacity }, { label: '库存批次数', value: stocks.length }],
    }
  }
  const loc = locationById(item.locationId)
  const product = productById(item.productId)
  return {
    eyebrow: 'CONTAINER DETAIL', title: item.code, subtitle: `${item.type} · ${loc?.code || '未分配库位'}`, status: item.status, statusTone: item.status === '占用' ? 'teal' : 'neutral', statusNote: `容量 ${item.capacity}`,
    metrics: [{ label: '当前数量', value: item.qty, unit: product?.unit || '件' }, { label: '容器类型', value: item.type }, { label: '当前位置', value: loc?.code || '—' }, { label: '容器状态', value: item.status }],
    mainTitle: '容器装载信息', mainSubtitle: item.productId ? product?.name : '当前为空容器',
    cards: [{ index: '01', title: '容器主档', badge: item.type, fields: [{ label: '容器编码', value: item.code }, { label: '容器类型', value: item.type }, { label: '容量', value: item.capacity }, { label: '状态', value: item.status }, { label: '当前位置', value: loc?.code || '未分配', wide: true }] }, item.productId ? { index: '02', title: product?.name, subtitle: product?.code, badge: '占用', fields: [{ label: '装载数量', value: `${item.qty} ${product?.unit}` }, { label: '批次', value: item.batch }, { label: '所在库位', value: loc?.code }, { label: '仓库', value: warehouseById(areaById(loc?.areaId)?.warehouseId)?.name }] } : { index: '02', title: '空容器', subtitle: '可用于上架或搬运任务', fields: [] }],
    fields: [{ label: '容器 ID', value: item.id }, { label: '状态', value: item.status }, { label: '当前位置', value: loc?.code || '—' }, { label: '容量', value: item.capacity }],
    relatedFields: [{ label: '装载商品', value: product?.name || '无' }, { label: '装载数量', value: item.productId ? `${item.qty} ${product?.unit}` : '0' }, { label: '批次', value: item.batch || '—' }],
  }
})
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">主数据 · 全平台共享</div>
        <h1>{{ { products: '商品资料', warehouses: '仓库资料', areas: '库区资料', locations: '库位资料', containers: '容器资料' }[activeTab] }}</h1>
        <p>商品、仓库、库位、容器统一建模，由采购、销售、仓储、PDA 和调度共同引用；版本与角色决定可见菜单和是否强制使用。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="csvOpen = true"><Upload :size="16" />批量导入{{ activeLabel }}</button><button class="button secondary" @click="exportCurrent"><Download :size="16" />导出当前主数据</button><button class="button primary" @click="openCreate"><Plus :size="16" />新增{{ activeLabel }}</button></div>
    </div>

    <div v-if="pc.role.value === 'manual_admin'" class="role-scope-banner tone-amber">
      <div class="role-scope-icon"><Info :size="20" /></div>
      <div><strong>手工仓管理员不显示库区菜单</strong><span>当前仅显示商品、仓库、库位和容器；库区在智能仓角色及超级管理员中维护。</span></div>
      <span class="role-scope-tag">菜单已按角色隔离</span>
    </div>
    <div v-else-if="pc.role.value === 'smart_admin'" class="role-scope-banner tone-blue">
      <div class="role-scope-icon"><Layers3 :size="20" /></div>
      <div><strong>智能仓启用完整空间模型</strong><span>仓库 → 库区 → 库位 → 容器均参与作业与调度，容器作为搬运和校验对象。</span></div>
      <span class="role-scope-tag">智能仓管理员</span>
    </div>

    <section class="panel module-panel">
      <ReportFilterBar :result-count="currentRows.length" :total="totalRows.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="在当前主数据中搜索编码、名称、规格或状态" /><button v-if="query" type="button" aria-label="清空搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>{{ classLabel }}</span><select v-model="classFilter"><option value="all">全部分类</option><option v-for="item in classOptions" :key="item" :value="item">{{ item }}</option></select></label>
        <label v-if="['areas', 'locations'].includes(activeTab)" class="report-select"><span>所属仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="status in statusOptions" :key="status" :value="status">{{ status }}</option></select></label>
      </ReportFilterBar>

      <div v-if="activeTab === 'products'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>商品编码</th><th>商品名称 / 规格</th><th>分类</th><th>基本单位</th><th>批次</th><th>质检</th><th>默认标签模板</th><th>状态</th></tr></thead>
          <tbody><tr v-for="item in paged" :key="item.id" class="clickable-row" @click="selectedRecord = { type: activeTab, item }"><td><span class="mono-tag">{{ item.code }}</span></td><td><div class="cell-primary"><strong>{{ item.name }}</strong><span>{{ item.spec }}</span></div></td><td>{{ item.category }}</td><td>{{ item.unit }}</td><td><span class="status-pill" :class="item.batch ? 'tone-teal' : 'tone-neutral'">{{ item.batch ? '启用' : '不启用' }}</span></td><td><span class="status-pill" :class="item.qc ? 'tone-amber' : 'tone-neutral'">{{ item.qc ? '需质检' : '免检' }}</span></td><td>{{ item.template }}</td><td><span class="status-pill tone-success"><span class="pill-dot"></span>{{ item.status }}</span></td></tr></tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'warehouses'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>仓库编码</th><th>仓库名称</th><th>类型</th><th>地址</th><th>负责人</th><th>状态</th></tr></thead>
          <tbody><tr v-for="item in paged" :key="item.id" class="clickable-row" @click="selectedRecord = { type: activeTab, item }"><td><span class="mono-tag">{{ item.code }}</span></td><td><strong>{{ item.name }}</strong></td><td>{{ item.type }}</td><td>{{ item.address }}</td><td>{{ item.manager }}</td><td><span class="status-pill tone-success"><span class="pill-dot"></span>{{ item.status }}</span></td></tr></tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'areas'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>库区编码</th><th>库区名称</th><th>所属仓库</th><th>库区类型</th><th>容量参考</th><th>路线节点</th><th>状态</th></tr></thead>
          <tbody><tr v-for="item in paged" :key="item.id" class="clickable-row" @click="selectedRecord = { type: activeTab, item }"><td><span class="mono-tag">{{ item.code }}</span></td><td><strong>{{ item.name }}</strong></td><td>{{ warehouseById(item.warehouseId)?.name }}</td><td>{{ item.type }}</td><td>{{ item.capacity }}</td><td>{{ item.route }}</td><td><span class="status-pill tone-success"><span class="pill-dot"></span>{{ item.status }}</span></td></tr></tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'locations'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>库位编码</th><th>所属仓库</th><th>所属库区</th><th>库位类型</th><th>容量参考</th><th>拣选顺序</th><th>状态</th></tr></thead>
          <tbody><tr v-for="item in paged" :key="item.id" class="clickable-row" @click="selectedRecord = { type: activeTab, item }"><td><span class="mono-tag">{{ item.code }}</span></td><td>{{ warehouseById(areaById(item.areaId)?.warehouseId)?.name }}</td><td>{{ areaById(item.areaId)?.name }}</td><td>{{ item.type }}</td><td>{{ item.capacity }}</td><td>{{ item.pickOrder }}</td><td><span class="status-pill tone-success"><span class="pill-dot"></span>{{ item.status }}</span></td></tr></tbody>
        </table>
      </div>

      <div v-else class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>容器编码</th><th>容器类型</th><th>容量</th><th>状态</th><th>当前位置</th><th>当前装载</th><th>批次</th></tr></thead>
          <tbody><tr v-for="item in paged" :key="item.id" class="clickable-row" @click="selectedRecord = { type: activeTab, item }"><td><span class="mono-tag">{{ item.code }}</span></td><td>{{ item.type }}</td><td>{{ item.capacity }}</td><td><span class="status-pill" :class="item.status === '占用' ? 'tone-teal' : 'tone-neutral'"><span class="pill-dot"></span>{{ item.status }}</span></td><td>{{ locationById(item.locationId)?.code || '—' }}</td><td><template v-if="item.productId"><strong>{{ productById(item.productId)?.name }}</strong> × {{ item.qty }}</template><span v-else class="muted-inline">空容器</span></td><td><span v-if="item.batch" class="mono-tag">{{ item.batch }}</span><span v-else>—</span></td></tr></tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>商品、仓库、库位、容器是可统一建模的基础数据；是否强制启用由角色/版本决定。手工仓不启用库区，智能仓必须使用完整空间层级。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRecord = null" />

    <Teleport to="body">
      <div v-if="createOpen" class="workspace-picker-backdrop" @click.self="createOpen = false">
        <section class="workspace-picker master-create-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="返回基础数据" @click="createOpen = false"><ArrowLeft :size="19" /></button>
              <div><span class="panel-kicker">MASTER DATA CREATE</span><h2>新增{{ activeLabel }}</h2><p>新记录保存后立即进入共享主数据，采购、销售、仓储、库存和 PDA 可直接引用。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="status-pill tone-teal">共享主数据</span><button class="button secondary small" aria-label="关闭新增主数据" @click="createOpen = false"><X :size="15" />关闭</button></div>
          </header>
          <div class="supplier-create-body">
            <section class="workspace-picker-panel supplier-create-panel">
              <div class="supplier-create-grid">
                <div class="supplier-form-main">
                  <div class="form-section-label"><span>{{ activeLabel }}基础资料</span><small>带 * 字段必填，编码保存后不可重复</small></div>
                  <div v-if="activeTab === 'products'" class="form-grid two">
                    <label class="form-field"><span>商品编码 <b>*</b></span><input v-model="recordForm.code" type="text" placeholder="例如 MAT-SEAL-50" /></label>
                    <label class="form-field"><span>商品名称 <b>*</b></span><input v-model="recordForm.name" type="text" placeholder="商品名称" /></label>
                    <label class="form-field span-2"><span>规格型号 <b>*</b></span><input v-model="recordForm.spec" type="text" placeholder="材质 / 尺寸 / 型号" /></label>
                    <label class="form-field"><span>商品分类 <b>*</b></span><input v-model="recordForm.category" type="text" list="master-product-categories" /><datalist id="master-product-categories"><option v-for="category in classOptions" :key="category" :value="category" /></datalist></label>
                    <label class="form-field"><span>基本单位 <b>*</b></span><input v-model="recordForm.unit" type="text" placeholder="件 / 个 / 套 / 米" /></label>
                    <label class="form-field"><span>默认供应商</span><select v-model="recordForm.supplierId"><option value="">暂不指定</option><option v-for="supplier in platform.suppliers" :key="supplier.id" :value="supplier.id">{{ supplier.code }} · {{ supplier.name }}</option></select></label>
                    <label class="form-field"><span>状态</span><select v-model="recordForm.status"><option>启用</option><option>停用</option></select></label>
                    <div class="master-check-row span-2"><label><input v-model="recordForm.batch" type="checkbox" /><span>启用批次管理</span></label><label><input v-model="recordForm.qc" type="checkbox" /><span>默认需要质检</span></label><small>默认标签模板：{{ recordForm.template }}</small></div>
                  </div>
                  <div v-else-if="activeTab === 'warehouses'" class="form-grid two">
                    <label class="form-field"><span>仓库编码 <b>*</b></span><input v-model="recordForm.code" type="text" placeholder="例如 WH-03" /></label>
                    <label class="form-field"><span>仓库名称 <b>*</b></span><input v-model="recordForm.name" type="text" placeholder="例如 三号仓" /></label>
                    <label class="form-field"><span>仓库类型 <b>*</b></span><select v-model="recordForm.type"><option>原料及通用件仓</option><option>成品仓</option><option>线边仓</option><option>退货仓</option><option>备件仓</option></select></label>
                    <label class="form-field"><span>负责人 <b>*</b></span><input v-model="recordForm.manager" type="text" /></label>
                    <label class="form-field span-2"><span>仓库地址 <b>*</b></span><input v-model="recordForm.address" type="text" /></label>
                    <label class="form-field"><span>状态</span><select v-model="recordForm.status"><option>启用</option><option>停用</option></select></label>
                  </div>
                  <div v-else-if="activeTab === 'areas'" class="form-grid two">
                    <label class="form-field"><span>库区编码 <b>*</b></span><input v-model="recordForm.code" type="text" placeholder="例如 D" /></label>
                    <label class="form-field"><span>库区名称 <b>*</b></span><input v-model="recordForm.name" type="text" placeholder="例如 D区" /></label>
                    <label class="form-field"><span>所属仓库 <b>*</b></span><select v-model="recordForm.warehouseId"><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }} · {{ warehouse.type }}</option></select></label>
                    <label class="form-field"><span>库区类型 <b>*</b></span><select v-model="recordForm.type"><option>合格存储区</option><option>标准件区</option><option>待检暂存区</option><option>不合格隔离区</option><option>出库交接区</option><option>合格成品区</option></select></label>
                    <label class="form-field"><span>容量参考</span><input v-model="recordForm.capacity" type="text" placeholder="例如 300 件" /></label>
                    <label class="form-field"><span>路线节点</span><input v-model="recordForm.route" type="text" placeholder="例如 主通道南侧" /></label>
                    <label class="form-field"><span>状态</span><select v-model="recordForm.status"><option>启用</option><option>停用</option></select></label>
                  </div>
                  <div v-else-if="activeTab === 'locations'" class="form-grid two">
                    <label class="form-field"><span>库位编码 <b>*</b></span><input v-model="recordForm.code" type="text" placeholder="例如 D区-01" /></label>
                    <label class="form-field"><span>所属库区 <b>*</b></span><select v-model="recordForm.areaId"><option v-for="area in platform.areas" :key="area.id" :value="area.id">{{ warehouseById(area.warehouseId)?.name }} · {{ area.name }}</option></select></label>
                    <label class="form-field"><span>库位类型 <b>*</b></span><select v-model="recordForm.type"><option>重型货架</option><option>中型货架</option><option>流利式货架</option><option>地堆位</option><option>待检位</option><option>隔离位</option></select></label>
                    <label class="form-field"><span>容量参考</span><input v-model="recordForm.capacity" type="text" placeholder="例如 120 件" /></label>
                    <label class="form-field"><span>拣选顺序</span><input v-model.number="recordForm.pickOrder" type="number" min="1" /></label>
                    <label class="form-field"><span>状态</span><select v-model="recordForm.status"><option>启用</option><option>停用</option></select></label>
                  </div>
                  <div v-else class="form-grid two">
                    <label class="form-field"><span>容器编码 <b>*</b></span><input v-model="recordForm.code" type="text" placeholder="例如 CNT-P-006" /></label>
                    <label class="form-field"><span>容器类型 <b>*</b></span><select v-model="recordForm.type"><option>标准托盘</option><option>周转箱</option><option>料箱</option><option>笼车</option></select></label>
                    <label class="form-field"><span>容量 <b>*</b></span><input v-model="recordForm.capacity" type="text" placeholder="例如 60 件" /></label>
                    <label class="form-field"><span>容器状态</span><select v-model="recordForm.status"><option>空闲</option><option>占用</option></select></label>
                    <label class="form-field"><span>当前库位</span><select v-model="recordForm.locationId"><option value="">未分配库位</option><option v-for="location in platform.locations" :key="location.id" :value="location.id">{{ location.code }} · {{ location.type }}</option></select></label>
                    <label class="form-field"><span>装载商品</span><select v-model="recordForm.productId"><option value="">空容器</option><option v-for="product in platform.products" :key="product.id" :value="product.id">{{ product.code }} · {{ product.name }}</option></select></label>
                    <label class="form-field"><span>装载数量</span><input v-model.number="recordForm.qty" type="number" min="0" :disabled="!recordForm.productId" /></label>
                    <label class="form-field"><span>批次</span><input v-model="recordForm.batch" type="text" :disabled="!recordForm.productId" /></label>
                  </div>
                </div>
                <aside class="supplier-create-guide">
                  <div class="supplier-guide-head"><span><Database :size="20" /></span><div><strong>{{ activeLabel }}主数据规则</strong><small>新增与导入使用同一套校验</small></div></div>
                  <div class="supplier-guide-item"><span>01</span><div><strong>编码唯一</strong><p>编码按当前主数据类型校验唯一性，重复编码会被阻止，避免多模块引用冲突。</p></div></div>
                  <div class="supplier-guide-item"><span>02</span><div><strong>关联关系有效</strong><p>库区必须归属有效仓库，库位必须归属有效库区，容器绑定商品和库位时同样校验。</p></div></div>
                  <div class="supplier-guide-item"><span>03</span><div><strong>批量导入同口径</strong><p>可下载当前类型 CSV 模板批量导入；有效行写入，异常行跳过并提示行号与原因。</p></div></div>
                </aside>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><Database :size="17" /><span>保存后将在 <strong>{{ activeLabel }}</strong> 列表首位显示，并同步到采购、销售、仓储和 PDA 选择器。</span></div>
            <div><button class="button secondary" @click="createOpen = false">取消</button><button class="button primary" @click="submitRecord"><Plus :size="16" />保存{{ activeLabel }}</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <CsvImportModal
      :open="csvOpen"
      :title="importConfig.title"
      :template-name="importConfig.templateName"
      :columns="importConfig.columns"
      :sample-rows="importConfig.sampleRows"
      :instructions="importConfig.instructions"
      :item-label="`${activeLabel}主数据`"
      @close="csvOpen = false"
      @confirm="importMasterRows"
    />
  </section>
</template>
