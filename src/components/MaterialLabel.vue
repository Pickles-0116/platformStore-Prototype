<script setup>
import { computed } from 'vue'

const props = defineProps({
  code: { type: String, required: true },
  name: { type: String, required: true },
  spec: { type: String, default: '' },
  batch: { type: String, default: '' },
  order: { type: String, default: '' },
  supplier: { type: String, default: '' },
  printed: { type: Boolean, default: true },
})

const barcodeText = computed(() => {
  const tail = props.order.replace(/\D/g, '').slice(-6) || '260907'
  return `HX ${tail} ${props.code.replace(/[^A-Z0-9]/g, '').slice(-6)}`
})
</script>

<template>
  <div class="material-label" :class="{ 'is-unprinted': !printed }">
    <div class="label-head">
      <div class="label-brand">
        <span class="label-logo">HX</span>
        <strong>衡序 · 仓储标识</strong>
      </div>
      <span>STD-LBL / V3</span>
    </div>
    <div class="label-main">
      <div class="label-name">{{ name }}</div>
      <div class="label-spec">{{ spec }}</div>
      <div class="label-fields">
        <div>
          <span>物料编码</span>
          <strong>{{ code }}</strong>
        </div>
        <div>
          <span>批次</span>
          <strong>{{ batch }}</strong>
        </div>
        <div v-if="order">
          <span>来源单据</span>
          <strong>{{ order }}</strong>
        </div>
        <div v-if="supplier">
          <span>供应商</span>
          <strong>{{ supplier }}</strong>
        </div>
      </div>
    </div>
    <div class="label-barcode">
      <div class="barcode-bars" aria-hidden="true"></div>
      <span>{{ barcodeText }}</span>
    </div>
    <div class="label-foot">
      <span>扫码收货 · 批次追溯</span>
      <span>{{ printed ? '标准标签' : '待打印预览' }}</span>
    </div>
    <div v-if="!printed" class="label-watermark">待打印</div>
  </div>
</template>
