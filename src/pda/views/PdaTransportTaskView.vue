<script setup>
import { computed, inject, nextTick, reactive, ref } from 'vue'
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Container, PackageCheck, QrCode, ScanBarcode } from 'lucide-vue-next'
import { mergePendingTransportTasks, platform, productById, scanStageTransportBarcode, startTransportStaging } from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const groupMode = ref(false)
const groupIds = ref([])
const step = ref('location')
const locationCode = ref('')
const containerCode = ref('')
const directMode = ref(false)
const barcode = ref('')
const lastScan = ref(null)
const materialInput = ref(null)
const tasks = computed(() => platform.tasks.filter((task) => ['pending', 'staging', 'staged'].includes(task.status) && task.flow === 'transport'))
const selected = computed(() => platform.tasks.find((task) => task.id === selectedId.value))
const stagedCount = computed(() => selected.value?.lines?.filter((line) => Number(line.stagedQty || 0) >= Number(line.qty || 0)).length || 0)
const totalStaged = computed(() => selected.value?.lines?.reduce((sum, line) => sum + Number(line.stagedQty || 0), 0) || 0)
const noBarcodeSuggestions = computed(() => {
  const keyword = barcode.value.trim().toLowerCase()
  if (!keyword) return []
  return (selected.value?.lines || []).filter((line) => Number(line.stagedQty || 0) < Number(line.qty || 0)).filter((line) => {
    const product = productById(line.productId)
    return `${product?.code || ''} ${product?.name || ''} ${product?.spec || ''}`.toLowerCase().includes(keyword)
  }).slice(0, 6)
})

function pick(task) {
  selectedId.value = task.id
  step.value = task.status === 'staging' ? 'goods' : 'location'
  locationCode.value = ''
  containerCode.value = ''
  directMode.value = false
  barcode.value = ''
  lastScan.value = null
}
function claim() {
  const result = startTransportStaging(selected.value.id, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  step.value = 'location'
  pda.notify(`已领取 ${selected.value.id}，第1步扫描起点库位`, 'info')
  nextTick(() => document.querySelector('.pda-flow-input')?.focus())
}
function confirmLocation() {
  if (!locationCode.value.trim()) return pda.notify('请扫描或输入起点库位编码', 'warning')
  step.value = 'container'
  pda.notify(`起点库位 ${locationCode.value} 已确认，请扫描周转容器或选择直接搬运`, 'success')
}
function confirmContainer() {
  if (!containerCode.value.trim()) return pda.notify('请扫描容器码；不使用容器请选择直接搬运', 'warning')
  step.value = 'goods'
  pda.notify(`容器 ${containerCode.value} 已确认，开始连续扫描货物`, 'success')
  nextTick(() => materialInput.value?.focus())
}
function chooseDirect() {
  containerCode.value = ''
  directMode.value = true
  step.value = 'goods'
  pda.notify('已选择直接搬运，不使用容器', 'info')
  nextTick(() => materialInput.value?.focus())
}
function submitMaterial() {
  const code = barcode.value.trim()
  if (!code) return pda.notify('请扫描或输入货物条码/物料编码', 'warning')
  const result = scanStageTransportBarcode(selected.value.id, code, { locationCode: locationCode.value, containerCode: directMode.value ? '' : containerCode.value }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  finishScan(code, result)
}
function chooseNoBarcodeMaterial(line) {
  const product = productById(line.productId)
  if (!product) return
  barcode.value = product.code
  submitMaterial()
}
function finishScan(code, result) {
  lastScan.value = { code, sourceOrderId: result.line.sourceOrderId, product: result.product?.name || result.line.productId, stagedQty: result.stagedQty, qty: result.line.qty, container: result.container?.code || '', done: result.done }
  pda.notify(`${result.product?.name}：${result.stagedQty} / ${result.line.qty}`, result.stagedQty >= result.line.qty ? 'success' : 'info')
  barcode.value = ''
  if (result.done) step.value = 'complete'
  nextTick(() => materialInput.value?.focus())
}
function toggleGroup(task) {
  if (task.status !== 'pending') return
  groupIds.value = groupIds.value.includes(task.id) ? groupIds.value.filter((id) => id !== task.id) : [...groupIds.value, task.id]
}
function submitGroup() {
  if (groupIds.value.length < 2) return pda.notify('至少选择两个待备货任务现场组批', 'warning')
  const result = mergePendingTransportTasks(groupIds.value, { priority: 'normal' }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`已现场组批为 ${result.task.id}，包含 ${result.task.sourceCount} 张单据、${result.task.lineCount} 行物料`, 'success')
  groupIds.value = []
  groupMode.value = false
}
</script>

<template>
  <div class="pda-work pda-transport-task-view">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>搬运任务处理</span><small>领取任务后按步骤扫码，系统自动核对</small></div><span class="pda-count-big teal">{{ tasks.length }}</span></div>
      <div class="pda-mode-tabs"><button :class="{ active: !groupMode }" @click="groupMode = false"><PackageCheck :size="15" />待备货任务</button><button :class="{ active: groupMode }" @click="groupMode = true"><Container :size="15" />现场组批</button></div>
      <button v-if="groupMode" class="pda-primary-btn" :disabled="groupIds.length < 2" @click="submitGroup">合并选中任务并领取备货（{{ groupIds.length }} 项）</button>
      <div v-if="tasks.length" class="pda-work-list">
        <button v-for="task in tasks" :key="task.id" class="pda-work-card clickable" :class="{ danger: groupIds.includes(task.id) }" @click="groupMode ? toggleGroup(task) : pick(task)">
          <input v-if="groupMode" type="checkbox" :disabled="task.status !== 'pending'" :checked="groupIds.includes(task.id)" @click.stop @change="toggleGroup(task)" />
          <span class="pda-task-icon tone-teal"><PackageCheck :size="21" /></span><span class="pda-task-copy"><small>{{ task.id }} · {{ task.taskTypeLabel }} · {{ task.status === 'staged' ? '备货完成待派车' : task.status === 'staging' ? '备货中' : '待备货/组批' }}</small><strong>{{ task.title }}</strong><span>{{ task.sourceCount }} 张单据 · {{ task.lineCount }} 行 · {{ task.productCount }} 种物料</span><em>{{ task.unitSummary }} · {{ task.fromLabel }} → {{ task.toLabel }}</em></span><span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前没有待备货搬运任务</strong><span>单据发起搬运或现场组批后出现在这里。</span></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回搬运任务</button>
      <section class="pda-order-card"><div class="pda-order-top"><span class="pda-order-id">{{ selected.id }}</span><span class="pda-status-chip tone-teal">{{ selected.stage }}</span></div><div class="pda-order-material"><span><PackageCheck :size="22" /></span><div><small>{{ selected.sourceCount }}张单据 · {{ selected.lineCount }}行 · 已完成{{ stagedCount }}行</small><strong>{{ selected.title }}</strong><span>{{ selected.fromLabel }} → {{ selected.toLabel }}</span></div></div></section>
      <button v-if="selected.status === 'pending'" class="pda-primary-btn large" @click="claim"><QrCode :size="19" />领取任务并开始扫码<ArrowRight :size="17" /></button>

      <template v-else-if="selected.status === 'staging' && step === 'location'">
        <section class="pda-form-card pda-smart-form pda-step-card"><span class="pda-step-no">第 1 步 / 共 3 步</span><h3>扫描起点库位</h3><p>输入库位编码后按回车，系统确认本次货物从哪里取出。</p><input class="pda-flow-input" v-model="locationCode" placeholder="例如 C区-01" @keyup.enter="confirmLocation" /><button class="pda-primary-btn large" @click="confirmLocation">确认起点库位<ArrowRight :size="17" /></button></section>
      </template>

      <template v-else-if="selected.status === 'staging' && step === 'container'">
        <section class="pda-form-card pda-smart-form pda-step-card"><span class="pda-step-no">第 2 步 / 共 3 步</span><h3>扫描周转容器</h3><p>本次备货使用容器就扫描容器码；没有容器或直接搬货请选择直接搬运。</p><input class="pda-flow-input" v-model="containerCode" placeholder="例如 CNT-P-005" @keyup.enter="confirmContainer" /><button class="pda-primary-btn large" @click="confirmContainer">确认容器<ArrowRight :size="17" /></button><button class="pda-secondary-btn pda-direct-btn" @click="chooseDirect">不使用容器，直接搬运</button></section>
      </template>

      <template v-else-if="selected.status === 'staging'">
        <section class="pda-form-card pda-smart-form pda-step-card">
          <span class="pda-step-no">第 3 步 / 共 3 步 · {{ directMode ? '直接搬运' : `容器 ${containerCode}` }} · 起点 {{ locationCode }}</span>
          <h3>连续扫描货物，系统自动对数</h3>
          <p>光标停在这里直接扫下一件。条码自动识别物料、批次、来源单并累计数量。</p>
          <input ref="materialInput" v-model="barcode" class="pda-flow-input" placeholder="有条码直接扫；无条码输入物料编码或名称后回车" @keyup.enter="submitMaterial" />
          <div v-if="noBarcodeSuggestions.length" class="pda-no-barcode-list">
            <button v-for="line in noBarcodeSuggestions" :key="line.id" @click="chooseNoBarcodeMaterial(line)">
              <span><strong>{{ productById(line.productId)?.name }}</strong><small>{{ productById(line.productId)?.code }} · {{ line.sourceOrderId }} · 待备 {{ line.qty - (line.stagedQty || 0) }} {{ line.unit }}</small></span>
              <em>整行备齐</em>
            </button>
          </div>
          <div class="pda-input-note"><PackageCheck :size="15" /><span>有条码连续扫码逐件累计；无条码物料输入编码或名称后回车、或点选匹配行，系统直接把该物料待备数量整行记为已备。</span></div>
          <div v-if="lastScan" class="pda-scan-success"><CheckCircle2 :size="19" /><div><strong>{{ lastScan.product }}：{{ lastScan.stagedQty }} / {{ lastScan.qty }}</strong><span>{{ lastScan.sourceOrderId }} · {{ lastScan.done ? '该物料已备齐' : '继续扫描下一件' }}</span></div></div>
        </section>
        <section class="pda-form-card"><div class="pda-smart-list-title"><span>任务备货进度</span><small>{{ stagedCount }} / {{ selected.lines.length }} 行已完成</small></div><div class="pda-confirm-lines"><div v-for="line in selected.lines" :key="line.id"><span class="line-no">{{ line.lineNo }}</span><div><strong>{{ productById(line.productId)?.name }}</strong><small>{{ line.sourceOrderId }} · {{ line.stagedQty || 0 }} / {{ line.qty }} {{ line.unit }}</small></div><CheckCircle2 v-if="Number(line.stagedQty || 0) >= Number(line.qty)" :size="16" /></div></div></section>
      </template>

      <template v-else-if="selected.status === 'staged'">
        <section class="pda-form-card pda-step-card pda-stage-complete"><CheckCircle2 :size="34" /><h3>备货完成，等待调度派车</h3><p>{{ selected.sourceCount }} 张单据、{{ selected.lineCount }} 行物料已全部备妥。PC任务管理派车后，车辆任务才会开始运输。</p><button class="pda-primary-btn large" @click="selectedId = ''">返回搬运任务列表<ArrowRight :size="17" /></button></section>
      </template>
    </template>
  </div>
</template>
