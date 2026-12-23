<script setup>
import { computed } from 'vue'
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Building2,
  ClipboardList,
  Factory,
  Layers3,
  LockKeyhole,
  ScanBarcode,
  ShieldCheck,
  UserRound,
  Warehouse,
} from 'lucide-vue-next'
import { ROLE_META, platform, supplierById } from '../../shared/platformStore'

const emit = defineEmits(['login'])

const accounts = computed(() => platform.accounts.filter((account) => account.client === 'pc' && account.status === '启用'))
const coreAccounts = computed(() => accounts.value.filter((account) => account.role !== 'supplier'))
const supplierAccounts = computed(() => accounts.value.filter((account) => account.role === 'supplier'))

const iconMap = {
  super_admin: ShieldCheck,
  manual_admin: Warehouse,
  smart_admin: Bot,
  supplier: Building2,
}

const descriptionMap = {
  super_admin: '全局菜单 · 采购、销售、仓储、库存、调度、MES、基础数据、平台支撑',
  manual_admin: '采购销售 + 手工仓订单、库存、调拨、盘点；不含库区、设备与平台管理',
  smart_admin: '采购销售 + 智能仓任务管理、智能设备、任务看板、日志、库区与容器；不含供应商与账号维护',
  supplier: '仅销售订单、出库订单和供应商工作台',
}

function supplierDescription(account) {
  const supplier = supplierById(account.supplierId)
  return `${supplier?.code || '供应商'} · 仅可见本企业采购计划转化订单`
}
</script>

<template>
  <div class="login-page">
    <section class="login-brand-panel">
      <div class="login-brand-top">
        <div class="login-logo"><Layers3 :size="24" /></div>
        <div>
          <strong>衡序</strong>
          <span>工业数字化平台</span>
        </div>
      </div>

      <div class="login-brand-copy">
        <span class="login-kicker">UNIFIED INDUSTRIAL OPERATIONS</span>
        <h1>一个平台，按角色进入工作。</h1>
        <p>采购、销售、供应商、仓储、库存、智能调度与生产执行共用同一套主数据和业务单据。</p>
      </div>

      <div class="login-module-grid">
        <div><span><ClipboardList :size="18" /></span><strong>业务单据</strong><small>采购计划驱动供应商订单与入库订单</small></div>
        <div><span><ScanBarcode :size="18" /></span><strong>现场作业</strong><small>PDA 扫码入库、质检、上架、出库、调拨、盘点</small></div>
        <div><span><Warehouse :size="18" /></span><strong>库存中心</strong><small>库位、容器、批次、占用与差异统一留痕</small></div>
        <div><span><Bot :size="18" /></span><strong>智能仓任务管理</strong><small>统一任务台账、智能设备、PDA现场动作、回执日志与只读看板</small></div>
      </div>

      <div class="login-brand-foot">
        <span><LockKeyhole :size="14" /> 演示环境不校验密码</span>
        <span>PC 端与 PDA 端为两个独立入口，共享业务数据</span>
      </div>
    </section>

    <section class="login-account-panel">
      <div class="login-account-head">
        <div>
          <span class="eyebrow">PC 端 · 账号登录</span>
          <h2>选择演示账号</h2>
          <p>不同账号登录后只显示对应角色菜单。进入系统后可随时在右上角切换。</p>
        </div>
        <div class="login-env-badge"><span></span>统一平台演示环境</div>
      </div>

      <div class="login-account-scroll">
        <div class="login-account-section">
          <div class="login-section-title"><span>内部账号</span><small>{{ coreAccounts.length }} 个账号</small></div>
          <div class="login-account-list">
            <button v-for="account in coreAccounts" :key="account.id" class="login-account-card" @click="emit('login', account)">
              <span class="login-account-icon" :class="`tone-${ROLE_META[account.role].tone}`">
                <component :is="iconMap[account.role]" :size="22" />
              </span>
              <span class="login-account-copy">
                <span class="login-account-role">{{ ROLE_META[account.role].label }}</span>
                <strong>{{ account.displayName }}</strong>
                <small>{{ descriptionMap[account.role] }}</small>
                <code>{{ account.username }}</code>
              </span>
              <span class="login-enter">演示登录 <ArrowRight :size="16" /></span>
            </button>
          </div>
        </div>

        <div class="login-account-section">
          <div class="login-section-title">
            <span>供应商账号</span>
            <small>由平台支撑新增供应商时自动分配</small>
          </div>
          <div class="login-account-list supplier-account-list">
            <button v-for="account in supplierAccounts" :key="account.id" class="login-account-card supplier" @click="emit('login', account)">
              <span class="login-account-icon tone-clay"><Building2 :size="22" /></span>
              <span class="login-account-copy">
                <span class="login-account-role">供应商账号 · {{ supplierById(account.supplierId)?.code }}</span>
                <strong>{{ account.displayName }}</strong>
                <small>{{ supplierDescription(account) }}</small>
                <code>{{ account.username }} · 初始密码 {{ account.initialPassword }}</code>
              </span>
              <span class="login-enter">供应商登录 <ArrowRight :size="16" /></span>
            </button>
          </div>
        </div>
      </div>

      <div class="login-account-foot">
        <BadgeCheck :size="16" />
        <span>新增供应商后，账号会立即出现在此登录页和系统内账号切换列表中。</span>
      </div>
    </section>
  </div>
</template>
