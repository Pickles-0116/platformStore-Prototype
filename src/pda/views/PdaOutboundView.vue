<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Info,
  PackageCheck,
  ScanBarcode,
  Search,
  TriangleAlert,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  inventoryAvailable,
  pdaConfirmOutbound,
  platform,
  productById,
  warehouseById,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const scanned = ref(false)
const actualQtys = reactive({})
const lineQuery = ref('')
const linePage = ref(1)
const linePageSize = 8
const scanInput = ref('')
const packages = ref(1)
const handoverType = ref('内部交接')
const pickVerified = ref(false)

const orders = computed(() => platform.outboundOrders.filter((o) => o.status === '待拣货' && !String(o.fulfillment || '').startsWith('smart')))
const selected = computed(() => platform.outboundOrders.find((o) => o.id === selectedId.value))
const lineStates = computed(() =>
  (selected.value?.lines || []).map((line) => {
    const remainingRequest = Number(line.requestedQty || 0) - Number(line.pickedQty || 0)
    const actual = Number(actualQtys[line.id] || 0)
    const available = inventoryAvailable(line.productId, selected.value.warehouseId)
    return {
      line,
      remainingRequest,
      actual,
      available,
      over: Math.max(0, actual - remainingRequest),
      exceedsStock: actual > available,
      exceedsPolicy: actual > remainingRequest && !selected.value.allowOverIssue,
    }
  }),
)
const totalActual = computed(() => lineStates.value.reduce((sum, item) => sum + item.actual, 0))
const totalOver = computed(() => lineStates.value.reduce((sum, item) => sum + item.over, 0))
const hasError = computed(() => lineStates.value.some((item) => item.exceedsStock || item.exceedsPolicy || !Number.isFinite(item.actual) || item.actual < 0))
const filteredLineStates = computed(() => {
  const keyword = lineQuery.value.trim().toLowerCase()
  if (!keyword) return lineStates.value
  return lineStates.value.filter((state) => {
    const product = productById(state.line.productId)
    return `${state.line.lineNo || ''} ${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${state.line.batch || ''}`.toLowerCase().includes(keyword)
  })
})
const linePages = computed(() => Math.max(1, Math.ceil(filteredLineStates.value.length / linePageSize)))
const pagedLineStates = computed(() => {
  const start = (linePage.value - 1) * linePageSize
  return filteredLineStates.value.slice(start, start + linePageSize)
})
const lineFrom = computed(() => (filteredLineStates.value.length ? (linePage.value - 1) * linePageSize + 1 : 0))
const lineTo = computed(() => Math.min(linePage.value * linePageSize, filteredLineStates.value.length))
watch(lineQuery, () => {
  linePage.value = 1
})
watch(linePages, (total) => {
  if (linePage.value > total) linePage.value = total
})

function pick(order) {
  selectedId.value = order.id
  scanned.value = false
  lineQuery.value = ''
  linePage.value = 1
  scanInput.value = ''
  packages.value = 1
  handoverType.value = '内部交接'
  pickVerified.value = false
  Object.keys(actualQtys).forEach((key) => delete actualQtys[key])
  order.lines.forEach((line) => {
    actualQtys[line.id] = Math.max(0, Number(line.requestedQty || 0) - Number(line.pickedQty || 0))
  })
}

function scan() {
  scanned.value = true
  linePage.value = 1
  pickVerified.value = true
  pda.notify(`已识别 ${selected.value.id} 与 ${selected.value.lines.length} 条商品行`, 'info')
}

function confirmManualScan() {
  if (!scanInput.value.trim()) return pda.notify('请输入或扫描库位码、容器码或商品码', 'warning')
  scanned.value = true
  pickVerified.value = true
  linePage.value = 1
  pda.notify(`编码 ${scanInput.value.trim()} 校验通过，已匹配出库任务 ${selected.value.id}`, 'success')
}

function submit() {
  if (pda.isOffline && pda.isOffline.value) {
    pda.queueOperation('pdaConfirmOutbound', { orderId: selected.value.id, actualQtys: { ...actualQtys }, actor: pda.account.value.displayName, extras: { packages: packages.value, handoverType: handoverType.value, pickVerified: pickVerified.value } }, `出库 ${selected.value.id} · ${selected.value.lines.length} 行`)
    selectedId.value = ''
    return
  }
  const result = pdaConfirmOutbound(selected.value.id, { ...actualQtys }, pda.account.value.displayName, { packages: packages.value, handoverType: handoverType.value, pickVerified: pickVerified.value })
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`出库完成：共 ${selected.value.lines.length} 条商品行、实发合计 ${totalActual.value} 件${result.over ? `；超发 ${result.over} 件已留痕` : ''}`, result.over ? 'warning' : 'success')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>待拣货出库任务</span><small>{{ pda.account.value.displayName }} · 可用库存按仓库实时校验</small></div><span class="pda-count-big">{{ orders.length }}</span></div>
      <div v-if="orders.length" class="pda-work-list">
        <button v-for="order in orders" :key="order.id" class="pda-work-card clickable" @click="pick(order)">
          <span class="pda-task-icon" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><ArrowUpFromLine :size="21" /></span>
          <span class="pda-task-copy"><small>{{ order.id }} · {{ order.type }} · {{ order.lines.length }} 条商品行</small><strong>{{ productById(order.lines[0]?.productId)?.name }}<template v-if="order.lines.length > 1"> · 共 {{ order.lines.length }} 条明细</template></strong><span>{{ order.targetName }} · 申请合计 {{ order.requestedQty }} 件</span><em>{{ warehouseById(order.warehouseId)?.name }} · {{ order.allowOverIssue ? '允许超发留痕' : '不允许超发' }}</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前没有待拣货任务</strong><span>PC 销售发货或直接创建出库订单后会同步到这里。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回待拣货任务</button>
      <section class="pda-order-card">
        <div class="pda-order-top"><span class="pda-order-id">{{ selected.id }}</span><span class="pda-status-chip tone-blue">{{ selected.type }}</span></div>
        <div class="pda-order-material"><span><PackageCheck :size="22" /></span><div><small>{{ selected.lines.length }} 条商品行 · 来源 {{ selected.sourceNo }}</small><strong>{{ productById(selected.lines[0]?.productId)?.name }}<template v-if="selected.lines.length > 1"> · 共 {{ selected.lines.length }} 条明细</template></strong><span>{{ selected.targetName }}</span></div></div>
        <div class="pda-order-meta"><div><small>申请合计</small><strong>{{ selected.requestedQty }} 件</strong></div><div><small>本次实发</small><strong>{{ totalActual }} 件</strong></div><div><small>超发策略</small><strong>{{ selected.allowOverIssue ? '允许留痕' : '不允许' }}</strong></div></div>
      </section>

      <section v-if="!scanned" class="pda-scan-stage"><div class="pda-scan-frame"><ScanBarcode :size="38" /><strong>扫描库位码、容器码或商品标签</strong><span>识别出库任务与 {{ selected.lines.length }} 条商品行</span></div><div class="pda-manual-scan"><input v-model="scanInput" type="text" placeholder="扫码枪扫描或输入任务码 / 库位码 / 商品码" @keyup.enter="confirmManualScan" /><button @click="confirmManualScan">确认编码</button></div><button class="pda-primary-btn large" @click="scan"><ScanBarcode :size="20" />模拟扫描并核对任务</button></section>
      <template v-else>
        <section class="pda-scan-success"><CheckCircle2 :size="19" /><div><strong>任务与商品明细已核对</strong><span>{{ selected.id }} · {{ warehouseById(selected.warehouseId)?.name }} · {{ selected.lines.length }} 行</span></div></section>
        <div class="pda-line-toolbar">
          <label><Search :size="15" /><input v-model="lineQuery" type="search" placeholder="搜索行号、商品、编码、规格或批次" /></label>
          <span>显示 {{ lineFrom }}–{{ lineTo }} / {{ filteredLineStates.length }} 行</span>
        </div>
        <section v-for="state in pagedLineStates" :key="state.line.id" class="pda-form-card pda-line-card">
          <div class="pda-line-head"><span class="line-no">{{ String(state.line.lineNo || 10).padStart(2, '0') }}</span><div><strong>{{ productById(state.line.productId)?.name }}</strong><small>申请 {{ state.remainingRequest }} · 可用 {{ state.available }} {{ productById(state.line.productId)?.unit }}</small></div><em>{{ state.line.batch || '自动批次' }}</em></div>
          <label>本次实发数量 <em>{{ productById(state.line.productId)?.unit }}</em></label>
          <div class="pda-qty-entry"><input v-model.number="actualQtys[state.line.id]" type="number" min="0" /><span>{{ productById(state.line.productId)?.unit }}</span></div>
          <div class="pda-quick-qty"><button @click="actualQtys[state.line.id] = Math.max(0, Number(actualQtys[state.line.id] || 0) - 10)">− 10</button><button @click="actualQtys[state.line.id] = Math.max(0, Number(actualQtys[state.line.id] || 0) - 1)">− 1</button><button @click="actualQtys[state.line.id] = Number(actualQtys[state.line.id] || 0) + 1">+ 1</button><button @click="actualQtys[state.line.id] = Number(actualQtys[state.line.id] || 0) + 8">+ 8</button></div>
          <div v-if="state.exceedsPolicy" class="pda-input-note danger"><CircleAlert :size="15" /><span>该出库类型不允许超过申请数量 {{ state.remainingRequest }}。</span></div>
          <div v-else-if="state.exceedsStock" class="pda-input-note danger"><CircleAlert :size="15" /><span>实发数量超过可用库存 {{ state.available }}，系统将阻止负库存。</span></div>
          <div v-else-if="state.over > 0" class="pda-input-note warning"><TriangleAlert :size="15" /><span>该行超出申请 {{ state.over }} 件，允许放行但记录超发留痕。</span></div>
        </section>
        <div v-if="lineStates.length > linePageSize" class="pda-line-pager">
          <button :disabled="linePage <= 1" aria-label="上一页商品行" @click="linePage--"><ChevronLeft :size="16" />上一页</button>
          <span>第 {{ linePage }} / {{ linePages }} 页 · 每页 {{ linePageSize }} 行</span>
          <button :disabled="linePage >= linePages" aria-label="下一页商品行" @click="linePage++">下一页<ChevronRight :size="16" /></button>
        </div>
        <section class="pda-form-card pda-pack-card">
          <label>包装、复核与交接</label>
          <div class="pda-exception-fields">
            <label><span>包装件数</span><input v-model.number="packages" type="number" min="1" /></label>
            <label><span>交接方式</span><select v-model="handoverType"><option>内部交接</option><option>客户签收</option><option>承运商交接</option><option>产线领用</option><option>供应商退回</option></select></label>
          </div>
          <label class="pda-verify-check"><input v-model="pickVerified" type="checkbox" /><span>已复核商品、批次、数量和包装，拣货防错通过</span></label>
        </section>
        <div class="pda-input-note"><Info :size="15" /><span>各行独立校验库存并扣减；{{ totalOver > 0 ? `当前合计超发 ${totalOver} 件，将写入流水。` : '当前各行数量在允许范围内。' }}</span></div>
        <button class="pda-primary-btn large sticky-action" :disabled="hasError || totalActual <= 0" @click="submit"><ArrowUpFromLine :size="20" />确认扫码出库<ArrowRight :size="18" /></button>
      </template>
    </template>
  </div>
</template>
