<script setup>
import { computed, inject } from 'vue'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Factory,
  FileText,
  Info,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-vue-next'
import {
  completeMesOutput,
  platform,
  resetMesOrder,
  startMesOrder,
  syncMesToErp,
} from '../../shared/platformStore'

const pc = inject('pc')
const order = computed(() => platform.mesOrders[0])
const standardNeed = computed(() => Number(order.value.outputQty) * Number(order.value.standard))
const diff = computed(() => Number(order.value.inputQty) - standardNeed.value)
const diffPct = computed(() => (standardNeed.value ? (diff.value / standardNeed.value) * 100 : 0))
const actualUnit = computed(() => (Number(order.value.outputQty) ? Number(order.value.inputQty) / Number(order.value.outputQty) : 0))
const statusCopy = computed(() =>
  ({
    待开工: ['待开工', 'blue'],
    生产中: ['生产中 · 已投料', 'teal'],
    待完工回传: ['待完工回传', 'amber'],
    已完工: ['已完工 · ERP 已回执', 'success'],
  })[order.value.status],
)
const steps = [
  { label: '订单接收', icon: FileText },
  { label: '投料登记', icon: ClipboardList },
  { label: '产出登记', icon: PackageCheck },
  { label: '完工回传', icon: Send },
]
function stepState(index) {
  if (order.value.status === '已完工') return 'done'
  const activeIndex = { 待开工: 1, 生产中: 2, 待完工回传: 3 }[order.value.status]
  if (index < activeIndex) return 'done'
  if (index === activeIndex) return 'active'
  return 'waiting'
}
function start() {
  const r = startMesOrder(pc.account.value.displayName)
  if (!r.ok) return pc.notify(r.message, 'danger')
  pc.notify(`${order.value.id} 已开工，投料 ${Number(order.value.inputQty).toFixed(1)} kg 已登记`, 'success')
}
function complete() {
  const r = completeMesOutput(pc.account.value.displayName)
  if (!r.ok) return pc.notify(r.message, 'danger')
  pc.notify(`完工产出 ${order.value.outputQty} 件已登记，按已确认单耗生成差异 ${diff.value >= 0 ? '+' : ''}${diff.value.toFixed(1)} kg`, diff.value > 0 ? 'warning' : 'success')
}
function sync() {
  const r = syncMesToErp(pc.account.value.displayName)
  if (!r.ok) return pc.notify(r.message, 'danger')
  pc.notify(`${order.value.id} 完工结果已回传 ERP，回执 ${order.value.receiptNo}`, 'success')
}
function reset() {
  resetMesOrder(pc.account.value.displayName)
  pc.notify('生产订单已恢复待开工', 'info')
}
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">生产协同 · 小型 MES</div>
        <h1>生产执行</h1>
        <p>只抓生产订单的投料和产出两端；BOM 仅参考，不采集工序与设备。不同计量单位不直接相减，差异按已确认单耗折算。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="reset"><RefreshCw :size="16" />恢复到待开工</button></div>
    </div>

    <section class="order-banner">
      <div class="order-banner-main"><span class="order-banner-icon"><Factory :size="23" /></span><div><span>ERP 下发生产订单</span><strong>{{ order.id }} · {{ order.productName }}</strong><small>计划数量 {{ order.planQty }} 件 · 交付班次 {{ order.due }} · BOM 仅参考，不校验投料</small></div></div>
      <div class="order-banner-meta"><div><span>订单来源</span><strong>ERP · 生产订单</strong></div><div><span>报工颗粒度</span><strong>订单 / 按天</strong></div><div><span>当前状态</span><span class="status-pill" :class="`tone-${statusCopy[1]}`"><span class="pill-dot"></span>{{ statusCopy[0] }}</span></div></div>
    </section>

    <div class="mes-grid">
      <section class="panel operation-panel mes-operation">
        <div class="panel-head operation-head"><div><span class="panel-kicker">ORDER EXECUTION</span><h2>订单执行登记</h2></div><span class="status-pill" :class="`tone-${statusCopy[1]}`">{{ statusCopy[0] }}</span></div>
        <div class="flow-steps mes-flow-steps"><template v-for="(step, index) in steps" :key="step.label"><div class="flow-step" :class="stepState(index)"><span class="flow-index"><Check v-if="stepState(index) === 'done'" :size="15" /><component v-else :is="step.icon" :size="16" /></span><div><span>0{{ index + 1 }}</span><strong>{{ step.label }}</strong></div></div><span v-if="index < steps.length - 1" class="flow-line" :class="{ done: stepState(index) === 'done' }"></span></template></div>
        <div class="operation-body mes-body">
          <div class="operation-intro"><div><span class="section-tag">{{ order.status === '待开工' ? 'STEP 01 / 开工投料' : order.status === '生产中' ? 'STEP 02 / 完工产出' : 'STEP 03 / 订单闭环' }}</span><h3>{{ order.status === '待开工' ? '登记本单投入的原材料数量' : order.status === '生产中' ? '生产完成，登记成品产出数量' : order.status === '待完工回传' ? '完工结果已生成，等待回传 ERP' : '订单已完工，ERP 回执已确认' }}</h3><p>{{ order.status === '待开工' ? '投料数量由现场确认，BOM 只显示为参考值，不做强制校验。' : order.status === '生产中' ? '系统不采集中间工序与设备数据，只在订单完工时记录最终产出。' : order.status === '待完工回传' ? '回传前核对投入与产出，确保回写数据可追溯。' : '完工结果已成功回写，保留回执号供追溯。' }}</p></div></div>
          <div class="endpoint-grid">
            <article class="endpoint-card input-end" :class="{ active: order.status === '待开工', complete: order.status !== '待开工' }">
              <div class="endpoint-head"><span class="endpoint-icon"><ClipboardList :size="20" /></span><div><span>头 · 投料登记</span><strong>原材料投入</strong></div><span class="endpoint-state">{{ order.status === '待开工' ? '待登记' : '已登记' }}</span></div>
              <div class="endpoint-material"><strong>{{ order.inputMaterial }}</strong><span>牌号 ADC12 · 原料批次 AL-260907-02</span></div>
              <div v-if="order.status === '待开工'" class="endpoint-entry"><label for="mes-input">实际投入数量</label><div class="qty-control"><button aria-label="减少投料" @click="order.inputQty = Math.max(1, Number(order.inputQty) - 1)"><Minus :size="17" /></button><input id="mes-input" v-model.number="order.inputQty" type="number" min="1" /><span>kg</span><button aria-label="增加投料" @click="order.inputQty = Number(order.inputQty) + 1"><Plus :size="17" /></button></div></div>
              <div v-else class="endpoint-value"><strong>{{ Number(order.inputQty).toFixed(1) }}</strong><span>kg</span><small>已计入订单实际投入</small></div>
              <div class="endpoint-foot"><Info :size="14" /><span>数量可扫码或手填，不按 BOM 阻断。</span></div>
            </article>
            <div class="endpoint-link"><span></span><div><ArrowRight :size="20" /><small>订单级</small></div><span></span></div>
            <article class="endpoint-card output-end" :class="{ active: order.status === '生产中', complete: ['待完工回传', '已完工'].includes(order.status), waiting: order.status === '待开工' }">
              <div class="endpoint-head"><span class="endpoint-icon"><PackageCheck :size="20" /></span><div><span>尾 · 完工登记</span><strong>成品产出入库依据</strong></div><span class="endpoint-state">{{ order.status === '待开工' ? '待完工' : order.status === '生产中' ? '待登记' : '已登记' }}</span></div>
              <div class="endpoint-material"><strong>{{ order.productName }} · 成品</strong><span>计划数量 {{ order.planQty }} 件</span></div>
              <div v-if="order.status === '待开工'" class="endpoint-locked"><Clock3 :size="21" /><div><strong>生产完成后登记</strong><span>产出数据是回写 ERP 的关键来源。</span></div></div>
              <div v-else-if="order.status === '生产中'" class="endpoint-entry"><label for="mes-output">实际完工产出</label><div class="qty-control"><button aria-label="减少产出" @click="order.outputQty = Math.max(1, Number(order.outputQty) - 10)"><Minus :size="17" /></button><input id="mes-output" v-model.number="order.outputQty" type="number" min="1" /><span>件</span><button aria-label="增加产出" @click="order.outputQty = Number(order.outputQty) + 10"><Plus :size="17" /></button></div></div>
              <div v-else class="endpoint-value"><strong>{{ order.outputQty }}</strong><span>件</span><small>{{ order.status === '已完工' ? '已随完工结果回传' : '已登记为完工产出' }}</small></div>
              <div class="endpoint-foot"><TriangleAlert :size="14" /><span>产出是唯一强约束，必须登记为有效数量。</span></div>
            </article>
          </div>
          <div v-if="order.status === '待开工'" class="mes-action-zone"><div class="action-hint"><Info :size="15" /><span>投料登记后订单进入生产中，系统继续不介入中间过程。</span></div><button class="button primary large" @click="start"><ClipboardList :size="18" />登记投料并开工<ArrowRight :size="17" /></button></div>
          <div v-else-if="order.status === '生产中'" class="mes-action-zone"><div class="action-hint"><Info :size="15" /><span>确认产出后生成投入产出对比，不阻断异常差异。</span></div><button class="button primary large" @click="complete"><PackageCheck :size="18" />提交完工产出<ArrowRight :size="17" /></button></div>
          <div v-else-if="order.status === '待完工回传'" class="mes-action-zone"><div class="action-hint"><ShieldCheck :size="15" /><span>将回传订单完工状态与产出 {{ order.outputQty }} 件。</span></div><button class="button primary large" @click="sync"><Send :size="18" />回传 ERP 并确认回执<ArrowRight :size="17" /></button></div>
          <div v-else class="mes-done-zone"><span class="done-icon"><CheckCircle2 :size="24" /></span><div><strong>完工结果已成功回传 ERP</strong><span>{{ order.id }} · 产出 {{ order.outputQty }} 件 · 回执时间 {{ order.doneAt }} · {{ order.receiptNo }}</span></div></div>
        </div>
      </section>

      <aside class="mes-side">
        <section class="panel variance-panel" :class="{ ready: ['待完工回传', '已完工'].includes(order.status) }">
          <div class="panel-head"><div><span class="panel-kicker">INPUT / OUTPUT</span><h2>投入产出对比</h2></div><span class="standard-tag"><ShieldCheck :size="14" />已确认单耗 {{ order.standard }} kg/件</span></div>
          <div v-if="!['待完工回传', '已完工'].includes(order.status)" class="variance-locked"><span class="variance-lock-icon"><Scale :size="28" /></span><strong>完工产出登记后生成对比</strong><p>投料以 kg 计，产出以件计，不能直接相减。系统按已确认单耗折算后再比较消耗差异。</p><div class="locked-formula"><span>折算口径</span><strong>标准耗用 = 实际产出 × {{ order.standard }} kg/件</strong></div></div>
          <div v-else class="variance-ready">
            <div class="variance-signal" :class="diff > 0 ? 'amber' : 'green'"><div><span>消耗差异 · {{ diff > 0 ? '高于标准耗用' : diff < 0 ? '低于标准耗用' : '与标准一致' }}</span><strong>{{ diff > 0 ? '+' : '' }}{{ diff.toFixed(1) }} <small>kg</small></strong></div><div class="variance-percent"><span>较标准耗用</span><strong>{{ diff > 0 ? '+' : '' }}{{ diffPct.toFixed(1) }}%</strong></div></div>
            <div class="variance-figures"><div><span>实际投入 · {{ order.inputMaterial }}</span><strong>{{ Number(order.inputQty).toFixed(1) }} <small>kg</small></strong></div><div><span>实际产出 · {{ order.productName }}</span><strong>{{ order.outputQty }} <small>件</small></strong></div></div>
            <div class="formula-card"><div><span>标准耗用</span><strong>{{ order.outputQty }} 件 × {{ order.standard }} kg/件 = {{ standardNeed.toFixed(1) }} kg</strong></div><div><span>实际单耗</span><strong>{{ actualUnit.toFixed(3) }} kg/件</strong></div></div>
            <div class="variance-note"><Info :size="15" /><span>差异只标记不阻断完工；若没有可信单耗或换算关系，系统只展示两端明细，不输出“损耗”结论。</span></div>
          </div>
        </section>
        <section class="panel mini-panel"><div class="side-card-head compact"><h2>方案边界</h2></div><div class="scope-columns"><div><span class="scope-label in">本期范围</span><ul class="scope-list in"><li><Check :size="14" />生产订单接收与状态</li><li><Check :size="14" />投料、产出登记</li><li><Check :size="14" />投入产出对比</li><li><Check :size="14" />完工结果回传 ERP</li></ul></div><div><span class="scope-label out">主动不做</span><ul class="scope-list out"><li><Minus :size="14" />工序级扫码与过程管控</li><li><Minus :size="14" />线边库存与多码体系</li><li><Minus :size="14" />设备 IoT 与质检模板</li><li><Minus :size="14" />AB 品与复杂 BOM 校验</li></ul></div></div></section>
        <div class="side-tip"><ClipboardCheck :size="16" /><span>若同时使用 WMS，领料与产出入库引用同一业务标识，避免 MES 与 WMS 重复回写。</span></div>
      </aside>
    </div>
  </section>
</template>
