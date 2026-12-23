<script setup>
import { computed, inject, reactive, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  Container,
  PackageOpen,
  QrCode,
  Unlink,
} from 'lucide-vue-next'
import {
  bindContainer,
  platform,
  productById,
  unbindContainer,
} from '../../shared/platformStore'

const pda = inject('pda')
const mode = ref('bind')
const bindForm = reactive({ containerCode: '', productId: 'p1', batch: 'L260907-A', qty: 10, locationId: 'lA02' })
const unbindCode = ref('')
const freeContainers = computed(() => platform.containers.filter((container) => container.status === '空闲'))
const occupiedContainers = computed(() => platform.containers.filter((container) => container.status === '占用' && container.productId))
const productsWithLooseStock = computed(() => platform.products.slice(0, 32))
const locationOptions = computed(() => platform.locations.map((location) => ({ id: location.id, label: `${platform.warehouses.find((warehouse) => warehouse.id === platform.areas.find((area) => area.id === location.areaId)?.warehouseId)?.name || ''} · ${location.code}`, location })))

function chooseContainer(container) {
  if (mode.value === 'bind') {
    bindForm.containerCode = container.code
    const bound = container.status === '占用'
    if (bound) bindForm.containerCode = ''
  } else {
    unbindCode.value = container.code
  }
}
function submitBind() {
  const result = bindContainer({ ...bindForm }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`绑定成功：${result.container.code} ← ${result.product.name} × ${result.qty}${result.product.unit}，批次 ${result.batch}`, 'success')
  bindForm.containerCode = ''
}
function submitUnbind() {
  const result = unbindContainer({ containerCode: unbindCode.value }, pda.account.value.displayName)
  if (!result.ok) return pda.notify(result.message, 'danger')
  pda.notify(`解绑成功：${result.container.code} 已空闲，${result.product?.name || '货物'} × ${result.qty} 留在原库位`, 'success')
  unbindCode.value = ''
}
</script>

<template>
  <div class="pda-work pda-container-view">
    <div class="pda-work-title"><div><span>容器绑定 / 解绑</span><small>容器绑定表示货物放置在容器上，可直接整容器搬运</small></div><span class="pda-count-big teal">{{ occupiedContainers.length }}</span></div>
    <div class="pda-mode-tabs">
      <button :class="{ active: mode === 'bind' }" @click="mode = 'bind'"><Container :size="16" />容器绑定</button>
      <button :class="{ active: mode === 'unbind' }" @click="mode = 'unbind'"><Unlink :size="16" />容器解绑</button>
    </div>

    <template v-if="mode === 'bind'">
      <section class="pda-form-card pda-smart-form">
        <div class="pda-smart-scan-row"><span class="tone-teal"><QrCode :size="19" /></span><div><small>当前绑定容器</small><strong>{{ bindForm.containerCode || '请从下方空闲容器选择或输入编码' }}</strong></div></div>
        <label><span>容器编码</span><input v-model="bindForm.containerCode" placeholder="如 CNT-P-004" /></label>
        <label><span>商品</span><select v-model="bindForm.productId"><option v-for="product in productsWithLooseStock" :key="product.id" :value="product.id">{{ product.code }} · {{ product.name }}</option></select></label>
        <div class="pda-smart-form-pair">
          <label><span>批次</span><input v-model="bindForm.batch" /></label>
          <label><span>绑定数量</span><input v-model.number="bindForm.qty" type="number" min="1" /></label>
        </div>
        <label><span>货物所在库位</span><select v-model="bindForm.locationId"><option v-for="item in locationOptions" :key="item.id" :value="item.id">{{ item.label }}</option></select></label>
        <div class="pda-input-note"><Box :size="15" /><span>从所选库位的散货库存中取出一部分装入容器；库存总量不变，只把货物从“散货”变为“容器绑定”。可在 PC 新建任务时选择“容器搬运”。</span></div>
        <button class="pda-primary-btn large" @click="submitBind"><Container :size="19" />确认绑定容器<ArrowRight :size="17" /></button>
      </section>
      <div class="pda-smart-list-title"><span>空闲容器</span><small>{{ freeContainers.length }} 个可绑定</small></div>
      <div class="pda-smart-chip-list">
        <button v-for="container in freeContainers" :key="container.id" :class="{ active: bindForm.containerCode === container.code }" @click="chooseContainer(container)"><Container :size="17" /><span><strong>{{ container.code }}</strong><small>{{ container.type }} · {{ container.capacity }}</small></span></button>
      </div>
    </template>

    <template v-else>
      <section class="pda-form-card pda-smart-form">
        <div class="pda-smart-scan-row"><span class="tone-amber"><PackageOpen :size="19" /></span><div><small>待解绑容器</small><strong>{{ unbindCode || '请选择已绑定货物的占用容器' }}</strong></div></div>
        <label><span>容器编码</span><input v-model="unbindCode" placeholder="如 CNT-P-002" /></label>
        <div class="pda-input-note warning"><CheckCircle2 :size="15" /><span>解绑表示货物从容器卸下：库存转为同库位散货，容器恢复空闲。正在被未完成任务使用的容器不能解绑。</span></div>
        <button class="pda-primary-btn large amber-red" @click="submitUnbind"><Unlink :size="19" />确认解绑容器<ArrowRight :size="17" /></button>
      </section>
      <div class="pda-smart-list-title"><span>已绑定货物的容器</span><small>{{ occupiedContainers.length }} 个占用</small></div>
      <div class="pda-smart-chip-list occupied">
        <button v-for="container in occupiedContainers" :key="container.id" :class="{ active: unbindCode === container.code }" @click="chooseContainer(container)"><Container :size="17" /><span><strong>{{ container.code }}</strong><small>{{ productById(container.productId)?.name }} × {{ container.qty }} · {{ platform.locations.find((item) => item.id === container.locationId)?.code }}</small></span></button>
      </div>
    </template>
  </div>
</template>
