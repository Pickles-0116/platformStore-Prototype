<script setup>
import { computed, inject, ref } from 'vue'
import {
  ArrowRight,
  Bot,
  Boxes,
  CheckCircle2,
  Clock3,
  Container,
  GitBranch,
  MapPin,
  PackageCheck,
  Play,
  ReceiptText,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  TriangleAlert,
  UserCog,
  Warehouse,
  Wifi,
} from 'lucide-vue-next'
import {
  advanceSmartTask,
  completeSmartTaskManually,
  containerById,
  handoffException,
  orchestrateBusinessTask,
  platform,
  productById,
  resetDispatch,
  warehouseById,
} from '../../shared/platformStore'
import { SMART_LAYOUT, smartNode } from '../../shared/smartLayout'

const pc = inject('pc')
const selectedId = ref('BT-260907-001')

const businessTone = {
  待编排: 'amber',
  已编排: 'blue',
  作业中: 'teal',
  待交接: 'blue',
  已完成: 'green',
  异常挂起: 'red',
}
const operationTone = {
  等待前序: 'neutral',
  待分配: 'amber',
  执行中: 'teal',
  待交接: 'blue',
  人工处理中: 'amber',
  异常挂起: 'red',
  已完成: 'green',
}
const taskStatusCopy = {
  queued: ['待分配设备', 'blue'],
  running: ['执行中', 'teal'],
  arrived: ['待工位交接', 'blue'],
  exception: ['异常挂起', 'red'],
  manual: ['人工处理中', 'amber'],
  done: ['已完成', 'green'],
  cancelled: ['已取消', 'neutral'],
}
const deviceStatusCopy = {
  running: ['执行中', 'teal'],
  waiting: ['待交接', 'blue'],
  exception: ['异常挂起', 'red'],
  idle: ['待命', 'green'],
  charging: ['充电中', 'amber'],
  offline: ['离线', 'neutral'],
  maintenance: ['维修', 'neutral'],
}

const businessTasks = computed(() => platform.smart.businessTasks)
const selectedBusiness = computed(() => platform.smart.businessTasks.find((task) => task.id === selectedId.value) || platform.smart.businessTasks[0])
const selectedOperations = computed(() =>
  platform.smart.operations.filter((operation) => operation.businessTaskId === selectedId.value).sort((left, right) => left.seq - right.seq),
)
const selectedTasks = computed(() => {
  const ids = new Set(selectedOperations.value.map((operation) => operation.deviceTaskId).filter(Boolean))
  return [...ids].map((id) => platform.tasks.find((task) => task.id === id)).filter(Boolean)
})
const selectedReceipts = computed(() => platform.smart.receipts.filter((receipt) => receipt.businessTaskId === selectedId.value))
const pendingHandover = computed(() => platform.smart.operations.filter((operation) => operation.category === '工作站作业' && operation.status === '待交接'))
const exceptionTasks = computed(() => platform.tasks.filter((task) => ['exception', 'manual'].includes(task.status)))
const openExceptions = computed(() => exceptionTasks.value.length)

const laneLines = SMART_LAYOUT.lanes
  .map(([from, to]) => ({ from: smartNode(from), to: smartNode(to) }))
  .filter((line) => line.from && line.to)
const selectedRoute = computed(() => selectedTasks.value.find((task) => Array.isArray(task.route) && task.route.length)?.route || [])
const selectedRoutePoints = computed(() => selectedRoute.value.map((nodeId) => nodePoint(nodeId)).filter(Boolean).join(' '))
const stationMarkers = computed(() =>
  SMART_LAYOUT.stations
    .map((station) => ({ ...station, point: smartNode(station.node) }))
    .filter((station) => station.point),
)

function operationsFor(businessTaskId) {
  return platform.smart.operations.filter((operation) => operation.businessTaskId === businessTaskId)
}
function taskById(taskId) {
  return platform.tasks.find((task) => task.id === taskId)
}
function zoneStyle(zone) {
  return { left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%` }
}
function deviceStyle(device) {
  const point = smartNode(device.node) || { x: 6, y: 92 }
  return { left: `${point.x}%`, top: `${point.y}%` }
}
function stationStyle(station) {
  return { left: `${station.point.x}%`, top: `${station.point.y}%` }
}
function nodePoint(nodeId) {
  const point = smartNode(nodeId)
  return point ? `${point.x},${point.y}` : ''
}
function routePoints(task) {
  return (task.route || []).map((nodeId) => nodePoint(nodeId)).filter(Boolean).join(' ')
}
function receiptEmptyText() {
  if (!selectedBusiness.value) return ''
  if (selectedBusiness.value.status === '待编排') return '尚未拆单，选择业务任务生成 WES 作业指令'
  if (selectedTasks.value.some((task) => task.status === 'manual')) return '异常已转人工，现场核实并补账后生成回执'
  if (selectedTasks.value.some((task) => task.status === 'exception')) return '设备异常挂起，库存暂不过账'
  if (selectedTasks.value.some((task) => task.status === 'arrived')) return '设备已到站，等待智能仓作业员在 PDA 完成工位交接'
  if (selectedTasks.value.some((task) => task.status === 'queued')) return '任务已排队，等待空闲设备接单'
  if (selectedReceipts.value.length) return '库存与单据已一致过账'
  return '等待设备完成并产生交接回执'
}

function orchestrate(task) {
  const result = orchestrateBusinessTask(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  selectedId.value = task.id
  if (result.task.device) {
    pc.notify(`${task.id} 已生成 2 项 WES 作业指令，${result.task.id} 已分配给 ${result.task.device}`, 'success')
  } else {
    pc.notify(`${task.id} 已生成 2 项 WES 作业指令与 ${result.task.id}，当前无空闲设备，任务进入排队`, 'warning')
  }
}

function advance(task) {
  const result = advanceSmartTask(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  if (result.arrived) {
    pc.notify(`${task.id} 已到达${task.to}，设备释放出站，工位交接任务已派发给陈琪`, 'success')
  } else {
    pc.notify(`${task.id} 已推进至「${smartNode(task.route[result.task.routeIndex])?.label || ''}」，当前进度 ${task.progress}%`, 'info')
  }
}

function handoff(task) {
  const result = handoffException(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  const dispatched = result.dispatched || []
  if (task.businessTaskId && !dispatched.length) selectedId.value = task.businessTaskId
  if (dispatched.length) {
    pc.notify(`${task.id} 已转人工处理；${dispatched.map((item) => item.deviceId).join('、')} 已释放并自动接取 ${dispatched.map((item) => item.taskId).join('、')}`, 'warning')
  } else {
    pc.notify(`${task.id} 已转人工处理，设备已释放；现场核实后请完成人工补账`, 'warning')
  }
}

function manualPost(task) {
  const result = completeSmartTaskManually(task.id, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  if (task.businessTaskId) selectedId.value = task.businessTaskId
  pc.notify(`${task.exceptionId || task.id} 人工核实完成：回执 ${result.receipt.id}，库存已过账 ${result.receipt.qty} ${result.receipt.unit}`, 'success')
}

function reset() {
  resetDispatch(pc.account.value.displayName)
  selectedId.value = 'BT-260907-001'
  pc.notify('智能仓业务任务、作业指令、设备、库存和回执已恢复初始演示状态', 'info')
}
</script>

<template>
  <section class="view-stack smart-wms-view">
    <div class="page-heading">
      <div>
        <div class="eyebrow">智能调度 · WES 作业编排与 WCS 设备协同</div>
        <h1>智能仓协同</h1>
        <p>业务任务经 WES 拆单、WCS 按路径推进；到站后由人工复核交接，回执一次完成库存、容器、单据和任务过账。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="reset"><RefreshCw :size="16" />恢复智能仓演示</button>
      </div>
    </div>

    <div class="smart-top-grid">
      <section class="panel smart-demand-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">BUSINESS DEMAND</span><h2>业务任务队列</h2></div>
          <span class="smart-head-count">{{ businessTasks.length }} 项需求</span>
        </div>
        <div class="smart-demand-list">
          <article
            v-for="task in businessTasks"
            :key="task.id"
            class="smart-demand-row"
            :class="{ active: selectedId === task.id, pending: task.status === '待编排' }"
            role="button"
            tabindex="0"
            @click="selectedId = task.id"
            @keydown.enter="selectedId = task.id"
          >
            <span class="smart-demand-icon" :class="`tone-${businessTone[task.status] || 'neutral'}`"><GitBranch :size="18" /></span>
            <div class="smart-demand-copy">
              <div>
                <span class="smart-code">{{ task.id }}</span>
                <span class="smart-type-tag">{{ task.name }}</span>
                <span v-if="task.priority !== '普通'" class="micro-tag urgent">{{ task.priority }}</span>
              </div>
              <strong>{{ productById(task.productId)?.name || task.name }} × {{ task.qty }} {{ task.unit }}</strong>
              <small>{{ task.sourceOrderId }} · {{ task.partner }} · 计划 {{ task.due }} 前完成</small>
            </div>
            <div class="smart-demand-side">
              <span class="status-pill" :class="`tone-${businessTone[task.status] || 'neutral'}`"><span class="pill-dot"></span>{{ task.status }}</span>
              <button v-if="task.status === '待编排'" class="button primary small smart-orchestrate-btn" @click.stop="orchestrate(task)"><Play :size="13" />拆单编排</button>
              <span v-else class="smart-op-count">{{ operationsFor(task.id).length }} 项作业指令</span>
            </div>
          </article>
        </div>
      </section>

      <section class="panel smart-map-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">PHYSICAL MODEL</span><h2>智能仓物理对象与设备位姿</h2></div>
          <span class="map-status"><span></span>一号仓 · 智能作业区</span>
        </div>
        <div class="smart-map">
          <svg class="smart-map-lanes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line v-for="(line, index) in laneLines" :key="index" :x1="line.from.x" :y1="line.from.y" :x2="line.to.x" :y2="line.to.y" />
            <polyline v-if="selectedRoutePoints" :points="selectedRoutePoints" class="smart-route-glow" />
            <polyline v-if="selectedRoutePoints" :points="selectedRoutePoints" class="smart-route-active" />
          </svg>
          <div v-for="zone in SMART_LAYOUT.zones" :key="zone.id" class="smart-zone" :class="`zone-${zone.tone}`" :style="zoneStyle(zone)">
            <span>{{ zone.label }}</span>
            <strong>{{ zone.caption }}</strong>
            <small>{{ zone.meta }}</small>
          </div>
          <div v-for="station in stationMarkers" :key="station.id" class="smart-station-pin" :style="stationStyle(station)" :title="`${station.name} · ${station.policy}`">
            <span></span>{{ station.id }}
          </div>
          <div v-for="device in platform.devices" :key="device.id" class="smart-device-marker" :class="device.status" :style="deviceStyle(device)" :title="`${device.id} · ${device.position} · 电量 ${device.battery}%`">
            <span class="marker-pulse"></span><Bot :size="17" :stroke-width="2" /><small>{{ device.id }}</small>
          </div>
          <div class="map-legend">
            <span><i class="running"></i>执行</span><span><i class="waiting"></i>待交接</span><span><i class="exception"></i>异常</span><span><i class="idle"></i>待命</span>
          </div>
        </div>
        <div class="smart-device-strip">
          <div v-for="device in platform.devices" :key="device.id" class="smart-device-chip">
            <span class="device-dot" :class="device.status"></span>
            <div><strong>{{ device.id }}</strong><small>{{ device.position }}</small></div>
            <span class="smart-device-state" :class="`tone-${deviceStatusCopy[device.status]?.[1] || 'neutral'}`">{{ deviceStatusCopy[device.status]?.[0] || device.status }}</span>
            <span class="smart-battery">{{ device.battery }}%</span>
          </div>
        </div>
      </section>
    </div>

    <section class="panel smart-flow-panel">
      <div class="panel-head smart-flow-head">
        <div><span class="panel-kicker">WES → WCS → HANDOVER → RECEIPT</span><h2>编排链路 · {{ selectedBusiness?.id }} {{ selectedBusiness?.name }}</h2></div>
        <div class="smart-flow-summary">
          <span><GitBranch :size="14" />{{ selectedOperations.length }} 项作业指令</span>
          <span><Bot :size="14" />{{ selectedTasks.length }} 项设备任务</span>
          <span><ReceiptText :size="14" />{{ selectedReceipts.length }} 张回执</span>
        </div>
      </div>
      <div class="smart-flow-board">
        <div class="smart-flow-lane lane-demand">
          <div class="smart-lane-title"><span>01</span><div><strong>业务任务</strong><small>来源单据与需求</small></div></div>
          <article v-if="selectedBusiness" class="smart-flow-card demand-card">
            <div class="flow-card-top"><span class="smart-code">{{ selectedBusiness.id }}</span><span class="status-pill" :class="`tone-${businessTone[selectedBusiness.status] || 'neutral'}`"><span class="pill-dot"></span>{{ selectedBusiness.status }}</span></div>
            <h3>{{ selectedBusiness.name }}</h3>
            <p>{{ productById(selectedBusiness.productId)?.name || selectedBusiness.name }} × {{ selectedBusiness.qty }} {{ selectedBusiness.unit }}</p>
            <dl>
              <div><dt>来源单据</dt><dd>{{ selectedBusiness.sourceOrderId }}</dd></div>
              <div><dt>上游来源</dt><dd>{{ selectedBusiness.sourceNo }}</dd></div>
              <div><dt>往来方</dt><dd>{{ selectedBusiness.partner }}</dd></div>
              <div><dt>作业仓 / 时限</dt><dd>{{ warehouseById(selectedBusiness.warehouseId)?.name }} · {{ selectedBusiness.due }}</dd></div>
              <div><dt>批次 / 容器</dt><dd>{{ selectedBusiness.batch || '—' }} · {{ containerById(selectedBusiness.containerId)?.code || '—' }}</dd></div>
            </dl>
            <button v-if="selectedBusiness.status === '待编排'" class="button primary small flow-primary-action" @click="orchestrate(selectedBusiness)"><Play :size="13" />拆单编排</button>
          </article>
        </div>

        <div class="smart-flow-lane lane-wes">
          <div class="smart-lane-title"><span>02</span><div><strong>WES 作业指令</strong><small>拆单、依赖与工位策略</small></div></div>
          <template v-if="selectedOperations.length">
            <article v-for="operation in selectedOperations" :key="operation.id" class="smart-op-card" :class="`tone-${operationTone[operation.status] || 'neutral'}`">
              <div class="flow-card-top"><span class="smart-code">{{ operation.id }}</span><span class="smart-mini-status" :class="`tone-${operationTone[operation.status] || 'neutral'}`">{{ operation.status }}</span></div>
              <strong>{{ operation.title }}</strong>
              <p>{{ operation.category }} · {{ operation.type }}</p>
              <div class="smart-op-route"><span>{{ operation.fromLabel }}</span><ArrowRight :size="12" /><span>{{ operation.toLabel }}</span></div>
              <small v-if="operation.dependsOn" class="smart-dependency">依赖 {{ operation.dependsOn }} 完成后释放</small>
              <small v-else-if="operation.stationName" class="smart-station-note"><MapPin :size="12" />{{ operation.stationName }} · {{ operation.handoverPolicy || '按设备任务执行并回传' }}</small>
            </article>
          </template>
          <div v-else class="smart-lane-empty"><GitBranch :size="22" /><strong>等待 WES 拆单</strong><span>生成设备搬运指令与工位交接指令，并建立前后依赖。</span></div>
        </div>

        <div class="smart-flow-lane lane-wcs">
          <div class="smart-lane-title"><span>03</span><div><strong>WCS 设备任务</strong><small>分配、路径与状态推进</small></div></div>
          <template v-if="selectedTasks.length">
            <article v-for="task in selectedTasks" :key="task.id" class="smart-device-task-card" :class="`state-${task.status}`">
              <div class="flow-card-top"><span class="smart-code">{{ task.id }}</span><span class="smart-mini-status" :class="`tone-${taskStatusCopy[task.status]?.[1] || 'neutral'}`">{{ taskStatusCopy[task.status]?.[0] || task.status }}</span></div>
              <strong>{{ task.title }}</strong>
              <p>{{ task.from }} → {{ task.to }} · {{ task.cargoQty }} {{ task.cargoUnit }}</p>
              <div class="smart-task-device-line"><span><Bot :size="13" />{{ task.device || '尚未分配设备' }}</span><small v-if="task.flow === 'wes'">WES 生成</small><small v-else>预置在途任务</small></div>
              <div v-if="task.status !== 'queued'" class="task-progress-row smart-progress"><div class="task-progress"><span :style="{ width: `${task.progress || 0}%` }"></span></div><strong>{{ task.progress || 0 }}%</strong></div>
              <div class="smart-task-note"><ScanLine v-if="task.status === 'running'" :size="14" /><ShieldAlert v-else-if="['exception', 'manual'].includes(task.status)" :size="14" /><CheckCircle2 v-else :size="14" /><span>{{ task.note }}</span></div>
              <button v-if="task.status === 'running' && task.flow === 'wes'" class="button primary small smart-advance-btn" @click="advance(task)"><Play :size="13" />推进一格</button>
              <div v-else-if="task.status === 'arrived'" class="smart-arrived-tip"><PackageCheck :size="14" />到站待交接 · 已派发给陈琪</div>
            </article>
          </template>
          <div v-else class="smart-lane-empty"><Bot :size="22" /><strong>尚无设备任务</strong><span>WES 拆单后生成设备任务，再由空闲设备接单执行。</span></div>
        </div>

        <div class="smart-flow-lane lane-receipt">
          <div class="smart-lane-title"><span>04</span><div><strong>交接回执与过账</strong><small>库存、容器、单据、任务</small></div></div>
          <template v-if="selectedReceipts.length">
            <article v-for="receipt in selectedReceipts" :key="receipt.id" class="smart-receipt-card">
              <div class="flow-card-top"><span class="smart-code">{{ receipt.id }}</span><span class="smart-mini-status tone-green">已过账</span></div>
              <strong>{{ receipt.stockEffect }}</strong>
              <p>{{ receipt.summary }}</p>
              <dl>
                <div><dt>设备任务</dt><dd>{{ receipt.deviceTaskId }} · {{ receipt.deviceId }}</dd></div>
                <div><dt>容器</dt><dd>{{ containerById(receipt.containerId)?.code || receipt.containerId || '—' }}</dd></div>
                <div><dt>库存单据</dt><dd>{{ receipt.stockDocId }}</dd></div>
                <div><dt>库存流水</dt><dd>{{ receipt.ledgerId }}</dd></div>
                <div><dt>确认人 / 时间</dt><dd>{{ receipt.actor }} · {{ receipt.postedAt }}</dd></div>
              </dl>
            </article>
          </template>
          <div v-else class="smart-lane-empty" :class="{ 'is-ready': selectedTasks.some((task) => task.status === 'arrived') }">
            <ReceiptText :size="22" /><strong>{{ receiptEmptyText() }}</strong><span>回执同时固化设备完成、容器位置、库存流水、来源单据和任务状态。</span>
          </div>
        </div>
      </div>
    </section>

    <div class="smart-bottom-grid">
      <section class="panel smart-handover-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">WORKSTATION HANDOVER</span><h2>工位交接与最近回执</h2></div>
          <span class="smart-head-count">{{ pendingHandover.length }} 项待交接</span>
        </div>
        <div class="smart-handover-body">
          <div v-if="pendingHandover.length" class="smart-handover-list">
            <article v-for="operation in pendingHandover" :key="operation.id" class="smart-handover-row">
              <span class="smart-handover-icon"><PackageCheck :size="18" /></span>
              <div><small>{{ operation.id }} · {{ operation.stationName }}</small><strong>{{ operation.title }}</strong><span>{{ containerById(operation.containerId)?.code }} · {{ operation.cargoQty }} {{ operation.cargoUnit }} · {{ taskById(operation.deviceTaskId)?.device }}</span></div>
              <div class="smart-handover-wait"><Clock3 :size="14" />等待陈琪 PDA 确认</div>
            </article>
          </div>
          <div v-else class="smart-inline-empty"><PackageCheck :size="19" /><span>暂无到站待交接任务。设备到达出库复核站后，会自动出现在这里和智能仓作业员 PDA。</span></div>
          <div class="smart-receipt-list">
            <div class="smart-subhead"><span>最近回执</span><small>{{ platform.smart.receipts.length }} 张</small></div>
            <article v-for="receipt in platform.smart.receipts.slice(0, 3)" :key="receipt.id" class="smart-receipt-row">
              <span class="smart-receipt-icon"><ReceiptText :size="17" /></span>
              <div><small>{{ receipt.id }} · {{ receipt.mode === 'manual' ? '人工补账回执' : '设备交接回执' }}</small><strong>{{ receipt.stockEffect }}</strong><span>{{ receipt.summary }}</span></div>
              <span class="smart-receipt-amount">{{ receipt.qty }} {{ receipt.unit }}</span>
            </article>
            <div v-if="!platform.smart.receipts.length" class="smart-inline-empty quiet"><ReceiptText :size="19" /><span>尚未产生回执。完成工位交接或异常补账后，将在这里保留过账结果。</span></div>
          </div>
        </div>
      </section>

      <section class="panel smart-exception-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">EXCEPTION CLOSURE</span><h2>设备异常与人工闭环</h2></div>
          <span class="smart-head-count">{{ openExceptions }} 项待闭环</span>
        </div>
        <div class="smart-exception-body">
          <article v-for="task in exceptionTasks" :key="task.id" class="smart-exception-card" :class="task.status">
            <div class="smart-exception-head">
              <span class="smart-exception-icon"><TriangleAlert v-if="task.status === 'exception'" :size="18" /><UserCog v-else :size="18" /></span>
              <div><small>{{ task.exceptionId || task.id }} · {{ task.id }}</small><strong>{{ task.title }} × {{ task.cargoQty }} {{ task.cargoUnit }}</strong><span>{{ task.from }} → {{ task.to }} · {{ task.device }}</span></div>
              <span class="status-pill" :class="`tone-${taskStatusCopy[task.status]?.[1] || 'neutral'}`"><span class="pill-dot"></span>{{ taskStatusCopy[task.status]?.[0] || task.status }}</span>
            </div>
            <p>{{ task.note }}</p>
            <div class="smart-exception-actions">
              <template v-if="task.status === 'exception'">
                <button class="button handoff" @click="handoff(task)"><UserCog :size="15" />转人工接管</button>
                <small>设备挂起，库存暂不扣减；释放后的空闲运力会优先接取排队中的 WES 任务。</small>
              </template>
              <template v-else>
                <button class="button primary small" @click="manualPost(task)"><CheckCircle2 :size="14" />人工核实完成并补账</button>
                <small>现场核实实物后一次完成库存扣减、来源容器更新、流水、任务关闭与人工回执。</small>
              </template>
            </div>
          </article>
          <div v-if="!exceptionTasks.length" class="smart-inline-empty success"><CheckCircle2 :size="19" /><span>当前没有异常挂起或待补账的设备任务，所有异常均已闭环。</span></div>
        </div>
      </section>
    </div>

    <div class="module-note">
      <ShieldAlert :size="16" />
      <span>原型边界：设备位置与进度由演示动作推进，不代表真实 PLC/AGV 接入。回执动作按单一状态写入库存、容器、单据、任务、流水和审计，用于验证智能仓作业口径与页面闭环。</span>
    </div>
  </section>
</template>
