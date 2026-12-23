<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, CheckSquare, ClipboardList, FileText, Search, X } from 'lucide-vue-next'
import TablePager from './TablePager.vue'
import ReportFilterBar from './ReportFilterBar.vue'
import { usePagination } from '../../shared/tableTools'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '按订单选择导入明细' },
  subtitle: { type: String, default: '' },
  orders: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'confirm'])
const query = ref('')
const warehouseFilter = ref('all')
const selected = ref([])

const warehouseOptions = computed(() => [...new Set(props.orders.map((order) => order.warehouse || order.warehouseName || '默认仓库').filter(Boolean))])
const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return props.orders.filter((order) => {
    const warehouse = order.warehouse || order.warehouseName || '默认仓库'
    const haystack = `${order.id} ${order.party || order.customerName || ''} ${order.type || ''} ${warehouse} ${order.date || ''} ${order.status || ''}`.toLowerCase()
    return (warehouseFilter.value === 'all' || warehouse === warehouseFilter.value) && (!keyword || haystack.includes(keyword))
  })
})
const { page, pageSize, paged, total } = usePagination(filtered, 5)
const selectedOrders = computed(() => props.orders.filter((order) => selected.value.includes(order.id)))
const selectedLines = computed(() => selectedOrders.value.reduce((sum, order) => sum + order.lines.length, 0))
const selectedQty = computed(() => selectedOrders.value.reduce((sum, order) => sum + order.lines.reduce((lineSum, line) => lineSum + Number(line.plannedQty ?? line.requestedQty ?? line.qty ?? 0), 0), 0))
const filtersActive = computed(() => Boolean(query.value || warehouseFilter.value !== 'all'))

watch(
  () => props.open,
  (open) => {
    if (open) {
      selected.value = []
      query.value = ''
      warehouseFilter.value = 'all'
      page.value = 1
    }
  },
)
watch([query, warehouseFilter], () => {
  page.value = 1
})

function toggle(id) {
  selected.value = selected.value.includes(id) ? selected.value.filter((item) => item !== id) : [...selected.value, id]
}
function togglePage() {
  const ids = paged.value.map((order) => order.id)
  const allSelected = ids.every((id) => selected.value.includes(id))
  selected.value = allSelected ? selected.value.filter((id) => !ids.includes(id)) : [...new Set([...selected.value, ...ids])]
}
function resetFilters() {
  query.value = ''
  warehouseFilter.value = 'all'
}
function confirm() {
  if (!selected.value.length) return
  emit('confirm', selectedOrders.value)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="workspace-picker-backdrop" @click.self="emit('close')">
      <section class="workspace-picker order-import-modal">
        <header class="workspace-picker-head">
          <div class="workspace-picker-title">
            <button class="icon-button" aria-label="返回订单编辑" @click="emit('close')"><ArrowLeft :size="19" /></button>
            <div><span class="panel-kicker">ERP / SOURCE DOCUMENTS</span><h2>{{ title }}</h2><p>{{ subtitle }}</p></div>
          </div>
          <div class="workspace-picker-head-actions">
            <span class="erp-sync-badge"><span></span>来源数据 · 已同步</span>
            <button class="button secondary small" aria-label="关闭订单选择" @click="emit('close')"><X :size="15" />关闭</button>
          </div>
        </header>

        <div class="workspace-picker-body">
          <section class="workspace-picker-panel">
            <ReportFilterBar :result-count="filtered.length" :total="orders.length" :active="filtersActive" @reset="resetFilters">
              <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索来源单号、客户、供应商、车间、仓库或日期" /><button v-if="query" type="button" aria-label="清空来源订单搜索" @click="query = ''"><X :size="14" /></button></label>
              <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in warehouseOptions" :key="warehouse" :value="warehouse">{{ warehouse }}</option></select></label>
              <button class="button secondary small" @click="togglePage">{{ paged.every((order) => selected.includes(order.id)) && paged.length ? '取消当前页' : '全选当前页' }}</button>
            </ReportFilterBar>

            <div class="workspace-picker-table-wrap order-import-table-wrap">
              <table class="order-import-table">
                <thead><tr><th><input type="checkbox" :checked="paged.length > 0 && paged.every((order) => selected.includes(order.id))" aria-label="全选当前页" @change="togglePage" /></th><th>来源订单</th><th>业务类型 / 往来方</th><th>商品明细数</th><th>可导入数量</th><th>仓库 / 日期</th><th>来源状态</th></tr></thead>
                <tbody>
                  <tr v-for="order in paged" :key="order.id" :class="{ selected: selected.includes(order.id) }" @click="toggle(order.id)">
                    <td><input type="checkbox" :checked="selected.includes(order.id)" :aria-label="`选择订单 ${order.id}`" @click.stop @change="toggle(order.id)" /></td>
                    <td><div class="cell-primary"><strong>{{ order.id }}</strong><span>{{ order.erpDocType || 'ERP 已审核单据' }} · {{ order.source || '来源系统' }}</span></div></td>
                    <td><div class="cell-with-icon"><span class="mini-icon tone-amber"><ClipboardList :size="16" /></span><div><strong>{{ order.type || '业务订单' }}</strong><span>{{ order.party || order.customerName || '内部来源' }}</span></div></div></td>
                    <td><span class="status-pill tone-teal">{{ order.lines.length }} 行</span></td>
                    <td><div class="qty-cell"><strong>{{ order.lines.reduce((sum, line) => sum + Number(line.plannedQty ?? line.requestedQty ?? line.qty ?? 0), 0) }}</strong><span>件</span></div></td>
                    <td><div class="cell-primary"><strong>{{ order.warehouse || order.warehouseName || '默认仓库' }}</strong><span>{{ order.date || '2026-09-07' }}</span></div></td>
                    <td><span class="status-pill tone-success"><span class="pill-dot"></span>{{ order.status || '已审核' }}</span></td>
                  </tr>
                </tbody>
              </table>
              <div v-if="!total" class="line-table-empty"><Search :size="24" /><strong>没有匹配的来源订单</strong><span>请调整仓库条件或搜索关键词。</span></div>
            </div>
            <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
          </section>
        </div>

        <footer class="workspace-picker-foot import-modal-foot">
          <div><CheckSquare :size="17" /><span>已选 <strong>{{ selected.length }}</strong> 张订单，合并后预计导入 <strong>{{ selectedLines }}</strong> 条商品行、数量 <strong>{{ selectedQty }}</strong></span></div>
          <div><button class="button secondary" @click="emit('close')">取消</button><button class="button primary" :disabled="!selected.length" @click="confirm"><FileText :size="16" />合并导入订单明细</button></div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>
