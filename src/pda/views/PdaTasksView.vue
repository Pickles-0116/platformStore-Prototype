<script setup>
import { computed, inject, ref } from 'vue'
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ClipboardCheck,
  ListChecks,
  PackageCheck,
  Route,
  TriangleAlert,
} from 'lucide-vue-next'
import { platform, startWorkTask } from '../../shared/platformStore'

const pda = inject('pda')
const filter = ref('all')
const iconMap = { receive: ArrowDownToLine, qc: ClipboardCheck, putaway: PackageCheck, outbound: ArrowUpFromLine, transfer: Route, stocktake: ListChecks, confirm: ClipboardCheck, takeover: TriangleAlert }
const allTasks = computed(() => platform.workTasks.filter((task) => task.assigneeId === pda.account.value.id && !['已完成', '已取消'].includes(task.status)))
const newCount = computed(() => allTasks.value.filter((task) => task.isNew).length)
const tasks = computed(() => allTasks.value.filter((task) => filter.value === 'all' || task.status === filter.value).sort((left, right) => Number(right.priority === '紧急') - Number(left.priority === '紧急') || Number(right.isNew) - Number(left.isNew)))

function executeTask(task) {
  const result = startWorkTask(task.id, pda.account.value.id, pda.account.value.displayName)
  if (!result.ok) {
    pda.notify(result.message, 'danger')
    return
  }
  pda.notify(`已接收任务 ${task.id}：${task.title}`, 'info')
  pda.navigate(task.targetView)
}
</script>

<template>
  <div class="pda-work pda-task-center">
    <div class="pda-work-title"><div><span>我的个人任务</span><small>{{ pda.account.value.displayName }} · 只显示指派给当前账号的任务</small></div><span class="pda-count-big">{{ allTasks.length }}</span></div>
    <section v-if="newCount" class="pda-personal-banner fresh"><span><ClipboardCheck :size="19" /></span><div><strong>收到 {{ newCount }} 项新任务</strong><small>可以按自己的节奏选择执行顺序，点击任务即接收并进入作业页</small></div></section>
    <div class="pda-task-filters"><button v-for="item in [['all', '全部'], ['待执行', '待执行'], ['进行中', '进行中']]" :key="item[0]" :class="{ active: filter === item[0] }" @click="filter = item[0]">{{ item[1] }}<span>{{ item[0] === 'all' ? allTasks.length : allTasks.filter((task) => task.status === item[0]).length }}</span></button></div>
    <div v-if="tasks.length" class="pda-task-list">
      <button v-for="task in tasks" :key="task.id" class="pda-task-card personal" :class="{ fresh: task.isNew, urgent: task.priority === '紧急' }" @click="executeTask(task)">
        <span class="pda-task-icon" :class="`tone-${task.tone}`"><component :is="iconMap[task.type]" :size="19" /></span>
        <span class="pda-task-copy">
          <small>{{ task.id }} · {{ task.sourceOrderId }} · {{ task.status }}<b v-if="task.isNew">新任务</b><b v-else-if="task.priority === '紧急'">紧急</b></small>
          <strong>{{ task.title }}</strong><span>{{ task.description }}</span><em>触发规则：{{ task.triggerRule }}</em>
        </span>
        <ArrowRight :size="17" />
      </button>
    </div>
    <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前筛选下没有任务</strong><span>新的任务会在单据状态变化或 PC 转派后立即出现在这里。</span><button class="pda-secondary-btn" @click="pda.navigate('home')">返回作业首页</button></div>
  </div>
</template>
