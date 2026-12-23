<script setup>
import { computed, provide, ref } from 'vue'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Barcode,
  Bell,
  BadgeCheck,
  Bot,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  ClipboardList,
  Database,
  Factory,
  FileText,
  GitBranch,
  History,
  Info,
  Layers3,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  RotateCcw,
  Route,
  Server,
  Send,
  Settings2,
  ShoppingCart,
  TriangleAlert,
  Truck,
  UserRound,
  Warehouse,
  X,
} from 'lucide-vue-next'
import {
  ROLE_META,
  accountById,
  platform,
  resetPlatformData,
  supplierById,
} from '../shared/platformStore'
import LoginView from './views/LoginView.vue'
import DashboardView from './views/DashboardView.vue'
import TaskCenterView from './views/TaskCenterView.vue'
import PurchaseView from './views/PurchaseView.vue'
import SalesView from './views/SalesView.vue'
import InboundView from './views/InboundView.vue'
import OutboundView from './views/OutboundView.vue'
import InventoryView from './views/InventoryView.vue'
import TransferView from './views/TransferView.vue'
import StocktakeView from './views/StocktakeView.vue'
import MasterDataView from './views/MasterDataView.vue'
import BarcodeView from './views/BarcodeView.vue'
import PlatformView from './views/PlatformView.vue'
import SmartTasksView from './views/SmartTasksView.vue'
import SmartDevicesView from './views/SmartDevicesView.vue'
import SmartBoardView from './views/SmartBoardView.vue'
import MesView from './views/MesView.vue'
import SupplierDashboardView from './views/supplier/SupplierDashboardView.vue'
import SupplierSalesView from './views/supplier/SupplierSalesView.vue'
import SupplierOutboundView from './views/supplier/SupplierOutboundView.vue'

const VIEW_COMPONENTS = {
  dashboard: DashboardView,
  tasks: TaskCenterView,
  purchase: PurchaseView,
  'purchase-orders': PurchaseView,
  'purchase-plans': PurchaseView,
  'purchase-inbound': PurchaseView,
  sales: SalesView,
  'sales-orders': SalesView,
  'sales-shipping': SalesView,
  'sales-outbound': SalesView,
  inbound: InboundView,
  outbound: OutboundView,
  inventory: InventoryView,
  ledger: InventoryView,
  transfer: TransferView,
  stocktake: StocktakeView,
  master: MasterDataView,
  'master-products': MasterDataView,
  'master-warehouses': MasterDataView,
  'master-areas': MasterDataView,
  'master-locations': MasterDataView,
  'master-containers': MasterDataView,
  barcodes: BarcodeView,
  platform: PlatformView,
  'platform-suppliers': PlatformView,
  'platform-accounts': PlatformView,
  'platform-logs': PlatformView,
  'smart-tasks': SmartTasksView,
  'smart-devices': SmartDevicesView,
  'smart-board': SmartBoardView,
  mes: MesView,
  'supplier-dashboard': SupplierDashboardView,
  'supplier-sales': SupplierSalesView,
  'supplier-outbound': SupplierOutboundView,
}

const VIEW_META = {
  dashboard: { title: '工作台', group: '总览' },
  tasks: { title: '任务中心', group: '总览' },
  purchase: { title: '采购管理', group: '业务协同' },
  'purchase-orders': { title: '采购订单', group: '采购管理' },
  'purchase-plans': { title: '采购计划', group: '采购管理' },
  'purchase-inbound': { title: '入库订单跟踪', group: '采购管理' },
  sales: { title: '销售管理', group: '业务协同' },
  'sales-orders': { title: '销售订单', group: '销售管理' },
  'sales-shipping': { title: '发货计划', group: '销售管理' },
  'sales-outbound': { title: '出库订单跟踪', group: '销售管理' },
  inbound: { title: '入库订单', group: '仓储执行' },
  outbound: { title: '出库订单', group: '仓储执行' },
  transfer: { title: '调拨管理', group: '仓储执行' },
  stocktake: { title: '盘点管理', group: '仓储执行' },
  inventory: { title: '库存台账', group: '库存中心' },
  ledger: { title: '库存流水', group: '库存中心' },
  'smart-tasks': { title: '任务管理', group: '智能调度' },
  'smart-devices': { title: '智能设备', group: '智能调度' },
  'smart-board': { title: '任务看板', group: '智能调度' },
  mes: { title: '生产执行', group: '生产协同' },
  master: { title: '基础数据', group: '基础与平台' },
  'master-products': { title: '商品资料', group: '基础数据' },
  'master-warehouses': { title: '仓库资料', group: '基础数据' },
  'master-areas': { title: '库区资料', group: '基础数据' },
  'master-locations': { title: '库位资料', group: '基础数据' },
  'master-containers': { title: '容器资料', group: '基础数据' },
  barcodes: { title: '条码管理', group: '基础数据' },
  platform: { title: '平台支撑', group: '基础与平台' },
  'platform-suppliers': { title: '供应商维护', group: '平台管理' },
  'platform-accounts': { title: '账号权限', group: '平台管理' },
  'platform-logs': { title: '日志管理', group: '审计与接口' },
  'supplier-dashboard': { title: '供应商工作台', group: '供应商协同' },
  'supplier-sales': { title: '销售订单', group: '供应商协同' },
  'supplier-outbound': { title: '出库订单', group: '供应商协同' },
}

const ROLE_DESCRIPTION = {
  super_admin: '查看全局菜单与跨模块数据',
  manual_admin: '采购、销售、手工仓作业、库存、调拨与盘点',
  smart_admin: '采购、销售、智能仓任务调度、智能设备、任务看板、日志、库区与容器',
  supplier: '仅可访问本供应商销售与发货协同',
  manual_operator: '手工仓现场作业',
  smart_operator: '智能仓现场作业',
}

const query = new URLSearchParams(window.location.search)
const savedAccount = window.sessionStorage.getItem('hx-pc-account') || ''
const queryAccount = query.get('as') || ''
const resolveAccount = (value) => accountById(value) || platform.accounts.find((account) => account.username === value)
const initialAccount = resolveAccount(queryAccount) || resolveAccount(savedAccount)

const currentAccountId = ref(initialAccount && initialAccount.client === 'pc' && initialAccount.status === '启用' ? initialAccount.id : '')
if (currentAccountId.value) window.sessionStorage.setItem('hx-pc-account', currentAccountId.value)

const currentAccount = computed(() => accountById(currentAccountId.value) || null)
const currentRole = computed(() => currentAccount.value?.role || '')
const currentSupplier = computed(() => (currentAccount.value?.supplierId ? supplierById(currentAccount.value.supplierId) : null))

const procurementMenu = () => ({
  label: '采购管理',
  icon: ShoppingCart,
  children: [
    { id: 'purchase-orders', label: '采购订单', icon: FileText },
    { id: 'purchase-plans', label: '采购计划', icon: Send },
    { id: 'purchase-inbound', label: '入库订单跟踪', icon: ClipboardList },
  ],
})

const salesMenu = () => ({
  label: '销售管理',
  icon: Truck,
  children: [
    { id: 'sales-orders', label: '销售订单', icon: ClipboardList },
    { id: 'sales-shipping', label: '发货计划', icon: CalendarDays },
    { id: 'sales-outbound', label: '出库订单跟踪', icon: Truck },
  ],
})

const warehouseMenu = () => ({
  label: '仓储管理',
  icon: Warehouse,
  children: [
    { id: 'inbound', label: '入库订单', icon: ArrowDownToLine },
    { id: 'outbound', label: '出库订单', icon: ArrowUpFromLine },
    { id: 'transfer', label: '调拨管理', icon: Route },
    { id: 'stocktake', label: '盘点管理', icon: ListChecks },
  ],
})

const inventoryMenu = () => ({
  label: '库存管理',
  icon: Boxes,
  children: [
    { id: 'inventory', label: '库存台账', icon: Warehouse },
    { id: 'ledger', label: '库存流水', icon: History },
  ],
})

const masterMenu = (role) => {
  const children = [
    { id: 'master-products', label: '商品资料', icon: Boxes },
    { id: 'master-warehouses', label: '仓库资料', icon: Warehouse },
  ]
  if (role !== 'manual_admin') children.push({ id: 'master-areas', label: '库区资料', icon: Layers3 })
  children.push(
    { id: 'master-locations', label: '库位资料', icon: MapPin },
    { id: 'master-containers', label: '容器资料', icon: Database },
    { id: 'barcodes', label: '条码管理', icon: Barcode },
  )
  return { label: '基础数据', icon: Database, children }
}

const platformMenu = () => ({
  label: '平台管理',
  icon: Settings2,
  children: [
    { id: 'platform-suppliers', label: '供应商维护', icon: Building2 },
    { id: 'platform-accounts', label: '账号权限', icon: UserRound },
    { id: 'platform-logs', label: '日志管理', icon: FileText },
  ],
})

const menus = computed(() => {
  if (currentRole.value === 'supplier') {
    return [
      {
        label: '供应商协同',
        icon: Building2,
        children: [
          { id: 'supplier-dashboard', label: '工作台', icon: LayoutDashboard },
          { id: 'supplier-sales', label: '销售订单', icon: ClipboardList },
          { id: 'supplier-outbound', label: '出库订单', icon: Truck },
        ],
      },
    ]
  }
  const dashboard = {
    label: '总览',
    items: [
      { id: 'dashboard', label: '工作台', icon: LayoutDashboard },
      { id: 'tasks', label: '任务中心', icon: ListChecks },
    ],
  }
  if (currentRole.value === 'manual_admin') {
    return [dashboard, procurementMenu(), salesMenu(), warehouseMenu(), inventoryMenu(), masterMenu('manual_admin')]
  }
  if (currentRole.value === 'smart_admin') {
    return [
      dashboard,
      procurementMenu(),
      salesMenu(),
      warehouseMenu(),
      inventoryMenu(),
      {
        label: '智能调度',
        icon: GitBranch,
        children: [
          { id: 'smart-tasks', label: '任务管理', icon: ListChecks },
          { id: 'smart-devices', label: '智能设备', icon: Bot },
          { id: 'smart-board', label: '任务看板', icon: LayoutDashboard },
          { id: 'platform-logs', label: '日志管理', icon: FileText },
        ],
      },
      masterMenu('smart_admin'),
    ]
  }
  return [
    dashboard,
    procurementMenu(),
    salesMenu(),
    warehouseMenu(),
    inventoryMenu(),
    {
      label: '智能与生产',
      icon: Factory,
      children: [
        { id: 'smart-tasks', label: '任务管理', icon: ListChecks },
        { id: 'smart-devices', label: '智能设备', icon: Bot },
        { id: 'smart-board', label: '任务看板', icon: LayoutDashboard },
        { id: 'mes', label: '生产执行', icon: Factory },
      ],
    },
    masterMenu('super_admin'),
    platformMenu(),
  ]
})

function firstViewForRole(role) {
  return role === 'supplier' ? 'supplier-dashboard' : 'dashboard'
}

function menuItemIds(groups) {
  return groups.flatMap((group) => (group.children ? group.children.map((item) => item.id) : group.items.map((item) => item.id)))
}

const requestedView = query.get('view')
const allowedInitialViews = menuItemIds(menus.value)
const view = ref(allowedInitialViews.includes(requestedView) ? requestedView : firstViewForRole(currentRole.value))
const mobileNavOpen = ref(false)
const accountMenuOpen = ref(false)
const toasts = ref([])
let toastId = 0

function notify(message, tone = 'success') {
  const id = ++toastId
  toasts.value.push({ id, message, tone })
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }, 3600)
}

function navigate(id) {
  const allowed = menuItemIds(menus.value)
  if (!allowed.includes(id)) return
  view.value = id
  mobileNavOpen.value = false
  accountMenuOpen.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function login(account) {
  currentAccountId.value = account.id
  window.sessionStorage.setItem('hx-pc-account', account.id)
  view.value = firstViewForRole(account.role)
  mobileNavOpen.value = false
  accountMenuOpen.value = false
  notify(`已登录：${account.displayName} · ${ROLE_META[account.role].label}`, 'info')
}

function switchAccount(account) {
  if (!account || account.id === currentAccountId.value) {
    accountMenuOpen.value = false
    return
  }
  currentAccountId.value = account.id
  window.sessionStorage.setItem('hx-pc-account', account.id)
  view.value = firstViewForRole(account.role)
  accountMenuOpen.value = false
  notify(`已切换账号：${account.displayName}`, 'info')
}

function logout() {
  window.sessionStorage.removeItem('hx-pc-account')
  currentAccountId.value = ''
  accountMenuOpen.value = false
  view.value = ''
}

const activeComponent = computed(() => VIEW_COMPONENTS[view.value] || DashboardView)
const currentView = computed(() => VIEW_META[view.value] || VIEW_META.dashboard)
const roleMeta = computed(() => (currentRole.value ? ROLE_META[currentRole.value] : null))
const pcAccounts = computed(() => platform.accounts.filter((account) => account.client === 'pc' && account.status === '启用'))
const supplierMenu = computed(() => currentRole.value === 'supplier')

function accountSubtitle(account) {
  if (account.role === 'supplier') {
    const supplier = supplierById(account.supplierId)
    return `${supplier?.code || '供应商'} · 仅供应商菜单`
  }
  if (account.role === 'super_admin') return '全局菜单'
  if (account.role === 'manual_admin') return '手工仓菜单'
  if (account.role === 'smart_admin') return '智能仓菜单'
  return ROLE_META[account.role]?.label || ''
}

const toastIcon = { success: CheckCircle2, warning: TriangleAlert, danger: CircleAlert, info: Info }

provide('pc', {
  account: currentAccount,
  role: currentRole,
  navigate,
  notify,
  openAccountMenu: () => {
    accountMenuOpen.value = true
  },
  switchAccountById: (accountId) => {
    const account = accountById(accountId)
    if (account) switchAccount(account)
  },
})
</script>

<template>
  <LoginView v-if="!currentAccount" @login="login" />

  <div v-else class="app-shell pc-shell">
    <button v-if="mobileNavOpen" class="sidebar-backdrop" aria-label="关闭导航" @click="mobileNavOpen = false" />

    <aside class="sidebar pc-sidebar" :class="{ 'is-open': mobileNavOpen }">
      <div class="brand-row">
        <div class="brand-mark" aria-hidden="true"><Layers3 :size="20" :stroke-width="2.2" /></div>
        <div class="brand-copy">
          <strong>衡序</strong>
          <span>工业数字化平台</span>
        </div>
        <button class="icon-button sidebar-close" aria-label="关闭导航" @click="mobileNavOpen = false"><X :size="19" /></button>
      </div>

      <div class="site-chip org-chip">
        <div class="site-icon">
          <Building2 v-if="supplierMenu" :size="18" />
          <Factory v-else :size="18" />
        </div>
        <div>
          <strong>{{ supplierMenu ? currentSupplier?.name : '示例制造企业' }}</strong>
          <span>{{ supplierMenu ? `${supplierMenu ? currentAccount.username : ''} · 外部协同` : '一号车间 · 演示组织' }}</span>
        </div>
      </div>

      <nav class="side-nav" aria-label="主导航">
        <div v-for="group in menus" :key="group.label" class="nav-group">
          <template v-if="group.children">
            <button class="nav-parent" :class="{ active: group.children.some((item) => item.id === view) }">
              <component :is="group.icon" :size="18" :stroke-width="1.8" />
              <span>{{ group.label }}</span>
              <ChevronDown :size="15" />
            </button>
            <div class="nav-subitems">
              <button
                v-for="item in group.children"
                :key="item.id"
                class="nav-item nav-subitem"
                :class="{ active: view === item.id }"
                :aria-current="view === item.id ? 'page' : undefined"
                @click="navigate(item.id)"
              >
                <component :is="item.icon" :size="16" :stroke-width="1.8" />
                <span>{{ item.label }}</span>
                <span v-if="item.badge && !platform.dispatch.urgentInserted && platform.tasks.some((task) => task.status === 'exception')" class="nav-badge">{{ item.badge }}</span>
              </button>
            </div>
          </template>
          <template v-else>
            <div class="nav-group-label">{{ group.label }}</div>
            <button
              v-for="item in group.items"
              :key="item.id"
              class="nav-item"
              :class="{ active: view === item.id }"
              :aria-current="view === item.id ? 'page' : undefined"
              @click="navigate(item.id)"
            >
              <component :is="item.icon" :size="18" :stroke-width="1.8" />
              <span>{{ item.label }}</span>
              <span v-if="item.badge && !platform.dispatch.urgentInserted && platform.tasks.some((task) => task.status === 'exception')" class="nav-badge">{{ item.badge }}</span>
            </button>
          </template>
        </div>
      </nav>

      <div class="sidebar-foot pc-sidebar-foot">
        <div class="role-card-mini">
          <span>当前账号权限</span>
          <strong>{{ roleMeta?.label }}</strong>
          <small>{{ ROLE_DESCRIPTION[currentRole] }}</small>
        </div>
        <div class="prototype-mark">统一平台原型 · 演示数据</div>
      </div>
    </aside>

    <div class="main-shell">
      <header class="topbar pc-topbar">
        <div class="topbar-left">
          <button class="icon-button mobile-menu" aria-label="打开导航" @click="mobileNavOpen = true"><Menu :size="20" /></button>
          <div class="route-copy">
            <span>{{ currentView.group }}</span>
            <span class="route-slash">/</span>
            <strong>{{ currentView.title }}</strong>
          </div>
          <span class="topbar-org"><Building2 :size="14" /> {{ supplierMenu ? currentSupplier?.name : '示例制造企业 · 一号车间' }}</span>
        </div>

        <div class="topbar-actions">
          <div class="demo-pill"><span class="demo-dot"></span>演示数据</div>
          <button class="icon-button" title="重置演示数据" aria-label="重置演示数据" @click="resetPlatformData"><RotateCcw :size="17" /></button>
          <button class="icon-button has-indicator" title="查看消息" aria-label="查看消息" @click="notify('当前没有新的高优先级提醒', 'info')">
            <Bell :size="17" /><span class="indicator-dot"></span>
          </button>
          <button class="user-chip account-trigger" :aria-expanded="accountMenuOpen" @click="accountMenuOpen = !accountMenuOpen">
            <span class="avatar">{{ currentAccount.displayName.slice(0, 1) }}</span>
            <div class="user-copy">
              <strong>{{ currentAccount.displayName }}</strong>
              <span>{{ roleMeta?.label }}</span>
            </div>
            <ChevronDown :size="15" />
          </button>
        </div>

        <Transition name="soft">
          <div v-if="accountMenuOpen" class="account-popover">
            <div class="account-popover-head">
              <div>
                <span>演示账号</span>
                <strong>切换登录身份</strong>
              </div>
              <button class="icon-button subtle" aria-label="关闭账号菜单" @click="accountMenuOpen = false"><X :size="16" /></button>
            </div>
            <div class="account-popover-list">
              <button
                v-for="account in pcAccounts"
                :key="account.id"
                class="account-option"
                :class="{ active: account.id === currentAccountId }"
                @click="switchAccount(account)"
              >
                <span class="account-option-icon" :class="`tone-${ROLE_META[account.role].tone}`">
                  <Building2 v-if="account.role === 'supplier'" :size="17" />
                  <UserRound v-else :size="17" />
                </span>
                <span class="account-option-copy">
                  <strong>{{ account.displayName }}</strong>
                  <small>{{ account.username }} · {{ accountSubtitle(account) }}</small>
                </span>
                <BadgeCheck v-if="account.id === currentAccountId" :size="17" />
              </button>
            </div>
            <div class="account-popover-foot">
              <button class="button secondary small" @click="logout"><LogOut :size="15" />退出登录</button>
              <span>供应商账号由平台支撑自动分配</span>
            </div>
          </div>
        </Transition>
      </header>

      <main class="page-container pc-page">
        <Transition name="page" mode="out-in">
          <component :is="activeComponent" :key="`${currentAccountId}-${view}`" :view="view" />
        </Transition>
      </main>
    </div>

    <div class="toast-host" aria-live="polite">
      <TransitionGroup name="toast">
        <div v-for="toast in toasts" :key="toast.id" class="toast" :class="`tone-${toast.tone}`">
          <component :is="toastIcon[toast.tone]" :size="18" />
          <span>{{ toast.message }}</span>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>
