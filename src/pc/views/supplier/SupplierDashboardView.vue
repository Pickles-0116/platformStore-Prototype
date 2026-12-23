<script setup>
import { computed, inject } from 'vue'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Info,
  Printer,
  Truck,
} from 'lucide-vue-next'
import {
  ORDER_STATUS_TONE,
  platform,
  productById,
  supplierById,
} from '../../../shared/platformStore'

const pc = inject('pc')
const supplierId = computed(() => pc.account.value.supplierId)
const supplier = computed(() => supplierById(supplierId.value))
const salesOrders = computed(() => platform.supplierSalesOrders.filter((item) => item.supplierId === supplierId.value))
</script>

<template>
  <section class="view-stack supplier-workspace">
    <div class="page-heading">
      <div>
        <div class="eyebrow">供应商协同 · 外部账号</div>
        <h1>供应商工作台</h1>
        <p>{{ supplier?.name }}。当前账号由平台支撑创建，仅可访问工作台、销售订单和出库订单三个菜单。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="pc.navigate('supplier-sales')"><ClipboardList :size="16" />查看销售订单</button>
        <button class="button primary" @click="pc.navigate('supplier-outbound')"><Printer :size="16" />打印 / 发货<ArrowRight :size="16" /></button>
      </div>
    </div>

    <div class="role-scope-banner tone-clay">
      <div class="role-scope-icon"><Building2 :size="20" /></div>
      <div><strong>{{ supplier?.name }} · 供应商数据隔离</strong><span>只能看到本供应商且内部已发布采购计划的采购订单；不能访问未计划订单、其他供应商、库存、平台账号或设备调度。</span></div>
      <span class="role-scope-tag">{{ supplier?.code }} · {{ pc.account.value.username }}</span>
    </div>

    <section class="panel work-panel">
      <div class="panel-head"><div><span class="panel-kicker">COLLABORATION ORDERS</span><h2>协同订单</h2></div><button class="text-button" @click="pc.navigate('supplier-sales')">全部销售订单<ArrowRight :size="15" /></button></div>
      <div class="work-list">
        <button v-for="order in salesOrders.slice(0, 5)" :key="order.id" class="work-row" @click="pc.navigate(order.acceptedAt ? 'supplier-outbound' : 'supplier-sales')">
          <span class="work-icon" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`"><ClipboardList :size="18" /></span>
          <span class="work-main"><span class="work-id">{{ order.id }} · 平台采购计划 {{ order.planId }}</span><strong>{{ productById(order.productId)?.name }}</strong><span class="work-meta">{{ order.qty }} {{ productById(order.productId)?.unit }} · 要求到货 {{ order.due }} · 内部采购单 {{ order.poNo }}</span></span>
          <span class="status-pill" :class="`tone-${ORDER_STATUS_TONE[order.status] || 'neutral'}`">{{ order.status }}</span>
          <ArrowRight class="work-arrow" :size="17" />
        </button>
        <div v-if="!salesOrders.length" class="empty-state"><span><Info :size="24" /></span><strong>暂无协同订单</strong><p>内部采购计划发布并分配给本供应商后，销售订单会出现在这里。</p></div>
      </div>
    </section>

    <div class="supplier-flow-hint">
      <div><span class="tone-amber"><ClipboardList :size="18" /></span><strong>1. 销售订单接单</strong><small>只有已发布采购计划对本供应商可见</small></div>
      <ArrowRight :size="16" />
      <div><span class="tone-teal"><Printer :size="18" /></span><strong>2. 创建出库订单并打印</strong><small>首次打印推进采购入库订单状态</small></div>
      <ArrowRight :size="16" />
      <div><span class="tone-blue"><Truck :size="18" /></span><strong>3. 确认发货</strong><small>内部入库订单变为在途待收货</small></div>
    </div>
  </section>
</template>
