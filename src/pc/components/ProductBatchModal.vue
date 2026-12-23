<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, CheckSquare, PackagePlus, Search, X } from 'lucide-vue-next'
import TablePager from './TablePager.vue'
import ReportFilterBar from './ReportFilterBar.vue'
import { usePagination } from '../../shared/tableTools'
import { inventoryAvailable } from '../../shared/platformStore'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '按商品批量选择' },
  products: { type: Array, default: () => [] },
  stockWarehouseId: { type: String, default: '' },
})
const emit = defineEmits(['close', 'confirm'])
const query = ref('')
const category = ref('全部')
const selected = ref([])

const categories = computed(() => ['全部', ...new Set(props.products.map((item) => item.category).filter(Boolean))])
const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return props.products.filter((item) => {
    const matchCategory = category.value === '全部' || item.category === category.value
    const haystack = `${item.code} ${item.name} ${item.spec} ${item.category}`.toLowerCase()
    return matchCategory && (!keyword || haystack.includes(keyword))
  })
})
const { page, pageSize, paged, total } = usePagination(filtered, 8)
const filtersActive = computed(() => Boolean(query.value || category.value !== '全部'))

watch(
  () => props.open,
  (open) => {
    if (open) {
      selected.value = []
      query.value = ''
      category.value = '全部'
      page.value = 1
    }
  },
)
watch([query, category], () => {
  page.value = 1
})

function toggle(id) {
  selected.value = selected.value.includes(id) ? selected.value.filter((item) => item !== id) : [...selected.value, id]
}
function togglePage() {
  const ids = paged.value.map((item) => item.id)
  const all = ids.every((id) => selected.value.includes(id))
  selected.value = all ? selected.value.filter((id) => !ids.includes(id)) : [...new Set([...selected.value, ...ids])]
}
function selectAllFiltered() {
  selected.value = [...new Set([...selected.value, ...filtered.value.map((item) => item.id)])]
}
function resetFilters() {
  query.value = ''
  category.value = '全部'
}
function confirm() {
  if (!selected.value.length) return
  emit('confirm', props.products.filter((item) => selected.value.includes(item.id)))
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="workspace-picker-backdrop" @click.self="emit('close')">
      <section class="workspace-picker product-batch-modal">
        <header class="workspace-picker-head">
          <div class="workspace-picker-title">
            <button class="icon-button" aria-label="返回订单编辑" @click="emit('close')"><ArrowLeft :size="19" /></button>
            <div><span class="panel-kicker">BULK PRODUCT SELECTOR</span><h2>{{ title }}</h2><p>按分类与关键词筛选，可跨页勾选多个商品，一次导入为多条商品明细。</p></div>
          </div>
          <div class="workspace-picker-head-actions"><button class="button secondary small" aria-label="关闭批量选品" @click="emit('close')"><X :size="15" />关闭</button></div>
        </header>

        <div class="workspace-picker-body">
          <section class="workspace-picker-panel">
            <ReportFilterBar :result-count="filtered.length" :total="products.length" :active="filtersActive" @reset="resetFilters">
              <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索商品编码、名称、规格或分类" /><button v-if="query" type="button" aria-label="清空商品搜索" @click="query = ''"><X :size="14" /></button></label>
              <div class="product-category-tabs"><button v-for="item in categories" :key="item" :class="{ active: category === item }" @click="category = item">{{ item }}</button></div>
            </ReportFilterBar>
            <div class="batch-selection-bar workspace-selection-bar">
              <span>筛选结果 <strong>{{ total }}</strong> 个商品</span>
              <div><button class="text-button" @click="togglePage">{{ paged.every((product) => selected.includes(product.id)) && paged.length ? '取消当前页' : '全选当前页' }}</button><button class="text-button" @click="selectAllFiltered">全选全部筛选结果</button><button v-if="selected.length" class="text-button clear" @click="selected = []">清空已选</button></div>
            </div>
            <div class="workspace-picker-table-wrap order-import-table-wrap">
              <table class="order-import-table product-batch-table">
                <thead><tr><th><input type="checkbox" :checked="paged.length > 0 && paged.every((product) => selected.includes(product.id))" aria-label="全选当前页" @change="togglePage" /></th><th>商品</th><th>分类</th><th>规格型号</th><th>单位</th><th v-if="stockWarehouseId">当前仓可用库存</th><th>默认属性</th></tr></thead>
                <tbody>
                  <tr v-for="product in paged" :key="product.id" :class="{ selected: selected.includes(product.id) }" @click="toggle(product.id)">
                    <td><input type="checkbox" :checked="selected.includes(product.id)" :aria-label="`选择商品 ${product.name}`" @click.stop @change="toggle(product.id)" /></td>
                    <td><div class="cell-with-icon"><span class="mini-icon tone-teal"><PackagePlus :size="16" /></span><div><strong>{{ product.name }}</strong><span>{{ product.code }}</span></div></div></td>
                    <td>{{ product.category }}</td><td>{{ product.spec }}</td><td>{{ product.unit }}</td>
                    <td v-if="stockWarehouseId"><strong class="stock-number-inline" :class="{ danger: inventoryAvailable(product.id, stockWarehouseId) <= 0 }">{{ inventoryAvailable(product.id, stockWarehouseId) }}</strong> <small>{{ product.unit }}</small></td>
                    <td><span v-if="product.batch" class="status-pill tone-blue">批次</span> <span v-if="product.qc" class="status-pill tone-warning">需检</span></td>
                  </tr>
                </tbody>
              </table>
              <div v-if="!total" class="line-table-empty"><Search :size="24" /><strong>没有匹配的商品</strong><span>请调整分类条件或搜索关键词。</span></div>
            </div>
            <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
          </section>
        </div>

        <footer class="workspace-picker-foot import-modal-foot">
          <div><CheckSquare :size="17" /><span>已选择 <strong>{{ selected.length }}</strong> 个商品，将追加为 {{ selected.length }} 条商品行，数量默认为 1，可在明细中批量修改。</span></div>
          <div><button class="button secondary" @click="emit('close')">取消</button><button class="button primary" :disabled="!selected.length" @click="confirm"><PackagePlus :size="16" />导入所选商品</button></div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>
