<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Download, Search, X } from 'lucide-vue-next'
import TablePager from './TablePager.vue'
import { downloadCsv } from '../../shared/tableTools'

const props = defineProps({
  open: { type: Boolean, default: false },
  eyebrow: { type: String, default: 'RECORD DETAIL' },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  status: { type: String, default: '' },
  statusTone: { type: String, default: 'teal' },
  statusNote: { type: String, default: '' },
  metrics: { type: Array, default: () => [] },
  mainTitle: { type: String, default: '明细信息' },
  mainSubtitle: { type: String, default: '' },
  lineColumns: { type: Array, default: () => [] },
  lineRows: { type: Array, default: () => [] },
  lineSearchPlaceholder: { type: String, default: '搜索商品编码、名称、规格、批次或供应商' },
  lineFilterKey: { type: String, default: 'group' },
  lineFilterOptions: { type: Array, default: () => [] },
  lineEmptyText: { type: String, default: '没有符合条件的商品明细' },
  cards: { type: Array, default: () => [] },
  fields: { type: Array, default: () => [] },
  relatedTitle: { type: String, default: '关联信息' },
  relatedFields: { type: Array, default: () => [] },
  timelineTitle: { type: String, default: '操作轨迹' },
  timeline: { type: Array, default: () => [] },
  footerNote: { type: String, default: '统一业务对象详情 · 数据来自当前演示账套' },
})
const emit = defineEmits(['close'])

const linePage = ref(1)
const linePageSize = ref(20)
const lineQuery = ref('')
const lineFilter = ref('all')
const genericDetailColumns = [
  { key: 'group', label: '分组 / 项目', type: 'stack', width: 190 },
  { key: 'field', label: '字段', type: 'mono', width: 130 },
  { key: 'value', label: '内容', type: 'wrap', width: 380 },
]
const genericDetailRows = computed(() =>
  props.cards.flatMap((card, cardIndex) => {
    const fields = Array.isArray(card.fields) && card.fields.length ? card.fields : [{ label: '说明', value: card.subtitle || card.note || '—' }]
    const base = {
      group: {
        primary: card.title || `明细 ${cardIndex + 1}`,
        secondary: [card.subtitle, card.badge].filter(Boolean).join(' · '),
      },
    }
    const rows = fields.map((field, fieldIndex) => ({
      ...base,
      id: `detail-${cardIndex}-${fieldIndex}`,
      field: field.label || '—',
      value: field.value ?? '—',
    }))
    if (card.note && !fields.some((field) => field.value === card.note)) {
      rows.push({ ...base, id: `detail-${cardIndex}-note`, field: '备注', value: card.note })
    }
    return rows
  }),
)
const effectiveLineColumns = computed(() => (props.lineColumns.length ? props.lineColumns : props.cards.length ? genericDetailColumns : []))
const effectiveLineRows = computed(() => (props.lineColumns.length ? props.lineRows : props.cards.length ? genericDetailRows.value : props.fields.map((field, index) => ({ id: `field-${index}`, group: { primary: '基础信息', secondary: '' }, field: field.label, value: field.value ?? '—' }))))
const effectiveLineFilterOptions = computed(() => (props.lineColumns.length ? props.lineFilterOptions : []))
const effectiveSearchPlaceholder = computed(() => (props.lineColumns.length ? props.lineSearchPlaceholder : '搜索分组、字段或内容'))
const denseMode = computed(() => true)

function searchable(value) {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.map(searchable).join(' ')
  if (typeof value === 'object') {
    return Object.values(value).map(searchable).filter(Boolean).join(' ')
  }
  return String(value)
}

const indexedRows = computed(() =>
  effectiveLineRows.value.map((row, index) => ({
    ...row,
    _key: row.id || `line-${index}`,
    _haystack: searchable(row).toLowerCase(),
  })),
)

const filteredRows = computed(() => {
  const keyword = lineQuery.value.trim().toLowerCase()
  return indexedRows.value.filter((row) => {
    const groupValue = row[props.lineFilterKey]
    const groupMatch =
      lineFilter.value === 'all' ||
      (Array.isArray(groupValue) ? groupValue.includes(lineFilter.value) : groupValue === lineFilter.value)
    return groupMatch && (!keyword || row._haystack.includes(keyword))
  })
})

const pagedRows = computed(() => {
  const start = (linePage.value - 1) * linePageSize.value
  return filteredRows.value.slice(start, start + linePageSize.value)
})

function resetState() {
  linePage.value = 1
  lineQuery.value = ''
  lineFilter.value = 'all'
}

watch([() => props.open, () => props.title], ([open]) => {
  if (open) resetState()
})
watch([lineQuery, lineFilter], () => {
  linePage.value = 1
})

function exportValue(column, cell) {
  if (cell === null || cell === undefined) return ''
  if (column.type === 'identity') return [cell.name, cell.code, cell.meta].filter(Boolean).join(' · ')
  if (column.type === 'badge') return cell.label || ''
  if (column.type === 'stack') return [cell.primary, cell.secondary].filter(Boolean).join(' · ')
  if (column.type === 'qty') return [cell.value, cell.unit].filter((item) => item !== undefined && item !== null).join(' ')
  return searchable(cell)
}

function exportLines() {
  const headers = effectiveLineColumns.value.map((column) => column.label)
  const rows = filteredRows.value.map((row) => effectiveLineColumns.value.map((column) => exportValue(column, row[column.key])))
  downloadCsv(`${props.title || '单据'}_商品明细.csv`, headers, rows)
}

function cellClass(column, cell) {
  return {
    'align-right': column.align === 'right',
    'line-col-tight': column.tight,
    [`line-col-${column.key}`]: true,
    positive: column.type === 'qty' && cell?.tone === 'positive',
    negative: column.type === 'qty' && cell?.tone === 'negative',
  }
}

function cellTitle(cell) {
  if (!cell) return ''
  if (typeof cell === 'string' || typeof cell === 'number') return String(cell)
  return [cell.name, cell.code, cell.meta, cell.primary, cell.secondary, cell.label].filter(Boolean).join(' · ')
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="drawer-backdrop" @click.self="emit('close')">
      <aside class="detail-drawer wide entity-detail-workspace" :class="{ 'dense-line-workspace': denseMode }">
        <div class="drawer-head workspace-head">
          <div class="drawer-head-title">
            <button class="icon-button workspace-back" aria-label="返回列表" @click="emit('close')"><ArrowLeft :size="19" /></button>
            <div>
              <span class="panel-kicker">{{ eyebrow }}</span>
              <h2>{{ title }}</h2>
              <p>{{ subtitle }}</p>
            </div>
          </div>
          <div class="drawer-head-actions">
            <slot name="actions" />
            <button class="button secondary small" aria-label="关闭详情" @click="emit('close')"><X :size="15" />关闭</button>
          </div>
        </div>

        <div class="drawer-body detail-full-body">
          <div class="detail-overview-row">
            <div class="drawer-status-row">
              <span v-if="status" class="status-pill" :class="`tone-${statusTone}`"><span class="pill-dot"></span>{{ status }}</span>
              <small>{{ statusNote }}</small>
            </div>
            <div v-if="metrics.length" class="drawer-progress-grid" :style="{ gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))` }">
              <div v-for="metric in metrics" :key="metric.label">
                <small>{{ metric.label }}</small>
                <strong>{{ metric.value }}<small v-if="metric.unit"> {{ metric.unit }}</small></strong>
              </div>
            </div>
          </div>

          <div class="detail-full-grid">
            <section class="detail-main-column">
              <div class="drawer-section-title"><span>{{ mainTitle }}</span><small>{{ mainSubtitle }}</small></div>

              <template v-if="denseMode">
                <div class="line-table-toolbar">
                  <label class="line-table-search">
                    <Search :size="15" />
                    <input v-model="lineQuery" type="search" :placeholder="effectiveSearchPlaceholder" />
                    <button v-if="lineQuery" type="button" aria-label="清空明细搜索" @click="lineQuery = ''"><X :size="13" /></button>
                  </label>
                  <div v-if="effectiveLineFilterOptions.length" class="line-table-filters">
                    <button
                      v-for="option in effectiveLineFilterOptions"
                      :key="option.value"
                      :class="{ active: lineFilter === option.value }"
                      @click="lineFilter = option.value"
                    >
                      {{ option.label }}
                    </button>
                  </div>
                  <span class="line-table-count">当前 <strong>{{ filteredRows.length }}</strong> / {{ effectiveLineRows.length }} 行</span>
                  <button class="button secondary small" :disabled="!filteredRows.length" @click="exportLines"><Download :size="14" />导出明细</button>
                </div>

                <div class="line-table-scroll">
                  <table class="workspace-line-table">
                    <thead>
                      <tr>
                        <th v-for="column in effectiveLineColumns" :key="column.key" :class="{ 'align-right': column.align === 'right' }" :style="{ width: column.width ? `${column.width}px` : undefined }">
                          {{ column.label }}
                        </th>
                      </tr>
                    </thead>
                    <tbody v-if="pagedRows.length">
                      <tr v-for="row in pagedRows" :key="row._key">
                        <td v-for="column in effectiveLineColumns" :key="column.key" :class="cellClass(column, row[column.key])">
                          <template v-if="column.type === 'identity'">
                            <div v-if="row[column.key]" class="line-product-cell" :title="cellTitle(row[column.key])">
                              <strong>{{ row[column.key].name }}</strong>
                              <span>{{ [row[column.key].code, row[column.key].meta].filter(Boolean).join(' · ') }}</span>
                            </div>
                            <span v-else class="line-empty-value">—</span>
                          </template>
                          <template v-else-if="column.type === 'badge'">
                            <span v-if="row[column.key]" class="status-pill" :class="`tone-${row[column.key].tone || 'neutral'}`">{{ row[column.key].label }}</span>
                            <span v-else class="line-empty-value">—</span>
                          </template>
                          <template v-else-if="column.type === 'stack'">
                            <div v-if="row[column.key]" class="line-stack-cell" :title="cellTitle(row[column.key])">
                              <strong>{{ row[column.key].primary }}</strong>
                              <span v-if="row[column.key].secondary">{{ row[column.key].secondary }}</span>
                            </div>
                            <span v-else class="line-empty-value">—</span>
                          </template>
                          <template v-else-if="column.type === 'qty'">
                            <div v-if="row[column.key]" class="qty-cell line-qty-cell">
                              <strong>{{ row[column.key].value ?? '—' }}</strong>
                              <span v-if="row[column.key].unit">{{ row[column.key].unit }}</span>
                            </div>
                            <span v-else class="line-empty-value">—</span>
                          </template>
                          <template v-else-if="column.type === 'mono'">
                            <span v-if="row[column.key]" class="mono-tag">{{ row[column.key] }}</span>
                            <span v-else class="line-empty-value">—</span>
                          </template>
                          <template v-else-if="column.type === 'wrap'">
                            <span class="line-wrap-cell">{{ row[column.key] ?? '—' }}</span>
                          </template>
                          <span v-else class="line-plain-cell" :title="cellTitle(row[column.key])">{{ row[column.key] ?? '—' }}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div v-if="!pagedRows.length" class="line-table-empty">
                    <Search :size="23" />
                    <strong>{{ lineEmptyText }}</strong>
                    <span>调整关键词或筛选条件后重试。</span>
                    <button v-if="lineQuery || lineFilter !== 'all'" class="text-button" @click="lineQuery = ''; lineFilter = 'all'">清除筛选</button>
                  </div>
                </div>
                <TablePager v-if="effectiveLineRows.length" v-model:page="linePage" v-model:page-size="linePageSize" :total="filteredRows.length" />
              </template>
            </section>

            <aside class="detail-side-column">
              <section v-if="fields.length" class="detail-side-card">
                <div class="drawer-section-title"><span>基础信息</span><small>业务主数据与当前状态</small></div>
                <dl class="drawer-facts">
                  <div v-for="field in fields" :key="field.label"><dt>{{ field.label }}</dt><dd>{{ field.value ?? '—' }}</dd></div>
                </dl>
              </section>
              <section v-if="relatedFields.length" class="detail-side-card">
                <div class="drawer-section-title"><span>{{ relatedTitle }}</span><small>关联对象与口径</small></div>
                <dl class="drawer-facts">
                  <div v-for="field in relatedFields" :key="field.label"><dt>{{ field.label }}</dt><dd>{{ field.value ?? '—' }}</dd></div>
                </dl>
              </section>
              <section v-if="timeline.length" class="detail-side-card">
                <div class="drawer-section-title"><span>{{ timelineTitle }}</span><small>操作与状态记录</small></div>
                <div class="timeline-list">
                  <div v-for="(item, index) in timeline" :key="`${item.time}-${index}`" class="timeline-row">
                    <div class="timeline-rail"><span :class="`tone-${item.tone || 'teal'}`"></span><i v-if="index < timeline.length - 1"></i></div>
                    <div><strong>{{ item.text }}</strong><small>{{ item.time }}</small></div>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        </div>

        <div class="drawer-foot workspace-foot">
          <span>{{ footerNote }}</span>
          <button class="button secondary small" @click="emit('close')">关闭</button>
        </div>
      </aside>
    </div>
  </Teleport>
</template>
