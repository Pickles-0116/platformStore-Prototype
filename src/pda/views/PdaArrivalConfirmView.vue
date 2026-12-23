<script setup>
import { computed, inject, reactive, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Container,
  MapPin,
  QrCode,
  Search,
  ShieldAlert,
} from 'lucide-vue-next'
import {
  confirmSmartTaskArrival,
  containerById,
  platform,
  productById,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const scannedCode = ref('')
const countedQty = ref(null)
const countedLines = reactive({})
const lineQuery = ref('')
const linePage = ref(1)
const linePageSize = 10
const pending = computed(() => platform.tasks.filter((task) => task.status === 'confirming'))
const selected = computed(() => platform.tasks.find((task) => task.id === selectedId.value))
const product = computed(() => productById(selected.value?.productId))
const container = computed(() => containerById(selected.value?.containerId))
const recentReceipts = computed(() => platform.smart.receipts.filter((receipt) => receipt.triggerMode === 'human_confirm').slice(0, 3))
const isMultiLine = computed(() => (selected.value?.lines?.length || 0) > 1)
const filteredLines = computed(() => {
  const lines = selected.value?.lines || []
  const keyword = lineQuery.value.trim().toLowerCase()
  if (!keyword) return lines
  return lines.filter((line) => {
    const product = productById(line.productId)
    return `${line.lineNo || ''} ${line.sourceOrderId || ''} ${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${line.batch || ''}`.toLowerCase().includes(keyword)
  })
})
const linePages = computed(() => Math.max(1, Math.ceil(filteredLines.value.length / linePageSize)))
const pagedLines = computed(() => filteredLines.value.slice((linePage.value - 1) * linePageSize, linePage.value * linePageSize))
const canConfirm = computed(() => {
  if (!selected.value) return false
  if (selected.value.containerId && String(scannedCode.value).trim().toUpperCase() !== String(container.value?.code || '').toUpperCase()) return false
  if (isMultiLine.value) return (selected.value.lines || []).every((line) => Number.isFinite(Number(countedLines[line.id])) && Number(countedLines[line.id]) >= 0 && `${countedLines[line.id]}` !== '')
  return Number.isFinite(Number(countedQty.value))
})

function pick(task) {
  selectedId.value = task.id
  scannedCode.value = ''
  countedQty.value = Number(task.cargoQty || 0)
  lineQuery.value = ''
  linePage.value = 1
  Object.keys(countedLines).forEach((key) => delete countedLines[key])
  ;(task.lines || []).forEach((line) => { countedLines[line.id] = '' })
}
function scanContainer() {
  scannedCode.value = container.value?.code || ''
  pda.notify(`已识别容器 ${container.value?.code}，与任务绑定容器一致`, 'success')
}
function fillExpectedLines() {
  ;(selected.value?.lines || []).forEach((line) => { countedLines[line.id] = Number(line.qty || 0) })
  pda.notify(`已按任务数量预填 ${selected.value?.lines?.length || 0} 行，现场应逐行点数核实`, 'info')
}
function submit() {
  if (!canConfirm.value) return pda.notify(selected.value?.containerId ? '请先扫描正确的容器码并填写全部明细实点数量' : '请填写全部明细实点数量', 'warning')
  const payload = isMultiLine.value ? { containerCode: scannedCode.value, countedLines: { ...countedLines } } : { containerCode: scannedCode.value, countedQty: countedQty.value }
  const result = confirmSmartTaskArrival(selected.value.id, payload, pda.account.value.displayName)
  if (!result.ok) {
    pda.notify(result.message, result.mismatch ? 'warning' : 'danger')
    if (result.mismatch) selectedId.value = ''
    return
  }
  pda.notify(`到位确认成功：回执 ${result.receipt.id}，任务 ${result.task.id} 已完成，库存/容器已同步`, 'success')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work pda-arrival-view">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>到位人工确认</span><small>仅显示要求点数或人工复核的已到位任务</small></div><span class="pda-count-big teal">{{ pending.length }}</span></div>
      <div v-if="recentReceipts.length" class="pda-handover-receipts">
        <article v-for="receipt in recentReceipts" :key="receipt.id" class="pda-handover-receipt"><span><CheckCircle2 :size="19" /></span><div><small>最近确认回执 · {{ receipt.id }}</small><strong>{{ receipt.stockEffect }}</strong><em>{{ receipt.taskId }} · {{ receipt.summary }}</em></div></article>
      </div>
      <div v-if="pending.length" class="pda-work-list">
        <button v-for="task in pending" :key="task.id" class="pda-work-card clickable" @click="pick(task)">
          <span class="pda-task-icon tone-teal"><ClipboardCheck :size="21" /></span>
          <span class="pda-task-copy"><small>{{ task.id }} · {{ task.taskTypeLabel }}</small><strong v-if="(task.lines?.length || 0) > 1">{{ task.title }}</strong><strong v-else>{{ productById(task.productId)?.name || task.title }} × {{ task.cargoQty }} {{ task.cargoUnit }}</strong><span v-if="(task.lines?.length || 0) > 1">{{ task.sourceCount }} 张单据 · {{ task.lineCount }} 行 · {{ task.productCount }} 种物料 · {{ task.unitSummary }}</span><span v-else>{{ task.fromLabel }} → {{ task.toLabel }}</span><em>{{ task.deviceCode }} · {{ task.containerCode || '多明细直接搬运' }} · 人工确认后回执</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前没有待人工确认任务</strong><span>普通任务设备到位后自动回执；出库交接、需点数等任务会出现在这里。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回到位确认任务</button>
      <section class="pda-handover-card">
        <span class="pda-handover-kicker">{{ selected.id }} · {{ selected.taskTypeLabel }} · {{ selected.moveScopeLabel }}</span>
        <h2>{{ selected.title }}</h2>
        <p v-if="isMultiLine">{{ selected.sourceCount }} 张单据 · {{ selected.lineCount }} 行 · {{ selected.productCount }} 种物料 · {{ selected.unitSummary }} · {{ selected.fromLabel }} → {{ selected.toLabel }}</p>
        <p v-else>{{ product?.name }} × {{ selected.cargoQty }} {{ selected.cargoUnit }} · {{ selected.fromLabel }} → {{ selected.toLabel }}</p>
        <div class="pda-handover-grid">
          <div><Container :size="16" /><span>绑定容器</span><strong>{{ container?.code || '直接搬运' }}</strong></div>
          <div><Bot :size="16" /><span>到站车辆</span><strong>{{ selected.deviceCode }}</strong></div>
          <div><MapPin :size="16" /><span>来源单据</span><strong>{{ isMultiLine ? `${selected.sourceCount} 张单据` : selected.sourceOrderId || '无关联单据' }}</strong></div>
          <div><ShieldAlert :size="16" /><span>完成规则</span><strong>人工确认后回执</strong></div>
        </div>
      </section>
      <section class="pda-form-card pda-smart-form">
        <template v-if="selected.containerId">
          <label><span>扫描到站容器码</span><input v-model="scannedCode" :placeholder="`请扫描 ${container?.code}`" /></label>
          <button class="pda-secondary-btn pda-scan-inline" @click="scanContainer"><QrCode :size="17" />{{ scannedCode ? `已核对 ${scannedCode}` : `模拟扫描容器码 ${container?.code || ''}` }}</button>
        </template>
        <div v-else class="pda-input-note"><CheckCircle2 :size="15" /><span>本任务没有任务级绑定容器；直接搬运明细请按物料逐行核对实点数量。</span></div>
        <template v-if="isMultiLine">
          <div class="pda-confirm-toolbar">
            <label><Search :size="14" /><input v-model="lineQuery" type="search" placeholder="搜索行号、来源单、物料或批次" @input="linePage = 1" /></label>
            <button class="pda-secondary-btn" @click="fillExpectedLines">按任务数量预填</button>
            <span>{{ filteredLines.length }} / {{ selected.lines.length }} 行</span>
          </div>
          <div class="pda-confirm-lines">
            <div v-for="line in pagedLines" :key="line.id">
              <span class="line-no">{{ String(line.lineNo || '').padStart(2, '0') }}</span>
              <div><strong>{{ productById(line.productId)?.name || line.productId }}</strong><small>{{ line.sourceOrderId }} · 批次 {{ line.batch }} · 应点 {{ line.qty }} {{ line.unit }}</small></div>
              <input v-model.number="countedLines[line.id]" type="number" min="0" :aria-label="`实点数量 ${line.id}`" placeholder="实点" />
            </div>
            <div v-if="!pagedLines.length" class="pda-line-empty">没有匹配的物料明细</div>
          </div>
          <div v-if="filteredLines.length > linePageSize" class="pda-line-pager">
            <button :disabled="linePage <= 1" @click="linePage--"><ChevronLeft :size="15" />上一页</button>
            <span>第 {{ linePage }} / {{ linePages }} 页</span>
            <button :disabled="linePage >= linePages" @click="linePage++">下一页<ChevronRight :size="15" /></button>
          </div>
          <div class="pda-input-note" :class="{ warning: !canConfirm }"><ClipboardCheck :size="15" /><span>共 {{ selected.lineCount }} 行物料，需逐行点数并全部与任务数量一致后才生成成功回执；任一行不符转异常挂起。</span></div>
        </template>
        <template v-else>
          <label><span>实点数量（{{ selected.cargoUnit }}）</span><input v-model.number="countedQty" type="number" min="0" /></label>
          <div class="pda-input-note" :class="{ warning: Number(countedQty) !== Number(selected.cargoQty) }"><ClipboardCheck :size="15" /><span>任务数量 {{ selected.cargoQty }} {{ selected.cargoUnit }}。一致并确认后生成回执、过账库存/容器并完成任务；不一致将转异常挂起。</span></div>
        </template>
        <button class="pda-primary-btn large" :disabled="!canConfirm" @click="submit"><ClipboardCheck :size="19" />确认到位并生成回执<ArrowRight :size="18" /></button>
      </section>
    </template>
  </div>
</template>
