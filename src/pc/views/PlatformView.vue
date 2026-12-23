<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  BadgeCheck,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Copy,
  Database,
  Download,
  FileText,
  KeyRound,
  LockKeyhole,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Upload,
  UserPlus,
  UserRound,
  UsersRound,
  X,
} from 'lucide-vue-next'
import {
  ROLE_META,
  createAccount,
  createSupplier,
  importAccounts,
  platform,
  supplierById,
} from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import CsvImportModal from '../components/CsvImportModal.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const props = defineProps({ view: { type: String, default: 'platform-suppliers' } })
const activeTab = computed(() => ({ 'platform-suppliers': 'suppliers', 'platform-accounts': 'accounts', 'platform-logs': 'logs', platform: 'suppliers' })[props.view] || 'suppliers')
const selectedRecord = ref(null)
const addOpen = ref(false)
const created = ref(null)
const accountCreateOpen = ref(false)
const accountCsvOpen = ref(false)
const clientFilter = ref('all')
const accountForm = reactive({ username: '', displayName: '', role: 'manual_operator', supplierId: '', initialPassword: 'Hx@123456', status: '启用' })
const form = reactive({
  code: '',
  name: '',
  category: '金属结构件',
  contact: '',
  phone: '',
  username: '',
  password: 'Hx@123456',
})

const previewUsername = computed(() => form.username.trim() || `sup_${(form.code || `s00${platform.counters.supplier}`).toLowerCase()}`)
const query = ref('')
const categoryFilter = ref('all')
const statusFilter = ref('all')
const roleFilter = ref('all')
const logKind = ref('audit')
const logCategoryFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const baseRows = computed(() => (activeTab.value === 'suppliers' ? platform.suppliers : activeTab.value === 'logs' ? (logKind.value === 'interface' ? platform.smart.interfaceLogs : platform.auditLogs) : platform.accounts))
const currentRows = computed(() => {
  if (activeTab.value === 'suppliers') {
    return platform.suppliers.filter((supplier) => {
      const account = platform.accounts.find((item) => item.id === supplier.accountId)
      return textMatch(query.value, [supplier.code, supplier.name, supplier.category, supplier.contact, supplier.phone, account?.username]) && (categoryFilter.value === 'all' || supplier.category === categoryFilter.value) && (statusFilter.value === 'all' || account?.status === statusFilter.value)
    })
  }
  if (activeTab.value === 'logs') {
    if (logKind.value === 'interface') {
      return platform.smart.interfaceLogs.filter((log) => textMatch(query.value, [log.id, log.time, log.category, log.direction, log.externalSystem, log.taskId, log.deviceCode, log.requestId, log.receiptId, log.action, log.payload, log.result, log.message, log.actor]) && (logCategoryFilter.value === 'all' || log.category === logCategoryFilter.value))
    }
    return platform.auditLogs.filter((log) => textMatch(query.value, [log.id, log.time, log.actor, log.role, log.action, log.detail, log.ip]) && (roleFilter.value === 'all' || log.role === roleFilter.value) && matchesDateRange(log.time, dateFrom.value, dateTo.value))
  }
  return platform.accounts.filter((account) => textMatch(query.value, [account.username, account.displayName, ROLE_META[account.role]?.label, account.client, supplierName(account), account.status]) && (roleFilter.value === 'all' || account.role === roleFilter.value) && (clientFilter.value === 'all' || account.client === clientFilter.value) && (statusFilter.value === 'all' || account.status === statusFilter.value))
})
const supplierCategories = computed(() => [...new Set(platform.suppliers.map((item) => item.category).filter(Boolean))])
const logRoles = computed(() => [...new Set(platform.auditLogs.map((item) => item.role).filter(Boolean))])
const interfaceCategories = computed(() => [...new Set(platform.smart.interfaceLogs.map((item) => item.category).filter(Boolean))])
const accountRoleOptions = computed(() => Object.entries(ROLE_META).map(([value, meta]) => ({ value, label: meta.label })))
const filtersActive = computed(() => Boolean(query.value || categoryFilter.value !== 'all' || statusFilter.value !== 'all' || roleFilter.value !== 'all' || logCategoryFilter.value !== 'all' || clientFilter.value !== 'all' || dateFrom.value || dateTo.value))
function resetFilters() {
  query.value = ''
  categoryFilter.value = 'all'
  statusFilter.value = 'all'
  roleFilter.value = 'all'
  logCategoryFilter.value = 'all'
  clientFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
const { page, pageSize, paged, total } = usePagination(currentRows, 5)
watch(logKind, () => {
  query.value = ''
  roleFilter.value = 'all'
  logCategoryFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
  page.value = 1
})
watch(activeTab, () => {
  resetFilters()
  page.value = 1
})
watch([query, categoryFilter, statusFilter, roleFilter, logCategoryFilter, clientFilter, dateFrom, dateTo], () => {
  page.value = 1
})

const accountRoleMeta = computed(() => ROLE_META[accountForm.role] || null)
const accountScope = computed(() => ({
  super_admin: '工作台及全部采购、销售、仓储、库存、调度、生产、基础和平台菜单',
  manual_admin: '采购、销售、手工仓、库存和基础数据菜单，不包含库区、设备和平台管理',
  smart_admin: '采购、销售、智能仓任务管理、智能设备、任务看板、日志和含库区的基础数据',
  supplier: '仅供应商工作台、销售订单、出库订单，数据限定为绑定供应商',
  manual_operator: 'PDA 手工仓：入库、质检、上架、出库、调拨、盘点',
  smart_operator: 'PDA 智能仓：六类基础作业，以及容器绑定、车辆调位、到位确认、任务转移、异常接管',
})[accountForm.role] || '')

function openAccountCreate() {
  Object.assign(accountForm, { username: '', displayName: '', role: 'manual_operator', supplierId: '', initialPassword: 'Hx@123456', status: '启用' })
  accountCreateOpen.value = true
}
function submitAccount() {
  const result = createAccount({ ...accountForm }, pc.account.value.displayName)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  accountCreateOpen.value = false
  pc.notify(`账号 ${result.account.username} 已创建，角色 ${ROLE_META[result.account.role].label}，客户端 ${result.account.client.toUpperCase()}`, 'success')
}
const accountImportColumns = [
  { key: 'username', label: '登录账号', required: true },
  { key: 'displayName', label: '显示名称', required: true },
  { key: 'role', label: '角色', required: true },
  { key: 'client', label: '客户端', required: false },
  { key: 'supplier', label: '绑定供应商编码', required: false },
  { key: 'password', label: '初始密码', required: false },
  { key: 'status', label: '状态', required: false },
]
const accountImportSample = [['qc_operator', '质检作业员', '手工仓作业员', 'PDA', '', 'Hx@123456', '启用']]
const accountImportInstructions = [
  '角色可填角色编码或中文名称：超级管理员、手工仓管理员、智能仓管理员、供应商账号、手工仓作业员、智能仓作业员。',
  '客户端由角色自动决定：管理员和供应商为 PC，作业员为 PDA；手工填写不一致时会拦截。',
  '供应商账号必须填写已存在的绑定供应商编码；登录账号不能重复，初始密码至少 6 位。',
]
function importAccountRows(rows) {
  const result = importAccounts(rows, pc.account.value.displayName)
  accountCsvOpen.value = false
  if (!result.created.length) {
    pc.notify(result.errors[0] || result.message || '账号导入失败', 'danger')
    return
  }
  pc.notify(`已导入 ${result.created.length} 个账号${result.errors.length ? `，跳过 ${result.errors.length} 条异常数据` : ''}`, result.errors.length ? 'warning' : 'success')
}

function exportCurrent() {
  if (activeTab.value === 'suppliers') {
    downloadCsv('供应商台账.csv', ['供应商编码', '名称', '分类', '联系人', '电话', '标签模板', '账号', '状态', '创建时间'], currentRows.value.map((item) => [item.code, item.name, item.category, item.contact, item.phone, item.template, platform.accounts.find((a) => a.id === item.accountId)?.username, item.status, item.createdAt]))
  } else if (activeTab.value === 'accounts') {
    downloadCsv('账号权限清单.csv', ['账号', '显示名称', '角色', '客户端', '绑定供应商', '状态'], currentRows.value.map((item) => [item.username, item.displayName, ROLE_META[item.role]?.label, item.client === 'pda' ? 'PDA' : 'PC', supplierName(item), item.status]))
  } else {
    if (logKind.value === 'interface') {
      downloadCsv('接口日志.csv', ['日志号', '时间', '类别', '方向', '外部系统', '任务号', '车辆编码', '请求号', '回执号', '动作', '请求摘要', '结果', '消息', '操作人'], currentRows.value.map((log) => [log.id, log.time, log.category, log.direction, log.externalSystem, log.taskId, log.deviceCode, log.requestId, log.receiptId, log.action, log.payload, log.result, log.message, log.actor]))
    } else {
      downloadCsv('操作日志.csv', ['时间', '操作人', '角色', '动作', '详情', '来源IP'], currentRows.value.map((log) => [log.time, log.actor, log.role, log.action, log.detail, log.ip]))
    }
  }
  pc.notify(`已导出 ${currentRows.value.length} 条记录`, 'success')
}

function openAdd() {
  Object.assign(form, {
    code: `S${String(platform.counters.supplier).padStart(3, '0')}`,
    name: '',
    category: '金属结构件',
    contact: '',
    phone: '',
    username: '',
    password: 'Hx@123456',
  })
  created.value = null
  addOpen.value = true
}

function submitSupplier() {
  if (!form.name.trim() || !form.contact.trim() || !form.phone.trim()) {
    pc.notify('请填写供应商名称、联系人和联系电话', 'danger')
    return
  }
  const result = createSupplier({
    code: form.code,
    name: form.name,
    category: form.category,
    contact: form.contact,
    phone: form.phone,
    username: form.username.trim(),
    initialPassword: form.password,
  })
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    return
  }
  created.value = result
  addOpen.value = false
  pc.notify(`供应商 ${result.supplier.name} 已创建，账号 ${result.account.username} 已自动分配`, 'success')
}

async function copyAccount() {
  if (!created.value) return
  try {
    await navigator.clipboard.writeText(`${created.value.account.username} / ${created.value.account.initialPassword}`)
    pc.notify('账号和初始密码已复制', 'success')
  } catch {
    pc.notify('当前浏览器未授权剪贴板，账号信息已显示在页面中', 'info')
  }
}

function loginAsCreated() {
  const accountId = created.value.account.id
  created.value = null
  pc.switchAccountById(accountId)
}

function supplierName(account) {
  return supplierById(account.supplierId)?.name || '—'
}

const detailConfig = computed(() => {
  if (!selectedRecord.value) return null
  const { type, item } = selectedRecord.value
  if (type === 'suppliers') {
    const account = platform.accounts.find((row) => row.id === item.accountId)
    const salesOrders = platform.supplierSalesOrders.filter((row) => row.supplierId === item.id)
    const outboundOrders = platform.supplierOutboundOrders.filter((row) => row.supplierId === item.id)
    return {
      eyebrow: 'SUPPLIER DETAIL', title: item.name, subtitle: `${item.code} · ${item.category} · ${item.contact}`, status: item.status, statusTone: 'success', statusNote: `标签模板 ${item.template} · ${item.createdAt} 创建`,
      metrics: [{ label: '绑定账号', value: account?.username || '—' }, { label: '销售订单', value: salesOrders.length, unit: '笔' }, { label: '出库订单', value: outboundOrders.length, unit: '笔' }, { label: '账号状态', value: account?.status || '—' }],
      mainTitle: '供应商主档与账号', mainSubtitle: `${item.code} · ${item.name}`,
      cards: [{ index: '01', title: '供应商资料', badge: item.category, fields: [{ label: '供应商编码', value: item.code }, { label: '供应商名称', value: item.name }, { label: '供应分类', value: item.category }, { label: '联系人', value: item.contact }, { label: '联系电话', value: item.phone }, { label: '创建时间', value: item.createdAt }] }, { index: '02', title: '自动分配账号', subtitle: account?.username, badge: account?.status, badgeTone: 'success', fields: [{ label: '登录账号', value: account?.username }, { label: '显示名称', value: account?.displayName }, { label: '角色', value: '供应商账号' }, { label: '初始密码', value: account?.initialPassword }, { label: '可访问菜单', value: '工作台 / 销售订单 / 出库订单', wide: true }] }, { index: '03', title: '协同业务概况', badge: '供应商协同', fields: [{ label: '销售订单', value: `${salesOrders.length} 笔` }, { label: '出库订单', value: `${outboundOrders.length} 笔` }, { label: '标签模板', value: item.template }, { label: '数据隔离', value: '仅本供应商数据' }] }],
      fields: [{ label: '供应商 ID', value: item.id }, { label: '标签模板', value: item.template }, { label: '账号绑定', value: account?.username || '—' }, { label: '状态', value: item.status }],
      relatedTitle: '门户权限边界', relatedFields: [{ label: '可见订单', value: '仅本供应商且采购计划已发布' }, { label: '可见菜单', value: '工作台、销售订单、出库订单' }, { label: '不可见数据', value: '内部采购、库存、平台、设备' }],
      timeline: [{ time: item.createdAt, text: `创建供应商 ${item.name} 并自动分配账号 ${account?.username}`, tone: 'green' }],
    }
  }
  if (type === 'accounts') {
    const meta = ROLE_META[item.role]
    const scope = {
      super_admin: '工作台及全部采购、销售、仓储、库存、调度、生产、基础数据和平台菜单',
      manual_admin: '采购、销售、手工仓、库存和基础数据菜单',
      smart_admin: '采购、销售、智能仓任务管理、智能设备、任务看板、日志及含库区的基础数据',
      supplier: '仅供应商工作台、销售订单、出库订单，数据按绑定供应商隔离',
      manual_operator: 'PDA 手工仓六类作业',
      smart_operator: 'PDA 智能仓六类基础作业及容器绑定、车辆调位、到位确认、任务转移、异常接管',
    }[item.role]
    return {
      eyebrow: 'ACCOUNT PERMISSION DETAIL',
      title: item.displayName,
      subtitle: `${item.username} · ${meta.label} · ${item.client === 'pda' ? 'PDA 端' : 'PC 端'}`,
      status: item.status,
      statusTone: item.status === '启用' ? 'success' : 'neutral',
      statusNote: `账号 ID ${item.id} · 绑定供应商 ${supplierName(item)}`,
      metrics: [{ label: '账号角色', value: meta.label }, { label: '客户端', value: item.client.toUpperCase() }, { label: '账号状态', value: item.status }, { label: '绑定供应商', value: supplierName(item) }],
      mainTitle: '账号与菜单边界',
      mainSubtitle: `${item.username} · ${meta.label}`,
      cards: [
        { index: '01', title: item.displayName, subtitle: item.username, badge: item.status, badgeTone: item.status === '启用' ? 'success' : 'neutral', fields: [{ label: '登录账号', value: item.username }, { label: '显示名称', value: item.displayName }, { label: '账号角色', value: meta.label }, { label: '登录客户端', value: item.client.toUpperCase() }] },
        { index: '02', title: '菜单与数据权限', subtitle: '角色决定菜单树，供应商角色额外按供应商隔离', badge: meta.label, badgeTone: meta.tone, fields: [{ label: '可见范围', value: scope, wide: true }, { label: '绑定供应商', value: supplierName(item), wide: true }, { label: '登录后入口', value: item.client === 'pda' ? '独立 PDA 作业端' : item.role === 'supplier' ? '供应商协同工作台' : 'PC 管理工作台' }] },
        { index: '03', title: '凭据与状态', subtitle: '演示环境账号凭据', badge: item.status, badgeTone: item.status === '启用' ? 'success' : 'neutral', fields: [{ label: '初始密码', value: item.initialPassword }, { label: '账号状态', value: item.status }, { label: '账号 ID', value: item.id }, { label: '修改密码', value: '演示环境不提供在线修改' }] },
      ],
      fields: [{ label: '登录账号', value: item.username }, { label: '账号角色', value: meta.label }, { label: '客户端', value: item.client.toUpperCase() }, { label: '状态', value: item.status }],
      relatedTitle: '权限规则',
      relatedFields: [{ label: '菜单来源', value: '母菜单 → 子菜单统一权限树' }, { label: '供应商数据边界', value: item.role === 'supplier' ? `仅 ${supplierName(item)} 数据` : '不适用' }, { label: '账号创建', value: item.role === 'supplier' ? '供应商维护自动分配或账号权限创建' : '账号权限手工创建或批量导入' }],
      timeline: [{ time: '账号初始化', text: `${item.username} 以 ${meta.label} 身份启用`, tone: 'teal' }],
    }
  }
  if (type === 'interface') {
    return {
      eyebrow: 'TASK INTERFACE LOG DETAIL',
      title: item.id,
      subtitle: `${item.category} · ${item.action} · ${item.externalSystem}`,
      status: item.result,
      statusTone: item.result.includes('失败') ? 'red' : 'success',
      statusNote: `${item.direction} · ${item.time} · ${item.actor}`,
      metrics: [{ label: '日志类别', value: item.category }, { label: '外部系统', value: item.externalSystem }, { label: '关联任务', value: item.taskId || '—' }, { label: '执行结果', value: item.result }],
      mainTitle: '接口请求、回执与结果',
      mainSubtitle: `${item.action} · ${item.requestId || item.receiptId || item.id}`,
      cards: [
        { index: '01', title: item.category, subtitle: `${item.direction} · ${item.externalSystem}`, badge: item.result, badgeTone: item.result.includes('失败') ? 'red' : 'teal', fields: [{ label: '日志号', value: item.id }, { label: '类别', value: item.category }, { label: '方向', value: item.direction }, { label: '外部系统', value: item.externalSystem }, { label: '任务号', value: item.taskId || '—' }, { label: '车辆编码', value: item.deviceCode || '—' }] },
        { index: '02', title: '请求与回执', subtitle: item.payload, badge: item.receiptId ? `回执 ${item.receiptId}` : item.requestId || '—', badgeTone: 'blue', fields: [{ label: '动作', value: item.action }, { label: '请求/回执号', value: `${item.requestId || '—'} · ${item.receiptId || '—'}` }, { label: '请求摘要', value: item.payload, wide: true }, { label: '结果', value: item.result }, { label: '消息', value: item.message, wide: true }] },
        { index: '03', title: '模拟外系统原始结果', subtitle: '原型模拟结果，不代表真实WCS/RCS或设备接口已接入', badge: '模拟留痕', badgeTone: 'amber', fields: [{ label: '操作人/系统', value: item.actor }, { label: '原始摘要', value: item.raw || item.payload, wide: true }, { label: '时间', value: item.time }] },
      ],
      fields: [{ label: '日志号', value: item.id }, { label: '类别', value: item.category }, { label: '任务号', value: item.taskId || '—' }, { label: '结果', value: item.result }],
      relatedTitle: '接口日志口径',
      relatedFields: [{ label: '记录方式', value: '每次任务创建、下发、回传、回执、完成和设备同步单独追加' }, { label: '模拟边界', value: '外部系统为模拟接口，结果仅用于原型验证' }, { label: '关联回执', value: item.receiptId || '—' }],
      timeline: [{ time: item.time, text: `${item.direction} · ${item.action} · ${item.result}`, tone: item.result.includes('失败') ? 'red' : 'teal' }],
    }
  }
  return {
    eyebrow: 'AUDIT LOG DETAIL', title: item.id, subtitle: `${item.time} · ${item.actor} · ${item.role}`, status: '已记录', statusTone: 'success', statusNote: `来源 ${item.ip}`,
    metrics: [{ label: '操作人', value: item.actor }, { label: '角色', value: item.role }, { label: '动作', value: item.action }, { label: '来源 IP', value: item.ip }],
    mainTitle: '审计记录明细', mainSubtitle: `${item.action} · ${item.id}`,
    cards: [{ index: '01', title: '操作行为', subtitle: item.action, badge: item.role, fields: [{ label: '操作人', value: item.actor }, { label: '角色', value: item.role }, { label: '动作', value: item.action }, { label: '时间', value: item.time }] }, { index: '02', title: '业务详情', subtitle: item.id, fields: [{ label: '详情', value: item.detail, wide: true }, { label: '来源 IP', value: item.ip }, { label: '日志号', value: item.id }] }, { index: '03', title: '留痕规则', subtitle: '追加写入，不覆盖历史', badge: '审计', fields: [{ label: '记录类型', value: '操作审计' }, { label: '可追溯', value: '操作人、角色、时间、来源' }, { label: '关联业务', value: item.detail }] }],
    fields: [{ label: '日志号', value: item.id }, { label: '时间', value: item.time }, { label: '操作人', value: item.actor }, { label: '来源', value: item.ip }],
    relatedTitle: '审计口径', relatedFields: [{ label: '是否可修改', value: '否，仅追加' }, { label: '记录范围', value: '主数据、单据、导入、打印、调账' }, { label: '当前状态', value: '已落审计日志' }],
    timeline: [{ time: item.time, text: `${item.actor} ${item.action}：${item.detail}`, tone: 'teal' }],
  }
})
</script>

<template>
  <section class="view-stack">
    <div class="page-heading">
      <div>
        <div class="eyebrow">平台支撑 · 组织、账号与审计</div>
        <h1>{{ activeTab === 'suppliers' ? '供应商维护' : activeTab === 'accounts' ? '账号权限' : '日志管理' }}</h1>
        <p>{{ activeTab === 'logs' ? '查询业务操作日志，以及任务创建、车辆下发、设备回传、回执执行、任务完成和设备同步等模拟接口日志。' : '统一管理供应商、账号权限与操作日志。新增供应商时直接生成并绑定供应商账号，该账号登录后只显示供应商协同菜单。' }}</p>
      </div>
      <div class="page-actions">
        <button v-if="activeTab === 'accounts'" class="button secondary" @click="accountCsvOpen = true"><Upload :size="16" />批量导入账号</button>
        <button class="button secondary" @click="exportCurrent"><Download :size="16" />导出当前报表</button>
        <button v-if="activeTab === 'accounts'" class="button primary" @click="openAccountCreate"><UserPlus :size="16" />新增账号</button>
        <button v-if="activeTab === 'suppliers'" class="button primary" @click="openAdd"><UserPlus :size="16" />新增供应商并分配账号</button>
      </div>
    </div>

    <section class="panel module-panel">
      <div v-if="activeTab === 'logs'" class="task-scope-bar smart-log-tabs">
        <div class="ledger-tabs"><button :class="{ active: logKind === 'audit' }" @click="logKind = 'audit'">操作日志 <span>{{ platform.auditLogs.length }}</span></button><button :class="{ active: logKind === 'interface' }" @click="logKind = 'interface'">任务与接口日志 <span>{{ platform.smart.interfaceLogs.length }}</span></button></div>
        <span>{{ logKind === 'interface' ? '记录任务创建、下发、设备回传、回执、完成和设备同步；原型外部系统为模拟结果' : '记录业务操作、角色、动作与来源' }}</span>
      </div>
      <ReportFilterBar :result-count="currentRows.length" :total="baseRows.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" :placeholder="activeTab === 'suppliers' ? '搜索供应商编码、名称、分类、联系人或账号' : activeTab === 'accounts' ? '搜索登录账号、显示名称、角色、客户端、绑定供应商或状态' : logKind === 'interface' ? '搜索日志类别、外部系统、任务号、车辆编码、动作、请求号或回执号' : '搜索操作人、角色、动作、业务详情、IP 或日志号'" /><button v-if="query" type="button" aria-label="清空平台报表搜索" @click="query = ''"><X :size="14" /></button></label>
        <template v-if="activeTab === 'suppliers'">
          <label class="report-select"><span>供应分类</span><select v-model="categoryFilter"><option value="all">全部分类</option><option v-for="category in supplierCategories" :key="category" :value="category">{{ category }}</option></select></label>
          <label class="report-select"><span>账号状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option value="启用">启用</option><option value="停用">停用</option></select></label>
        </template>
        <template v-else-if="activeTab === 'logs'">
          <label v-if="logKind === 'audit'" class="report-select"><span>操作角色</span><select v-model="roleFilter"><option value="all">全部角色</option><option v-for="role in logRoles" :key="role" :value="role">{{ role }}</option></select></label>
          <label v-else class="report-select"><span>日志类别</span><select v-model="logCategoryFilter"><option value="all">全部类别</option><option v-for="category in interfaceCategories" :key="category" :value="category">{{ category }}</option></select></label>
          <div v-if="logKind === 'audit'" class="report-date-range">
            <CalendarDays :size="14" /><span>操作日期</span>
            <input v-model="dateFrom" type="date" aria-label="日志日期开始" /><span>至</span><input v-model="dateTo" type="date" aria-label="日志日期结束" />
          </div>
        </template>
        <template v-else>
          <label class="report-select"><span>账号角色</span><select v-model="roleFilter"><option value="all">全部角色</option><option v-for="role in accountRoleOptions" :key="role.value" :value="role.value">{{ role.label }}</option></select></label>
          <label class="report-select"><span>客户端</span><select v-model="clientFilter"><option value="all">全部客户端</option><option value="pc">PC 端</option><option value="pda">PDA 端</option></select></label>
          <label class="report-select"><span>账号状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option value="启用">启用</option><option value="停用">停用</option></select></label>
        </template>
      </ReportFilterBar>
      <div v-if="activeTab === 'suppliers'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>供应商</th><th>分类</th><th>联系人</th><th>联系电话</th><th>标签模板</th><th>供应商账号</th><th>账号状态</th><th>创建时间</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="supplier in paged" :key="supplier.id" class="clickable-row" @click="selectedRecord = { type: 'suppliers', item: supplier }">
              <td><div class="cell-with-icon"><span class="mini-icon tone-clay"><Building2 :size="16" /></span><div><strong>{{ supplier.name }}</strong><span>{{ supplier.code }} · {{ supplier.id }}</span></div></div></td>
              <td>{{ supplier.category }}</td>
              <td>{{ supplier.contact }}</td>
              <td>{{ supplier.phone }}</td>
              <td><span class="status-pill tone-teal"><ShieldCheck :size="13" />{{ supplier.template }}</span></td>
              <td><span class="inline-code">{{ platform.accounts.find((a) => a.id === supplier.accountId)?.username }}</span></td>
              <td><span class="status-pill tone-success"><span class="pill-dot"></span>已分配 · 启用</span></td>
              <td class="muted-cell">{{ supplier.createdAt }}</td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'suppliers', item: supplier }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="activeTab === 'accounts'" class="table-wrap">
        <table class="data-table enterprise-table account-table">
          <thead><tr><th>登录账号 / 显示名称</th><th>角色</th><th>客户端</th><th>绑定供应商</th><th>初始密码</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="account in paged" :key="account.id" class="clickable-row" @click="selectedRecord = { type: 'accounts', item: account }">
              <td><div class="cell-with-icon"><span class="mini-icon" :class="`tone-${ROLE_META[account.role].tone}`"><Building2 v-if="account.role === 'supplier'" :size="16" /><UserRound v-else :size="16" /></span><div><strong>{{ account.displayName }}</strong><span>{{ account.username }} · {{ account.id }}</span></div></div></td>
              <td><span class="status-pill" :class="`tone-${ROLE_META[account.role].tone}`">{{ ROLE_META[account.role].label }}</span></td>
              <td><span class="status-pill" :class="account.client === 'pda' ? 'tone-blue' : 'tone-teal'">{{ account.client === 'pda' ? 'PDA 端' : 'PC 端' }}</span></td>
              <td>{{ supplierName(account) }}</td>
              <td><span class="inline-code">{{ account.initialPassword }}</span></td>
              <td><span class="status-pill" :class="account.status === '启用' ? 'tone-success' : 'tone-neutral'"><span class="pill-dot"></span>{{ account.status }}</span></td>
              <td><div class="table-actions"><button class="text-button" @click.stop="selectedRecord = { type: 'accounts', item: account }">详情</button><button v-if="account.client === 'pc'" class="text-button" @click.stop="pc.switchAccountById(account.id)">切换登录</button><span v-else class="muted-inline">PDA 端登录</span></div></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="logKind === 'audit'" class="table-wrap">
        <table class="data-table enterprise-table">
          <thead><tr><th>时间</th><th>操作人 / 角色</th><th>动作</th><th>详情</th><th>来源 IP</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="log in paged" :key="log.id" class="clickable-row" :class="{ 'row-new': log.time === '刚刚' }" @click="selectedRecord = { type: 'logs', item: log }">
              <td class="muted-cell">{{ log.time }}</td>
              <td><div class="cell-primary"><strong>{{ log.actor }}</strong><span>{{ log.role }}</span></div></td>
              <td>{{ log.action }}</td>
              <td>{{ log.detail }}</td>
              <td><span class="mono-tag">{{ log.ip }}</span></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'logs', item: log }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="table-wrap">
        <table class="data-table enterprise-table smart-interface-log-table">
          <thead><tr><th>时间 / 日志号</th><th>类别 / 方向</th><th>外部系统 / 关联对象</th><th>动作与请求摘要</th><th>结果 / 消息</th><th>请求 / 回执号</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="log in paged" :key="log.id" class="clickable-row" :class="{ 'row-new': log.time === '刚刚' }" @click="selectedRecord = { type: 'interface', item: log }">
              <td><div class="cell-primary"><strong>{{ log.time }}</strong><span>{{ log.id }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ log.category }}</strong><span>{{ log.direction }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ log.externalSystem }}</strong><span>{{ log.taskId || log.deviceCode || '系统' }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ log.action }}</strong><span>{{ log.payload }}</span></div></td>
              <td><span class="status-pill" :class="log.result.includes('失败') ? 'tone-red' : 'tone-green'">{{ log.result }}</span><small class="smart-log-message">{{ log.message }}</small></td>
              <td><div class="cell-primary"><span>{{ log.requestId || '—' }}</span><strong>{{ log.receiptId || '—' }}</strong></div></td>
              <td><button class="text-button" @click.stop="selectedRecord = { type: 'interface', item: log }">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>{{ activeTab === 'logs' ? '接口日志与操作日志分开留痕。任务创建、车辆下发、设备回传、回执执行、任务完成和设备同步均可查询；带“模拟”的外部结果为原型演示，不代表真实系统已接入。' : '账号即菜单边界：超级管理员看全局；手工仓管理员看手工仓菜单；智能仓管理员额外拥有任务管理、智能设备、任务看板、日志管理与完整库区模型；供应商账号只有工作台、销售订单、出库订单。' }}</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedRecord = null" />

    <Teleport to="body">
      <div v-if="addOpen" class="workspace-picker-backdrop" @click.self="addOpen = false">
        <section class="workspace-picker supplier-create-workspace supplier-modal">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="返回供应商维护" @click="addOpen = false"><UsersRound :size="19" /></button>
              <div><span class="panel-kicker">SUPPLIER + ACCOUNT</span><h2>新增供应商并分配账号</h2><p>维护供应商主档、协同范围和标准标签模板，保存后立即创建并绑定供应商 PC 账号。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><button class="button secondary small" aria-label="关闭供应商创建" @click="addOpen = false"><X :size="15" />关闭</button></div>
          </header>
          <div class="supplier-create-body">
            <section class="workspace-picker-panel supplier-create-panel">
              <div class="supplier-create-grid">
                <div class="supplier-form-main">
                  <div class="form-section-label"><span>供应商资料</span><small>编码用于账号前缀，保存后自动启用协同</small></div>
                  <div class="form-grid two">
                    <label class="form-field"><span>供应商编码</span><input v-model="form.code" type="text" /></label>
                    <label class="form-field"><span>供应商名称</span><input v-model="form.name" type="text" placeholder="例如 恒川精密五金有限公司" /></label>
                    <label class="form-field"><span>供应分类</span><select v-model="form.category"><option>金属结构件</option><option>标准件</option><option>橡塑密封件</option><option>包装材料</option><option>外协加工</option><option>其他物料</option></select></label>
                    <label class="form-field"><span>联系人</span><input v-model="form.contact" type="text" placeholder="联系人姓名" /></label>
                    <label class="form-field"><span>联系电话</span><input v-model="form.phone" type="text" placeholder="手机号或座机" /></label>
                    <label class="form-field"><span>标准标签模板</span><input value="STD-LBL / V3（随账号启用）" type="text" disabled /></label>
                  </div>
                  <div class="form-section-label account"><span>自动分配供应商账号</span><small>角色固定为“供应商账号”，只开放供应商协同菜单</small></div>
                  <div class="account-preview-box">
                    <div><span>登录账号</span><strong>{{ previewUsername }}</strong></div>
                    <div><span>初始密码</span><strong>{{ form.password }}</strong></div>
                    <div><span>可访问菜单</span><strong>工作台 · 销售订单 · 出库订单</strong></div>
                  </div>
                </div>
                <aside class="supplier-create-guide">
                  <div class="supplier-guide-head"><span><ShieldCheck :size="20" /></span><div><strong>账号与数据边界</strong><small>保存后立即生效，无需再次分配</small></div></div>
                  <div class="supplier-guide-item"><span>01</span><div><strong>自动创建登录账号</strong><p>按供应商编码生成唯一账号，初始密码统一为 Hx@123456。</p></div></div>
                  <div class="supplier-guide-item"><span>02</span><div><strong>仅开放三个协同菜单</strong><p>供应商只能访问工作台、销售订单、出库订单，不显示内部仓储、库存、采购与平台菜单。</p></div></div>
                  <div class="supplier-guide-item"><span>03</span><div><strong>严格按供应商隔离</strong><p>只加载当前供应商且内部已发布采购计划的订单，不暴露其他供应商行和未计划数量。</p></div></div>
                  <div class="modal-info"><LockKeyhole :size="17" /><span>保存成功后可直接查看账号凭据，或以该供应商身份进入门户验证菜单。</span></div>
                </aside>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><ShieldCheck :size="17" /><span>保存后将创建 <strong>{{ form.name || '新供应商' }}</strong> 主档，并自动分配账号 <strong>{{ previewUsername }}</strong>。</span></div>
            <div><button class="button secondary" @click="addOpen = false">取消</button><button class="button primary" @click="submitSupplier"><UserPlus :size="16" />保存并自动分配账号</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="created" class="workspace-picker-backdrop">
        <section class="workspace-picker account-created-workspace account-created-modal">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <div><span class="panel-kicker">SUPPLIER ACCOUNT READY</span><h2>供应商与账号已创建</h2><p>账号已绑定数据范围并启用，可直接复制凭据或以该供应商账号进入门户验证。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><button class="button secondary small" aria-label="关闭创建结果" @click="created = null"><X :size="15" />关闭</button></div>
          </header>
          <div class="account-created-workspace-body">
            <div class="workspace-picker-panel account-created-panel">
              <div class="account-created-copy">
                <div class="created-mark"><CheckCircle2 :size="34" /></div>
                <div><h2>{{ created.supplier.name }}</h2><p>已加入协同，供应商账号和门户菜单已同步生效。</p></div>
              </div>
              <div class="credential-card">
                <div><span>登录入口</span><strong>PC 端 · 供应商账号</strong></div>
                <div><span>账号</span><strong>{{ created.account.username }}</strong><button title="复制账号和初始密码" @click="copyAccount"><Copy :size="14" /></button></div>
                <div><span>初始密码</span><strong>{{ created.account.initialPassword }}</strong></div>
                <div><span>角色与菜单</span><strong>供应商账号 · 工作台 / 销售订单 / 出库订单</strong></div>
              </div>
            </div>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><ShieldCheck :size="17" /><span>供应商 <strong>{{ created.supplier.name }}</strong> 与账号 <strong>{{ created.account.username }}</strong> 已创建并启用。</span></div>
            <div><button class="button secondary" @click="created = null">留在当前账号</button><button class="button primary" @click="loginAsCreated"><Building2 :size="16" />以该供应商账号进入</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="accountCreateOpen" class="workspace-picker-backdrop" @click.self="accountCreateOpen = false">
        <section class="workspace-picker account-create-workspace">
          <header class="workspace-picker-head">
            <div class="workspace-picker-title">
              <button class="icon-button" aria-label="返回账号权限" @click="accountCreateOpen = false"><UsersRound :size="19" /></button>
              <div><span class="panel-kicker">ACCOUNT PROVISIONING</span><h2>新增账号</h2><p>选择账号角色后自动确定 PC 或 PDA 客户端，并按统一角色权限树开放菜单；供应商账号额外按供应商隔离数据。</p></div>
            </div>
            <div class="workspace-picker-head-actions"><span class="status-pill" :class="`tone-${accountRoleMeta?.tone || 'neutral'}`">{{ accountRoleMeta?.label || '账号' }}</span><button class="button secondary small" aria-label="关闭账号创建" @click="accountCreateOpen = false"><X :size="15" />关闭</button></div>
          </header>
          <div class="supplier-create-body">
            <section class="workspace-picker-panel supplier-create-panel">
              <div class="supplier-create-grid">
                <div class="supplier-form-main">
                  <div class="form-section-label"><span>登录与角色信息</span><small>登录账号全局唯一，客户端由角色自动决定</small></div>
                  <div class="form-grid two">
                    <label class="form-field"><span>登录账号 <b>*</b></span><input v-model="accountForm.username" type="text" placeholder="3–32 位字母、数字或下划线" /></label>
                    <label class="form-field"><span>显示名称 <b>*</b></span><input v-model="accountForm.displayName" type="text" placeholder="例如 质检作业员" /></label>
                    <label class="form-field"><span>账号角色 <b>*</b></span><select v-model="accountForm.role"><option v-for="role in accountRoleOptions" :key="role.value" :value="role.value">{{ role.label }}</option></select></label>
                    <label class="form-field"><span>登录客户端</span><input :value="accountRoleMeta?.client === 'pda' ? 'PDA 作业端' : 'PC 管理端'" type="text" disabled /></label>
                    <label v-if="accountForm.role === 'supplier'" class="form-field span-2"><span>绑定供应商 <b>*</b></span><select v-model="accountForm.supplierId"><option value="">请选择供应商</option><option v-for="supplier in platform.suppliers" :key="supplier.id" :value="supplier.id">{{ supplier.code }} · {{ supplier.name }}</option></select></label>
                    <label class="form-field"><span>初始密码 <b>*</b></span><input v-model="accountForm.initialPassword" type="text" /></label>
                    <label class="form-field"><span>账号状态</span><select v-model="accountForm.status"><option>启用</option><option>停用</option></select></label>
                  </div>
                  <div class="account-preview-box account-create-preview">
                    <div><span>登录账号</span><strong>{{ accountForm.username || '待填写' }}</strong></div>
                    <div><span>角色</span><strong>{{ accountRoleMeta?.label || '—' }}</strong></div>
                    <div><span>客户端</span><strong>{{ accountRoleMeta?.client?.toUpperCase() || '—' }}</strong></div>
                  </div>
                </div>
                <aside class="supplier-create-guide">
                  <div class="supplier-guide-head"><span><ShieldCheck :size="20" /></span><div><strong>{{ accountRoleMeta?.label || '账号' }}权限范围</strong><small>保存后立即出现在账号列表和登录页</small></div></div>
                  <div class="supplier-guide-item"><span>01</span><div><strong>菜单权限</strong><p>{{ accountScope }}</p></div></div>
                  <div class="supplier-guide-item"><span>02</span><div><strong>客户端约束</strong><p>{{ accountRoleMeta?.client === 'pda' ? '作业员账号只能从独立 PDA 登录，不能切换进入 PC 管理端。' : '管理与供应商账号从 PC 端登录；供应商账号只显示供应商协同菜单。' }}</p></div></div>
                  <div class="supplier-guide-item"><span>03</span><div><strong>凭据规则</strong><p>初始密码至少 6 位，演示环境直接展示在账号列表中；停用账号不可登录。</p></div></div>
                </aside>
              </div>
            </section>
          </div>
          <footer class="workspace-picker-foot import-modal-foot">
            <div><ShieldCheck :size="17" /><span>将创建 <strong>{{ accountForm.username || '新账号' }}</strong> · {{ accountRoleMeta?.label }} · {{ accountRoleMeta?.client?.toUpperCase() }} 端账号，状态 {{ accountForm.status }}。</span></div>
            <div><button class="button secondary" @click="accountCreateOpen = false">取消</button><button class="button primary" @click="submitAccount"><UserPlus :size="16" />保存并启用账号</button></div>
          </footer>
        </section>
      </div>
    </Teleport>

    <CsvImportModal
      :open="accountCsvOpen"
      title="批量导入账号"
      template-name="账号批量导入模板.csv"
      :columns="accountImportColumns"
      :sample-rows="accountImportSample"
      :instructions="accountImportInstructions"
      item-label="账号"
      @close="accountCsvOpen = false"
      @confirm="importAccountRows"
    />
  </section>
</template>
