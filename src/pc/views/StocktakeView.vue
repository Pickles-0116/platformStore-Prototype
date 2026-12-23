<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Download,
  Info,
  ListChecks,
  Search,
  ScanBarcode,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  approveStocktake,
  platform,
  productById,
  supplierById,
  warehouseById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { compactLineSummary, differenceTone, productIdentity } from '../../shared/orderPresentation'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const selectedOrder = ref(null)
const query = ref('')
const statusFilter = ref('all')
const warehouseFilter = ref('all')
const assigneeFilter = ref('all')
const dateField = ref('created')
const dateFrom = ref('')
const dateTo = ref('')
const stocktakeColumns = [
  { key: 'lineNo', label: '行号', type: 'mono', width: 64 },
  { key: 'product', label: '商品 / 规格', type: 'identity', width: 212 },
  { key: 'supplier', label: '供应商来源', type: 'stack', width: 136 },
  { key: 'batch', label: '批次', type: 'mono', width: 102 },
  { key: 'book', label: '账面', type: 'qty', align: 'right', width: 60 },
  { key: 'counted', label: '实盘', type: 'qty', align: 'right', width: 60 },
  { key: 'diff', label: '差异', type: 'qty', align: 'right', width: 60 },
  { key: 'status', label: '盘点结论', type: 'badge', width: 86 },
]
function orderSummary(order) {
  return compactLineSummary(order.lines, order)
}
const detailConfig = computed(() => {
  const order = selectedOrder.value
  if (!order) return null
  const lines = order.lines?.length ? order.lines : [{ ...order, id: order.id, lineNo: 10, productId: order.productId, bookQty: order.bookQty, countedQty: order.countedQty, diff: order.diff, batch: order.batch }]
  return {
    eyebrow: 'STOCKTAKE ORDER DETAIL',
    title: order.id,
    subtitle: `${warehouseById(order.warehouseId)?.name} · ${order.scope}${lines.length > 1 ? ` · ${lines.length} 个批次` : ` · 批次 ${order.batch}`}`,
    status: order.status,
    statusTone: ORDER_STATUS_TONE[order.status] || 'neutral',
    statusNote: `盘点人 ${order.assignee} · ${order.createdAt} 创建`,
    metrics: [
      { label: '商品行数', value: lines.length, unit: '行' },
      { label: '账面数量', value: lines.reduce((sum, line) => sum + Number(line.bookQty || 0), 0), unit: '件' },
      { label: '实盘数量', value: lines.reduce((sum, line) => sum + Number(line.countedQty || 0), 0), unit: '件' },
      { label: '盘点差异', value: lines.reduce((sum, line) => sum + Number(line.diff || 0), 0), unit: '件' },
    ],
    mainTitle: '盘点商品明细',
    mainSubtitle: `${lines.length} 行 · ${lines.length} 种商品`,
    lineColumns: stocktakeColumns,
    lineRows: lines.map((line, index) => {
      const supplier = supplierById(line.supplierId || productById(line.productId)?.supplierId)
      const diff = Number(line.diff || 0)
      return {
        id: line.id || `${order.id}-${index}`,
        lineNo: String(line.lineNo || (index + 1) * 10).padStart(2, '0'),
        product: productIdentity(line.productId),
        supplier: { primary: supplier?.name || '默认供应来源', secondary: supplier?.code || '来源' },
        batch: line.batch || '—',
        book: { value: line.bookQty ?? 0, unit: '件' },
        counted: { value: line.countedQty ?? '—', unit: line.countedQty === null || line.countedQty === undefined ? '' : '件' },
        diff: { value: diff > 0 ? `+${diff}` : diff, unit: '件', tone: differenceTone(diff) },
        status: diff > 0 ? { label: '盘盈', tone: 'amber' } : diff < 0 ? { label: '盘亏', tone: 'red' } : { label: '账实一致', tone: 'success' },
        group: diff !== 0 ? 'diff' : 'matched',
      }
    }),
    lineSearchPlaceholder: '搜索行号、商品、编码、规格、批次或供应商',
    lineFilterOptions: [{ value: 'all', label: '全部行' }, { value: 'diff', label: '有差异' }, { value: 'matched', label: '账实一致' }],
    fields: [{ label: '盘点人', value: order.assignee }, { label: '创建时间', value: order.createdAt }, { label: '提交时间', value: order.countedAt || '—' }, { label: '审批时间', value: order.approvedAt || '—' }],
    relatedTitle: '账实口径',
    relatedFields: [{ label: '盘点方式', value: '盲盘' }, { label: '是否直接调账', value: order.status === '已完成' ? '是，已审批过账' : '否' }, { label: '当前库存记录', value: order.inventoryId }],
    timeline: [{ time: order.createdAt, text: `系统生成盘点任务 ${order.id}`, tone: 'blue' }, ...(order.countedAt ? [{ time: order.countedAt, text: `PDA 提交实盘数量 ${order.countedQty}，差异 ${order.diff > 0 ? '+' : ''}${order.diff}`, tone: order.diff ? 'amber' : 'green' }] : []), ...(order.approvedAt ? [{ time: order.approvedAt, text: 'PC 复核通过并生成库存调整流水', tone: 'green' }] : [])],
  }
})
const assigneeOptions = computed(() => [...new Set(platform.stocktakes.map((order) => order.assignee).filter(Boolean))])
const filteredOrders = computed(() =>
  platform.stocktakes.filter((order) => {
    const lines = order.lines?.length ? order.lines : [order]
    const haystack = [order.id, order.scope, order.batch, order.assignee, warehouseById(order.warehouseId)?.name, ...lines.flatMap((line) => [productById(line.productId)?.code, productById(line.productId)?.name, productById(line.productId)?.spec, line.batch])]
    const dateValue = dateField.value === 'counted' ? order.countedAt || '未完成' : dateField.value === 'approved' ? order.approvedAt || '未完成' : order.createdAt
    return textMatch(query.value, haystack) && (statusFilter.value === 'all' || order.status === statusFilter.value) && (warehouseFilter.value === 'all' || order.warehouseId === warehouseFilter.value) && (assigneeFilter.value === 'all' || order.assignee === assigneeFilter.value) && matchesDateRange(dateValue, dateFrom.value, dateTo.value)
  }),
)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || warehouseFilter.value !== 'all' || assigneeFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  warehouseFilter.value = 'all'
  assigneeFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
const { page, pageSize, paged, total } = usePagination(filteredOrders, 5)
watch([query, statusFilter, warehouseFilter, assigneeFilter, dateField, dateFrom, dateTo], () => {
  page.value = 1
})
function exportReport() {
  const rows = filteredOrders.value.flatMap((order) => (order.lines?.length ? order.lines : [order]).map((line) => [order.id, order.scope, productById(line.productId)?.code, productById(line.productId)?.name, line.batch, line.bookQty, line.countedQty ?? '', line.diff ?? '', order.assignee, order.status]))
  downloadCsv('盘点明细报表.csv', ['盘点单', '范围', '商品编码', '商品名称', '批次', '账面数量', '实盘数量', '差异', '盘点人', '状态'], rows)
  pc.notify(`已导出 ${rows.length} 条盘点商品明细`, 'success')
}

function approve(order) {
  const result = approveStocktake(order.id, pc.account.value.displayName)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(`盘点单 ${order.id} 已审批，库存调整 ${result.diff > 0 ? '+' : ''}${result.diff}，已生成调整流水`, 'success')
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">仓储执行 · PC 下达与差异复核</div>
        <h1>盘点管理</h1>
        <p>PC 创建盘点范围并记录账面快照，PDA 现场扫码实盘；PDA 提交不会直接改库存，差异必须经 PC 复核审批后生成调整流水。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportReport"><Download :size="16" />导出报表</button><button class="button secondary" @click="pc.notify('请在 PDA 端打开「盘点」执行待盘点任务；提交后返回本页复核。', 'info')"><ScanBarcode :size="16" />查看 PDA 盘点任务</button></div>
    </div>

    <section class="panel module-panel">
      <div class="panel-head"><div><span class="panel-kicker">STOCKTAKE ORDERS</span><h2>盘点订单</h2></div><span class="count-badge">{{ platform.stocktakes.length }} 项</span></div>
      <ReportFilterBar :result-count="filteredOrders.length" :total="platform.stocktakes.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索盘点单、范围、商品、编码、批次、仓库或盘点人" /><button v-if="query" type="button" aria-label="清空盘点搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option value="待盘点">待盘点</option><option value="差异待复核">差异待复核</option><option value="已完成">已完成</option></select></label>
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <label class="report-select"><span>盘点人</span><select v-model="assigneeFilter"><option value="all">全部人员</option><option v-for="assignee in assigneeOptions" :key="assignee" :value="assignee">{{ assignee }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" /><select v-model="dateField" aria-label="盘点时间类型"><option value="created">创建日期</option><option value="counted">提交日期</option><option value="approved">审批日期</option></select>
          <input v-model="dateFrom" type="date" aria-label="盘点日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="盘点日期结束" />
        </div>
      </ReportFilterBar>
      <div class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>盘点单</th><th>盘点范围</th><th>商品 / 批次</th><th>仓库</th><th class="align-right">账面数量</th><th class="align-right">实盘数量</th><th class="align-right">差异</th><th>盘点人</th><th>状态</th><th>处理</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedOrder = order">
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.createdAt }} 创建</span></div></td>
              <td>{{ order.scope }}</td>
              <td><div class="cell-primary order-lines-summary"><strong>{{ orderSummary(order).title }}</strong><span>{{ orderSummary(order).meta }} · {{ order.batch }}</span></div></td>
              <td>{{ warehouseById(order.warehouseId)?.name }}</td>
              <td class="align-right qty-cell"><strong>{{ order.bookQty }}</strong><span>{{ productById(order.productId)?.unit }}</span></td>
              <td class="align-right qty-cell"><strong>{{ order.countedQty ?? '—' }}</strong><span>{{ order.countedQty !== null ? productById(order.productId)?.unit : '' }}</span></td>
              <td class="align-right qty-cell" :class="order.diff > 0 ? 'positive' : order.diff < 0 ? 'negative' : ''"><strong>{{ order.diff !== null ? `${order.diff > 0 ? '+' : ''}${order.diff}` : '—' }}</strong><span>{{ order.diff !== null ? productById(order.productId)?.unit : '' }}</span></td>
              <td>{{ order.assignee }}</td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td>
                <button class="text-button" @click.stop="selectedOrder = order">详情</button>
                <button v-if="order.status === '差异待复核'" class="button primary small" @click.stop="approve(order)"><ShieldCheck :size="14" />复核通过并调账</button>
                <span v-else-if="order.status === '已完成'" class="muted-inline"><CheckCircle2 :size="14" />已生成调整流水</span>
                <span v-else class="muted-inline">等待 PDA 实盘提交</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>示例流程：先在独立 PDA 端以「手工仓作业员」登录，在「盘点」中提交实盘数；回到本页会出现复核按钮，通过后库存台账和流水同步更新。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedOrder = null" />
  </section>
</template>
