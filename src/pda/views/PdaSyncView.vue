<script setup>
import { computed, inject } from 'vue'
import { CheckCircle2, CloudOff, Info, RefreshCw, Trash2, Wifi } from 'lucide-vue-next'
import { platform } from '../../shared/platformStore'

const pda = inject('pda')
const queue = computed(() => platform.syncQueue || [])
const offline = computed(() => Boolean(platform.pdaOffline))
const pending = computed(() => queue.value.filter((item) => item.status === '待同步'))
</script>

<template>
  <div class="pda-work pda-sync-page">
    <section class="pda-sync-status" :class="{ offline }">
      <span><CloudOff v-if="offline" :size="28" /><Wifi v-else :size="28" /></span>
      <div><small>当前网络模式</small><strong>{{ offline ? '离线作业' : '在线作业' }}</strong><p>{{ offline ? '扫码和数量校验可继续，提交动作进入本地待同步队列。' : '业务动作实时提交并同步到 PC、库存和任务中心。' }}</p></div>
      <button @click="pda.toggleOffline">{{ offline ? '恢复在线' : '模拟断网' }}</button>
    </section>
    <div class="pda-work-title"><div><span>本地待同步队列</span><small>断网期间暂存的业务动作</small></div><span class="pda-count-big">{{ pending.length }}</span></div>
    <div v-if="queue.length" class="pda-sync-list">
      <div v-for="item in queue" :key="item.id" class="pda-sync-row">
        <span :class="item.status === '已同步' ? 'done' : 'pending'"><CheckCircle2 :size="18" /></span>
        <div><small>{{ item.id }} · {{ item.time }}</small><strong>{{ item.label }}</strong><span>{{ item.action }} · {{ item.status }}</span></div>
      </div>
    </div>
    <div v-else class="pda-empty"><CheckCircle2 :size="31" /><strong>没有待同步数据</strong><span>切换为离线作业后完成的扫码提交会暂存在这里，恢复网络后统一同步。</span></div>
    <div class="pda-sync-actions">
      <button class="pda-secondary-btn" :disabled="!queue.length || offline" @click="pda.syncOfflineQueue"><RefreshCw :size="16" />恢复网络并同步</button>
      <button class="pda-secondary-btn" :disabled="!queue.length || offline" @click="pda.clearOfflineQueue"><Trash2 :size="16" />清空本地队列</button>
    </div>
    <div class="pda-input-note"><Info :size="15" /><span>演示口径：离线队列保存在当前浏览器，仅用于验证断网暂存、重连同步和幂等提交交互；真实部署需接入移动端数据库与后台幂等接口。</span></div>
  </div>
</template>
