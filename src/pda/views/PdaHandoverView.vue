<script setup>
import { computed, inject, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  Container,
  PackageCheck,
  QrCode,
  ShieldCheck,
} from 'lucide-vue-next'
import {
  confirmSmartHandover,
  containerById,
  platform,
  productById,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const scanned = ref(false)
const pending = computed(() =>
  platform.smart.operations.filter((operation) => operation.category === '工作站作业' && operation.status === '待交接'),
)
const recentReceipts = computed(() => platform.smart.receipts.filter((receipt) => receipt.mode === 'device').slice(0, 2))
const selected = computed(() => platform.smart.operations.find((operation) => operation.id === selectedId.value))
const linkedTask = computed(() => platform.tasks.find((task) => task.id === selected.value?.deviceTaskId))
const linkedContainer = computed(() => containerById(selected.value?.containerId))
const product = computed(() => productById(selected.value?.productId))

function pick(operation) {
  selectedId.value = operation.id
  scanned.value = false
}

function scanContainer() {
  scanned.value = true
  pda.notify(`已识别容器 ${linkedContainer.value?.code || '—'}，与设备到站记录一致`, 'success')
}

function submit() {
  if (!scanned.value) {
    pda.notify('请先扫描并核对容器码，再确认交接', 'warning')
    return
  }
  const result = confirmSmartHandover(selected.value.id, pda.account.value.displayName)
  if (!result.ok) {
    pda.notify(result.message, 'danger')
    return
  }
  pda.notify(`交接完成：回执 ${result.receipt.id}，库存已过账 ${result.receipt.qty} ${result.receipt.unit}，空托盘已释放`, 'success')
  selectedId.value = ''
  scanned.value = false
}
</script>

<template>
  <div class="pda-work pda-handover">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>工作站复核交接</span><small>仅智能仓作业员可见 · 设备到站后触发</small></div><span class="pda-count-big teal">{{ pending.length }}</span></div>

      <div v-if="recentReceipts.length" class="pda-handover-receipts">
        <article v-for="receipt in recentReceipts" :key="receipt.id" class="pda-handover-receipt">
          <span><CheckCircle2 :size="19" /></span>
          <div><small>最近过账回执 · {{ receipt.id }}</small><strong>{{ receipt.stockEffect }}</strong><em>{{ receipt.deviceTaskId }} · 流水 {{ receipt.ledgerId }} · {{ receipt.postedAt }}</em></div>
        </article>
      </div>

      <div v-if="pending.length" class="pda-work-list">
        <button v-for="operation in pending" :key="operation.id" class="pda-work-card clickable" @click="pick(operation)">
          <span class="pda-task-icon tone-teal"><PackageCheck :size="21" /></span>
          <span class="pda-task-copy">
            <small>{{ operation.id }} · {{ operation.stationName }}</small>
            <strong>{{ operation.title }}</strong>
            <span>{{ productById(operation.productId)?.name || '器具' }} × {{ operation.cargoQty }} {{ operation.cargoUnit }}</span>
            <em>设备任务 {{ operation.deviceTaskId }} · 容器 {{ containerById(operation.containerId)?.code || '—' }}</em>
          </span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty">
        <CheckCircle2 :size="31" />
        <strong>当前没有待交接任务</strong>
        <span>智能仓设备到达出库复核站等人工工位后，会自动出现在这里并发送新任务提醒。</span>
        <button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button>
      </div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回待交接任务</button>
      <section class="pda-handover-card">
        <span class="pda-handover-kicker">{{ selected.id }} · {{ selected.type }}</span>
        <h2>{{ selected.title }}</h2>
        <p>{{ selected.stationName }} · {{ product?.name }} × {{ selected.cargoQty }} {{ selected.cargoUnit }}</p>
        <div class="pda-handover-grid">
          <div><Container :size="16" /><span>到达容器</span><strong>{{ linkedContainer?.code || '—' }}</strong></div>
          <div><Bot :size="16" /><span>到站设备</span><strong>{{ linkedTask?.device || '—' }}</strong></div>
          <div><ShieldCheck :size="16" /><span>设备任务</span><strong>{{ linkedTask?.id || '—' }}</strong></div>
          <div><PackageCheck :size="16" /><span>绑定数量</span><strong>{{ linkedContainer?.qty }} {{ selected.cargoUnit }}</strong></div>
        </div>
      </section>
      <section class="pda-form-card">
        <div class="pda-takeover-steps">
          <div><span>1</span><div><strong>设备到站回执已确认</strong><small>{{ linkedTask?.device }} 已到达{{ selected.stationName }}，任务状态为待交接</small></div></div>
          <div><span>2</span><div><strong>扫描容器并核对实物</strong><small>核对 {{ linkedContainer?.code }}、{{ product?.name }} × {{ selected.cargoQty }} {{ selected.cargoUnit }}，检查标签与外观</small></div></div>
          <div><span>3</span><div><strong>确认后一次事务过账</strong><small>释放设备与空托盘、扣减库存、关闭出库单和设备任务、写入回执与流水</small></div></div>
        </div>
        <button class="pda-secondary-btn" @click="scanContainer"><QrCode :size="17" />{{ scanned ? `已核对 ${linkedContainer?.code}` : '模拟扫描容器码' }}</button>
        <div v-if="scanned" class="pda-input-note"><CheckCircle2 :size="15" /><span>容器码与设备到站记录一致，绑定量 {{ linkedContainer?.qty }} {{ selected.cargoUnit }}。确认后将按 {{ selected.cargoQty }} {{ selected.cargoUnit }} 过账，剩余 {{ Math.max(0, Number(linkedContainer?.qty || 0) - Number(selected.cargoQty || 0)) }} {{ selected.cargoUnit }}。</span></div>
      </section>
      <button class="pda-primary-btn large teal sticky-action" :disabled="!scanned" @click="submit"><PackageCheck :size="20" />确认交接并生成回执<ArrowRight :size="18" /></button>
    </template>
  </div>
</template>
