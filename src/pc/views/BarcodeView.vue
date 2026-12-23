<script setup>
import { computed, inject, nextTick, ref, watch } from 'vue'
import {
  ArrowLeft,
  Ban,
  Barcode,
  CalendarDays,
  CheckCircle2,
  Download,
  Info,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-vue-next'
import {
  platform,
  productById,
  reprintBarcodeRecords,
  restoreBarcodeRecords,
  voidBarcodeRecords,
  warehouseById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { displayDateTime, matchesDateRange, textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const query = ref('')
const directionFilter = ref('all')
const statusFilter = ref('all')
const warehouseFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const selectedIds = ref([])
const detailRecord = ref(null)
const reprintOpen = ref(false)
const reprintTargets = ref([])

const records = computed(() => platform.barcodeRecords || [])
const filteredRecords = computed(() =>
  records.value.filter((record) => {
    const product = productById(record.productId)
    return (
      textMatch(query.value, [record.code, record.orderId, record.orderType, record.batch, record.createdBy, product?.code, product?.name, product?.spec]) &&
      (directionFilter.value === 'all' || record.direction === directionFilter.value) &&
      (statusFilter.value === 'all' || record.status === statusFilter.value) &&
      (warehouseFilter.value === 'all' || record.warehouseId === warehouseFilter.value) &&
      matchesDateRange(record.lastPrintedAt, dateFrom.value, dateTo.value)
    )
  }),
)
const { page, pageSize, paged, total } = usePagination(filteredRecords, 20)
const filtersActive = computed(() => Boolean(query.value || directionFilter.value !== 'all' || statusFilter.value !== 'all' || warehouseFilter.value !== 'all' || dateFrom.value || dateTo.value))
const selectedRecords = computed(() => records.value.filter((record) => selectedIds.value.includes(record.id)))
const pageSelected = computed(() => paged.value.length > 0 && paged.value.every((record) => selectedIds.value.includes(record.id)))
const reprintOrderCount = computed(() => new Set(reprintTargets.value.map((record) => record.orderId)).size)

watch([query, directionFilter, statusFilter, warehouseFilter, dateFrom, dateTo], () => {
  page.value = 1
})

function resetFilters() {
  query.value = ''
  directionFilter.value = 'all'
  statusFilter.value = 'all'
  warehouseFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
function toggleRecord(id) {
  selectedIds.value = selectedIds.value.includes(id) ? selectedIds.value.filter((item) => item !== id) : [...selectedIds.value, id]
}
function togglePage() {
  const ids = paged.value.map((record) => record.id)
  selectedIds.value = pageSelected.value ? selectedIds.value.filter((id) => !ids.includes(id)) : [...new Set([...selectedIds.value, ...ids])]
}
function selectFiltered() {
  selectedIds.value = [...new Set([...selectedIds.value, ...filteredRecords.value.map((record) => record.id)])]
}
function clearSelection() {
  selectedIds.value = []
}
function exportRecords() {
  const rows = filteredRecords.value.map((record) => {
    const product = productById(record.productId)
    return [record.code, record.directionLabel, record.sourceType, record.orderId, record.orderType, product?.code, product?.name, record.batch, record.lineNo, `${record.sequence} / ${record.totalInLine}`, record.unit, record.status, record.printCount, record.firstPrintedAt, record.lastPrintedAt, record.createdBy, warehouseById(record.warehouseId)?.name || '']
  })
  downloadCsv('条码管理台账.csv', ['条码号', '方向', '来源类型', '来源单据', '业务类型', '商品编码', '商品名称', '批次', '行号', '标签序号', '单位', '状态', '打印次数', '首次打印时间', '最近打印时间', '创建人', '仓库'], rows)
  pc.notify(`已导出 ${rows.length} 条条码记录`, 'success')
}
function openReprint(ids) {
  const idList = Array.isArray(ids) ? ids : [ids]
  const targets = records.value.filter((record) => idList.includes(record.id))
  const invalid = targets.filter((record) => record.status === '已作废')
  if (invalid.length) {
    pc.notify(`所选 ${invalid.length} 张条码已作废，请先恢复后再补打`, 'warning')
    return
  }
  if (!targets.length) return
  reprintTargets.value = targets
  reprintOpen.value = true
}
async function confirmReprint() {
  const result = reprintBarcodeRecords(reprintTargets.value.map((record) => record.id), pc.account.value.displayName)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  pc.notify(`已补打 ${result.records.length} 张条码，打印次数已同步更新`, 'success')
  await nextTick()
  window.print()
  reprintOpen.value = false
}
function voidRecords(ids) {
  const result = voidBarcodeRecords(ids, pc.account.value.displayName)
  pc.notify(result.ok ? `已作废 ${result.count} 张条码，作废后不可补打` : result.message, result.ok ? 'warning' : 'danger')
}
function restoreRecords(ids) {
  const result = restoreBarcodeRecords(ids, pc.account.value.displayName)
  pc.notify(result.ok ? `已恢复 ${result.count} 张条码，可继续补打` : result.message, result.ok ? 'success' : 'danger')
}

const detailConfig = computed(() => {
  const record = detailRecord.value
  if (!record) return null
  const product = productById(record.productId)
  return {
    eyebrow: 'BARCODE LIFECYCLE DETAIL',
    title: record.code,
    subtitle: `${record.sourceType} · ${record.orderId} · ${product?.name || '未知商品'}`,
    status: record.status,
    statusTone: record.status === '有效' ? 'success' : 'red',
    statusNote: `第 ${record.sequence} / ${record.totalInLine} 张 · 最近打印 ${displayDateTime(record.lastPrintedAt)}`,
    metrics: [
      { label: '打印次数', value: record.printCount, unit: '次' },
      { label: '来源方向', value: record.directionLabel },
      { label: '来源单据', value: record.orderId },
      { label: '所在仓库', value: warehouseById(record.warehouseId)?.name || '—' },
    ],
    mainTitle: '条码内容与来源',
    mainSubtitle: `${record.code} · ${record.batch}`,
    cards: [
      { index: '01', title: product?.name || '未知商品', subtitle: `${product?.code || '—'} · ${product?.spec || '—'}`, badge: record.directionLabel, fields: [{ label: '批次', value: record.batch }, { label: '业务类型', value: record.orderType }, { label: '标签序号', value: `${record.sequence} / ${record.totalInLine}` }, { label: '单位', value: record.unit }] },
      { index: '02', title: record.sourceType, subtitle: record.orderId, badge: record.status, badgeTone: record.status === '有效' ? 'success' : 'red', fields: [{ label: '来源单据', value: record.orderId }, { label: '来源行号', value: record.lineNo }, { label: '创建人', value: record.createdBy }, { label: '仓库', value: warehouseById(record.warehouseId)?.name || '—' }] },
      { index: '03', title: '打印与生命周期', subtitle: '每次补打均更新次数并写入日志', fields: [{ label: '打印次数', value: `${record.printCount} 次` }, { label: '首次打印', value: displayDateTime(record.firstPrintedAt) }, { label: '最近打印', value: displayDateTime(record.lastPrintedAt) }, { label: '作废时间', value: record.voidedAt || '—' }] },
    ],
    fields: [{ label: '条码号', value: record.code }, { label: '状态', value: record.status }, { label: '来源单据', value: record.orderId }, { label: '商品', value: product?.name || '—' }],
    relatedTitle: '使用规则',
    relatedFields: [{ label: '有效条码', value: '可正常打印、导出与补打' }, { label: '作废条码', value: '禁止补打，恢复后才可再次打印' }, { label: '打印留痕', value: '补打只增加次数与日志，不修改来源单据' }],
    timeline: [
      { time: displayDateTime(record.firstPrintedAt), text: `${record.createdBy} 首次打印该条码`, tone: 'green' },
      ...(record.printCount > 1 ? [{ time: displayDateTime(record.lastPrintedAt), text: `累计补打至 ${record.printCount} 次`, tone: 'blue' }] : []),
      ...(record.voidedAt ? [{ time: record.voidedAt, text: `${record.voidedBy || '仓库管理员'} 作废该条码`, tone: 'red' }] : []),
    ],
  }
})
</script>

<template>
  <section class="view-stack barcode-view">
    <div class="page-heading">
      <div>
        <div class="eyebrow">基础数据 · 条码全生命周期</div>
        <h1>条码管理</h1>
        <p>统一查看入库、出库和供应商打印产生的条码标签，支持查询筛选、导出、作废、恢复与补打；每次补打都会更新打印次数并写入审计日志。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportRecords"><Download :size="16" />导出当前条码结果</button><button class="button primary" :disabled="!selectedRecords.length" @click="openReprint(selectedRecords.map((record) => record.id))"><Printer :size="16" />补打所选 {{ selectedRecords.length }} 张</button></div>
    </div>

    <section class="panel module-panel">
      <ReportFilterBar :result-count="filteredRecords.length" :total="records.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索条码号、来源单号、商品、编码、批次或创建人" /><button v-if="query" type="button" aria-label="清空条码搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>来源方向</span><select v-model="directionFilter"><option value="all">全部方向</option><option value="inbound">入库</option><option value="outbound">出库</option><option value="supplier">供应商</option></select></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option value="有效">有效</option><option value="已作废">已作废</option></select></label>
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <div class="report-date-range"><CalendarDays :size="14" /><span>最近打印</span><input v-model="dateFrom" type="date" aria-label="条码打印日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="条码打印日期结束" /></div>
      </ReportFilterBar>
      <div class="plan-selection-bar barcode-selection-bar">
        <span>当前结果 <strong>{{ filteredRecords.length }}</strong> 张，已选 <strong>{{ selectedRecords.length }}</strong> 张</span>
        <div><button class="text-button" @click="togglePage">{{ pageSelected ? '取消当前页' : '选中当前页' }}</button><button class="text-button" @click="selectFiltered">全选筛选结果</button><button v-if="selectedRecords.length" class="text-button clear" @click="clearSelection">清空已选</button><button v-if="selectedRecords.length" class="text-button" @click="voidRecords(selectedRecords.map((record) => record.id))">作废所选</button><button v-if="selectedRecords.some((record) => record.status === '已作废')" class="text-button" @click="restoreRecords(selectedRecords.filter((record) => record.status === '已作废').map((record) => record.id))">恢复所选作废项</button></div>
      </div>
      <div class="table-wrap">
        <table class="data-table enterprise-table barcode-table">
          <thead><tr><th><input type="checkbox" :checked="pageSelected" aria-label="全选当前页条码" @change="togglePage" /></th><th>条码号</th><th>方向 / 来源</th><th>商品</th><th>批次 / 序号</th><th class="align-right">打印次数</th><th>最近打印</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="record in paged" :key="record.id" class="clickable-row" :class="{ 'barcode-void-row': record.status === '已作废' }" @click="detailRecord = record">
              <td><input type="checkbox" :checked="selectedIds.includes(record.id)" :aria-label="`选择条码 ${record.code}`" @click.stop @change="toggleRecord(record.id)" /></td>
              <td><div class="cell-primary"><strong class="barcode-code">{{ record.code }}</strong><span>{{ displayDateTime(record.firstPrintedAt) }} 首次打印</span></div></td>
              <td><div class="cell-primary"><strong>{{ record.directionLabel }} · {{ record.orderType }}</strong><span>{{ record.orderId }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ productById(record.productId)?.name }}</strong><span>{{ productById(record.productId)?.code }} · {{ productById(record.productId)?.spec }}</span></div></td>
              <td><div class="cell-primary"><span class="mono-tag">{{ record.batch }}</span><small>第 {{ record.sequence }} / {{ record.totalInLine }} 张 · {{ record.unit }}</small></div></td>
              <td class="align-right qty-cell"><strong>{{ record.printCount }}</strong><span>次</span></td>
              <td class="muted-cell">{{ displayDateTime(record.lastPrintedAt) }}</td>
              <td><span class="status-pill" :class="record.status === '有效' ? 'tone-success' : 'tone-red'"><span class="pill-dot"></span>{{ record.status }}</span></td>
              <td><div class="table-actions"><button class="text-button" @click.stop="detailRecord = record">详情</button><button v-if="record.status === '有效'" class="text-button" @click.stop="openReprint(record.id)">补打</button><button v-if="record.status === '有效'" class="text-button danger-text" @click.stop="voidRecords(record.id)">作废</button><button v-else class="text-button" @click.stop="restoreRecords(record.id)">恢复</button></div></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!filteredRecords.length" class="empty-state"><span><Search :size="24" /></span><strong>没有符合条件的条码</strong><p>调整关键词、方向、状态、仓库或日期条件。</p><button v-if="filtersActive" class="button secondary small" @click="resetFilters">清除筛选</button></div>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>条码号按来源单据、明细行号和标签序号生成；补打只增加打印次数并留痕，作废条码必须先恢复才可再次补打。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="detailRecord = null" />

    <Teleport to="body">
      <div v-if="reprintOpen" class="workspace-picker-backdrop">
        <section class="workspace-picker barcode-reprint-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="关闭补打预览" @click="reprintOpen = false"><ArrowLeft :size="19" /></button>
              <div><span class="panel-kicker">BARCODE REPRINT</span><h2>补打条码预览</h2><p>本次将补打 {{ reprintTargets.length }} 张；确认后打印次数加 1，并写入操作日志，不修改来源业务单据。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="status-pill tone-blue">{{ reprintTargets.length }} 张待补打</span><button class="button secondary small" @click="reprintOpen = false"><X :size="15" />关闭</button></div>
          </header>
          <div class="workspace-picker-body">
            <section class="workspace-picker-panel barcode-reprint-panel">
              <div class="barcode-reprint-grid">
                <article v-for="record in reprintTargets" :key="record.id" class="barcode-reprint-item">
                  <div class="barcode-reprint-item-head"><span><Barcode :size="18" /></span><div><strong>{{ productById(record.productId)?.name }}</strong><small>{{ productById(record.productId)?.code }} · {{ record.batch }}</small></div><em>{{ record.directionLabel }}</em></div>
                  <div class="barcode-reprint-code">{{ record.code }}</div>
                  <div class="barcode-reprint-meta"><span>来源 {{ record.orderId }}</span><span>第 {{ record.sequence }} / {{ record.totalInLine }} 张</span><span>已打印 {{ record.printCount }} 次</span></div>
                </article>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><Printer :size="17" /><span>确认后生成补打任务：<strong>{{ reprintTargets.length }}</strong> 张，涉及来源单据 <strong>{{ reprintOrderCount }}</strong> 张。</span></div>
            <div><button class="button secondary" @click="reprintOpen = false">取消</button><button class="button primary" @click="confirmReprint"><Printer :size="16" />确认补打 {{ reprintTargets.length }} 张</button></div>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>

  <Teleport to="body">
    <div v-if="reprintOpen" class="print-label-sheet barcode-reprint-sheet">
      <div v-for="record in reprintTargets" :key="`print-${record.id}`" class="print-label-card">
        <div class="print-label-head"><strong>衡序 · 条码补打</strong><span>{{ record.orderId }}</span></div>
        <div class="print-label-name">{{ productById(record.productId)?.name }}</div>
        <div class="print-label-spec">{{ productById(record.productId)?.spec }}</div>
        <div class="print-label-fields"><span>条码 {{ record.code }}</span><span>批次 {{ record.batch }}</span><span>行 {{ record.lineNo }} · {{ record.unit }}</span><span>{{ record.sequence }} / {{ record.totalInLine }}</span></div>
        <div class="print-label-code">{{ record.code }}</div>
      </div>
    </div>
  </Teleport>
</template>
