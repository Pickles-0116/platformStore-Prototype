<script setup>
import { computed, inject, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  Info,
  MapPin,
  ShieldAlert,
  TriangleAlert,
  UserCog,
} from 'lucide-vue-next'
import {
  platform,
  takeoverSmartException,
} from '../../shared/platformStore'

const pda = inject('pda')
const selectedId = ref('')
const resultNote = ref('')
const exceptions = computed(() => platform.tasks.filter((t) => t.status === 'exception'))
const selected = computed(() => platform.tasks.find((t) => t.id === selectedId.value))

function pick(task) {
  selectedId.value = task.id
  resultNote.value = ''
}
function submit() {
  const result = takeoverSmartException(selected.value.id, pda.account.value.displayName, resultNote.value)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`${selected.value.id} 已由人工接管，车辆 ${selected.value.deviceCode || selected.value.device || ''} 已释放；请现场核实并在 PC 任务管理继续处理`, 'warning')
  selectedId.value = ''
}
</script>

<template>
  <div class="pda-work">
    <template v-if="!selected">
      <div class="pda-work-title"><div><span>异常接管</span><small>设备或人工上报异常后在此接管，任务号和原异常保留</small></div><span class="pda-count-big red">{{ exceptions.length }}</span></div>
      <div v-if="exceptions.length" class="pda-work-list">
        <button v-for="task in exceptions" :key="task.id" class="pda-work-card clickable danger" @click="pick(task)">
          <span class="pda-task-icon tone-red"><TriangleAlert :size="21" /></span>
          <span class="pda-task-copy"><small>{{ task.id }} · {{ task.exceptionId }}</small><strong>{{ task.title }}</strong><span>{{ task.exceptionReason || task.note }}</span><em>{{ task.deviceCode || task.device }} · {{ task.fromLabel || task.from }} → {{ task.toLabel || task.to }}</em></span>
          <span class="pda-chevron"><ChevronRight :size="18" /></span>
        </button>
      </div>
      <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>当前没有异常任务</strong><span>车辆取空、取错、数量不符或设备故障时会出现在这里。</span><button class="pda-secondary-btn" @click="pda.navigate('home')"><ArrowLeft :size="16" />返回作业首页</button></div>
    </template>

    <template v-else>
      <button class="pda-inline-back" @click="selectedId = ''"><ArrowLeft :size="16" />返回异常任务</button>
      <section class="pda-exception-card">
        <div class="pda-exception-icon"><ShieldAlert :size="30" /></div>
        <span class="pda-order-id">{{ selected.exceptionId }}</span>
        <h2>{{ selected.title }}<template v-if="selected.cargoUnit"> × {{ selected.cargoQty }} {{ selected.cargoUnit }}</template><template v-else-if="(selected.lines?.length || 0) > 1"> · {{ selected.lineCount }} 行物料</template></h2>
        <p>{{ selected.exceptionReason || selected.note }}</p>
        <div class="pda-exception-meta">
          <div><Bot :size="16" /><span>挂起车辆</span><strong>{{ selected.deviceCode || selected.device }}</strong></div>
          <div><MapPin :size="16" /><span>任务起点</span><strong>{{ selected.fromLabel || selected.from }}</strong></div>
        </div>
      </section>
      <section class="pda-form-card">
        <div class="pda-takeover-steps">
          <div><span>1</span><div><strong>现场核实实物</strong><small>检查库位/容器货物是否被提前拿走、放错或标签不符</small></div></div>
          <div><span>2</span><div><strong>接管为人工任务</strong><small>设备挂起状态转为人工处理，释放 AGV 运力</small></div></div>
          <div><span>3</span><div><strong>在 PC 任务管理继续处理</strong><small>重新指派车辆、人工完成或取消，保留异常记录</small></div></div>
        </div>
        <label class="pda-smart-form"><span>现场核实结果（可选）</span><input v-model="resultNote" placeholder="如：货物在相邻库位找到、标签不符等" /></label>
        <div class="pda-input-note warning"><Info :size="15" /><span>接管动作不会直接扣减或增加库存；异常核实结果由后续重派、人工完成或取消确认。</span></div>
      </section>
      <button class="pda-primary-btn large red sticky-action" @click="submit"><UserCog :size="20" />人工接管任务并释放车辆<ArrowRight :size="18" /></button>
    </template>
  </div>
</template>
