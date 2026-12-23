<script setup>
import { computed, inject, ref, watch } from 'vue'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Download,
  Info,
  ListChecks,
  PackageCheck,
  Route,
  Search,
  TriangleAlert,
  UserRound,
  Warehouse,
  X,
} from 'lucide-vue-next'
import { accountById, assignWorkTask, platform, warehouseById } from '../../shared/platformStore'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { matchesDateRange, textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const scope = ref('all')
const query = ref('')
const statusFilter = ref('all')
const typeFilter = ref('all')
const assigneeFilter = ref('all')
const warehouseFilter = ref('all')
const dateFrom = ref('')
const dateTo = ref('')
const selectedTask = ref(null)

const typeMeta = {
  receive: { label: '收货', tone: 'blue', icon: ArrowDownToLine, rule: '入库订单进入待收货、部分收货或在途待收货时触发' },
  qc: { label: '质检', tone: 'amber', icon: ClipboardCheck, rule: '收货完成且存在需检数量时触发' },
  putaway: { label: '上架', tone: 'green', icon: PackageCheck, rule: '质检合格或免检且存在待上架数量时触发' },
  outbound: { label: '出库', tone: 'blue', icon: ArrowUpFromLine, rule: '出库订单创建或进入待拣货状态时触发' },
  transfer: { label: '调拨', tone: 'amber', icon: Route, rule: '调拨订单进入待执行状态时触发' },
  stocktake: { label: '盘点', tone: 'blue', icon: ListChecks, rule: '盘点任务下发并进入待盘点状态时触发' },
  takeover: { label: '异常接管', tone: 'red', icon: TriangleAlert, rule: '智能仓设备任务异常挂起时触发' },
  confirm: { label: '到位确认', tone: 'teal', icon: ClipboardCheck, rule: '智能仓搬运任务到位且完成规则要求人工点数或复核时触发' },
}
const operatorAccounts = computed(() => platform.accounts.filter((account) => account.client === 'pda' && account.status === '启用'))
const scopedTasks = computed(() => (scope.value === 'mine' ? platform.workTasks.filter((task) => task.assigneeId === pc.account.value.id) : platform.workTasks))
const filteredTasks = computed(() =>
  scopedTasks.value.filter((task) => {
    const assignee = accountById(task.assigneeId)
    return (
      textMatch(query.value, [task.id, task.sourceOrderId, task.title, task.description, task.typeLabel, assignee?.displayName, assignee?.username, warehouseById(task.warehouseId)?.name]) &&
      (statusFilter.value === 'all' || task.status === statusFilter.value) &&
      (typeFilter.value === 'all' || task.type === typeFilter.value) &&
      (assigneeFilter.value === 'all' || task.assigneeId === assigneeFilter.value) &&
      (warehouseFilter.value === 'all' || task.warehouseId === warehouseFilter.value) &&
      matchesDateRange(task.updatedAt || task.createdAt, dateFrom.value, dateTo.value)
    )
  }),
)
const { page, pageSize, paged, total } = usePagination(filteredTasks, 10)
const filtersActive = computed(() => Boolean(query.value || statusFilter.value !== 'all' || typeFilter.value !== 'all' || assigneeFilter.value !== 'all' || warehouseFilter.value !== 'all' || dateFrom.value || dateTo.value))
watch([scope, query, statusFilter, typeFilter, assigneeFilter, warehouseFilter, dateFrom, dateTo], () => {
  page.value = 1
})

function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
  typeFilter.value = 'all'
  assigneeFilter.value = 'all'
  warehouseFilter.value = 'all'
  dateFrom.value = ''
  dateTo.value = ''
}
function reassign(task, event) {
  const result = assignWorkTask(task.id, event.target.value, pc.account.value.displayName)
  if (!result.ok) {
    pc.notify(result.message, 'danger')
    event.target.value = task.assigneeId
    return
  }
  pc.notify(`${task.id} 已转派给 ${accountById(event.target.value)?.displayName}，PDA 将收到新任务提醒`, 'success')
}
function exportTasks() {
  const rows = filteredTasks.value.map((task) => {
    const meta = typeMeta[task.type]
    return [task.id, meta?.label || task.type, task.title, task.description, task.sourceType, task.sourceOrderId, accountById(task.assigneeId)?.displayName || '未指派', accountById(task.assigneeId)?.username || '', warehouseById(task.warehouseId)?.name || '', task.priority, task.status, task.triggerRule, task.createdAt, task.updatedAt, task.completedAt || '', task.completedBy || '']
  })
  downloadCsv('个人任务中心.csv', ['任务号', '任务类型', '任务标题', '任务说明', '来源类型', '来源单据', '执行人', '执行账号', '仓库', '优先级', '状态', '触发规则', '触发时间', '更新时间', '完成时间', '完成人'], rows)
  pc.notify(`已导出 ${rows.length} 条任务记录`, 'success')
}

const detailConfig = computed(() => {
  const task = selectedTask.value
  if (!task) return null
  const meta = typeMeta[task.type]
  const assignee = accountById(task.assigneeId)
  return {
    eyebrow: 'PERSONAL TASK DETAIL',
    title: task.id,
    subtitle: `${task.title} · ${task.sourceOrderId}`,
    status: task.status,
    statusTone: task.status === '已完成' ? 'success' : task.status === '进行中' ? 'blue' : task.priority === '紧急' ? 'red' : 'amber',
    statusNote: `指派给 ${assignee?.displayName || '未指派'} · 最近更新 ${task.updatedAt || task.createdAt}`,
    metrics: [{ label: '任务类型', value: meta?.label || task.type }, { label: '执行人', value: assignee?.displayName || '未指派' }, { label: '优先级', value: task.priority }, { label: '来源单据', value: task.sourceOrderId }],
    mainTitle: '任务触发与执行信息',
    mainSubtitle: `${task.sourceType} · ${task.sourceOrderId} · ${warehouseById(task.warehouseId)?.name || '—'}`,
    cards: [
      { index: '01', title: task.title, subtitle: task.description, badge: meta?.label, badgeTone: meta?.tone, fields: [{ label: '来源类型', value: task.sourceType }, { label: '来源单据', value: task.sourceOrderId }, { label: '仓库', value: warehouseById(task.warehouseId)?.name || '—' }, { label: '优先级', value: task.priority }] },
      { index: '02', title: '触发规则', subtitle: '业务单据状态变化自动生成，不需要人工重复建待办', badge: '自动触发', fields: [{ label: '触发条件', value: task.triggerRule, wide: true }, { label: '接收方式', value: '指派到个人账号后推送 PDA 我的任务' }, { label: '执行入口', value: meta?.icon || '—' }, { label: '关闭规则', value: '来源单据完成当前阶段后自动关闭并触发下一任务' }] },
      { index: '03', title: '执行轨迹', subtitle: assignee?.displayName || '未指派', badge: task.status, fields: [{ label: '执行人', value: assignee?.displayName || '未指派' }, { label: '创建时间', value: task.createdAt }, { label: '开始执行', value: task.startedAt || '—' }, { label: '完成时间', value: task.completedAt || '—' }, { label: '完成人', value: task.completedBy || '—' }] },
    ],
    fields: [{ label: '任务号', value: task.id }, { label: '状态', value: task.status }, { label: '执行账号', value: assignee?.username || '—' }, { label: '来源', value: task.sourceOrderId }],
    relatedTitle: '任务逻辑',
    relatedFields: [{ label: '下发方式', value: '单据状态自动触发 + 默认作业员指派' }, { label: '转派方式', value: 'PC 任务中心可改派给其他启用 PDA 账号' }, { label: 'PDA 行为', value: '收到新任务提醒 → 点击接收 → 进入对应作业页执行' }],
    timeline: [
      { time: task.createdAt, text: `触发任务 ${task.id} 并指派给 ${assignee?.displayName || '未指派'}`, tone: meta?.tone || 'blue' },
      ...(task.startedAt ? [{ time: task.startedAt, text: `${assignee?.displayName || '执行人'} 在 PDA 接收并开始执行`, tone: 'blue' }] : []),
      ...(task.completedAt ? [{ time: task.completedAt, text: `${task.completedBy || '系统'} 完成并关闭任务`, tone: 'green' }] : []),
    ],
  }
})
</script>

<template>
  <section class="view-stack task-center-view">
    <div class="page-heading">
      <div>
        <div class="eyebrow">总览 · 事件驱动个人任务</div>
        <h1>任务中心</h1>
        <p>业务单据状态变化自动触发任务并指派到个人；PC 负责总览、转派和监控，PDA 只接收当前账号任务并及时执行。</p>
      </div>
      <div class="page-actions"><button class="button secondary" @click="exportTasks"><Download :size="16" />导出当前任务</button></div>
    </div>

    <section class="panel task-rule-panel">
      <div class="panel-head"><div><span class="panel-kicker">TRIGGER RULES</span><h2>任务下发与触发逻辑</h2></div><span class="status-pill tone-teal">单据状态驱动</span></div>
      <div class="task-rule-grid">
        <div v-for="(meta, key) in typeMeta" :key="key"><span :class="`tone-${meta.tone}`"><component :is="meta.icon" :size="17" /></span><div><strong>{{ meta.label }}</strong><small>{{ meta.rule }}</small></div></div>
      </div>
      <div class="task-flow-line"><span>PC / 上游状态变化</span><i>→</i><span>触发任务并指派个人</span><i>→</i><span>PDA 收到新任务通知</span><i>→</i><span>接收并开始执行</span><i>→</i><span>业务完成后自动关闭并触发下一环节</span></div>
    </section>

    <section class="panel module-panel">
      <div class="task-scope-bar">
        <div class="ledger-tabs"><button :class="{ active: scope === 'all' }" @click="scope = 'all'">任务调度总览 <span>{{ platform.workTasks.length }}</span></button><button :class="{ active: scope === 'mine' }" @click="scope = 'mine'">我的个人任务 <span>{{ platform.workTasks.filter((task) => task.assigneeId === pc.account.value.id).length }}</span></button></div>
        <span>当前账号：{{ pc.account.value.displayName }} · {{ pc.role.value === 'super_admin' ? '可查看全部并转派' : '仅查看可管理任务' }}</span>
      </div>
      <ReportFilterBar :result-count="filteredTasks.length" :total="scopedTasks.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索任务号、来源单据、任务内容、执行人、账号或仓库" /><button v-if="query" type="button" aria-label="清空任务搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option value="待执行">待执行</option><option value="进行中">进行中</option><option value="已完成">已完成</option></select></label>
        <label class="report-select"><span>任务类型</span><select v-model="typeFilter"><option value="all">全部类型</option><option v-for="(meta, key) in typeMeta" :key="key" :value="key">{{ meta.label }}</option></select></label>
        <label class="report-select"><span>执行人</span><select v-model="assigneeFilter"><option value="all">全部执行人</option><option v-for="account in operatorAccounts" :key="account.id" :value="account.id">{{ account.displayName }} · {{ account.username }}</option></select></label>
        <label class="report-select"><span>仓库</span><select v-model="warehouseFilter"><option value="all">全部仓库</option><option v-for="warehouse in platform.warehouses" :key="warehouse.id" :value="warehouse.id">{{ warehouse.name }}</option></select></label>
      </ReportFilterBar>
      <div v-if="scope === 'mine' && !filteredTasks.length" class="empty-state task-empty"><span><UserRound :size="24" /></span><strong>当前 PC 账号没有个人执行任务</strong><p>现场执行任务默认指派到 PDA 作业员账号；如果后续配置 PC 审核或复核任务，会在这里接收。</p></div>
      <div v-else class="table-wrap">
        <table class="data-table enterprise-table task-table">
          <thead><tr><th>任务号 / 类型</th><th>任务内容 / 来源</th><th>触发规则</th><th>执行人 / 转派</th><th>仓库</th><th>优先级</th><th>状态</th><th>更新时间</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="task in paged" :key="task.id" class="clickable-row" :class="{ 'task-new-row': task.isNew && task.status === '待执行' }" @click="selectedTask = task">
              <td><div class="cell-primary"><strong>{{ task.id }}</strong><span>{{ typeMeta[task.type]?.label }} · {{ task.sourceType }}</span></div></td>
              <td><div class="cell-primary task-copy-cell"><strong>{{ task.title }}</strong><span>{{ task.description }} · {{ task.sourceOrderId }}</span></div></td>
              <td><div class="cell-primary task-rule-cell"><span>{{ task.triggerRule }}</span></div></td>
              <td><div v-if="!['已完成', '已取消'].includes(task.status)" @click.stop><select class="task-assignee-select" :value="task.assigneeId" :aria-label="`转派任务 ${task.id}`" @change="reassign(task, $event)"><option v-for="account in operatorAccounts" :key="account.id" :value="account.id">{{ account.displayName }} · {{ account.username }}</option></select></div><span v-else>{{ accountById(task.assigneeId)?.displayName || '—' }}</span></td>
              <td>{{ warehouseById(task.warehouseId)?.name || '—' }}</td>
              <td><span class="status-pill" :class="task.priority === '紧急' ? 'tone-red' : task.priority === '优先' ? 'tone-amber' : 'tone-neutral'">{{ task.priority }}</span></td>
              <td><span class="status-pill" :class="task.status === '已完成' ? 'tone-success' : task.status === '进行中' ? 'tone-blue' : 'tone-amber'"><span v-if="task.isNew && task.status === '待执行'" class="pill-dot"></span>{{ task.status }}</span></td>
              <td class="muted-cell">{{ task.updatedAt || task.createdAt }}</td>
              <td><button class="text-button" @click.stop="selectedTask = task">详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>

    <div class="module-note"><Info :size="16" /><span>任务不是独立手工待办：来源单据完成后系统自动关闭当前任务并触发下一任务。PC 可转派，PDA 只能看到并执行指派给当前账号的任务。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedTask = null" />
  </section>
</template>
