<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  Info,
  MapPin,
  PackageCheck,
  ScanBarcode,
  Search,
  TriangleAlert,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  areaById,
  pdaCompletePutaway,
  pdaReceiveInbound,
  pdaSubmitQc,
  platform,
  productById,
  warehouseById,
} from '../../shared/platformStore'

const props = defineProps({ view: { type: String, default: 'inbound' } })
const pda = inject('pda')
const selectedId = ref('')
const scanned = ref(false)
const receiveQtys = reactive({})
const failQtys = reactive({})
const damageQtys = reactive({})
const receiveReasons = reactive({})
const qcReasons = reactive({})
const selectedLocationId = ref('')
const lineQuery = ref('')
const linePage = ref(1)
const linePageSize = 8
const scanInput = ref('')

const stageConfig = computed(() => ({
  inbound: { title: '待收货任务', empty: '当前没有待收货任务', action: '确认收货', icon: ScanBarcode },
  qc: { title: '待质检任务', empty: '当前没有待质检任务', action: '提交质检结果', icon: ClipboardCheck },
  putaway: { title: '待上架任务', empty: '当前没有待上架任务', action: '确认上架', icon: PackageCheck },
})[props.view])

function linePending(line) {
  if (props.view === 'inbound') return Number(line.plannedQty || 0) - Number(line.receivedQty || 0)
  if (props.view === 'qc') return line.qcRequired ? Math.max(0, Number(line.receivedQty || 0) - Number(line.passedQty || 0) - Number(line.rejectedQty || 0)) : 0
  return Math.max(0, Number(line.passedQty || 0) - Number(line.placedQty || 0))
}

const orders = computed(() => {
  if (props.view === 'inbound') return platform.inboundOrders.filter((o) => ['待收货', '部分收货', '在途待收货'].includes(o.status))
  if (props.view === 'qc') return platform.inboundOrders.filter((o) => o.status === '待质检')
  return platform.inboundOrders.filter((o) => o.status === '待上架')
})

const selected = computed(() => platform.inboundOrders.find((o) => o.id === selectedId.value))
const pendingQty = computed(() => selected.value?.lines.reduce((sum, line) => sum + linePending(line), 0) || 0)
const qcLines = computed(() => selected.value?.lines.filter((line) => linePending(line) > 0) || [])
const putawayLines = computed(() => selected.value?.lines.filter((line) => linePending(line) > 0) || [])
const stageLines = computed(() => {
  if (!selected.value) return []
  if (props.view === 'qc') return qcLines.value
  if (props.view === 'putaway') return putawayLines.value
  return selected.value.lines
})
const filteredStageLines = computed(() => {
  const keyword = lineQuery.value.trim().toLowerCase()
  if (!keyword) return stageLines.value
  return stageLines.value.filter((line) => {
    const product = productById(line.productId)
    return `${line.lineNo || ''} ${product?.code || ''} ${product?.name || ''} ${product?.spec || ''} ${line.batch || ''}`.toLowerCase().includes(keyword)
  })
})
const stageLinePages = computed(() => Math.max(1, Math.ceil(filteredStageLines.value.length / linePageSize)))
const pagedStageLines = computed(() => {
  const start = (linePage.value - 1) * linePageSize
  return filteredStageLines.value.slice(start, start + linePageSize)
})
const stageLineFrom = computed(() => (filteredStageLines.value.length ? (linePage.value - 1) * linePageSize + 1 : 0))
const stageLineTo = computed(() => Math.min(linePage.value * linePageSize, filteredStageLines.value.length))
watch(lineQuery, () => {
  linePage.value = 1
})
watch(stageLinePages, (total) => {
  if (linePage.value > total) linePage.value = total
})
const passedQty = computed(() => qcLines.value.reduce((sum, line) => sum + Math.max(0, linePending(line) - (Number(failQtys[line.id]) || 0)), 0))
const failedQty = computed(() => qcLines.value.reduce((sum, line) => sum + Math.min(linePending(line), Math.max(0, Number(failQtys[line.id]) || 0)), 0))

const locationOptions = computed(() => {
  if (!selected.value) return []
  return platform.locations.filter((loc) => {
    const area = areaById(loc.areaId)
    return area?.warehouseId === selected.value.warehouseId && loc.status === '启用'
  })
})

function pick(order) {
  selectedId.value = order.id
  scanned.value = props.view !== 'inbound'
  lineQuery.value = ''
  linePage.value = 1
  Object.keys(receiveQtys).forEach((key) => delete receiveQtys[key])
  Object.keys(failQtys).forEach((key) => delete failQtys[key])
  Object.keys(damageQtys).forEach((key) => delete damageQtys[key])
  Object.keys(receiveReasons).forEach((key) => delete receiveReasons[key])
  Object.keys(qcReasons).forEach((key) => delete qcReasons[key])
  order.lines.forEach((line) => {
    receiveQtys[line.id] = linePending(line)
    failQtys[line.id] = 0
    damageQtys[line.id] = 0
    receiveReasons[line.id] = ''
    qcReasons[line.id] = ''
  })
  scanInput.value = ''
  if (props.view === 'putaway') {
    const preferred =
      order.warehouseId === 'wh2'
        ? 'lFG01'
        : order.productId === 'p1'
          ? 'lA03'
          : order.productId === 'p2'
            ? 'lA01'
            : order.productId === 'p3'
              ? 'lB03'
              : locationOptions.value[0]?.id
    selectedLocationId.value = locationOptions.value.some((loc) => loc.id === preferred) ? preferred : locationOptions.value[0]?.id || ''
  }
}

function simulateScan() {
  scanned.value = true
  linePage.value = 1
  pda.notify(`扫描成功：${selected.value.sourceNo || selected.value.id} · ${selected.value.lines.length} 条商品行`, 'info')
}

function confirmManualScan() {
  if (!scanInput.value.trim()) return pda.notify('请输入或扫描单据码、商品码或容器码', 'warning')
  scanned.value = true
  linePage.value = 1
  pda.notify(`编码 ${scanInput.value.trim()} 校验通过，已匹配 ${selected.value.id}`, 'success')
}

function orderSummary(order) {
  if (props.view === 'inbound') return `${order.lines.length} 行 · 待收 ${order.lines.reduce((sum, line) => sum + Math.max(0, line.plannedQty - line.receivedQty), 0)} / 计划 ${order.plannedQty}`
  if (props.view === 'qc') return `${order.lines.filter((line) => line.qcRequired).length} 行待检 · 待检数量 ${order.lines.reduce((sum, line) => sum + Math.max(0, line.receivedQty - line.passedQty - line.rejectedQty), 0)}`
  return `${order.lines.filter((line) => line.passedQty > line.placedQty).length} 行待上架 · 待上架 ${order.lines.reduce((sum, line) => sum + Math.max(0, line.passedQty - line.placedQty), 0)}`
}

function submit() {
  const order = selected.value
  let result
  if (props.view === 'inbound') {
    if (!scanned.value) return pda.notify('请先扫描标签或容器码', 'warning')
    if (pda.isOffline && pda.isOffline.value) {
      pda.queueOperation('pdaReceiveInbound', { orderId: order.id, qtyInput: { ...receiveQtys }, actor: pda.account.value.displayName, extras: { damageQtys: { ...damageQtys }, reasons: { ...receiveReasons } } }, `收货 ${order.id} · ${order.lines.length} 行`)
      selectedId.value = ''
      return
    }
    result = pdaReceiveInbound(order.id, { ...receiveQtys }, pda.account.value.displayName, { damageQtys: { ...damageQtys }, reasons: { ...receiveReasons } })
    if (result.ok) pda.notify(`${order.id} 实收 ${result.total} 件已登记，${order.status === '部分收货' ? '订单部分收货' : order.qcRequired ? '进入待质检' : '进入待上架'}`, 'success')
  } else if (props.view === 'qc') {
    const payload = {}
    for (const line of qcLines.value) {
      const fail = Math.min(linePending(line), Math.max(0, Number(failQtys[line.id]) || 0))
      payload[line.id] = { fail, pass: linePending(line) - fail }
    }
    if (pda.isOffline && pda.isOffline.value) {
      pda.queueOperation('pdaSubmitQc', { orderId: order.id, passInput: payload, failInput: 0, actor: pda.account.value.displayName, extras: { reasons: { ...qcReasons } } }, `质检 ${order.id} · ${qcLines.value.length} 行`)
      selectedId.value = ''
      return
    }
    result = pdaSubmitQc(order.id, payload, 0, pda.account.value.displayName, { reasons: { ...qcReasons } })
    if (result.ok) pda.notify(`质检完成：合格 ${result.totalPass}，不合格 ${result.totalFail}；合格品进入待上架`, result.totalFail > 0 ? 'warning' : 'success')
  } else {
    if (!selectedLocationId.value) return pda.notify('请选择目标库位', 'warning')
    if (pda.isOffline && pda.isOffline.value) {
      pda.queueOperation('pdaCompletePutaway', { orderId: order.id, locationId: selectedLocationId.value, actor: pda.account.value.displayName }, `上架 ${order.id} · ${putawayLines.value.length} 行`)
      selectedId.value = ''
      return
    }
    result = pdaCompletePutaway(order.id, selectedLocationId.value, pda.account.value.displayName)
    if (result.ok) pda.notify(`上架完成，${putawayLines.value.length} 条商品行、合计 ${result.qty} 件已进入库存台账`, 'success')
  }
  if (!result?.ok) return pda.notify(result?.message || '操作失败', 'danger')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>{{ stageConfig.title }}</span><small>{{ pda.isSmart.value ? '智能仓作业员' : '手工仓作业员' }} · {{ pda.account.value.displayName }}</small></div><span class="pda-count-big">{{ orders.length }}</span></div>
      <div v-if="orders.length" class="pda-work-list">
        <button v-for="order in orders" :key="order.id" class="pda-work-card clickable" @click="pick(order)">
          <span class="pda-task-icon" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><component :is="stageConfig.icon" :size="21" /></span>
          <span class="pda-task-copy"><small>{{ order.id }} · {{ order.type }} · {{ order.lines.length }} 条商品行</small><strong>{{ productById(order.lines[0]?.productId)?.name }}<template v-if="order.lines.length > 1"> · 共 {{ order.lines.length }} 条明细</template></strong><span>{{ orderSummary(order) }}</span><em>{{ warehouseById(order.warehouseId)?.name }} · {{ order.customerName || order.sourceNo }}</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>{{ stageConfig.empty }}</strong><span>PC 端订单进入对应状态后会自动同步到这里。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回{{ stageConfig.title }}</button>
      <section class="pda-order-card">
        <div class="pda-order-top"><span class="pda-order-id">{{ selected.id }}</span><span class="pda-status-chip" :class="`tone-${ORDER_STATUS_TONE[selected.status] || 'neutral'}`">{{ selected.status }}</span></div>
        <div class="pda-order-material"><span><PackageCheck :size="22" /></span><div><small>{{ selected.type }} · {{ selected.lines.length }} 条商品行</small><strong>{{ productById(selected.lines[0]?.productId)?.name }}<template v-if="selected.lines.length > 1"> · 共 {{ selected.lines.length }} 条明细</template></strong><span>来源 {{ selected.sourceNo }} · 制单 {{ selected.createdBy || '系统' }}</span></div></div>
        <div class="pda-order-meta"><div><small>仓库</small><strong>{{ warehouseById(selected.warehouseId)?.name }}</strong></div><div><small>{{ view === 'inbound' ? '计划数量' : view === 'qc' ? '待检数量' : '待上架数量' }}</small><strong>{{ pendingQty }} 件</strong></div><div><small>整单质检</small><strong>{{ selected.lines.some((l) => l.qcRequired) ? '含需检行' : '免检' }}</strong></div></div>
      </section>

      <template v-if="view === 'inbound'">
        <section v-if="!scanned" class="pda-scan-stage"><div class="pda-scan-frame"><ScanBarcode :size="38" /><strong>扫描商品标签或容器码</strong><span>识别来源单据与 {{ selected.lines.length }} 条商品行</span></div><div class="pda-manual-scan"><input v-model="scanInput" type="text" placeholder="扫码枪扫描或输入单据码 / 商品码 / 容器码" @keyup.enter="confirmManualScan" /><button @click="confirmManualScan">确认编码</button></div><button class="pda-primary-btn large" @click="simulateScan"><ScanBarcode :size="20" />模拟扫描 {{ selected.sourceNo || selected.id }}</button></section>
        <template v-else>
          <section class="pda-scan-success"><CheckCircle2 :size="19" /><div><strong>标签识别成功</strong><span>{{ selected.id }} · {{ selected.lines.length }} 条商品行，可逐行确认实收数量</span></div></section>
          <div class="pda-line-toolbar">
            <label><Search :size="15" /><input v-model="lineQuery" type="search" placeholder="搜索行号、商品、编码、规格或批次" /></label>
            <span>显示 {{ stageLineFrom }}–{{ stageLineTo }} / {{ filteredStageLines.length }} 行</span>
          </div>
          <section v-for="line in pagedStageLines" :key="line.id" class="pda-form-card pda-line-card">
            <div class="pda-line-head"><span class="line-no">{{ String(line.lineNo || 10).padStart(2, '0') }}</span><div><strong>{{ productById(line.productId)?.name }}</strong><small>{{ productById(line.productId)?.code }} · 批次 {{ line.batch }}</small></div><em>待收 {{ linePending(line) }} {{ productById(line.productId)?.unit }}</em></div>
            <label>本次实收数量 <em>{{ productById(line.productId)?.unit }}</em></label>
            <div class="pda-qty-entry"><input v-model.number="receiveQtys[line.id]" type="number" min="0" :max="linePending(line)" /><span>{{ productById(line.productId)?.unit }}</span></div>
            <div class="pda-quick-qty"><button @click="receiveQtys[line.id] = Math.max(0, Number(receiveQtys[line.id] || 0) - 10)">− 10</button><button @click="receiveQtys[line.id] = Math.max(0, Number(receiveQtys[line.id] || 0) - 1)">− 1</button><button @click="receiveQtys[line.id] = Math.min(linePending(line), Number(receiveQtys[line.id] || 0) + 1)">+ 1</button><button @click="receiveQtys[line.id] = Math.min(linePending(line), Number(receiveQtys[line.id] || 0) + 10)">+ 10</button></div>
            <div class="pda-exception-fields"><label><span>到货异常数量</span><input v-model.number="damageQtys[line.id]" type="number" min="0" :max="receiveQtys[line.id]" /></label><label><span>异常 / 差异原因</span><select v-model="receiveReasons[line.id]"><option value="">无异常</option><option>短装少到</option><option>溢装多到</option><option>包装破损</option><option>错发商品</option><option>标签不符</option><option>外观损伤</option><option>其他异常</option></select></label></div>
          </section>
          <div class="pda-input-note"><Info :size="15" /><span>各行实收数量可独立填写；全部到齐后进入质检/上架，部分到货则订单保持部分收货。</span></div>
        </template>
      </template>

      <template v-else-if="view === 'qc'">
        <section class="pda-qc-summary"><div class="pass"><span><CheckCircle2 :size="20" /></span><small>本次合格</small><strong>{{ passedQty }}</strong></div><div class="fail"><span><TriangleAlert :size="20" /></span><small>本次不合格</small><strong>{{ failedQty }}</strong></div></section>
        <div class="pda-line-toolbar">
          <label><Search :size="15" /><input v-model="lineQuery" type="search" placeholder="搜索待检商品、编码、规格或批次" /></label>
          <span>显示 {{ stageLineFrom }}–{{ stageLineTo }} / {{ filteredStageLines.length }} 行</span>
        </div>
        <section v-for="line in pagedStageLines" :key="line.id" class="pda-form-card pda-line-card">
          <div class="pda-line-head"><span class="line-no">{{ String(line.lineNo || 10).padStart(2, '0') }}</span><div><strong>{{ productById(line.productId)?.name }}</strong><small>批次 {{ line.batch }} · 待检 {{ linePending(line) }} · 合格 {{ linePending(line) - Math.min(linePending(line), Math.max(0, Number(failQtys[line.id]) || 0)) }}</small></div><em>{{ line.qcRequired ? '需质检' : '免检' }}</em></div>
          <label>不合格数量 <em>{{ productById(line.productId)?.unit }}</em></label>
          <div class="pda-stepper-row"><button @click="failQtys[line.id] = Math.max(0, Number(failQtys[line.id] || 0) - 1)">−</button><input v-model.number="failQtys[line.id]" type="number" min="0" :max="linePending(line)" /><button @click="failQtys[line.id] = Math.min(linePending(line), Number(failQtys[line.id] || 0) + 1)">+</button></div>
          <div v-if="Number(failQtys[line.id]) > 0" class="pda-exception-fields single"><label><span>不合格原因 / 处置</span><select v-model="qcReasons[line.id]"><option value="">请选择缺陷原因</option><option>尺寸超差</option><option>外观损伤</option><option>材质 / 性能不合格</option><option>包装破损</option><option>批次不符</option><option>其他不合格</option></select></label><small>不合格品将进入隔离，不计入可用库存。</small></div>
        </section>
        <div class="pda-input-note warning"><CircleAlert :size="15" /><span>每行不合格数量不超过待检数量；不合格品隔离，不进入可用库存。</span></div>
      </template>

      <template v-else>
        <div class="pda-line-toolbar">
          <label><Search :size="15" /><input v-model="lineQuery" type="search" placeholder="搜索待上架商品、编码、规格或批次" /></label>
          <span>显示 {{ stageLineFrom }}–{{ stageLineTo }} / {{ filteredStageLines.length }} 行</span>
        </div>
        <section class="pda-form-card">
          <label>待上架商品行</label>
          <div class="pda-putaway-lines"><div v-for="line in pagedStageLines" :key="line.id"><span class="line-no">{{ String(line.lineNo || 10).padStart(2, '0') }}</span><div><strong>{{ productById(line.productId)?.name }}</strong><small>批次 {{ line.batch }}</small></div><em>{{ linePending(line) }} {{ productById(line.productId)?.unit }}</em></div><div v-if="!pagedStageLines.length" class="pda-line-empty">没有匹配的商品行</div></div>
        </section>
        <section class="pda-form-card"><label>选择目标库位</label><div class="pda-choice-list"><button v-for="loc in locationOptions" :key="loc.id" :class="{ active: selectedLocationId === loc.id }" @click="selectedLocationId = loc.id"><span><MapPin :size="18" /></span><div><strong>{{ loc.code }}</strong><small>{{ areaById(loc.areaId)?.name }} · {{ loc.type }} · 容量 {{ loc.capacity }}</small></div><CheckCircle2 v-if="selectedLocationId === loc.id" :size="18" /></button></div><div class="pda-input-note"><Info :size="15" /><span>同一入库单的多条商品行将分别写入库存台账，每行独立记录商品、批次和数量。</span></div></section>
      </template>

      <div v-if="(view !== 'inbound' || scanned) && stageLines.length > linePageSize" class="pda-line-pager">
        <button :disabled="linePage <= 1" aria-label="上一页商品行" @click="linePage--"><ChevronLeft :size="16" />上一页</button>
        <span>第 {{ linePage }} / {{ stageLinePages }} 页 · 每页 {{ linePageSize }} 行</span>
        <button :disabled="linePage >= stageLinePages" aria-label="下一页商品行" @click="linePage++">下一页<ChevronRight :size="16" /></button>
      </div>

      <button class="pda-primary-btn large sticky-action" :disabled="view === 'inbound' && !scanned" @click="submit"><component :is="stageConfig.icon" :size="20" />{{ stageConfig.action }}<ArrowRight :size="18" /></button>
    </template>
  </div>
</template>
