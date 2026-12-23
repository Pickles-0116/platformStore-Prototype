<script setup>
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

const props = defineProps({
  page: { type: Number, required: true },
  pageSize: { type: Number, required: true },
  total: { type: Number, required: true },
})
const emit = defineEmits(['update:page', 'update:pageSize'])
const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const sizeOptions = computed(() => [...new Set([5, 10, 20, 50, 100, props.pageSize])].sort((a, b) => a - b))
const from = computed(() => (props.total ? (props.page - 1) * props.pageSize + 1 : 0))
const to = computed(() => Math.min(props.page * props.pageSize, props.total))
const pages = computed(() => {
  const all = Array.from({ length: totalPages.value }, (_, index) => index + 1)
  if (all.length <= 7) return all
  const set = new Set([1, totalPages.value, props.page - 1, props.page, props.page + 1])
  return all.filter((page) => set.has(page))
})

function changeSize(event) {
  emit('update:pageSize', Number(event.target.value))
  emit('update:page', 1)
}
</script>

<template>
  <div class="table-pager">
    <div class="pager-summary">第 {{ from }}–{{ to }} 条，共 {{ total }} 条</div>
    <div class="pager-controls">
      <label>每页 <select :value="pageSize" @change="changeSize"><option v-for="size in sizeOptions" :key="size" :value="size">{{ size }}</option></select> 条</label>
      <button :disabled="page <= 1" aria-label="上一页" @click="emit('update:page', page - 1)"><ChevronLeft :size="15" /></button>
      <template v-for="(item, index) in pages" :key="item">
        <span v-if="index > 0 && item - pages[index - 1] > 1" class="pager-gap">…</span>
        <button :class="{ active: item === page }" @click="emit('update:page', item)">{{ item }}</button>
      </template>
      <button :disabled="page >= totalPages" aria-label="下一页" @click="emit('update:page', page + 1)"><ChevronRight :size="15" /></button>
    </div>
  </div>
</template>
