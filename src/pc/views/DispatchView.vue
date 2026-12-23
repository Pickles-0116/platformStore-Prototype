<script setup>
import { computed, inject } from 'vue'
import {
  ArrowRight,
  BatteryMedium,
  Bot,
  CheckCircle2,
  Clock3,
  Info,
  MapPin,
  PackageCheck,
  PauseCircle,
  RadioTower,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  TriangleAlert,
  UserCog,
  Wifi,
  Zap,
} from 'lucide-vue-next'
import {
  handoffException,
  insertUrgentTask,
  platform,
  resetDispatch,
} from '../../shared/platformStore'

const pc = inject('pc')
const rank = { running: 0, arrived: 1, exception: 2, queued: 3, manual: 4 }
const taskRows = computed(() =>
  platform.tasks
    .map((task, index) => ({ task, index }))
    .filter(({ task }) => task.status !== 'done')
    .sort((a, b) => rank[a.task.status] - rank[b.task.status] || a.index - b.index)
    .map(({ task }) => task),
)
const statusCopy = {
  running: ['执行中', 'teal'],
  exception: ['异常挂起', 'red'],
  queued: ['待执行', 'blue'],
  manual: ['人工处理中', 'amber'],
  arrived: ['待工位交接', 'blue'],
}
const deviceCopy = {
  running: ['执行中', 'teal'],
  exception: ['异常挂起', 'red'],
  idle: ['待命', 'green'],
  waiting: ['待交接', 'blue'],
  charging: ['充电中', 'amber'],
  maintenance: ['维修', 'neutral'],
  offline: ['离线', 'neutral'],
}

const markerStyle = computed(() => {
  const a1 = platform.devices.find((d) => d.id === 'AGV-01')
  const a2 = platform.devices.find((d) => d.id === 'AGV-02')
  const a3 = platform.devices.find((d) => d.id === 'AGV-03')
  const pos = {}
  if (a1.status === 'exception') pos['AGV-01'] = { left: '63%', top: '36%' }
  else if (platform.dispatch.assignedId === 'AGV-01') pos['AGV-01'] = { left: '46%', top: '42%' }
  else pos['AGV-01'] = { left: '47%', top: '52%' }
  pos['AGV-02'] = a2.status === 'running' ? { left: '35%', top: '45%' } : { left: '38%', top: '51%' }
  if (platform.dispatch.assignedId === 'AGV-03' && a3.status === 'running') pos['AGV-03'] = { left: '51%', top: '32%' }
  else pos['AGV-03'] = a3.status === 'running' ? { left: '58%', top: '49%' } : { left: '58%', top: '51%' }
  return pos
})

function urgent() {
  const result = insertUrgentTask(pc.account.value.displayName)
  if (!result.ok) {
    pc.notify(result.message, 'warning')
    return
  }
  pc.notify(result.mode === 'idle' ? `${result.deviceId} 为空闲设备，直接接手急单 T-0954` : 'AGV-03 已在安全节点让行，T-0952 保留 24% 进度回到队列尾部', result.mode === 'idle' ? 'info' : 'warning')
}

function handoff(taskId) {
  const result = handoffException(taskId, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify('异常任务已转人工，AGV-01 已释放为待命', 'warning')
}

function reset() {
  resetDispatch(pc.account.value.displayName)
  pc.notify('任务池与设备状态已恢复初始演示数据', 'info')
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">智能调度 · 智能仓管理员菜单</div>
        <h1>设备调度</h1>
        <p>急单优先使用空闲设备；没有空闲设备时只在安全节点让行并保留任务进度，异常任务可转人工并释放设备。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="reset"><RefreshCw :size="16" />恢复初始调度</button>
        <button class="button urgent" :class="{ settled: platform.dispatch.urgentInserted }" :disabled="platform.dispatch.urgentInserted" @click="urgent"><CheckCircle2 v-if="platform.dispatch.urgentInserted" :size="17" /><Zap v-else :size="17" />{{ platform.dispatch.urgentInserted ? '急单已进入调度' : '插入急单 T-0954' }}</button>
      </div>
    </div>

    <div class="dispatch-grid">
      <section class="panel task-panel">
        <div class="panel-head"><div><span class="panel-kicker">TASK POOL</span><h2>设备任务池</h2></div><div class="task-legend"><span><i class="legend-dot urgent"></i>急单</span><span><i class="legend-dot running"></i>执行中</span><span><i class="legend-dot exception"></i>异常</span></div></div>
        <div class="task-list">
          <article v-for="task in taskRows" :key="task.id" class="task-row" :class="[`status-${task.status}`, { urgent: task.priority === 'urgent', requeued: task.requeued }]">
            <div class="task-rail"><span class="task-rail-icon"><Zap v-if="task.priority === 'urgent'" :size="17" /><TriangleAlert v-else-if="task.status === 'exception'" :size="17" /><UserCog v-else-if="task.status === 'manual'" :size="17" /><PauseCircle v-else-if="task.requeued" :size="17" /><Bot v-else :size="17" /></span></div>
            <div class="task-body">
              <div class="task-title-row"><div class="task-tags"><span class="task-id">{{ task.id }}</span><span class="task-type">{{ task.type }}</span><span v-if="task.priority === 'urgent'" class="micro-tag urgent">急单插队</span><span v-if="task.requeued" class="micro-tag requeued">让行重排</span></div><span class="status-pill" :class="`tone-${statusCopy[task.status][1]}`"><span class="pill-dot"></span>{{ statusCopy[task.status][0] }}</span></div>
              <div class="task-heading"><h3>{{ task.title }}</h3><span>× {{ task.cargoQty }} {{ task.cargoUnit }}</span></div>
              <div class="task-route"><span class="route-point"><i></i>{{ task.from }}</span><ArrowRight :size="15" /><span class="route-point"><i></i>{{ task.to }}</span><span class="task-device" :class="{ unassigned: !task.device }"><Bot :size="14" />{{ task.device || '待分配设备' }}</span></div>
              <div v-if="task.status === 'running'" class="task-progress-row"><div class="task-progress"><span :style="{ width: `${task.progress}%` }"></span></div><strong>{{ task.progress }}%</strong></div>
              <div v-if="task.status === 'exception'" class="task-exception"><ShieldAlert :size="17" /><div><strong>{{ task.exceptionId }} · {{ task.note }}</strong><span>设备已挂起，库存暂不扣减；仓管员核实后可转人工接管。</span></div></div>
              <div v-else-if="task.status === 'manual'" class="task-manual"><UserCog :size="16" /><span>{{ task.note }}</span></div>
              <div v-else class="task-note"><ScanLine v-if="task.status === 'running'" :size="15" /><Info v-else :size="15" /><span>{{ task.note }}</span></div>
            </div>
            <div class="task-action"><button v-if="task.status === 'exception'" class="button handoff" @click="handoff(task.id)"><UserCog :size="16" />转人工处理</button><div v-else-if="task.status === 'manual'" class="manual-stamp"><UserCog :size="16" />人工任务已派发</div><div v-else-if="task.status === 'arrived'" class="waiting-mark"><PackageCheck :size="15" />到站待交接</div><div v-else-if="task.requeued" class="saved-progress"><PauseCircle :size="16" />已保留 {{ task.progress }}%</div><div v-else-if="task.status === 'queued'" class="waiting-mark"><Clock3 :size="15" />等待调度</div></div>
          </article>
        </div>
        <div v-if="platform.dispatch.urgentInserted" class="dispatch-outcome"><CheckCircle2 :size="18" /><div v-if="platform.dispatch.assignedId === 'AGV-03'"><strong>AGV-03 已在安全节点完成让行</strong><span>T-0952 保留 24% 进度回到普通队列尾部，T-0954 开始执行。执行中的载货设备不会被凭空中断。</span></div><div v-else><strong>{{ platform.dispatch.assignedId }} 已直接接单</strong><span>异常任务转人工后释放空闲设备，系统优先使用空闲运力。</span></div></div>
      </section>

      <aside class="dispatch-side">
        <section class="panel map-panel">
          <div class="panel-head map-head"><div><span class="panel-kicker">FLOOR VIEW</span><h2>现场运行图</h2></div><span class="map-status"><span></span>一号车间 · 实测路线</span></div>
          <div class="factory-map">
            <div class="map-zone zone-a"><span>A区</span><strong>原料 / 成品</strong><small>A区-01 · A区-02 · A区-03</small></div>
            <div class="map-zone zone-b"><span>B区</span><strong>轴承 / 橡胶件</strong><small>B区-03 · B区-07</small></div>
            <div class="map-zone zone-in"><span>入库口</span><strong>收发货月台</strong></div>
            <div class="map-zone zone-line1"><span>装配一线</span><small>人机混行 · 限速 0.6 m/s</small></div>
            <div class="map-zone zone-line2"><span>装配二线</span><small>急单交付点</small></div>
            <div class="map-aisle aisle-main"><span>主通道</span></div><div class="map-aisle aisle-cross"></div>
            <div v-for="device in platform.devices" :key="device.id" class="agv-marker" :class="[device.status, { assigned: platform.dispatch.assignedId === device.id }]" :style="markerStyle[device.id]"><span class="marker-pulse"></span><Bot :size="18" :stroke-width="2" /><small>{{ device.id }}</small></div>
            <div class="map-legend"><span><i class="running"></i>执行</span><span><i class="exception"></i>异常</span><span><i class="idle"></i>待命</span></div>
          </div>
        </section>
        <section class="panel device-panel">
          <div class="panel-head map-head"><div><span class="panel-kicker">DEVICE FLEET</span><h2>设备状态</h2></div><span class="count-badge">{{ platform.devices.length }} / {{ platform.devices.length }} 在线</span></div>
          <div class="device-list">
            <div v-for="device in platform.devices" :key="device.id" class="device-row" :class="device.status"><span class="device-icon"><Bot :size="19" /></span><div class="device-copy"><div><strong>{{ device.id }}</strong><span>{{ device.model }}</span></div><small><MapPin :size="12" />{{ device.position }}<template v-if="device.taskId"> · {{ device.taskId }}</template></small></div><div class="device-meta"><span class="device-state" :class="`tone-${deviceCopy[device.status][1]}`"><span class="pill-dot"></span>{{ deviceCopy[device.status][0] }}</span><span class="battery"><BatteryMedium :size="15" />{{ device.battery }}%</span></div></div>
          </div>
        </section>
        <div class="side-tip"><RadioTower :size="16" /><span>设备任务状态与 PDA 人工接管共享同一任务数据；设备异常不会直接扣减库存。</span></div>
      </aside>
    </div>
  </section>
</template>
