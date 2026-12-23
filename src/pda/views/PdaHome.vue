<script setup>
import { computed, inject } from 'vue'
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Container,
  ListChecks,
  PackageCheck,
  RefreshCw,
  Route,
  ScanBarcode,
  Send,
  UserCog,
  Warehouse,
} from 'lucide-vue-next'
import { ROLE_META, platform } from '../../shared/platformStore'

const pda = inject('pda')
const myTasks = computed(() => platform.workTasks.filter((task) => task.assigneeId === pda.account.value.id && !['已完成', '已取消'].includes(task.status)))
const newCount = computed(() => myTasks.value.filter((task) => task.isNew).length)
const countByType = (type) => myTasks.value.filter((task) => task.type === type).length
const receiveCount = computed(() => countByType('receive'))
const qcCount = computed(() => countByType('qc'))
const putawayCount = computed(() => countByType('putaway'))
const outboundCount = computed(() => countByType('outbound'))
const transferCount = computed(() => countByType('transfer'))
const stocktakeCount = computed(() => countByType('stocktake'))
const confirmCount = computed(() => countByType('confirm'))
const exceptionCount = computed(() => countByType('takeover'))
const occupiedContainerCount = computed(() => platform.containers.filter((container) => container.status === '占用').length)
const idleVehicleCount = computed(() => platform.devices.filter((device) => device.enabled && device.onlineStatus === 'online' && device.status === 'idle').length)
const transferableTaskCount = computed(() => platform.tasks.filter((task) => ['queued', 'exception'].includes(task.status)).length)
const stagingTaskCount = computed(() => platform.tasks.filter((task) => ['pending', 'staging', 'staged'].includes(task.status) && task.flow === 'transport').length)

const menu = computed(() => {
  const items = [
    { id: 'inbound', label: '扫码入库', desc: '扫描标签并登记实收', icon: ArrowDownToLine, tone: 'teal', count: receiveCount.value, unit: '单待收' },
    { id: 'qc', label: '质量检验', desc: '合格 / 不合格数量', icon: ClipboardCheck, tone: 'amber', count: qcCount.value, unit: '单待检' },
    { id: 'putaway', label: '货物上架', desc: '库位、容器与确认', icon: PackageCheck, tone: 'green', count: putawayCount.value, unit: '单待上架' },
    { id: 'outbound', label: '扫码出库', desc: '拣货、发料与交接', icon: ArrowUpFromLine, tone: 'blue', count: outboundCount.value, unit: '单待拣' },
    { id: 'transfer', label: '调拨', desc: '扫码调出与调入', icon: Route, tone: 'clay', count: transferCount.value, unit: '单待执行' },
    { id: 'stocktake', label: '盘点', desc: '盲盘清点与提交', icon: ListChecks, tone: 'purple', count: stocktakeCount.value, unit: '项待盘' },
  ]
  if (pda.isSmart.value) {
    items.push({ id: 'container', label: '容器绑定', desc: '绑定 / 解绑货物', icon: Container, tone: 'teal', count: occupiedContainerCount.value, unit: '个占用' })
    items.push({ id: 'vehicle-task', label: '车辆调位', desc: '点对点无单据下达', icon: Send, tone: 'blue', count: idleVehicleCount.value, unit: '车待命' })
    items.push({ id: 'arrival', label: '到位确认', desc: '人工点数后回执', icon: ClipboardCheck, tone: 'green', count: confirmCount.value, unit: '项待确认' })
    items.push({ id: 'task-transfer', label: '任务转移', desc: '改派车辆或人工', icon: RefreshCw, tone: 'amber', count: transferableTaskCount.value, unit: '项可转移' })
    items.push({ id: 'transport-task', label: '搬运处理', desc: '扫码备货绑容器', icon: ClipboardList, tone: 'teal', count: stagingTaskCount.value, unit: '项待备货' })
    items.push({ id: 'takeover', label: '异常接管', desc: '异常人工兜底', icon: UserCog, tone: 'red', count: exceptionCount.value, unit: '项异常' })
  }
  return items
})
</script>

<template>
  <div class="pda-home">
    <section class="pda-greeting-card">
      <div class="pda-greeting-copy">
        <span>{{ ROLE_META[pda.account.value.role].label }} · 白班</span>
        <h1>{{ pda.account.value.displayName }}，开始今天的现场作业</h1>
        <p>先按自己的作业安排选择下方功能按钮；需要确认还有哪些任务未处理时，再进入「个人任务」查看、接收和执行。</p>
      </div>
      <div class="pda-greeting-mark"><Warehouse :size="29" /></div>
    </section>

    <section class="pda-section">
      <div class="pda-section-head"><div><strong>作业菜单</strong><span>{{ pda.isSmart.value ? '智能仓作业员可见 12 项功能' : '手工仓作业员可见 6 项功能' }}</span></div><ScanBarcode :size="18" /></div>
      <div class="pda-menu-grid">
        <button v-for="item in menu" :key="item.id" class="pda-menu-card" :class="`tone-${item.tone}`" @click="pda.navigate(item.id)">
          <span class="pda-menu-icon"><component :is="item.icon" :size="23" /></span>
          <span class="pda-menu-copy"><strong>{{ item.label }}</strong><small>{{ item.desc }}</small></span>
          <span class="pda-menu-count">{{ item.count }} <small>{{ item.unit }}</small></span>
          <ChevronRight class="pda-menu-arrow" :size="17" />
        </button>
      </div>
    </section>

    <button class="pda-personal-entry" :class="{ fresh: newCount > 0 }" @click="pda.navigate('tasks')">
      <span class="pda-personal-entry-icon"><ClipboardList :size="24" /></span>
      <span class="pda-personal-entry-copy"><small>待办与消息</small><strong>个人任务</strong><em>查看指派给我的收货、质检、上架、出库、调拨、盘点、到位确认和异常接管任务</em></span>
      <span class="pda-personal-entry-count"><b>{{ myTasks.length }}</b><small>{{ newCount ? `${newCount} 项新任务` : '项未完成' }}</small></span>
      <ArrowRight :size="19" />
    </button>

    <section class="pda-section">
      <div class="pda-section-head"><div><strong>现场工具</strong><span>标签管理与离线同步</span></div><ChevronRight :size="18" /></div>
      <div class="pda-tool-grid">
        <button class="pda-tool-card" @click="pda.navigate('labels')"><span class="tone-purple"><ScanBarcode :size="20" /></span><div><strong>标签管理</strong><small>补打 / 残码补标 / 期初建标</small></div></button>
        <button class="pda-tool-card" @click="pda.navigate('sync')"><span class="tone-teal"><Warehouse :size="20" /></span><div><strong>离线与同步</strong><small>查看网络与待同步队列</small></div></button>
      </div>
    </section>
  </div>
</template>
