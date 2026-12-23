<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  MapPin,
  PackageCheck,
  Route,
  ScanBarcode,
  Search,
} from 'lucide-vue-next'
import {
  locationById,
  pdaCompleteTransfer,
  platform,
  productById,
  warehouseById,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const scanned = ref(false)
const lineQuery = ref('')
const linePage = ref(1)
const linePageSize = 8
const orders = computed(() => platform.transferOrders.filter((o) => o.status === '待执行' && o.fulfillment !== 'smart'))
const selected = computed(() => platform.transferOrders.find((o) => o.id === selectedId.value))
const orderLines = computed(() => {
  if (!selected.value) return []
  if (selected.value.lines?.length) return selected.value.lines
  return [{ id: `${selected.value.id}-line-1`, lineNo: 10, productId: selected.value.productId, batch: selected.value.batch, qty: selected.value.qty, unit: selected.value.unit }]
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
watch(lineQuery, () => {
  linePage.value = 1
})

function pick(order) {
  selectedId.value = order.id
  scanned.value = false
  lineQuery.value = ''
  linePage.value = 1
}

function submit() {
  const result = pdaCompleteTransfer(selected.value.id, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  const from = locationById(selected.value.fromLocationId)?.code
  const to = locationById(selected.value.toLocationId)?.code
  pda.notify(`${selected.value.id} 调拨完成：${from} → ${to}，库存位置已更新`, 'success')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>待执行调拨任务</span><small>库内移位与仓间调拨均在此扫码确认</small></div><span class="pda-count-big">{{ orders.length }}</span></div>
      <div v-if="orders.length" class="pda-work-list">
        <button v-for="order in orders" :key="order.id" class="pda-work-card clickable" @click="pick(order)">
          <span class="pda-task-icon tone-amber"><Route :size="21" /></span>
          <span class="pda-task-copy"><small>{{ order.id }} · 调拨订单</small><strong>{{ productById(order.productId)?.name }}</strong><span>{{ locationById(order.fromLocationId)?.code }} → {{ locationById(order.toLocationId)?.code }}</span><em>{{ order.qty }} {{ order.unit }} · 批次 {{ order.batch }}</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前没有待执行调拨</strong><span>PC 创建调拨订单后会生成 PDA 调拨任务。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回调拨任务</button>
      <section class="pda-order-card">
        <div class="pda-order-top"><span class="pda-order-id">{{ selected.id }}</span><span class="pda-status-chip tone-amber">待执行</span></div>
        <div class="pda-order-material"><span><PackageCheck :size="22" /></span><div><small>{{ orderLines.length > 1 ? `${orderLines.length} 条调拨商品行` : productById(selected.productId)?.code }}</small><strong>{{ orderLines.length > 1 ? `${productById(orderLines[0]?.productId)?.name} 等 ${new Set(orderLines.map((line) => line.productId)).size} 种商品` : productById(selected.productId)?.name }}</strong><span>{{ orderLines.length > 1 ? `多批次 · 合计 ${selected.qty} ${selected.unit}` : `批次 ${selected.batch} · ${selected.qty} ${selected.unit}` }}</span></div></div>
      </section>
      <section class="pda-transfer-route">
        <div><span class="tone-amber"><MapPin :size="20" /></span><small>调出位置</small><strong>{{ warehouseById(selected.fromWarehouseId)?.name }} · {{ locationById(selected.fromLocationId)?.code }}</strong></div>
        <ArrowDown :size="20" />
        <div><span class="tone-teal"><MapPin :size="20" /></span><small>调入位置</small><strong>{{ warehouseById(selected.toWarehouseId)?.name }} · {{ locationById(selected.toLocationId)?.code }}</strong></div>
      </section>
      <section v-if="!scanned" class="pda-scan-stage"><div class="pda-scan-frame"><ScanBarcode :size="38" /><strong>扫描调出库位、容器与商品</strong><span>再扫描目标库位确认调入</span></div><button class="pda-primary-btn large" @click="scanned = true"><ScanBarcode :size="20" />模拟扫描调出与调入位置</button></section>
      <template v-else>
        <section class="pda-scan-success"><CheckCircle2 :size="19" /><div><strong>调出与调入位置核对通过</strong><span>{{ locationById(selected.fromLocationId)?.code }} → {{ locationById(selected.toLocationId)?.code }} · {{ selected.qty }} {{ selected.unit }}</span></div></section>
        <section v-if="orderLines.length > 1" class="pda-form-card">
          <label>调拨商品明细 <em>{{ filteredOrderLines.length }} / {{ orderLines.length }} 行</em></label>
          <div class="pda-line-toolbar compact">
            <label><Search :size="15" /><input v-model="lineQuery" type="search" placeholder="搜索行号、商品、编码、规格或批次" /></label>
          </div>
          <div class="pda-putaway-lines pda-transfer-lines">
            <div v-for="line in pagedOrderLines" :key="line.id">
              <span class="line-no">{{ String(line.lineNo || 10).padStart(2, '0') }}</span>
              <div><strong>{{ productById(line.productId)?.name }}</strong><small>{{ productById(line.productId)?.code }} · 批次 {{ line.batch }}</small></div>
              <em>{{ line.qty }} {{ line.unit || '件' }}</em>
            </div>
            <div v-if="!pagedOrderLines.length" class="pda-line-empty">没有匹配的调拨商品行</div>
          </div>
          <div v-if="orderLines.length > linePageSize" class="pda-line-pager">
            <button :disabled="linePage <= 1" aria-label="上一页商品行" @click="linePage--"><ChevronLeft :size="16" />上一页</button>
            <span>第 {{ linePage }} / {{ linePages }} 页 · {{ lineFrom }}–{{ lineTo }}</span>
            <button :disabled="linePage >= linePages" aria-label="下一页商品行" @click="linePage++">下一页<ChevronRight :size="16" /></button>
          </div>
        </section>
        <div class="pda-input-note transfer-note"><Info :size="16" /><span>本次为同仓库内移位，确认后源库位减少、目标库位增加，并生成调拨流水。</span></div>
        <button class="pda-primary-btn large sticky-action" @click="submit"><Route :size="20" />确认调拨并更新库位<ArrowRight :size="18" /></button>
      </template>
    </template>
  </div>
</template>
