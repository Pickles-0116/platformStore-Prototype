<script setup>
import { computed, inject } from 'vue'
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  ListChecks,
  Route,
  ShoppingCart,
  TriangleAlert,
  Truck,
  UserRound,
  Warehouse,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  ROLE_META,
  platform,
  productById,
  supplierById,
  warehouseById,
} from '../../shared/platformStore'

const pc = inject('pc')
const role = computed(() => pc.role.value)

const pendingInbound = computed(() => platform.inboundOrders.filter((item) => !['已完成', '已关闭'].includes(item.status)))
const pendingOutbound = computed(() => platform.outboundOrders.filter((item) => item.status !== '已完成'))

const roleBanner = computed(() => {
  if (role.value === 'smart_admin') {
    return {
      tone: 'blue',
      tag: ROLE_META.smart_admin.label,
      title: '智能仓作业视图',
      text: '当前角色可查看采购、销售、库区、容器、库位和智能设备任务。供应商维护、平台账号与 MES 不在本角色菜单中。',
    }
  }
  if (role.value === 'manual_admin') {
    return {
      tone: 'amber',
      tag: ROLE_META.manual_admin.label,
      title: '手工仓作业视图',
      text: '当前角色可使用采购、销售、基础仓储订单、库存、调拨和盘点菜单。库区、设备、供应商维护和平台账号不在此角色菜单中。',
    }
  }
  return {
    tone: 'teal',
    tag: ROLE_META.super_admin.label,
    title: '全局运营视图',
    text: '当前账号拥有全局菜单，可查看采购、销售、供应商、仓储、库存、调度、MES、主数据与平台支撑。',
  }
})

const workbenchItems = computed(() => {
  if (role.value === 'smart_admin') {
    return platform.tasks.filter((task) => ['running', 'exception', 'confirming', 'queued', 'pending'].includes(task.status)).slice(0, 4).map((task) => ({
      id: task.id,
      tag: `${task.taskTypeLabel || task.taskType} · ${task.deviceCode || '待分配'}`,
      title: task.title,
      meta: `${task.fromLabel || task.from} → ${task.toLabel || task.to} · ${task.lineCount > 1 ? `${task.lineCount}行 / ${task.sourceCount}张单据` : `${task.cargoQty || 0} ${task.cargoUnit || ''}`}`,
      status: task.status === 'running' ? '执行中' : task.status === 'exception' ? '异常挂起' : task.status === 'confirming' ? '待人工确认' : task.status === 'pending' ? '待分配' : '待执行',
      tone: task.status === 'running' ? 'teal' : task.status === 'exception' ? 'red' : task.status === 'confirming' ? 'blue' : task.priority === 'urgent' ? 'amber' : 'blue',
      view: 'smart-tasks',
    }))
  }
  const inbound = pendingInbound.value.slice(0, 2).map((order) => ({
    id: order.id,
    tag: `${order.type} · ${supplierById(order.supplierId)?.name || order.customerName || '内部来源'}`,
    title: productById(order.productId)?.name || '',
    meta: `${order.plannedQty} ${productById(order.productId)?.unit || '件'} · ${warehouseById(order.warehouseId)?.name}`,
    status: order.status,
    tone: ORDER_STATUS_TONE[order.status] || 'neutral',
    view: 'inbound',
  }))
  const outbound = pendingOutbound.value.slice(0, 2).map((order) => ({
    id: order.id,
    tag: `${order.type} · ${order.source}`,
    title: productById(order.productId)?.name || '',
    meta: `${order.targetName} · 申请 ${order.requestedQty} ${order.unit}`,
    status: order.status,
    tone: ORDER_STATUS_TONE[order.status] || 'neutral',
    view: 'outbound',
  }))
  return [...inbound, ...outbound].slice(0, 4)
})

const processCards = [
  { title: '采购 → 供应商 → 入库', text: 'ERP 采购订单 → 采购计划 → 供应商销售订单接单 → 打印标签更新入库订单 → PDA 收货', icon: ShoppingCart, tone: 'amber', view: 'purchase-orders' },
  { title: '销售 → 仓储 → 出库', text: 'ERP 销售订单 → 发货计划 → 仓储出库订单 → PDA 拣货交接 → 库存扣减', icon: Truck, tone: 'teal', view: 'sales-orders' },
  { title: '平台账号与权限', text: '新增供应商时直接分配供应商账号；不同内部角色看到不同菜单', icon: UserRound, tone: 'blue', view: 'platform-suppliers' },
  { title: '生产执行', text: '生产订单投料与产出登记、按确认口径对比、完工结果回传', icon: Factory, tone: 'clay', view: 'mes' },
]
</script>

<template>
  <section class="view-stack pc-dashboard">
    <div class="page-heading">
      <div>
        <div class="eyebrow">2026-09-07 · 白班 · {{ roleBanner.tag }}</div>
        <h1>工作台</h1>
        <p>当前登录：{{ pc.account.value.displayName }}。{{ roleBanner.text }}</p>
      </div>
      <div class="page-actions">
        <button v-if="role === 'smart_admin'" class="button primary" @click="pc.navigate('smart-tasks')"><Bot :size="16" />打开任务管理<ArrowRight :size="16" /></button>
        <button v-else-if="role === 'super_admin'" class="button primary" @click="pc.navigate('platform-suppliers')"><UserRound :size="16" />供应商与账号管理<ArrowRight :size="16" /></button>
        <button v-else class="button primary" @click="pc.navigate('inbound')"><ArrowDownToLine :size="16" />查看入库订单<ArrowRight :size="16" /></button>
      </div>
    </div>

    <div class="role-scope-banner" :class="`tone-${roleBanner.tone}`">
      <div class="role-scope-icon"><CheckCircle2 :size="20" /></div>
      <div>
        <strong>{{ roleBanner.title }} · 菜单由账号权限决定</strong>
        <span>{{ roleBanner.text }}</span>
      </div>
      <span class="role-scope-tag">{{ roleBanner.tag }}</span>
    </div>

    <div class="dashboard-grid">
      <section class="panel work-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">{{ role === 'smart_admin' ? 'DEVICE TASKS' : 'PENDING DOCUMENTS' }}</span><h2>{{ role === 'smart_admin' ? '设备任务' : '待处理作业' }}</h2></div>
          <button class="text-button" @click="pc.navigate(role === 'smart_admin' ? 'smart-tasks' : 'inbound')">查看全部<ArrowRight :size="15" /></button>
        </div>
        <div class="work-list">
          <button v-for="item in workbenchItems" :key="item.id" class="work-row" @click="pc.navigate(item.view)">
            <span class="work-icon" :class="`tone-${item.tone}`">
              <Bot v-if="item.view === 'smart-tasks'" :size="18" />
              <ArrowDownToLine v-else-if="item.view === 'inbound'" :size="18" />
              <ArrowUpFromLine v-else :size="18" />
            </span>
            <span class="work-main"><span class="work-id">{{ item.id }} · {{ item.tag }}</span><strong>{{ item.title }}</strong><span class="work-meta">{{ item.meta }}</span></span>
            <span class="status-pill" :class="`tone-${item.tone}`">{{ item.status }}</span>
            <ArrowRight class="work-arrow" :size="17" />
          </button>
        </div>
      </section>

      <aside class="panel dashboard-activity-panel">
        <div class="panel-head">
          <div><span class="panel-kicker">AUDIT TRAIL</span><h2>最近业务动态</h2></div>
          <span class="live-tag"><span></span>实时留痕</span>
        </div>
        <div class="activity-list">
          <div v-for="(log, index) in platform.auditLogs.slice(0, 6)" :key="log.id" class="activity-row">
            <div class="activity-rail"><span class="activity-dot tone-teal"></span><span v-if="index < Math.min(platform.auditLogs.length, 6) - 1" class="activity-line"></span></div>
            <div class="activity-copy">
              <div class="activity-top"><strong>{{ log.actor }} · {{ log.action }}</strong><time>{{ log.time }}</time></div>
              <span>{{ log.detail }}</span>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <section v-if="role === 'super_admin'" class="dashboard-process-grid">
      <button v-for="item in processCards" :key="item.title" class="process-card panel" :class="`tone-${item.tone}`" @click="pc.navigate(item.view)">
        <span class="process-card-icon"><component :is="item.icon" :size="20" /></span>
        <span><strong>{{ item.title }}</strong><small>{{ item.text }}</small></span>
        <ArrowRight :size="16" />
      </button>
    </section>
  </section>
</template>
