<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { CheckCircle2, Info, Printer, Search, X } from 'lucide-vue-next'
import TablePager from './TablePager.vue'
import { productById, warehouseById } from '../../shared/platformStore'

const props = defineProps({
  open: { type: Boolean, default: false },
  order: { type: Object, default: null },
  direction: { type: String, default: 'inbound' },
})
const emit = defineEmits(['close', 'printed'])

const query = ref('')
const page = ref(1)
const pageSize = ref(20)
const selectedIds = ref([])
const printQty = reactive({})

function defaultQty(line) {
  const raw = props.direction === 'outbound' && Number(line.pickedQty || 0) > 0 ? line.pickedQty : props.direction === 'outbound' ? line.requestedQty : line.plannedQty
  return Math.max(0, Math.round(Number(raw || 0)))
}

watch(
  () => [props.open, props.order?.id],
  ([open]) => {
    if (!open || !props.order) return
    query.value = ''
    page.value = 1
    selectedIds.value = props.order.lines.map((line) => line.id)
    Object.keys(printQty).forEach((key) => delete printQty[key])
    props.order.lines.forEach((line) => {
      printQty[line.id] = defaultQty(line)
    })
  },
  { immediate: true },
)

const lineRows = computed(() => {
  if (!props.order) return []
  return props.order.lines.map((line, index) => {
    const product = productById(line.productId)
    const qty = Math.max(0, Math.round(Number(printQty[line.id] ?? defaultQty(line))))
    return {
      ...line,
      sourceIndex: index,
      qty,
      defaultQty: defaultQty(line),
      product,
      unit: product?.unit || '件',
    }
  })
})

const filteredRows = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return lineRows.value
  return lineRows.value.filter((line) => `${line.lineNo || ''} ${line.product?.code || ''} ${line.product?.name || ''} ${line.product?.spec || ''} ${line.batch || ''}`.toLowerCase().includes(keyword))
})

const pagedRows = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredRows.value.slice(start, start + pageSize.value)
})

watch(query, () => {
  page.value = 1
})

const selectedRows = computed(() => lineRows.value.filter((line) => selectedIds.value.includes(line.id) && line.qty > 0))
const totalLabels = computed(() => selectedRows.value.reduce((sum, line) => sum + line.qty, 0))
const allSelected = computed(() => lineRows.value.length > 0 && lineRows.value.every((line) => selectedIds.value.includes(line.id)))
const pageAllSelected = computed(() => pagedRows.value.length > 0 && pagedRows.value.every((line) => selectedIds.value.includes(line.id)))
const sample = computed(() => selectedRows.value[0] || lineRows.value[0] || null)
const directionLabel = computed(() => (props.direction === 'inbound' ? '入库标识' : '出库标识'))

const labelInstances = computed(() => {
  const rows = []
  for (const line of selectedRows.value) {
    for (let sequence = 1; sequence <= line.qty; sequence++) {
      rows.push({ line, sequence, total: line.qty })
    }
  }
  return rows
})

function formatSequence(current, total) {
  const width = Math.max(4, String(total).length)
  return `${String(current).padStart(width, '0')} / ${String(total).padStart(width, '0')}`
}

function toggleLine(id) {
  selectedIds.value = selectedIds.value.includes(id) ? selectedIds.value.filter((item) => item !== id) : [...selectedIds.value, id]
}

function togglePage() {
  const ids = pagedRows.value.map((line) => line.id)
  const all = ids.every((id) => selectedIds.value.includes(id))
  selectedIds.value = all ? selectedIds.value.filter((id) => !ids.includes(id)) : [...new Set([...selectedIds.value, ...ids])]
}

function selectAll() {
  selectedIds.value = lineRows.value.map((line) => line.id)
}

function clearAll() {
  selectedIds.value = []
}

function resetPageQty() {
  pagedRows.value.forEach((line) => {
    printQty[line.id] = line.defaultQty
  })
}

function printAll() {
  if (!totalLabels.value) return
  emit('printed', {
    total: totalLabels.value,
    lines: selectedRows.value.length,
    barcodeLines: selectedRows.value.map((line) => ({
      lineId: line.id,
      lineNo: line.lineNo || (line.sourceIndex + 1) * 10,
      productId: line.productId,
      batch: line.batch,
      qty: line.qty,
      unit: line.unit,
    })),
  })
  window.print()
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open && order" class="workspace-picker-backdrop">
      <section class="workspace-picker label-print-workspace label-center-modal">
        <header class="workspace-picker-head">
          <div class="workspace-picker-title"><div><span class="panel-kicker">LABEL PRINT CENTER</span><h2>{{ directionLabel }}标签打印</h2><p>{{ order.id }} · {{ order.type }} · 共 {{ lineRows.length }} 条明细；默认每条明细按数量生成一品一签，可按行调整后再打印</p></div></div>
          <div class="workspace-picker-head-actions"><span class="status-pill tone-teal">{{ selectedRows.length }} / {{ lineRows.length }} 行已选</span><button class="button secondary small" aria-label="关闭标签打印中心" @click="emit('close')"><X :size="15" />关闭</button></div>
        </header>
        <div class="label-center-body">
          <section class="label-center-main">
            <div class="label-print-summary">
              <div><Printer :size="19" /><span><small>预计打印标签</small><strong>{{ totalLabels }} 张</strong></span></div>
              <div><CheckCircle2 :size="19" /><span><small>已选商品行</small><strong>{{ selectedRows.length }} / {{ lineRows.length }} 行</strong></span></div>
              <div><Info :size="19" /><span><small>模板</small><strong>STD-LBL / V3</strong></span></div>
            </div>
            <div class="label-selection-toolbar">
              <label class="line-table-search">
                <Search :size="15" />
                <input v-model="query" type="search" placeholder="搜索行号、商品、编码、规格或批次" />
                <button v-if="query" type="button" aria-label="清空标签搜索" @click="query = ''"><X :size="13" /></button>
              </label>
              <span>当前筛选 {{ filteredRows.length }} 行</span>
              <button class="text-button" @click="togglePage">{{ pageAllSelected ? '取消本页' : '选中本页' }}</button>
              <button class="text-button" @click="selectAll">选中全部</button>
              <button class="text-button" @click="clearAll">清空</button>
              <button class="text-button" @click="resetPageQty">恢复本页默认数量</button>
            </div>
            <div class="label-count-table-wrap">
              <table class="label-count-table">
                <thead><tr><th><input type="checkbox" :checked="pageAllSelected" aria-label="全选当前页标签明细" @change="togglePage" /></th><th>行号</th><th>商品</th><th>批次</th><th class="align-right">明细数量</th><th class="align-right">打印张数</th><th>序号范围</th></tr></thead>
                <tbody>
                  <tr v-for="line in pagedRows" :key="line.id" :class="{ 'row-deselected': !selectedIds.includes(line.id), 'row-zero': line.qty === 0 }">
                    <td><input type="checkbox" :checked="selectedIds.includes(line.id)" :aria-label="`选择 ${line.product?.name}`" @change="toggleLine(line.id)" /></td>
                    <td><span class="line-no">{{ String(line.lineNo || (line.sourceIndex + 1) * 10).padStart(2, '0') }}</span></td>
                    <td><div class="cell-primary"><strong>{{ line.product?.name }}</strong><span>{{ line.product?.code }} · {{ line.product?.spec }}</span></div></td>
                    <td><span class="mono-tag">{{ line.batch || '自动批次' }}</span></td>
                    <td class="align-right"><strong>{{ line.defaultQty }}</strong> {{ line.unit }}</td>
                    <td class="align-right"><div class="label-qty-input"><input v-model.number="printQty[line.id]" type="number" min="0" :max="line.defaultQty" :aria-label="`${line.product?.name} 打印张数`" /><span>张</span></div></td>
                    <td><span class="sequence-range">{{ line.qty ? `0001–${String(line.qty).padStart(4, '0')}` : '—' }}</span></td>
                  </tr>
                </tbody>
              </table>
              <div v-if="!pagedRows.length" class="line-table-empty compact"><Search :size="20" /><strong>没有匹配的标签明细</strong><span>调整关键词后重试。</span></div>
            </div>
            <TablePager v-if="lineRows.length" v-model:page="page" v-model:page-size="pageSize" :total="filteredRows.length" />
          </section>
          <aside class="label-sample-panel">
            <div class="side-card-head"><div><span class="panel-kicker">LABEL PREVIEW</span><h2>标签样式预览</h2></div><span class="template-tag">STD-LBL / V3</span></div>
            <div v-if="sample" class="production-label-preview">
              <div class="production-label-head"><span class="label-logo">HX</span><strong>衡序 · {{ directionLabel }}</strong><em>{{ order.id }}</em></div>
              <div class="production-label-title">{{ sample.product?.name }}</div>
              <div class="production-label-spec">{{ sample.product?.spec }}</div>
              <div class="production-label-grid">
                <div><small>商品编码</small><strong>{{ sample.product?.code }}</strong></div>
                <div><small>批次</small><strong>{{ sample.batch || '自动批次' }}</strong></div>
                <div><small>数量 / 单位</small><strong>1 {{ sample.unit }}</strong></div>
                <div><small>标签序号</small><strong>{{ formatSequence(1, Math.max(1, sample.qty)) }}</strong></div>
                <div><small>仓库</small><strong>{{ warehouseById(order.warehouseId)?.name }}</strong></div>
                <div><small>行号</small><strong>{{ String(sample.lineNo || (sample.sourceIndex + 1) * 10).padStart(2, '0') }}</strong></div>
              </div>
              <div class="label-barcode"><div class="barcode-bars"></div><span>{{ order.id }} · {{ sample.product?.code }} · 0001</span></div>
              <div class="production-label-foot"><span>单件标识 · 扫码追溯</span><span>{{ directionLabel }}单据标签</span></div>
            </div>
            <div class="label-print-rule"><Info :size="16" /><span>默认张数等于各商品明细数量。可取消部分商品行或逐行调整打印张数，系统只生成已选行的标签；出库优先按实发数量，入库按计划数量。</span></div>
          </aside>
        </div>
        <footer class="workspace-picker-foot import-modal-foot">
          <div><Printer :size="17" /><span>本次打印任务将写入订单轨迹与操作日志：已选 <strong>{{ selectedRows.length }}</strong> 行，共 <strong>{{ totalLabels }} 张</strong></span></div>
          <div><button class="button secondary" @click="emit('close')">取消</button><button class="button primary" :disabled="!totalLabels" @click="printAll"><Printer :size="16" />{{ allSelected && selectedRows.every((line) => line.qty === line.defaultQty) ? `打印全部 ${totalLabels} 张标签` : `打印所选 ${totalLabels} 张标签` }}</button></div>
        </footer>
      </section>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="open && order" class="print-label-sheet">
      <div v-for="(instance, index) in labelInstances" :key="`${instance.line.id}-${instance.sequence}`" class="print-label-card">
        <div class="print-label-head"><strong>衡序 · {{ directionLabel }}</strong><span>{{ order.id }}</span></div>
        <div class="print-label-name">{{ instance.line.product?.name }}</div>
        <div class="print-label-spec">{{ instance.line.product?.spec }}</div>
        <div class="print-label-fields"><span>编码 {{ instance.line.product?.code }}</span><span>批次 {{ instance.line.batch || '自动批次' }}</span><span>行 {{ String(instance.line.lineNo || (instance.line.sourceIndex + 1) * 10).padStart(2, '0') }} · {{ instance.line.unit || '件' }}</span><span>{{ formatSequence(instance.sequence, instance.total) }}</span></div>
        <div class="print-label-code">{{ order.id }} / {{ instance.line.product?.code }} / {{ String(instance.sequence).padStart(4, '0') }}</div>
      </div>
    </div>
  </Teleport>
</template>
