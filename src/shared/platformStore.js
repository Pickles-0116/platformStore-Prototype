import { reactive, watch } from 'vue'
import { smartNode } from './smartLayout'

const STORAGE_KEY = 'hengxu-unified-platform-v10'

export const ROLE_META = {
  super_admin: { label: '超级管理员', tone: 'teal', client: 'pc' },
  manual_admin: { label: '手工仓管理员', tone: 'amber', client: 'pc' },
  smart_admin: { label: '智能仓管理员', tone: 'blue', client: 'pc' },
  supplier: { label: '供应商账号', tone: 'clay', client: 'pc' },
  manual_operator: { label: '手工仓作业员', tone: 'amber', client: 'pda' },
  smart_operator: { label: '智能仓作业员', tone: 'blue', client: 'pda' },
}

export const ORDER_STATUS_TONE = {
  草稿: 'neutral',
  待供应商接单: 'amber',
  待打标: 'amber',
  备货中: 'amber',
  部分已打标: 'amber',
  已打标待发货: 'teal',
  待发货: 'teal',
  已发货: 'blue',
  在途待收货: 'blue',
  '在途 / 待收货': 'blue',
  待收货: 'blue',
  部分收货: 'blue',
  待质检: 'amber',
  待上架: 'teal',
  待拣货: 'blue',
  待执行: 'blue',
  待盘点: 'blue',
  待打印: 'amber',
  待接单: 'amber',
  已接单: 'teal',
  已拣货: 'blue',
  已完成: 'green',
  已完工: 'green',
  已关闭: 'neutral',
  差异待复核: 'red',
  异常: 'red',
}

const EXTRA_SUPPLIER_NAMES = [
  ['sup3', 'S003', '恒力精密机加工', '机加工件'],
  ['sup4', 'S004', '锐驰传动部件', '传动件'],
  ['sup5', 'S005', '东辰轴承科技', '轴承'],
  ['sup6', 'S006', '联科电气自动化', '电气件'],
  ['sup7', 'S007', '海拓紧固系统', '标准件'],
  ['sup8', 'S008', '宁川橡塑密封', '橡塑件'],
  ['sup9', 'S009', '嘉禾包装材料', '包装材料'],
  ['sup10', 'S010', '润泽工业辅料', '辅料'],
  ['sup11', 'S011', '鼎晟钣金制造', '钣金件'],
  ['sup12', 'S012', '华测传感技术', '传感器'],
  ['sup13', 'S013', '远航传动科技', '传动件'],
  ['sup14', 'S014', '新源金属材料', '原材料'],
]

const GENERATED_PRODUCTS = (() => {
  const families = [
    ['机加工件', '精密法兰组件', '45#钢 / 精加工', 'FL', 'sup3'],
    ['机加工件', '高精度轴套组件', '40Cr / 调质', 'SH', 'sup3'],
    ['机加工件', '定位销组件', 'GCr15 / 淬火', 'PN', 'sup3'],
    ['传动件', '同步带轮组件', '铝合金 / 8M', 'PL', 'sup4'],
    ['传动件', '精密齿轮组件', '40Cr / m2', 'GR', 'sup13'],
    ['轴承', '深沟球轴承组件', 'GCr15 / 密封', 'BR', 'sup5'],
    ['轴承', '滚针轴承组件', 'GCr15 / 冲压外圈', 'NR', 'sup5'],
    ['电气件', '接近传感组件', 'DC24V / PNP', 'SN', 'sup6'],
    ['电气件', '继电器模组', 'DC24V / 导轨式', 'RL', 'sup6'],
    ['标准件', '高强度螺栓组件', '10.9级 / 镀锌', 'BT', 'sup7'],
    ['标准件', '防松螺母组件', '10级 / 尼龙锁紧', 'NT', 'sup7'],
    ['橡塑件', '耐油密封组件', 'NBR / 耐温120℃', 'SL', 'sup8'],
    ['橡塑件', '减振垫组件', 'NR / 邵氏60A', 'VD', 'sup8'],
    ['包装材料', '循环周转包装', 'PP / 加厚', 'PK', 'sup9'],
    ['包装材料', '防锈包装组件', 'VCI / 覆膜', 'VG', 'sup9'],
    ['辅料', '设备维护耗材', '工业级 / 标准包装', 'MT', 'sup10'],
    ['钣金件', '设备防护钣金', 'SPCC / 喷塑', 'SM', 'sup11'],
    ['传感器', '温度检测组件', 'PT100 / 三线制', 'TM', 'sup12'],
    ['传动件', '联轴器组件', '45#钢 / 梅花形', 'CP', 'sup13'],
    ['原材料', '合金结构钢坯', '42CrMo / 圆钢', 'ST', 'sup14'],
  ]
  return Array.from({ length: 100 }, (_, index) => {
    const family = families[index % families.length]
    const model = String(101 + index * 3).padStart(3, '0')
    return {
      id: `p${index + 33}`,
      code: `MAT-${family[3]}-${model}`,
      name: `${family[1]} ${family[3]}-${model}`,
      spec: `${family[2]} / 图号 ${family[3]}-${model}`,
      unit: '件',
      category: family[0],
      batch: true,
      qc: index % 3 === 0,
      template: '物料标准标签',
      status: '启用',
      supplierId: family[4],
    }
  })
})()

const EXTRA_SUPPLIERS = EXTRA_SUPPLIER_NAMES.map(([id, code, name, category], index) => ({
  id,
  code,
  name,
  contact: ['张伟', '李敏', '王强', '赵静', '陈涛', '刘洋'][index % 6],
  phone: `139****${String(3101 + index).padStart(4, '0')}`,
  category,
  template: 'STD-LBL / V3',
  status: '启用',
  accountId: `acc_sup_${code.toLowerCase()}`,
  createdAt: '2026-09-01',
}))

const EXTRA_SUPPLIER_ACCOUNTS = EXTRA_SUPPLIERS.map((supplier) => ({
  id: supplier.accountId,
  username: `sup_${supplier.code.toLowerCase()}`,
  displayName: supplier.name,
  role: 'supplier',
  client: 'pc',
  status: '启用',
  supplierId: supplier.id,
  initialPassword: 'Hx@123456',
}))

function showcaseLines(products, quantityOffset = 0) {
  return products.map((product, index) => ({
    id: `SL-${String(index + 1).padStart(3, '0')}`,
    lineNo: (index + 1) * 10,
    productId: product.id,
    supplierId: product.supplierId,
    qty: ((index + quantityOffset) % 20) + 1,
    unit: product.unit,
    batch: `LS-260906-${String(index + 1).padStart(3, '0')}`,
    qcRequired: product.qc,
    remark: `集采到货批次 ${String(index + 1).padStart(3, '0')}`,
  }))
}

const SHOWCASE_LINES = showcaseLines(GENERATED_PRODUCTS)
const SHOWCASE_TOTAL_QTY = SHOWCASE_LINES.reduce((sum, line) => sum + line.qty, 0)
const MULTI_SUPPLIER_ID = 'multi_supplier'

const SHOWCASE_PURCHASE_HEADER = {
  id: 'PO-ERP-260906-100',
  poNo: 'PO-ERP-260906-100',
  lineNo: '10-1000',
  supplierId: MULTI_SUPPLIER_ID,
  productId: GENERATED_PRODUCTS[0].id,
  qty: SHOWCASE_TOTAL_QTY,
  plannedQty: SHOWCASE_TOTAL_QTY,
  receivedQty: 0,
  unit: '件',
  due: '2026-09-06 17:00',
  warehouseId: 'wh1',
  erpStatus: '已审核',
  syncAt: '09:05',
  isShowcase: true,
  lines: SHOWCASE_LINES.map((line, index) => ({
    id: `POL-100-${String(index + 1).padStart(3, '0')}`,
    lineNo: line.lineNo,
    productId: line.productId,
    supplierId: line.supplierId,
    qty: line.qty,
    plannedQty: line.qty,
    unit: line.unit,
    due: '2026-09-06 17:00',
    remark: line.remark,
  })),
}

const SHOWCASE_PURCHASE_PLAN = {
  id: 'PP-260906-100',
  poLineId: 'PO-ERP-260906-100',
  poNo: 'PO-ERP-260906-100',
  supplierId: MULTI_SUPPLIER_ID,
  productId: GENERATED_PRODUCTS[0].id,
  qty: SHOWCASE_TOTAL_QTY,
  eta: '2026-09-06 17:00',
  warehouseId: 'wh1',
  status: '已发布',
  createdBy: '超级管理员',
  publishedAt: '09:12',
  batch: '100 个批次',
  isShowcase: true,
  lines: SHOWCASE_LINES.map((line, index) => ({ ...line, id: `PPL-100-${String(index + 1).padStart(3, '0')}`, plannedQty: line.qty })),
}

const SHOWCASE_SALES_ORDER = {
  id: 'SO-ERP-260906-100',
  customerId: 'cust-multi-100',
  customerName: '华东智能制造集采中心',
  productId: GENERATED_PRODUCTS[0].id,
  qty: SHOWCASE_TOTAL_QTY,
  plannedQty: SHOWCASE_TOTAL_QTY,
  shippedQty: SHOWCASE_TOTAL_QTY,
  due: '2026-09-08 18:00',
  erpStatus: '已审核',
  syncAt: '09:06',
  status: '已排发货',
  isShowcase: true,
  lines: SHOWCASE_LINES.map((line, index) => ({ ...line, id: `SOL-100-${String(index + 1).padStart(3, '0')}`, orderedQty: line.qty, plannedQty: line.qty, shippedQty: line.qty })),
}

const SHOWCASE_SHIPPING_PLAN = {
  id: 'FP-260906-100',
  salesOrderId: SHOWCASE_SALES_ORDER.id,
  customerName: SHOWCASE_SALES_ORDER.customerName,
  productId: GENERATED_PRODUCTS[0].id,
  qty: SHOWCASE_TOTAL_QTY,
  warehouseId: 'wh1',
  shipDate: '2026-09-07',
  address: '苏州市工业园区智造大道 100 号',
  status: '已发布',
  outboundId: 'CK-260906-100',
  createdBy: '销售计划员',
  createdAt: '09:16',
  isShowcase: true,
  lines: SHOWCASE_LINES.map((line, index) => ({ ...line, id: `FPL-100-${String(index + 1).padStart(3, '0')}`, shippedQty: line.qty, requestedQty: line.qty, pickedQty: line.qty })),
}

const SHOWCASE_INBOUND_TYPES = [
  ['RK-260906-101', '采购入库', 'ERP 采购订单', 'PO-ERP-260906-100', '多供应商集采到货汇总', ''],
  ['RK-260906-102', '生产完工入库', 'MES 报工触发', 'MO-260906-100', '多产线完工汇总', ''],
  ['RK-260906-103', '销售退货入库', 'ERP 销售退货单', 'XT-260906-100', '华东智能制造集采中心', ''],
  ['RK-260906-104', '采购退货重新入库', 'ERP 采购退货单', 'RT-260906-100', '多供应商返修返回', MULTI_SUPPLIER_ID],
  ['RK-260906-105', '其他入库', 'ERP 其他入库申请', 'ERP-OI-260906-100', '研发试制与备件退库', ''],
]

const SHOWCASE_INBOUND_ORDERS = SHOWCASE_INBOUND_TYPES.map(([id, type, source, sourceNo, party, supplierId], orderIndex) => ({
  id,
  type,
  source,
  sourceNo,
  supplierId,
  customerName: party,
  warehouseId: 'wh1',
  productId: GENERATED_PRODUCTS[0].id,
  plannedQty: SHOWCASE_TOTAL_QTY,
  receivedQty: SHOWCASE_TOTAL_QTY,
  passedQty: SHOWCASE_TOTAL_QTY,
  rejectedQty: 0,
  placedQty: SHOWCASE_TOTAL_QTY,
  batch: '100 个批次',
  qcRequired: true,
  eta: '2026-09-06',
  status: '已完成',
  linkedSalesOrderId: '',
  linkedSupplierOutboundId: '',
  isShowcase: true,
  remark: `${type} · 100 种不同商品 · 商品行来自 12 家不同供应商`,
  createdBy: '系统',
  createdAt: `0${8 + orderIndex}:10`,
  lines: SHOWCASE_LINES.map((line, index) => ({
    ...line,
    id: `${id}-${String(index + 1).padStart(3, '0')}`,
    plannedQty: line.qty,
    receivedQty: line.qty,
    passedQty: line.qty,
    rejectedQty: 0,
    placedQty: line.qty,
    remark: `${line.remark} · ${party}`,
  })),
  timeline: [
    { time: `0${8 + orderIndex}:10`, text: `创建 ${type} 订单，合并 100 条不同商品明细`, tone: 'blue' },
    { time: `0${8 + orderIndex}:45`, text: 'PDA 完成收货、质检与上架，生成 100 条库存流水', tone: 'green' },
  ],
}))

const SHOWCASE_OUTBOUND_TYPES = [
  ['CK-260906-100', '销售出库', '销售发货计划 FP-260906-100', 'SO-ERP-260906-100', '华东智能制造集采中心', false],
  ['CK-260906-101', '生产领料', 'ERP 生产订单用料汇总', 'MO-260906-100', '总装车间', true],
  ['CK-260906-102', '采购退货出库', 'ERP 采购退货单', 'RT-260906-101', '多供应商退货汇总', false],
  ['CK-260906-103', '报废出库', 'ERP 报废申请单', 'BF-260906-100', '质量部 · 批量报废', false],
  ['CK-260906-104', '其他出库', 'ERP 其他出库申请', 'ERP-OO-260906-100', '研发试制与售后备件', false],
]

const SHOWCASE_OUTBOUND_ORDERS = SHOWCASE_OUTBOUND_TYPES.map(([id, type, source, sourceNo, targetName, allowOverIssue], orderIndex) => ({
  id,
  type,
  source,
  sourceNo,
  targetName,
  warehouseId: 'wh1',
  productId: GENERATED_PRODUCTS[0].id,
  requestedQty: SHOWCASE_TOTAL_QTY,
  pickedQty: SHOWCASE_TOTAL_QTY,
  unit: '件',
  allowOverIssue,
  status: '已完成',
  isShowcase: true,
  remark: `${type} · 100 种不同商品 · 商品供应商覆盖 12 家`,
  createdBy: '系统',
  createdAt: `1${orderIndex}:10`,
  completedAt: `1${orderIndex}:40`,
  completedDate: '2026-09-06',
  lines: SHOWCASE_LINES.map((line, index) => ({
    ...line,
    id: `${id}-${String(index + 1).padStart(3, '0')}`,
    requestedQty: line.qty,
    pickedQty: line.qty,
    batch: line.batch,
    remark: `${line.remark} · ${targetName}`,
  })),
  timeline: [
    { time: `1${orderIndex}:10`, text: `创建 ${type} 订单，共 100 条不同商品明细`, tone: 'blue' },
    { time: `1${orderIndex}:40`, text: 'PDA 完成 100 条商品行出库并生成库存流水', tone: 'green' },
  ],
}))

const SHOWCASE_TRANSFER_ORDER = {
  id: 'DB-260906-100',
  fromWarehouseId: 'wh1',
  fromLocationId: 'lA01',
  toWarehouseId: 'wh1',
  toLocationId: 'lB03',
  productId: GENERATED_PRODUCTS[0].id,
  batch: '100 个批次',
  qty: SHOWCASE_TOTAL_QTY,
  unit: '件',
  status: '已完成',
  createdBy: '超级管理员',
  createdAt: '10:20',
  completedAt: '11:05',
  isShowcase: true,
  lines: SHOWCASE_LINES.map((line, index) => ({ ...line, id: `TRL-100-${String(index + 1).padStart(3, '0')}`, qty: line.qty })),
}

const SHOWCASE_STOCKTAKE_ORDER = {
  id: 'PD-260906-100',
  warehouseId: 'wh1',
  scope: '全仓循环盘点 · 100 种商品',
  inventoryId: 'MULTI-100',
  productId: GENERATED_PRODUCTS[0].id,
  batch: '100 个批次',
  bookQty: SHOWCASE_TOTAL_QTY,
  countedQty: SHOWCASE_TOTAL_QTY,
  diff: 0,
  assignee: '周航',
  status: '已完成',
  createdAt: '10:30',
  countedAt: '11:10',
  approvedAt: '11:20',
  isShowcase: true,
  lines: SHOWCASE_LINES.map((line, index) => ({ ...line, id: `STL-100-${String(index + 1).padStart(3, '0')}`, bookQty: line.qty, countedQty: line.qty, diff: 0 })),
}

function barcodeCode(direction, orderId, lineNo, sequence) {
  const prefix = direction === 'inbound' ? 'IN' : direction === 'outbound' ? 'OUT' : 'SUP'
  const orderPart = String(orderId || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return `HX-${prefix}-${orderPart}-${String(lineNo || 0).padStart(4, '0')}-${String(sequence).padStart(4, '0')}`
}

function createSeedBarcodeRecords() {
  const rows = []
  let serial = 0
  const append = (order, direction, printedAt) => {
    const sourceType = direction === 'inbound' ? '入库订单' : '出库订单'
    const directionLabel = direction === 'inbound' ? '入库' : '出库'
    order.lines.slice(0, 6).forEach((line) => {
      const qty = Number(line.plannedQty ?? line.requestedQty ?? 0)
      for (let sequence = 1; sequence <= qty; sequence++) {
        rows.push({
          id: `BC-${String(++serial).padStart(5, '0')}`,
          code: barcodeCode(direction, order.id, line.lineNo, sequence),
          direction,
          directionLabel,
          sourceType,
          orderId: order.id,
          orderType: order.type,
          lineId: line.id,
          lineNo: line.lineNo,
          productId: line.productId,
          batch: line.batch,
          sequence,
          totalInLine: qty,
          unit: line.unit || '件',
          warehouseId: order.warehouseId,
          status: '有效',
          printCount: 1,
          firstPrintedAt: printedAt,
          lastPrintedAt: printedAt,
          createdBy: direction === 'inbound' ? '周航' : '陈琪',
        })
      }
    })
  }
  append(SHOWCASE_INBOUND_ORDERS[0], 'inbound', '2026-09-06 08:46')
  append(SHOWCASE_OUTBOUND_ORDERS[0], 'outbound', '2026-09-06 11:18')
  return rows
}

function legacySeedState() {
  return {
    counters: {
      supplier: 2,
      account: 7,
      plan: 2,
      inbound: 4,
      supplierSales: 2,
      supplierOutbound: 1,
      warehouseOutbound: 3,
      transfer: 2,
      stocktake: 2,
      inventory: 30,
      ledger: 51,
      log: 8,
      salesPlan: 2,
      workTask: 1,
      smartOperation: 105,
      deviceTask: 955,
      smartReceipt: 1,
    },
    products: [
      { id: 'p1', code: 'MAT-304-BRG', name: '304 不锈钢轴承座', spec: 'SUS304 / 62×28', unit: '件', category: '机加工件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p2', code: 'MAT-ALU-6061', name: '6061 铝型材支架', spec: '6061-T6 / 420mm', unit: '件', category: '机加工件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p3', code: 'MAT-BRG-6205', name: '深沟球轴承 6205', spec: '6205-2RS / 内径 25', unit: '件', category: '外购件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p4', code: 'MAT-NBR-35', name: '丁腈橡胶隔振垫', spec: 'NBR / 35×18', unit: '件', category: '橡塑件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p5', code: 'MAT-BOLT-M8', name: '内六角螺栓 M8×30', spec: '304 / M8×30', unit: '件', category: '标准件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p6', code: 'MAT-SEAL-42', name: '骨架油封 42×62', spec: 'NBR / 42×62×8', unit: '件', category: '密封件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p7', code: 'FG-DC-001', name: '电机端盖', spec: 'ADC12 / 压铸成品', unit: '件', category: '成品', batch: true, qc: true, template: '成品标签', status: '启用' },
      { id: 'p8', code: 'MAT-SHAFT-25', name: '传动轴 25×180', spec: '45#钢 / 调质 / φ25×180', unit: '件', category: '机加工件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p9', code: 'MAT-BASE-01', name: '设备安装底板', spec: 'Q235 / 320×240×12', unit: '件', category: '机加工件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p10', code: 'MAT-GEAR-32', name: '直齿轮 32 齿', spec: '40Cr / m2.0 / Z32', unit: '件', category: '机加工件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p11', code: 'MAT-GEAR-48', name: '从动齿轮 48 齿', spec: '40Cr / m2.0 / Z48', unit: '件', category: '机加工件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p12', code: 'MAT-SPACER-12', name: '隔套 12×18×20', spec: '45#钢 / 发黑 / 12×18×20', unit: '件', category: '机加工件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p13', code: 'MAT-KEY-6', name: '平键 6×6×32', spec: '45#钢 / GB/T 1096', unit: '件', category: '标准件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p14', code: 'MAT-BOLT-M10', name: '外六角螺栓 M10×40', spec: '8.8级 / 镀锌', unit: '件', category: '标准件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p15', code: 'MAT-NUT-M10', name: '六角螺母 M10', spec: '8级 / 镀锌', unit: '件', category: '标准件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p16', code: 'MAT-WASHER-10', name: '平垫圈 M10', spec: 'Q235 / 镀锌', unit: '件', category: '标准件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p17', code: 'MAT-BEARING-6206', name: '深沟球轴承 6206', spec: '6206-2RS / 内径 30', unit: '件', category: '外购件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p18', code: 'MAT-BEARING-6304', name: '深沟球轴承 6304', spec: '6304-2Z / 内径 20', unit: '件', category: '外购件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p19', code: 'MAT-BELT-A800', name: '同步带 A800', spec: '橡胶+玻纤 / 节距 8mm', unit: '条', category: '外购件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p20', code: 'MAT-PULLEY-20', name: '同步带轮 20 齿', spec: '铝合金 / 8M-20T', unit: '件', category: '外购件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p21', code: 'MAT-MOTOR-750', name: '伺服电机 750W', spec: '220V / 2.4N·m / 带刹车', unit: '台', category: '电气件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p22', code: 'MAT-DRIVER-750', name: '伺服驱动器 750W', spec: '220V / EtherCAT', unit: '台', category: '电气件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p23', code: 'MAT-SENSOR-PNP', name: '接近开关 PNP', spec: 'M12 / 常开 / DC24V', unit: '个', category: '电气件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p24', code: 'MAT-CABLE-5M', name: '传感器连接线 5m', spec: 'M12 4 芯 / 屏蔽', unit: '根', category: '电气件', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p25', code: 'MAT-BOX-600', name: '五层瓦楞纸箱 600 型', spec: '600×400×350 / 五层', unit: '个', category: '包装材料', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p26', code: 'MAT-BAG-400', name: '防锈包装袋 400 型', spec: 'VCI / 400×300', unit: '个', category: '包装材料', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p27', code: 'MAT-FILM-500', name: '缠绕膜 500mm', spec: 'PE / 500mm×2.5kg', unit: '卷', category: '包装材料', batch: true, qc: false, template: '物料标准标签', status: '启用' },
      { id: 'p28', code: 'MAT-OL-46', name: '抗磨液压油 L-HM46', spec: 'L-HM46 / 18L', unit: '桶', category: '辅料', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p29', code: 'MAT-GREASE-2', name: '锂基润滑脂 2号', spec: 'NLGI 2 / 15kg', unit: '桶', category: '辅料', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      { id: 'p30', code: 'FG-DC-002', name: '减速机安装座', spec: 'HT250 / 精加工成品', unit: '件', category: '成品', batch: true, qc: true, template: '成品标签', status: '启用' },
      { id: 'p31', code: 'FG-SH-003', name: '输出轴套', spec: '40Cr / 精加工成品', unit: '件', category: '成品', batch: true, qc: true, template: '成品标签', status: '启用' },
      { id: 'p32', code: 'MAT-SENSOR-TEMP', name: '温度传感器 PT100', spec: 'PT100 / 三线制 / 2m', unit: '个', category: '电气件', batch: true, qc: true, template: '物料标准标签', status: '启用' },
      ...GENERATED_PRODUCTS,
    ],
    warehouses: [
      { id: 'wh1', code: 'WH-01', name: '一号仓', type: '原料及通用件仓', address: 'A 厂区 1 号楼', manager: '林岚', status: '启用' },
      { id: 'wh2', code: 'WH-02', name: '二号仓', type: '成品仓', address: 'A 厂区 2 号楼', manager: '周航', status: '启用' },
    ],
    areas: [
      { id: 'arA', warehouseId: 'wh1', code: 'A', name: 'A区', type: '合格存储区', capacity: '480 件', status: '启用', route: '主通道西侧' },
      { id: 'arB', warehouseId: 'wh1', code: 'B', name: 'B区', type: '合格存储区', capacity: '700 件', status: '启用', route: '主通道东侧' },
      { id: 'arC', warehouseId: 'wh1', code: 'C', name: 'C区', type: '标准件区', capacity: '1200 件', status: '启用', route: '主通道北侧' },
      { id: 'arQ', warehouseId: 'wh1', code: 'Q', name: '待检区', type: '待检暂存区', capacity: '200 件', status: '启用', route: '收货口东侧' },
      { id: 'arR', warehouseId: 'wh1', code: 'R', name: '隔离区', type: '不合格隔离区', capacity: '120 件', status: '启用', route: '主通道尽头' },
      { id: 'arO', warehouseId: 'wh1', code: 'O', name: '出库暂存区', type: '出库交接区', capacity: '200 件', status: '启用', route: '出库月台' },
      { id: 'arFG', warehouseId: 'wh2', code: 'FG', name: '成品区', type: '合格成品区', capacity: '800 件', status: '启用', route: '成品仓主通道' },
    ],
    locations: [
      { id: 'lA01', areaId: 'arA', code: 'A区-01', type: '重型货架', capacity: '120 件', status: '启用', pickOrder: 10 },
      { id: 'lA02', areaId: 'arA', code: 'A区-02', type: '重型货架', capacity: '120 件', status: '启用', pickOrder: 20 },
      { id: 'lA03', areaId: 'arA', code: 'A区-03', type: '重型货架', capacity: '120 件', status: '启用', pickOrder: 30 },
      { id: 'lB03', areaId: 'arB', code: 'B区-03', type: '中型货架', capacity: '400 件', status: '启用', pickOrder: 40 },
      { id: 'lB07', areaId: 'arB', code: 'B区-07', type: '中型货架', capacity: '300 件', status: '启用', pickOrder: 50 },
      { id: 'lC01', areaId: 'arC', code: 'C区-01', type: '流利式货架', capacity: '1000 件', status: '启用', pickOrder: 60 },
      { id: 'lQ01', areaId: 'arQ', code: '待检区-01', type: '待检位', capacity: '200 件', status: '启用', pickOrder: 70 },
      { id: 'lR01', areaId: 'arR', code: '隔离区-01', type: '隔离位', capacity: '120 件', status: '启用', pickOrder: 80 },
      { id: 'lO01', areaId: 'arO', code: '出库暂存-01', type: '地堆位', capacity: '200 件', status: '启用', pickOrder: 90 },
      { id: 'lFG01', areaId: 'arFG', code: '成品区-01', type: '重型货架', capacity: '500 件', status: '启用', pickOrder: 10 },
    ],
    containers: [
      { id: 'c1', code: 'CNT-P-001', type: '标准托盘', capacity: '60 件', status: '占用', locationId: 'lA01', productId: 'p2', qty: 60, batch: 'L260906-C' },
      { id: 'c2', code: 'CNT-P-002', type: '标准托盘', capacity: '60 件', status: '占用', locationId: 'lA01', productId: 'p2', qty: 58, batch: 'L260906-C' },
      { id: 'c3', code: 'CNT-B-003', type: '周转箱', capacity: '300 件', status: '占用', locationId: 'lB07', productId: 'p4', qty: 260, batch: 'L260904-D' },
      { id: 'c4', code: 'CNT-P-004', type: '标准托盘', capacity: '60 件', status: '空闲', locationId: 'lO01', productId: '', qty: 0, batch: '' },
      { id: 'c5', code: 'CNT-Q-001', type: '周转箱', capacity: '100 件', status: '占用', locationId: 'lQ01', productId: 'p6', qty: 80, batch: 'L260907-QC' },
      { id: 'c6', code: 'CNT-FG-001', type: '成品托盘', capacity: '150 件', status: '占用', locationId: 'lFG01', productId: 'p7', qty: 120, batch: 'L260906-FG' },
    ],
    suppliers: [
      {
        id: 'sup1',
        code: 'S001',
        name: '华锐精密制造',
        contact: '陈立',
        phone: '138****6021',
        category: '金属结构件',
        template: 'STD-LBL / V3',
        status: '启用',
        accountId: 'acc_sup_huarui',
        createdAt: '2026-09-01',
      },
      ...EXTRA_SUPPLIERS,
    ],
    accounts: [
      { id: 'admin', username: 'admin', displayName: '超级管理员', role: 'super_admin', client: 'pc', status: '启用', supplierId: '', initialPassword: 'Hx@Admin2026' },
      { id: 'wh_manual', username: 'wh_manual', displayName: '手工仓管理员', role: 'manual_admin', client: 'pc', status: '启用', supplierId: '', initialPassword: 'Hx@123456' },
      { id: 'wh_smart', username: 'wh_smart', displayName: '智能仓管理员', role: 'smart_admin', client: 'pc', status: '启用', supplierId: '', initialPassword: 'Hx@123456' },
      { id: 'acc_sup_huarui', username: 'sup_huarui', displayName: '华锐精密制造', role: 'supplier', client: 'pc', status: '启用', supplierId: 'sup1', initialPassword: 'Hx@123456' },
      { id: 'pda_manual', username: 'pda_manual', displayName: '周航', role: 'manual_operator', client: 'pda', status: '启用', supplierId: '', initialPassword: 'Hx@123456' },
      { id: 'pda_smart', username: 'pda_smart', displayName: '陈琪', role: 'smart_operator', client: 'pda', status: '启用', supplierId: '', initialPassword: 'Hx@123456' },
      ...EXTRA_SUPPLIER_ACCOUNTS,
    ],
    inventory: [
      { id: 'inv1', productId: 'p1', warehouseId: 'wh1', areaId: 'arA', locationId: 'lA02', containerId: '', qty: 46, batch: 'L260907-A', status: '可用', updatedAt: '08:42' },
      { id: 'inv2', productId: 'p2', warehouseId: 'wh1', areaId: 'arA', locationId: 'lA01', containerId: 'c1', qty: 60, batch: 'L260906-C', status: '可用', updatedAt: '09:12' },
      { id: 'inv3', productId: 'p2', warehouseId: 'wh1', areaId: 'arA', locationId: 'lA01', containerId: 'c2', qty: 58, batch: 'L260906-C', status: '可用', updatedAt: '09:12' },
      { id: 'inv4', productId: 'p3', warehouseId: 'wh1', areaId: 'arB', locationId: 'lB03', containerId: '', qty: 320, batch: 'L260905-B', status: '可用', updatedAt: '09:05' },
      { id: 'inv5', productId: 'p4', warehouseId: 'wh1', areaId: 'arB', locationId: 'lB07', containerId: 'c3', qty: 260, batch: 'L260904-D', status: '可用', updatedAt: '08:58' },
      { id: 'inv6', productId: 'p5', warehouseId: 'wh1', areaId: 'arC', locationId: 'lC01', containerId: '', qty: 840, batch: 'L260903-A', status: '可用', updatedAt: '08:40' },
      { id: 'inv7', productId: 'p6', warehouseId: 'wh1', areaId: 'arQ', locationId: 'lQ01', containerId: 'c5', qty: 80, batch: 'L260907-QC', status: '待检', updatedAt: '09:26' },
      { id: 'inv8', productId: 'p7', warehouseId: 'wh2', areaId: 'arFG', locationId: 'lFG01', containerId: '', qty: 140, batch: 'L260906-FG', status: '可用', updatedAt: '09:10' },
      { id: 'inv9', productId: 'p7', warehouseId: 'wh2', areaId: 'arFG', locationId: 'lFG01', containerId: 'c6', qty: 120, batch: 'L260906-FG', status: '可用', updatedAt: '09:10' },
    ],
    ledger: [
      { id: 'LGR-260907-010', time: '09:26', type: '待检入库', docId: 'RK-260907-009', productId: 'p6', batch: 'L260907-QC', warehouseId: 'wh1', locationId: 'lQ01', containerId: 'c5', qty: 80, unit: '件', operator: '周航', note: '到货登记，进入待检区' },
      { id: 'LGR-260907-009', time: '09:12', type: '上架入库', docId: 'RK-260907-008', productId: 'p2', batch: 'L260906-C', warehouseId: 'wh1', locationId: 'lA01', containerId: 'c2', qty: 58, unit: '件', operator: '周航', note: '扫码上架 CNT-P-002' },
      { id: 'LGR-260907-008', time: '09:10', type: '完工入库', docId: 'RK-260907-007', productId: 'p7', batch: 'L260906-FG', warehouseId: 'wh2', locationId: 'lFG01', containerId: '', qty: 260, unit: '件', operator: '周航', note: '成品完工入库' },
      { id: 'LGR-260907-007', time: '09:05', type: '上架入库', docId: 'RK-260907-006', productId: 'p3', batch: 'L260905-B', warehouseId: 'wh1', locationId: 'lB03', containerId: '', qty: 320, unit: '件', operator: '陈琪', note: '扫码收货并上架' },
      { id: 'LGR-260907-006', time: '08:58', type: '上架入库', docId: 'RK-260907-005', productId: 'p4', batch: 'L260904-D', warehouseId: 'wh1', locationId: 'lB07', containerId: 'c3', qty: 260, unit: '件', operator: '周航', note: '扫码收货并上架' },
      { id: 'LGR-260907-005', time: '08:42', type: '上架入库', docId: 'RK-260907-004', productId: 'p1', batch: 'L260907-A', warehouseId: 'wh1', locationId: 'lA02', containerId: '', qty: 46, unit: '件', operator: '周航', note: '扫码收货并上架' },
      { id: 'LGR-260907-004', time: '08:40', type: '上架入库', docId: 'RK-260907-003', productId: 'p5', batch: 'L260903-A', warehouseId: 'wh1', locationId: 'lC01', containerId: '', qty: 840, unit: '件', operator: '周航', note: '扫码收货并上架' },
      { id: 'LGR-260907-003', time: '09:12', type: '上架入库', docId: 'RK-260907-002', productId: 'p2', batch: 'L260906-C', warehouseId: 'wh1', locationId: 'lA01', containerId: 'c1', qty: 60, unit: '件', operator: '周航', note: '扫码上架 CNT-P-001' },
    ],
    barcodeRecords: createSeedBarcodeRecords(),
    purchaseOrders: [
      { id: 'POL-001', poNo: 'PO-ERP-260907-001', lineNo: '10', supplierId: 'sup1', productId: 'p1', qty: 180, plannedQty: 180, receivedQty: 0, unit: '件', due: '2026-09-07 10:30', warehouseId: 'wh1', erpStatus: '已审核', syncAt: '09:18' },
      { id: 'POL-002', poNo: 'PO-ERP-260907-001', lineNo: '20', supplierId: 'sup1', productId: 'p2', qty: 150, plannedQty: 0, receivedQty: 0, unit: '件', due: '2026-09-07 14:00', warehouseId: 'wh1', erpStatus: '已审核', syncAt: '09:18' },
      { id: 'POL-003', poNo: 'PO-ERP-260905-016', lineNo: '10', supplierId: 'sup1', productId: 'p3', qty: 320, plannedQty: 320, receivedQty: 320, unit: '件', due: '2026-09-05 15:00', warehouseId: 'wh1', erpStatus: '已完成', syncAt: '09:02' },
      structuredClone(SHOWCASE_PURCHASE_HEADER),
      { id: 'POL-004', poNo: 'PO-ERP-260907-002', lineNo: '10', supplierId: 'sup4', productId: 'p10', qty: 96, plannedQty: 0, receivedQty: 0, unit: '件', due: '2026-09-07 16:00', warehouseId: 'wh1', erpStatus: '已审核', syncAt: '09:32' },
      { id: 'POL-005', poNo: 'PO-ERP-260907-002', lineNo: '20', supplierId: 'sup4', productId: 'p11', qty: 120, plannedQty: 30, receivedQty: 0, unit: '件', due: '2026-09-08 11:00', warehouseId: 'wh1', erpStatus: '已审核', syncAt: '09:32' },
      { id: 'POL-006', poNo: 'PO-ERP-260907-003', lineNo: '10', supplierId: 'sup7', productId: 'p14', qty: 600, plannedQty: 0, receivedQty: 0, unit: '件', due: '2026-09-08 09:00', warehouseId: 'wh1', erpStatus: '已审核', syncAt: '09:35' },
    ],
    purchasePlans: [
      { id: 'PP-260907-001', poLineId: 'POL-001', poNo: 'PO-ERP-260907-001', supplierId: 'sup1', productId: 'p1', qty: 180, eta: '2026-09-07 10:30', warehouseId: 'wh1', status: '已发布', createdBy: '超级管理员', publishedAt: '09:18', batch: 'L260907-B' },
      structuredClone(SHOWCASE_PURCHASE_PLAN),
    ],
    supplierSalesOrders: [
      { id: 'SSO-260907-001', supplierId: 'sup1', planId: 'PP-260907-001', poNo: 'PO-ERP-260907-001', productId: 'p1', qty: 180, due: '2026-09-07 10:30', warehouseId: 'wh1', status: '待接单', acceptedAt: '', outboundId: '', inboundId: 'RK-260907-001' },
    ],
    supplierOutboundOrders: [],
    inboundOrders: [
      {
        id: 'RK-260907-001',
        type: '采购入库',
        source: '采购计划 PP-260907-001',
        sourceNo: 'PO-ERP-260907-001',
        supplierId: 'sup1',
        customerName: '',
        warehouseId: 'wh1',
        productId: 'p1',
        plannedQty: 180,
        receivedQty: 0,
        passedQty: 0,
        rejectedQty: 0,
        placedQty: 0,
        batch: 'L260907-B',
        qcRequired: true,
        eta: '2026-09-07 10:30',
        status: '待供应商接单',
        linkedSalesOrderId: 'SSO-260907-001',
        linkedSupplierOutboundId: '',
        createdAt: '09:18',
        timeline: [
          { time: '09:18', text: '采购计划 PP-260907-001 已发布，生成采购入库订单', tone: 'info' },
          { time: '09:18', text: '等待供应商在门户接单', tone: 'warning' },
        ],
      },
      {
        id: 'RK-260907-002',
        type: '生产完工入库',
        source: 'MES 报工触发',
        sourceNo: 'MO-260906-008',
        supplierId: '',
        customerName: '',
        warehouseId: 'wh2',
        productId: 'p7',
        plannedQty: 420,
        receivedQty: 0,
        passedQty: 0,
        rejectedQty: 0,
        placedQty: 0,
        batch: 'L260907-FG',
        qcRequired: true,
        eta: '2026-09-07 11:30',
        status: '待收货',
        linkedSalesOrderId: '',
        linkedSupplierOutboundId: '',
        createdAt: '09:30',
        timeline: [
          { time: '09:30', text: 'MES 完工报工触发成品入库订单', tone: 'info' },
          { time: '09:30', text: '等待仓库扫码收货', tone: 'warning' },
        ],
      },
      {
        id: 'RK-260907-003',
        type: '销售退货入库',
        source: '仓储直接创建',
        sourceNo: 'XT-260907-003',
        supplierId: '',
        customerName: '无锡远拓机电',
        warehouseId: 'wh1',
        productId: 'p2',
        plannedQty: 12,
        receivedQty: 12,
        passedQty: 0,
        rejectedQty: 0,
        placedQty: 0,
        batch: 'L260907-R01',
        qcRequired: true,
        eta: '2026-09-07 09:45',
        status: '待质检',
        linkedSalesOrderId: '',
        linkedSupplierOutboundId: '',
        createdAt: '09:45',
        timeline: [
          { time: '09:45', text: '销售退货入库订单由仓储直接创建', tone: 'info' },
          { time: '09:52', text: 'PDA 扫码收货 12 件，进入待检', tone: 'info' },
        ],
      },
      ...structuredClone(SHOWCASE_INBOUND_ORDERS),
    ],
    salesOrders: [
      { id: 'SO-ERP-260907-011', customerId: 'cust1', customerName: '苏州启衡自动化', productId: 'p7', qty: 120, plannedQty: 120, shippedQty: 0, due: '2026-09-08 12:00', erpStatus: '已审核', syncAt: '09:20', status: '已排发货' },
      { id: 'SO-ERP-260907-012', customerId: 'cust2', customerName: '无锡远拓机电', productId: 'p3', qty: 80, plannedQty: 0, shippedQty: 0, due: '2026-09-09 16:00', erpStatus: '已审核', syncAt: '09:22', status: '待排发货' },
      structuredClone(SHOWCASE_SALES_ORDER),
      { id: 'SO-ERP-260907-013', customerId: 'cust1', customerName: '苏州启衡自动化', productId: 'p21', qty: 30, plannedQty: 0, shippedQty: 0, due: '2026-09-10 15:00', erpStatus: '已审核', syncAt: '09:34', status: '待排发货' },
      { id: 'SO-ERP-260907-014', customerId: 'cust2', customerName: '无锡远拓机电', productId: 'p22', qty: 24, plannedQty: 0, shippedQty: 0, due: '2026-09-11 10:00', erpStatus: '已审核', syncAt: '09:36', status: '待排发货' },
      { id: 'SO-ERP-260907-015', customerId: 'cust3', customerName: '南通启航装备', productId: 'p25', qty: 200, plannedQty: 0, shippedQty: 0, due: '2026-09-11 16:00', erpStatus: '已审核', syncAt: '09:38', status: '待排发货' },
    ],
    shippingPlans: [
      { id: 'FP-260907-001', salesOrderId: 'SO-ERP-260907-011', customerName: '苏州启衡自动化', productId: 'p7', qty: 120, warehouseId: 'wh2', shipDate: '2026-09-07', address: '苏州市工业园区星湖街 88 号', status: '已发布', outboundId: 'CK-260907-001', createdBy: '超级管理员', createdAt: '09:26' },
      structuredClone(SHOWCASE_SHIPPING_PLAN),
    ],
    outboundOrders: [
      {
        id: 'CK-260907-001',
        type: '销售出库',
        source: '销售发货计划 FP-260907-001',
        sourceNo: 'SO-ERP-260907-011',
        targetName: '苏州启衡自动化',
        warehouseId: 'wh2',
        productId: 'p7',
        requestedQty: 120,
        pickedQty: 0,
        unit: '件',
        allowOverIssue: false,
        fulfillment: 'smart',
        fulfillmentLabel: '智能仓任务管理',
        lines: [
          { id: 'CK-260907-001-01', lineNo: 10, productId: 'p7', requestedQty: 120, pickedQty: 0, batch: 'L260906-FG', remark: '成品托盘出库 · 智能仓执行' },
        ],
        status: '待拣货',
        createdAt: '09:26',
        timeline: [
          { time: '09:26', text: '销售发货计划发布，生成销售出库订单', tone: 'info' },
          { time: '09:26', text: '路由至智能仓任务管理，等待派车执行', tone: 'warning' },
        ],
      },
      {
        id: 'CK-260907-002',
        type: '生产领料',
        source: '生产订单需求',
        sourceNo: 'MO-260907-03',
        targetName: '装配一线',
        warehouseId: 'wh1',
        productId: 'p3',
        requestedQty: 120,
        pickedQty: 0,
        unit: '件',
        allowOverIssue: true,
        status: '待拣货',
        createdAt: '10:06',
        timeline: [
          { time: '10:06', text: '装配一线提交领料需求，允许超发留痕', tone: 'info' },
          { time: '10:06', text: '等待仓库拣货发料', tone: 'warning' },
        ],
      },
      ...structuredClone(SHOWCASE_OUTBOUND_ORDERS),
    ],
    transferOrders: [
      { id: 'DB-260907-001', fromWarehouseId: 'wh1', fromLocationId: 'lA01', toWarehouseId: 'wh1', toLocationId: 'lB03', productId: 'p2', batch: 'L260906-C', qty: 24, unit: '件', status: '待执行', createdBy: '超级管理员', createdAt: '10:10', completedAt: '' },
      structuredClone(SHOWCASE_TRANSFER_ORDER),
    ],
    stocktakes: [
      { id: 'PD-260907-001', warehouseId: 'wh1', scope: 'B区-07', inventoryId: 'inv5', productId: 'p4', batch: 'L260904-D', bookQty: 260, countedQty: null, diff: null, assignee: '周航', status: '待盘点', createdAt: '10:12', countedAt: '', approvedAt: '' },
      structuredClone(SHOWCASE_STOCKTAKE_ORDER),
    ],
    tasks: [
      { id: 'T-0948', type: '移库', title: '空托盘回收', cargoQty: 6, cargoUnit: '托', from: '装配一线', to: '托盘缓存区', priority: 'normal', status: 'queued', progress: 0, device: '', note: '普通任务，按优先级等待可用设备', businessTaskId: 'BT-260907-004', operationId: 'OP-260907-003' },
      { id: 'T-0951', type: '上架', title: '6061 铝型材支架', cargoQty: 60, cargoUnit: '件', from: '入库口', to: 'A区-01', priority: 'normal', status: 'running', progress: 68, device: 'AGV-02', note: '沿主通道前往 A 区', businessTaskId: 'BT-260907-002', operationId: 'OP-260907-001' },
      { id: 'T-0952', type: '发料', title: '深沟球轴承 6205', cargoQty: 80, cargoUnit: '件', from: 'B区-03', to: '装配一线', priority: 'normal', status: 'running', progress: 24, device: 'AGV-03', note: '取货校验通过 · 已离开 B 区', businessTaskId: 'BT-260907-003', operationId: 'OP-260907-002' },
      { id: 'T-0950', type: '发料', title: '丁腈橡胶隔振垫', cargoQty: 200, cargoUnit: '件', from: 'B区-07', to: '装配一线', priority: 'normal', status: 'exception', progress: 37, device: 'AGV-01', note: '取货位扫码为空，实物校验未通过', exceptionId: 'EX-260907-01', businessTaskId: 'BT-260907-005', operationId: 'OP-260907-004', productId: 'p4', warehouseId: 'wh1', sourceLocationId: 'lB07', containerId: 'c3', destinationLabel: '装配一线' },
    ],
    workTasks: [],
    devices: [
      { id: 'AGV-01', model: '潜伏顶升 · F3', status: 'exception', battery: 64, position: 'B区-07', taskId: 'T-0950', node: 'N-B07', kind: '搬运 AGV' },
      { id: 'AGV-02', model: '潜伏顶升 · F3', status: 'running', battery: 82, position: 'A区主通道', taskId: 'T-0951', node: 'N-MAINW', kind: '搬运 AGV' },
      { id: 'AGV-03', model: '辊筒对接 · R2', status: 'running', battery: 71, position: 'B区通道口', taskId: 'T-0952', node: 'N-B-AISLE', kind: '搬运 AGV' },
    ],
    dispatch: { urgentInserted: false, assignedId: '' },
    smart: {
      businessTasks: [
        {
          id: 'BT-260907-001',
          name: '成品销售出库',
          sourceOrderId: 'CK-260907-001',
          sourceNo: 'SO-ERP-260907-011',
          partner: '苏州启衡自动化',
          warehouseId: 'wh2',
          productId: 'p7',
          qty: 120,
          unit: '件',
          batch: 'L260906-FG',
          containerId: 'c6',
          priority: '普通',
          status: '待编排',
          due: '12:00',
          createdAt: '09:26',
          routeHint: '成品区-01 → 出库复核站 · 成品托盘',
        },
        {
          id: 'BT-260907-002',
          name: '采购到货上架',
          sourceOrderId: 'ASN-260907-018',
          sourceNo: 'PO-ERP-260907-001',
          partner: '华锐精密制造',
          warehouseId: 'wh1',
          productId: 'p2',
          qty: 60,
          unit: '件',
          batch: 'L260906-C',
          containerId: '',
          priority: '普通',
          status: '作业中',
          due: '10:30',
          createdAt: '09:40',
          routeHint: '入库交接站 → A区-01',
        },
        {
          id: 'BT-260907-003',
          name: '生产领料出库',
          sourceOrderId: 'MO-260907-03',
          sourceNo: 'CK-260907-002',
          partner: '装配一线',
          warehouseId: 'wh1',
          productId: 'p3',
          qty: 80,
          unit: '件',
          batch: 'L260905-B',
          containerId: '',
          priority: '普通',
          status: '作业中',
          due: '10:45',
          createdAt: '09:48',
          routeHint: 'B区-03 → 装配一线',
        },
        {
          id: 'BT-260907-004',
          name: '空托盘回收',
          sourceOrderId: 'RT-260907-002',
          sourceNo: '装配一线退回',
          partner: '装配一线',
          warehouseId: 'wh1',
          productId: '',
          qty: 6,
          unit: '托',
          batch: '',
          containerId: '',
          priority: '普通',
          status: '已编排',
          due: '11:10',
          createdAt: '10:02',
          routeHint: '装配一线 → 托盘缓存区',
        },
        {
          id: 'BT-260907-005',
          name: '产线补料',
          sourceOrderId: 'MO-260907-03',
          sourceNo: '缺料呼叫 CALL-018',
          partner: '装配一线',
          warehouseId: 'wh1',
          productId: 'p4',
          qty: 200,
          unit: '件',
          batch: 'L260904-D',
          containerId: 'c3',
          priority: '优先',
          status: '异常挂起',
          due: '10:20',
          createdAt: '09:52',
          routeHint: 'B区-07 → 装配一线',
        },
      ],
      operations: [
        {
          id: 'OP-260907-001',
          businessTaskId: 'BT-260907-002',
          seq: 1,
          category: '设备作业',
          type: '上架搬运',
          title: '6061 铝型材支架入库上架',
          fromLabel: '入库交接站',
          fromNode: 'N-RECV',
          toLabel: 'A区-01',
          toNode: 'N-A01',
          stationId: 'ST-RCV-01',
          stationName: '入库交接站',
          productId: 'p2',
          cargoQty: 60,
          cargoUnit: '件',
          containerId: '',
          deviceTaskId: 'T-0951',
          dependsOn: '',
          requiresHandover: false,
          status: '执行中',
          createdAt: '09:40',
        },
        {
          id: 'OP-260907-002',
          businessTaskId: 'BT-260907-003',
          seq: 1,
          category: '设备作业',
          type: '线边配送',
          title: '深沟球轴承 6205 线边配送',
          fromLabel: 'B区-03',
          fromNode: 'N-B-AISLE',
          toLabel: '装配一线',
          toNode: 'N-B-AISLE',
          stationId: 'ST-LINE-01',
          stationName: '产线交接点',
          productId: 'p3',
          cargoQty: 80,
          cargoUnit: '件',
          containerId: '',
          deviceTaskId: 'T-0952',
          dependsOn: '',
          requiresHandover: false,
          status: '执行中',
          createdAt: '09:48',
        },
        {
          id: 'OP-260907-003',
          businessTaskId: 'BT-260907-004',
          seq: 1,
          category: '设备作业',
          type: '空托回收',
          title: '装配一线空托盘回收',
          fromLabel: '装配一线',
          fromNode: 'N-B-AISLE',
          toLabel: '托盘缓存区',
          toNode: 'N-RECV',
          stationId: 'ST-LINE-01',
          stationName: '产线交接点',
          productId: '',
          cargoQty: 6,
          cargoUnit: '托',
          containerId: '',
          deviceTaskId: 'T-0948',
          dependsOn: '',
          requiresHandover: false,
          status: '待分配',
          createdAt: '10:02',
        },
        {
          id: 'OP-260907-004',
          businessTaskId: 'BT-260907-005',
          seq: 1,
          category: '设备作业',
          type: '产线补料配送',
          title: '丁腈橡胶隔振垫补料配送',
          fromLabel: 'B区-07',
          fromNode: 'N-B07',
          toLabel: '装配一线',
          toNode: 'N-B-AISLE',
          stationId: 'ST-LINE-01',
          stationName: '产线交接点',
          productId: 'p4',
          cargoQty: 200,
          cargoUnit: '件',
          containerId: 'c3',
          deviceTaskId: 'T-0950',
          dependsOn: '',
          requiresHandover: false,
          status: '异常挂起',
          createdAt: '09:52',
        },
      ],
      receipts: [],
    },
    mesOrders: [
      { id: 'MO-260907-03', productName: '电机端盖', planQty: 600, due: '今日晚班', status: '待开工', inputMaterial: 'ADC12 铝合金锭', inputQty: 642, outputQty: 600, standard: 1.05, doneAt: '', receiptNo: '' },
    ],
    auditLogs: [
      { id: 'LOG-260907-008', time: '10:12', actor: '系统', role: '系统任务', action: '生成盘点任务', detail: 'PD-260907-001 · 一号仓 B区-07 · 丁腈橡胶隔振垫', ip: '系统' },
      { id: 'LOG-260907-007', time: '10:10', actor: '超级管理员', role: '超级管理员', action: '创建调拨订单', detail: 'DB-260907-001 · A区-01 → B区-03 · 24 件', ip: '10.12.8.21' },
      { id: 'LOG-260907-006', time: '10:06', actor: '生产计划', role: 'MES', action: '生成生产领料需求', detail: 'CK-260907-002 · 装配一线 · 深沟球轴承 6205 × 120', ip: '10.12.8.16' },
      { id: 'LOG-260907-005', time: '09:30', actor: 'MES 接口', role: '系统接口', action: '生成完工入库订单', detail: 'RK-260907-002 · 电机端盖 × 420', ip: '10.12.8.10' },
      { id: 'LOG-260907-004', time: '09:26', actor: '超级管理员', role: '超级管理员', action: '发布销售发货计划', detail: 'FP-260907-001 · 苏州启衡自动化 · 电机端盖 × 120', ip: '10.12.8.21' },
      { id: 'LOG-260907-003', time: '09:18', actor: 'ERP 接口', role: '系统接口', action: '同步采购订单', detail: 'PO-ERP-260907-001 · 华锐精密制造 · 2 行', ip: '10.12.8.10' },
      { id: 'LOG-260907-002', time: '09:18', actor: '超级管理员', role: '超级管理员', action: '发布采购计划', detail: 'PP-260907-001 · 304 不锈钢轴承座 × 180', ip: '10.12.8.21' },
      { id: 'LOG-260907-001', time: '09:02', actor: 'ERP 接口', role: '系统接口', action: '同步采购订单变更', detail: 'PO-ERP-260905-016 · 已完成收货', ip: '10.12.8.10' },
    ],
  }
}

function seedState() {
  const state = legacySeedState()
  state.counters.transportTask = 6
  state.counters.smartReceipt = 1
  state.counters.interfaceLog = 7
  state.counters.smartDevice = 6

  state.transferOrders.push(
    { id: 'DB-260907-002', type: '跨仓调拨', fromWarehouseId: 'wh1', fromAreaId: 'arA', fromLocationId: 'lA02', toWarehouseId: 'wh2', toAreaId: 'arFG', toLocationId: 'lFG01', productId: 'p1', batch: 'L260907-A', qty: 10, unit: '件', status: '待执行', fulfillment: 'smart', createdBy: '智能仓调度', createdAt: '09:55' },
    { id: 'DB-260907-003', type: '跨区调拨', fromWarehouseId: 'wh1', fromAreaId: 'arC', fromLocationId: 'lC01', toWarehouseId: 'wh1', toAreaId: 'arA', toLocationId: 'lA03', productId: 'p5', batch: 'L260903-A', qty: 50, unit: '件', status: '待执行', fulfillment: 'smart', createdBy: '智能仓调度', createdAt: '09:56' },
    { id: 'DB-260907-004', type: '同区移位', fromWarehouseId: 'wh1', fromAreaId: 'arA', fromLocationId: 'lA01', toWarehouseId: 'wh1', toAreaId: 'arA', toLocationId: 'lA03', productId: 'p2', batch: 'L260906-C', qty: 58, unit: '件', status: '待执行', fulfillment: 'smart', createdBy: '智能仓调度', createdAt: '09:57' },
  )

  state.devices = [
    { id: 'AGV-01', code: 'AGV-01', name: '潜伏顶升1号', type: 'latent', typeLabel: '潜伏顶升 AGV', model: 'F3', loadKg: 500, capabilities: ['出库搬运', '合并领料搬运', '入库上架', '同区移位', '跨区转移', '跨仓调拨', '空托回收', '车辆调位'], supportsDirect: true, containerTypes: ['标准托盘', '成品托盘', '周转箱'], enabled: true, onlineStatus: 'online', status: 'exception', runStatus: 'exception', battery: 64, position: 'A区-01', locationLabel: 'A区-01', node: 'N-A01', taskId: 'T-260907-004', source: '外部同步', externalId: 'RCS-AGV-01', syncTime: '09:58' },
    { id: 'AGV-02', code: 'AGV-02', name: '潜伏顶升2号', type: 'latent', typeLabel: '潜伏顶升 AGV', model: 'F3', loadKg: 500, capabilities: ['出库搬运', '合并领料搬运', '入库上架', '同区移位', '跨区转移', '跨仓调拨', '车辆调位'], supportsDirect: true, containerTypes: ['标准托盘', '成品托盘', '周转箱'], enabled: true, onlineStatus: 'online', status: 'assigned', runStatus: 'assigned', battery: 82, position: '主通道西段', locationLabel: '主通道西段', node: 'N-MAINW', taskId: 'T-260907-002', source: '外部同步', externalId: 'RCS-AGV-02', syncTime: '09:58' },
    { id: 'AGV-03', code: 'AGV-03', name: '滚筒对接1号', type: 'roller', typeLabel: '滚筒对接 AGV', model: 'R2', loadKg: 300, capabilities: ['出库搬运', '跨区转移', '跨仓调拨', '车辆调位'], supportsDirect: false, containerTypes: ['标准托盘', '周转箱'], enabled: true, onlineStatus: 'online', status: 'running', runStatus: 'running', battery: 71, position: '主通道交汇', locationLabel: '主通道交汇', node: 'N-MID', taskId: 'T-260907-003', source: '外部同步', externalId: 'RCS-AGV-03', syncTime: '09:58' },
    { id: 'AGV-04', code: 'AGV-04', name: '叉取搬运1号', type: 'forklift', typeLabel: '叉取式 AGV', model: 'F10', loadKg: 1000, capabilities: ['出库搬运', '合并领料搬运', '入库上架', '同区移位', '跨区转移', '跨仓调拨', '空托回收', '车辆调位'], supportsDirect: true, containerTypes: ['标准托盘', '成品托盘', '周转箱'], enabled: true, onlineStatus: 'online', status: 'idle', runStatus: 'idle', battery: 91, position: '待命区', locationLabel: '待命区', node: 'N-RECV', taskId: '', source: '手工维护', externalId: '', syncTime: '10:05' },
    { id: 'AGV-05', code: 'AGV-05', name: '潜伏顶升3号', type: 'latent', typeLabel: '潜伏顶升 AGV', model: 'F3', loadKg: 500, capabilities: ['出库搬运', '合并领料搬运', '入库上架', '同区移位', '跨区转移', '车辆调位'], supportsDirect: true, containerTypes: ['标准托盘', '成品托盘', '周转箱'], enabled: true, onlineStatus: 'online', status: 'charging', runStatus: 'charging', battery: 32, position: '充电区', locationLabel: '充电区', node: 'N-CHARGE', taskId: '', source: '外部同步', externalId: 'RCS-AGV-05', syncTime: '09:58' },
  ]

  state.tasks = [
    {
      id: 'T-260907-001', title: '电机端盖 · 成品销售出库', taskType: '出库搬运', taskTypeLabel: '出库搬运', moveScope: 'station', moveScopeLabel: '库位 → 出库交接点',
      sourceType: '出库订单', sourceOrderId: 'CK-260907-001', sourceLineId: 'CK-260907-001-01', sourceNo: 'SO-ERP-260907-011',
      warehouseId: 'wh2', productId: 'p7', batch: 'L260906-FG', cargoQty: 120, cargoUnit: '件', carrierType: 'container', carrierLabel: '容器搬运', containerId: 'c6', containerCode: 'CNT-FG-001',
      fromWarehouseId: 'wh2', fromAreaId: 'arFG', fromLocationId: 'lFG01', fromLabel: '二号仓 / 成品区 / 成品区-01', fromNode: 'N-FG01',
      toWarehouseId: 'wh2', toAreaId: '', toLocationId: '', toLabel: '二号仓 / 出库交接区 / 出库复核站', toNode: 'N-PICK',
      priority: 'normal', priorityLabel: '普通', status: 'pending', stage: '待分配车辆', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'device', executorName: '',
      requiresConfirm: true, confirmPolicy: 'manual', stockAction: 'outbound', flow: 'transport', route: ['N-FG01', 'N-FG-AISLE', 'N-MID', 'N-PICK'], routeIndex: 0,
      exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: '系统', createdAt: '10:05', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '10:05', waitingSince: '10:05', ageingFlag: false,
      note: '销售出库成品托盘，出库复核站需要人工点数确认', timeline: [{ time: '10:05', text: '由出库订单 CK-260907-001 生成智能仓搬运任务', tone: 'info' }],
    },
    {
      id: 'T-260907-002', title: '304 不锈钢轴承座 · 跨仓调拨', taskType: '跨仓调拨', taskTypeLabel: '跨仓调拨', moveScope: 'cross_warehouse', moveScopeLabel: '多仓库转移',
      sourceType: '调拨订单', sourceOrderId: 'DB-260907-002', sourceLineId: '', sourceNo: '',
      warehouseId: 'wh1', productId: 'p1', batch: 'L260907-A', cargoQty: 10, cargoUnit: '件', carrierType: 'direct', carrierLabel: '直接搬运', containerId: '', containerCode: '',
      fromWarehouseId: 'wh1', fromAreaId: 'arA', fromLocationId: 'lA02', fromLabel: '一号仓 / A区 / A区-02', fromNode: 'N-A01',
      toWarehouseId: 'wh2', toAreaId: 'arFG', toLocationId: 'lFG01', toLabel: '二号仓 / 成品区 / 成品区-01', toNode: 'N-FG01',
      priority: 'high', priorityLabel: '加急', status: 'queued', stage: '已派车，等待开始', progress: 0, deviceId: 'AGV-02', deviceCode: 'AGV-02', device: 'AGV-02', executorType: 'device', executorName: 'AGV-02',
      requiresConfirm: false, confirmPolicy: 'auto', stockAction: 'transfer', flow: 'transport', route: ['N-A01', 'N-MID', 'N-FG01'], routeIndex: 0,
      exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: '智能仓调度', createdAt: '09:55', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '09:59', waitingSince: '09:55', ageingFlag: false,
      note: '跨仓调拨，车辆到位后自动回执', timeline: [{ time: '09:55', text: '由调拨订单 DB-260907-002 生成任务', tone: 'info' }, { time: '09:59', text: '已分配 AGV-02，等待开始执行', tone: 'blue' }],
    },
    {
      id: 'T-260907-003', title: '内六角螺栓 M8×30 · 跨区调拨', taskType: '跨区转移', taskTypeLabel: '跨区转移', moveScope: 'cross_area', moveScopeLabel: '同仓跨库区转移',
      sourceType: '调拨订单', sourceOrderId: 'DB-260907-003', sourceLineId: '', sourceNo: '',
      warehouseId: 'wh1', productId: 'p5', batch: 'L260903-A', cargoQty: 50, cargoUnit: '件', carrierType: 'direct', carrierLabel: '直接搬运', containerId: '', containerCode: '',
      fromWarehouseId: 'wh1', fromAreaId: 'arC', fromLocationId: 'lC01', fromLabel: '一号仓 / C区 / C区-01', fromNode: 'N-MAINW',
      toWarehouseId: 'wh1', toAreaId: 'arA', toLocationId: 'lA03', toLabel: '一号仓 / A区 / A区-03', toNode: 'N-A01',
      priority: 'normal', priorityLabel: '普通', status: 'running', stage: '搬运中 · 前往 A区-03', progress: 55, deviceId: 'AGV-03', deviceCode: 'AGV-03', device: 'AGV-03', executorType: 'device', executorName: 'AGV-03',
      requiresConfirm: false, confirmPolicy: 'auto', stockAction: 'transfer', flow: 'transport', route: ['N-MAINW', 'N-MID', 'N-A01'], routeIndex: 1,
      exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: '智能仓调度', createdAt: '09:56', startedAt: '09:58', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '10:02', waitingSince: '09:56', ageingFlag: false,
      note: '直接搬运，同仓 C区 到 A区', timeline: [{ time: '09:56', text: '由调拨订单 DB-260907-003 生成任务', tone: 'info' }, { time: '09:58', text: 'AGV-03 开始执行', tone: 'blue' }, { time: '10:02', text: '设备回传：搬运中 55%', tone: 'teal' }],
    },
    {
      id: 'T-260907-004', title: '6061 铝型材支架 · 同区移位', taskType: '同区移位', taskTypeLabel: '同区移位', moveScope: 'same_area', moveScopeLabel: '同库区不同库位',
      sourceType: '调拨订单', sourceOrderId: 'DB-260907-004', sourceLineId: '', sourceNo: '',
      warehouseId: 'wh1', productId: 'p2', batch: 'L260906-C', cargoQty: 58, cargoUnit: '件', carrierType: 'container', carrierLabel: '容器搬运', containerId: 'c2', containerCode: 'CNT-P-002',
      fromWarehouseId: 'wh1', fromAreaId: 'arA', fromLocationId: 'lA01', fromLabel: '一号仓 / A区 / A区-01', fromNode: 'N-A01',
      toWarehouseId: 'wh1', toAreaId: 'arA', toLocationId: 'lA03', toLabel: '一号仓 / A区 / A区-03', toNode: 'N-A01',
      priority: 'normal', priorityLabel: '普通', status: 'exception', stage: '取货校验失败 · 已挂起', progress: 18, deviceId: 'AGV-01', deviceCode: 'AGV-01', device: 'AGV-01', executorType: 'device', executorName: 'AGV-01',
      requiresConfirm: false, confirmPolicy: 'auto', stockAction: 'transfer', flow: 'transport', route: ['N-A01', 'N-A01'], routeIndex: 0,
      exceptionId: 'EX-260907-001', exceptionReason: '取货位扫码为空，实物校验未通过', exceptionStatus: '待接管', receiptId: '', createdBy: '智能仓调度', createdAt: '09:57', startedAt: '09:58', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '10:00', waitingSince: '09:57', ageingFlag: false,
      note: '取货位扫码为空，任务挂起等待人工核实', timeline: [{ time: '09:57', text: '由调拨订单 DB-260907-004 生成任务', tone: 'info' }, { time: '09:58', text: 'AGV-01 开始执行', tone: 'blue' }, { time: '10:00', text: '取货校验失败，生成异常 EX-260907-001', tone: 'red' }],
    },
  ]

  const mergedProducts = state.products.slice(0, 100)
  const mergedOrders = Array.from({ length: 10 }, (_, orderIndex) => {
    const orderId = `CK-260907-${101 + orderIndex}`
    const sourceNo = `MO-260907-${String(51 + orderIndex).padStart(2, '0')}`
    const lines = mergedProducts.slice(orderIndex * 10, orderIndex * 10 + 10).map((product, lineIndex) => {
      const qty = 5 + ((orderIndex + lineIndex) % 4) * 5
      return {
        id: `${orderId}-${String((lineIndex + 1) * 10).padStart(2, '0')}`,
        lineNo: (lineIndex + 1) * 10,
        productId: product.id,
        requestedQty: qty,
        pickedQty: 0,
        batch: `MIX-${String(orderIndex + 1).padStart(2, '0')}-${String(lineIndex + 1).padStart(2, '0')}`,
        remark: '合并领料明细',
      }
    })
    return {
      id: orderId,
      type: '生产领料',
      source: '合并领料需求',
      sourceNo,
      targetName: '装配一线',
      warehouseId: 'wh1',
      productId: lines[0].productId,
      requestedQty: lines.reduce((sum, line) => sum + line.requestedQty, 0),
      pickedQty: 0,
      unit: '件',
      allowOverIssue: false,
      fulfillment: 'smart-batch',
      fulfillmentLabel: '智能仓合并任务',
      status: '待拣货',
      createdAt: '10:08',
      lines,
      timeline: [{ time: '10:08', text: '合并领料需求已进入智能仓任务管理，等待与其他单据合并搬运', tone: 'info' }],
    }
  })
  state.outboundOrders.push(...mergedOrders)
  const mergedLines = mergedOrders.flatMap((order) =>
    order.lines.map((line) => {
      const product = state.products.find((item) => item.id === line.productId)
      return {
        id: `${order.id}-${line.id}`,
        lineNo: line.lineNo,
        sourceType: '出库订单',
        sourceOrderId: order.id,
        sourceLineId: line.id,
        sourceNo: order.sourceNo,
        productId: line.productId,
        batch: line.batch,
        qty: line.requestedQty,
        unit: product?.unit || '件',
        carrierType: 'direct',
        containerId: '',
        containerCode: '',
        remark: '十张生产领料单合并到同一车辆任务',
      }
    }),
  )
  state.tasks.push({
    id: 'T-260907-005', title: '装配一线 · 十单合并领料搬运', taskType: '合并领料搬运', taskTypeLabel: '合并领料搬运', moveScope: 'cross_area', moveScopeLabel: '同仓跨库区转移',
    sourceType: '合并来源单据', sourceOrderId: 'CK-260907-101 等10张', sourceLineId: '', sourceNo: '10张生产领料单',
    warehouseId: 'wh1', productId: '', batch: '', cargoQty: 0, cargoUnit: '', carrierType: 'direct', carrierLabel: '多明细直接搬运', containerId: '', containerCode: '',
    fromWarehouseId: 'wh1', fromAreaId: 'arC', fromLocationId: 'lC01', fromLabel: '一号仓 / C区 / C区-01', fromNode: 'N-MAINW',
    toWarehouseId: 'wh1', toAreaId: 'arB', toLocationId: 'lB03', toLabel: '一号仓 / B区 / B区-03 装配交接区', toNode: 'N-B-AISLE',
    priority: 'high', priorityLabel: '加急', status: 'pending', stage: '待分配车辆', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'device', executorName: '',
    requiresConfirm: true, confirmPolicy: 'manual', stockAction: 'outbound', flow: 'transport', route: ['N-MAINW', 'N-MID', 'N-B-AISLE'], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: '智能仓调度', createdAt: '10:08', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '10:08', waitingSince: '10:08', ageingFlag: false,
    note: '十张生产领料单合并为一趟车辆任务，共100行物料，需要按明细人工点数确认',
    lines: mergedLines,
    timeline: [{ time: '10:08', text: '合并 CK-260907-101 至 CK-260907-110 共10张单据、100行物料，生成一个车辆任务', tone: 'info' }],
  })
  state.tasks.forEach(syncSmartTaskLines)

  state.dispatch = { urgentInserted: false, assignedId: '' }
  state.smart = {
    businessTasks: [],
    operations: [],
    receipts: [],
    interfaceLogs: [
      { id: 'IL-260907-001', time: '10:05', category: '任务创建', direction: '内部', externalSystem: '平台内部', taskId: 'T-260907-001', deviceCode: '', requestId: 'TRQ-260907-001', receiptId: '', action: '由出库订单生成搬运任务', payload: 'CK-260907-001 · 电机端盖 × 120 件 · CNT-FG-001', result: '成功', message: '任务已进入待分配', actor: '系统', raw: 'CREATE T-260907-001 from CK-260907-001' },
      { id: 'IL-260907-002', time: '09:59', category: '任务下发', direction: '下发', externalSystem: '模拟WCS/RCS', taskId: 'T-260907-002', deviceCode: 'AGV-02', requestId: 'REQ-260907-002', receiptId: '', action: '派车指令', payload: 'T-260907-002 → AGV-02 · 一号仓 A区-02 → 二号仓 成品区-01', result: '模拟成功', message: '外部系统已接收，等待车辆开始执行', actor: '智能仓管理员', raw: 'DISPATCH {task:"T-260907-002",device:"AGV-02"}' },
      { id: 'IL-260907-003', time: '10:02', category: '设备回传', direction: '回传', externalSystem: '模拟WCS/RCS', taskId: 'T-260907-003', deviceCode: 'AGV-03', requestId: 'RPT-260907-003', receiptId: '', action: '执行进度回传', payload: '运行中 · 进度55% · 位置主通道交汇', result: '模拟成功', message: '任务状态更新为执行中', actor: '模拟设备接口', raw: 'PROGRESS {task:"T-260907-003",progress:55}' },
      { id: 'IL-260907-004', time: '10:00', category: '设备回传', direction: '回传', externalSystem: '模拟WCS/RCS', taskId: 'T-260907-004', deviceCode: 'AGV-01', requestId: 'RPT-260907-004', receiptId: '', action: '取货校验失败', payload: '取货位扫码为空，实物校验未通过', result: '模拟失败', message: '任务已挂起并生成异常 EX-260907-001', actor: '模拟设备接口', raw: 'ERROR {task:"T-260907-004",code:"PICK_EMPTY"}' },
      { id: 'IL-260907-005', time: '09:58', category: '设备同步', direction: '回传', externalSystem: '模拟设备接口', taskId: '', deviceCode: 'AGV-01,AGV-02,AGV-03,AGV-05', requestId: 'SYNC-260907-001', receiptId: '', action: '车辆档案同步', payload: '同步5台设备状态、电量与位置', result: '模拟成功', message: '模拟外部系统返回5台设备，其中手工维护1台保持不变', actor: '模拟设备接口', raw: 'SYNC {count:5}' },
    ],
  }
  state.smart.interfaceLogs.unshift({ id: 'IL-260907-006', time: '10:08', category: '任务创建', direction: '内部', externalSystem: '平台内部', taskId: 'T-260907-005', deviceCode: '', requestId: 'TRQ-260907-005', receiptId: '', action: '合并多张来源单据创建车辆任务', payload: 'CK-260907-101 至 CK-260907-110 · 10张单据 · 100行物料 · 1辆车', result: '成功', message: '100行物料合并为一个任务头，等待派车', actor: '智能仓调度', raw: 'CREATE T-260907-005 {orders:10,lines:100}' })
  return state
}

export function syncInboundOrder(order) {
  if (!Array.isArray(order.lines) || !order.lines.length) return order
  order.plannedQty = order.lines.reduce((sum, line) => sum + Number(line.plannedQty || 0), 0)
  order.receivedQty = order.lines.reduce((sum, line) => sum + Number(line.receivedQty || 0), 0)
  order.passedQty = order.lines.reduce((sum, line) => sum + Number(line.passedQty || 0), 0)
  order.rejectedQty = order.lines.reduce((sum, line) => sum + Number(line.rejectedQty || 0), 0)
  order.placedQty = order.lines.reduce((sum, line) => sum + Number(line.placedQty || 0), 0)
  order.productId = order.lines[0]?.productId || order.productId
  order.batch = order.lines[0]?.batch || order.batch
  order.qcRequired = order.lines.some((line) => line.qcRequired)
  return order
}

export function syncOutboundOrder(order) {
  if (!Array.isArray(order.lines) || !order.lines.length) return order
  order.requestedQty = order.lines.reduce((sum, line) => sum + Number(line.requestedQty || 0), 0)
  order.pickedQty = order.lines.reduce((sum, line) => sum + Number(line.pickedQty || 0), 0)
  order.productId = order.lines[0]?.productId || order.productId
  order.unit = order.lines[0]?.unit || order.unit || '件'
  return order
}

export function updateInboundOrder(orderId, payload = {}, actor = '仓库管理员') {
  const order = platform.inboundOrders.find((item) => item.id === orderId)
  if (!order) return { ok: false, message: '入库订单不存在' }
  if (['已完成', '已关闭'].includes(order.status) || Number(order.receivedQty || 0) > 0 || Number(order.placedQty || 0) > 0) return { ok: false, message: '已收货或已完成的入库单不能修改' }
  if (Array.isArray(payload.lines)) {
    if (!payload.lines.length) return { ok: false, message: '入库商品明细至少保留一行' }
    const next = payload.lines.map((line, index) => ({ ...order.lines.find((item) => item.id === line.id), id: line.id || `${order.id}-${String(index + 1).padStart(2, '0')}`, lineNo: line.lineNo || (index + 1) * 10, productId: line.productId, plannedQty: Number(line.plannedQty), batch: line.batch || '', qcRequired: Boolean(line.qcRequired), remark: line.remark || '', receivedQty: 0, passedQty: 0, rejectedQty: 0, placedQty: 0 }))
    if (next.some((line) => !line.productId || !Number.isFinite(line.plannedQty) || line.plannedQty <= 0)) return { ok: false, message: '商品和计划数量必须有效' }
    order.lines = next
    syncInboundOrder(order)
  }
  ;['remark', 'eta'].forEach((key) => { if (payload[key] !== undefined) order[key] = payload[key] })
  addTimeline(order, `${actor} 修改入库订单：${order.lines.length} 行，计划合计 ${order.plannedQty}`, 'info')
  addLog(actor, '仓库管理员', '编辑入库订单', `${order.id} · ${order.lines.length} 行 · 计划 ${order.plannedQty}`)
  syncDocumentTransportTask(order, actor)
  return { ok: true, order }
}

export function deleteInboundOrder(orderId, actor = '仓库管理员') {
  const index = platform.inboundOrders.findIndex((item) => item.id === orderId)
  if (index < 0) return { ok: false, message: '入库订单不存在' }
  const order = platform.inboundOrders[index]
  if (['已完成', '已关闭'].includes(order.status) || Number(order.receivedQty || 0) > 0 || Number(order.placedQty || 0) > 0) return { ok: false, message: '已收货或已完成的入库单不能删除' }
  cancelLinkedTransportTask(order, actor, '来源入库单已删除')
  platform.inboundOrders.splice(index, 1)
  addLog(actor, '仓库管理员', '删除入库订单', `${order.id} · ${order.type}`)
  refreshWorkTasks(actor)
  return { ok: true }
}

export function updateOutboundOrder(orderId, payload = {}, actor = '仓库管理员') {
  const order = platform.outboundOrders.find((item) => item.id === orderId)
  if (!order) return { ok: false, message: '出库订单不存在' }
  if (order.status !== '待拣货' || Number(order.pickedQty || 0) > 0) return { ok: false, message: '只有待拣货且尚未实发的出库单可以修改' }
  if (Array.isArray(payload.lines)) {
    if (!payload.lines.length) return { ok: false, message: '出库商品明细至少保留一行' }
    const next = payload.lines.map((line, index) => ({ ...order.lines.find((item) => item.id === line.id), id: line.id || `${order.id}-${String(index + 1).padStart(2, '0')}`, lineNo: line.lineNo || (index + 1) * 10, productId: line.productId, requestedQty: Number(line.requestedQty), pickedQty: 0, batch: line.batch || '', remark: line.remark || '', sourceNo: line.sourceNo || '', sourceLineNo: line.sourceLineNo || '' }))
    if (next.some((line) => !line.productId || !Number.isFinite(line.requestedQty) || line.requestedQty <= 0)) return { ok: false, message: '商品和申请数量必须有效' }
    order.lines = next
    syncOutboundOrder(order)
  }
  ;['remark', 'targetName', 'transportDestination'].forEach((key) => { if (payload[key] !== undefined) order[key] = payload[key] })
  addTimeline(order, `${actor} 修改出库订单：${order.lines.length} 行，申请合计 ${order.requestedQty}`, 'info')
  addLog(actor, '仓库管理员', '编辑出库订单', `${order.id} · ${order.lines.length} 行 · 申请 ${order.requestedQty}`)
  syncDocumentTransportTask(order, actor)
  return { ok: true, order }
}

export function deleteOutboundOrder(orderId, actor = '仓库管理员') {
  const index = platform.outboundOrders.findIndex((item) => item.id === orderId)
  if (index < 0) return { ok: false, message: '出库订单不存在' }
  const order = platform.outboundOrders[index]
  if (order.status !== '待拣货' || Number(order.pickedQty || 0) > 0) return { ok: false, message: '只有待拣货且尚未实发的出库单可以删除' }
  cancelLinkedTransportTask(order, actor, '来源出库单已删除')
  platform.outboundOrders.splice(index, 1)
  addLog(actor, '仓库管理员', '删除出库订单', `${order.id} · ${order.type}`)
  refreshWorkTasks(actor)
  return { ok: true }
}

function cancelLinkedTransportTask(order, actor, reason) {
  const task = platform.tasks.find((item) => item.sourceOrderId === order.id && item.flow === 'transport' && !['done', 'cancelled', 'merged'].includes(item.status))
  if (!task) return
  if (!['pending', 'blocked'].includes(task.status)) return
  task.status = 'cancelled'
  task.stage = `已取消 · ${reason}`
  task.updatedAt = '刚刚'
  addTaskEvent(task, `${reason}，关联搬运任务自动取消`, 'neutral')
}

function syncDocumentTransportTask(order, actor) {
  const task = platform.tasks.find((item) => item.sourceOrderId === order.id && item.flow === 'transport' && !['done', 'cancelled', 'merged'].includes(item.status))
  if (!task) return
  if (!['pending', 'blocked'].includes(task.status)) return
  task.lines = order.lines.map((line) => ({ ...line, id: `${task.id}-${line.id}`, lineNo: line.lineNo || 10, sourceType: order.type.includes('入库') ? '入库订单' : '出库订单', sourceOrderId: order.id, sourceLineId: line.id, qty: Number(line.plannedQty ?? line.requestedQty ?? 0), unit: productById(line.productId)?.unit || '件', carrierType: 'direct', containerId: '', containerCode: '', remark: line.remark || '' }))
  syncSmartTaskLines(task)
  task.updatedAt = '刚刚'
  addTaskEvent(task, `来源单据 ${order.id} 已修改并同步任务明细`, 'amber')
  addLog(actor, '智能仓管理员', '同步修改搬运任务', `${task.id} ← ${order.id} · ${task.lineCount} 行`)
}

export function updateTransportTask(taskId, payload = {}, actor = '智能仓管理员') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '搬运任务不存在' }
  if (!['pending', 'blocked'].includes(task.status)) return { ok: false, message: '任务已进入备货、合并、派车或执行阶段，不能直接修改' }
  if (payload.priority && SMART_PRIORITY_LABELS[payload.priority]) {
    task.priority = payload.priority
    task.priorityLabel = SMART_PRIORITY_LABELS[payload.priority]
  }
  if (payload.fromLabel) task.fromLabel = payload.fromLabel
  if (payload.toLabel) task.toLabel = payload.toLabel
  if (Array.isArray(payload.lines)) {
    if (!payload.lines.length) return { ok: false, message: '任务明细至少保留一行' }
    task.lines = payload.lines.map((line, index) => ({ ...task.lines.find((item) => item.id === line.id), ...line, id: line.id || `${task.id}-${index + 1}`, qty: Number(line.qty), lineNo: line.lineNo || (index + 1) * 10 }))
    if (task.lines.some((line) => !line.productId || !Number.isFinite(line.qty) || line.qty <= 0)) return { ok: false, message: '任务明细商品和数量必须有效' }
    syncSmartTaskLines(task)
  }
  task.updatedAt = '刚刚'
  addTaskEvent(task, `${actor} 修改搬运任务`, 'amber')
  addLog(actor, '智能仓管理员', '编辑搬运任务', `${task.id} · ${task.lineCount} 行 · ${task.unitSummary}`)
  return { ok: true, task }
}

export function deleteTransportTask(taskId, actor = '智能仓管理员') {
  const index = platform.tasks.findIndex((task) => task.id === taskId)
  if (index < 0) return { ok: false, message: '搬运任务不存在' }
  const task = platform.tasks[index]
  if (!['pending', 'blocked'].includes(task.status)) return { ok: false, message: '任务已进入备货、合并、派车或执行阶段，不能删除' }
  platform.tasks.splice(index, 1)
  addLog(actor, '智能仓管理员', '删除搬运任务', `${task.id} · ${task.title}`)
  addInterfaceLog({ category: '任务调整', direction: '内部', externalSystem: '平台内部', taskId: task.id, action: '删除待执行搬运任务', payload: task.title, result: '成功', message: '任务已从未执行队列删除', actor })
  return { ok: true }
}

function normalizeState(value) {
  if (!value.smart) value.smart = seedState().smart
  if (!Array.isArray(value.smart.receipts)) value.smart.receipts = []
  if (!Array.isArray(value.smart.operations)) value.smart.operations = []
  if (!Array.isArray(value.smart.businessTasks)) value.smart.businessTasks = []
  if (!Array.isArray(value.smart.interfaceLogs)) value.smart.interfaceLogs = []
  value.devices.forEach((device) => {
    if (!device.node) device.node = device.id === 'AGV-01' ? 'N-B07' : device.id === 'AGV-02' ? 'N-MAINW' : 'N-B-AISLE'
  })
  value.inboundOrders.forEach((order) => {
    if (!Array.isArray(order.lines) || !order.lines.length) {
      order.lines = [
        {
          id: `${order.id}-01`,
          lineNo: 10,
          productId: order.productId,
          plannedQty: order.plannedQty,
          receivedQty: order.receivedQty || 0,
          passedQty: order.passedQty || 0,
          rejectedQty: order.rejectedQty || 0,
          placedQty: order.placedQty || 0,
          batch: order.batch || '',
          qcRequired: order.qcRequired ?? false,
          remark: '',
        },
      ]
    }
    syncInboundOrder(order)
  })
  value.outboundOrders.forEach((order) => {
    if (!Array.isArray(order.lines) || !order.lines.length) {
      order.lines = [
        {
          id: `${order.id}-01`,
          lineNo: 10,
          productId: order.productId,
          requestedQty: order.requestedQty,
          pickedQty: order.pickedQty || 0,
          batch: '',
          remark: '',
        },
      ]
    }
    syncOutboundOrder(order)
  })
  return value
}

export function inventoryAvailable(productId, warehouseId, status = '可用') {
  return platform.inventory
    .filter((item) => item.productId === productId && item.warehouseId === warehouseId && item.status === status)
    .reduce((sum, item) => sum + item.qty, 0)
}

function loadState() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (parsed && parsed.counters && parsed.accounts) return normalizeState(parsed)
    }
  } catch {
    // Ignore invalid demo storage and rebuild from seed.
  }
  return normalizeState(seedState())
}

export const platform = reactive(loadState())

const WORK_TASK_TYPE_META = {
  receive: { label: '收货', icon: 'inbound', tone: 'blue', rule: '入库订单进入待收货、部分收货或在途待收货时触发' },
  qc: { label: '质检', icon: 'qc', tone: 'amber', rule: '订单收货完成且存在需检数量时触发' },
  putaway: { label: '上架', icon: 'putaway', tone: 'green', rule: '质检判定合格或整单免检且存在待上架数量时触发' },
  outbound: { label: '出库', icon: 'outbound', tone: 'blue', rule: '出库订单创建或进入待拣货状态时触发' },
  transfer: { label: '调拨', icon: 'transfer', tone: 'amber', rule: '调拨订单创建并进入待执行状态时触发' },
  stocktake: { label: '盘点', icon: 'stocktake', tone: 'blue', rule: '盘点任务下发并进入待盘点状态时触发' },
  takeover: { label: '异常接管', icon: 'takeover', tone: 'red', rule: '智能仓设备任务进入异常挂起状态时触发' },
  confirm: { label: '到位确认', icon: 'arrival', tone: 'teal', rule: '智能仓搬运任务到达终点且完成规则为人工确认时触发' },
}

function workTaskSummary(order) {
  const firstLine = order.lines?.[0]
  const product = productById(order.productId || firstLine?.productId)
  return product?.name || '多商品任务'
}

function desiredWorkTasks() {
  const rows = []
  const add = (key, type, order, extra = {}) => {
    const meta = WORK_TASK_TYPE_META[type]
    rows.push({
      key,
      type,
      typeLabel: meta.label,
      targetView: meta.icon,
      tone: meta.tone,
      triggerRule: meta.rule,
      sourceOrderId: order.id,
      sourceType: extra.sourceType || '业务单据',
      sourceStatus: order.status,
      warehouseId: order.warehouseId || order.fromWarehouseId || '',
      productId: order.productId || order.lines?.[0]?.productId || '',
      title: extra.title || `${meta.label} · ${workTaskSummary(order)}`,
      description: extra.description || '',
      priority: extra.priority || '普通',
      assigneeId: extra.assigneeId || 'pda_manual',
      createdAtLabel: order.createdAt || '刚刚',
      ...extra,
    })
  }
  platform.inboundOrders.forEach((order) => {
    if (['待收货', '部分收货', '在途待收货'].includes(order.status)) {
      add(`receive:${order.id}`, 'receive', order, { sourceType: '入库订单', description: `${order.type} · 计划 ${order.plannedQty} · 待收 ${Math.max(0, Number(order.plannedQty || 0) - Number(order.receivedQty || 0))}`, priority: order.status === '部分收货' ? '优先' : '普通' })
    } else if (order.status === '待质检') {
      const pending = Math.max(0, Number(order.receivedQty || 0) - Number(order.passedQty || 0) - Number(order.rejectedQty || 0))
      add(`qc:${order.id}`, 'qc', order, { sourceType: '入库订单', description: `待检数量 ${pending} · ${order.type}`, priority: '普通' })
    } else if (order.status === '待上架') {
      const pending = Math.max(0, Number(order.passedQty || 0) - Number(order.placedQty || 0))
      add(`putaway:${order.id}`, 'putaway', order, { sourceType: '入库订单', description: `合格待上架 ${pending} · ${order.type}`, priority: '普通' })
    }
  })
  platform.outboundOrders.forEach((order) => {
    if (order.status === '待拣货' && !String(order.fulfillment || '').startsWith('smart')) {
      const pending = Math.max(0, Number(order.requestedQty || 0) - Number(order.pickedQty || 0))
      add(`outbound:${order.id}`, 'outbound', order, { sourceType: '出库订单', description: `${order.type} · ${order.targetName} · 待拣 ${pending}`, priority: '普通' })
    }
  })
  platform.transferOrders.forEach((order) => {
    if (order.status === '待执行' && order.fulfillment !== 'smart') {
      add(`transfer:${order.id}`, 'transfer', order, { sourceType: '调拨订单', description: `${order.qty} ${order.unit || '件'} · ${locationById(order.fromLocationId)?.code || ''} → ${locationById(order.toLocationId)?.code || ''}`, priority: '普通' })
    }
  })
  platform.stocktakes.forEach((order) => {
    if (order.status === '待盘点') {
      add(`stocktake:${order.id}`, 'stocktake', order, { sourceType: '盘点任务', description: `${order.scope} · ${order.batch}`, priority: '普通' })
    }
  })
  platform.tasks.filter((task) => task.status === 'exception').forEach((task) => {
    rows.push({
      key: `takeover:${task.id}`,
      type: 'takeover',
      typeLabel: '异常接管',
      targetView: 'takeover',
      tone: 'red',
      triggerRule: WORK_TASK_TYPE_META.takeover.rule,
      sourceOrderId: task.id,
      sourceType: '设备任务',
      sourceStatus: '异常挂起',
      warehouseId: 'wh1',
      productId: '',
      title: `异常 · ${task.title}`,
      description: `${task.exceptionId || task.id} · ${task.device || task.deviceCode || '待分配'} · ${task.exceptionReason || task.note || ''}`,
      priority: '紧急',
      assigneeId: 'pda_smart',
      createdAtLabel: '刚刚',
    })
  })
  platform.tasks.filter((task) => task.status === 'confirming').forEach((task) => {
    rows.push({
      key: `confirm:${task.id}`,
      type: 'confirm',
      typeLabel: '到位确认',
      targetView: 'arrival',
      tone: 'teal',
      triggerRule: WORK_TASK_TYPE_META.confirm.rule,
      sourceOrderId: task.id,
      sourceType: '智能仓任务',
      sourceStatus: '待人工确认',
      warehouseId: task.warehouseId || task.fromWarehouseId || 'wh1',
      productId: task.productId || '',
      title: `到位确认 · ${task.taskTypeLabel || task.taskType} · ${task.productId ? productById(task.productId)?.name || task.title : `${task.productCount || 0}种物料 / ${task.lineCount || 0}行`}`,
      description: `${task.deviceCode || task.device || '设备'} · ${task.fromLabel || task.from} → ${task.toLabel || task.to} · ${task.sourceCount || 0}张单据 · ${task.lineCount || 0}行 · ${task.unitSummary || '—'}${task.containerCode ? ` · ${task.containerCode}` : ''}`,
      priority: task.priority === 'urgent' ? '紧急' : task.priority === 'high' ? '优先' : '普通',
      assigneeId: 'pda_smart',
      createdAtLabel: task.arrivedAt || '刚刚',
    })
  })
  return rows
}

export function refreshWorkTasks(actor = '系统') {
  if (!Array.isArray(platform.workTasks)) platform.workTasks = []
  if (!platform.counters.workTask) platform.counters.workTask = 1
  platform.inboundOrders.filter((order) => order.createTransportTask && order.status === '待上架').forEach((order) => ensureTransportTaskFromInbound(order, { trigger: '入库质检完成进入待上架', actor }))
  const desired = desiredWorkTasks()
  const openTasks = platform.workTasks.filter((task) => !['已完成', '已取消'].includes(task.status))
  const openByKey = new Map(openTasks.map((task) => [task.key, task]))
  desired.forEach((item) => {
    const existing = openByKey.get(item.key)
    if (existing) {
      Object.assign(existing, {
        typeLabel: item.typeLabel,
        targetView: item.targetView,
        tone: item.tone,
        triggerRule: item.triggerRule,
        sourceType: item.sourceType,
        sourceStatus: item.sourceStatus,
        warehouseId: item.warehouseId,
        productId: item.productId,
        title: item.title,
        description: item.description,
        priority: item.priority,
        updatedAt: '刚刚',
      })
      return
    }
    platform.workTasks.unshift({
      id: `WT-260907-${String(platform.counters.workTask++).padStart(3, '0')}`,
      ...item,
      status: '待执行',
      isNew: true,
      createdAt: '刚刚',
      updatedAt: '刚刚',
      startedAt: '',
      completedAt: '',
      completedBy: '',
    })
  })
  const desiredKeys = new Set(desired.map((item) => item.key))
  openTasks.forEach((task) => {
    if (desiredKeys.has(task.key)) return
    task.status = '已完成'
    task.isNew = false
    task.completedAt = '刚刚'
    task.completedBy = actor
    task.updatedAt = '刚刚'
  })
  return platform.workTasks
}

export function startWorkTask(taskId, assigneeId, actor = '现场作业员') {
  const task = platform.workTasks.find((item) => item.id === taskId)
  if (!task || ['已完成', '已取消'].includes(task.status)) return { ok: false, message: '任务已结束' }
  if (assigneeId && task.assigneeId !== assigneeId) return { ok: false, message: '任务不属于当前账号' }
  task.status = '进行中'
  task.isNew = false
  task.startedAt = task.startedAt || '刚刚'
  task.updatedAt = '刚刚'
  addLog(actor, '现场作业员', '接收并开始任务', `${task.id} · ${task.title} · ${task.sourceOrderId}`)
  return { ok: true, task }
}

export function markWorkTasksRead(assigneeId) {
  platform.workTasks.filter((task) => task.assigneeId === assigneeId && task.isNew).forEach((task) => {
    task.isNew = false
  })
}

export function assignWorkTask(taskId, assigneeId, actor = '任务调度员') {
  const task = platform.workTasks.find((item) => item.id === taskId)
  const account = platform.accounts.find((item) => item.id === assigneeId && item.client === 'pda' && item.status === '启用')
  if (!task || ['已完成', '已取消'].includes(task.status)) return { ok: false, message: '任务已结束，无法转派' }
  if (!account) return { ok: false, message: '请选择启用状态的 PDA 作业员账号' }
  const before = task.assigneeId
  task.assigneeId = assigneeId
  task.status = '待执行'
  task.isNew = true
  task.updatedAt = '刚刚'
  addLog(actor, '任务调度员', '转派个人任务', `${task.id} · ${task.title} · ${before || '未指派'} → ${assigneeId}`)
  return { ok: true, task }
}

refreshWorkTasks('系统初始化')

let syncingFromStorage = false

watch(
  platform,
  (value) => {
    if (syncingFromStorage) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch {
      // Private browsing or storage limits should not break the prototype.
    }
  },
  { deep: true },
)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    syncingFromStorage = true
    try {
      Object.assign(platform, JSON.parse(event.newValue))
    } finally {
      window.setTimeout(() => {
        syncingFromStorage = false
      }, 0)
    }
  })
}

export function resetPlatformData() {
  window.localStorage.removeItem(STORAGE_KEY)
  window.sessionStorage.removeItem('hx-pc-account')
  window.sessionStorage.removeItem('hx-pda-account')
  window.location.reload()
}

export function productById(id) {
  return platform.products.find((item) => item.id === id)
}

export function warehouseById(id) {
  return platform.warehouses.find((item) => item.id === id)
}

export function areaById(id) {
  return platform.areas.find((item) => item.id === id)
}

export function locationById(id) {
  return platform.locations.find((item) => item.id === id)
}

export function supplierById(id) {
  if (id === MULTI_SUPPLIER_ID) return { id: MULTI_SUPPLIER_ID, code: 'MULTI', name: '多供应商（12家）', contact: '协同汇总', phone: '', category: '多品类', status: '启用' }
  return platform.suppliers.find((item) => item.id === id)
}

export function accountById(id) {
  return platform.accounts.find((item) => item.id === id)
}

export function containerById(id) {
  return platform.containers.find((item) => item.id === id)
}

function addLog(actor, role, action, detail) {
  const seq = platform.counters.log++
  platform.auditLogs.unshift({
    id: `LOG-260907-${String(seq).padStart(3, '0')}`,
    time: '刚刚',
    actor,
    role,
    action,
    detail,
    ip: actor === '系统' ? '系统' : '10.12.8.21',
  })
  if (platform.auditLogs.length > 40) platform.auditLogs.length = 40
}

function addTimeline(order, text, tone = 'info') {
  if (!order.timeline) order.timeline = []
  order.timeline.unshift({ time: '刚刚', text, tone })
}

export function createSupplier(payload, actor = '超级管理员') {
  const seq = platform.counters.supplier++
  const code = (payload.code || `S${String(seq).padStart(3, '0')}`).trim().toUpperCase()
  if (platform.suppliers.some((item) => item.code === code)) {
    return { ok: false, message: '供应商编码已存在' }
  }
  if (platform.suppliers.some((item) => item.name === payload.name.trim())) {
    return { ok: false, message: '供应商名称已存在' }
  }
  const supplierId = `sup${seq}`
  const username = `sup_${code.toLowerCase()}`
  const accountId = `acc_${username}`
  const supplier = {
    id: supplierId,
    code,
    name: payload.name.trim(),
    contact: payload.contact.trim(),
    phone: payload.phone.trim(),
    category: payload.category || '通用物料',
    template: 'STD-LBL / V3',
    status: '启用',
    accountId,
    createdAt: '刚刚',
  }
  const account = {
    id: accountId,
    username,
    displayName: supplier.name,
    role: 'supplier',
    client: 'pc',
    status: '启用',
    supplierId,
    initialPassword: payload.initialPassword || 'Hx@123456',
  }
  platform.suppliers.unshift(supplier)
  platform.accounts.push(account)
  addLog(actor, '超级管理员', '新增供应商并分配账号', `${code} · ${supplier.name} · 账号 ${username}`)
  return { ok: true, supplier, account }
}

function resolveAccountRole(value) {
  const text = String(value || '').trim()
  if (ROLE_META[text]) return text
  return Object.entries(ROLE_META).find(([, meta]) => meta.label === text)?.[0] || ''
}

export function createAccount(payload = {}, actor = '超级管理员', options = {}) {
  const text = (value) => String(value ?? '').trim()
  const username = text(payload.username)
  const displayName = text(payload.displayName)
  const role = resolveAccountRole(payload.role)
  if (!/^[A-Za-z0-9_.-]{3,32}$/.test(username)) return { ok: false, message: '登录账号需为 3–32 位字母、数字、点、下划线或短横线' }
  if (platform.accounts.some((item) => String(item.username).toLowerCase() === username.toLowerCase())) return { ok: false, message: `登录账号 ${username} 已存在` }
  if (!displayName) return { ok: false, message: '显示名称不能为空' }
  if (!role) return { ok: false, message: '账号角色无效' }
  const requiredClient = ROLE_META[role].client
  const inputClient = text(payload.client).toUpperCase()
  if (inputClient && inputClient !== requiredClient.toUpperCase()) return { ok: false, message: `${ROLE_META[role].label}必须使用 ${requiredClient.toUpperCase()} 客户端` }
  let supplierId = ''
  if (role === 'supplier') {
    supplierId = text(payload.supplierId)
    if (!supplierById(supplierId)) return { ok: false, message: '供应商账号必须绑定有效供应商' }
  }
  const password = text(payload.initialPassword) || 'Hx@123456'
  if (password.length < 6) return { ok: false, message: '初始密码至少 6 位' }
  const status = ['启用', '停用'].includes(text(payload.status)) ? text(payload.status) : '启用'
  const account = {
    id: `acc_${username.toLowerCase()}`,
    username,
    displayName,
    role,
    client: requiredClient,
    status,
    supplierId,
    initialPassword: password,
  }
  platform.accounts.push(account)
  if (role === 'supplier') {
    const supplier = supplierById(supplierId)
    if (supplier && !supplier.accountId) supplier.accountId = account.id
  }
  if (!options.silent) addLog(actor, '超级管理员', '创建账号', `${username} · ${displayName} · ${ROLE_META[role].label} · ${requiredClient.toUpperCase()}`)
  return { ok: true, account }
}

export function importAccounts(rows, actor = '超级管理员') {
  if (!Array.isArray(rows) || !rows.length) return { ok: false, message: '导入文件没有账号数据', created: [], errors: ['文件中没有可导入账号'] }
  const created = []
  const errors = []
  rows.forEach((row, index) => {
    const supplierCode = String(row['绑定供应商编码'] || '').trim().toLowerCase()
    const supplier = supplierCode ? platform.suppliers.find((item) => String(item.code).toLowerCase() === supplierCode) : null
    const role = resolveAccountRole(row['角色'])
    if (supplierCode && !supplier) {
      errors.push(`第 ${index + 2} 行：绑定供应商编码 ${row['绑定供应商编码']} 不存在`)
      return
    }
    const result = createAccount(
      {
        username: row['登录账号'],
        displayName: row['显示名称'],
        role,
        client: row['客户端'] || '',
        supplierId: supplier?.id || '',
        initialPassword: row['初始密码'] || 'Hx@123456',
        status: row['状态'] || '启用',
      },
      actor,
      { silent: true },
    )
    if (result.ok) created.push(result.account)
    else errors.push(`第 ${index + 2} 行：${result.message}`)
  })
  if (created.length) addLog(actor, '超级管理员', '批量导入账号', `${created.length} 个成功${errors.length ? ` · ${errors.length} 个跳过` : ''}`)
  return { ok: created.length > 0, created, errors, message: created.length ? '' : errors[0] || '没有可导入账号' }
}

function nextMasterNumericId(rows, prefix) {
  const max = rows.reduce((value, item) => {
    const matched = String(item.id || '').match(/\d+$/)
    return Math.max(value, matched ? Number(matched[0]) : 0)
  }, 0)
  return `${prefix}${max + 1}`
}

function yesValue(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'boolean') return value
  return ['是', '启用', '需检', 'true', '1', 'y', 'yes'].includes(String(value).trim().toLowerCase())
}

export function createMasterRecord(type, payload = {}, actor = '超级管理员', options = {}) {
  const text = (value) => String(value ?? '').trim()
  const duplicateCode = (rows, code) => rows.some((item) => String(item.code || '').toLowerCase() === code.toLowerCase())
  let collection = ''
  let record = null
  if (type === 'products') {
    const code = text(payload.code).toUpperCase()
    if (!code || !text(payload.name) || !text(payload.spec) || !text(payload.category) || !text(payload.unit)) return { ok: false, message: '商品编码、名称、规格、分类和单位必填' }
    if (duplicateCode(platform.products, code)) return { ok: false, message: `商品编码 ${code} 已存在` }
    const supplierId = text(payload.supplierId)
    if (supplierId && !platform.suppliers.some((item) => item.id === supplierId)) return { ok: false, message: '默认供应商不存在' }
    collection = 'products'
    record = { id: nextMasterNumericId(platform.products, 'p'), code, name: text(payload.name), spec: text(payload.spec), unit: text(payload.unit), category: text(payload.category), batch: yesValue(payload.batch, true), qc: yesValue(payload.qc, false), template: text(payload.template) || '物料标准标签', status: text(payload.status) || '启用', supplierId }
  } else if (type === 'warehouses') {
    const code = text(payload.code).toUpperCase()
    if (!code || !text(payload.name) || !text(payload.type) || !text(payload.address) || !text(payload.manager)) return { ok: false, message: '仓库编码、名称、类型、地址和负责人必填' }
    if (duplicateCode(platform.warehouses, code)) return { ok: false, message: `仓库编码 ${code} 已存在` }
    collection = 'warehouses'
    record = { id: nextMasterNumericId(platform.warehouses, 'wh'), code, name: text(payload.name), type: text(payload.type), address: text(payload.address), manager: text(payload.manager), status: text(payload.status) || '启用' }
  } else if (type === 'areas') {
    const code = text(payload.code).toUpperCase()
    if (!code || !text(payload.name) || !text(payload.type)) return { ok: false, message: '库区编码、名称和类型必填' }
    if (duplicateCode(platform.areas, code)) return { ok: false, message: `库区编码 ${code} 已存在` }
    const warehouse = warehouseById(text(payload.warehouseId))
    if (!warehouse) return { ok: false, message: '所属仓库不存在' }
    collection = 'areas'
    record = { id: nextMasterNumericId(platform.areas, 'ar'), warehouseId: warehouse.id, code, name: text(payload.name), type: text(payload.type), capacity: text(payload.capacity) || '—', route: text(payload.route) || '—', status: text(payload.status) || '启用' }
  } else if (type === 'locations') {
    const code = text(payload.code).toUpperCase()
    if (!code || !text(payload.type)) return { ok: false, message: '库位编码和库位类型必填' }
    if (duplicateCode(platform.locations, code)) return { ok: false, message: `库位编码 ${code} 已存在` }
    const area = areaById(text(payload.areaId))
    if (!area) return { ok: false, message: '所属库区不存在' }
    collection = 'locations'
    record = { id: nextMasterNumericId(platform.locations, 'l'), areaId: area.id, code, type: text(payload.type), capacity: text(payload.capacity) || '—', pickOrder: Number(payload.pickOrder) || (platform.locations.length + 1) * 10, status: text(payload.status) || '启用' }
  } else if (type === 'containers') {
    const code = text(payload.code).toUpperCase()
    if (!code || !text(payload.type) || !text(payload.capacity)) return { ok: false, message: '容器编码、类型和容量必填' }
    if (duplicateCode(platform.containers, code)) return { ok: false, message: `容器编码 ${code} 已存在` }
    const locationId = text(payload.locationId)
    const productId = text(payload.productId)
    if (locationId && !locationById(locationId)) return { ok: false, message: '当前位置不存在' }
    if (productId && !productById(productId)) return { ok: false, message: '装载商品不存在' }
    const qty = productId ? Math.max(0, Number(payload.qty) || 0) : 0
    collection = 'containers'
    record = { id: nextMasterNumericId(platform.containers, 'c'), code, type: text(payload.type), capacity: text(payload.capacity), status: text(payload.status) || (productId && qty > 0 ? '占用' : '空闲'), locationId, productId, qty, batch: productId ? text(payload.batch) : '' }
  } else {
    return { ok: false, message: '不支持的主数据类型' }
  }
  platform[collection].unshift(record)
  if (!options.silent) addLog(actor, '主数据管理员', `新增${masterTypeLabel(type)}`, `${record.code} · ${record.name || record.type}`)
  return { ok: true, record }
}

function masterTypeLabel(type) {
  return { products: '商品', warehouses: '仓库', areas: '库区', locations: '库位', containers: '容器' }[type] || type
}

export function importMasterRecords(type, rows, actor = '超级管理员') {
  if (!Array.isArray(rows) || !rows.length) return { ok: false, message: '导入文件没有数据行', created: [], errors: ['文件中没有可导入数据'] }
  const created = []
  const errors = []
  rows.forEach((row, index) => {
    let payload = {}
    if (type === 'products') {
      const supplierCode = String(row['默认供应商编码'] || '').trim().toLowerCase()
      const supplier = supplierCode ? platform.suppliers.find((item) => String(item.code).toLowerCase() === supplierCode) : null
      if (supplierCode && !supplier) {
        errors.push(`第 ${index + 2} 行：默认供应商编码 ${row['默认供应商编码']} 不存在`)
        return
      }
      payload = { code: row['商品编码'], name: row['商品名称'], spec: row['规格型号'], category: row['商品分类'], unit: row['基本单位'], supplierId: supplier?.id || '', batch: row['批次管理'], qc: row['质检要求'], status: row['状态'] || '启用' }
    } else if (type === 'warehouses') {
      payload = { code: row['仓库编码'], name: row['仓库名称'], type: row['仓库类型'], address: row['地址'], manager: row['负责人'], status: row['状态'] || '启用' }
    } else if (type === 'areas') {
      const warehouse = platform.warehouses.find((item) => String(item.code).toLowerCase() === String(row['所属仓库编码'] || '').trim().toLowerCase())
      if (!warehouse) {
        errors.push(`第 ${index + 2} 行：所属仓库编码 ${row['所属仓库编码'] || '空'} 不存在`)
        return
      }
      payload = { code: row['库区编码'], name: row['库区名称'], warehouseId: warehouse.id, type: row['库区类型'], capacity: row['容量参考'], route: row['路线节点'], status: row['状态'] || '启用' }
    } else if (type === 'locations') {
      const area = platform.areas.find((item) => String(item.code).toLowerCase() === String(row['所属库区编码'] || '').trim().toLowerCase())
      if (!area) {
        errors.push(`第 ${index + 2} 行：所属库区编码 ${row['所属库区编码'] || '空'} 不存在`)
        return
      }
      payload = { code: row['库位编码'], areaId: area.id, type: row['库位类型'], capacity: row['容量参考'], pickOrder: row['拣选顺序'], status: row['状态'] || '启用' }
    } else if (type === 'containers') {
      const location = platform.locations.find((item) => String(item.code).toLowerCase() === String(row['当前库位编码'] || '').trim().toLowerCase())
      const product = platform.products.find((item) => String(item.code).toLowerCase() === String(row['当前商品编码'] || '').trim().toLowerCase())
      if (row['当前库位编码'] && !location) {
        errors.push(`第 ${index + 2} 行：当前库位编码 ${row['当前库位编码']} 不存在`)
        return
      }
      if (row['当前商品编码'] && !product) {
        errors.push(`第 ${index + 2} 行：当前商品编码 ${row['当前商品编码']} 不存在`)
        return
      }
      payload = { code: row['容器编码'], type: row['容器类型'], capacity: row['容量'], status: row['容器状态'], locationId: location?.id || '', productId: product?.id || '', qty: row['装载数量'], batch: row['批次'] }
    }
    const result = createMasterRecord(type, payload, actor, { silent: true })
    if (result.ok) created.push(result.record)
    else errors.push(`第 ${index + 2} 行：${result.message}`)
  })
  if (created.length) addLog(actor, '主数据管理员', `批量导入${masterTypeLabel(type)}`, `${created.length} 条成功${errors.length ? ` · ${errors.length} 条跳过` : ''}`)
  return { ok: created.length > 0, created, errors, message: created.length ? '' : errors[0] || '没有可导入的数据' }
}

export function createPurchasePlan(poLineId, payload, actor = '超级管理员') {
  const line = platform.purchaseOrders.find((item) => item.id === poLineId)
  if (!line) return { ok: false, message: '采购订单行不存在' }
  const remaining = line.qty - line.plannedQty
  const qty = Number(payload.qty)
  if (!Number.isFinite(qty) || qty <= 0) return { ok: false, message: '计划数量必须大于 0' }
  if (qty > remaining) return { ok: false, message: `计划数量不能超过待计划数量 ${remaining}` }
  const eta = payload.eta || line.due
  const seq = platform.counters.plan++
  const planId = `PP-260907-${String(seq).padStart(3, '0')}`
  const salesSeq = platform.counters.supplierSales++
  const salesId = `SSO-260907-${String(salesSeq).padStart(3, '0')}`
  const inboundSeq = platform.counters.inbound++
  const inboundId = `RK-260907-${String(inboundSeq).padStart(3, '0')}`
  const batch = payload.batch || `L260907-${String(seq).padStart(2, '0')}`
  const warehouseId = payload.warehouseId || line.warehouseId
  line.plannedQty += qty
  const plan = {
    id: planId,
    poLineId: line.id,
    poNo: line.poNo,
    supplierId: line.supplierId,
    productId: line.productId,
    qty,
    eta,
    warehouseId,
    status: '已发布',
    createdBy: actor,
    publishedAt: '刚刚',
    batch,
  }
  platform.purchasePlans.unshift(plan)
  const salesOrder = {
    id: salesId,
    supplierId: line.supplierId,
    planId,
    poNo: line.poNo,
    productId: line.productId,
    qty,
    due: eta,
    warehouseId,
    status: '待接单',
    acceptedAt: '',
    outboundId: '',
    inboundId,
  }
  platform.supplierSalesOrders.unshift(salesOrder)
  const inbound = {
    id: inboundId,
    type: '采购入库',
    source: `采购计划 ${planId}`,
    sourceNo: line.poNo,
    supplierId: line.supplierId,
    customerName: '',
    warehouseId,
    productId: line.productId,
    plannedQty: qty,
    receivedQty: 0,
    passedQty: 0,
    rejectedQty: 0,
    placedQty: 0,
    batch,
    lines: [
      {
        id: `${inboundId}-01`,
        lineNo: 10,
        productId: line.productId,
        plannedQty: qty,
        receivedQty: 0,
        passedQty: 0,
        rejectedQty: 0,
        placedQty: 0,
        batch,
        qcRequired: productById(line.productId)?.qc ?? true,
        remark: '',
      },
    ],
    qcRequired: productById(line.productId)?.qc ?? true,
    eta,
    status: '待供应商接单',
    linkedSalesOrderId: salesId,
    linkedSupplierOutboundId: '',
    createdAt: '刚刚',
    timeline: [
      { time: '刚刚', text: `采购计划 ${planId} 已发布，生成采购入库订单`, tone: 'info' },
      { time: '刚刚', text: '采购计划已对供应商开放，等待接单', tone: 'warning' },
    ],
  }
  platform.inboundOrders.unshift(inbound)
  addLog(actor, '超级管理员', '创建并发布采购计划', `${planId} · ${productById(line.productId)?.name} × ${qty} · 已生成供应商订单 ${salesId}`)
  refreshWorkTasks(actor)
  return { ok: true, plan, salesOrder, inbound }
}

export function createPurchasePlans(selections, actor = '超级管理员') {
  if (!Array.isArray(selections) || !selections.length) return { ok: false, message: '请至少选择一条 ERP 待计划商品行' }
  const seen = new Set()
  const validated = []
  for (const selection of selections) {
    if (!selection?.lineId || seen.has(selection.lineId)) return { ok: false, message: '来源订单行重复或缺失' }
    seen.add(selection.lineId)
    const line = platform.purchaseOrders.find((item) => item.id === selection.lineId)
    if (!line) return { ok: false, message: `来源订单行 ${selection.lineId} 不存在` }
    const remaining = Number(line.qty || 0) - Number(line.plannedQty || 0)
    const qty = Number(selection.qty)
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, message: `${productById(line.productId)?.name || selection.lineId} 的计划数量必须大于 0` }
    if (qty > remaining) return { ok: false, message: `${productById(line.productId)?.name || selection.lineId} 的计划数量不能超过待计划数量 ${remaining}` }
    const warehouseId = selection.warehouseId || line.warehouseId
    if (!warehouseById(warehouseId)) return { ok: false, message: `${productById(line.productId)?.name || selection.lineId} 的收货仓库不存在` }
    const eta = String(selection.eta || line.due || '').replace('T', ' ').trim()
    if (!eta) return { ok: false, message: `${productById(line.productId)?.name || selection.lineId} 的计划到货时间不能为空` }
    validated.push({ lineId: line.id, qty, warehouseId, eta, batch: String(selection.batch || '').trim() })
  }
  const plans = []
  const salesOrders = []
  const inbounds = []
  for (const selection of validated) {
    const result = createPurchasePlan(selection.lineId, selection, actor)
    if (!result.ok) return { ...result, plans, salesOrders, inbounds }
    plans.push(result.plan)
    salesOrders.push(result.salesOrder)
    inbounds.push(result.inbound)
  }
  return { ok: true, plans, salesOrders, inbounds }
}

export function acceptSupplierSalesOrder(salesOrderId, actor = '供应商账号') {
  const order = platform.supplierSalesOrders.find((item) => item.id === salesOrderId)
  if (!order || order.status !== '待接单') return { ok: false, message: '订单当前不可接单' }
  order.status = '已接单'
  order.acceptedAt = '刚刚'
  const inbound = platform.inboundOrders.find((item) => item.id === order.inboundId)
  if (inbound) {
    inbound.status = '待打标'
    addTimeline(inbound, '供应商已接单，等待创建出库订单并打印标准标签', 'success')
  }
  addLog(actor, '供应商账号', '确认接单', `${salesOrderId} · ${productById(order.productId)?.name} × ${order.qty}`)
  return { ok: true }
}

export function acceptedSupplierBalance(salesOrderId) {
  const order = platform.supplierSalesOrders.find((item) => item.id === salesOrderId)
  if (!order) return 0
  const used = platform.supplierOutboundOrders
    .filter((item) => item.salesOrderId === salesOrderId && item.status !== '已取消')
    .reduce((total, item) => total + item.qty, 0)
  return Math.max(order.qty - used, 0)
}

export function createSupplierOutbound(salesOrderId, payload, actor = '供应商账号') {
  const sales = platform.supplierSalesOrders.find((item) => item.id === salesOrderId)
  if (!sales || !['已接单', '备货中'].includes(sales.status)) {
    return { ok: false, message: '请选择已接单且尚未完成备货的销售订单' }
  }
  const remaining = acceptedSupplierBalance(salesOrderId)
  const qty = Number(payload.qty)
  if (!Number.isFinite(qty) || qty <= 0 || qty > remaining) {
    return { ok: false, message: `本次发货数量必须在 1 到 ${remaining} 之间` }
  }
  const seq = platform.counters.supplierOutbound++
  const id = `SDO-260907-${String(seq).padStart(3, '0')}`
  const batch = (payload.batch || `L260907-S${String(seq).padStart(2, '0')}`).trim()
  const packages = Math.max(1, Number(payload.packages) || Math.ceil(qty / 60))
  const product = productById(sales.productId)
  const order = {
    id,
    salesOrderId,
    supplierId: sales.supplierId,
    inboundId: sales.inboundId,
    productId: sales.productId,
    qty,
    batch,
    packages,
    unit: product?.unit || '件',
    due: sales.due,
    status: '待打印',
    prints: 0,
    createdAt: '刚刚',
    printedAt: '',
    shippedAt: '',
  }
  platform.supplierOutboundOrders.unshift(order)
  sales.outboundId = id
  sales.status = '备货中'
  const inbound = platform.inboundOrders.find((item) => item.id === sales.inboundId)
  if (inbound) {
    inbound.linkedSupplierOutboundId = id
    addTimeline(inbound, `供应商已创建出库订单 ${id}，等待打印标签`, 'info')
  }
  addLog(actor, '供应商账号', '创建供应商出库订单', `${id} · ${product?.name} × ${qty} · ${packages} 个包装`)
  return { ok: true, order }
}

export function printSupplierLabel(outboundId, actor = '供应商账号') {
  const order = platform.supplierOutboundOrders.find((item) => item.id === outboundId)
  if (!order || order.status === '已发货' || order.status === '已完成' || order.status === '已取消') {
    return { ok: false, message: '当前出库订单不可打印' }
  }
  const firstPrint = order.prints === 0
  order.prints += 1
  order.printedAt = '刚刚'
  if (!Array.isArray(platform.barcodeRecords)) platform.barcodeRecords = []
  const inboundForLabel = platform.inboundOrders.find((item) => item.id === order.inboundId)
  for (let sequence = 1; sequence <= Math.max(1, Number(order.packages || 1)); sequence++) {
    const existing = platform.barcodeRecords.find((row) => row.orderId === order.id && row.direction === 'supplier' && row.sequence === sequence)
    if (existing) {
      existing.status = '有效'
      existing.printCount = Number(existing.printCount || 0) + 1
      existing.lastPrintedAt = '刚刚'
    } else {
      platform.barcodeRecords.unshift({
        id: `BC-SUP-${order.id}-${String(sequence).padStart(3, '0')}`,
        code: barcodeCode('supplier', order.id, 10, sequence),
        direction: 'supplier',
        directionLabel: '供应商',
        sourceType: '供应商出库单',
        orderId: order.id,
        orderType: '供应商出库',
        lineId: `${order.id}-${sequence}`,
        lineNo: 10,
        productId: order.productId,
        batch: order.batch,
        sequence,
        totalInLine: Math.max(1, Number(order.packages || 1)),
        unit: order.unit,
        warehouseId: inboundForLabel?.warehouseId || '',
        status: '有效',
        printCount: 1,
        firstPrintedAt: '刚刚',
        lastPrintedAt: '刚刚',
        createdBy: actor,
      })
    }
  }
  const existingSts = order.status
  if (firstPrint) {
    order.status = '已打标待发货'
    const inbound = platform.inboundOrders.find((item) => item.id === order.inboundId)
    if (inbound) {
      inbound.status = '已打标待发货'
      addTimeline(inbound, `供应商首次打印标准标签（${order.packages} 张），状态更新为已打标待发货`, 'success')
    }
    const sales = platform.supplierSalesOrders.find((item) => item.id === order.salesOrderId)
    if (sales) sales.status = '待发货'
  }
  addLog(actor, '供应商账号', firstPrint ? '首次打印标准标签' : '补打标准标签', `${outboundId} · 第 ${order.prints} 次打印${firstPrint ? ' · 已更新采购入库订单状态' : ' · 不重复推进状态'}`)
  return { ok: true, firstPrint, statusBefore: existingSts }
}

export function shipSupplierOutbound(outboundId, actor = '供应商账号') {
  const order = platform.supplierOutboundOrders.find((item) => item.id === outboundId)
  if (!order || order.prints === 0 || !['已打标待发货', '部分已打标'].includes(order.status)) {
    return { ok: false, message: '请先完成标签打印再确认发货' }
  }
  order.status = '已发货'
  order.shippedAt = '刚刚'
  const inbound = platform.inboundOrders.find((item) => item.id === order.inboundId)
  if (inbound) {
    inbound.status = '在途待收货'
    addTimeline(inbound, `供应商已确认发货，出库单 ${order.id} 在途`, 'info')
  }
  const sales = platform.supplierSalesOrders.find((item) => item.id === order.salesOrderId)
  if (sales) sales.status = '已发货'
  addLog(actor, '供应商账号', '确认发货', `${outboundId} · ${productById(order.productId)?.name} × ${order.qty}`)
  refreshWorkTasks(actor)
  return { ok: true }
}

function nextLedgerId() {
  return `LGR-260907-${String(platform.counters.ledger++).padStart(3, '0')}`
}

export function pdaReceiveInbound(orderId, qtyInput, actor = '周航', extras = {}) {
  const order = platform.inboundOrders.find((item) => item.id === orderId)
  if (!order || !['待收货', '部分收货', '在途待收货'].includes(order.status)) {
    return { ok: false, message: '当前入库订单不在待收货状态' }
  }
  const updates = []
  for (const line of order.lines) {
    const pending = Number(line.plannedQty) - Number(line.receivedQty || 0)
    const requested =
      typeof qtyInput === 'object' && qtyInput !== null
        ? Number(qtyInput[line.id] ?? 0)
        : order.lines.length === 1
          ? Number(qtyInput)
          : 0
    if (!Number.isFinite(requested) || requested < 0) return { ok: false, message: '实收数量无效' }
    if (requested > pending) return { ok: false, message: `${productById(line.productId)?.name} 实收数量不能超过待收数量 ${pending}` }
    if (requested > 0) updates.push({ line, qty: requested })
  }
  if (!updates.length) return { ok: false, message: '至少一条商品行需要填写实收数量' }
  let total = 0
  let exceptionTotal = 0
  for (const { line, qty } of updates) {
    line.receivedQty = Number(line.receivedQty || 0) + qty
    const exceptionQty = Math.min(qty, Math.max(0, Number(extras.damageQtys?.[line.id] || 0)))
    line.receiveExceptionQty = exceptionQty
    line.receiveReason = exceptionQty > 0 ? String(extras.reasons?.[line.id] || '到货异常') : ''
    exceptionTotal += exceptionQty
    total += qty
  }
  syncInboundOrder(order)
  const fullyReceived = order.lines.every((line) => Number(line.receivedQty) >= Number(line.plannedQty))
  if (!fullyReceived) order.status = '部分收货'
  else order.status = order.lines.some((line) => line.qcRequired) ? '待质检' : '待上架'
  for (const line of order.lines) {
    if (!line.qcRequired && line.receivedQty > 0 && line.passedQty === 0) line.passedQty = line.receivedQty
  }
  syncInboundOrder(order)
  addTimeline(order, `PDA 扫码收货 ${total} 件（${updates.length} 条商品行）${exceptionTotal ? `，登记到货异常 ${exceptionTotal} 件` : ''}，${fullyReceived ? (order.status === '待质检' ? '进入待质检' : '可直接上架') : '部分收货'}`, exceptionTotal ? 'warning' : 'success')
  if (order.linkedSalesOrderId) {
    const sales = platform.supplierSalesOrders.find((item) => item.id === order.linkedSalesOrderId)
    if (sales) sales.status = fullyReceived ? '已收货' : '部分收货'
  }
  if (order.linkedSupplierOutboundId) {
    const outbound = platform.supplierOutboundOrders.find((item) => item.id === order.linkedSupplierOutboundId)
    if (outbound) outbound.status = fullyReceived ? '已收货' : '部分收货'
  }
  addLog(actor, '手工仓作业员', 'PDA 扫码收货', `${order.id} · ${updates.length} 条商品行 · 实收合计 ${total}`)
  refreshWorkTasks(actor)
  return { ok: true, total }
}

export function pdaSubmitQc(orderId, passInput, failInput = 0, actor = '周航', extras = {}) {
  const order = platform.inboundOrders.find((item) => item.id === orderId)
  if (!order || order.status !== '待质检') return { ok: false, message: '当前入库订单不在待质检状态' }
  const results = []
  for (const line of order.lines) {
    if (!line.qcRequired) continue
    const pending = Number(line.receivedQty || 0) - Number(line.passedQty || 0) - Number(line.rejectedQty || 0)
    if (pending <= 0) continue
    let pass
    let fail
    if (typeof passInput === 'object' && passInput !== null) {
      const entry = passInput[line.id] || {}
      fail = Number(entry.fail ?? 0)
      pass = entry.pass !== undefined ? Number(entry.pass) : pending - fail
    } else {
      fail = Number(failInput ?? 0)
      pass = Number(passInput)
    }
    if (![pass, fail].every(Number.isFinite) || pass < 0 || fail < 0) return { ok: false, message: '质检数量无效' }
    if (pass + fail !== pending) return { ok: false, message: `${productById(line.productId)?.name} 合格与不合格数量之和必须等于待检数量 ${pending}` }
    results.push({ line, pass, fail })
  }
  if (!results.length) return { ok: false, message: '当前没有待检商品行' }
  let totalPass = 0
  let totalFail = 0
  for (const { line, pass, fail } of results) {
    line.passedQty = Number(line.passedQty || 0) + pass
    line.rejectedQty = Number(line.rejectedQty || 0) + fail
    line.qcFailReason = fail > 0 ? String(extras.reasons?.[line.id] || '不合格待确认') : line.qcFailReason || ''
    totalPass += pass
    totalFail += fail
  }
  syncInboundOrder(order)
  const pendingQc = order.lines.some((line) => line.qcRequired && Number(line.receivedQty || 0) - Number(line.passedQty || 0) - Number(line.rejectedQty || 0) > 0)
  const readyPass = order.lines.some((line) => Number(line.passedQty || 0) - Number(line.placedQty || 0) > 0)
  order.status = pendingQc ? '待质检' : readyPass ? '待上架' : '质检不合格'
  addTimeline(order, `PDA 简易质检完成：合格 ${totalPass}，不合格 ${totalFail}${totalFail > 0 ? '，不合格品隔离' : ''}`, totalFail > 0 ? 'warning' : 'success')
  addLog(actor, '手工仓作业员', 'PDA 质检登记', `${order.id} · 合格 ${totalPass} · 不合格 ${totalFail}`)
  refreshWorkTasks(actor)
  return { ok: true, totalPass, totalFail }
}

export function pdaCompletePutaway(orderId, locationId, actor = '周航') {
  const order = platform.inboundOrders.find((item) => item.id === orderId)
  const location = locationById(locationId)
  if (!order || order.status !== '待上架' || !location) return { ok: false, message: '当前订单或目标库位不可上架' }
  const area = areaById(location.areaId)
  const putawayLines = order.lines.filter((line) => Number(line.passedQty || 0) - Number(line.placedQty || 0) > 0)
  if (!putawayLines.length) return { ok: false, message: '没有待上架的合格数量' }
  let totalQty = 0
  for (const line of putawayLines) {
    const qty = Number(line.passedQty || 0) - Number(line.placedQty || 0)
    const product = productById(line.productId)
    const batch = line.batch || `L260907-${order.id.slice(-3)}`
    platform.inventory.push({
      id: `inv${platform.counters.inventory++}`,
      productId: line.productId,
      warehouseId: location.warehouseId || area?.warehouseId || order.warehouseId,
      areaId: location.areaId,
      locationId: location.id,
      containerId: '',
      qty,
      batch,
      status: '可用',
      updatedAt: '刚刚',
    })
    platform.ledger.unshift({
      id: nextLedgerId(),
      time: '刚刚',
      type: '上架入库',
      docId: order.id,
      productId: line.productId,
      batch,
      warehouseId: location.warehouseId || area?.warehouseId || order.warehouseId,
      locationId: location.id,
      containerId: '',
      qty,
      unit: product?.unit || '件',
      operator: actor,
      note: `PDA 扫码上架，第 ${line.lineNo || 10} 行，批次 ${batch}`,
    })
    line.placedQty = Number(line.placedQty || 0) + qty
    totalQty += qty
  }
  syncInboundOrder(order)
  order.status = order.lines.every((line) => Number(line.placedQty || 0) >= Number(line.passedQty || 0)) ? '已完成' : '待上架'
  if (order.status === '已完成') order.completedDate = '2026-09-07'
  addTimeline(order, `PDA 扫码上架 ${putawayLines.length} 条商品行、合计 ${totalQty} 件至 ${location.code}，库存台账已更新`, 'success')
  if (order.status === '已完成' && order.linkedSalesOrderId) {
    const sales = platform.supplierSalesOrders.find((item) => item.id === order.linkedSalesOrderId)
    if (sales) sales.status = '已完成'
  }
  if (order.status === '已完成' && order.linkedSupplierOutboundId) {
    const outbound = platform.supplierOutboundOrders.find((item) => item.id === order.linkedSupplierOutboundId)
    if (outbound) outbound.status = '已完成'
  }
  addLog(actor, '手工仓作业员', 'PDA 扫码上架', `${order.id} · ${putawayLines.length} 条商品行 · 合计 ${totalQty} → ${location.code}`)
  refreshWorkTasks(actor)
  return { ok: true, qty: totalQty }
}

export function pdaConfirmOutbound(orderId, actualInput, actor = '周航', extras = {}) {
  const order = platform.outboundOrders.find((item) => item.id === orderId)
  if (!order || order.status !== '待拣货') return { ok: false, message: '当前出库订单不在待拣货状态' }
  if (String(order.fulfillment || '').startsWith('smart')) return { ok: false, message: '该出库单已路由至智能仓任务管理，请由任务执行和到位确认回执完成过账' }
  const updates = []
  for (const line of order.lines) {
    const requested = Number(line.requestedQty || 0)
    const pickedSoFar = Number(line.pickedQty || 0)
    const remainingRequest = requested - pickedSoFar
    const actual =
      typeof actualInput === 'object' && actualInput !== null
        ? Number(actualInput[line.id] ?? 0)
        : order.lines.length === 1
          ? Number(actualInput)
          : 0
    if (!Number.isFinite(actual) || actual < 0) return { ok: false, message: '实发数量无效' }
    if (actual > remainingRequest && !order.allowOverIssue) {
      return { ok: false, message: `${productById(line.productId)?.name} 不允许超过申请数量 ${remainingRequest}` }
    }
    if (actual === 0) continue
    const available = platform.inventory
      .filter((row) => row.productId === line.productId && row.warehouseId === order.warehouseId && row.status === '可用' && row.qty > 0)
      .reduce((sum, row) => sum + row.qty, 0)
    if (actual > available) return { ok: false, message: `${productById(line.productId)?.name} 可用库存不足，当前可用 ${available}` }
    updates.push({ line, actual, available })
  }
  if (!updates.length) return { ok: false, message: '至少一条商品行需要填写实发数量' }
  let total = 0
  let totalOver = 0
  let lastAvailableAfter = 0
  for (const { line, actual, available } of updates) {
    const rows = platform.inventory.filter((row) => row.productId === line.productId && row.warehouseId === order.warehouseId && row.status === '可用' && row.qty > 0)
    let remaining = actual
    for (const row of rows) {
      if (remaining <= 0) break
      const take = Math.min(row.qty, remaining)
      row.qty -= take
      row.updatedAt = '刚刚'
      remaining -= take
    }
    for (let index = platform.inventory.length - 1; index >= 0; index--) {
      if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
    }
    const product = productById(line.productId)
    const over = Math.max(actual - (Number(line.requestedQty || 0) - Number(line.pickedQty || 0)), 0)
    platform.ledger.unshift({
      id: nextLedgerId(),
      time: '刚刚',
      type: '扫码出库',
      docId: order.id,
      productId: line.productId,
      batch: line.batch || '按可用批次扣减',
      warehouseId: order.warehouseId,
      locationId: '',
      containerId: '',
      qty: -actual,
      unit: product?.unit || '件',
      operator: actor,
      note: over > 0 ? `超发 ${over} 件已留痕，${order.targetName}` : `扫码出库，${order.targetName}`,
    })
    line.pickedQty = Number(line.pickedQty || 0) + actual
    total += actual
    totalOver += over
    lastAvailableAfter = available - actual
  }
  syncOutboundOrder(order)
  order.status = order.lines.every((line) => Number(line.pickedQty || 0) >= Number(line.requestedQty || 0)) ? '已完成' : '待拣货'
  order.packages = Math.max(1, Number(extras.packages) || Number(order.packages) || 1)
  order.handoverType = extras.handoverType || order.handoverType || '内部交接'
  order.pickVerified = Boolean(extras.pickVerified ?? order.pickVerified)
  if (order.status === '已完成') {
    order.completedAt = '刚刚'
    order.completedDate = '2026-09-07'
  }
  addTimeline(order, `PDA 确认出库 ${total} 件（${updates.length} 条商品行），${order.packages} 个包装，${order.handoverType}${order.pickVerified ? '，拣货复核通过' : ''}${totalOver > 0 ? `，超发 ${totalOver} 已留痕` : ''}`, totalOver > 0 ? 'warning' : 'success')
  addLog(actor, '手工仓作业员', 'PDA 扫码出库', `${order.id} · ${updates.length} 条商品行 · 合计 ${total}${totalOver > 0 ? ` · 超发 ${totalOver}` : ''}`)
  refreshWorkTasks(actor)
  return { ok: true, over: totalOver, availableAfter: lastAvailableAfter }
}

export function pdaCompleteTransfer(orderId, actor = '周航') {
  const order = platform.transferOrders.find((item) => item.id === orderId)
  if (!order || order.status !== '待执行') return { ok: false, message: '当前调拨任务不可执行' }
  if (order.fulfillment === 'smart') return { ok: false, message: '该调拨单已路由至智能仓任务管理，请由任务执行与回执完成库存移位' }
  const target = locationById(order.toLocationId)
  if (!target) return { ok: false, message: '调入库位不存在' }
  const targetArea = areaById(target.areaId)
  const lines = order.lines?.length
    ? order.lines
    : [{ id: `${order.id}-line-1`, lineNo: 10, productId: order.productId, batch: order.batch, qty: order.qty, unit: order.unit }]
  for (const line of lines) {
    const need = Number(line.qty || 0)
    const available = platform.inventory
      .filter((item) => item.productId === line.productId && item.locationId === order.fromLocationId && item.qty > 0)
      .reduce((total, item) => total + item.qty, 0)
    if (need <= 0 || available < need) {
      return { ok: false, message: `${productById(line.productId)?.name || '商品'}调出库位库存不足，当前仅 ${available}` }
    }
  }
  let totalQty = 0
  for (const line of lines) {
    const need = Number(line.qty || 0)
    let remaining = need
    const rows = platform.inventory.filter((item) => item.productId === line.productId && item.locationId === order.fromLocationId && item.qty > 0)
    for (const row of rows) {
      if (remaining <= 0) break
      const take = Math.min(row.qty, remaining)
      row.qty -= take
      row.updatedAt = '刚刚'
      remaining -= take
    }
    for (let index = platform.inventory.length - 1; index >= 0; index--) {
      if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
    }
    const existing = platform.inventory.find((item) => item.productId === line.productId && item.locationId === order.toLocationId && item.batch === line.batch && item.status === '可用')
    if (existing) {
      existing.qty += need
      existing.updatedAt = '刚刚'
    } else {
      platform.inventory.push({
        id: `inv${platform.counters.inventory++}`,
        productId: line.productId,
        warehouseId: target.warehouseId || targetArea?.warehouseId || order.toWarehouseId,
        areaId: target.areaId,
        locationId: target.id,
        containerId: '',
        qty: need,
        batch: line.batch,
        status: '可用',
        updatedAt: '刚刚',
      })
    }
    platform.ledger.unshift({
      id: nextLedgerId(),
      time: '刚刚',
      type: '调拨移位',
      docId: order.id,
      productId: line.productId,
      batch: line.batch,
      warehouseId: order.toWarehouseId,
      locationId: order.toLocationId,
      containerId: '',
      qty: need,
      unit: line.unit || order.unit || '件',
      operator: actor,
      note: `${locationById(order.fromLocationId)?.code} → ${target.code}`,
    })
    totalQty += need
  }
  order.status = '已完成'
  order.completedAt = '刚刚'
  order.completedDate = '2026-09-07'
  addLog(actor, '手工仓作业员', 'PDA 完成调拨', `${order.id} · ${lines.length} 条商品行 · 合计 ${totalQty} · ${locationById(order.fromLocationId)?.code} → ${target.code}`)
  refreshWorkTasks(actor)
  return { ok: true, qty: totalQty, lines: lines.length }
}

export function pdaSubmitStocktake(orderId, countedInput, actor = '周航') {
  const order = platform.stocktakes.find((item) => item.id === orderId)
  if (!order || order.status !== '待盘点') return { ok: false, message: '当前盘点任务已提交' }
  if (Array.isArray(order.lines) && order.lines.length > 1) {
    const updates = []
    for (const line of order.lines) {
      const raw = typeof countedInput === 'object' && countedInput !== null ? countedInput[line.id] : undefined
      const counted = Number(raw)
      if (raw === null || raw === undefined || raw === '' || !Number.isFinite(counted) || counted < 0) {
        return { ok: false, message: `${productById(line.productId)?.name || '商品'}的实盘数量无效` }
      }
      line.countedQty = counted
      line.diff = counted - Number(line.bookQty || 0)
      updates.push(line)
    }
    order.bookQty = updates.reduce((sum, line) => sum + Number(line.bookQty || 0), 0)
    order.countedQty = updates.reduce((sum, line) => sum + Number(line.countedQty || 0), 0)
    order.diff = order.countedQty - order.bookQty
    order.status = '差异待复核'
    order.countedAt = '刚刚'
    addTimeline(order, `PDA 逐行盲盘提交 ${updates.length} 条商品行，账面 ${order.bookQty}，实盘 ${order.countedQty}，差异 ${order.diff > 0 ? '+' : ''}${order.diff}`, order.diff === 0 ? 'success' : 'warning')
    addLog(actor, '手工仓作业员', 'PDA 提交盘点', `${order.id} · ${updates.length} 条商品行 · 账面 ${order.bookQty} · 实盘 ${order.countedQty} · 差异 ${order.diff > 0 ? '+' : ''}${order.diff}`)
    refreshWorkTasks(actor)
    return { ok: true, diff: order.diff, lines: updates.length }
  }
  const counted = Number(typeof countedInput === 'object' && countedInput !== null ? Object.values(countedInput)[0] : countedInput)
  if (!Number.isFinite(counted) || counted < 0) return { ok: false, message: '请输入有效的实盘数量' }
  order.countedQty = counted
  order.diff = counted - order.bookQty
  order.status = '差异待复核'
  order.countedAt = '刚刚'
  addLog(actor, '手工仓作业员', 'PDA 提交盘点', `${order.id} · 账面 ${order.bookQty} · 实盘 ${counted} · 差异 ${order.diff > 0 ? '+' : ''}${order.diff}`)
  refreshWorkTasks(actor)
  return { ok: true, diff: order.diff }
}

export function approveStocktake(orderId, actor = '林岚') {
  const order = platform.stocktakes.find((item) => item.id === orderId)
  if (!order || order.status !== '差异待复核') return { ok: false, message: '盘点单当前不在待复核状态' }
  if (Array.isArray(order.lines) && order.lines.length > 1) {
    let totalDiff = 0
    let adjustedLines = 0
    for (const line of order.lines) {
      const diff = Number(line.diff || 0)
      if (!diff) continue
      const row = platform.inventory.find((item) => item.productId === line.productId && item.batch === line.batch && item.warehouseId === order.warehouseId)
      if (!row) return { ok: false, message: `${productById(line.productId)?.name || '商品'}批次 ${line.batch} 的库存记录不存在` }
      row.qty += diff
      row.updatedAt = '刚刚'
      platform.ledger.unshift({
        id: nextLedgerId(),
        time: '刚刚',
        type: diff >= 0 ? '盘盈调整' : '盘亏调整',
        docId: order.id,
        productId: line.productId,
        batch: line.batch,
        warehouseId: order.warehouseId,
        locationId: row.locationId,
        containerId: row.containerId,
        qty: diff,
        unit: productById(line.productId)?.unit || '件',
        operator: actor,
        note: `盘点复核通过，第 ${line.lineNo || 10} 行调整 ${diff > 0 ? '+' : ''}${diff}`,
      })
      totalDiff += diff
      adjustedLines++
    }
    order.status = '已完成'
    order.approvedAt = '刚刚'
    addLog(actor, '仓库主管', '审批盘点差异调整', `${order.id} · ${adjustedLines} 条差异行 · 合计调整 ${totalDiff > 0 ? '+' : ''}${totalDiff}`)
    return { ok: true, diff: totalDiff }
  }
  const row = platform.inventory.find((item) => item.id === order.inventoryId)
  if (!row) return { ok: false, message: '盘点对应的库存记录不存在' }
  const before = row.qty
  row.qty += order.diff
  row.updatedAt = '刚刚'
  order.status = '已完成'
  order.approvedAt = '刚刚'
  platform.ledger.unshift({
    id: nextLedgerId(),
    time: '刚刚',
    type: order.diff >= 0 ? '盘盈调整' : '盘亏调整',
    docId: order.id,
    productId: order.productId,
    batch: order.batch,
    warehouseId: order.warehouseId,
    locationId: row.locationId,
    containerId: row.containerId,
    qty: order.diff,
    unit: productById(order.productId)?.unit || '件',
    operator: actor,
    note: `盘点复核通过，账面 ${before} → 实盘 ${order.countedQty}`,
  })
  addLog(actor, '仓库主管', '审批盘点差异调整', `${order.id} · ${productById(order.productId)?.name} · 调整 ${order.diff > 0 ? '+' : ''}${order.diff}`)
  return { ok: true, diff: order.diff }
}

export function recordLabelPrint(orderId, direction, totalLabels, actor = '仓库管理员', roleLabel = '仓库管理员', barcodeLines = []) {
  const source = direction === 'inbound' ? platform.inboundOrders : platform.outboundOrders
  const order = source.find((item) => item.id === orderId)
  if (!order) return { ok: false, message: '待打印单据不存在' }
  const count = Math.max(0, Math.round(Number(totalLabels) || 0))
  if (!count) return { ok: false, message: '没有可打印的标签数量' }
  if (!Array.isArray(platform.barcodeRecords)) platform.barcodeRecords = []
  const printedRecords = []
  const newRecords = []
  let newIndex = platform.barcodeRecords.length
  for (const line of barcodeLines) {
    const qty = Math.max(0, Math.round(Number(line.qty || 0)))
    for (let sequence = 1; sequence <= qty; sequence++) {
      const existing = platform.barcodeRecords.find((row) => row.orderId === orderId && row.direction === direction && row.lineId === line.lineId && row.sequence === sequence)
      if (existing) {
        existing.status = '有效'
        existing.printCount = Number(existing.printCount || 0) + 1
        existing.lastPrintedAt = '刚刚'
        existing.createdBy = actor
        printedRecords.push(existing)
      } else {
        const record = {
          id: `BC-${Date.now().toString(36).toUpperCase()}-${String(++newIndex).padStart(4, '0')}`,
          code: barcodeCode(direction, orderId, line.lineNo, sequence),
          direction,
          directionLabel: direction === 'inbound' ? '入库' : '出库',
          sourceType: direction === 'inbound' ? '入库订单' : '出库订单',
          orderId,
          orderType: order.type,
          lineId: line.lineId,
          lineNo: line.lineNo,
          productId: line.productId,
          batch: line.batch || '自动批次',
          sequence,
          totalInLine: qty,
          unit: line.unit || '件',
          warehouseId: order.warehouseId,
          status: '有效',
          printCount: 1,
          firstPrintedAt: '刚刚',
          lastPrintedAt: '刚刚',
          createdBy: actor,
        }
        newRecords.push(record)
        printedRecords.push(record)
      }
    }
  }
  if (newRecords.length) platform.barcodeRecords.unshift(...newRecords)
  order.labelPrintCount = Number(order.labelPrintCount || 0) + count
  order.lastLabelPrintAt = '刚刚'
  addTimeline(order, `打印${direction === 'inbound' ? '入库' : '出库'}商品标签 ${count} 张（按各商品明细数量生成）`, 'info')
  addLog(actor, roleLabel, `打印${direction === 'inbound' ? '入库' : '出库'}订单标签`, `${order.id} · ${order.lines.length} 条商品明细 · 共 ${count} 张标签`)
  return { ok: true, count, records: printedRecords }
}

export function reprintBarcodeRecords(recordIds, actor = '仓库管理员') {
  if (!Array.isArray(platform.barcodeRecords)) platform.barcodeRecords = []
  const ids = Array.isArray(recordIds) ? recordIds : [recordIds]
  const records = platform.barcodeRecords.filter((row) => ids.includes(row.id))
  if (!records.length) return { ok: false, message: '未找到可补打的条码' }
  const invalid = records.find((row) => row.status === '已作废')
  if (invalid) return { ok: false, message: `条码 ${invalid.code} 已作废，请先恢复后再补打` }
  records.forEach((row) => {
    row.printCount = Number(row.printCount || 0) + 1
    row.lastPrintedAt = '刚刚'
  })
  addLog(actor, '仓库管理员', '补打条码', `${records.length} 张 · ${records.map((row) => row.code).slice(0, 3).join('、')}${records.length > 3 ? ' 等' : ''}`)
  return { ok: true, records }
}

export function voidBarcodeRecords(recordIds, actor = '仓库管理员') {
  if (!Array.isArray(platform.barcodeRecords)) platform.barcodeRecords = []
  const ids = Array.isArray(recordIds) ? recordIds : [recordIds]
  const records = platform.barcodeRecords.filter((row) => ids.includes(row.id) && row.status !== '已作废')
  if (!records.length) return { ok: false, message: '所选条码已作废或不存在' }
  records.forEach((row) => {
    row.status = '已作废'
    row.voidedAt = '刚刚'
    row.voidedBy = actor
  })
  addLog(actor, '仓库管理员', '作废条码', `${records.length} 张 · ${records.map((row) => row.code).slice(0, 3).join('、')}${records.length > 3 ? ' 等' : ''}`)
  return { ok: true, count: records.length }
}

export function restoreBarcodeRecords(recordIds, actor = '仓库管理员') {
  if (!Array.isArray(platform.barcodeRecords)) platform.barcodeRecords = []
  const ids = Array.isArray(recordIds) ? recordIds : [recordIds]
  const records = platform.barcodeRecords.filter((row) => ids.includes(row.id) && row.status === '已作废')
  if (!records.length) return { ok: false, message: '所选条码均为有效状态或不存在' }
  records.forEach((row) => {
    row.status = '有效'
    row.voidedAt = ''
    row.voidedBy = ''
  })
  addLog(actor, '仓库管理员', '恢复条码', `${records.length} 张 · ${records.map((row) => row.code).slice(0, 3).join('、')}${records.length > 3 ? ' 等' : ''}`)
  return { ok: true, count: records.length }
}

export function createDirectInbound(payload, actor = '仓库管理员') {
  const seq = platform.counters.inbound
  const id = `RK-260907-${String(seq).padStart(3, '0')}`
  const rawLines = Array.isArray(payload.lines) && payload.lines.length ? payload.lines : [{ productId: payload.productId, plannedQty: payload.qty, batch: payload.batch, qcRequired: payload.qcRequired }]
  const lines = rawLines.map((line, index) => ({
    id: `${id}-${String(index + 1).padStart(2, '0')}`,
    lineNo: (index + 1) * 10,
    productId: line.productId,
    plannedQty: Number(line.plannedQty ?? line.qty),
    receivedQty: 0,
    passedQty: 0,
    rejectedQty: 0,
    placedQty: 0,
    batch: String(line.batch || '').trim() || `L260907-${String(seq).padStart(3, '0')}-${String(index + 1).padStart(2, '0')}`,
    qcRequired: Boolean(line.qcRequired),
    remark: line.remark || '',
    sourceNo: line.sourceNo || payload.sourceNo || '',
    sourceLineNo: line.sourceLineNo || '',
  }))
  if (!lines.length || lines.some((line) => !line.productId || !Number.isFinite(line.plannedQty) || line.plannedQty <= 0)) {
    return { ok: false, message: '商品明细至少一行，且每行商品和数量必须有效' }
  }
  platform.counters.inbound++
  const first = lines[0]
  const order = {
    id,
    type: payload.type,
    source: payload.source || '仓储 PC 直接创建',
    sourceNo: payload.sourceNo || id,
    supplierId: payload.supplierId || '',
    customerName: payload.customerName || payload.party || '',
    warehouseId: payload.warehouseId,
    productId: first.productId,
    plannedQty: 0,
    receivedQty: 0,
    passedQty: 0,
    rejectedQty: 0,
    placedQty: 0,
    batch: first.batch,
    qcRequired: lines.some((line) => line.qcRequired),
    eta: payload.eta || '2026-09-07',
    status: payload.draft ? '草稿' : '待收货',
    linkedSalesOrderId: '',
    linkedSupplierOutboundId: '',
    lines,
    remark: payload.remark || '',
    createdBy: actor,
    createdAt: '刚刚',
    timeline: [{ time: '刚刚', text: payload.draft ? `${payload.type}订单由 ${actor} 保存为草稿` : `${payload.type}订单由 ${actor} 创建并下达，共 ${lines.length} 条商品行`, tone: 'info' }],
  }
  syncInboundOrder(order)
  platform.inboundOrders.unshift(order)
  order.transportDestination = payload.transportDestination || `${warehouseById(order.warehouseId)?.name || order.warehouseId} / 待上架目标库位`
  order.createTransportTask = payload.createTransportTask !== false
  if (!payload.draft && order.createTransportTask) ensureTransportTaskFromInbound(order, { trigger: '入库单下达同步发起搬运', actor })
  addLog(actor, '仓库管理员', payload.draft ? '保存入库订单草稿' : '直接创建入库订单', `${id} · ${payload.type} · ${lines.length} 行 · 合计 ${order.plannedQty}`)
  refreshWorkTasks(actor)
  return { ok: true, order }
}

export function createDirectOutbound(payload, actor = '仓库管理员') {
  const seq = platform.counters.warehouseOutbound
  const id = `CK-260907-${String(seq).padStart(3, '0')}`
  const rawLines = Array.isArray(payload.lines) && payload.lines.length ? payload.lines : [{ productId: payload.productId, requestedQty: payload.qty }]
  const lines = rawLines.map((line, index) => ({
    id: `${id}-${String(index + 1).padStart(2, '0')}`,
    lineNo: (index + 1) * 10,
    productId: line.productId,
    requestedQty: Number(line.requestedQty ?? line.qty),
    pickedQty: 0,
    batch: String(line.batch || '').trim(),
    remark: line.remark || '',
    sourceNo: line.sourceNo || payload.sourceNo || '',
    sourceLineNo: line.sourceLineNo || '',
  }))
  if (!lines.length || lines.some((line) => !line.productId || !Number.isFinite(line.requestedQty) || line.requestedQty <= 0)) {
    return { ok: false, message: '商品明细至少一行，且每行商品和数量必须有效' }
  }
  platform.counters.warehouseOutbound++
  const first = lines[0]
  const order = {
    id,
    type: payload.type,
    source: payload.source || '仓储 PC 直接创建',
    sourceNo: payload.sourceNo || id,
    targetName: payload.targetName || '内部领用',
    warehouseId: payload.warehouseId,
    productId: first.productId,
    requestedQty: 0,
    pickedQty: 0,
    unit: productById(first.productId)?.unit || '件',
    allowOverIssue: payload.allowOverIssue ?? payload.type === '生产领料',
    status: payload.draft ? '草稿' : '待拣货',
    lines,
    remark: payload.remark || '',
    createdBy: actor,
    createdAt: '刚刚',
    timeline: [{ time: '刚刚', text: payload.draft ? `${payload.type}订单由 ${actor} 保存为草稿` : `${payload.type}订单由 ${actor} 创建并下达，共 ${lines.length} 条商品行`, tone: 'info' }],
  }
  syncOutboundOrder(order)
  platform.outboundOrders.unshift(order)
  order.transportDestination = payload.transportDestination || `${warehouseById(order.warehouseId)?.name || order.warehouseId} / 出库复核站`
  order.createTransportTask = payload.createTransportTask !== false
  if (!payload.draft && order.createTransportTask) {
    const synced = ensureTransportTaskFromOutbound(order, { trigger: '单据创建同步发起', actor })
    if (synced.ok) order.transportTaskId = synced.task.id
  }
  addLog(actor, '仓库管理员', payload.draft ? '保存出库订单草稿' : '直接创建出库订单', `${id} · ${payload.type} · ${lines.length} 行 · 合计 ${order.requestedQty}`)
  refreshWorkTasks(actor)
  return { ok: true, order }
}

export function createShippingPlan(salesOrderId, payload, actor = '销售计划员') {
  const sales = platform.salesOrders.find((item) => item.id === salesOrderId)
  if (!sales) return { ok: false, message: '销售订单不存在' }
  const remaining = sales.qty - sales.plannedQty
  const qty = Number(payload.qty)
  if (!Number.isFinite(qty) || qty <= 0) return { ok: false, message: '发货数量必须大于 0' }
  if (qty > remaining) return { ok: false, message: `发货数量不能超过待计划数量 ${remaining}` }
  const product = productById(sales.productId)
  const planSeq = platform.counters.salesPlan++
  const planId = `FP-260907-${String(planSeq).padStart(3, '0')}`
  const outboundSeq = platform.counters.warehouseOutbound++
  const outboundId = `CK-260907-${String(outboundSeq).padStart(3, '0')}`
  const warehouseId = payload.warehouseId || (product?.id === 'p7' ? 'wh2' : 'wh1')
  const plan = {
    id: planId,
    salesOrderId: sales.id,
    customerName: sales.customerName,
    productId: sales.productId,
    qty,
    warehouseId,
    shipDate: payload.shipDate || '2026-09-07',
    address: payload.address || '客户默认收货地址',
    status: '已发布',
    outboundId,
    createdBy: actor,
    createdAt: '刚刚',
  }
  platform.shippingPlans.unshift(plan)
  sales.plannedQty += qty
  sales.status = sales.plannedQty >= sales.qty ? '已排发货' : '部分排发货'
  const outbound = {
    id: outboundId,
    type: '销售出库',
    source: `销售发货计划 ${planId}`,
    sourceNo: sales.id,
    targetName: sales.customerName,
    warehouseId,
    productId: sales.productId,
    requestedQty: qty,
    pickedQty: 0,
    unit: product?.unit || '件',
    allowOverIssue: false,
    lines: [
      {
        id: `${outboundId}-01`,
        lineNo: 10,
        productId: sales.productId,
        requestedQty: qty,
        pickedQty: 0,
        batch: '',
        remark: '',
      },
    ],
    status: '待拣货',
    createdAt: '刚刚',
    timeline: [
      { time: '刚刚', text: `销售发货计划 ${planId} 发布，生成销售出库订单`, tone: 'info' },
      { time: '刚刚', text: '等待仓库拣货出库', tone: 'warning' },
    ],
  }
  platform.outboundOrders.unshift(outbound)
  outbound.transportDestination = payload.transportDestination || `${warehouseById(warehouseId)?.name || warehouseId} / 出库复核站`
  outbound.createTransportTask = payload.createTransportTask !== false
  if (outbound.createTransportTask) {
    const synced = ensureTransportTaskFromOutbound(outbound, { trigger: '发货计划下达同步发起', actor })
    if (synced.ok) outbound.transportTaskId = synced.task.id
  }
  addLog(actor, '销售计划员', '创建并发布发货计划', `${planId} · ${sales.customerName} · ${product?.name} × ${qty} · 生成 ${outboundId}`)
  refreshWorkTasks(actor)
  return { ok: true, plan, outbound }
}

export function createShippingPlans(selections, actor = '销售计划员') {
  if (!Array.isArray(selections) || !selections.length) return { ok: false, message: '请至少选择一条待排发货销售订单行' }
  const seen = new Set()
  const validated = []
  for (const selection of selections) {
    if (!selection?.salesOrderId || seen.has(selection.salesOrderId)) return { ok: false, message: '销售订单行重复或缺失' }
    seen.add(selection.salesOrderId)
    const order = platform.salesOrders.find((item) => item.id === selection.salesOrderId)
    if (!order) return { ok: false, message: `销售订单 ${selection.salesOrderId} 不存在` }
    const remaining = Number(order.qty || 0) - Number(order.plannedQty || 0)
    const qty = Number(selection.qty)
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, message: `${productById(order.productId)?.name || order.id} 的发货数量必须大于 0` }
    if (qty > remaining) return { ok: false, message: `${productById(order.productId)?.name || order.id} 的发货数量不能超过待计划数量 ${remaining}` }
    const warehouseId = selection.warehouseId || (order.productId === 'p7' ? 'wh2' : 'wh1')
    if (!warehouseById(warehouseId)) return { ok: false, message: `${productById(order.productId)?.name || order.id} 的发货仓库不存在` }
    const shipDate = String(selection.shipDate || '').trim()
    if (!shipDate) return { ok: false, message: `${productById(order.productId)?.name || order.id} 的计划发货日期不能为空` }
    validated.push({ salesOrderId: order.id, qty, warehouseId, shipDate, address: String(selection.address || '').trim() || '客户默认收货地址' })
  }
  const plans = []
  const outbounds = []
  for (const selection of validated) {
    const result = createShippingPlan(selection.salesOrderId, selection, actor)
    if (!result.ok) return { ...result, plans, outbounds }
    plans.push(result.plan)
    outbounds.push(result.outbound)
  }
  return { ok: true, plans, outbounds }
}

function nextSmartOperationId() {
  return `OP-260907-${String(platform.counters.smartOperation++).padStart(3, '0')}`
}

function nextDeviceTaskId() {
  return `T-${String(platform.counters.deviceTask++).padStart(4, '0')}`
}

function nextSmartReceiptId() {
  return `RC-260907-${String(platform.counters.smartReceipt++).padStart(3, '0')}`
}

function smartOperationById(id) {
  return platform.smart.operations.find((item) => item.id === id)
}

function smartBusinessTaskById(id) {
  return platform.smart.businessTasks.find((item) => item.id === id)
}

function assignGeneratedTask(task, device, actor = 'WES 调度') {
  const startNode = smartNode(task.route?.[0]) || { label: task.from }
  task.device = device.id
  task.status = 'running'
  task.routeIndex = 0
  task.progress = 8
  task.startedAt = '刚刚'
  task.note = `${device.id} 已接单 · 前往${startNode.label}取货`
  device.status = 'running'
  device.taskId = task.id
  device.position = startNode.label
  device.node = task.route?.[0] || device.node
  const operation = smartOperationById(task.operationId)
  if (operation) operation.status = '执行中'
  const businessTask = smartBusinessTaskById(task.businessTaskId)
  if (businessTask) businessTask.status = '作业中'
  addLog(actor, 'WES 调度', '分配空闲设备', `${task.id} → ${device.id} · ${task.title}`)
}

export function dispatchSmartQueue(actor = 'WES 调度') {
  const queued = platform.tasks
    .filter((task) => task.flow === 'wes' && task.status === 'queued')
    .sort((left, right) => Number(right.priority === 'urgent') - Number(left.priority === 'urgent'))
  const dispatched = []
  queued.forEach((task) => {
    const device = platform.devices.find((item) => item.status === 'idle')
    if (!device) return
    assignGeneratedTask(task, device, actor)
    dispatched.push({ taskId: task.id, deviceId: device.id })
  })
  return dispatched
}

export function orchestrateBusinessTask(businessTaskId, actor = '智能仓管理员') {
  const businessTask = smartBusinessTaskById(businessTaskId)
  if (!businessTask) return { ok: false, message: '业务任务不存在' }
  if (businessTask.status !== '待编排') return { ok: false, message: `${businessTask.id} 当前不在待编排状态` }
  if (businessTask.name !== '成品销售出库' || businessTask.sourceOrderId !== 'CK-260907-001') {
    return { ok: false, message: '当前原型仅开放成品销售出库 CK-260907-001 的 WES 自动拆单' }
  }
  const product = productById(businessTask.productId)
  const container = containerById(businessTask.containerId)
  if (!product || !container) return { ok: false, message: '业务任务缺少有效的商品或容器主数据' }
  const station = { id: 'ST-SHP-01', name: '出库复核站', node: 'N-PICK' }
  const route = ['N-FG01', 'N-FG-AISLE', 'N-MID', 'N-PICK']
  const operationAId = nextSmartOperationId()
  const operationBId = nextSmartOperationId()
  const taskId = nextDeviceTaskId()
  const createOperation = (overrides) => ({
    businessTaskId: businessTask.id,
    warehouseId: businessTask.warehouseId,
    productId: businessTask.productId,
    cargoQty: businessTask.qty,
    cargoUnit: businessTask.unit,
    containerId: businessTask.containerId,
    deviceTaskId: taskId,
    requiresHandover: false,
    createdAt: '刚刚',
    completedAt: '',
    ...overrides,
  })
  const operationA = createOperation({
    id: operationAId,
    seq: 1,
    category: '设备作业',
    type: '成品出库搬运',
    title: `${product.name} · 搬运至${station.name}`,
    fromLabel: smartNode(route[0]).label,
    fromNode: route[0],
    toLabel: station.name,
    toNode: station.node,
    stationId: station.id,
    stationName: station.name,
    dependsOn: '',
    requiresHandover: true,
    handoverOperationId: operationBId,
    status: '待分配',
  })
  const operationB = createOperation({
    id: operationBId,
    seq: 2,
    category: '工作站作业',
    type: '出库复核交接',
    title: `${product.name} · 出库复核与交接`,
    fromLabel: station.name,
    fromNode: station.node,
    toLabel: '出库月台',
    toNode: 'N-OUT',
    stationId: station.id,
    stationName: station.name,
    dependsOn: operationAId,
    assigneeId: 'pda_smart',
    handoverPolicy: '扫码核对容器与实物体量，确认后扣减库存并释放空托盘',
    status: '等待前序',
  })
  const deviceTask = {
    id: taskId,
    type: '出库搬运',
    title: `${product.name} · ${businessTask.name}`,
    cargoQty: businessTask.qty,
    cargoUnit: businessTask.unit,
    from: smartNode(route[0]).label,
    to: station.name,
    priority: 'normal',
    priorityLabel: businessTask.priority,
    status: 'queued',
    progress: 0,
    device: '',
    note: 'WES 已拆单，等待空闲设备接单',
    flow: 'wes',
    route,
    routeIndex: 0,
    businessTaskId: businessTask.id,
    operationId: operationAId,
    handoverOperationId: operationBId,
    productId: businessTask.productId,
    warehouseId: businessTask.warehouseId,
    containerId: businessTask.containerId,
    sourceOrderId: businessTask.sourceOrderId,
    requiresHandover: true,
    createdAt: '刚刚',
  }
  platform.tasks.unshift(deviceTask)
  platform.smart.operations.push(operationA, operationB)
  businessTask.status = '已编排'
  businessTask.orchestratedAt = '刚刚'
  businessTask.deviceTaskId = taskId
  addLog(actor, '智能仓管理员', 'WES 业务任务拆单', `${businessTask.id} → ${operationAId} / ${operationBId} → ${taskId} · ${businessTask.name} × ${businessTask.qty}${businessTask.unit}`)
  const dispatched = dispatchSmartQueue(actor)
  refreshWorkTasks(actor)
  return { ok: true, operations: [operationA, operationB], task: deviceTask, dispatched }
}

export function advanceSmartTask(taskId, actor = '智能仓管理员') {
  const task = platform.tasks.find((item) => item.id === taskId)
  if (!task) return { ok: false, message: '设备任务不存在' }
  if (task.flow !== 'wes') return { ok: false, message: '该任务为预置演示任务，当前仅支持推进 WES 新生成的设备任务' }
  if (task.status !== 'running') return { ok: false, message: '只有执行中的设备任务可以推进' }
  const device = platform.devices.find((item) => item.id === task.device)
  if (!device) return { ok: false, message: '设备任务缺少有效设备' }
  const route = task.route || []
  const nextIndex = Math.min(Number(task.routeIndex || 0) + 1, route.length - 1)
  const node = smartNode(route[nextIndex]) || { label: task.to }
  task.routeIndex = nextIndex
  task.progress = [8, 36, 68, 100][Math.min(nextIndex, 3)]
  device.node = route[nextIndex] || device.node
  device.position = node.label
  device.battery = Math.max(10, Number(device.battery || 0) - 1)
  if (nextIndex >= route.length - 1) {
    task.status = 'arrived'
    task.progress = 100
    task.arrivedAt = '刚刚'
    task.note = `已到达${task.to} · 等待工作站复核交接`
    device.status = 'waiting'
    const operationA = smartOperationById(task.operationId)
    const operationB = smartOperationById(task.handoverOperationId)
    if (operationA) operationA.status = '待交接'
    if (operationB) operationB.status = '待交接'
    const businessTask = smartBusinessTaskById(task.businessTaskId)
    if (businessTask) businessTask.status = '待交接'
    addLog(actor, '智能仓管理员', '设备到达工作站', `${task.id} · ${device.id} 到达${task.to}，触发工位交接任务并指派陈琪`)
    refreshWorkTasks(actor)
    return { ok: true, arrived: true, task }
  }
  task.note =
    nextIndex === 1
      ? '取货校验通过 · 载货离开成品区-01'
      : nextIndex === 2
        ? '通过主通道交汇 · 前往出库复核站'
        : task.note
  addLog(actor, '智能仓管理员', '推进设备任务', `${task.id} · ${device.id} 到达${node.label} · 进度 ${task.progress}%`)
  return { ok: true, arrived: false, task }
}

function postSmartOutboundReceipt(operation, task, actor) {
  const businessTask = smartBusinessTaskById(operation.businessTaskId)
  const order = platform.outboundOrders.find((item) => item.id === businessTask?.sourceOrderId)
  if (!order || order.status !== '待拣货') return { ok: false, message: '来源出库单当前不在待拣货状态，无法过账' }
  const qty = Number(operation.cargoQty || 0)
  const line = order.lines.find((item) => item.productId === operation.productId)
  if (!line) return { ok: false, message: '来源出库单缺少对应商品行' }
  const remaining = Number(line.requestedQty || 0) - Number(line.pickedQty || 0)
  if (qty <= 0 || qty > remaining) return { ok: false, message: `交接数量 ${qty} 超出出库单待发数量 ${remaining}` }
  const container = containerById(operation.containerId)
  if (!container || container.qty < qty) return { ok: false, message: '容器绑定数量不足，交接回执不可过账' }
  const rows = platform.inventory.filter(
    (row) =>
      row.productId === operation.productId &&
      row.warehouseId === operation.warehouseId &&
      row.status === '可用' &&
      row.qty > 0 &&
      (!operation.containerId || row.containerId === operation.containerId),
  )
  const available = rows.reduce((sum, row) => sum + row.qty, 0)
  if (available < qty) return { ok: false, message: `容器可用库存不足，当前 ${available}，需要 ${qty}` }
  const product = productById(operation.productId)
  const receiptId = nextSmartReceiptId()
  let toDeduct = qty
  rows.forEach((row) => {
    if (toDeduct <= 0) return
    const take = Math.min(row.qty, toDeduct)
    row.qty -= take
    row.updatedAt = '刚刚'
    toDeduct -= take
  })
  for (let index = platform.inventory.length - 1; index >= 0; index--) {
    if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
  }
  container.qty = Math.max(0, Number(container.qty || 0) - qty)
  if (container.qty === 0) {
    container.status = '空闲'
    container.productId = ''
    container.batch = ''
    container.locationId = 'lO01'
  }
  const ledgerId = nextLedgerId()
  platform.ledger.unshift({
    id: ledgerId,
    time: '刚刚',
    type: '智能仓出库',
    docId: order.id,
    productId: operation.productId,
    batch: businessTask.batch,
    warehouseId: operation.warehouseId,
    locationId: 'lFG01',
    containerId: operation.containerId,
    qty: -qty,
    unit: product?.unit || '件',
    operator: actor,
    note: `设备回执 ${receiptId} · ${operation.stationName}人工交接确认，释放空托盘 ${container.code}`,
  })
  line.pickedQty = Number(line.pickedQty || 0) + qty
  syncOutboundOrder(order)
  order.status = order.lines.every((item) => Number(item.pickedQty || 0) >= Number(item.requestedQty || 0)) ? '已完成' : '待拣货'
  if (order.status === '已完成') {
    order.completedAt = '刚刚'
    order.completedDate = '2026-09-07'
  }
  addTimeline(order, `智能仓 WES 回执 ${receiptId}：${task.device} 完成 ${task.id}，${operation.stationName}人工交接 ${qty} ${product?.unit || '件'}，库存过账 -${qty}`, 'success')
  const receipt = {
    id: receiptId,
    mode: 'device',
    businessTaskId: operation.businessTaskId,
    operationId: operation.id,
    deviceTaskId: task.id,
    deviceId: task.device,
    productId: operation.productId,
    containerId: operation.containerId,
    qty: -qty,
    unit: product?.unit || '件',
    warehouseId: operation.warehouseId,
    stockDocId: order.id,
    ledgerId,
    stockEffect: `库存 -${qty} ${product?.unit || '件'} · ${container.code} 已释放为空闲托盘`,
    summary: `${opLabelForReceipt(operation)}：${task.id} → ${operation.stationName} → ${order.id} → ${ledgerId}`,
    actor,
    postedAt: '刚刚',
  }
  platform.smart.receipts.unshift(receipt)
  return { ok: true, receipt, order }
}

function opLabelForReceipt(operation) {
  return operation.type || '智能仓作业'
}

export function confirmSmartHandover(operationId, actor = '陈琪') {
  const operation = smartOperationById(operationId)
  if (!operation || operation.category !== '工作站作业') return { ok: false, message: '工位交接指令不存在' }
  if (operation.status === '已完成') {
    const receipt = platform.smart.receipts.find((item) => item.operationId === operation.id)
    return { ok: true, idempotent: true, receipt }
  }
  if (operation.status !== '待交接') return { ok: false, message: '设备尚未到达工作站，当前不能确认交接' }
  const task = platform.tasks.find((item) => item.id === operation.deviceTaskId)
  if (!task || task.status !== 'arrived') return { ok: false, message: '设备任务尚未进入待交接状态' }
  const posted = postSmartOutboundReceipt(operation, task, actor)
  if (!posted.ok) return posted
  const now = '刚刚'
  operation.status = '已完成'
  operation.completedAt = now
  operation.completedBy = actor
  const transport = smartOperationById(operation.dependsOn)
  if (transport) {
    transport.status = '已完成'
    transport.completedAt = now
  }
  const businessTask = smartBusinessTaskById(operation.businessTaskId)
  if (businessTask) {
    businessTask.status = '已完成'
    businessTask.completedAt = now
    businessTask.receiptId = posted.receipt.id
  }
  task.status = 'done'
  task.progress = 100
  task.finishedAt = now
  task.receiptId = posted.receipt.id
  task.note = `工位交接完成 · 已生成回执 ${posted.receipt.id}`
  const device = platform.devices.find((item) => item.id === task.device)
  if (device) {
    device.status = 'idle'
    device.taskId = ''
    device.position = operation.stationName
    device.node = 'N-PICK'
    device.battery = Math.max(10, Number(device.battery || 0) - 2)
  }
  addLog(actor, '智能仓作业员', '工位交接并回执过账', `${operation.id} · ${task.id} · ${posted.receipt.id} · 库存 -${operation.cargoQty}${operation.cargoUnit} · 流水 ${posted.receipt.ledgerId}`)
  refreshWorkTasks(actor)
  const dispatched = dispatchSmartQueue(actor)
  return { ok: true, receipt: posted.receipt, order: posted.order, dispatched }
}

export function completeSmartTaskManually(taskId, actor = '智能仓管理员') {
  const task = platform.tasks.find((item) => item.id === taskId)
  if (!task) return { ok: false, message: '设备任务不存在' }
  if (task.status !== 'manual') return { ok: false, message: '只有已转人工的设备异常任务可以人工核实补账' }
  const qty = Number(task.cargoQty || 0)
  const product = productById(task.productId)
  if (!product || qty <= 0 || !task.sourceLocationId) return { ok: false, message: '任务缺少商品、数量或来源库位，无法补账' }
  const rows = platform.inventory.filter(
    (row) =>
      row.productId === task.productId &&
      row.warehouseId === task.warehouseId &&
      row.locationId === task.sourceLocationId &&
      row.status === '可用' &&
      row.qty > 0,
  )
  const available = rows.reduce((sum, row) => sum + row.qty, 0)
  if (available < qty) return { ok: false, message: `${product.name} 在来源库位可用库存不足，当前 ${available}，需要 ${qty}` }
  const container = task.containerId ? containerById(task.containerId) : null
  if (container && container.qty < qty) return { ok: false, message: '来源容器绑定数量不足，无法补账' }
  const receiptId = nextSmartReceiptId()
  let remaining = qty
  rows.sort((left, right) => Number(right.containerId === task.containerId) - Number(left.containerId === task.containerId)).forEach((row) => {
    if (remaining <= 0) return
    const take = Math.min(row.qty, remaining)
    row.qty -= take
    row.updatedAt = '刚刚'
    remaining -= take
  })
  for (let index = platform.inventory.length - 1; index >= 0; index--) {
    if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
  }
  if (container) {
    container.qty = Math.max(0, Number(container.qty || 0) - qty)
    if (container.qty === 0) {
      container.status = '空闲'
      container.productId = ''
      container.batch = ''
    }
  }
  const ledgerId = nextLedgerId()
  platform.ledger.unshift({
    id: ledgerId,
    time: '刚刚',
    type: '智能仓人工补账',
    docId: task.id,
    productId: task.productId,
    batch: task.batch || container?.batch || '',
    warehouseId: task.warehouseId,
    locationId: task.sourceLocationId,
    containerId: task.containerId || '',
    qty: -qty,
    unit: product.unit || '件',
    operator: actor,
    note: `异常 ${task.exceptionId || task.id} 人工核实完成 · 回执 ${receiptId} · 从${task.from}扣减`,
  })
  const receipt = {
    id: receiptId,
    mode: 'manual',
    businessTaskId: task.businessTaskId || '',
    operationId: task.operationId || '',
    deviceTaskId: task.id,
    deviceId: task.device || '人工处理',
    exceptionId: task.exceptionId || '',
    productId: task.productId,
    containerId: task.containerId || '',
    qty: -qty,
    unit: product.unit || '件',
    warehouseId: task.warehouseId,
    stockDocId: task.id,
    ledgerId,
    stockEffect: `人工补账 -${qty} ${product.unit || '件'} · 来源 ${task.from}`,
    summary: `${task.exceptionId || task.id}：人工接管 → 现场核实 → 补账 → ${ledgerId}`,
    actor,
    postedAt: '刚刚',
  }
  platform.smart.receipts.unshift(receipt)
  task.status = 'done'
  task.progress = 100
  task.finishedAt = '刚刚'
  task.receiptId = receiptId
  task.manualCompletedBy = actor
  task.note = `人工核实完成并补账 · 已生成回执 ${receiptId}`
  const operation = smartOperationById(task.operationId)
  if (operation) {
    operation.status = '已完成'
    operation.completedAt = '刚刚'
    operation.completedBy = actor
  }
  const businessTask = smartBusinessTaskById(task.businessTaskId)
  if (businessTask) {
    businessTask.status = '已完成'
    businessTask.completedAt = '刚刚'
    businessTask.receiptId = receiptId
  }
  addLog(actor, '智能仓管理员', '异常任务人工核实补账', `${task.exceptionId || task.id} · ${receiptId} · 库存 -${qty}${product.unit || '件'} · 流水 ${ledgerId}`)
  refreshWorkTasks(actor)
  const dispatched = dispatchSmartQueue(actor)
  return { ok: true, receipt, dispatched }
}

export function insertUrgentTask(actor = '智能仓管理员') {
  if (platform.dispatch.urgentInserted) return { ok: false, message: '急单已进入调度' }
  platform.dispatch.urgentInserted = true
  const urgent = {
    id: 'T-0954',
    type: '发料',
    title: '电机端盖压铸件 · 急单',
    cargoQty: 40,
    cargoUnit: '件',
    from: 'A区-02',
    to: '装配二线',
    priority: 'urgent',
    status: 'queued',
    progress: 0,
    device: '',
    note: '装配二线插单 · 等待安全节点让行',
  }
  const idle = platform.devices.find((device) => device.status === 'idle')
  if (idle) {
    Object.assign(urgent, { status: 'running', progress: 4, note: '空闲设备直接接单', device: idle.id })
    idle.status = 'running'
    idle.taskId = urgent.id
    idle.position = '前往 A区-02'
    platform.dispatch.assignedId = idle.id
    platform.tasks.unshift(urgent)
    addLog(actor, '智能仓管理员', '急单分配空闲设备', `T-0954 → ${idle.id}`)
    return { ok: true, mode: 'idle', deviceId: idle.id }
  }
  const interrupted = platform.tasks.find((task) => task.id === 'T-0952')
  if (!interrupted) return { ok: false, message: '未找到可让行的普通任务' }
  const device = platform.devices.find((item) => item.id === interrupted.device)
  Object.assign(interrupted, { status: 'queued', device: '', note: '急单让行 · 已在安全节点保留 24% 进度，回到普通队列尾部', requeued: true })
  Object.assign(urgent, { status: 'running', progress: 4, device: device.id, note: '已在安全节点接替执行' })
  device.taskId = urgent.id
  device.position = '前往 A区-02'
  platform.dispatch.assignedId = device.id
  platform.tasks.unshift(urgent)
  const idx = platform.tasks.findIndex((task) => task.id === 'T-0952')
  const [requeued] = platform.tasks.splice(idx, 1)
  platform.tasks.push(requeued)
  addLog(actor, '智能仓管理员', '急单在安全节点让行', `T-0954 抢占 AGV-03，T-0952 保留 24% 进度重新入队`)
  return { ok: true, mode: 'preempt', deviceId: device.id }
}

export function handoffException(taskId, actor = '智能仓管理员') {
  const task = platform.tasks.find((item) => item.id === taskId)
  if (!task || task.status !== 'exception') return { ok: false, message: '异常任务当前不可转人工' }
  task.status = 'manual'
  task.note = '已生成人工任务，现场核实后补账或重派'
  const device = platform.devices.find((item) => item.id === task.device)
  if (device) {
    device.status = 'idle'
    device.taskId = ''
    device.position = 'B区通道口'
    device.node = 'N-B-AISLE'
  }
  const operation = smartOperationById(task.operationId)
  if (operation) operation.status = '人工处理中'
  addLog(actor, '智能仓管理员', '异常任务转人工', `${task.exceptionId} · ${task.title} · 设备已释放`)
  const dispatched = dispatchSmartQueue(actor)
  refreshWorkTasks(actor)
  return { ok: true, dispatched }
}

export function resetDispatch(actor = '智能仓管理员') {
  const seed = seedState()
  platform.tasks = structuredClone(seed.tasks)
  platform.devices = structuredClone(seed.devices)
  platform.dispatch = seed.dispatch
  platform.smart = structuredClone(seed.smart)
  platform.inventory = structuredClone(seed.inventory)
  platform.containers = structuredClone(seed.containers)
  platform.ledger = structuredClone(seed.ledger)
  platform.outboundOrders = structuredClone(seed.outboundOrders)
  platform.transferOrders = structuredClone(seed.transferOrders)
  platform.counters.smartOperation = seed.counters.smartOperation
  platform.counters.deviceTask = seed.counters.deviceTask
  platform.counters.smartReceipt = seed.counters.smartReceipt
  platform.counters.transportTask = seed.counters.transportTask
  platform.counters.interfaceLog = seed.counters.interfaceLog
  platform.counters.smartDevice = seed.counters.smartDevice
  platform.counters.ledger = seed.counters.ledger
  addLog(actor, '智能仓管理员', '恢复调度初始状态', '任务池与设备状态已重置')
  refreshWorkTasks(actor)
  return { ok: true }
}

export function startMesOrder(actor = '车间报工') {
  const order = platform.mesOrders[0]
  if (order.status !== '待开工') return { ok: false, message: '订单当前不可开工' }
  if (!Number.isFinite(Number(order.inputQty)) || Number(order.inputQty) <= 0) return { ok: false, message: '投料数量必须大于 0' }
  order.status = '生产中'
  addLog(actor, '车间报工', '登记投料并开工', `${order.id} · ${order.inputMaterial} ${Number(order.inputQty).toFixed(1)} kg`)
  return { ok: true }
}

export function completeMesOutput(actor = '车间报工') {
  const order = platform.mesOrders[0]
  if (order.status !== '生产中') return { ok: false, message: '订单当前不在生产中' }
  if (!Number.isFinite(Number(order.outputQty)) || Number(order.outputQty) <= 0) return { ok: false, message: '产出数量必须大于 0' }
  order.outputQty = Math.round(Number(order.outputQty))
  order.status = '待完工回传'
  const diff = Number(order.inputQty) - order.outputQty * Number(order.standard)
  addLog(actor, '车间报工', '完工产出登记', `${order.id} · ${order.outputQty} 件 · 按确认单耗差异 ${diff >= 0 ? '+' : ''}${diff.toFixed(1)} kg`)
  return { ok: true }
}

export function syncMesToErp(actor = '车间报工') {
  const order = platform.mesOrders[0]
  if (order.status !== '待完工回传') return { ok: false, message: '当前没有待回传完工结果' }
  order.status = '已完工'
  order.doneAt = '刚刚'
  order.receiptNo = 'ERP-ACK-260907-031'
  addLog(actor, '车间报工', '完工结果回传 ERP', `${order.id} · 产出 ${order.outputQty} 件 · 回执 ${order.receiptNo}`)
  return { ok: true }
}

export function resetMesOrder(actor = '车间报工') {
  const order = platform.mesOrders[0]
  Object.assign(order, { status: '待开工', inputQty: 642, outputQty: 600, doneAt: '', receiptNo: '' })
  addLog(actor, '车间报工', '重置报工演示', `${order.id} 已恢复待开工`)
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Smart warehouse: unified task management, devices, PDA operations and logs
// ---------------------------------------------------------------------------

const SMART_PRIORITY_LABELS = { normal: '普通', high: '加急', urgent: '急单' }
const SMART_SCOPE_LABELS = {
  cross_warehouse: '多仓库转移',
  cross_area: '同仓跨库区转移',
  same_area: '同库区不同库位',
  station: '库位到工作站',
  none: '点对点调位',
}
const SMART_DEVICE_TYPE_LABELS = {
  latent: '潜伏顶升 AGV',
  forklift: '叉取式 AGV',
  roller: '滚筒对接 AGV',
  tow: '牵引式 AGV',
  other: '其他搬运设备',
}
const ACTIVE_TASK_STATUSES = ['blocked', 'pending', 'staging', 'staged', 'queued', 'running', 'arrived', 'confirming', 'exception', 'manual']
const DEVICE_ACTIVE_STATUSES = ['assigned', 'running', 'exception', 'charging', 'offline', 'maintenance']

function syncSmartTaskLines(task) {
  if (!Array.isArray(task.lines)) task.lines = []
  if (!task.lines.length && task.productId && Number(task.cargoQty || 0) > 0) {
    task.lines = [{
      id: `${task.id}-01`,
      lineNo: 10,
      sourceType: task.sourceType || '',
      sourceOrderId: task.sourceOrderId || '',
      sourceLineId: task.sourceLineId || '',
      productId: task.productId,
      batch: task.batch || '',
      qty: Number(task.cargoQty || 0),
      unit: task.cargoUnit || '件',
      carrierType: task.carrierType || 'direct',
      containerId: task.containerId || '',
      containerCode: task.containerCode || '',
      remark: task.note || '',
    }]
  }
  const lines = task.lines
  task.lineCount = lines.length
  task.sourceCount = new Set(lines.map((line) => line.sourceOrderId).filter(Boolean)).size
  task.productCount = new Set(lines.map((line) => line.productId).filter(Boolean)).size
  task.containerCount = new Set(lines.map((line) => line.containerId || '').filter(Boolean)).size
  const unitTotals = {}
  lines.forEach((line) => {
    const unit = line.unit || '件'
    unitTotals[unit] = (unitTotals[unit] || 0) + Number(line.qty || 0)
  })
  task.unitSummary = Object.entries(unitTotals).map(([unit, qty]) => `${qty} ${unit}`).join(' + ')
  if (!task.unitSummary) task.unitSummary = '—'
  if (lines.length) {
    task.cargoQty = lines.reduce((sum, line) => sum + Number(line.qty || 0), 0)
    if (Object.keys(unitTotals).length === 1) task.cargoUnit = Object.keys(unitTotals)[0]
  }
  return task
}

function taskLinesForPosting(task) {
  if (!Array.isArray(task.lines)) task.lines = []
  if (!task.lines.length && task.productId) syncSmartTaskLines(task)
  return task.lines
}

function nextInterfaceLogId() {
  return `IL-260907-${String(platform.counters.interfaceLog++).padStart(3, '0')}`
}

function addInterfaceLog(entry) {
  if (!Array.isArray(platform.smart.interfaceLogs)) platform.smart.interfaceLogs = []
  const log = {
    id: nextInterfaceLogId(),
    time: '刚刚',
    category: entry.category || '任务事件',
    direction: entry.direction || '内部',
    externalSystem: entry.externalSystem || '平台内部',
    taskId: entry.taskId || '',
    deviceCode: entry.deviceCode || '',
    requestId: entry.requestId || '',
    receiptId: entry.receiptId || '',
    action: entry.action || '',
    payload: entry.payload || '',
    result: entry.result || '成功',
    message: entry.message || '',
    actor: entry.actor || '系统',
    raw: entry.raw || entry.payload || '',
  }
  platform.smart.interfaceLogs.unshift(log)
  return log
}

function addTaskEvent(task, text, tone = 'info') {
  if (!Array.isArray(task.timeline)) task.timeline = []
  task.timeline.unshift({ time: '刚刚', text, tone })
  task.updatedAt = '刚刚'
}

function smartTaskById(taskId) {
  return platform.tasks.find((task) => task.id === taskId)
}

function releaseTaskDevice(task) {
  const device = platform.devices.find((item) => item.id === task.deviceId || item.code === task.deviceCode)
  if (!device) return null
  if (device.taskId === task.id || !device.taskId) {
    device.taskId = ''
    device.status = 'idle'
    device.runStatus = 'idle'
  }
  return device
}

function nodeForStorageLocation(locationId) {
  return ({ lA01: 'N-A01', lA02: 'N-A01', lA03: 'N-A01', lB03: 'N-B-AISLE', lB07: 'N-B07', lC01: 'N-MAINW', lQ01: 'N-RECV', lR01: 'N-RECV', lO01: 'N-OUT', lFG01: 'N-FG01' })[locationId] || 'N-MID'
}

function locationPathLabel(warehouseId, areaId, locationId) {
  return `${warehouseById(warehouseId)?.name || warehouseId} / ${areaById(areaId)?.name || areaId} / ${locationById(locationId)?.code || locationId}`
}

function locationBelongsToWarehouse(warehouseId, areaId, locationId) {
  const area = areaById(areaId)
  const location = locationById(locationId)
  return Boolean(area && location && area.warehouseId === warehouseId && location.areaId === areaId)
}

function deriveTransferScope(fromWarehouseId, fromAreaId, fromLocationId, toWarehouseId, toAreaId, toLocationId) {
  if (!locationBelongsToWarehouse(fromWarehouseId, fromAreaId, fromLocationId) || !locationBelongsToWarehouse(toWarehouseId, toAreaId, toLocationId)) return ''
  if (fromWarehouseId !== toWarehouseId) return 'cross_warehouse'
  if (fromAreaId !== toAreaId) return 'cross_area'
  if (fromLocationId !== toLocationId) return 'same_area'
  return ''
}

export function createSmartDevice(payload = {}, actor = '智能仓管理员') {
  const code = String(payload.code || '').trim().toUpperCase()
  if (code.length < 3) return { ok: false, message: '车辆编码至少 3 位' }
  if (platform.devices.some((device) => device.code.toUpperCase() === code)) return { ok: false, message: `车辆编码 ${code} 已存在` }
  const type = SMART_DEVICE_TYPE_LABELS[payload.type] ? payload.type : 'latent'
  const loadKg = Number(payload.loadKg || 500)
  if (!Number.isFinite(loadKg) || loadKg <= 0) return { ok: false, message: '额定载重必须大于 0' }
  const device = {
    id: code,
    code,
    name: String(payload.name || `${SMART_DEVICE_TYPE_LABELS[type]} ${platform.counters.smartDevice}`).trim(),
    type,
    typeLabel: SMART_DEVICE_TYPE_LABELS[type],
    model: String(payload.model || '标准型').trim(),
    loadKg,
    capabilities: Array.isArray(payload.capabilities) && payload.capabilities.length ? payload.capabilities : ['出库搬运', '合并领料搬运', '入库上架', '同区移位', '跨区转移', '跨仓调拨', '空托回收', '车辆调位'],
    supportsDirect: payload.supportsDirect !== false,
    containerTypes: Array.isArray(payload.containerTypes) && payload.containerTypes.length ? payload.containerTypes : ['标准托盘', '周转箱'],
    enabled: payload.enabled !== false,
    onlineStatus: 'online',
    status: 'idle',
    runStatus: 'idle',
    battery: Math.min(100, Math.max(0, Number(payload.battery ?? 100))),
    position: String(payload.position || '待命区'),
    locationLabel: String(payload.position || '待命区'),
    node: payload.node || 'N-RECV',
    taskId: '',
    source: '手工维护',
    externalId: '',
    syncTime: '刚刚',
  }
  platform.counters.smartDevice++
  platform.devices.push(device)
  addInterfaceLog({ category: '设备同步', direction: '内部', externalSystem: '平台内部', deviceCode: device.code, action: '手工录入设备档案', payload: `${device.code} · ${device.typeLabel} · 载重 ${device.loadKg}kg`, result: '成功', message: '设备已加入智能设备管理', actor })
  addLog(actor, '智能仓管理员', '新增智能设备', `${device.code} · ${device.name} · ${device.typeLabel} · 载重 ${device.loadKg}kg`)
  return { ok: true, device }
}

export function syncSmartDevices(actor = '模拟设备接口') {
  const synced = platform.devices.filter((device) => device.source === '外部同步')
  synced.forEach((device) => {
    device.syncTime = '刚刚'
    if (device.status === 'running' || device.status === 'assigned') device.battery = Math.max(5, Number(device.battery || 0) - 1)
  })
  addInterfaceLog({
    category: '设备同步',
    direction: '回传',
    externalSystem: '模拟设备接口',
    deviceCode: synced.map((device) => device.code).join(','),
    requestId: `SYNC-260907-${String(platform.counters.interfaceLog).padStart(3, '0')}`,
    action: '同步外部设备状态',
    payload: `同步 ${synced.length} 台外部设备的状态、电量与位置`,
    result: '模拟成功',
    message: `已同步 ${synced.length} 台外部设备，手工维护设备不受影响`,
    actor,
    raw: `SIM_SYNC {count:${synced.length}}`,
  })
  addLog(actor, '系统接口', '同步智能设备', `模拟外部接口同步 ${synced.length} 台设备`)
  return { ok: true, count: synced.length }
}

export function assignTaskVehicle(taskId, deviceId, actor = '智能仓管理员') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (!['pending', 'staged', 'queued', 'exception'].includes(task.status)) return { ok: false, message: '当前状态不允许派车或改派' }
  const device = platform.devices.find((item) => item.id === deviceId || item.code === deviceId)
  if (!device || !device.enabled) return { ok: false, message: '请选择已启用的车辆' }
  if (task.status === 'queued' && task.deviceId === device.id) return { ok: false, message: `${device.code} 已是当前执行车辆` }
  if (device.onlineStatus !== 'online' || device.status !== 'idle') return { ok: false, message: `${device.code} 当前不是待命状态` }
  if (!device.capabilities.includes(task.taskType)) return { ok: false, message: `${device.code} 不具备「${task.taskType}」能力` }
  if (task.carrierType === 'direct' && !device.supportsDirect) return { ok: false, message: `${device.code} 不支持直接搬运` }
  if (task.carrierType === 'container') {
    const container = containerById(task.containerId)
    if (container && !device.containerTypes.includes(container.type)) return { ok: false, message: `${device.code} 不支持搬运${container.type}` }
  }
  const previousDevice = task.deviceId ? platform.devices.find((item) => item.id === task.deviceId) : null
  if (previousDevice && previousDevice.id !== device.id) {
    previousDevice.taskId = ''
    previousDevice.status = 'idle'
    previousDevice.runStatus = 'idle'
  }
  task.deviceId = device.id
  task.deviceCode = device.code
  task.device = device.code
  task.executorType = 'device'
  task.executorName = `${device.code} · ${device.name}`
  task.status = 'queued'
  task.stage = task.exceptionId ? `异常后改派 ${device.code}，等待开始` : `已派车 ${device.code}，等待开始`
  task.updatedAt = '刚刚'
  if (task.exceptionId) task.exceptionStatus = '已改派重试'
  task.progress = task.status === 'queued' ? Number(task.progress || 0) : 0
  device.status = 'assigned'
  device.runStatus = 'assigned'
  device.taskId = task.id
  addTaskEvent(task, `派车/改派给 ${device.code}${previousDevice && previousDevice.id !== device.id ? `，原车辆 ${previousDevice.code} 已释放` : ''}`, 'blue')
  addLog(actor, '智能仓管理员', '分配任务车辆', `${task.id} → ${device.code} · ${task.title}`)
  addInterfaceLog({
    category: '任务下发',
    direction: '下发',
    externalSystem: '模拟WCS/RCS',
    taskId: task.id,
    deviceCode: device.code,
    requestId: `REQ-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`,
    action: task.exceptionId ? '异常任务改派' : '派车指令',
    payload: `${task.id} → ${device.code} · ${task.fromLabel || task.from} → ${task.toLabel || task.to} · 优先级 ${SMART_PRIORITY_LABELS[task.priority]}`,
    result: '模拟成功',
    message: '模拟外部系统已接收任务，等待车辆开始执行',
    actor,
    raw: `DISPATCH {task:"${task.id}",device:"${device.code}"}`,
  })
  refreshWorkTasks(actor)
  return { ok: true, task, device }
}

export function batchSetTaskPriority(taskIds = [], priority = 'urgent', actor = '智能仓管理员') {
  if (!SMART_PRIORITY_LABELS[priority]) return { ok: false, message: '优先级无效' }
  const uniqueIds = [...new Set(taskIds)]
  const updated = []
  const skipped = []
  uniqueIds.forEach((taskId) => {
    const task = smartTaskById(taskId)
    if (!task || !['pending', 'queued'].includes(task.status)) {
      skipped.push(taskId)
      return
    }
    task.priority = priority
    task.priorityLabel = SMART_PRIORITY_LABELS[priority]
    addTaskEvent(task, `调度员将优先级调整为${SMART_PRIORITY_LABELS[priority]}`, priority === 'urgent' ? 'red' : 'amber')
    updated.push(task.id)
  })
  if (!updated.length) return { ok: false, message: '所选任务均不在可调整优先级的待分配或待执行状态' }
  addLog(actor, '智能仓管理员', '调整任务优先级', `${updated.length} 项任务调整为${SMART_PRIORITY_LABELS[priority]}：${updated.join('、')}`)
  addInterfaceLog({ category: '调度调整', direction: '内部', externalSystem: '平台内部', taskId: updated.join(','), action: `${SMART_PRIORITY_LABELS[priority] === '普通' ? '恢复普通' : `提为${SMART_PRIORITY_LABELS[priority]}`}`, payload: updated.join('、'), result: '成功', message: `已更新 ${updated.length} 项任务，${skipped.length} 项因状态不符跳过`, actor })
  return { ok: true, updated, skipped }
}

export function startSmartTask(taskId, actor = '智能仓管理员') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (task.status !== 'queued') return { ok: false, message: '只有待执行任务可以开始' }
  const device = platform.devices.find((item) => item.id === task.deviceId)
  if (!device || device.status !== 'assigned') return { ok: false, message: '任务车辆不可用，请重新派车' }
  task.status = 'running'
  task.stage = '执行中 · 前往起点取货'
  task.progress = Math.max(10, Number(task.progress || 0) || 10)
  task.startedAt = '刚刚'
  task.updatedAt = '刚刚'
  device.status = 'running'
  device.runStatus = 'running'
  device.taskId = task.id
  addTaskEvent(task, `${device.code} 接单并开始执行`, 'teal')
  addLog(actor, '智能仓管理员', '开始执行搬运任务', `${task.id} · ${device.code}`)
  addInterfaceLog({ category: '设备回传', direction: '回传', externalSystem: '模拟WCS/RCS', taskId: task.id, deviceCode: device.code, requestId: `RPT-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '车辆接单并开始执行', payload: `${device.code} 已接单，前往 ${task.fromLabel || task.from}`, result: '模拟成功', message: '任务状态更新为执行中', actor: '模拟设备接口', raw: `START {task:"${task.id}",device:"${device.code}"}` })
  return { ok: true, task }
}

function completeSmartTaskInternal(task, mode, actor) {
  if (task.status === 'done' && task.receiptId) {
    const existing = platform.smart.receipts.find((receipt) => receipt.id === task.receiptId)
    return { ok: true, idempotent: true, receipt: existing }
  }
  const lines = taskLinesForPosting(task)
  const receiptId = nextSmartReceiptId()
  let stockEffect = '无库存变化'
  const ledgerIds = []
  const requestId = `ACK-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`

  if (task.stockAction === 'outbound') {
    const plans = []
    for (const line of lines) {
      const qty = Number(line.qty || 0)
      const product = productById(line.productId)
      const order = platform.outboundOrders.find((item) => item.id === (line.sourceOrderId || task.sourceOrderId))
      if (!order || order.status !== '待拣货') return { ok: false, message: `来源出库单 ${line.sourceOrderId || task.sourceOrderId} 当前不在待拣货状态` }
      const orderLine = order.lines.find((item) => (line.sourceLineId && item.id === line.sourceLineId) || item.productId === line.productId)
      if (!orderLine) return { ok: false, message: `${order.id} 缺少 ${product?.name || line.productId} 对应商品行` }
      const remaining = Number(orderLine.requestedQty || 0) - Number(orderLine.pickedQty || 0)
      if (qty <= 0 || qty > remaining) return { ok: false, message: `${product?.name || line.productId} 数量 ${qty} 超出出库单待发数量 ${remaining}` }
      const containerId = line.containerId || task.containerId || ''
      const container = containerId ? containerById(containerId) : null
      if (containerId && (!container || Number(container.qty || 0) < qty)) return { ok: false, message: `容器 ${container?.code || containerId} 绑定数量不足，无法生成成功回执` }
      const rows = platform.inventory.filter((row) => row.productId === line.productId && row.warehouseId === task.fromWarehouseId && row.status === '可用' && row.qty > 0 && (!containerId || row.containerId === containerId))
      const available = rows.reduce((sum, row) => sum + row.qty, 0)
      if (available < qty) return { ok: false, message: `${product?.name || line.productId} 可用库存不足，当前 ${available}，需要 ${qty}` }
      plans.push({ line, qty, product, order, orderLine, container, containerId, rows })
    }
    plans.forEach(({ line, qty, product, order, orderLine, container, containerId, rows }) => {
      let toDeduct = qty
      rows.forEach((row) => {
        if (toDeduct <= 0) return
        const take = Math.min(row.qty, toDeduct)
        row.qty -= take
        row.updatedAt = '刚刚'
        toDeduct -= take
      })
      for (let index = platform.inventory.length - 1; index >= 0; index--) {
        if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
      }
      if (container) {
        container.qty = Math.max(0, Number(container.qty || 0) - qty)
        if (container.qty === 0) {
          container.status = '空闲'
          container.productId = ''
          container.batch = ''
          container.locationId = 'lO01'
        }
      }
      const ledgerId = nextLedgerId()
      ledgerIds.push(ledgerId)
      platform.ledger.unshift({ id: ledgerId, time: '刚刚', type: '智能仓出库', docId: order.id, productId: line.productId, batch: line.batch || '', warehouseId: task.fromWarehouseId, locationId: task.fromLocationId, containerId, qty: -qty, unit: line.unit || product?.unit || '件', operator: actor, note: `任务 ${task.id} 回执 ${receiptId} · ${mode === 'human_confirm' ? '到位人工确认' : '人工完成'} · 来源 ${order.id}${line.sourceLineId ? ` / ${line.sourceLineId}` : ''}` })
      orderLine.pickedQty = Number(orderLine.pickedQty || 0) + qty
      syncOutboundOrder(order)
      order.status = order.lines.every((item) => Number(item.pickedQty || 0) >= Number(item.requestedQty || 0)) ? '已完成' : '待拣货'
      if (order.status === '已完成') {
        order.completedAt = '刚刚'
        order.completedDate = '2026-09-07'
      }
      addTimeline(order, `智能仓任务 ${task.id} 回执 ${receiptId}：${mode === 'human_confirm' ? '人工到位确认' : '人工完成'} ${product?.name || line.productId} ${qty} ${line.unit || ''}，库存过账 -${qty}`, 'success')
    })
    stockEffect = plans.length === 1
      ? `库存 -${plans[0].qty} ${plans[0].line.unit || plans[0].product?.unit || '件'} · 容器 ${plans[0].container?.code || '无'} ${plans[0].container && plans[0].container.status === '空闲' ? '已释放' : '已更新'}`
      : `${plans.length} 行物料完成出库 · ${new Set(plans.map((plan) => plan.order.id)).size} 张来源单据 · ${ledgerIds.length} 条库存流水`
  } else if (task.stockAction === 'transfer') {
    const plans = []
    for (const line of lines) {
      const productId = line.productId || task.productId
      const batch = line.batch || task.batch || ''
      const unit = line.unit || task.cargoUnit || productById(productId)?.unit || '件'
      const qty = Number(line.qty ?? task.cargoQty ?? 0)
      const carrierType = line.carrierType || task.carrierType || 'direct'
      const containerId = line.containerId || task.containerId || ''
      const container = carrierType === 'container' && containerId ? containerById(containerId) : null
      const rows = platform.inventory.filter((row) => row.productId === productId && row.warehouseId === task.fromWarehouseId && row.locationId === task.fromLocationId && row.status === '可用' && row.qty > 0 && (carrierType === 'container' ? row.containerId === containerId : !row.containerId))
      const available = rows.reduce((sum, row) => sum + row.qty, 0)
      if (available < qty) return { ok: false, message: `${productById(productId)?.name || productId} 起点库位可用库存不足，当前 ${available}，需要 ${qty}` }
      if (carrierType === 'container' && (!container || Number(container.qty || 0) < qty)) return { ok: false, message: '来源容器绑定数量不足，无法移位' }
      plans.push({ line, productId, batch, unit, qty, carrierType, containerId, container, rows })
    }
    plans.forEach(({ line, productId, batch, unit, qty, carrierType, containerId, container, rows }) => {
      let remaining = qty
      rows.forEach((row) => {
        if (remaining <= 0) return
        const take = Math.min(row.qty, remaining)
        row.qty -= take
        row.updatedAt = '刚刚'
        remaining -= take
      })
      for (let index = platform.inventory.length - 1; index >= 0; index--) {
        if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
      }
      const targetContainerId = carrierType === 'container' ? containerId : ''
      const existing = platform.inventory.find((row) => row.productId === productId && row.warehouseId === task.toWarehouseId && row.locationId === task.toLocationId && row.batch === batch && row.containerId === targetContainerId && row.status === '可用')
      if (existing) {
        existing.qty += qty
        existing.updatedAt = '刚刚'
      } else {
        platform.inventory.push({ id: `inv${platform.counters.inventory++}`, productId, warehouseId: task.toWarehouseId, areaId: task.toAreaId, locationId: task.toLocationId, containerId: targetContainerId, qty, batch, status: '可用', updatedAt: '刚刚' })
      }
      if (container) container.locationId = task.toLocationId
      const ledgerId = nextLedgerId()
      ledgerIds.push(ledgerId)
      platform.ledger.unshift({ id: ledgerId, time: '刚刚', type: '智能仓调拨', docId: line.sourceOrderId || task.sourceOrderId || task.id, productId, batch, warehouseId: task.toWarehouseId, locationId: task.toLocationId, containerId: targetContainerId, qty, unit, operator: actor, note: `任务 ${task.id} 回执 ${receiptId} · ${task.fromLabel || task.from} → ${task.toLabel || task.to}` })
    })
    const order = platform.transferOrders.find((item) => item.id === task.sourceOrderId)
    if (order) {
      order.status = '已完成'
      order.completedAt = '刚刚'
      order.completedDate = '2026-09-07'
    }
    stockEffect = plans.length === 1
      ? `${task.fromLocationId ? locationById(task.fromLocationId)?.code : task.fromLabel} → ${task.toLocationId ? locationById(task.toLocationId)?.code : task.toLabel} · ${plans[0].qty} ${plans[0].unit}${plans[0].container ? ` · 容器 ${plans[0].container.code} 随货移动` : ' · 直接搬运'}`
      : `${plans.length} 行物料完成移位 · ${ledgerIds.length} 条库存流水`
  }
  task.lines.forEach((line) => {
    line.status = '已执行'
    line.receiptId = receiptId
  })

  task.status = 'done'
  task.progress = 100
  task.stage = '已完成'
  task.receiptId = receiptId
  task.completedAt = '刚刚'
  task.completedBy = actor
  task.completionMode = mode
  task.updatedAt = '刚刚'
  const device = platform.devices.find((item) => item.id === task.deviceId || item.code === task.deviceCode)
  if (device && device.taskId === task.id) {
    device.taskId = ''
    device.status = 'idle'
    device.runStatus = 'idle'
    device.position = task.toLabel || task.to || device.position
    device.locationLabel = device.position
    device.node = task.toNode || device.node
    device.battery = Math.max(5, Number(device.battery || 0) - 2)
  } else if (device) {
    device.taskId = ''
    device.status = 'idle'
    device.runStatus = 'idle'
  }
  addTaskEvent(task, `生成${mode === 'auto_arrival' ? '自动到位' : mode === 'human_confirm' ? '人工确认' : '人工完成'}回执 ${receiptId}：${stockEffect}`, 'green')
  const receipt = {
    id: receiptId,
    taskId: task.id,
    taskNo: task.id,
    sourceOrderId: task.sourceOrderId || '',
    triggerMode: mode,
    result: '成功',
    message: '任务完成并生成回执',
    deviceId: task.deviceId || '',
    deviceCode: task.deviceCode || '',
    executor: task.executorName || task.deviceCode || '人工',
    actor,
    receiptPolicy: task.requiresConfirm ? 'manual' : 'auto',
    productId: lines.length === 1 ? lines[0].productId : '',
    batch: lines.length === 1 ? lines[0].batch || '' : '',
    qty: lines.length === 1 ? (task.stockAction === 'outbound' ? -Number(lines[0].qty || 0) : Number(lines[0].qty || 0)) : null,
    unit: lines.length === 1 ? lines[0].unit || '' : '',
    containerId: lines.length === 1 ? lines[0].containerId || '' : '',
    lines: lines.map((line) => ({ ...line })),
    fromLabel: task.fromLabel || task.from || '',
    toLabel: task.toLabel || task.to || '',
    stockEffect,
    ledgerId: ledgerIds[0] || '',
    ledgerIds,
    requestId,
    summary: `${mode === 'auto_arrival' ? '设备到位自动回执' : mode === 'human_confirm' ? 'PDA人工确认回执' : '人工完成回执'}：${task.id} → ${receiptId}${ledgerIds.length ? ` → ${ledgerIds[0]}${ledgerIds.length > 1 ? ` 等${ledgerIds.length}条流水` : ''}` : ''}`,
    createdAt: '刚刚',
  }
  platform.smart.receipts.unshift(receipt)
  addLog(actor, mode === 'auto_arrival' ? '模拟设备接口' : '智能仓作业员', '生成任务回执', `${receiptId} · ${task.id} · ${stockEffect}`)
  addLog(actor, mode === 'auto_arrival' ? '模拟设备接口' : '智能仓作业员', '完成智能仓任务', `${task.id} · ${task.title} · 完成方式 ${mode}`)
  addInterfaceLog({ category: '回执执行', direction: '回传', externalSystem: mode === 'auto_arrival' ? '模拟WCS/RCS' : '模拟PDA扫码接口', taskId: task.id, deviceCode: task.deviceCode || '', requestId, receiptId, action: receipt.summary, payload: stockEffect, result: '模拟成功', message: `回执 ${receiptId} 已生成，库存/容器/任务已同步`, actor, raw: `RECEIPT {id:"${receiptId}",task:"${task.id}",mode:"${mode}"}` })
  addInterfaceLog({ category: '任务完成', direction: '内部', externalSystem: '平台内部', taskId: task.id, deviceCode: task.deviceCode || '', requestId, receiptId, action: '任务完成', payload: `${task.id} 完成方式 ${mode}`, result: '成功', message: `${task.title} 已完成并关联回执 ${receiptId}`, actor })
  refreshWorkTasks(actor)
  return { ok: true, receipt, task }
}

export function arriveSmartTask(taskId, actor = '模拟设备接口') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (task.status !== 'running') return { ok: false, message: '只有执行中的任务可以到位' }
  const device = platform.devices.find((item) => item.id === task.deviceId)
  task.status = 'arrived'
  task.progress = 100
  task.arrivedAt = '刚刚'
  task.updatedAt = '刚刚'
  task.stage = task.requiresConfirm ? '已到位，等待PDA人工确认' : '已到位，生成自动回执'
  if (device) {
    device.status = 'assigned'
    device.runStatus = 'assigned'
    device.taskId = task.id
    device.position = task.toLabel || task.to || device.position
    device.locationLabel = device.position
    device.node = task.toNode || device.node
  }
  addTaskEvent(task, `${task.deviceCode || '车辆'} 到达终点：${task.toLabel || task.to}`, 'blue')
  addInterfaceLog({ category: '设备回传', direction: '回传', externalSystem: '模拟WCS/RCS', taskId: task.id, deviceCode: task.deviceCode || '', requestId: `RPT-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '到达终点到位回传', payload: `${task.deviceCode} 到达 ${task.toLabel || task.to}`, result: '模拟成功', message: task.requiresConfirm ? '任务进入待人工确认' : '普通任务将自动生成到位回执', actor, raw: `ARRIVED {task:"${task.id}"}` })
  if (task.requiresConfirm) {
    task.status = 'confirming'
    addLog(actor, '系统接口', '任务到位待人工确认', `${task.id} · ${task.deviceCode} · ${task.toLabel || task.to}`)
    refreshWorkTasks(actor)
    return { ok: true, status: 'confirming', task }
  }
  const completed = completeSmartTaskInternal(task, 'auto_arrival', actor)
  if (!completed.ok) return completed
  return { ok: true, status: 'done', task, receipt: completed.receipt }
}

function markTaskException(task, reason, actor, externalSystem = '模拟PDA扫码接口') {
  task.exceptionId = task.exceptionId || `EX-${task.id.slice(2)}-01`
  task.exceptionReason = reason
  task.exceptionStatus = '待接管'
  task.status = 'exception'
  task.stage = `异常挂起 · ${reason}`
  task.updatedAt = '刚刚'
  addTaskEvent(task, `任务异常挂起：${reason}`, 'red')
  addLog(actor, '智能仓作业员', '上报任务异常', `${task.id} · ${task.exceptionId} · ${reason}`)
  addInterfaceLog({ category: '设备回传', direction: '回传', externalSystem, taskId: task.id, deviceCode: task.deviceCode || '', requestId: `EXR-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '任务异常反馈', payload: reason, result: '模拟失败', message: '任务已挂起，等待人工接管', actor, raw: `ERROR {task:"${task.id}",reason:"${reason}"}` })
  refreshWorkTasks(actor)
}

export function confirmSmartTaskArrival(taskId, payload = {}, actor = '陈琪') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (task.status === 'done' && task.receiptId) {
    const receipt = platform.smart.receipts.find((item) => item.id === task.receiptId)
    return { ok: true, idempotent: true, receipt, task }
  }
  if (task.status !== 'confirming') return { ok: false, message: '任务当前不在待人工确认状态' }
  if (task.containerId) {
    const container = containerById(task.containerId)
    const scanned = String(payload.containerCode || '').trim().toUpperCase()
    if (!scanned || scanned !== String(container?.code || '').toUpperCase()) return { ok: false, message: `请先扫描正确的容器码 ${container?.code || ''}` }
  }
  const lines = taskLinesForPosting(task)
  if (lines.length > 1) {
    const countedLines = payload.countedLines || {}
    for (const line of lines) {
      const counted = Number(countedLines[line.id])
      if (!Number.isFinite(counted) || counted < 0) return { ok: false, message: `请填写第 ${line.lineNo || ''} 行 ${productById(line.productId)?.name || line.productId} 的实点数量` }
      if (counted !== Number(line.qty || 0)) {
        const reason = `第 ${line.lineNo || ''} 行 ${productById(line.productId)?.name || line.productId} 实点 ${counted} 与任务数量 ${line.qty} 不符`
        releaseTaskDevice(task)
        markTaskException(task, reason, actor)
        return { ok: false, mismatch: true, message: `确认失败：${reason}，任务已转异常挂起` }
      }
    }
  } else {
    const counted = Number(payload.countedQty ?? payload.countedLines?.[lines[0]?.id])
    if (!Number.isFinite(counted) || counted < 0) return { ok: false, message: '请输入有效的实点数量' }
    const expected = Number(lines[0]?.qty ?? task.cargoQty ?? 0)
    if (counted !== expected) {
      const reason = `实点数量 ${counted} 与任务数量 ${expected} 不符`
      releaseTaskDevice(task)
      markTaskException(task, reason, actor)
      return { ok: false, mismatch: true, message: `确认失败：${reason}，任务已转异常挂起` }
    }
  }
  const result = completeSmartTaskInternal(task, 'human_confirm', actor)
  if (!result.ok) return result
  return { ok: true, receipt: result.receipt, task }
}

export function takeoverSmartException(taskId, actor = '陈琪', resultNote = '') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (task.status !== 'exception') return { ok: false, message: '任务当前不在异常挂起状态' }
  const released = releaseTaskDevice(task)
  task.status = 'manual'
  task.exceptionStatus = '人工处理中'
  task.executorType = 'human'
  task.executorName = `${actor} · 人工处理`
  task.stage = '人工处理中 · 等待现场核实'
  task.updatedAt = '刚刚'
  if (resultNote) task.exceptionResult = resultNote
  addTaskEvent(task, `${actor} 接管异常${released ? `，车辆 ${released.code} 已释放` : ''}${resultNote ? `：${resultNote}` : ''}`, 'amber')
  addLog(actor, '智能仓作业员', '人工接管异常任务', `${task.exceptionId || task.id} · ${task.title}${released ? ` · ${released.code} 已释放` : ''}`)
  addInterfaceLog({ category: '任务调整', direction: '内部', externalSystem: '模拟PDA现场接口', taskId: task.id, deviceCode: released?.code || task.deviceCode || '', action: '异常人工接管', payload: `${task.exceptionReason || '异常'}${resultNote ? ` · ${resultNote}` : ''}`, result: '模拟成功', message: '任务已转人工处理，设备已释放', actor })
  refreshWorkTasks(actor)
  return { ok: true, task }
}

export function manualCompleteSmartTask(taskId, actor = '智能仓管理员') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (task.status !== 'manual') return { ok: false, message: '只有人工处理中的任务可以人工完成' }
  return completeSmartTaskInternal(task, 'manual_complete', actor)
}

export function cancelSmartTask(taskId, reason = '调度取消', actor = '智能仓管理员') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (!ACTIVE_TASK_STATUSES.includes(task.status)) return { ok: false, message: '任务已结束，不能取消' }
  if (Array.isArray(task.mergedFromTaskIds)) {
    task.mergedFromTaskIds.forEach((childId) => {
      const child = smartTaskById(childId)
      if (child && child.status === 'merged') {
        child.status = 'pending'
        child.mergedIntoTaskId = ''
        child.stage = '合并已取消 · 恢复待备货'
        addTaskEvent(child, `父任务 ${task.id} 已取消合并，恢复为待执行`, 'blue')
      }
    })
  }
  const device = releaseTaskDevice(task)
  task.status = 'cancelled'
  task.stage = `已取消 · ${reason}`
  task.cancelReason = reason
  task.cancelledAt = '刚刚'
  task.cancelledBy = actor
  task.updatedAt = '刚刚'
  addTaskEvent(task, `${actor} 取消任务：${reason}${device ? `，车辆 ${device.code} 已释放` : ''}`, 'neutral')
  addLog(actor, '智能仓管理员', '取消搬运任务', `${task.id} · ${reason}`)
  addInterfaceLog({ category: '调度调整', direction: '内部', externalSystem: '平台内部', taskId: task.id, deviceCode: device?.code || '', action: '取消任务', payload: reason, result: '成功', message: '任务已取消并释放执行资源', actor })
  refreshWorkTasks(actor)
  return { ok: true, task }
}

export function transferSmartTask(taskId, target = {}, actor = '陈琪') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (!['queued', 'exception'].includes(task.status)) return { ok: false, message: '只有待执行或异常挂起任务可以转移' }
  if (target.deviceId) {
    const result = assignTaskVehicle(task.id, target.deviceId, actor)
    if (!result.ok) return result
    addTaskEvent(task, `${actor} 将任务转移给 ${result.device.code}`, 'amber')
    return { ok: true, task, target: result.device.code }
  }
  const previous = task.deviceCode || task.device || '未分配'
  releaseTaskDevice(task)
  task.deviceId = ''
  task.deviceCode = ''
  task.device = ''
  task.executorType = 'human'
  task.executorName = target.executorName || '人工搬运'
  task.status = 'manual'
  task.exceptionStatus = task.exceptionId ? '转人工处理' : ''
  task.stage = '任务已转移至人工执行'
  task.updatedAt = '刚刚'
  addTaskEvent(task, `${actor} 将任务从 ${previous} 转移给 ${task.executorName}${target.reason ? `：${target.reason}` : ''}`, 'amber')
  addLog(actor, '智能仓作业员', '转移搬运任务', `${task.id} · ${previous} → ${task.executorName}${target.reason ? ` · ${target.reason}` : ''}`)
  addInterfaceLog({ category: '任务调整', direction: '内部', externalSystem: '模拟PDA现场接口', taskId: task.id, deviceCode: previous, action: '任务转移至人工', payload: `${previous} → ${task.executorName}${target.reason ? ` · ${target.reason}` : ''}`, result: '模拟成功', message: '任务已转人工处理，原车辆已释放', actor })
  refreshWorkTasks(actor)
  return { ok: true, task, target: task.executorName }
}

export function ensureTransportTaskFromInbound(order, options = {}) {
  if (!order) return { ok: false, message: '来源入库单不存在' }
  const existing = platform.tasks.find((task) => task.sourceOrderId === order.id && task.flow === 'transport')
  if (existing) {
    if (existing.status === 'blocked' && order.status === '待上架') {
      existing.status = 'pending'
      existing.stage = '前置完成 · 待备货/组批'
      existing.updatedAt = '刚刚'
      addTaskEvent(existing, '入库收货质检完成，搬运任务由待前置激活为待备货', 'green')
    }
    return { ok: true, idempotent: true, task: existing }
  }
  const actor = options.actor || '智能仓调度'
  const taskId = `T-260907-${String(platform.counters.transportTask++).padStart(3, '0')}`
  const lines = order.lines.map((line) => {
    const product = productById(line.productId)
    const qty = Number(line.passedQty || line.plannedQty || 0)
    return { id: `${taskId}-${line.id || line.lineNo}`, lineNo: line.lineNo || 10, sourceType: '入库订单', sourceOrderId: order.id, sourceLineId: line.id || '', sourceNo: order.sourceNo || '', productId: line.productId, batch: line.batch || `IN-${order.id.slice(-3)}-${line.lineNo || 10}`, qty, unit: product?.unit || '件', carrierType: 'direct', containerId: '', containerCode: '', remark: line.remark || '入库搬运' }
  }).filter((line) => line.qty > 0)
  const ready = order.status === '待上架'
  const task = {
    id: taskId, title: `${productById(lines[0]?.productId)?.name || order.id} 等 ${lines.length} 行 · 入库搬运`, taskType: '入库搬运', taskTypeLabel: '入库搬运', moveScope: 'station', moveScopeLabel: '收货区 → 上架库位',
    sourceType: '入库订单', sourceOrderId: order.id, sourceLineId: lines[0]?.sourceLineId || '', sourceNo: order.sourceNo || '',
    warehouseId: order.warehouseId, productId: '', batch: '', cargoQty: 0, cargoUnit: '', carrierType: 'direct', carrierLabel: '多明细直接搬运', containerId: '', containerCode: '',
    fromWarehouseId: order.warehouseId, fromAreaId: '', fromLocationId: '', fromLabel: `${warehouseById(order.warehouseId)?.name || order.warehouseId} / 收货区 / 入库交接点`, fromNode: 'N-RECV',
    toWarehouseId: order.warehouseId, toAreaId: order.transportDestination?.areaId || '', toLocationId: order.transportDestination?.locationId || '', toLabel: order.transportDestination?.label || order.transportDestination || `${warehouseById(order.warehouseId)?.name || order.warehouseId} / 待上架目标库位`, toNode: order.transportDestination?.node || 'N-A01',
    priority: 'normal', priorityLabel: '普通', status: ready ? 'pending' : 'blocked', stage: ready ? '待备货/组批' : '待前置 · 等待收货质检完成', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'human', executorName: '',
    requiresConfirm: true, confirmPolicy: 'manual', stockAction: 'none', flow: 'transport', route: ['N-RECV', 'N-A01'], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: actor, createdAt: '刚刚', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '刚刚', waitingSince: '刚刚', ageingFlag: false,
    autoCreated: true, releaseTrigger: options.trigger || '入库单发起搬运', note: `${options.trigger || '入库单发起搬运'} · 前置未完成前不可派车`, lines, timeline: [{ time: '刚刚', text: `${options.trigger || '入库单发起搬运'}：生成入库搬运任务，共 ${lines.length} 行`, tone: 'info' }],
  }
  syncSmartTaskLines(task)
  platform.tasks.unshift(task)
  order.transportTaskId = task.id
  addLog(actor, '智能仓管理员', '入库单同步发起搬运', `${task.id} · ${order.id} · ${lines.length} 行 · ${task.status === 'blocked' ? '待前置' : '待备货'}`)
  addInterfaceLog({ category: '任务创建', direction: '内部', externalSystem: '平台内部', taskId: task.id, requestId: `TRQ-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '入库单同步发起搬运', payload: `${order.id} · ${lines.length} 行 · ${task.status}`, result: '成功', message: task.status === 'blocked' ? '任务已创建，等待收货质检前置完成' : '任务进入待备货池', actor })
  return { ok: true, task }
}

export function ensureTransportTaskFromOutbound(order, options = {}) {
  if (!order) return { ok: false, message: '来源出库单不存在' }
  const existing = platform.tasks.find((task) => task.sourceOrderId === order.id && task.flow === 'transport')
  if (existing) return { ok: true, idempotent: true, task: existing }
  const actor = options.actor || '智能仓调度'
  const taskId = `T-260907-${String(platform.counters.transportTask++).padStart(3, '0')}`
  const lines = order.lines.map((line) => {
    const product = productById(line.productId)
    const qty = Math.max(0, Number(line.requestedQty || 0) - Number(line.pickedQty || 0))
    return {
      id: `${taskId}-${line.id || line.lineNo}`,
      lineNo: line.lineNo || 10,
      sourceType: '出库订单',
      sourceOrderId: order.id,
      sourceLineId: line.id || '',
      sourceNo: order.sourceNo || '',
      productId: line.productId,
      batch: line.batch || `AUTO-${order.id.slice(-3)}-${line.lineNo || 10}`,
      qty,
      unit: product?.unit || order.unit || '件',
      carrierType: options.carrierType || 'direct',
      containerId: options.containerId || '',
      containerCode: options.containerCode || '',
      remark: line.remark || options.trigger || '单据发起搬运',
    }
  }).filter((line) => line.qty > 0)
  const task = {
    id: taskId, title: `${productById(lines[0]?.productId)?.name || order.id} 等 ${lines.length} 行 · ${order.type}`, taskType: order.type === '生产领料' ? '合并领料搬运' : '出库搬运', taskTypeLabel: order.type === '生产领料' ? '合并领料搬运' : '出库搬运', moveScope: 'station', moveScopeLabel: '仓库 → 出库交接点',
    sourceType: '出库订单', sourceOrderId: order.id, sourceLineId: lines[0]?.sourceLineId || '', sourceNo: order.sourceNo || '',
    warehouseId: order.warehouseId, productId: '', batch: '', cargoQty: 0, cargoUnit: '', carrierType: 'direct', carrierLabel: '多明细直接搬运', containerId: '', containerCode: '',
    fromWarehouseId: order.warehouseId, fromAreaId: '', fromLocationId: '', fromLabel: `${warehouseById(order.warehouseId)?.name || order.warehouseId} / 备货作业区 / 待备货`, fromNode: 'N-MID',
    toWarehouseId: order.warehouseId, toAreaId: order.transportDestination?.areaId || '', toLocationId: order.transportDestination?.locationId || '', toLabel: order.transportDestination?.label || order.transportDestination || `${warehouseById(order.warehouseId)?.name || order.warehouseId} / 出库复核站`, toNode: order.transportDestination?.node || 'N-OUT',
    priority: options.priority && SMART_PRIORITY_LABELS[options.priority] ? options.priority : 'normal', priorityLabel: SMART_PRIORITY_LABELS[options.priority] || '普通', status: 'pending', stage: '已发起搬运 · 待备货/组批', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'human', executorName: '',
    requiresConfirm: options.requiresConfirm !== false, confirmPolicy: options.requiresConfirm !== false ? 'manual' : 'auto', stockAction: 'outbound', flow: 'transport', route: ['N-MID', 'N-OUT'], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: actor, createdAt: '刚刚', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '刚刚', waitingSince: '刚刚', ageingFlag: false,
    autoCreated: true, releaseTrigger: options.trigger || '单据创建同步发起', note: `${options.trigger || '单据发起搬运'} · 任务已创建，等待备货员PDA扫码绑定容器并确认实物`,
    lines, timeline: [{ time: '刚刚', text: `${options.trigger || '单据发起搬运'}：由 ${order.id} 同步生成搬运任务，共 ${lines.length} 行`, tone: 'info' }],
  }
  syncSmartTaskLines(task)
  platform.tasks.unshift(task)
  order.transportTaskId = task.id
  addLog(actor, '智能仓管理员', '单据同步发起搬运', `${task.id} · ${order.id} · ${lines.length} 行`)
  addInterfaceLog({ category: '任务创建', direction: '内部', externalSystem: '平台内部', taskId: task.id, requestId: `TRQ-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: options.trigger || '单据同步发起搬运', payload: `${order.id} · ${lines.length} 行 · 待备货`, result: '成功', message: '任务已进入搬运任务池，尚未绑定容器或确认实物', actor, raw: `AUTO_TASK ${task.id} from ${order.id}` })
  refreshWorkTasks(actor)
  return { ok: true, task }
}

export function startTransportStaging(taskId, actor = '陈琪') {
  const task = smartTaskById(taskId)
  if (!task) return { ok: false, message: '任务不存在' }
  if (!['pending', 'staging'].includes(task.status)) return { ok: false, message: '当前状态不能领任务备货' }
  task.status = 'staging'
  task.stage = '备货中 · PDA扫描货物与容器'
  task.executorType = 'human'
  task.executorName = actor
  task.updatedAt = '刚刚'
  addTaskEvent(task, `${actor} 领取任务开始备货`, 'teal')
  addInterfaceLog({ category: '任务调整', direction: '内部', externalSystem: '模拟PDA现场接口', taskId: task.id, action: '领取搬运任务', payload: `${task.lineCount} 行物料待备货`, result: '模拟成功', message: '任务进入备货中，等待扫描库位、货物和容器', actor })
  return { ok: true, task }
}

export function stageTransportTaskLine(taskId, lineId, payload = {}, actor = '陈琪') {
  const task = smartTaskById(taskId)
  if (!task || task.status !== 'staging') return { ok: false, message: '请先领取任务进入备货中' }
  const line = task.lines?.find((item) => item.id === lineId)
  if (!line) return { ok: false, message: '任务明细不存在' }
  const qty = Number(payload.qty ?? line.qty)
  if (!Number.isFinite(qty) || qty <= 0 || qty > Number(line.qty || 0)) return { ok: false, message: '实备数量无效或超过计划数量' }
  const locationScanned = String(payload.locationCode || '').trim()
  const expectedLocation = line.fromLocationId || task.fromLocationId
  if (expectedLocation && locationScanned && locationScanned !== locationById(expectedLocation)?.code) return { ok: false, message: `起点库位应为 ${locationById(expectedLocation)?.code}`, warning: true }
  const carrierType = payload.containerCode ? 'container' : 'direct'
  let container = null
  if (carrierType === 'container') {
    const code = String(payload.containerCode).trim().toUpperCase()
    container = platform.containers.find((item) => item.code.toUpperCase() === code)
    if (!container) return { ok: false, message: '容器不存在' }
    if (container.status === '占用' && (container.productId !== line.productId || container.batch !== line.batch)) return { ok: false, message: `容器 ${container.code} 已绑定其他物料，不能混装` }
    if (container.status === '空闲') {
      container.status = '占用'
      container.productId = line.productId
      container.qty = qty
      container.batch = line.batch
      container.locationId = task.fromLocationId || container.locationId
    } else if (Number(container.qty || 0) < qty) {
      container.qty = qty
    }
    line.containerId = container.id
    line.containerCode = container.code
  } else {
    line.containerId = ''
    line.containerCode = ''
  }
  line.carrierType = carrierType
  line.stagedQty = qty
  line.stagedBy = actor
  line.stagedAt = '刚刚'
  line.locationId = task.fromLocationId || ''
  task.updatedAt = '刚刚'
  const done = task.lines.every((item) => Number(item.stagedQty || 0) >= Number(item.qty || 0))
  task.stage = done ? '备货完成 · 等待派车' : `备货中 · 已完成 ${task.lines.filter((item) => item.stagedQty >= item.qty).length}/${task.lines.length} 行`
  if (done) task.status = 'staged'
  addLog(actor, '智能仓作业员', 'PDA备货扫描绑定', `${task.id} · ${line.sourceOrderId} · ${productById(line.productId)?.name} × ${qty} · ${container ? `容器 ${container.code}` : '直接搬运'}`)
  addInterfaceLog({ category: '备货扫描', direction: '内部', externalSystem: '模拟PDA扫码接口', taskId: task.id, action: container ? '扫描货物/库位并绑定容器' : '扫描货物/库位确认直接搬运', payload: `${line.sourceOrderId} · ${productById(line.productId)?.name} × ${qty} · ${container?.code || '直接搬运'}`, result: '模拟成功', message: done ? '全部明细已备妥，任务转为待派车' : '明细行备货已确认', actor })
  return { ok: true, task, line, container, done }
}

export function scanStageTransportBarcode(taskId, codeInput, payload = {}, actor = '陈琪') {
  const task = smartTaskById(taskId)
  if (!task || task.status !== 'staging') return { ok: false, message: '请先领取任务进入备货中' }
  const raw = String(codeInput || '').trim()
  if (!raw) return { ok: false, message: '请扫描货物条码或物料编码' }
  const upper = raw.toUpperCase()
  const barcode = platform.barcodeRecords.find((item) => String(item.code).toUpperCase() === upper && item.status === '有效')
  const product = platform.products.find((item) => String(item.code).toUpperCase() === upper)
  let productId = barcode?.productId || product?.id || ''
  let batch = barcode?.batch || ''
  let sourceOrderId = barcode?.orderId || ''
  if (!productId) return { ok: false, message: `无法识别条码 ${raw}` }
  let candidates = task.lines.filter((line) => line.productId === productId && Number(line.stagedQty || 0) < Number(line.qty || 0))
  if (batch) candidates = candidates.filter((line) => !line.batch || line.batch === batch)
  if (sourceOrderId) candidates = candidates.filter((line) => line.sourceOrderId === sourceOrderId)
  if (!candidates.length) {
    const exists = task.lines.some((line) => line.productId === productId)
    return { ok: false, message: exists ? `${productById(productId)?.name || raw} 已备齐或与本次扫描的批次/来源不一致` : `扫描物料 ${raw} 不在当前任务明细中` }
  }
  if (candidates.length > 1 && !barcode) return { ok: false, message: `${productById(productId)?.name} 在多个来源明细中存在，请扫描带来源单据的单件条码` }
  const line = candidates[0]
  const remaining = Number(line.qty || 0) - Number(line.stagedQty || 0)
  // Barcode scans confirm one handling unit; material-code entry confirms the full remaining line quantity.
  const increment = barcode ? Math.min(1, remaining) : remaining
  if (!Number.isFinite(increment) || increment <= 0) return { ok: false, message: '实点数量必须大于 0 且不能超过待备数量' }
  if (increment <= 0) return { ok: false, message: '该明细已备齐' }
  const locationCode = String(payload.locationCode || '').trim()
  const expectedLocation = line.fromLocationId || task.fromLocationId
  if (expectedLocation && locationCode && locationCode !== locationById(expectedLocation)?.code) return { ok: false, message: `起点库位应为 ${locationById(expectedLocation)?.code}`, warning: true }
  const containerCode = String(payload.containerCode || '').trim().toUpperCase()
  let container = containerCode ? platform.containers.find((item) => item.code.toUpperCase() === containerCode) : null
  if (containerCode && !container) return { ok: false, message: `容器 ${containerCode} 不存在` }
  if (container) {
    if (container.status === '占用' && (container.productId !== line.productId || (container.batch && line.batch && container.batch !== line.batch))) return { ok: false, message: `容器 ${container.code} 已绑定其他物料或批次` }
    if (container.status === '空闲') {
      container.status = '占用'
      container.productId = line.productId
      container.batch = line.batch
      container.qty = 0
      container.locationId = task.fromLocationId || container.locationId
      line.containerId = container.id
      line.containerCode = container.code
      line.carrierType = 'container'
    }
    if (line.containerId && line.containerId !== container.id) return { ok: false, message: `该明细已绑定容器 ${line.containerCode}，不能重复绑定 ${container.code}` }
    if (!line.containerId) {
      line.containerId = container.id
      line.containerCode = container.code
      line.carrierType = 'container'
    }
    container.qty = Number(container.qty || 0) + increment
  } else {
    line.carrierType = 'direct'
    line.containerId = ''
    line.containerCode = ''
  }
  line.stagedQty = Number(line.stagedQty || 0) + increment
  line.stagedBy = actor
  line.stagedAt = '刚刚'
  line.locationId = task.fromLocationId || ''
  task.updatedAt = '刚刚'
  const done = task.lines.every((item) => Number(item.stagedQty || 0) >= Number(item.qty || 0))
  task.stage = done ? '备货完成 · 等待派车' : `备货中 · 已完成 ${task.lines.filter((item) => Number(item.stagedQty || 0) >= Number(item.qty || 0)).length}/${task.lines.length} 行`
  if (done) task.status = 'staged'
  addLog(actor, '智能仓作业员', 'PDA连续扫码备货', `${task.id} · 扫描 ${raw} → ${line.sourceOrderId} / ${productById(line.productId)?.name} · 累计 ${line.stagedQty}/${line.qty}${container ? ` · ${container.code}` : ' · 直接搬运'}`)
  addInterfaceLog({ category: '备货扫描', direction: '内部', externalSystem: '模拟PDA扫码接口', taskId: task.id, action: '条码自动匹配明细并累计', payload: `${raw} → ${line.id} · ${line.stagedQty}/${line.qty}${container ? ` · ${container.code}` : ''}`, result: '模拟成功', message: done ? '全部明细已备妥' : '自动定位明细并累计数量', actor })
  return { ok: true, task, line, product: productById(line.productId), increment, stagedQty: line.stagedQty, done, container }
}

export function mergePendingTransportTasks(taskIds = [], payload = {}, actor = '智能仓管理员') {
  const uniqueIds = [...new Set(taskIds)]
  const children = uniqueIds.map((id) => smartTaskById(id)).filter(Boolean)
  if (!children.length) return { ok: false, message: '没有可合并的搬运任务' }
  if (children.some((task) => task.status !== 'pending')) return { ok: false, message: '只有待备货的未执行任务可以合并' }
  const taskId = `T-260907-${String(platform.counters.transportTask++).padStart(3, '0')}`
  const lines = children.flatMap((task) => task.lines.map((line) => ({ ...line, id: `${taskId}-${line.id}`, parentTaskId: task.id })))
  const parent = {
    id: taskId, title: payload.title || `${children.length}个任务 · ${lines.length}行物料合并搬运`, taskType: '合并搬运', taskTypeLabel: '合并搬运', moveScope: 'cross_area', moveScopeLabel: SMART_SCOPE_LABELS.cross_area,
    sourceType: '合并搬运任务', sourceOrderId: `${children.length}个来源任务`, sourceLineId: '', sourceNo: `${new Set(lines.map((line) => line.sourceOrderId)).size}张单据`,
    warehouseId: payload.fromWarehouseId || children[0].warehouseId, productId: '', batch: '', cargoQty: 0, cargoUnit: '', carrierType: 'direct', carrierLabel: '多明细直接搬运', containerId: '', containerCode: '',
    fromWarehouseId: payload.fromWarehouseId || children[0].fromWarehouseId, fromAreaId: payload.fromAreaId || children[0].fromAreaId, fromLocationId: payload.fromLocationId || children[0].fromLocationId, fromLabel: payload.fromLabel || children[0].fromLabel || '统一起点', fromNode: children[0].fromNode || 'N-MID',
    toWarehouseId: payload.toWarehouseId || children[0].toWarehouseId, toAreaId: payload.toAreaId || children[0].toAreaId, toLocationId: payload.toLocationId || children[0].toLocationId, toLabel: payload.toLabel || children[0].toLabel || '统一终点', toNode: children[0].toNode || 'N-OUT',
    priority: payload.priority && SMART_PRIORITY_LABELS[payload.priority] ? payload.priority : 'normal', priorityLabel: SMART_PRIORITY_LABELS[payload.priority] || '普通', status: 'pending', stage: '已合并 · 待备货', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'human', executorName: '',
    requiresConfirm: true, confirmPolicy: 'manual', stockAction: children.every((task) => task.stockAction === 'outbound') ? 'outbound' : children[0].stockAction, flow: 'transport', route: [children[0].fromNode || 'N-MID', children[0].toNode || 'N-OUT'], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: actor, createdAt: '刚刚', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '刚刚', waitingSince: '刚刚', ageingFlag: false,
    mergedFromTaskIds: children.map((task) => task.id), note: `合并 ${children.length} 个待执行任务，共 ${lines.length} 行物料；实际容器和装载由PDA备货员决定`, lines, timeline: [{ time: '刚刚', text: `${actor} 合并 ${children.length} 个任务为父任务 ${taskId}`, tone: 'info' }],
  }
  children.forEach((child) => {
    child.status = 'merged'
    child.mergedIntoTaskId = taskId
    child.stage = `已合并至 ${taskId}`
    child.updatedAt = '刚刚'
    addTaskEvent(child, `已并入合并任务 ${taskId}，不可重复派车`, 'neutral')
  })
  syncSmartTaskLines(parent)
  platform.tasks.unshift(parent)
  addLog(actor, '智能仓管理员', '合并待执行搬运任务', `${children.map((task) => task.id).join('、')} → ${parent.id} · ${lines.length}行`)
  addInterfaceLog({ category: '任务调整', direction: '内部', externalSystem: '平台内部', taskId: parent.id, action: '合并待执行任务', payload: `${children.map((task) => task.id).join('、')} → ${parent.id}`, result: '成功', message: `${children.length}个子任务合并为一个父任务，原任务保留为已合并`, actor })
  return { ok: true, task: parent, children }
}

export function mergeInboundOrdersForTransport(orderIds = [], payload = {}, actor = '智能仓管理员') {
  const orders = [...new Set(orderIds)].map((id) => platform.inboundOrders.find((order) => order.id === id)).filter(Boolean)
  if (!orders.length) return { ok: false, message: '请选择入库订单' }
  if (orders.some((order) => order.status !== '待上架')) return { ok: false, message: '只有收货质检完成并进入待上架的入库单可以合并发起搬运' }
  const ensured = orders.map((order) => ensureTransportTaskFromInbound(order, { trigger: '入库查询页合并发起搬运', actor }))
  if (ensured.some((item) => !item.ok)) return ensured.find((item) => !item.ok)
  const merged = mergePendingTransportTasks(ensured.map((item) => item.task.id), payload, actor)
  if (!merged.ok) return merged
  return { ok: true, task: merged.task, children: merged.children, sourceOrderIds: orders.map((order) => order.id) }
}

export function createTransferTask(payload = {}, actor = '智能仓管理员') {
  const fromWarehouseId = payload.fromWarehouseId
  const fromAreaId = payload.fromAreaId
  const fromLocationId = payload.fromLocationId
  const toWarehouseId = payload.toWarehouseId
  const toAreaId = payload.toAreaId
  const toLocationId = payload.toLocationId
  const scope = deriveTransferScope(fromWarehouseId, fromAreaId, fromLocationId, toWarehouseId, toAreaId, toLocationId)
  if (!scope) return { ok: false, message: '请选择有效且不同的起点和终点库位，起终点不能完全相同' }
  const carrierType = payload.carrierType === 'container' ? 'container' : 'direct'
  let product = null
  let batch = ''
  let qty = Number(payload.cargoQty || 0)
  let container = null
  if (carrierType === 'container') {
    container = containerById(payload.containerId)
    if (!container || container.status !== '占用' || !container.productId || Number(container.qty || 0) <= 0) return { ok: false, message: '请选择已绑定货物的占用容器' }
    if (container.locationId !== fromLocationId) return { ok: false, message: `容器 ${container.code} 当前位于 ${locationById(container.locationId)?.code || container.locationId}，与起点不一致` }
    if (platform.tasks.some((task) => task.containerId === container.id && ACTIVE_TASK_STATUSES.includes(task.status))) return { ok: false, message: `容器 ${container.code} 已被其他未完成任务占用，不能重复创建搬运任务` }
    product = productById(container.productId)
    batch = container.batch
    qty = Number(container.qty)
  } else {
    product = productById(payload.productId)
    qty = Number(payload.cargoQty)
    batch = String(payload.batch || '').trim()
    if (!product || !Number.isFinite(qty) || qty <= 0) return { ok: false, message: '请选择商品并填写大于 0 的数量' }
    if (!batch) return { ok: false, message: '直接搬运必须填写批次' }
  }
  if (!product) return { ok: false, message: '任务缺少有效商品' }
  const priority = SMART_PRIORITY_LABELS[payload.priority] ? payload.priority : 'normal'
  const taskId = `T-260907-${String(platform.counters.transportTask++).padStart(3, '0')}`
  const fromNode = nodeForStorageLocation(fromLocationId)
  const toNode = nodeForStorageLocation(toLocationId)
  const typeLabel = ({ cross_warehouse: '跨仓调拨', cross_area: '跨区转移', same_area: '同区移位' })[scope]
  const task = {
    id: taskId, title: `${product.name} · ${typeLabel}`, taskType: typeLabel, taskTypeLabel: typeLabel, moveScope: scope, moveScopeLabel: SMART_SCOPE_LABELS[scope],
    sourceType: '手工转移任务', sourceOrderId: `TR-${taskId.slice(2)}`, sourceLineId: '', sourceNo: '',
    warehouseId: fromWarehouseId, productId: product.id, batch, cargoQty: qty, cargoUnit: product.unit || '件', carrierType, carrierLabel: carrierType === 'container' ? '容器搬运' : '直接搬运', containerId: container?.id || '', containerCode: container?.code || '',
    fromWarehouseId, fromAreaId, fromLocationId, fromLabel: locationPathLabel(fromWarehouseId, fromAreaId, fromLocationId), fromNode,
    toWarehouseId, toAreaId, toLocationId, toLabel: locationPathLabel(toWarehouseId, toAreaId, toLocationId), toNode,
    priority, priorityLabel: SMART_PRIORITY_LABELS[priority], status: 'pending', stage: '待分配车辆', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'device', executorName: '',
    requiresConfirm: Boolean(payload.requiresConfirm), confirmPolicy: payload.requiresConfirm ? 'manual' : 'auto', stockAction: 'transfer', flow: 'transport', route: [fromNode, toNode], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: actor, createdAt: '刚刚', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '刚刚', waitingSince: '刚刚', ageingFlag: false,
    note: `${SMART_SCOPE_LABELS[scope]} · ${carrierType === 'container' ? `整容器 ${container.code}` : '直接搬运货物'} · ${payload.requiresConfirm ? '到位后需人工确认' : '到位自动回执'}`,
    timeline: [{ time: '刚刚', text: `${actor} 创建${typeLabel}任务`, tone: 'info' }],
  }
  platform.tasks.unshift(task)
  addLog(actor, '智能仓管理员', '新建转移任务', `${task.id} · ${SMART_SCOPE_LABELS[scope]} · ${task.title} · ${qty}${task.cargoUnit}`)
  addInterfaceLog({ category: '任务创建', direction: '内部', externalSystem: '平台内部', taskId: task.id, requestId: `TRQ-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '手工创建转移任务', payload: `${task.fromLabel} → ${task.toLabel} · ${product.name} × ${qty}${task.cargoUnit} · ${task.carrierLabel}`, result: '成功', message: '任务已进入待分配队列', actor, raw: `CREATE ${task.id}` })
  refreshWorkTasks(actor)
  return { ok: true, task }
}

export function createMergedTransportTask(payload = {}, actor = '智能仓管理员') {
  const sourceIds = [...new Set(payload.sourceOrderIds || [])]
  if (!sourceIds.length) return { ok: false, message: '请至少选择一张来源单据' }
  const orders = sourceIds.map((id) => platform.outboundOrders.find((order) => order.id === id)).filter(Boolean)
  if (!orders.length) return { ok: false, message: '所选来源单据不存在' }
  const ensured = orders.map((order) => ensureTransportTaskFromOutbound(order, { trigger: '查询页合并发起搬运', actor, priority: payload.priority }))
  if (ensured.some((item) => !item.ok)) return ensured.find((item) => !item.ok)
  const merged = mergePendingTransportTasks(ensured.map((item) => item.task.id), payload, actor)
  if (!merged.ok) return merged
  return { ok: true, task: merged.task, children: merged.children, sourceOrderIds: sourceIds }
  /*
  const fromWarehouseId = payload.fromWarehouseId || 'wh1'
  const fromAreaId = payload.fromAreaId || 'arC'
  const fromLocationId = payload.fromLocationId || 'lC01'
  const toWarehouseId = payload.toWarehouseId || 'wh1'
  const toAreaId = payload.toAreaId || 'arB'
  const toLocationId = payload.toLocationId || 'lB03'
  if (!locationBelongsToWarehouse(fromWarehouseId, fromAreaId, fromLocationId) || !locationBelongsToWarehouse(toWarehouseId, toAreaId, toLocationId)) return { ok: false, message: '合并任务起终点库位无效' }
  const lines = orders.flatMap((order) =>
    order.lines.map((line) => {
      const product = productById(line.productId)
      const remaining = Math.max(0, Number(line.requestedQty || 0) - Number(line.pickedQty || 0))
      return {
        id: `${order.id}-${line.id}`,
        lineNo: line.lineNo,
        sourceType: '出库订单',
        sourceOrderId: order.id,
        sourceLineId: line.id,
        sourceNo: order.sourceNo,
        productId: line.productId,
        batch: line.batch || `MIX-${order.id.slice(-3)}-${line.lineNo || ''}`,
        qty: remaining,
        unit: product?.unit || '件',
        carrierType: 'direct',
        containerId: '',
        containerCode: '',
        remark: '合并单据搬运明细',
      }
    }).filter((line) => line.qty > 0),
  )
  if (!lines.length) return { ok: false, message: '所选单据没有可搬运的剩余明细' }
  const priority = SMART_PRIORITY_LABELS[payload.priority] ? payload.priority : 'normal'
  const taskId = `T-260907-${String(platform.counters.transportTask++).padStart(3, '0')}`
  const fromNode = nodeForStorageLocation(fromLocationId)
  const toNode = nodeForStorageLocation(toLocationId)
  const task = {
    id: taskId, title: payload.title || `${orders.length}张单据 · ${lines.length}行物料合并搬运`, taskType: '合并领料搬运', taskTypeLabel: '合并领料搬运', moveScope: 'cross_area', moveScopeLabel: SMART_SCOPE_LABELS.cross_area,
    sourceType: '合并来源单据', sourceOrderId: `${orders[0].id} 等${orders.length}张`, sourceLineId: '', sourceNo: `${orders.length}张单据合并`,
    warehouseId: fromWarehouseId, productId: '', batch: '', cargoQty: 0, cargoUnit: '', carrierType: 'direct', carrierLabel: '多明细直接搬运', containerId: '', containerCode: '',
    fromWarehouseId, fromAreaId, fromLocationId, fromLabel: locationPathLabel(fromWarehouseId, fromAreaId, fromLocationId), fromNode,
    toWarehouseId, toAreaId, toLocationId, toLabel: locationPathLabel(toWarehouseId, toAreaId, toLocationId), toNode,
    priority, priorityLabel: SMART_PRIORITY_LABELS[priority], status: 'pending', stage: '待分配车辆', progress: 0, deviceId: '', deviceCode: '', device: '', executorType: 'device', executorName: '',
    requiresConfirm: payload.requiresConfirm !== false, confirmPolicy: payload.requiresConfirm !== false ? 'manual' : 'auto', stockAction: 'outbound', flow: 'transport', route: [fromNode, toNode], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: actor, createdAt: '刚刚', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '刚刚', waitingSince: '刚刚', ageingFlag: false,
    note: `${orders.length}张来源单据合并为一个车辆任务，共${lines.length}行物料`,
    lines,
    timeline: [{ time: '刚刚', text: `${actor} 合并 ${orders.length} 张单据、${lines.length} 行物料创建任务`, tone: 'info' }],
  }
  syncSmartTaskLines(task)
  platform.tasks.unshift(task)
  addLog(actor, '智能仓管理员', '合并来源单据创建任务', `${task.id} · ${orders.length}张单据 · ${lines.length}行物料`)
  addInterfaceLog({ category: '任务创建', direction: '内部', externalSystem: '平台内部', taskId: task.id, requestId: `TRQ-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '合并多张来源单据创建车辆任务', payload: `${orders.map((order) => order.id).join('、')} · ${orders.length}张单据 · ${lines.length}行物料 · 1辆车`, result: '成功', message: '多张来源单据已合并为一个任务头，等待派车', actor, raw: `MERGE ${task.id} {orders:${orders.length},lines:${lines.length}}` })
  refreshWorkTasks(actor)
  return { ok: true, task }
  */
}

export function createPointToPointTask(payload = {}, actor = '陈琪') {
  const device = platform.devices.find((item) => item.id === payload.deviceId || item.code === payload.deviceId)
  if (!device || !device.enabled) return { ok: false, message: '请选择已启用的车辆' }
  if (device.status !== 'idle') return { ok: false, message: `${device.code} 当前不是待命状态，不能下达调位任务` }
  const from = smartNode(payload.fromNode)
  const to = smartNode(payload.toNode)
  if (!from || !to) return { ok: false, message: '请选择有效的起点和终点' }
  if (payload.fromNode === payload.toNode) return { ok: false, message: '调位起点和终点不能相同' }
  const taskId = `T-260907-${String(platform.counters.transportTask++).padStart(3, '0')}`
  const task = {
    id: taskId, title: `${device.code} · 车辆调位`, taskType: '车辆调位', taskTypeLabel: '车辆调位', moveScope: 'none', moveScopeLabel: '点对点车辆调位',
    sourceType: 'PDA点对点下达', sourceOrderId: '', sourceLineId: '', sourceNo: '',
    warehouseId: '', productId: '', batch: '', cargoQty: 0, cargoUnit: '', carrierType: 'vehicle', carrierLabel: '空车调位', containerId: '', containerCode: '',
    fromWarehouseId: '', fromAreaId: '', fromLocationId: '', fromLabel: from.label, fromNode: payload.fromNode,
    toWarehouseId: '', toAreaId: '', toLocationId: '', toLabel: to.label, toNode: payload.toNode,
    priority: 'normal', priorityLabel: '普通', status: 'queued', stage: `已下达 ${device.code}，等待开始`, progress: 0, deviceId: device.id, deviceCode: device.code, device: device.code, executorType: 'device', executorName: `${device.code} · ${device.name}`,
    requiresConfirm: false, confirmPolicy: 'auto', stockAction: 'none', flow: 'transport', route: [payload.fromNode, payload.toNode], routeIndex: 0,
    exceptionId: '', exceptionReason: '', exceptionStatus: '', receiptId: '', createdBy: actor, createdAt: '刚刚', startedAt: '', arrivedAt: '', completedAt: '', completedBy: '', completionMode: '', updatedAt: '刚刚', waitingSince: '刚刚', ageingFlag: false,
    note: `${actor} PDA点对点下达，无关联单据${payload.reason ? ` · ${payload.reason}` : ''}`,
    timeline: [{ time: '刚刚', text: `${actor} 点对点下达车辆调位：${from.label} → ${to.label}`, tone: 'info' }, { time: '刚刚', text: `已下发 ${device.code}，等待开始`, tone: 'blue' }],
  }
  platform.tasks.unshift(task)
  device.status = 'assigned'
  device.runStatus = 'assigned'
  device.taskId = task.id
  addLog(actor, '智能仓作业员', 'PDA点对点下达车辆调位', `${task.id} · ${device.code} · ${from.label} → ${to.label}`)
  addInterfaceLog({ category: '任务创建', direction: '内部', externalSystem: '模拟PDA现场接口', taskId: task.id, deviceCode: device.code, requestId: `PT-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: 'PDA点对点创建任务', payload: `${device.code} · ${from.label} → ${to.label} · 无关联单据`, result: '模拟成功', message: '调位任务已进入任务管理并分配车辆', actor })
  addInterfaceLog({ category: '任务下发', direction: '下发', externalSystem: '模拟WCS/RCS', taskId: task.id, deviceCode: device.code, requestId: `REQ-${task.id.slice(-3)}-${String(platform.counters.interfaceLog).padStart(3, '0')}`, action: '车辆调位指令', payload: `${device.code} ${from.label} → ${to.label}`, result: '模拟成功', message: '模拟外部系统已接收调位任务', actor, raw: `MOVE {task:"${task.id}",device:"${device.code}"}` })
  return { ok: true, task, device }
}

export function bindContainer(payload = {}, actor = '陈琪') {
  const rawCode = String(payload.containerCode || '').trim().toUpperCase()
  const container = platform.containers.find((item) => item.code.toUpperCase() === rawCode || item.id === payload.containerId)
  if (!container) return { ok: false, message: '容器不存在' }
  if (container.status !== '空闲') return { ok: false, message: `容器 ${container.code} 当前已绑定 ${productById(container.productId)?.name || '货物'}，请先解绑` }
  const product = productById(payload.productId)
  const qty = Number(payload.qty)
  const locationId = payload.locationId
  const location = locationById(locationId)
  const area = location ? areaById(location.areaId) : null
  if (!product || !Number.isFinite(qty) || qty <= 0) return { ok: false, message: '请选择商品并填写大于 0 的绑定数量' }
  if (!location || !area) return { ok: false, message: '请选择货物当前所在库位' }
  const requestedBatch = String(payload.batch || '').trim()
  let rows = platform.inventory.filter((row) => row.productId === product.id && row.locationId === locationId && row.status === '可用' && row.qty > 0 && !row.containerId)
  const batch = requestedBatch || rows[0]?.batch || ''
  rows = rows.filter((row) => row.batch === batch)
  const available = rows.reduce((sum, row) => sum + row.qty, 0)
  if (available < qty) return { ok: false, message: `${location.code} 的散货可用库存不足，当前 ${available}，需要 ${qty}` }
  let remaining = qty
  rows.forEach((row) => {
    if (remaining <= 0) return
    const take = Math.min(row.qty, remaining)
    row.qty -= take
    row.updatedAt = '刚刚'
    remaining -= take
  })
  for (let index = platform.inventory.length - 1; index >= 0; index--) {
    if (platform.inventory[index].qty === 0) platform.inventory.splice(index, 1)
  }
  const bound = platform.inventory.find((row) => row.productId === product.id && row.warehouseId === area.warehouseId && row.locationId === locationId && row.batch === batch && row.containerId === container.id)
  if (bound) {
    bound.qty += qty
    bound.updatedAt = '刚刚'
  } else {
    platform.inventory.push({ id: `inv${platform.counters.inventory++}`, productId: product.id, warehouseId: area.warehouseId, areaId: area.id, locationId, containerId: container.id, qty, batch, status: '可用', updatedAt: '刚刚' })
  }
  container.status = '占用'
  container.productId = product.id
  container.qty = qty
  container.batch = batch
  container.locationId = locationId
  addLog(actor, '智能仓作业员', 'PDA绑定容器', `${container.code} ← ${product.name} × ${qty}${product.unit} · 批次 ${batch} · ${location.code}`)
  addInterfaceLog({ category: '容器绑定', direction: '内部', externalSystem: '模拟PDA扫码接口', action: '容器绑定货物', payload: `${container.code} · ${product.name} × ${qty}${product.unit} · ${location.code}`, result: '模拟成功', message: '容器绑定关系与库存已同步', actor })
  return { ok: true, container, product, qty, batch, location }
}

export function unbindContainer(payload = {}, actor = '陈琪') {
  const rawCode = String(payload.containerCode || '').trim().toUpperCase()
  const container = platform.containers.find((item) => item.code.toUpperCase() === rawCode || item.id === payload.containerId)
  if (!container) return { ok: false, message: '容器不存在' }
  if (container.status !== '占用') return { ok: false, message: `容器 ${container.code} 当前未绑定货物` }
  const activeTask = platform.tasks.find((task) => task.containerId === container.id && ACTIVE_TASK_STATUSES.includes(task.status))
  if (activeTask) return { ok: false, message: `容器 ${container.code} 正被未完成任务 ${activeTask.id} 使用，请先完成或转移任务` }
  const boundRows = platform.inventory.filter((row) => row.containerId === container.id && row.qty > 0)
  for (const bound of boundRows) {
    const loose = platform.inventory.find((row) => row !== bound && row.productId === bound.productId && row.warehouseId === bound.warehouseId && row.locationId === bound.locationId && row.batch === bound.batch && !row.containerId && row.status === bound.status)
    if (loose) {
      loose.qty += bound.qty
      loose.updatedAt = '刚刚'
    } else {
      platform.inventory.push({ ...bound, id: `inv${platform.counters.inventory++}`, containerId: '', updatedAt: '刚刚' })
    }
  }
  for (let index = platform.inventory.length - 1; index >= 0; index--) {
    if (platform.inventory[index].containerId === container.id) platform.inventory.splice(index, 1)
  }
  const previousProduct = productById(container.productId)
  const previousQty = Number(container.qty || 0)
  container.status = '空闲'
  container.productId = ''
  container.qty = 0
  container.batch = ''
  addLog(actor, '智能仓作业员', 'PDA解绑容器', `${container.code} 解除 ${previousProduct?.name || '货物'} × ${previousQty} · 货物留在 ${locationById(container.locationId)?.code || container.locationId}`)
  addInterfaceLog({ category: '容器绑定', direction: '内部', externalSystem: '模拟PDA扫码接口', action: '容器解绑货物', payload: `${container.code} 解绑 ${previousProduct?.name || '货物'} × ${previousQty}`, result: '模拟成功', message: '容器已空闲，库存转为同库位散货', actor })
  return { ok: true, container, product: previousProduct, qty: previousQty }
}

export function smartTaskLogs(filter = {}) {
  const logs = platform.smart.interfaceLogs || []
  return logs.filter((log) => (!filter.category || log.category === filter.category) && (!filter.taskId || log.taskId === filter.taskId))
}

function nextManualBarcodeCode(prefix) {
  platform.counters.manualBarcode = (platform.counters.manualBarcode || 0) + 1
  return `HX-${prefix}-${String(platform.counters.manualBarcode).padStart(6, '0')}`
}

function addManualBarcodeRecord(record) {
  platform.barcodeRecords.unshift({
    id: `bc-manual-${Date.now()}-${platform.barcodeRecords.length}`,
    status: '有效',
    printCount: 1,
    firstPrintedAt: '刚刚',
    lastPrintedAt: '刚刚',
    createdBy: record.actor,
    voidedAt: '',
    voidedBy: '',
    ...record,
  })
  return platform.barcodeRecords[0]
}

export function createReplacementBarcode(payload = {}, actor = '周航') {
  const product = productById(payload.productId)
  const qty = Number(payload.qty)
  const batch = String(payload.batch || '').trim()
  if (!product) return { ok: false, message: '请选择实际物料' }
  if (!batch) return { ok: false, message: '请填写或确认批次；无批次管理可填“无批次”' }
  if (!Number.isFinite(qty) || qty <= 0) return { ok: false, message: '请输入实物数量' }
  const oldCode = String(payload.oldCode || '').trim().toUpperCase()
  const oldRecord = oldCode ? platform.barcodeRecords.find((item) => String(item.code).toUpperCase() === oldCode) : null
  if (oldCode && !oldRecord) return { ok: false, message: '原条码在系统中不存在；如原码已完全不可辨认请留空，按残码补标处理' }
  const inventory = platform.inventory.find((row) => row.productId === product.id && row.status === '可用' && (!row.batch || row.batch === batch) && (!payload.locationId || row.locationId === payload.locationId))
  if (!inventory) return { ok: false, message: '系统没有找到对应库存记录。残码补标不能新增库存；如属未入账老货，请改走“期初无码建标”' }
  if (oldRecord) {
    oldRecord.status = '已作废'
    oldRecord.voidedAt = '刚刚'
    oldRecord.voidedBy = actor
    oldRecord.voidReason = '残损标签补标'
  }
  const code = nextManualBarcodeCode('RPL')
  const record = addManualBarcodeRecord({
    code,
    direction: 'replacement',
    directionLabel: '残码补标',
    sourceType: '残码补标',
    orderId: oldRecord?.orderId || `STOCK-${batch}`,
    orderType: '库存实物补标',
    lineId: oldRecord?.lineId || '',
    lineNo: oldRecord?.lineNo || '',
    productId: product.id,
    batch,
    sequence: 1,
    totalInLine: 1,
    unit: product.unit || '件',
    warehouseId: inventory.warehouseId,
    quantity: qty,
    replacementOf: oldRecord?.code || '',
    replacementReason: payload.reason || '原标签破损、模糊或不可识别',
    actor,
  })
  addLog(actor, '仓库作业员', '残码补标', `${record.code} · ${product.name} × ${qty}${product.unit || '件'} · 批次 ${batch}${oldRecord ? ` · 原码 ${oldRecord.code} 已作废` : ' · 原码不可辨认'}`)
  addInterfaceLog({ category: '标签补标', direction: '内部', externalSystem: '模拟PDA标签打印', action: '残码补标不改变库存', payload: `${record.code} · ${product.name} × ${qty} · 原码 ${oldRecord?.code || '不可辨认'}`, result: '模拟成功', message: '已生成新标签并关联现有库存，库存数量不变', actor })
  return { ok: true, record, inventory }
}

export function createOpeningInventoryLabel(payload = {}, actor = '周航') {
  const product = productById(payload.productId)
  const location = locationById(payload.locationId)
  const area = location ? areaById(location.areaId) : null
  const qty = Number(payload.qty)
  const batch = String(payload.batch || '').trim()
  if (!product || !location || !area) return { ok: false, message: '请选择物料和实际存放库位' }
  if (!batch) return { ok: false, message: '请填写批次；无批次管理可填“无批次”' }
  if (!Number.isFinite(qty) || qty <= 0) return { ok: false, message: '请输入期初实物数量' }
  if (payload.confirmed !== true) return { ok: false, message: '期初建账会新增库存，必须由现场确认实物数量并勾选确认' }
  const container = payload.containerId ? containerById(payload.containerId) : null
  if (container && container.status === '占用' && container.productId !== product.id) return { ok: false, message: '容器已绑定其他物料' }
  let row = platform.inventory.find((item) => item.productId === product.id && item.warehouseId === area.warehouseId && item.locationId === location.id && item.batch === batch && (item.containerId || '') === (container?.id || '') && item.status === '可用')
  if (row) row.qty += qty
  else {
    row = { id: `inv${platform.counters.inventory++}`, productId: product.id, warehouseId: area.warehouseId, areaId: area.id, locationId: location.id, containerId: container?.id || '', qty, batch, status: '可用', updatedAt: '刚刚' }
    platform.inventory.push(row)
  }
  if (container) {
    container.status = '占用'
    container.productId = product.id
    container.qty = Number(container.qty || 0) + qty
    container.batch = batch
    container.locationId = location.id
  }
  const ledgerId = nextLedgerId()
  platform.ledger.unshift({ id: ledgerId, time: '刚刚', type: '期初建账', docId: `OPEN-${batch}`, productId: product.id, batch, warehouseId: area.warehouseId, locationId: location.id, containerId: container?.id || '', qty, unit: product.unit || '件', operator: actor, note: `系统上线无码老货期初建标 · ${payload.reason || '现场清点确认'}` })
  const code = nextManualBarcodeCode('OPEN')
  const record = addManualBarcodeRecord({ code, direction: 'opening', directionLabel: '期初建标', sourceType: '期初建账', orderId: `OPEN-${batch}`, orderType: '系统上线期初库存', lineId: '', lineNo: '', productId: product.id, batch, sequence: 1, totalInLine: 1, unit: product.unit || '件', warehouseId: area.warehouseId, locationId: location.id, containerId: container?.id || '', quantity: qty, actor })
  addLog(actor, '仓库作业员', '期初建账并建标', `${record.code} · ${product.name} × ${qty}${product.unit || '件'} · ${location.code} · 流水 ${ledgerId}`)
  addInterfaceLog({ category: '标签补标', direction: '内部', externalSystem: '模拟PDA标签打印', action: '无码老货期初建账', payload: `${record.code} · ${product.name} × ${qty} · ${location.code}`, result: '模拟成功', message: '已新增期初库存、流水和标签', actor })
  return { ok: true, record, inventory: row, ledgerId }
}
