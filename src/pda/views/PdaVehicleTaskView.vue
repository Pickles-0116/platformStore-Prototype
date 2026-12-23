<script setup>
import { computed, inject, reactive, ref } from 'vue'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  MapPin,
  Route,
  Send,
} from 'lucide-vue-next'
import {
  createPointToPointTask,
  platform,
} from '../../shared/platformStore'
import { SMART_LAYOUT } from '../../shared/smartLayout'

const pda = inject('pda')
const form = reactive({ deviceId: '', fromNode: 'N-RECV', toNode: 'N-OUT', reason: '调整车辆位置' })
const nodeOptions = computed(() => Object.entries(SMART_LAYOUT.nodes).map(([id, node]) => ({ id, label: node.label })))
const idleDevices = computed(() => platform.devices.filter((device) => device.enabled && device.onlineStatus === 'online' && device.status === 'idle'))
const myPointTasks = computed(() => platform.tasks.filter((task) => task.sourceType === 'PDA点对点下达' && task.createdBy === pda.account.value.displayName).slice(0, 5))
const selectedDevice = computed(() => platform.devices.find((device) => device.id === form.deviceId))

function onDeviceChange() {
  if (selectedDevice.value?.node) form.fromNode = selectedDevice.value.node
}
function submit() {
  const result = createPointToPointTask({ ...form }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`已下达车辆调位任务 ${result.task.id}：${form.deviceId} ${result.task.fromLabel} → ${result.task.toLabel}`, 'success')
  form.deviceId = ''
  form.reason = '调整车辆位置'
}
</script>

<template>
  <div class="pda-work pda-vehicle-task-view">
    <div class="pda-work-title"><div><span>点对点车辆调位</span><small>不关联业务单据，只调整车辆位置</small></div><span class="pda-count-big teal">{{ idleDevices.length }}</span></div>
    <section class="pda-form-card pda-smart-form">
      <label><span>待命车辆</span><select v-model="form.deviceId" @change="onDeviceChange"><option value="">请选择待命车辆</option><option v-for="device in idleDevices" :key="device.id" :value="device.id">{{ device.code }} · {{ device.name }} · {{ device.position || device.locationLabel }}</option></select></label>
      <div class="pda-smart-form-pair">
        <label><span>起点</span><select v-model="form.fromNode"><option v-for="node in nodeOptions" :key="node.id" :value="node.id">{{ node.label }}</option></select></label>
        <label><span>终点</span><select v-model="form.toNode"><option v-for="node in nodeOptions" :key="node.id" :value="node.id">{{ node.label }}</option></select></label>
      </div>
      <div class="pda-vehicle-route-preview"><span><Bot :size="18" /><strong>{{ selectedDevice?.code || '待选车辆' }}</strong></span><ArrowRight :size="16" /><span><MapPin :size="14" />{{ SMART_LAYOUT.nodes[form.fromNode]?.label }}</span><ArrowRight :size="16" /><span><MapPin :size="14" />{{ SMART_LAYOUT.nodes[form.toNode]?.label }}</span></div>
      <label><span>调位原因</span><input v-model="form.reason" placeholder="如产线待命、充电区、空车回收" /></label>
      <div class="pda-input-note"><Route :size="15" /><span>任务创建后进入 PC「任务管理」统一台账，来源显示“PDA点对点下达”，无关联单据；车辆到位后自动生成回执并完成任务。</span></div>
      <button class="pda-primary-btn large" :disabled="!form.deviceId" @click="submit"><Send :size="19" />下达车辆调位任务<ArrowRight :size="17" /></button>
    </section>

    <div class="pda-smart-list-title"><span>我下达的调位任务</span><small>{{ myPointTasks.length }} 条</small></div>
    <div v-if="myPointTasks.length" class="pda-smart-task-list">
      <article v-for="task in myPointTasks" :key="task.id">
        <span class="tone-blue"><Bot :size="18" /></span>
        <div><small>{{ task.id }} · {{ task.deviceCode }}</small><strong>{{ task.fromLabel }} → {{ task.toLabel }}</strong><em>{{ task.status === 'done' ? '已完成' : task.status === 'queued' ? '待执行' : task.status === 'running' ? '执行中' : task.status === 'cancelled' ? '已取消' : task.stage }}{{ task.receiptId ? ` · 回执 ${task.receiptId}` : '' }}</em></div>
      </article>
    </div>
    <div v-else class="pda-empty small"><CheckCircle2 :size="27" /><strong>还没有下达过调位任务</strong><span>选择一辆待命车辆和起终点即可下发。</span></div>
  </div>
</template>
