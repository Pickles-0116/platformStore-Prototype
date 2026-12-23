<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Info, Upload, X } from 'lucide-vue-next'
import { downloadCsv, parseCsv } from '../../shared/tableTools'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '导入商品明细' },
  templateName: { type: String, default: '商品明细导入模板.csv' },
  columns: { type: Array, default: () => [] },
  sampleRows: { type: Array, default: () => [] },
  instructions: { type: Array, default: () => [] },
  itemLabel: { type: String, default: '商品明细' },
})
const emit = defineEmits(['close', 'confirm'])
const inputRef = ref(null)
const parsedRows = ref([])
const fileName = ref('')
const error = ref('')
const headers = computed(() => props.columns.map((column) => column.label))

watch(
  () => props.open,
  (open) => {
    if (open) {
      parsedRows.value = []
      fileName.value = ''
      error.value = ''
    }
  },
)

function downloadTemplate() {
  downloadCsv(props.templateName, headers.value, props.sampleRows)
}

async function onFile(event) {
  const file = event.target.files?.[0]
  if (!file) return
  fileName.value = file.name
  error.value = ''
  try {
    const text = await file.text()
    const rows = parseCsv(text)
    const missing = props.columns.filter((column) => column.required && rows.length && !(column.label in rows[0])).map((column) => column.label)
    if (!rows.length) {
      parsedRows.value = []
      error.value = '文件没有可导入的数据行，请使用模板表头并至少填写一行。'
      return
    }
    if (missing.length) {
      parsedRows.value = []
      error.value = `缺少必填列：${missing.join('、')}`
      return
    }
    parsedRows.value = rows
  } catch {
    parsedRows.value = []
    error.value = '文件解析失败，请确认是 UTF-8 CSV 文件。'
  }
}

function confirm() {
  if (!parsedRows.value.length) return
  emit('confirm', parsedRows.value)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="workspace-picker-backdrop" @click.self="emit('close')">
      <section class="workspace-picker csv-import-modal">
        <header class="workspace-picker-head">
          <div class="workspace-picker-title">
            <button class="icon-button" aria-label="返回订单编辑" @click="emit('close')"><ArrowLeft :size="19" /></button>
            <div><span class="panel-kicker">EXCEL / CSV IMPORT</span><h2>{{ title }}</h2><p>支持从 Excel 另存为 CSV 后批量导入，适合几百条{{ itemLabel }}；导入前先下载标准模板并核对列名。</p></div>
          </div>
          <div class="workspace-picker-head-actions"><button class="button secondary small" aria-label="关闭明细导入" @click="emit('close')"><X :size="15" />关闭</button></div>
        </header>

        <div class="workspace-picker-body">
          <section class="workspace-picker-panel csv-workspace-panel">
            <div class="csv-workspace-grid">
              <div class="csv-workspace-column">
                <div class="csv-import-guide">
                  <div class="csv-guide-title"><FileSpreadsheet :size="19" /><div><strong>步骤 1：准备导入文件</strong><small>不要修改表头名称，一行代表一条商品明细</small></div></div>
                  <ul><li v-for="item in instructions" :key="item">{{ item }}</li></ul>
                  <button class="button secondary small" @click="downloadTemplate"><Download :size="15" />下载标准导入模板</button>
                </div>
                <div class="csv-upload-area" :class="{ ready: parsedRows.length }" @click="inputRef?.click()">
                  <input ref="inputRef" type="file" accept=".csv,text/csv" hidden @change="onFile" />
                  <CheckCircle2 v-if="parsedRows.length" :size="31" />
                  <Upload v-else :size="31" />
                  <strong>{{ parsedRows.length ? `${fileName} 已解析` : '点击选择 CSV 文件' }}</strong>
                  <span>{{ parsedRows.length ? `识别到 ${parsedRows.length} 条有效${itemLabel}` : '支持 UTF-8 CSV；可在 Excel 中编辑模板后另存为 CSV' }}</span>
                  <button class="button secondary small" @click.stop="inputRef?.click()">{{ parsedRows.length ? '重新选择文件' : '选择文件' }}</button>
                </div>
                <div v-if="error" class="csv-error">{{ error }}</div>
                <div class="csv-note"><Info :size="16" /><span>导入前系统会校验商品编码、数量和必填列；有错误的数据行会提示，不会静默丢弃。</span></div>
              </div>

              <div class="csv-workspace-column preview">
                <div class="csv-preview-head workspace-csv-preview-head"><div><strong>解析预览</strong><span>最多展示前 5 条，导入时写入全部解析结果</span></div><span class="status-pill" :class="parsedRows.length ? 'tone-success' : 'tone-neutral'"><span class="pill-dot"></span>{{ parsedRows.length ? `已解析 ${parsedRows.length} 条` : '等待选择文件' }}</span></div>
                <div v-if="parsedRows.length" class="csv-preview-table workspace-csv-preview-table">
                  <table><thead><tr><th v-for="column in columns" :key="column.key">{{ column.label }}</th></tr></thead><tbody><tr v-for="(row, index) in parsedRows.slice(0, 5)" :key="index"><td v-for="column in columns" :key="column.key">{{ row[column.label] }}</td></tr></tbody></table>
                </div>
                <div v-else class="csv-preview-empty"><FileSpreadsheet :size="38" /><strong>尚未选择导入文件</strong><span>左侧下载模板并填写后可上传 CSV，解析结果会在这里预览。</span></div>
              </div>
            </div>
          </section>
        </div>

        <footer class="workspace-picker-foot import-modal-foot">
          <div><CheckCircle2 :size="17" /><span>已解析 <strong>{{ parsedRows.length }}</strong> 条{{ itemLabel }}，逐行校验通过后写入系统。</span></div>
          <div><button class="button secondary" @click="emit('close')">取消</button><button class="button primary" :disabled="!parsedRows.length" @click="confirm"><Upload :size="16" />导入解析结果</button></div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>
