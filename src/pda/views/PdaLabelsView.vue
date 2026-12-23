<script setup>
import { computed, inject, nextTick, reactive, ref } from 'vue'
import { Barcode, CheckCircle2, Printer, Search } from 'lucide-vue-next'
import { createOpeningInventoryLabel, createReplacementBarcode, platform, productById, reprintBarcodeRecords } from '../../shared/platformStore'

const pda = inject('pda')
const mode = ref('reprint')
const query = ref('')
const selected = ref([])
const printRecords = ref([])
const replacement = reactive({ productId: 'p1', batch: 'L260907-A', qty: 1, oldCode: '', reason: '原标签破损、模糊或不可识别' })
const opening = reactive({ productId: 'p1', batch: 'OPEN-260907-A', qty: 1, locationId: 'lA02', containerId: '', reason: '系统上线前已存在的无码老货', confirmed: false })
const validRecords = computed(() => (platform.barcodeRecords || []).filter((record) => record.status === '有效'))
const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return validRecords.value.filter((record) => {
    const product = productById(record.productId)
    return !keyword || `${record.code} ${record.orderId} ${record.batch} ${product?.code || ''} ${product?.name || ''}`.toLowerCase().includes(keyword)
  })
})
const targets = computed(() => validRecords.value.filter((record) => selected.value.includes(record.id)))
const locationOptions = computed(() => platform.locations.map((loc) => ({ id: loc.id, label: `${loc.code} · ${loc.type}`, warehouse: platform.areas.find((area) => area.id === loc.areaId)?.warehouseId })))
const freeContainers = computed(() => platform.containers.filter((container) => container.status === '空闲'))
function toggle(id) {
  selected.value = selected.value.includes(id) ? selected.value.filter((item) => item !== id) : [...selected.value, id]
}
async function printNow(records) {
  printRecords.value = records
  await nextTick()
  window.print()
}
async function reprint() {
  if (!targets.value.length) return pda.notify('请先勾选要补打的条码', 'warning')
  const result = reprintBarcodeRecords(targets.value.map((record) => record.id), pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`已补打 ${result.records.length} 张条码，打印次数已更新`, 'success')
  await printNow(result.records)
  selected.value = []
}
async function submitReplacement() {
  const result = createReplacementBarcode({ ...replacement }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`残码补标成功：${result.record.code}，库存数量不变`, 'success')
  await printNow([result.record])
  mode.value = 'reprint'
  query.value = result.record.batch
}
async function submitOpening() {
  if (!opening.confirmed) return pda.notify('期初建标会新增库存，请先核对实物并勾选确认', 'warning')
  const result = createOpeningInventoryLabel({ ...opening, containerId: opening.containerId || '' }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`期初建账并建标成功：${result.record.code}，库存流水 ${result.ledgerId}`, 'success')
  await printNow([result.record])
  opening.confirmed = false
  mode.value = 'reprint'
  query.value = result.record.batch
}
</script>

<template>
  <div class="pda-work pda-label-page">
    <div class="pda-work-title"><div><span>标签管理</span><small>已有码补打 / 残码补标 / 无码期初建标</small></div><span class="pda-count-big">{{ validRecords.length }}</span></div>
    <div class="pda-mode-tabs">
      <button :class="{ active: mode === 'reprint' }" @click="mode = 'reprint'">已有码补打</button>
      <button :class="{ active: mode === 'replacement' }" @click="mode = 'replacement'">残码补标</button>
      <button :class="{ active: mode === 'opening' }" @click="mode = 'opening'">无码期初建标</button>
    </div>

    <template v-if="mode === 'reprint'">
      <label class="pda-line-toolbar"><span class="pda-field-search"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索条码号、来源单号、商品或批次" /></span></label>
      <div class="pda-label-list">
        <button v-for="record in filtered.slice(0, 60)" :key="record.id" class="pda-label-row" :class="{ selected: selected.includes(record.id) }" @click="toggle(record.id)">
          <span class="pda-label-check"><CheckCircle2 v-if="selected.includes(record.id)" :size="18" /><span v-else></span></span>
          <span class="pda-label-copy"><small>{{ record.directionLabel }} · {{ record.orderId }} · 已打印 {{ record.printCount }} 次</small><strong>{{ productById(record.productId)?.name }}</strong><em>{{ record.code }}</em><span>批次 {{ record.batch }} · 第 {{ record.sequence }} / {{ record.totalInLine }} 张</span></span>
          <Barcode :size="19" />
        </button>
        <div v-if="!filtered.length" class="pda-empty"><Search :size="28" /><strong>没有匹配的可补打条码</strong><span>原标签已损坏、不可识别时，请使用“残码补标”或“无码期初建标”。</span></div>
      </div>
      <button class="pda-primary-btn large sticky-action" :disabled="!targets.length" @click="reprint"><Printer :size="19" />补打所选 {{ targets.length }} 张条码</button>
    </template>

    <template v-else-if="mode === 'replacement'">
      <section class="pda-form-card pda-smart-form">
        <div class="pda-input-note"><Barcode :size="15" /><span>原标签破损或码已花，但系统中已有库存记录：按实物物料和批次重新建码。只补标签，不增加库存。</span></div>
        <label><span>实际物料</span><select v-model="replacement.productId"><option v-for="product in platform.products.slice(0, 32)" :key="product.id" :value="product.id">{{ product.code }} · {{ product.name }}</option></select></label>
        <div class="pda-smart-form-pair"><label><span>批次</span><input v-model="replacement.batch" /></label><label><span>实物数量</span><input v-model.number="replacement.qty" type="number" min="1" /></label></div>
        <label><span>原条码（还可辨认时输入，可留空）</span><input v-model="replacement.oldCode" placeholder="原码完全看不清时不用填写" /></label>
        <label><span>补标原因</span><input v-model="replacement.reason" /></label>
        <div class="pda-input-note warning"><span>系统会先核对同物料、同批次的现有库存；找不到库存会阻止补标并提示走期初建账，避免用补标偷偷加库存。</span></div>
        <button class="pda-primary-btn large" @click="submitReplacement"><Printer :size="19" />生成新码并打印补标</button>
      </section>
    </template>

    <template v-else>
      <section class="pda-form-card pda-smart-form">
        <div class="pda-input-note warning"><Barcode :size="15" /><span>系统刚上线、老货没有单据也没有任何条码：清点实物后做期初建账，同时生成新标签和库存流水。</span></div>
        <label><span>实际物料</span><select v-model="opening.productId"><option v-for="product in platform.products.slice(0, 32)" :key="product.id" :value="product.id">{{ product.code }} · {{ product.name }}</option></select></label>
        <div class="pda-smart-form-pair"><label><span>批次/标识</span><input v-model="opening.batch" /></label><label><span>期初实物数量</span><input v-model.number="opening.qty" type="number" min="1" /></label></div>
        <label><span>实际存放库位</span><select v-model="opening.locationId"><option v-for="loc in locationOptions" :key="loc.id" :value="loc.id">{{ loc.label }}</option></select></label>
        <label><span>周转容器（可留空）</span><select v-model="opening.containerId"><option value="">不使用容器</option><option v-for="container in freeContainers" :key="container.id" :value="container.id">{{ container.code }}</option></select></label>
        <label><span>来源/原因</span><input v-model="opening.reason" /></label>
        <label class="pda-confirm-check"><input v-model="opening.confirmed" type="checkbox" /><span>已现场清点实物，确认按此数量建立期初库存并生成标签</span></label>
        <button class="pda-primary-btn large" @click="submitOpening"><Printer :size="19" />期初建账并生成首张标签</button>
      </section>
    </template>
  </div>
  <Teleport to="body"><div v-if="printRecords.length" class="print-label-sheet"><div v-for="record in printRecords" :key="`pda-print-${record.id}`" class="print-label-card"><div class="print-label-head"><strong>衡序 · 标签</strong><span>{{ record.orderId }}</span></div><div class="print-label-name">{{ productById(record.productId)?.name }}</div><div class="print-label-spec">{{ productById(record.productId)?.spec }}</div><div class="print-label-fields"><span>条码 {{ record.code }}</span><span>批次 {{ record.batch }}</span><span>{{ record.quantity || 1 }} {{ record.unit }}</span></div><div class="print-label-code">{{ record.code }}</div></div></div></Teleport>
</template>
