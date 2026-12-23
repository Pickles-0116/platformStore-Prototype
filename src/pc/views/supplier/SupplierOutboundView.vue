<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  Info,
  Package,
  PackageCheck,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-vue-next'
import MaterialLabel from '../../../components/MaterialLabel.vue'
import {
  ORDER_STATUS_TONE,
  acceptedSupplierBalance,
  createSupplierOutbound,
  platform,
  printSupplierLabel,
  productById,
  shipSupplierOutbound,
  supplierById,
} from '../../../shared/platformStore'
import TablePager from '../../components/TablePager.vue'
import DetailWorkspace from '../../components/DetailWorkspace.vue'
import ReportFilterBar from '../../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../../shared/tableTools'
import { matchesDateRange, textMatch } from '../../../shared/reportFilters'

const pc = inject('pc')
const createOpen = ref(false)
const labelOrderId = ref('')
const selectedRecord = ref(null)
const form = reactive({ salesOrderId: '', qty: 0, batch: '', packages: 1 })

const supplierId = computed(() => pc.account.value.supplierId)
const supplier = computed(() => supplierById(supplierId.value))
const outboundOrders = computed(() => platform.supplierOutboundOrders.filter((item) => item.supplierId === supplierId.value))
const query = ref('')
const statusFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const filteredOutboundOrders = computed(() =>
  outboundOrders.value.filter((order) => {
    const product = productById(order.productId)
    return textMatch(query.value, [order.id, order.salesOrderId, order.inboundId, order.batch, product?.code, product?.name, product?.spec]) && (statusFilter.value === 'all' || order.status === statusFilter.value) && matchesDateRange(order.createdAt, dateFrom.value, dateTo.value)
  }),
)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
const { page, pageSize, paged, total } = usePagination(filteredOutboundOrders, 5)
watch([query, statusFilter, dateFrom, dateTo], () => {
  page.value = 1
})
function exportReport() {
  downloadCsv('供应商出库订单.csv', ['出库订单', '销售订单', '商品', '发货数量', '批次', '包装数量', '打印次数', '订单状态', '内部入库订单状态'], filteredOutboundOrders.value.map((order) => [order.id, order.salesOrderId, productById(order.productId)?.name, order.qty, order.batch, order.packages, order.prints, order.status, inboundOf(order)?.status]))
  pc.notify(`已导出 ${outboundOrders.value.length} 条出库订单`, 'success')
}
const eligibleSales = computed(() =>
  platform.supplierSalesOrders.filter(
    (order) => order.supplierId === supplierId.value && ['已接单', '备货中'].includes(order.status) && acceptedSupplierBalance(order.id) > 0,
  ),
)
const labelOrder = computed(() => platform.supplierOutboundOrders.find((item) => item.id === labelOrderId.value))
const labelPrinted = computed(() => Boolean(labelOrder.value && labelOrder.value.prints > 0))
const detailConfig = computed(() => {
  const order = selectedRecord.value
  if (!order) return null
  const product = productById(order.productId)
  const inbound = inboundOf(order)
  const sales = platform.supplierSalesOrders.find((row) => row.id === order.salesOrderId)
  return {
    eyebrow: 'SUPPLIER OUTBOUND DETAIL', title: order.id, subtitle: `${order.salesOrderId} · ${product?.name} · ${order.qty} ${order.unit}`, status: order.status, statusTone: ORDER_STATUS_TONE[order.status] || 'neutral', statusNote: `${order.createdAt} 创建${order.printedAt ? ` · ${order.printedAt} 最近打印` : ''}`,
    metrics: [{ label: '发货数量', value: order.qty, unit: order.unit }, { label: '标签打印', value: order.prints, unit: '次' }, { label: '包装/标签', value: order.packages, unit: '个' }, { label: '内部入库状态', value: inbound?.status || '—' }],
    mainTitle: '供应商出库明细', mainSubtitle: `${order.id} · ${order.qty} ${order.unit} · ${order.packages} 个包装`,
    cards: [{ index: '10', title: product?.name, subtitle: `${product?.code} · ${product?.spec}`, badge: order.status, fields: [{ label: '发货数量', value: `${order.qty} ${order.unit}` }, { label: '批次', value: order.batch }, { label: '包装/标签数量', value: `${order.packages} 个` }, { label: '来源销售订单', value: order.salesOrderId }] }, { index: '20', title: '标签打印记录', subtitle: `模板 STD-LBL / V3`, badge: order.prints ? '已打印' : '待打印', badgeTone: order.prints ? 'success' : 'amber', fields: [{ label: '打印次数', value: `${order.prints} 次` }, { label: '最近打印时间', value: order.printedAt || '尚未打印' }, { label: '首次打印效果', value: '推进内部入库状态' }, { label: '补打效果', value: '只记次数，不重复推进' }] }, { index: '30', title: '采购入库状态联动', subtitle: inbound?.id, badge: inbound?.status || '—', badgeTone: ORDER_STATUS_TONE[inbound?.status] || 'neutral', fields: [{ label: '内部入库订单', value: inbound?.id }, { label: '当前入库状态', value: inbound?.status }, { label: '供应商销售订单', value: sales?.status }, { label: '发货时间', value: order.shippedAt || '尚未发货' }] }],
    fields: [{ label: '供应商', value: supplier.value?.name }, { label: '销售订单', value: order.salesOrderId }, { label: '内部入库订单', value: order.inboundId }, { label: '状态', value: order.status }],
    relatedTitle: '状态推进规则', relatedFields: [{ label: '首次打印', value: '入库订单 → 已打标待发货' }, { label: '补打', value: '仅增加打印次数与日志' }, { label: '确认发货', value: '入库订单 → 在途待收货' }],
    timeline: [{ time: order.createdAt, text: `创建供应商出库订单 ${order.id}`, tone: 'blue' }, ...(order.prints ? [{ time: order.printedAt, text: `打印标准标签 ${order.prints} 次`, tone: 'green' }] : []), ...(order.shippedAt ? [{ time: order.shippedAt, text: '供应商确认发货，内部入库订单转为在途待收货', tone: 'teal' }] : [])],
  }
})

function openCreate() {
  if (!eligibleSales.value.length) {
    pc.notify('当前没有已接单且待发货的销售订单，请先到“销售订单”接单。', 'warning')
    return
  }
  form.salesOrderId = eligibleSales.value[0].id
  applySalesDefaults()
  createOpen.value = true
}

function applySalesDefaults() {
  const sales = eligibleSales.value.find((item) => item.id === form.salesOrderId)
  if (!sales) return
  form.qty = acceptedSupplierBalance(sales.id)
  form.batch = `L260907-S${String(platform.counters.supplierOutbound).padStart(2, '0')}`
  form.packages = Math.max(1, Math.ceil(form.qty / 60))
}

function submitOutbound() {
  const result = createSupplierOutbound(form.salesOrderId, { qty: form.qty, batch: form.batch, packages: form.packages }, pc.account.value.username)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  createOpen.value = false
  labelOrderId.value = result.order.id
  pc.notify(`出库订单 ${result.order.id} 已创建，请打印标准标签`, 'success')
}

function printLabel() {
  const result = printSupplierLabel(labelOrderId.value, pc.account.value.username)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(
    result.firstPrint
      ? `首次打印完成，内部采购入库订单已更新为“已打标待发货”`
      : `补打完成，本次为第 ${labelOrder.value.prints} 次；不重复推进采购入库状态`,
    result.firstPrint ? 'success' : 'info',
  )
}

function ship(order) {
  const result = shipSupplierOutbound(order.id, pc.account.value.username)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  labelOrderId.value = ''
  pc.notify(`${order.id} 已确认发货，内部采购入库订单已更新为“在途待收货”`, 'success')
}

function inboundOf(order) {
  return platform.inboundOrders.find((item) => item.id === order.inboundId)
}
</script>

<template>
  <section class="view-stack supplier-workspace">
    <div class="page-heading">
      <div>
        <div class="eyebrow">供应商协同 · 标签与发货</div>
        <h1>出库订单</h1>
        <p>基于已接单销售订单创建发货出库单。首次打印标准标签会更新内部采购部门所见的入库订单状态，补打不重复推进。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="exportReport"><Download :size="16" />导出报表</button>
        <button class="button secondary" @click="pc.navigate('supplier-sales')"><ArrowRight :size="16" />查看销售订单</button>
        <button class="button primary" @click="openCreate"><Plus :size="16" />创建供应商出库订单</button>
      </div>
    </div>

    <div class="supplier-status-explain">
      <div><span class="tone-amber"><Clock3 :size="18" /></span><strong>采购计划已发布</strong><small>供应商销售订单可见</small></div>
      <ArrowRight :size="16" />
      <div><span class="tone-teal"><CheckCircle2 :size="18" /></span><strong>供应商确认接单</strong><small>内部入库订单：待打标</small></div>
      <ArrowRight :size="16" />
      <div class="active"><span class="tone-teal"><Printer :size="18" /></span><strong>首次打印标签</strong><small>内部入库订单：已打标待发货</small></div>
      <ArrowRight :size="16" />
      <div><span class="tone-blue"><Truck :size="18" /></span><strong>确认发货</strong><small>内部入库订单：在途待收货</small></div>
    </div>

    <section class="panel module-panel">
      <div class="panel-head"><div><span class="panel-kicker">SUPPLIER OUTBOUND ORDERS</span><h2>本供应商出库订单</h2></div><span class="count-badge">{{ outboundOrders.length }} 笔</span></div>
      <ReportFilterBar v-if="outboundOrders.length" :result-count="filteredOutboundOrders.length" :total="outboundOrders.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索供应商出库单、销售订单、商品、编码、批次或入库单" /><button v-if="query" type="button" aria-label="清空供应商出库搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="status in [...new Set(outboundOrders.map((order) => order.status).filter(Boolean))]" :key="status" :value="status">{{ status }}</option></select></label>
        <div class="report-date-range"><CalendarDays :size="14" /><span>创建日期</span><input v-model="dateFrom" type="date" aria-label="供应商出库日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="供应商出库日期结束" /></div>
      </ReportFilterBar>
      <div v-if="outboundOrders.length" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>供应商出库订单</th><th>来源销售订单</th><th>商品</th><th class="align-right">发货数量</th><th>批次 / 包装</th><th>标签打印</th><th>订单状态</th><th>内部入库订单状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="order in paged" :key="order.id" class="clickable-row" @click="selectedRecord = order">
              <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.createdAt }} 创建</span></div></td>
              <td><span class="inline-code">{{ order.salesOrderId }}</span></td>
              <td><div class="cell-primary"><strong>{{ productById(order.productId)?.name }}</strong><span>{{ productById(order.productId)?.code }}</span></div></td>
              <td class="align-right qty-cell"><strong>{{ order.qty }}</strong><span>{{ order.unit }}</span></td>
              <td><div class="cell-primary"><span class="mono-tag">{{ order.batch }}</span><small>{{ order.packages }} 个包装 / 标签</small></div></td>
              <td><div class="cell-primary"><strong>{{ order.prints ? `已打印 ${order.prints} 次` : '尚未打印' }}</strong><span>{{ order.prints ? `最近 ${order.printedAt}` : '需先打印标准标签' }}</span></div></td>
              <td><span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><span class="pill-dot"></span>{{ order.status }}</span></td>
              <td><div class="cell-primary"><strong>{{ inboundOf(order)?.status }}</strong><span>{{ order.inboundId }} · 采购与仓库实时可见</span></div></td>
              <td>
                <div class="table-actions">
                  <button class="text-button" @click.stop="selectedRecord = order">详情</button>
                  <button v-if="order.status === '待打印'" class="button primary small" @click.stop="labelOrderId = order.id"><Printer :size="14" />打印标签</button>
                  <template v-else-if="order.status === '已打标待发货'">
                    <button class="button secondary small" @click.stop="labelOrderId = order.id"><Printer :size="14" />补打</button>
                    <button class="button primary small" @click.stop="ship(order)"><Send :size="14" />确认发货</button>
                  </template>
                  <button v-else class="text-button" @click.stop="labelOrderId = order.id"><Printer :size="14" />查看标签</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state supplier-empty">
        <span><Truck :size="25" /></span>
        <strong>还没有供应商出库订单</strong>
        <p>先到“销售订单”接单，再基于已接单数量创建发货出库单。</p>
        <button class="button primary small" @click="pc.navigate('supplier-sales')"><ArrowRight :size="15" />去销售订单接单</button>
      </div>
      <TablePager v-if="outboundOrders.length" v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>只有本供应商、已接单且尚有未发数量的销售订单才能创建出库订单；累计发货数量不能超过已接单数量。</span></div>

    <Teleport to="body">
      <div v-if="createOpen" class="workspace-picker-backdrop" @click.self="createOpen = false">
        <section class="workspace-picker supplier-shipping-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="返回供应商出库订单" @click="createOpen = false"><ArrowRight :size="19" style="transform: rotate(180deg)" /></button>
              <div><span class="panel-kicker">SUPPLIER SHIPPING</span><h2>创建供应商出库订单</h2><p>选择已接单销售订单，登记本次发货数量、包装标签数量和发货批次；创建后进入标签预览。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="status-pill tone-teal">{{ supplier?.name }}</span><button class="button secondary small" aria-label="关闭供应商出库创建" @click="createOpen = false"><X :size="15" />关闭</button></div>
          </header>
          <div class="supplier-create-body">
            <section class="workspace-picker-panel supplier-create-panel">
              <div class="supplier-create-grid">
                <div class="supplier-form-main">
                  <div class="form-section-label"><span>本次发货信息</span><small>只能选择本供应商已接单且仍有待发数量的销售订单</small></div>
                  <div class="form-grid two">
                    <label class="form-field span-2"><span>已接单销售订单</span><select v-model="form.salesOrderId" @change="applySalesDefaults"><option v-for="order in eligibleSales" :key="order.id" :value="order.id">{{ order.id }} · {{ productById(order.productId)?.name }} · 待发 {{ acceptedSupplierBalance(order.id) }} {{ productById(order.productId)?.unit }}</option></select></label>
                    <label class="form-field"><span>本次发货数量 <em>{{ productById(eligibleSales.find((o) => o.id === form.salesOrderId)?.productId)?.unit }}</em></span><input v-model="form.qty" type="number" min="1" :max="acceptedSupplierBalance(form.salesOrderId)" /></label>
                    <label class="form-field"><span>包装 / 标签数量</span><input v-model="form.packages" type="number" min="1" /></label>
                    <label class="form-field span-2"><span>发货批次</span><input v-model="form.batch" type="text" /></label>
                  </div>
                </div>
                <aside class="supplier-create-guide">
                  <div class="supplier-guide-head"><span><Package :size="20" /></span><div><strong>发货与标签规则</strong><small>创建后生成待打印供应商出库订单</small></div></div>
                  <div class="supplier-guide-item"><span>01</span><div><strong>累计发货不超接单量</strong><p>本次发货数量不能超过该销售订单剩余可发数量，后续发货会继续扣减余额。</p></div></div>
                  <div class="supplier-guide-item"><span>02</span><div><strong>标签按包装生成</strong><p>创建后进入标准标签预览，首次打印会把内部采购入库订单推进为“已打标待发货”。</p></div></div>
                  <div class="supplier-guide-item"><span>03</span><div><strong>确认发货同步状态</strong><p>补打只记录次数，不重复推进；确认发货后内部入库订单变为“在途待收货”。</p></div></div>
                </aside>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><Package :size="17" /><span>将为 <strong>{{ form.salesOrderId || '已接单销售订单' }}</strong> 创建发货 <strong>{{ form.qty }}</strong>、包装标签 <strong>{{ form.packages }}</strong> 的供应商出库订单。</span></div>
            <div><button class="button secondary" @click="createOpen = false">取消</button><button class="button primary" @click="submitOutbound"><Printer :size="16" />创建并预览标签</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="labelOrder" class="workspace-picker-backdrop">
        <section class="workspace-picker supplier-label-workspace label-print-modal">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="关闭供应商标签" @click="labelOrderId = ''"><ArrowRight :size="19" style="transform: rotate(180deg)" /></button>
              <div><span class="panel-kicker">SUPPLIER LABEL</span><h2>{{ labelPrinted ? '标准标签已生成' : '打印标准标签' }}</h2><p>{{ labelOrder.id }} · {{ productById(labelOrder.productId)?.name }} × {{ labelOrder.qty }} · {{ labelOrder.packages }} 个包装</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="status-pill" :class="labelPrinted ? 'tone-success' : 'tone-amber'">{{ labelPrinted ? '已打印' : '待打印' }}</span><button class="button secondary small" aria-label="关闭标签页" @click="labelOrderId = ''"><X :size="15" />关闭</button></div>
          </header>
          <div class="workspace-picker-body supplier-label-body">
            <section class="workspace-picker-panel supplier-label-panel">
              <div class="label-print-body">
                <div class="label-print-stage">
                  <MaterialLabel :code="productById(labelOrder.productId)?.code" :name="productById(labelOrder.productId)?.name" :spec="productById(labelOrder.productId)?.spec" :batch="labelOrder.batch" :order="labelOrder.id" :supplier="supplier?.name" :printed="labelPrinted" />
                </div>
                <div class="label-print-side">
                  <div class="label-state-card">
                    <div class="state-row"><span>供应商</span><strong>{{ supplier?.name }}</strong></div>
                    <div class="state-row"><span>来源销售订单</span><strong>{{ labelOrder.salesOrderId }}</strong></div>
                    <div class="state-row"><span>打印次数</span><strong :class="labelPrinted ? 'state-ok' : 'state-wait'">{{ labelOrder.prints }} 次</strong></div>
                    <div class="state-row"><span>内部入库订单</span><strong>{{ inboundOf(labelOrder)?.id }}</strong></div>
                    <div class="state-row"><span>当前入库状态</span><strong :class="labelPrinted ? 'state-ok' : 'state-wait'">{{ inboundOf(labelOrder)?.status }}</strong></div>
                  </div>
                  <div class="label-rule-card">
                    <ShieldCheck :size="18" />
                    <div><strong>状态推进规则</strong><span>首次有效打印：采购入库订单变为“已打标待发货”；补打只增加日志，不重复推进状态。确认发货后变为“在途待收货”。</span></div>
                  </div>
                </div>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot supplier-label-foot">
            <div><Info :size="17" /><span>标签包含供应商、商品、批次、来源出库订单和唯一标签码；实物数量由仓库收货时扫码确认。</span></div>
            <div><button class="button secondary" @click="labelOrderId = ''">关闭</button><button v-if="labelOrder.status === '已打标待发货'" class="button secondary" @click="ship(labelOrder)"><Send :size="16" />确认发货</button><button v-if="!['已发货', '已收货', '已完成', '已取消'].includes(labelOrder.status)" class="button primary" @click="printLabel"><Printer :size="16" />{{ labelOrder.prints === 0 ? '打印标准标签并更新入库状态' : '补打标准标签（不推进状态）' }}</button></div>
          </footer>
        </section>
      </div>
    </Teleport>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRecord = null" />
  </section>
</template>
