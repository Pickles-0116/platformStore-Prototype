<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import {
  BatteryMedium,
  Bot,
  CheckCircle2,
  Download,
  Eye,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Truck,
  X,
  Zap,
} from 'lucide-vue-next'
import {
  createSmartDevice,
  platform,
  syncSmartDevices,
} from '../../shared/platformStore'
import ReportFilterBar from '../components/ReportFilterBar.vue'
import TablePager from '../components/TablePager.vue'
import DetailWorkspace from '../components/DetailWorkspace.vue'
import { downloadCsv, usePagination } from '../../shared/tableTools'
import { textMatch } from '../../shared/reportFilters'

const pc = inject('pc')
const statusCopy = {
  idle: ['待命', 'green'],
  assigned: ['已分配', 'blue'],
  running: ['执行中', 'teal'],
  exception: ['异常', 'red'],
  charging: ['充电', 'amber'],
  offline: ['离线', 'neutral'],
  maintenance: ['维修', 'neutral'],
}
const query = ref('')
const typeFilter = ref('all')
const statusFilter = ref('all')
const sourceFilter = ref('all')
const selectedDevice = ref(null)
const createOpen = ref(false)
const form = reactive({ code: '', name: '', type: 'latent', model: 'F3', loadKg: 500, battery: 100, position: '待命区', supportsDirect: true })

const typeOptions = computed(() => [...new Set(platform.devices.map((device) => device.typeLabel).filter(Boolean))])
const filteredDevices = computed(() =>
  [...platform.devices]
    .sort((left, right) => String(left.code).localeCompare(String(right.code)))
    .filter((device) =>
      textMatch(query.value, [device.code, device.name, device.typeLabel, device.model, device.position || device.locationLabel, device.taskId]) &&
      (typeFilter.value === 'all' || device.typeLabel === typeFilter.value) &&
      (statusFilter.value === 'all' || device.status === statusFilter.value) &&
      (sourceFilter.value === 'all' || device.source === sourceFilter.value),
    ),
)
const { page, pageSize, paged, total } = usePagination(filteredDevices, 10)
const filtersActive = computed(() => Boolean(query.value || typeFilter.value !== 'all' || statusFilter.value !== 'all' || sourceFilter.value !== 'all'))
watch([query, typeFilter, statusFilter, sourceFilter], () => {
  page.value = 1
})

function statusLabel(status) {
  return statusCopy[status]?.[0] || status
}
function statusTone(status) {
  return statusCopy[status]?.[1] || 'neutral'
}
function resetFilters() {
  query.value = ''
  typeFilter.value = 'all'
  statusFilter.value = 'all'
  sourceFilter.value = 'all'
}
function submitDevice() {
  const result = createSmartDevice({ ...form }, pc.account.value.displayName)
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`设备 ${result.device.code} 已新增，来源为手工维护`, 'success')
  Object.assign(form, { code: '', name: '', type: 'latent', model: 'F3', loadKg: 500, battery: 100, position: '待命区', supportsDirect: true })
  createOpen.value = false
}
function syncDevices() {
  const result = syncSmartDevices('模拟设备接口')
  if (!result.ok) return pc.notify(result.message, 'danger')
  pc.notify(`模拟外部设备接口已同步 ${result.count} 台设备，日志已写入日志管理`, 'info')
}
function exportDevices() {
  downloadCsv('智能设备台账.csv', ['车辆编码', '车辆名称', '设备类型', '型号', '额定载重kg', '支持直接搬运', '运行状态', '在线状态', '电量', '当前位置', '当前任务', '来源', '外部系统标识', '最后同步'], filteredDevices.value.map((device) => [device.code, device.name, device.typeLabel, device.model, device.loadKg, device.supportsDirect ? '是' : '否', statusLabel(device.status), device.onlineStatus, device.battery, device.position || device.locationLabel, device.taskId || '', device.source, device.externalId || '', device.syncTime || '']))
  pc.notify(`已导出 ${filteredDevices.value.length} 台设备`, 'success')
}
const detailConfig = computed(() => {
  const device = selectedDevice.value
  if (!device) return null
  return {
    eyebrow: 'SMART DEVICE DETAIL',
    title: device.code,
    subtitle: `${device.name} · ${device.typeLabel} · ${device.model}`,
    status: statusLabel(device.status),
    statusTone: device.status === 'idle' ? 'success' : device.status === 'exception' ? 'red' : device.status === 'charging' ? 'amber' : 'blue',
    statusNote: `${device.position || device.locationLabel} · 电量 ${device.battery}% · ${device.taskId ? `当前任务 ${device.taskId}` : '当前无任务'}`,
    metrics: [{ label: '设备类型', value: device.typeLabel }, { label: '额定载重', value: `${device.loadKg} kg` }, { label: '运行状态', value: statusLabel(device.status) }, { label: '当前任务', value: device.taskId || '—' }],
    mainTitle: '设备能力、位置与同步信息',
    mainSubtitle: `${device.source} · ${device.externalId || '无外部标识'} · 最后同步 ${device.syncTime}`,
    cards: [
      { index: '01', title: device.name, subtitle: `${device.typeLabel} · ${device.model}`, badge: statusLabel(device.status), badgeTone: statusTone(device.status), fields: [{ label: '车辆编码', value: device.code }, { label: '设备类型', value: device.typeLabel }, { label: '型号', value: device.model }, { label: '额定载重', value: `${device.loadKg} kg` }, { label: '支持直接搬运', value: device.supportsDirect ? '支持' : '不支持，仅容器/托盘' }, { label: '启用状态', value: device.enabled ? '启用' : '停用' }] },
      { index: '02', title: '任务能力', subtitle: device.capabilities.join('、'), badge: `${device.capabilities.length} 项`, badgeTone: 'teal', fields: [{ label: '可执行任务', value: device.capabilities.join('、') }, { label: '可搬运容器', value: device.containerTypes.join('、') }, { label: '装载方式', value: device.supportsDirect ? '容器搬运、直接搬运、空车调位' : '容器搬运、空车调位' }] },
      { index: '03', title: '运行与同步', subtitle: `${device.position || device.locationLabel} · 电量 ${device.battery}%`, badge: device.source, badgeTone: device.source === '外部同步' ? 'blue' : 'amber', fields: [{ label: '在线状态', value: device.onlineStatus === 'online' ? '在线' : '离线' }, { label: '运行状态', value: statusLabel(device.status) }, { label: '当前位置', value: device.position || device.locationLabel }, { label: '当前任务', value: device.taskId || '—' }, { label: '数据来源', value: device.source }, { label: '外部标识/同步时间', value: `${device.externalId || '—'} · ${device.syncTime || '—'}` }] },
    ],
    fields: [{ label: '车辆编码', value: device.code }, { label: '运行状态', value: statusLabel(device.status) }, { label: '当前位置', value: device.position || device.locationLabel }, { label: '电量', value: `${device.battery}%` }],
    relatedTitle: '设备状态说明',
    relatedFields: [{ label: '任务分配规则', value: '启用、在线、待命且能力匹配的车辆才能接单' }, { label: '状态联动', value: '派车→已分配；开始→执行中；完成/取消/改派→释放' }, { label: '同步口径', value: device.source === '外部同步' ? '模拟外部接口同步状态、电量与同步时间' : '平台内手工维护，不参与外部覆盖同步' }],
    timeline: [
      { time: device.syncTime || '初始', text: `${device.source}车辆档案 ${device.code}`, tone: 'info' },
      ...(device.taskId ? [{ time: '当前', text: `正在执行 ${device.taskId} · ${statusLabel(device.status)}`, tone: device.status === 'exception' ? 'red' : 'teal' }] : []),
    ],
  }
})
</script>

<template>
  <section class="view-stack smart-device-view">
    <div class="page-heading">
      <div>
        <div class="eyebrow">智能调度 · 搬运设备与车辆能力档案</div>
        <h1>智能设备</h1>
        <p>统一维护不同搬运设备的车辆编码、类型、载重、可用任务、容器适配、运行状态和外部同步来源，为任务派车提供唯一资源台账。</p>
      </div>
      <div class="page-actions">
        <button class="button secondary" @click="exportDevices"><Download :size="16" />导出当前结果</button>
        <button class="button secondary" @click="syncDevices"><RefreshCw :size="16" />模拟同步设备</button>
        <button class="button primary" @click="createOpen = !createOpen"><Plus :size="16" />新增车辆设备</button>
      </div>
    </div>

    <Transition name="soft">
      <section v-if="createOpen" class="panel smart-device-create-panel">
        <div class="panel-head"><div><span class="panel-kicker">NEW SMART DEVICE</span><h2>新增车辆设备</h2></div><button class="icon-button" aria-label="关闭新增设备" @click="createOpen = false"><X :size="18" /></button></div>
        <div class="smart-device-form">
          <label class="smart-form-field"><span>车辆编码</span><input v-model="form.code" placeholder="如 AGV-06" /></label>
          <label class="smart-form-field"><span>车辆名称</span><input v-model="form.name" placeholder="如 叉取搬运2号" /></label>
          <label class="smart-form-field"><span>设备类型</span><select v-model="form.type"><option value="latent">潜伏顶升 AGV</option><option value="forklift">叉取式 AGV</option><option value="roller">滚筒对接 AGV</option><option value="tow">牵引式 AGV</option><option value="other">其他搬运设备</option></select></label>
          <label class="smart-form-field"><span>型号</span><input v-model="form.model" /></label>
          <label class="smart-form-field"><span>额定载重 kg</span><input v-model.number="form.loadKg" type="number" min="1" /></label>
          <label class="smart-form-field"><span>初始电量 %</span><input v-model.number="form.battery" type="number" min="0" max="100" /></label>
          <label class="smart-form-field"><span>初始位置</span><input v-model="form.position" /></label>
          <label class="smart-form-field"><span>支持直接搬运</span><select v-model="form.supportsDirect"><option :value="true">支持</option><option :value="false">不支持，仅容器/托盘</option></select></label>
          <div class="smart-create-actions"><button class="button secondary" @click="createOpen = false">取消</button><button class="button primary" @click="submitDevice"><CheckCircle2 :size="15" />保存设备</button></div>
        </div>
      </section>
    </Transition>

    <section class="panel module-panel">
      <ReportFilterBar :result-count="filteredDevices.length" :total="platform.devices.length" :active="filtersActive" @reset="resetFilters">
        <label class="search-box"><Search :size="16" /><input v-model="query" type="search" placeholder="搜索车辆编码、名称、类型、型号、位置或当前任务" /><button v-if="query" type="button" aria-label="清空设备搜索" @click="query = ''"><X :size="14" /></button></label>
        <label class="report-select"><span>设备类型</span><select v-model="typeFilter"><option value="all">全部类型</option><option v-for="type in typeOptions" :key="type" :value="type">{{ type }}</option></select></label>
        <label class="report-select"><span>运行状态</span><select v-model="statusFilter"><option value="all">全部状态</option><option v-for="(copy, key) in statusCopy" :key="key" :value="key">{{ copy[0] }}</option></select></label>
        <label class="report-select"><span>来源</span><select v-model="sourceFilter"><option value="all">全部来源</option><option value="手工维护">手工维护</option><option value="外部同步">外部同步</option></select></label>
      </ReportFilterBar>
      <div class="table-wrap">
        <table class="data-table enterprise-table smart-device-table">
          <thead><tr><th>车辆编码 / 名称</th><th>设备类型 / 型号</th><th>载重 / 能力</th><th>运行状态 / 电量</th><th>当前位置</th><th>当前任务</th><th>来源 / 同步</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="device in paged" :key="device.id" class="clickable-row" @click="selectedDevice = device">
              <td><div class="cell-primary"><strong>{{ device.code }}</strong><span>{{ device.name }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ device.typeLabel }}</strong><span>{{ device.model }}</span></div></td>
              <td><div class="cell-primary"><strong>{{ device.loadKg }} kg · {{ device.supportsDirect ? '可直搬' : '仅容器' }}</strong><span>{{ device.capabilities.slice(0, 3).join(' / ') }}{{ device.capabilities.length > 3 ? ' 等' : '' }}</span></div></td>
              <td><span class="status-pill" :class="`tone-${statusTone(device.status)}`"><span class="pill-dot"></span>{{ statusLabel(device.status) }}</span><small class="smart-battery-text"><BatteryMedium :size="13" />{{ device.battery }}%</small></td>
              <td><span class="smart-location-text"><MapPin :size="13" />{{ device.position || device.locationLabel }}</span></td>
              <td><span v-if="device.taskId" class="mono-tag">{{ device.taskId }}</span><span v-else class="muted-cell">—</span></td>
              <td><div class="cell-primary"><strong>{{ device.source }}</strong><span>{{ device.externalId || '平台维护' }} · {{ device.syncTime || '—' }}</span></div></td>
              <td><button class="text-button" @click.stop="selectedDevice = device"><Eye :size="13" />详情</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="!filteredDevices.length" class="empty-state"><strong>没有符合条件的设备</strong><p>可调整筛选，或新增车辆设备。</p></div>
      <TablePager v-model:page="page" v-model:page-size="pageSize" :total="total" />
    </section>
    <div class="module-note"><Bot :size="16" /><span>任务管理只向启用、在线、待命且能力匹配的车辆派车。派车后车辆变为已分配；开始后变为执行中；到位、完成、改派或取消后按规则释放。</span></div>
    <DetailWorkspace :open="!!detailConfig" v-bind="detailConfig || {}" @close="selectedDevice = null" />
  </section>
</template>
