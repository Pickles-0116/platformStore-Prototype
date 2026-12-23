<script setup>
import { computed, provide, ref } from 'vue'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Bell,
  Bot,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  ClipboardList,
  Container,
  Info,
  Layers3,
  ListChecks,
  LogOut,
  PackageCheck,
  RefreshCw,
  Route,
  ScanBarcode,
  Send,
  ShieldCheck,
  TriangleAlert,
  UserCog,
  UserRound,
  Warehouse,
  X,
} from 'lucide-vue-next'
import { ROLE_META, accountById, platform } from '../shared/platformStore'
import PdaHome from './views/PdaHome.vue'
import PdaInboundView from './views/PdaInboundView.vue'
import PdaOutboundView from './views/PdaOutboundView.vue'
import PdaTransferView from './views/PdaTransferView.vue'
import PdaStocktakeView from './views/PdaStocktakeView.vue'
import PdaTakeoverView from './views/PdaTakeoverView.vue'
import PdaContainerView from './views/PdaContainerView.vue'
import PdaVehicleTaskView from './views/PdaVehicleTaskView.vue'
import PdaArrivalConfirmView from './views/PdaArrivalConfirmView.vue'
import PdaTaskTransferView from './views/PdaTaskTransferView.vue'
import PdaTransportTaskView from './views/PdaTransportTaskView.vue'
import PdaTasksView from './views/PdaTasksView.vue'
import PdaLabelsView from './views/PdaLabelsView.vue'
import PdaSyncView from './views/PdaSyncView.vue'

const COMPONENTS = {
  inbound: PdaInboundView,
  qc: PdaInboundView,
  putaway: PdaInboundView,
  outbound: PdaOutboundView,
  transfer: PdaTransferView,
  stocktake: PdaStocktakeView,
  takeover: PdaTakeoverView,
  container: PdaContainerView,
  'vehicle-task': PdaVehicleTaskView,
  arrival: PdaArrivalConfirmView,
  'task-transfer': PdaTaskTransferView,
  'transport-task': PdaTransportTaskView,
  tasks: PdaTasksView,
  labels: PdaLabelsView,
  sync: PdaSyncView,
}

const META = {
  home: { title: '作业首页', subtitle: '今日任务与现场操作' },
  inbound: { title: '扫码入库', subtitle: '扫描标签并登记实收数量' },
  qc: { title: '质量检验', subtitle: '只登记合格与不合格数量' },
  putaway: { title: '货物上架', subtitle: '确认商品、容器与目标库位' },
  outbound: { title: '扫码出库', subtitle: '按任务拣货并确认交接' },
  transfer: { title: '调拨', subtitle: '扫描调出与调入位置' },
  stocktake: { title: '盘点', subtitle: '扫码清点并提交实盘数量' },
  container: { title: '容器绑定', subtitle: '绑定或解绑容器与货物' },
  'vehicle-task': { title: '车辆调位', subtitle: '不关联单据的点对点车辆调位' },
  arrival: { title: '到位确认', subtitle: '人工点数复核后生成回执' },
  'task-transfer': { title: '任务转移', subtitle: '改派给其他车辆或人工执行' },
  'transport-task': { title: '搬运处理', subtitle: '领取任务、扫描货物库位、绑定容器并确认备货' },
  takeover: { title: '异常接管', subtitle: '人工接管异常并释放车辆' },
  tasks: { title: '个人任务', subtitle: '查看、接收并执行指派给当前账号的任务' },
  labels: { title: '标签管理', subtitle: '已有码补打、残码补标、无码期初建标' },
  sync: { title: '离线与同步', subtitle: '查看网络状态与本地待同步队列' },
}

const query = new URLSearchParams(window.location.search)
const saved = window.sessionStorage.getItem('hx-pda-account') || ''
const queryAccount = query.get('as') || ''
const initial = accountById(queryAccount) || accountById(saved)
const currentAccountId = ref(initial && ['manual_operator', 'smart_operator'].includes(initial.role) ? initial.id : '')
if (currentAccountId.value) window.sessionStorage.setItem('hx-pda-account', currentAccountId.value)
const view = ref('home')
const showAccounts = ref(false)
const toasts = ref([])
let toastId = 0

const currentAccount = computed(() => accountById(currentAccountId.value) || null)
const role = computed(() => currentAccount.value?.role || '')
const pdaAccounts = computed(() => platform.accounts.filter((a) => a.client === 'pda' && a.status === '启用'))
const isSmart = computed(() => role.value === 'smart_operator')
const newTaskCount = computed(() => platform.workTasks.filter((task) => task.assigneeId === currentAccountId.value && task.isNew && !['已完成', '已取消'].includes(task.status)).length)
const activeComponent = computed(() => COMPONENTS[view.value] || PdaHome)
const viewMeta = computed(() => META[view.value] || META.home)

const menuItems = computed(() => {
  const base = [
    { id: 'inbound', label: '扫码入库', desc: '待收货任务', icon: ArrowDownToLine, tone: 'teal' },
    { id: 'qc', label: '质量检验', desc: '待检与隔离', icon: ClipboardCheck, tone: 'amber' },
    { id: 'putaway', label: '货物上架', desc: '库位与容器', icon: PackageCheck, tone: 'green' },
    { id: 'outbound', label: '扫码出库', desc: '拣货与交接', icon: ArrowUpFromLine, tone: 'blue' },
    { id: 'transfer', label: '调拨', desc: '扫码移位', icon: Route, tone: 'clay' },
    { id: 'stocktake', label: '盘点', desc: '实盘提交', icon: ListChecks, tone: 'purple' },
  ]
  if (isSmart.value) {
    base.push({ id: 'container', label: '容器绑定', desc: '绑定 / 解绑货物', icon: Container, tone: 'teal' })
    base.push({ id: 'vehicle-task', label: '车辆调位', desc: '点对点无单据下达', icon: Send, tone: 'blue' })
    base.push({ id: 'arrival', label: '到位确认', desc: '人工确认后回执', icon: ClipboardCheck, tone: 'green' })
    base.push({ id: 'task-transfer', label: '任务转移', desc: '改派车辆或人工', icon: RefreshCw, tone: 'amber' })
    base.push({ id: 'transport-task', label: '搬运处理', desc: '备货扫码与绑容器', icon: ClipboardList, tone: 'teal' })
    base.push({ id: 'takeover', label: '异常接管', desc: '异常人工兜底', icon: UserCog, tone: 'red' })
  }
  return base
})

function notify(message, tone = 'success') {
  const id = ++toastId
  toasts.value.push({ id, message, tone })
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }, 3000)
}

function navigate(next) {
  const utilityViews = ['tasks', 'labels', 'sync']
  const smartOnly = ['container', 'vehicle-task', 'arrival', 'task-transfer', 'transport-task', 'takeover']
  if (next !== 'home' && !smartOnly.includes(next) && !utilityViews.includes(next) && !menuItems.value.some((item) => item.id === next)) return
  if (smartOnly.includes(next) && !isSmart.value) return
  view.value = next
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function login(account) {
  currentAccountId.value = account.id
  window.sessionStorage.setItem('hx-pda-account', account.id)
  view.value = 'home'
  showAccounts.value = false
  notify(`已登录：${account.displayName} · ${ROLE_META[account.role].label}`, 'info')
}

function logout() {
  window.sessionStorage.removeItem('hx-pda-account')
  currentAccountId.value = ''
  view.value = 'home'
  showAccounts.value = false
}

const toastIcon = { success: CheckCircle2, warning: TriangleAlert, danger: CircleAlert, info: Info }

function toggleOffline() {
  platform.pdaOffline = !platform.pdaOffline
  if (!Array.isArray(platform.syncQueue)) platform.syncQueue = []
  notify(platform.pdaOffline ? '已切换为离线作业，提交动作将暂存本地队列' : '网络已恢复，可以同步本地队列', platform.pdaOffline ? 'warning' : 'success')
}
function queueOperation(action, payload, label) {
  if (!Array.isArray(platform.syncQueue)) platform.syncQueue = []
  platform.syncQueue.unshift({ id: `OFF-${Date.now().toString(36).toUpperCase()}`, action, payload, label, time: '刚刚', status: '待同步' })
  addOfflineLog(label)
}
function addOfflineLog(label) {
  notify(`${label} 已暂存本地，等待恢复网络后同步`, 'warning')
}
function syncOfflineQueue() {
  platform.pdaOffline = false
  if (!Array.isArray(platform.syncQueue)) platform.syncQueue = []
  const count = platform.syncQueue.length
  platform.syncQueue = []
  notify(`网络已恢复，${count} 条本地记录已同步`, 'success')
}
function clearOfflineQueue() {
  platform.syncQueue = []
  notify('本地待同步队列已清空', 'info')
}

provide('pda', {
  account: currentAccount,
  role,
  isSmart,
  navigate,
  notify,
  toggleOffline,
  queueOperation,
  syncOfflineQueue,
  clearOfflineQueue,
  openAccounts: () => {
    showAccounts.value = true
  },
})
</script>

<template>
  <div class="pda-root">
    <Transition name="pda-fade" mode="out-in">
      <section v-if="!currentAccount" key="login" class="pda-login">
        <div class="pda-login-brand">
          <div class="pda-logo"><Layers3 :size="25" /></div>
          <span>衡序 · 仓储作业 PDA</span>
          <h1>现场作业端</h1>
          <p>与 PC 平台共用订单、库存和设备任务。选择作业员账号进入。</p>
        </div>

        <div class="pda-login-accounts">
          <div class="pda-login-label"><span>演示账号</span><small>账号决定可用作业菜单</small></div>
          <button v-for="account in pdaAccounts" :key="account.id" class="pda-login-card" :class="account.role === 'smart_operator' ? 'smart' : 'manual'" @click="login(account)">
            <span class="pda-login-icon"><Bot v-if="account.role === 'smart_operator'" :size="23" /><UserRound v-else :size="23" /></span>
            <span class="pda-login-copy">
              <small>{{ ROLE_META[account.role].label }} · {{ account.username }}</small>
              <strong>{{ account.displayName }}</strong>
              <span>{{ account.role === 'smart_operator' ? '六类基础作业 + 容器绑定、车辆调位、到位确认、任务转移、异常接管' : '入库、质检、上架、出库、调拨、盘点' }}</span>
            </span>
            <ChevronRight :size="19" />
          </button>
          <div class="pda-login-note"><ShieldCheck :size="16" /><span>手工仓与智能仓作业员是两个不同角色，智能仓作业员额外显示五项智能仓现场功能。</span></div>
        </div>
      </section>

      <section v-else key="app" class="pda-app">
        <header class="pda-header">
          <button v-if="view !== 'home'" class="pda-header-back" aria-label="返回首页" @click="navigate('home')"><ArrowLeft :size="21" /></button>
          <div v-else class="pda-header-logo"><Layers3 :size="20" /></div>
          <div class="pda-header-copy">
            <strong>{{ view === 'home' ? '衡序 PDA' : viewMeta.title }}</strong>
            <span>{{ view === 'home' ? '仓储现场作业端' : viewMeta.subtitle }}</span>
          </div>
          <button v-if="newTaskCount && view !== 'home' && view !== 'tasks'" class="pda-header-bell" aria-label="查看新任务" @click="navigate('tasks')"><Bell :size="18" /><span>{{ newTaskCount }}</span></button>
          <button class="pda-user" @click="showAccounts = true">
            <span>{{ currentAccount.displayName.slice(0, 1) }}</span>
            <div><strong>{{ currentAccount.displayName }}</strong><small>{{ ROLE_META[currentAccount.role].label }}</small></div>
            <ChevronRight :size="15" />
          </button>
        </header>

        <div v-if="view === 'home'" class="pda-home-userline">
          <div><Warehouse :size="16" /><span>当前作业仓</span><strong>{{ isSmart ? '智能仓 · 一号仓' : '手工仓 · 一号仓' }}</strong></div>
          <span class="pda-role-chip" :class="isSmart ? 'smart' : 'manual'">{{ isSmart ? '智能仓角色' : '手工仓角色' }}</span>
        </div>

        <main class="pda-main">
          <Transition name="pda-fade" mode="out-in">
            <component :is="activeComponent" :key="`${currentAccountId}-${view}`" :view="view" />
          </Transition>
        </main>

        <div v-if="showAccounts" class="pda-sheet-backdrop" @click.self="showAccounts = false">
          <div class="pda-account-sheet">
            <div class="pda-sheet-head"><div><span>当前登录</span><strong>{{ currentAccount.displayName }} · {{ ROLE_META[currentAccount.role].label }}</strong></div><button aria-label="关闭" @click="showAccounts = false"><X :size="19" /></button></div>
            <div class="pda-sheet-accounts">
              <button v-for="account in pdaAccounts" :key="account.id" :class="{ active: account.id === currentAccountId }" @click="login(account)">
                <span><UserRound :size="18" /></span>
                <div><strong>{{ account.displayName }}</strong><small>{{ ROLE_META[account.role].label }} · {{ account.role === 'smart_operator' ? '含容器、调位、到位确认、任务转移与异常接管' : '不含智能仓现场功能' }}</small></div>
                <CheckCircle2 v-if="account.id === currentAccountId" :size="18" />
              </button>
            </div>
            <button class="pda-logout" @click="logout"><LogOut :size="17" />退出登录</button>
          </div>
        </div>
      </section>
    </Transition>

    <div class="pda-toast-host">
      <TransitionGroup name="pda-toast">
        <div v-for="toast in toasts" :key="toast.id" class="pda-toast" :class="`tone-${toast.tone}`"><component :is="toastIcon[toast.tone]" :size="18" /><span>{{ toast.message }}</span></div>
      </TransitionGroup>
    </div>
  </div>
</template>
