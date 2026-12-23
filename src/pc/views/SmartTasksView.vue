<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  CircleAlert,
  Download,
  Eye,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  X,
  Zap,
} from 'lucide-vue-next'
import {
  arriveSmartTask,
  assignTaskVehicle,
  batchSetTaskPriority,
  cancelSmartTask,
  createMergedTransportTask,
  createTransferTask,
  deleteTransportTask,
  manualCompleteSmartTask,
  platform,
  productById,
  resetDispatch,
  startSmartTask,
  updateTransportTask,
  warehouseById,
} from '../../shared/platformStore'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { textMatch } from '../../shared/reportFilters'

const pc = inject('pc')

const statusCopy = {
  pending: ['待分配', 'amber'],
  blocked: ['待前置', 'neutral'],
  staging: ['备货中', 'teal'],
  staged: ['待派车', 'blue'],
  merged: ['已合并', 'neutral'],
  queued: ['待执行', 'blue'],
  running: ['执行中', 'teal'],
  arrived: ['已到位', 'blue'],
  confirming: ['待人工确认', 'blue'],
  exception: ['异常挂起', 'red'],
  manual: ['人工处理中', 'amber'],
  done: ['已完成', 'green'],
  cancelled: ['已取消', 'neutral'],
}
const priorityTone = { urgent: 'red', high: 'amber', normal: 'neutral' }
const statusRank = { exception: 0, confirming: 1, running: 2, staged: 3, queued: 4, staging: 5, pending: 6, manual: 7, done: 8, merged: 9, cancelled: 10, blocked: 11 }
const priorityRank = { urgent: 0, high: 1, normal: 2 }
const activePriorityStatuses = ['pending', 'queued']
const activeStatuses = ['blocked', 'pending', 'staging', 'staged', 'queued', 'running', 'arrived', 'confirming', 'exception', 'manual']

const query = ref('')
const statusFilter = ref('all')
const typeFilter = ref('all')
const scopeFilter = ref('all')
const priorityFilter = ref('all')
const carrierFilter = ref('all')
const confirmFilter = ref('all')
const warehouseFilter = ref('all')
const selectedIds = ref([])
const selectedTask = ref(null)
const createOpen = ref(false)
const mergeOpen = ref(false)
const mergeSourceIds = ref([])
const mergePriority = ref('high')
const createForm = reactive({
  carrierType: 'direct',
  containerId: '',
  productId: 'p5',
  batch: 'L260903-A',
  cargoQty: 10,
  fromWarehouseId: 'wh1',
  fromAreaId: 'arC',
  fromLocationId: 'lC01',
  toWarehouseId: 'wh1',
  toAreaId: 'arA',
  toLocationId: 'lA03',
  priority: 'normal',
  requiresConfirm: false,
})

const typeOptions = computed(() => [...new Set(platform.tasks.map((task) => task.taskTypeLabel).filter(Boolean))])
const scopeOptions = computed(() => [...new Set(platform.tasks.map((task) => task.moveScopeLabel).filter(Boolean))])
const sortedTasks = computed(() =>
  [...platform.tasks].sort(
    (left, right) =>
      (statusRank[left.status] ?? 9) - (statusRank[right.status] ?? 9) ||
      (priorityRank[left.priority] ?? 9) - (priorityRank[right.priority] ?? 9) ||
      String(right.createdAt || '').localeCompare(String(left.createdAt || '')),
  ),
)
const filteredTasks = computed(() =>
  sortedTasks.value.filter((task) => {
    const product = productById(task.productId)
    const matchesKeyword = textMatch(query.value, [
      task.id,
      task.title,
      task.taskTypeLabel,
      task.moveScopeLabel,
      task.sourceOrderId,
      task.sourceType,
      product?.code,
      product?.name,
      task.containerCode,
      task.deviceCode,
      task.executorName,
      task.fromLabel,
      task.toLabel,
      task.exceptionId,
      task.receiptId,
    ])
    return (
      matchesKeyword &&
      (statusFilter.value === 'all' || task.status === statusFilter.value) &&
      (typeFilter.value === 'all' || task.taskTypeLabel === typeFilter.value) &&
      (scopeFilter.value === 'all' || task.moveScopeLabel === scopeFilter.value) &&
      (priorityFilter.value === 'all' || task.priority === priorityFilter.value) &&
      (carrierFilter.value === 'all' || task.carrierType === carrierFilter.value) &&
      (confirmFilter.value === 'all' || (confirmFilter.value === 'manual' ? task.requiresConfirm : !task.requiresConfirm)) &&
      (warehouseFilter.value === 'all' || [task.warehouseId, task.fromWarehouseId, task.toWarehouseId].includes(warehouseFilter.value))
    )
  }),
)
const { page, pageSize, paged, total } = usePagination(filteredTasks, 20)
const filtersActive = computed(() =>
  Boolean(
    query.value ||
      statusFilter.value !== 'all' ||
      typeFilter.value !== 'all' ||
      scopeFilter.value !== 'all' ||
      priorityFilter.value !== 'all' ||
      carrierFilter.value !== 'all' ||
      confirmFilter.value !== 'all' ||
      warehouseFilter.value !== 'all',
  ),
)
const selectableIds = computed(() => filteredTasks.value.filter((task) => activePriorityStatuses.includes(task.status)).map((task) => task.id))
const selectedActiveIds = computed(() => selectedIds.value.filter((id) => selectableIds.value.includes(id)))
const allSelectableSelected = computed(() => selectableIds.value.length > 0 && selectableIds.value.every((id) => selectedIds.value.includes(id)))
const fromAreas = computed(() => platform.areas.filter((area) => area.warehouseId === createForm.fromWarehouseId))
const fromLocations = computed(() => platform.locations.filter((location) => location.areaId === createForm.fromAreaId))
const toAreas = computed(() => platform.areas.filter((area) => area.warehouseId === createForm.toWarehouseId))
const toLocations = computed(() => platform.locations.filter((location) => location.areaId === createForm.toAreaId))
const occupiedContainers = computed(() => platform.containers.filter((container) => container.status === '占用' && container.productId && Number(container.qty) > 0))
const selectedContainer = computed(() => platform.containers.find((container) => container.id === createForm.containerId))
const mergeSourceOrders = computed(() => platform.outboundOrders.filter((order) => order.fulfillment === 'smart-batch' && order.status === '待拣货'))
const mergeSelectedOrders = computed(() => mergeSourceOrders.value.filter((order) => mergeSourceIds.value.includes(order.id)))
const mergeSelectedLineCount = computed(() => mergeSelectedOrders.value.reduce((sum, order) => sum + order.lines.length, 0))
const mergeAllSelected = computed(() => mergeSourceOrders.value.length > 0 && mergeSourceOrders.value.every((order) => mergeSourceIds.value.includes(order.id)))

watch([query, statusFilter, typeFilter, scopeFilter, priorityFilter, carrierFilter, confirmFilter, warehouseFilter], () => {
  page.value = 1
})
watch(selectedIds, (ids) => {
  const valid = new Set(platform.tasks.filter((task) => activePriorityStatuses.includes(task.status)).map((task) => task.id))
  const next = ids.filter((id) => valid.has(id))
  if (next.length !== ids.length) selectedIds.value = next
}, { deep: true })

function statusLabel(status) {
  return statusCopy[status]?.[0] || status
}
function statusTone(status) {
  return statusCopy[status]?.[1] || 'neutral'
}
function priorityLabel(priority) {
  return ({ normal: '普通', high: '加急', urgent: '急单' })[priority] || priority
}
function warehouseName(id) {
  return warehouseById(id)?.name || '—'
}
function taskCargoTitle(task) {
  if (!task.lines?.length) return '空车 · 无货物'
  const first = productById(task.productId || task.lines[0]?.productId)?.name
  if (task.lines.length > 1 || task.productCount > 1) return `${first} 等 ${task.productCount} 种物料`
  return first || '物料'
}
function taskCargoMeta(task) {
  if (!task.lines?.length) return task.carrierLabel
  if (task.lines.length === 1) return `${task.unitSummary} · ${task.containerCode || '直接搬运'}`
  return `${task.lineCount} 行 · ${task.sourceCount} 张单据 · ${task.unitSummary}`
}
function toggleSelect(task) {
  if (!activePriorityStatuses.includes(task.status)) return
  selectedIds.value = selectedIds.value.includes(task.id) ? selectedIds.value.filter((id) => id !== task.id) : [...selectedIds.value, task.id]
}
function toggleSelectAll() {
  if (allSelectableSelected.value) {
    const selectable = new Set(selectableIds.value)
    selectedIds.value = selectedIds.value.filter((id) => !selectable.has(id))
  } else {
    selectedIds.value = [...new Set([...selectedIds.value, ...selectableIds.value])]
  }
}
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  typeFilter.value = 'all'
  scopeFilter.value = 'all'
  priorityFilter.value = 'all'
  carrierFilter.value = 'all'
  confirmFilter.value = 'all'
  warehouseFilter.value = 'all'
}
function eligibleDevices(task) {
  return platform.devices.filter((device) => {
    if (!device.enabled || device.onlineStatus !== 'online') return false
    if (device.id !== task.deviceId && device.status !== 'idle') return false
    if (!device.capabilities.includes(task.taskType)) return false
    if (task.carrierType === 'direct' && !device.supportsDirect) return false
    if (task.carrierType === 'container') {
      const container = platform.containers.find((item) => item.id === task.containerId)
      if (container && !device.containerTypes.includes(container.type)) return false
    }
    return true
  })
}
function assignVehicle(task, event) {
  const deviceId = event.target.value
  if (!deviceId) return
  const result = assignTaskVehicle(task.id, deviceId, pc.account.value.displayName)
  if (!result.ok) {
    event.target.value = task.deviceId || ''
    return pc.notify(result.message, 'danger')
  }
  pc.notify(`${task.id} 已派车给 ${result.device.code}，任务进入待执行`, 'success')
}
function startTask(task) {
  const result = startSmartTask(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`${task.id} 已开始执行，车辆 ${task.deviceCode}`, 'info')
}
function arriveTask(task) {
  const result = arriveSmartTask(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  if (task.status === 'confirming') pc.notify(`${task.id} 已到位，需要陈琪在 PDA 到位确认后才生成回执`, 'warning')
  else pc.notify(`${task.id} 到位并自动生成回执 ${result.receipt?.id || ''}，任务已完成`, 'success')
}
function completeManual(task) {
  const result = manualCompleteSmartTask(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`${task.id} 已人工完成并生成回执 ${result.receipt.id}`, 'success')
}
function cancelTask(task) {
  const result = cancelSmartTask(task.id, '调度台取消', pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`${task.id} 已取消并释放执行资源`, 'warning')
}
function applyPriority(priority) {
  if (!selectedActiveIds.value.length) return pc.notify('请先勾选待分配或待执行任务', 'warning')
  const result = batchSetTaskPriority(selectedActiveIds.value, priority, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`已将 ${result.updated.length} 项任务调整为${priorityLabel(priority)}${result.skipped.length ? `，${result.skipped.length} 项跳过` : ''}`, priority === 'urgent' ? 'warning' : 'success')
  selectedIds.value = []
}
function resetDemo() {
  resetDispatch(pc.account.value.displayName)
  selectedIds.value = []
  selectedTask.value = null
  resetFilters()
  pc.notify('智能仓任务、设备、库存和日志已恢复初始演示状态', 'info')
}
function exportTasks() {
  const rows = filteredTasks.value.map((task) => [
    task.id,
    task.taskTypeLabel,
    task.moveScopeLabel,
    task.sourceType,
    task.sourceOrderId || '无关联单据',
    task.sourceCount || 0,
    task.lineCount || 0,
    task.productCount || 0,
    task.productId ? productById(task.productId)?.name || '' : taskCargoTitle(task),
    task.unitSummary || '',
    task.carrierLabel,
    task.containerCode || '',
    task.fromLabel || task.from || '',
    task.toLabel || task.to || '',
    task.priorityLabel,
    statusLabel(task.status),
    task.stage,
    task.deviceCode || task.executorName || '',
    task.requiresConfirm ? '人工确认后回执' : '自动到位回执',
    task.exceptionId || '',
    task.receiptId || '',
    task.createdAt,
    task.completedAt || '',
  ])
  downloadCsv('智能仓任务管理.csv', ['任务号', '任务类型', '分类', '来源类型', '主来源单据', '来源单据数', '物料行数', '物料种数', '首物料/摘要', '数量汇总', '装载方式', '容器', '起点', '终点', '优先级', '状态', '当前节点', '执行车辆/人员', '完成规则', '异常单', '回执号', '创建时间', '完成时间'], rows)
  pc.notify(`已导出当前筛选结果 ${rows.length} 条`, 'success')
}
function openCreate() {
  createOpen.value = !createOpen.value
  if (createOpen.value) mergeOpen.value = false
}
function openMerge() {
  mergeOpen.value = !mergeOpen.value
  if (mergeOpen.value) {
    createOpen.value = false
    mergeSourceIds.value = []
  }
}
function toggleMergeSource(id) {
  mergeSourceIds.value = mergeSourceIds.value.includes(id) ? mergeSourceIds.value.filter((item) => item !== id) : [...mergeSourceIds.value, id]
}
function toggleAllMergeSources() {
  mergeSourceIds.value = mergeAllSelected.value ? [] : mergeSourceOrders.value.map((order) => order.id)
}
function submitMerge() {
  if (!mergeSelectedOrders.value.length) return pc.notify('请至少勾选一张来源单据', 'warning')
  const result = createMergedTransportTask({
    sourceOrderIds: mergeSelectedOrders.value.map((order) => order.id),
    priority: mergePriority.value,
    requiresConfirm: true,
  }, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`已将 ${mergeSelectedOrders.value.length} 张单据、${result.task.lineCount} 行物料合并为任务 ${result.task.id}，等待一辆车执行`, 'success')
  mergeOpen.value = false
  mergeSourceIds.value = []
}
function onFromWarehouseChange() {
  createForm.fromAreaId = platform.areas.find((area) => area.warehouseId === createForm.fromWarehouseId)?.id || ''
  createForm.fromLocationId = ''
}
function onFromAreaChange() {
  createForm.fromLocationId = ''
}
function onToWarehouseChange() {
  createForm.toAreaId = platform.areas.find((area) => area.warehouseId === createForm.toWarehouseId)?.id || ''
  createForm.toLocationId = ''
}
function onToAreaChange() {
  createForm.toLocationId = ''
}
function onContainerSelect() {
  const container = selectedContainer.value
  if (!container) return
  const location = platform.locations.find((item) => item.id === container.locationId)
  const area = location ? platform.areas.find((item) => item.id === location.areaId) : null
  if (area) {
    createForm.fromWarehouseId = area.warehouseId
    createForm.fromAreaId = area.id
    createForm.fromLocationId = container.locationId
  }
}
function submitCreate() {
  const payload = createForm.carrierType === 'container'
    ? { ...createForm, containerId: createForm.containerId }
    : { ...createForm }
  const result = createTransferTask(payload, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`已创建任务 ${result.task.id} · ${result.task.moveScopeLabel} · 状态：待分配`, 'success')
  createOpen.value = false
}

function editSelectedTask() {
  const task = selectedTask.value
  if (!task) return
  if (!['pending', 'blocked'].includes(task.status)) return pc.notify('任务已进入备货、合并、派车或执行阶段，不能编辑数量', 'warning')
  const nextLines = []
  for (const line of task.lines || []) {
    const input = window.prompt(`${line.sourceOrderId} / ${productById(line.productId)?.name || line.productId}\n请输入新的搬运数量（当前 ${line.qty} ${line.unit}）`, String(line.qty))
    if (input === null) return
    const qty = Number(input)
    if (!Number.isFinite(qty) || qty <= 0) return pc.notify('数量必须大于0', 'danger')
    nextLines.push({ ...line, qty })
  }
  const result = updateTransportTask(task.id, { lines: nextLines }, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`${task.id} 数量已修改并重新汇总`, 'success')
}
function removeSelectedTask() {
  const task = selectedTask.value
  if (!task) return
  const result = deleteTransportTask(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`${task.id} 已删除`, 'success')
  selectedTask.value = null
}
const detailConfig = computed(() => {
  const task = selectedTask.value
  if (!task) return null
  const receipt = platform.smart.receipts.find((item) => item.id === task.receiptId)
  const detailLines = task.lines || []
  return {
    eyebrow: 'SMART TASK DETAIL',
    title: task.id,
    subtitle: `${task.taskTypeLabel} · ${task.sourceCount || 0}张单据 · ${task.lineCount || 0}行物料 · ${task.title}`,
    status: statusLabel(task.status),
    statusTone: task.status === 'done' ? 'success' : task.status === 'exception' ? 'red' : task.status === 'confirming' ? 'blue' : task.status === 'cancelled' ? 'neutral' : 'amber',
    statusNote: task.stage,
    metrics: [
      { label: '来源单据', value: task.sourceCount || 0, unit: '张' },
      { label: '物料明细', value: task.lineCount || 0, unit: '行' },
      { label: '物料种数', value: task.productCount || 0, unit: '种' },
      { label: '数量汇总', value: task.unitSummary || '—' },
    ],
    mainTitle: detailLines.length ? '物料明细' : '任务明细',
    mainSubtitle: detailLines.length ? `${task.sourceCount || 0} 张来源单据 · ${task.lineCount || 0} 行 · ${task.productCount || 0} 种物料 · ${task.unitSummary || '—'}` : `${task.taskTypeLabel} · 无货物明细`,
    lineColumns: [
      { key: 'lineNo', label: '行号', type: 'mono', width: 58 },
      { key: 'source', label: '来源单据 / 行', type: 'stack', width: 145 },
      { key: 'product', label: '物料 / 编码 / 规格', type: 'identity', width: 228 },
      { key: 'batch', label: '批次', type: 'mono', width: 116 },
      { key: 'qty', label: '搬运数量', type: 'qty', align: 'right', width: 86 },
      { key: 'carrier', label: '装载方式 / 容器', type: 'stack', width: 128 },
    ],
    lineRows: detailLines.map((line, index) => {
      const product = productById(line.productId)
      const lineContainer = line.containerId ? platform.containers.find((container) => container.id === line.containerId) : null
      return {
        id: line.id || `${task.id}-${index}`,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        source: { primary: line.sourceOrderId || task.sourceOrderId || '无关联单据', secondary: `${line.sourceType || task.sourceType || '来源'}${line.sourceLineId ? ` · ${line.sourceLineId}` : ''}` },
        product: product ? { name: product.name, code: product.code, meta: product.spec } : { name: '未知物料', code: line.productId || '', meta: '' },
        batch: line.batch || '—',
        qty: { value: line.qty ?? 0, unit: line.unit || product?.unit || '' },
        carrier: { primary: line.carrierType === 'container' ? '容器搬运' : '直接搬运', secondary: line.containerCode || lineContainer?.code || '' },
        group: line.carrierType || 'direct',
      }
    }),
    lineSearchPlaceholder: '搜索行号、来源单据、物料编码/名称/规格、批次、容器或备注',
    lineFilterKey: 'group',
    lineFilterOptions: [
      { value: 'all', label: '全部行' },
      { value: 'direct', label: '直接搬运' },
      { value: 'container', label: '容器搬运' },
    ],
    lineEmptyText: detailLines.length ? '没有符合条件的物料明细' : '该任务没有货物明细',
    fields: [
      { label: '任务分类', value: task.moveScopeLabel },
      { label: '优先级', value: task.priorityLabel },
      { label: '执行资源', value: task.executorName || task.deviceCode || '未分配' },
      { label: '起点', value: task.fromLabel || task.from },
      { label: '终点', value: task.toLabel || task.to },
      { label: '创建人/时间', value: `${task.createdBy} · ${task.createdAt}` },
      { label: '最近更新', value: task.updatedAt },
    ],
    relatedTitle: '任务轨迹与日志',
    relatedFields: [
      { label: '来源', value: task.sourceOrderId ? `${task.sourceType} · ${task.sourceOrderId}` : task.sourceType },
      { label: '完成规则', value: task.requiresConfirm ? 'PDA按明细人工点数后回执' : '设备到位自动回执' },
      { label: '回执号', value: receipt?.id || '—' },
      { label: '触发方式', value: receipt ? ({ auto_arrival: '设备到位自动', human_confirm: 'PDA人工确认', manual_complete: '人工完成' })[receipt.triggerMode] : '—' },
      { label: '库存/容器变化', value: receipt?.stockEffect || '—' },
      { label: '库存流水', value: receipt ? (receipt.ledgerIds?.length > 1 ? `${receipt.ledgerIds[0]} 等 ${receipt.ledgerIds.length} 条` : receipt.ledgerId || '—') : '—' },
      { label: '异常信息', value: task.exceptionId ? `${task.exceptionId} · ${task.exceptionReason} · ${task.exceptionStatus}` : '—' },
      { label: '任务ID', value: task.id },
    ],
    timeline: task.timeline || [],
  }
})
</script>

<template>
  <section class="view-stack smart-task-view">
    <div class="page-heading">
      <div>
        <div class="eyebrow">智能调度 · 全部搬运任务唯一台账</div>
        <h1>任务管理</h1>
        <p>全部搬运任务统一管理：分类、单据、货物容器、起终点、车辆、优先级、状态、回执与日志。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="resetDemo"><RefreshCw :size="16" />恢复演示数据</button>
        <button class="button secondary" @click="exportTasks"><Download :size="16" />导出当前结果</button>
        <button class="button secondary" @click="pc.navigate('outbound')">去出入库查询页发起搬运</button>
      </div>
    </div>

    <Transition name="soft">
      <section v-if="createOpen" class="panel smart-task-create-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">CREATE TRANSFER TASK</span><h2>新建搬运任务</h2></div>
          <button class="icon-button" aria-label="关闭新建任务" @click="createOpen = false"><X :size="18" /></button>
        </div>
        <div class="smart-create-grid">
          <label class="smart-form-field"><span>装载方式</span><select v-model="createForm.carrierType"><option value="direct">直接搬运（不使用容器）</option><option value="container">容器搬运（整容器）</option></select></label>
          <template v-if="createForm.carrierType === 'direct'">
            <label class="smart-form-field"><span>商品</span><select v-model="createForm.productId"><option v-for="product in platform.products.slice(0, 32)" :key="product.id" :value="product.id">{{ product.code }} · {{ product.name }}</option></select></label>
            <label class="smart-form-field"><span>批次</span><input v-model="createForm.batch" placeholder="批次" /></label>
            <label class="smart-form-field"><span>数量</span><input v-model.number="createForm.cargoQty" type="number" min="1" /></label>
          </template>
          <label v-else class="smart-form-field smart-form-wide"><span>绑定货物的容器</span><select v-model="createForm.containerId" @change="onContainerSelect"><option value="">请选择容器</option><option v-for="container in occupiedContainers" :key="container.id" :value="container.id">{{ container.code }} · {{ productById(container.productId)?.name }} × {{ container.qty }} · {{ platform.locations.find((item) => item.id === container.locationId)?.code }}</option></select></label>
          <div class="smart-form-divider"><span>起点</span></div>
          <label class="smart-form-field"><span>仓库</span><select v-model="createForm.fromWarehouseId" :disabled="createForm.carrierType === 'container'" @change="onFromWarehouseChange"><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
          <label class="smart-form-field"><span>库区</span><select v-model="createForm.fromAreaId" :disabled="createForm.carrierType === 'container'" @change="onFromAreaChange"><option value="">请选择</option><option v-for="area in fromAreas" :key="area.id" :value="area.id">{{ area.name }} · {{ area.type }}</option></select></label>
          <label class="smart-form-field"><span>库位</span><select v-model="createForm.fromLocationId" :disabled="createForm.carrierType === 'container'"><option value="">请选择</option><option v-for="location in fromLocations" :key="location.id" :value="location.id">{{ location.code }} · {{ location.type }}</option></select></label>
          <div class="smart-form-divider"><span>终点</span></div>
          <label class="smart-form-field"><span>仓库</span><select v-model="createForm.toWarehouseId" @change="onToWarehouseChange"><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
          <label class="smart-form-field"><span>库区</span><select v-model="createForm.toAreaId" @change="onToAreaChange"><option value="">请选择</option><option v-for="area in toAreas" :key="area.id" :value="area.id">{{ area.name }} · {{ area.type }}</option></select></label>
          <label class="smart-form-field"><span>库位</span><select v-model="createForm.toLocationId"><option value="">请选择</option><option v-for="location in toLocations" :key="location.id" :value="location.id">{{ location.code }} · {{ location.type }}</option></select></label>
          <label class="smart-form-field"><span>优先级</span><select v-model="createForm.priority"><option value="normal">普通</option><option value="high">加急</option><option value="urgent">急单</option></select></label>
          <label class="smart-form-field"><span>完成规则</span><select v-model="createForm.requiresConfirm"><option :value="false">设备到位自动回执</option><option :value="true">到位后需人工确认回执</option></select></label>
          <div class="smart-create-summary">
            <Package :size="17" />
            <span v-if="createForm.carrierType === 'container' && selectedContainer">整容器 {{ selectedContainer.code }}，{{ productById(selectedContainer.productId)?.name }} × {{ selectedContainer.qty }} {{ productById(selectedContainer.productId)?.unit }}；起终点不同会自动归为多仓、跨区或同区跨位。</span>
            <span v-else>直接搬运不绑定容器；系统按起终点所在仓库/库区/库位自动判定为多仓库转移、同仓跨库区转移或同库区不同库位。</span>
          </div>
          <div class="smart-create-actions"><button class="button secondary" @click="createOpen = false">取消</button><button class="button primary" @click="submitCreate">创建任务并进入待分配</button></div>
        </div>
      </section>
    </Transition>

    <section class="panel module-panel smart-task-panel">
      <ReportFilterBar :result-count="filteredTasks.length" :total="platform.tasks.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索任务号、来源单、商品、容器、车辆、起终点或异常/回执号" /><button v-if="query" type="button" aria-label="清空搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="(copy, key) in statusCopy" :key="key" :value="key">{{ copy[0] }}</option></select></label>
        <label class="report-select"><span>任务类型</span><select v-model="typeFilter"><option value="all">全部类型</option><option v-for="type in typeOptions" :key="type" :value="type">{{ type }}</option></select></label>
        <label class="report-select"><span>任务分类</span><select v-model="scopeFilter"><option value="all">全部分类</option><option v-for="scope in scopeOptions" :key="scope" :value="scope">{{ scope }}</option></select></label>
        <label class="report-select"><span>优先级</span><select v-model="priorityFilter"><option value="all">全部优先级</option><option value="urgent">急单</option><option value="high">加急</option><option value="normal">普通</option></select></label>
        <label class="report-select"><span>装载方式</span><select v-model="carrierFilter"><option value="all">全部方式</option><option value="container">容器搬运</option><option value="direct">直接搬运</option><option value="vehicle">空车调位</option></select></label>
        <label class="report-select"><span>完成规则</span><select v-model="confirmFilter"><option value="all">全部规则</option><option value="manual">人工确认后回执</option><option value="auto">自动到位回执</option></select></label>
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
      </ReportFilterBar>

      <div class="smart-batch-bar">
        <div><strong>批量调度</strong><span>已选 {{ selectedActiveIds.length }} 项，仅待分配/待执行任务可提急或恢复普通</span></div>
        <div>
          <button class="button small urgent" :disabled="!selectedActiveIds.length" @click="applyPriority('urgent')"><Zap :size="13" />设为急单</button>
          <button class="button secondary small" :disabled="!selectedActiveIds.length" @click="applyPriority('high')">设为加急</button>
          <button class="button secondary small" :disabled="!selectedActiveIds.length" @click="applyPriority('normal')">恢复普通</button>
          <button class="text-button" :disabled="!selectedIds.length" @click="selectedIds = []">清空选择</button>
        </div>
      </div>

      <div class="table-wrap smart-task-table-wrap">
        <table class="data-table enterprise-table smart-task-table">
          <thead>
            <tr><th class="check-cell"><input type="checkbox" :checked="allSelectableSelected" aria-label="全选当前可调度任务" @change="toggleSelectAll" /></th><th>任务号 / 标题</th><th>类型 / 分类</th><th>来源单据</th><th>货物 / 容器</th><th>起点 → 终点</th><th>优先级</th><th>状态 / 节点</th><th>车辆 / 人工</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="task in paged" :key="task.id" class="clickable-row" :class="[`task-row-${task.status}`, { 'task-selected-row': selectedIds.includes(task.id) }]" @click="selectedTask = task">
              <td class="check-cell" @click.stop><input type="checkbox" :disabled="!activePriorityStatuses.includes(task.status)" :checked="selectedIds.includes(task.id)" :aria-label="`选择任务 ${task.id}`" @change="toggleSelect(task)" /></td>
              <td><div class="cell-primary"><strong>{{ task.id }}</strong><span>{{ task.title }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ task.taskTypeLabel }}</strong><span>{{ task.moveScopeLabel }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ task.sourceOrderId || '无关联单据' }}</strong><span>{{ task.sourceType }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ taskCargoTitle(task) }}</strong><span>{{ taskCargoMeta(task) }}</span></div></td>
              <td><div class="smart-route-cell"><span>{{ task.fromLabel || task.from }}</span><ArrowRight :size="12" /><span>{{ task.toLabel || task.to }}</span></div></td>
              <td><span class="status-pill" :class="`tone-${priorityTone[task.priority] || 'neutral'}`">{{ task.priorityLabel }}</span><small class="smart-wait-text">{{ task.status === 'pending' || task.status === 'queued' ? `等待自 ${task.waitingSince || task.createdAt}` : task.updatedAt }}</small></td>
              <td><span class="status-pill" :class="`tone-${statusTone(task.status)}`"><span class="pill-dot"></span>{{ statusLabel(task.status) }}</span><small class="smart-stage-text">{{ task.stage }}</small></td>
              <td @click.stop>
                <select v-if="['pending', 'queued', 'exception'].includes(task.status)" class="task-assignee-select smart-device-select" :value="task.deviceId || ''" :aria-label="`为 ${task.id} 派车或改派`" @change="assignVehicle(task, $event)">
                  <option value="">{{ task.status === 'exception' ? '改派车辆' : '派车 / 改派' }}</option>
                  <option v-for="device in eligibleDevices(task)" :key="device.id" :value="device.id">{{ device.code }} · {{ device.typeLabel }}{{ device.id === task.deviceId ? ' · 当前' : '' }}</option>
                </select>
                <span v-else class="smart-executor-name"><Bot v-if="task.executorType === 'device'" :size="13" /><UserRound v-else :size="13" />{{ task.executorName || task.deviceCode || '—' }}</span>
              </td>
              <td @click.stop>
                <div class="smart-row-actions">
                  <button v-if="task.status === 'queued'" class="button primary small" @click="startTask(task)"><Play :size="12" />开始</button>
                  <button v-else-if="task.status === 'running'" class="button primary small" @click="arriveTask(task)">模拟到位</button>
                  <button v-else-if="task.status === 'manual'" class="button primary small" @click="completeManual(task)"><CheckCircle2 :size="12" />人工完成</button>
                  <span v-else-if="task.status === 'confirming'" class="smart-pda-wait"><UserRound :size="12" />等待PDA确认</span>
                  <span v-else-if="task.status === 'exception'" class="smart-pda-wait danger"><CircleAlert :size="12" />待接管/改派</span>
                  <span v-else-if="task.status === 'done'" class="smart-pda-wait done"><CheckCircle2 :size="12" />已回执</span>
                  <button class="text-button" @click="selectedTask = task"><Eye :size="13" />详情</button>
                  <button v-if="activeStatuses.includes(task.status)" class="text-button danger-text" @click="cancelTask(task)">取消</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="!filteredTasks.length" class="empty-state"><strong>当前筛选下没有任务</strong><p>可清除筛选条件，或创建新的转移任务。</p><button class="button secondary small" @click="resetFilters">重置筛选</button></div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><CircleAlert :size="16" /><span>任务管理是智能仓唯一任务台账。任务到位后按完成规则处理：普通任务自动回执；需要点数或人工确认的任务进入待人工确认，由智能仓作业员在 PDA 确认成功后才过账并完成任务。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedTask = null">
      <template #actions>
        <button class="button secondary small" @click="editSelectedTask">编辑数量</button>
        <button class="button handoff small" @click="removeSelectedTask">删除任务</button>
      </template>
    </DetailWorkspace>
  </section>
</template>
