<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Info,
  ListChecks,
  PackageCheck,
  ScanBarcode,
  Search,
  ShieldCheck,
} from 'lucide-vue-next'
import {
  pdaSubmitStocktake,
  platform,
  productById,
  warehouseById,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const countedQtys = reactive({})
const scanned = ref(false)
const lineQuery = ref('')
const linePage = ref(1)
const linePageSize = 8
const orders = computed(() => platform.stocktakes.filter((o) => o.status === '待盘点'))
const selected = computed(() => platform.stocktakes.find((o) => o.id === selectedId.value))
const orderLines = computed(() => {
  if (!selected.value) return []
  if (selected.value.lines?.length) return selected.value.lines
  return [{ id: `${selected.value.id}-line-1`, lineNo: 10, productId: selected.value.productId, batch: selected.value.batch, bookQty: selected.value.bookQty, countedQty: selected.value.countedQty, diff: selected.value.diff }]
})
const filteredOrderLines = computed(() => {
  const keyword = lineQuery.value.trim().toLowerCase()
  if (!keyword) return orderLines.value
  return orderLines.value.filter((line) => {
    const product = productById(line.productId)
    return `${line.lineNo || ''} ${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${line.batch || ''}`.toLowerCase().includes(keyword)
  })
})
const linePages = computed(() => Math.max(1, Math.ceil(filteredOrderLines.value.length / linePageSize)))
const pagedOrderLines = computed(() => {
  const start = (linePage.value - 1) * linePageSize
  return filteredOrderLines.value.slice(start, start + linePageSize)
})
const lineFrom = computed(() => (filteredOrderLines.value.length ? (linePage.value - 1) * linePageSize + 1 : 0))
const lineTo = computed(() => Math.min(linePage.value * linePageSize, filteredOrderLines.value.length))
const filledCount = computed(() => orderLines.value.filter((line) => isCountValid(countedQtys[line.id])).length)
watch(lineQuery, () => {
  linePage.value = 1
})
watch(linePages, (total) => {
  if (linePage.value > total) linePage.value = total
})

function isCountValid(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
}

function pick(order) {
  selectedId.value = order.id
  scanned.value = false
  lineQuery.value = ''
  linePage.value = 1
  Object.keys(countedQtys).forEach((key) => delete countedQtys[key])
  const lines = order.lines?.length ? order.lines : [{ id: `${order.id}-line-1` }]
  lines.forEach((line) => {
    countedQtys[line.id] = null
  })
}

function adjustQty(line, delta) {
  countedQtys[line.id] = Math.max(0, Number(countedQtys[line.id] || 0) + delta)
}

function submit() {
  const payload = {}
  for (let index = 0; index < orderLines.value.length; index++) {
    const line = orderLines.value[index]
    if (!isCountValid(countedQtys[line.id])) {
      pda.notify(`请录入第 ${index + 1} 行 ${productById(line.productId)?.name || '商品'} 的实盘数量`, 'warning')
      return
    }
    payload[line.id] = Number(countedQtys[line.id])
  }
  const result = pdaSubmitStocktake(selected.value.id, payload, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  const diffText = result.diff === 0 ? '账实一致' : result.diff > 0 ? `盘盈 +${result.diff}` : `盘亏 ${result.diff}`
  pda.notify(`盘点已提交：${orderLines.value.length} 行，${diffText}；差异待 PC 复核`, result.diff === 0 ? 'success' : 'warning')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>待盘点任务</span><small>PDA 只提交实盘结果，差异由 PC 复核审批后调账</small></div><span class="pda-count-big">{{ orders.length }}</span></div>
      <div v-if="orders.length" class="pda-work-list">
        <button v-for="order in orders" :key="order.id" class="pda-work-card clickable" @click="pick(order)">
          <span class="pda-task-icon tone-blue"><ListChecks :size="21" /></span>
          <span class="pda-task-copy"><small>{{ order.id }} · {{ order.status }} · {{ order.lines?.length || 1 }} 条商品行</small><strong>{{ order.lines?.length > 1 ? `${productById(order.lines[0]?.productId)?.name} 等 ${order.lines.length} 种商品` : productById(order.productId)?.name }}</strong><span>{{ warehouseById(order.warehouseId)?.name }} · {{ order.scope }}</span><em>{{ order.lines?.length > 1 ? `${order.lines.length} 个批次` : `批次 ${order.batch}` }} · 盘点人 {{ order.assignee }}</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><ClipboardCheck :size="31" /><strong>当前没有待盘点任务</strong><span>已提交的盘点请在 PC 端“盘点管理”复核差异并审批调账。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回盘点任务</button>
      <section class="pda-order-card">
        <div class="pda-order-top"><span class="pda-order-id">{{ selected.id }}</span><span class="pda-status-chip tone-blue">盲盘</span></div>
        <div class="pda-order-material"><span><PackageCheck :size="22" /></span><div><small>{{ orderLines.length }} 条商品行 · 已录 {{ filledCount }} / {{ orderLines.length }}</small><strong>{{ orderLines.length > 1 ? `${productById(orderLines[0]?.productId)?.name} 等 ${orderLines.length} 种商品` : productById(selected.productId)?.name }}</strong><span>{{ warehouseById(selected.warehouseId)?.name }} · {{ selected.scope }}</span></div></div>
        <div class="pda-blind-note"><ShieldCheck :size="17" /><div><strong>账面数量已隐藏</strong><span>逐行按现场实物清点后录入实盘数，未完成全部商品行前不可提交。</span></div></div>
      </section>
      <section v-if="!scanned" class="pda-scan-stage"><div class="pda-scan-frame"><ScanBarcode :size="38" /><strong>扫描库位 / 容器 / 商品</strong><span>识别盘点范围并加载 {{ orderLines.length }} 条商品行</span></div><button class="pda-primary-btn large" @click="scanned = true; linePage = 1"><ScanBarcode :size="20" />模拟扫描盘点范围</button></section>
      <template v-else>
        <section class="pda-scan-success"><ClipboardCheck :size="19" /><div><strong>已进入盘点范围：{{ selected.scope }}</strong><span>已录 {{ filledCount }} / {{ orderLines.length }} 行，实盘合计 {{ orderLines.reduce((sum, line) => sum + Number(countedQtys[line.id] || 0), 0) }}</span></div></section>
        <div class="pda-line-toolbar">
          <label><Search :size="15" /><input v-model="lineQuery" type="search" placeholder="搜索行号、商品、编码、规格或批次" /></label>
          <span>显示 {{ lineFrom }}–{{ lineTo }} / {{ filteredOrderLines.length }} 行</span>
        </div>
        <section v-for="line in pagedOrderLines" :key="line.id" class="pda-form-card pda-line-card">
          <div class="pda-line-head">
            <span class="line-no">{{ String(line.lineNo || 10).padStart(2, '0') }}</span>
            <div><strong>{{ productById(line.productId)?.name }}</strong><small>{{ productById(line.productId)?.code }} · 批次 {{ line.batch }}</small></div>
            <em>{{ isCountValid(countedQtys[line.id]) ? `已录 ${countedQtys[line.id]}` : '待录入' }} {{ productById(line.productId)?.unit }}</em>
          </div>
          <label>实盘数量 <em>{{ productById(line.productId)?.unit }}</em></label>
          <div class="pda-qty-entry"><input v-model.number="countedQtys[line.id]" type="number" min="0" placeholder="输入实盘数量" /><span>{{ productById(line.productId)?.unit }}</span></div>
          <div class="pda-quick-qty"><button @click="adjustQty(line, -10)">− 10</button><button @click="adjustQty(line, -1)">− 1</button><button @click="adjustQty(line, 1)">+ 1</button><button @click="adjustQty(line, 10)">+ 10</button></div>
        </section>
        <div v-if="orderLines.length > linePageSize" class="pda-line-pager">
          <button :disabled="linePage <= 1" aria-label="上一页商品行" @click="linePage--"><ChevronLeft :size="16" />上一页</button>
          <span>第 {{ linePage }} / {{ linePages }} 页 · 每页 {{ linePageSize }} 行</span>
          <button :disabled="linePage >= linePages" aria-label="下一页商品行" @click="linePage++">下一页<ChevronRight :size="16" /></button>
        </div>
        <div class="pda-input-note"><Info :size="15" /><span>提交后只记录盘点结果，库存不变。回到 PC“盘点管理”复核通过后才会生成盘盈/盘亏调整流水。</span></div>
        <button class="pda-primary-btn large sticky-action" :disabled="filledCount !== orderLines.length" @click="submit"><ArrowRight :size="19" />{{ orderLines.length > 1 ? `提交 ${orderLines.length} 行实盘数量` : '提交实盘数量' }}</button>
      </template>
    </template>
  </div>
</template>
