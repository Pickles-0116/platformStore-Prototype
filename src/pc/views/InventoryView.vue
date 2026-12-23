<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Boxes,
  CalendarDays,
  Download,
  History,
  MapPin,
  PackageCheck,
  Search,
  Warehouse,
  X,
} from 'lucide-vue-next'
import {
  areaById,
  containerById,
  locationById,
  platform,
  productById,
  warehouseById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { usePagination } from '../../shared/tableTools'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'

const props = defineProps({ view: { type: String, default: 'inventory' } })
const pc = inject('pc')
const query = ref('')
const statusFilter = ref('全部')
const warehouseFilter = ref('all')
const ledgerTypeFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const selectedRow = ref(null)

const inventoryRows = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return platform.inventory.filter((item) => {
    const product = productById(item.productId)
    const loc = locationById(item.locationId)
    const container = containerById(item.containerId)
    const matchStatus = statusFilter.value === '全部' || item.status === statusFilter.value
    const haystack = `${product?.code} ${product?.name} ${item.batch} ${loc?.code} ${container?.code || ''} ${warehouseById(item.warehouseId)?.name}`.toLowerCase()
    return matchStatus && (warehouseFilter.value === 'all' || item.warehouseId === warehouseFilter.value) && matchesDateRange(item.updatedAt, dateFrom.value, dateTo.value) && (!keyword || haystack.includes(keyword))
  })
})

const ledgerRows = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return platform.ledger.filter((row) => {
    const product = productById(row.productId)
    return (
      (ledgerTypeFilter.value === 'all' || row.type === ledgerTypeFilter.value) &&
      (warehouseFilter.value === 'all' || row.warehouseId === warehouseFilter.value) &&
      matchesDateRange(row.time, dateFrom.value, dateTo.value) &&
      textMatch(query.value, [row.id, row.docId, row.type, row.batch, row.operator, row.note, product?.name, product?.code])
    )
  })
})
const ledgerTypes = computed(() => [...new Set(platform.ledger.map((row) => row.type).filter(Boolean))])
const filtersActive = computed(() => Boolean(query.value || (props.view === 'inventory' && statusFilter.value !== '全部') || warehouseFilter.value !== 'all' || (props.view === 'ledger' && ledgerTypeFilter.value !== 'all') || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  statusFilter.value = '全部'
  warehouseFilter.value = 'all'
  ledgerTypeFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
const { page: stockPage, pageSize: stockPageSize, paged: pagedStock, total: stockTotal } = usePagination(inventoryRows, 5)
const { page: flowPage, pageSize: flowPageSize, paged: pagedLedger, total: flowTotal } = usePagination(ledgerRows, 5)

watch([query, statusFilter, warehouseFilter, ledgerTypeFilter, dateFrom, dateTo], () => {
  stockPage.value = 1
  flowPage.value = 1
})

const detailConfig = computed(() => {
  if (!selectedRow.value) return null
  const { type, item } = selectedRow.value
  const product = productById(item.productId)
  if (type === 'inventory') {
    const loc = locationById(item.locationId)
    const wh = warehouseById(item.warehouseId)
    const container = containerById(item.containerId)
    return {
      eyebrow: 'INVENTORY BATCH DETAIL',
      title: product?.name,
      subtitle: `${product?.code} · 批次 ${item.batch} · ${wh?.name} ${loc?.code}`,
      status: item.status,
      statusTone: item.status === '可用' ? 'success' : 'warning',
      statusNote: `最近更新 ${item.updatedAt}${item.updatedAt === '刚刚' ? ' · PDA 已同步' : ''}`,
      metrics: [{ label: '账面数量', value: item.qty, unit: product?.unit }, { label: '库存状态', value: item.status }, { label: '所在库位', value: loc?.code }, { label: '容器', value: container?.code || '无容器' }],
      mainTitle: '库存批次明细',
      mainSubtitle: `${item.id} · 商品、位置与容器绑定`,
      cards: [{ index: '10', title: product?.name, subtitle: `${product?.code} · ${product?.spec}`, badge: item.status, badgeTone: item.status === '可用' ? 'success' : 'warning', fields: [{ label: '批次', value: item.batch }, { label: '数量', value: `${item.qty} ${product?.unit}` }, { label: '商品单位', value: product?.unit }, { label: '更新时间', value: item.updatedAt }] }, { index: '20', title: '库存位置', subtitle: `${wh?.name} · ${loc?.code}`, badge: loc?.type, fields: [{ label: '仓库', value: wh?.name }, { label: '库区', value: areaById(item.areaId)?.name }, { label: '库位', value: loc?.code }, { label: '库位类型', value: loc?.type }] }, { index: '30', title: '容器绑定', subtitle: container?.type || '直接上架，无容器', badge: container?.status || '无容器', fields: [{ label: '容器编码', value: container?.code || '—' }, { label: '容器容量', value: container?.capacity || '—' }, { label: '占用数量', value: container?.qty || 0 }, { label: '容器位置', value: locationById(container?.locationId)?.code || '—' }] }],
      fields: [{ label: '库存记录 ID', value: item.id }, { label: '商品', value: product?.name }, { label: '仓库', value: wh?.name }, { label: '状态', value: item.status }],
      relatedTitle: '库存口径',
      relatedFields: [{ label: '账面数量', value: `${item.qty} ${product?.unit}` }, { label: '是否可用', value: item.status === '可用' ? '可用于出库分配' : '不进入可用库存' }, { label: '容器绑定', value: container?.code || '无' }],
      timeline: [{ time: item.updatedAt, text: `库存数量更新为 ${item.qty} ${product?.unit}`, tone: item.status === '可用' ? 'green' : 'amber' }],
    }
  }
  const wh = warehouseById(item.warehouseId)
  const loc = locationById(item.locationId)
  const container = containerById(item.containerId)
  return {
    eyebrow: 'INVENTORY LEDGER DETAIL',
    title: item.id,
    subtitle: `${item.time} · ${item.type} · 来源单据 ${item.docId}`,
    status: item.qty >= 0 ? '入库/增加' : '出库/减少',
    statusTone: item.qty >= 0 ? 'success' : 'amber',
    statusNote: `操作人 ${item.operator}`,
    metrics: [{ label: '变动数量', value: `${item.qty > 0 ? '+' : ''}${item.qty}`, unit: item.unit }, { label: '业务类型', value: item.type }, { label: '仓库', value: wh?.name }, { label: '库位', value: loc?.code || '仓库级' }],
    mainTitle: '流水变动明细',
    mainSubtitle: `${item.docId} · ${product?.name}`,
    cards: [{ index: '10', title: product?.name, subtitle: `${product?.code} · ${product?.spec}`, badge: item.type, fields: [{ label: '批次', value: item.batch }, { label: '变动数量', value: `${item.qty > 0 ? '+' : ''}${item.qty} ${item.unit}` }, { label: '操作人', value: item.operator }, { label: '发生时间', value: item.time }] }, { index: '20', title: '来源与去向', subtitle: item.docId, badge: item.type, fields: [{ label: '来源单据', value: item.docId }, { label: '仓库', value: wh?.name }, { label: '库位', value: loc?.code || '仓库级调整' }, { label: '容器', value: container?.code || '无容器' }], note: item.note }, { index: '30', title: '记账说明', subtitle: '库存流水只追加，不覆盖历史', fields: [{ label: '流水号', value: item.id }, { label: '业务影响', value: item.qty >= 0 ? `增加 ${item.qty} ${item.unit}` : `减少 ${Math.abs(item.qty)} ${item.unit}` }, { label: '操作人', value: item.operator }, { label: '备注', value: item.note, wide: true }] }],
    fields: [{ label: '流水号', value: item.id }, { label: '来源单据', value: item.docId }, { label: '操作人', value: item.operator }, { label: '时间', value: item.time }],
    relatedTitle: '库存追溯',
    relatedFields: [{ label: '商品', value: product?.name }, { label: '批次', value: item.batch }, { label: '库存影响', value: `${item.qty > 0 ? '+' : ''}${item.qty} ${item.unit}` }],
    timeline: [{ time: item.time, text: `${item.operator} 完成${item.type}：${item.note}`, tone: item.qty >= 0 ? 'green' : 'amber' }],
  }
})

function switchView(next) {
  resetFilters()
  pc.navigate(next)
}

function exportCsv() {
  const isInventory = props.view === 'inventory'
  const headers = isInventory
    ? ['商品编码', '商品名称', '仓库', '库区', '库位', '容器', '批次', '数量', '单位', '状态', '更新时间']
    : ['流水号', '时间', '类型', '来源单号', '商品编码', '商品名称', '批次', '仓库', '库位', '数量', '单位', '操作人', '说明']
  const rows = isInventory
    ? inventoryRows.value.map((item) => [
        productById(item.productId)?.code,
        productById(item.productId)?.name,
        warehouseById(item.warehouseId)?.name,
        platform.areas.find((a) => a.id === item.areaId)?.name,
        locationById(item.locationId)?.code,
        containerById(item.containerId)?.code || '',
        item.batch,
        item.qty,
        productById(item.productId)?.unit,
        item.status,
        item.updatedAt,
      ])
    : ledgerRows.value.map((item) => [
        item.id,
        item.time,
        item.type,
        item.docId,
        productById(item.productId)?.code,
        productById(item.productId)?.name,
        item.batch,
        warehouseById(item.warehouseId)?.name,
        locationById(item.locationId)?.code || '',
        item.qty,
        item.unit,
        item.operator,
        item.note,
      ])
  const esc = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(esc).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${isInventory ? '库存台账' : '库存流水'}_演示.csv`
  link.click()
  URL.revokeObjectURL(url)
  pc.notify(`已导出 ${rows.length} 条${isInventory ? '库存记录' : '流水记录'}`, 'success')
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">库存中心 · 实时数量与留痕</div>
        <h1>{{ view === 'inventory' ? '库存台账' : '库存流水' }}</h1>
        <p>{{ view === 'inventory' ? '按商品、批次、仓库、库区、库位和容器查看实时台账；数量会随 PDA 上架、出库、调拨与盘点审批更新。' : '每次入库上架、出库、调拨、盘盈盘亏都形成不可覆盖的流水。' }}</p>
      </div>
      <div class="page-actions"><button class="button primary" @click="exportCsv"><Download :size="16" />导出当前结果</button></div>
    </div>

    <section class="panel module-panel">
      <div class="ledger-toolbar inventory-toolbar">
        <div class="ledger-tabs">
          <button :class="{ active: view === 'inventory' }" @click="switchView('inventory')"><Warehouse :size="17" />库存台账<span>{{ platform.inventory.length }}</span></button>
          <button :class="{ active: view === 'ledger' }" @click="switchView('ledger')"><History :size="17" />库存流水<span>{{ platform.ledger.length }}</span></button>
        </div>
        <div class="ledger-tools">
          <label class="search-box"><Search :size="16" /><input v-model="query" type="search" :placeholder="view === 'inventory' ? '搜索编码、名称、批次、库位或容器' : '搜索单号、物料、批次或操作人'" /><button v-if="query" type="button" aria-label="清空搜索" @click="query = ''"><X :size="14" /></button></label>
          <div v-if="view === 'inventory'" class="filter-chips"><button v-for="status in ['全部', '可用', '待检', '冻结']" :key="status" :class="{ active: statusFilter === status }" @click="statusFilter = status">{{ status }}</button></div>
        </div>
      </div>
      <ReportFilterBar :result-count="view === 'inventory' ? inventoryRows.length : ledgerRows.length" :total="view === 'inventory' ? platform.inventory.length : platform.ledger.length" :active="filtersActive" @reset="resetFilters">
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
        <label v-if="view === 'ledger'" class="report-select"><span>业务类型</span><select v-model="ledgerTypeFilter"><option value="all">全部类型</option><option v-for="type in ledgerTypes" :key="type" :value="type">{{ type }}</option></select></label>
        <div class="report-date-range">
          <CalendarDays :size="14" /><span>{{ view === 'inventory' ? '更新时间' : '发生时间' }}</span>
          <input v-model="dateFrom" type="date" aria-label="库存日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="库存日期结束" />
        </div>
      </ReportFilterBar>

      <div v-if="view === 'inventory'" class="table-wrap">
        <table class="data-table enterprise-table inventory-table">
          <thead><tr><th>商品</th><th>仓库 / 库区 / 库位</th><th>容器</th><th>批次</th><th class="align-right">数量</th><th>状态</th><th>最近更新</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="item in pagedStock" :key="item.id" class="clickable-row" :class="{ 'row-new': item.updatedAt === '刚刚' }" @click="selectedRow = { type: 'inventory', item }">
              <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><PackageCheck :size="16" /></span><div><strong>{{ productById(item.productId)?.name }}</strong><span>{{ productById(item.productId)?.code }} · {{ productById(item.productId)?.spec }}</span></div></div></td>
              <td><div class="cell-primary"><strong>{{ warehouseById(item.warehouseId)?.name }} · {{ locationById(item.locationId)?.code }}</strong><span>{{ locationById(item.locationId)?.type }}<template v-if="item.containerId"> · {{ containerById(item.containerId)?.code }}</template></span></div></td>
              <td><template v-if="item.containerId"><span class="mono-tag">{{ containerById(item.containerId)?.code }}</span><small class="cell-sub">{{ containerById(item.containerId)?.type }}</small></template><span v-else class="muted-inline">无容器 · 直接上架</span></td>
              <td><span class="mono-tag">{{ item.batch }}</span></td>
              <td class="align-right qty-cell"><strong>{{ item.qty }}</strong><span>{{ productById(item.productId)?.unit }}</span></td>
              <td><span class="status-pill" :class="item.status === '可用' ? 'tone-success' : item.status === '待检' ? 'tone-warning' : 'tone-neutral'"><span class="pill-dot"></span>{{ item.status }}</span></td>
              <td class="muted-cell">{{ item.updatedAt }}</td>
              <td><button class="text-button" @click.stop="selectedRow = { type: 'inventory', item }">详情</button></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!inventoryRows.length" class="empty-state"><span><Search :size="24" /></span><strong>没有匹配的库存记录</strong><p>调整搜索关键词或状态筛选。</p><button class="button secondary small" @click="query = ''; statusFilter = '全部'">清除筛选</button></div>
      </div>

      <div v-else class="table-wrap">
        <table class="data-table enterprise-table ledger-table">
          <thead><tr><th>流水号 / 时间</th><th>类型 / 来源单据</th><th>商品</th><th>仓库 / 库位</th><th>批次 / 容器</th><th class="align-right">变动数量</th><th>操作人 / 说明</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="item in pagedLedger" :key="item.id" class="clickable-row" :class="{ 'row-new': item.time === '刚刚' }" @click="selectedRow = { type: 'ledger', item }">
              <td><div class="cell-primary"><strong>{{ item.id }}</strong><span>{{ item.time }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ item.type }}</strong><span>{{ item.docId }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ productById(item.productId)?.name }}</strong><span>{{ productById(item.productId)?.code }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ warehouseById(item.warehouseId)?.name }}</strong><span>{{ locationById(item.locationId)?.code || '仓库级调整' }}</span></div></td>
              <td><div class="cell-primary"><span class="mono-tag">{{ item.batch || '—' }}</span><small>{{ containerById(item.containerId)?.code || '无容器' }}</small></div></td>
              <td class="align-right qty-cell" :class="item.qty >= 0 ? 'positive' : 'negative'"><strong>{{ item.qty > 0 ? '+' : '' }}{{ item.qty }}</strong><span>{{ item.unit }}</span></td>
              <td><div class="ledger-note"><strong>{{ item.operator }}</strong><span>{{ item.note }}</span></div></td>
              <td><button class="text-button" @click.stop="selectedRow = { type: 'ledger', item }">详情</button></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!ledgerRows.length" class="empty-state"><span><Search :size="24" /></span><strong>没有匹配的流水记录</strong><p>调整搜索关键词。</p><button class="button secondary small" @click="query = ''">清除搜索</button></div>
      </div>
      <TablePager v-if="view === 'inventory'" v-model:page="stockPage" v-model:page-size="stockPageSize" :total="stockTotal" />
      <TablePager v-else v-model:page="flowPage" v-model:page-size="flowPageSize" :total="flowTotal" />
    </section>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRow = null" />
  </section>
</template>
