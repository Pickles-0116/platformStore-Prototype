<script setup>
import { computed, inject, ref } from 'vue'
import {
  Activity,
  BatteryMedium,
  Bot,
  CheckCircle2,
  Clock3,
  Eye,
  MapPin,
  PackageCheck,
  RadioTower,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-vue-next'
import { platform, productById } from '../../shared/platformStore'
import { SMART_LAYOUT, smartNode } from '../../shared/smartLayout'

const pc = inject('pc')
const selectedTaskId = ref('')
const activeStatuses = ['pending', 'queued', 'running', 'arrived', 'confirming', 'exception', 'manual']
const statusCopy = {
  pending: ['待分配', 'amber'],
  queued: ['待执行', 'blue'],
  running: ['执行中', 'teal'],
  arrived: ['已到位', 'blue'],
  confirming: ['待人工确认', 'blue'],
  exception: ['异常挂起', 'red'],
  manual: ['人工处理中', 'amber'],
  done: ['已完成', 'green'],
  cancelled: ['已取消', 'neutral'],
}
const deviceCopy = {
  idle: ['待命', 'green'],
  assigned: ['已分配', 'blue'],
  running: ['执行中', 'teal'],
  exception: ['异常', 'red'],
  charging: ['充电', 'amber'],
  offline: ['离线', 'neutral'],
  maintenance: ['维修', 'neutral'],
}
const activeTasks = computed(() =>
  platform.tasks
    .filter((task) => activeStatuses.includes(task.status))
    .sort((left, right) => ['exception', 'confirming', 'running', 'queued', 'pending', 'manual'].indexOf(left.status) - ['exception', 'confirming', 'running', 'queued', 'pending', 'manual'].indexOf(right.status)),
)
const selectedTask = computed(() => platform.tasks.find((task) => task.id === selectedTaskId.value) || activeTasks.value[0] || null)
const routeTasks = computed(() => activeTasks.value.filter((task) => Array.isArray(task.route) && task.route.length > 1))
const laneLines = SMART_LAYOUT.lanes.map(([from, to]) => ({ from: smartNode(from), to: smartNode(to) })).filter((line) => line.from && line.to)
const stationMarkers = computed(() => SMART_LAYOUT.stations.map((station) => ({ ...station, point: smartNode(station.node) })).filter((station) => station.point))
const recentReceipts = computed(() => platform.smart.receipts.slice(0, 4))
const recentLogs = computed(() => platform.smart.interfaceLogs.slice(0, 4))

function zoneStyle(zone) {
  return { left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%` }
}
function deviceStyle(device) {
  const point = smartNode(device.node) || { x: 8, y: 90 }
  return { left: `${point.x}%`, top: `${point.y}%` }
}
function stationStyle(station) {
  return { left: `${station.point.x}%`, top: `${station.point.y}%` }
}
function routePoints(task) {
  return (task.route || []).map((nodeId) => smartNode(nodeId)).filter(Boolean).map((point) => `${point.x},${point.y}`).join(' ')
}
function statusLabel(status) {
  return statusCopy[status]?.[0] || status
}
function statusTone(status) {
  return statusCopy[status]?.[1] || 'neutral'
}
function deviceLabel(status) {
  return deviceCopy[status]?.[0] || status
}
function deviceTone(status) {
  return deviceCopy[status]?.[1] || 'neutral'
}
function locateTask(task) {
  selectedTaskId.value = task.id
  pc.notify(`看板已高亮任务 ${task.id}；调度操作请回到任务管理`, 'info')
}
function locateDevice(device) {
  if (device.taskId) {
    selectedTaskId.value = device.taskId
    pc.notify(`看板已定位 ${device.code} 当前任务 ${device.taskId}`, 'info')
  } else {
    pc.notify(`${device.code} 当前无任务，位于 ${device.position || device.locationLabel}`, 'info')
  }
}
</script>

<template>
  <section class="view-stack smart-board-view">
    <div class="page-heading">
      <div>
        <div class="eyebrow">智能调度 · 只读可视化展示</div>
        <h1>任务看板</h1>
        <p>展示任务执行、车辆位置与状态、异常点和最近回执。看板只读，不执行派车、提急、改派、确认或取消。</p>
      </div>
      <div class="board-readonly-mark"><Eye :size="16" />只读展示 · 调度请进入任务管理</div>
    </div>

    <div class="smart-board-grid">
      <section class="panel board-map-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">WAREHOUSE LIVE VIEW</span><h2>车辆与任务运行视图</h2></div>
          <span class="map-status"><span></span>智能仓 · 一号仓 / 二号仓关联作业区</span>
        </div>
        <div class="smart-map board-smart-map">
          <svg class="smart-map-lanes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line v-for="(line, index) in laneLines" :key="index" :x1="line.from.x" :y1="line.from.y" :x2="line.to.x" :y2="line.to.y" />
            <polyline v-for="task in routeTasks" :key="task.id" :points="routePoints(task)" class="board-task-route" :class="[`route-${task.status}`, { highlighted: selectedTask?.id === task.id }]" />
          </svg>
          <div v-for="zone in SMART_LAYOUT.zones" :key="zone.id" class="smart-zone" :class="`zone-${zone.tone}`" :style="zoneStyle(zone)">
            <span>{{ zone.label }}</span><strong>{{ zone.caption }}</strong><small>{{ zone.meta }}</small>
          </div>
          <div v-for="station in stationMarkers" :key="station.id" class="smart-station-pin" :style="stationStyle(station)"><span></span>{{ station.id }}</div>
          <button v-for="device in platform.devices" :key="device.id" class="smart-device-marker board-device-marker" :class="device.status" :style="deviceStyle(device)" :title="`${device.code} · ${deviceLabel(device.status)} · ${device.position || device.locationLabel} · 电量 ${device.battery}%`" @click="locateDevice(device)">
            <span class="marker-pulse"></span><Bot :size="17" :stroke-width="2" /><small>{{ device.code }}</small>
          </button>
          <div class="map-legend">
            <span><i class="running"></i>执行</span><span><i class="waiting"></i>已分配</span><span><i class="exception"></i>异常</span><span><i class="idle"></i>待命</span>
          </div>
        </div>
        <div class="board-selected-task" v-if="selectedTask">
          <div><span class="status-pill" :class="`tone-${statusTone(selectedTask.status)}`"><span class="pill-dot"></span>{{ statusLabel(selectedTask.status) }}</span><strong>{{ selectedTask.id }} · {{ selectedTask.title }}</strong><small>{{ selectedTask.fromLabel || selectedTask.from }} → {{ selectedTask.toLabel || selectedTask.to }}</small></div>
          <div><span>{{ selectedTask.deviceCode || '未分配车辆' }}</span><span>{{ selectedTask.stage }}</span><span v-if="selectedTask.progress">{{ selectedTask.progress }}%</span></div>
        </div>
      </section>

      <aside class="board-side">
        <section class="panel board-task-panel">
          <div class="panel-head"><div><span class="panel-kicker">ACTIVE TASKS</span><h2>活动任务</h2></div><span class="count-badge">{{ activeTasks.length }} 项</span></div>
          <div class="board-task-list">
            <button v-for="task in activeTasks" :key="task.id" class="board-task-row" :class="[`state-${task.status}`, { active: selectedTask?.id === task.id }]" @click="locateTask(task)">
              <span class="board-task-state"><component :is="task.status === 'exception' ? ShieldAlert : task.status === 'confirming' ? PackageCheck : task.status === 'running' ? Bot : Clock3" :size="16" /></span>
              <span class="board-task-copy"><small>{{ task.id }} · {{ task.taskTypeLabel }} · {{ task.moveScopeLabel }}</small><strong>{{ productById(task.productId)?.name || task.title }}</strong><em>{{ task.deviceCode || '待分配' }} · {{ task.stage }}</em></span>
              <span class="status-pill" :class="`tone-${statusTone(task.status)}`">{{ statusLabel(task.status) }}</span>
            </button>
            <div v-if="!activeTasks.length" class="smart-inline-empty success"><CheckCircle2 :size="18" /><span>当前没有活动任务。</span></div>
          </div>
        </section>

        <section class="panel board-fleet-panel">
          <div class="panel-head"><div><span class="panel-kicker">FLEET STATUS</span><h2>车辆状态</h2></div><span class="count-badge">{{ platform.devices.length }} 台</span></div>
          <div class="board-fleet-list">
            <button v-for="device in platform.devices" :key="device.id" class="board-fleet-row" @click="locateDevice(device)">
              <span class="board-fleet-icon" :class="`tone-${deviceTone(device.status)}`"><Bot :size="17" /></span>
              <span><strong>{{ device.code }} · {{ device.name }}</strong><small><MapPin :size="11" />{{ device.position || device.locationLabel }} · {{ device.taskId || '无任务' }}</small></span>
              <span class="board-fleet-meta"><em :class="`tone-${deviceTone(device.status)}`">{{ deviceLabel(device.status) }}</em><small>{{ device.battery }}%</small></span>
            </button>
          </div>
        </section>
      </aside>
    </div>

    <div class="smart-board-lower">
      <section class="panel">
        <div class="panel-head"><div><span class="panel-kicker">RECENT RECEIPTS</span><h2>最近回执</h2></div><span class="count-badge">{{ platform.smart.receipts.length }} 张</span></div>
        <div class="board-receipt-list">
          <article v-for="receipt in recentReceipts" :key="receipt.id"><span class="tone-green"><CheckCircle2 :size="17" /></span><div><strong>{{ receipt.id }} · {{ receipt.taskId }}</strong><small>{{ receipt.summary }}</small><em>{{ receipt.stockEffect }}</em></div></article>
          <div v-if="!recentReceipts.length" class="smart-inline-empty quiet"><CheckCircle2 :size="17" /><span>暂无回执。普通任务到位后自动生成，人工确认任务在 PDA 确认成功后生成。</span></div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="panel-kicker">INTERFACE ACTIVITY</span><h2>最近接口活动</h2></div><span class="count-badge">{{ platform.smart.interfaceLogs.length }} 条</span></div>
        <div class="board-log-list">
          <article v-for="log in recentLogs" :key="log.id"><span :class="log.result.includes('失败') ? 'tone-red' : 'tone-blue'"><RadioTower :size="17" /></span><div><strong>{{ log.category }} · {{ log.action }}</strong><small>{{ log.taskId || log.deviceCode || '系统' }} · {{ log.externalSystem }}</small><em>{{ log.result }} · {{ log.message }}</em></div></article>
        </div>
      </section>
    </div>
  </section>
</template>
