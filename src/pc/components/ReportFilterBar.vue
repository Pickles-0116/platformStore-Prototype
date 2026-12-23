<script setup>
defineProps({
  resultCount: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  active: { type: Boolean, default: false },
})
const emit = defineEmits(['reset'])
</script>

<template>
  <div class="report-filter-bar">
    <div class="report-filter-controls"><slot /></div>
    <div class="report-filter-meta">
      <span>筛选结果 <strong>{{ resultCount }}</strong> / {{ total }} 条</span>
      <button v-if="active" type="button" class="text-button" @click="emit('reset')">重置筛选</button>
    </div>
  </div>
</template>
