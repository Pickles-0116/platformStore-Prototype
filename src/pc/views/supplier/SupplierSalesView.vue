<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  Info,
  LockKeyhole,
  PackageCheck,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  acceptSupplierSalesOrder,
  platform,
  productById,
  supplierById,
  warehouseById,
} from '../../../shared/platformStore'
import TablePager from '../../components/TablePager.vue'
import DetailWorkspace from '../../components/DetailWorkspace.vue'
import ReportFilterBar from '../../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../../shared/tableTools'
import { matchesDateRange, textMatch } from '../../../shared/reportFilters'

const pc = inject('pc')
const supplierId = computed(() => pc.account.value.supplierId)
const salesOrders = computed(() => platform.supplierSalesOrders.filter((item) => item.supplierId === supplierId.value))
const selectedRecord = ref(null)
const query = ref('')
const statusFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const filteredSalesOrders = computed(() =>
  salesOrders.value.filter((order) => {
    const product = productById(order.productId)
    return textMatch(query.value, [order.id, order.planId, order.poNo, order.inboundId, product?.code, product?.name, product?.spec]) && (statusFilter.value === 'all' || order.status === statusFilter.value) && matchesDateRange(order.due, dateFrom.value, dateTo.value)
  }),
)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
const detailConfig = computed(() => {
  const order = selectedRecord.value
  if (!order) return null
  const product = productById(order.productId)
  const inbound = inboundFor(order)
  return {
    eyebrow: 'SUPPLIER SALES ORDER DETAIL', title: order.id, subtitle: `${order.planId} · ${product?.name} · ${order.qty} ${product?.unit}`, status: order.status, statusTone: ORDER_STATUS_TONE[order.status] || 'neutral', statusNote: `要求到货 ${order.due} · 仓库 ${warehouseById(order.warehouseId)?.name}`,
    metrics: [{ label: '计划数量', value: order.qty, unit: product?.unit }, { label: '已接单', value: order.acceptedAt || '—' }, { label: '内部入库状态', value: inbound?.status || '—' }, { label: '供应商出库单', value: order.outboundId || '未创建' }],
    mainTitle: '本供应商订单明细', mainSubtitle: `${order.id} · ${product?.name}`,
    cards: [{ index: '10', title: product?.name, subtitle: `${product?.code} · ${product?.spec}`, badge: order.status, fields: [{ label: '计划数量', value: `${order.qty} ${product?.unit}` }, { label: '要求到货', value: order.due }, { label: '到货仓库', value: warehouseById(order.warehouseId)?.name }, { label: '销售订单', value: order.id }] }, { index: '20', title: '内部采购与计划', subtitle: `${order.planId} · ${order.poNo}`, badge: '已发布计划', fields: [{ label: '采购计划', value: order.planId }, { label: 'ERP 采购单', value: order.poNo }, { label: '可见依据', value: '本供应商 + 已发布采购计划' }, { label: '分配时间', value: '09:18' }] }, { index: '30', title: '供应商履约进度', subtitle: inbound?.id, badge: inbound?.status || '—', badgeTone: ORDER_STATUS_TONE[inbound?.status] || 'neutral', fields: [{ label: '内部入库订单', value: inbound?.id }, { label: '打标状态', value: inbound?.status }, { label: '供应商出库单', value: order.outboundId || '未创建' }, { label: '接单时间', value: order.acceptedAt || '—' }] }],
    fields: [{ label: '销售订单', value: order.id }, { label: '采购计划', value: order.planId }, { label: '内部采购单', value: order.poNo }, { label: '数据范围', value: '当前供应商可见' }],
    relatedTitle: '协同链路', relatedFields: [{ label: '上游', value: '内部已发布采购计划' }, { label: '当前', value: `${order.status}` }, { label: '下游', value: inbound?.status || '—' }],
    timeline: [{ time: '09:18', text: `采购计划 ${order.planId} 发布并对供应商开放`, tone: 'blue' }, ...(order.acceptedAt ? [{ time: order.acceptedAt, text: '供应商确认接单，内部入库订单变为待打标', tone: 'green' }] : [{ time: '待处理', text: '等待供应商确认接单', tone: 'amber' }])],
  }
})
const { page, pageSize, paged, total } = usePagination(filteredSalesOrders, 5)
watch([query, statusFilter, dateFrom, dateTo], () => {
  page.value = 1
})
function exportReport() {
  downloadCsv('供应商销售订单.csv', ['销售订单', '采购计划', '采购单', '商品', '计划数量', '要求到货', '仓库', '订单状态', '内部入库订单状态'], filteredSalesOrders.value.map((order) => [order.id, order.planId, order.poNo, productById(order.productId)?.name, order.qty, order.due, warehouseById(order.warehouseId)?.name, order.status, inboundFor(order)?.status]))
  pc.notify(`已导出 ${salesOrders.value.length} 条销售订单`, 'success')
}

function accept(order) {
  const result = acceptSupplierSalesOrder(order.id, pc.account.value.username)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(`${order.id} 已接单；内部采购入库订单状态已更新为“待打标”`, 'success')
}

function inboundFor(order) {
  return platform.inboundOrders.find((item) => item.id === order.inboundId)
}
</script>

<template>
  <section class="view-stack supplier-workspace">
    <div class="page-heading">
      <div>
        <div class="eyebrow">供应商协同 · 接单</div>
        <h1>销售订单</h1>
        <p>仅展示 {{ supplierById(supplierId)?.name }} 且内部已发布采购计划的订单。接单后内部采购与仓库入库订单即时变为“待打标”。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportReport"><Download :size="16" />导出报表</button><button class="button primary" :disabled="!salesOrders.some((o) => o.status === '已接单' || o.status === '备货中')" @click="pc.navigate('supplier-outbound')"><Truck :size="16" />去创建出库订单<ArrowRight :size="16" /></button></div>
    </div>

    <div class="role-scope-banner tone-clay">
      <div class="role-scope-icon"><LockKeyhole :size="20" /></div>
      <div><strong>可见性规则已生效</strong><span>本页只加载当前供应商 + 采购计划已发布的数据。ERP 原始未计划行、其他供应商订单和内部价格/仓库菜单均不下发到供应商账号。</span></div>
      <span class="role-scope-tag">按供应商隔离</span>
    </div>

    <section class="panel module-panel">
      <div class="panel-head"><div><span class="panel-kicker">VISIBLE SALES ORDERS</span><h2>本供应商销售订单</h2></div><span class="count-badge">{{ salesOrders.length }} 笔可见</span></div>
      <ReportFilterBar :result-count="filteredSalesOrders.length" :total="salesOrders.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索销售订单、采购计划、采购单、商品或入库单号" /><button v-if="query" type="button" aria-label="清空供应商销售搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="status in [...new Set(salesOrders.map((order) => order.status).filter(Boolean))]" :key="status" :value="status">{{ status }}</option></select></label>
        <div class="report-date-range"><CalendarDays :size="14" /><span>要求到货</span><input v-model="dateFrom" type="date" aria-label="供应商到货日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="供应商到货日期结束" /></div>
      </ReportFilterBar>
      <div class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>平台销售订单</th><th>内部采购计划 / 采购单</th><th>商品</th><th class="align-right">计划数量</th><th>要求到货</th><th>到货仓库</th><th>供应商订单状态</th><th>内部入库订单</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedRecord = order">
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>分配时间 09:18</span></div></td>
              <td><div class="cell-primary"><strong>{{ order.planId }}</strong><span>{{ order.poNo }}</span></div></td>
              <td><div class="cell-with-icon"><span class="mini-icon tone-amber"><ClipboardList :size="16" /></span><div><strong>{{ productById(order.productId)?.name }}</strong><span>{{ productById(order.productId)?.code }} · {{ productById(order.productId)?.spec }}</span></div></div></td>
              <td class="align-right qty-cell"><strong>{{ order.qty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td>{{ order.due }}</td>
              <td>{{ warehouseById(order.warehouseId)?.name }}</td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td><div class="cell-primary"><strong>{{ inboundFor(order)?.status }}</strong><span>{{ order.inboundId }} · 与内部实时同步</span></div></td>
              <td><button class="text-button" @click.stop="selectedRecord = order">详情</button><button v-if="order.status === '待接单'" class="button primary small" @click.stop="accept(order)"><CheckCircle2 :size="14" />确认接单</button><button v-else-if="['已接单', '备货中'].includes(order.status)" class="button secondary small" @click.stop="pc.navigate('supplier-outbound')"><Truck :size="14" />去备货</button><span v-else class="muted-inline">已接单</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>供应商看不到内部未计划采购订单。比如 ERP 采购单的未计划数量，以及尚未分配给当前供应商的其他行。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRecord = null" />
  </section>
</template>
