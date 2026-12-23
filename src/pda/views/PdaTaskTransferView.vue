<script setup>
import { computed, inject, reactive, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  UserRound,
} from 'lucide-vue-next'
import {
  containerById,
  platform,
  productById,
  transferSmartTask,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const target = reactive({ mode: 'vehicle', deviceId: '', reason: '现场改派' })
const transferable = computed(() => platform.tasks.filter((task) => ['queued', 'exception'].includes(task.status)))
const selected = computed(() => platform.tasks.find((task) => task.id === selectedId.value))
const targetDevices = computed(() =>
  platform.devices.filter((device) => {
    if (!device.enabled || device.onlineStatus !== 'online' || device.status !== 'idle' || !selected.value) return false
    if (!device.capabilities.includes(selected.value.taskType)) return false
    if (selected.value.carrierType === 'direct' && !device.supportsDirect) return false
    if (selected.value.carrierType === 'container') {
      const container = containerById(selected.value.containerId)
      if (container && !device.containerTypes.includes(container.type)) return false
    }
    return true
  }),
)

function pick(task) {
  selectedId.value = task.id
  target.mode = 'vehicle'
  target.deviceId = ''
  target.reason = task.status === 'exception' ? '现场核实后改派' : '现场任务转移'
}
function submit() {
  if (target.mode === 'vehicle' && !target.deviceId) return pda.notify('请选择目标车辆', 'warning')
  const payload = target.mode === 'vehicle' ? { deviceId: target.deviceId, reason: target.reason } : { executorName: '人工搬运组', reason: target.reason }
  const result = transferSmartTask(selected.value.id, payload, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`任务 ${result.task.id} 已转移给 ${result.target}，原执行资源已释放，任务号保持不变`, 'success')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work pda-transfer-task-view">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>任务转移</span><small>将待执行或异常任务改派给其他车辆或人工</small></div><span class="pda-count-big amber">{{ transferable.length }}</span></div>
      <div v-if="transferable.length" class="pda-work-list">
        <button v-for="task in transferable" :key="task.id" class="pda-work-card clickable" :class="{ danger: task.status === 'exception' }" @click="pick(task)">
          <span class="pda-task-icon" :class="task.status === 'exception' ? 'tone-red' : 'tone-blue'"><RefreshCw :size="21" /></span>
          <span class="pda-task-copy"><small>{{ task.id }} · {{ task.taskTypeLabel }} · {{ task.status === 'exception' ? '异常挂起' : '待执行' }}</small><strong>{{ task.title }}</strong><span>{{ task.fromLabel || task.from }} → {{ task.toLabel || task.to }}</span><em>当前：{{ task.deviceCode || '未分配' }} · {{ task.stage }}</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前没有可转移任务</strong><span>待执行任务和设备异常挂起任务可以在此改派。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回可转移任务</button>
      <section class="pda-order-card">
        <div class="pda-order-top"><span class="pda-order-id">{{ selected.id }}</span><span class="pda-status-chip" :class="selected.status === 'exception' ? 'tone-red' : 'tone-blue'">{{ selected.status === 'exception' ? '异常挂起' : '待执行' }}</span></div>
        <div class="pda-order-material"><span><RefreshCw :size="22" /></span><div><small>{{ selected.taskTypeLabel }} · {{ selected.moveScopeLabel }}</small><strong>{{ selected.title }}</strong><span v-if="(selected.lines?.length || 0) > 1">{{ selected.sourceCount }} 张单据 · {{ selected.lineCount }} 行 · {{ selected.productCount }} 种物料 · {{ selected.unitSummary }}</span><span v-else>{{ productById(selected.productId)?.name || '空车' }} · {{ selected.cargoQty || '' }} {{ selected.cargoUnit || '' }}</span></div></div>
      </section>
      <section class="pda-form-card pda-smart-form">
        <div class="pda-input-note warning"><RefreshCw :size="15" /><span>当前执行资源：{{ selected.deviceCode || '未分配' }}。转移后原车辆释放，新车辆/人工接管，任务号 {{ selected.id }} 不变。</span></div>
        <div class="pda-mode-tabs compact">
          <button :class="{ active: target.mode === 'vehicle' }" @click="target.mode = 'vehicle'"><Bot :size="15" />转移给车辆</button>
          <button :class="{ active: target.mode === 'human' }" @click="target.mode = 'human'"><UserRound :size="15" />转人工处理</button>
        </div>
        <label v-if="target.mode === 'vehicle'"><span>目标车辆</span><select v-model="target.deviceId"><option value="">请选择待命且能力匹配的车辆</option><option v-for="device in targetDevices" :key="device.id" :value="device.id">{{ device.code }} · {{ device.typeLabel }} · {{ device.loadKg }}kg</option></select></label>
        <div v-else class="pda-scan-success"><UserRound :size="19" /><div><strong>转移给人工搬运组</strong><span>车辆释放，任务进入人工处理中，由 PC 任务管理继续跟踪人工完成。</span></div></div>
        <label><span>转移原因</span><input v-model="target.reason" placeholder="填写改派原因" /></label>
        <button class="pda-primary-btn large" :disabled="target.mode === 'vehicle' && !target.deviceId" @click="submit"><RefreshCw :size="19" />确认任务转移<ArrowRight :size="17" /></button>
      </section>
    </template>
  </div>
</template>
