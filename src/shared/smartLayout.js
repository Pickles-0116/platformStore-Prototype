// Demo topology for the smart-warehouse orchestration board.
// Coordinates are percentages inside the floor-view canvas.
export const SMART_LAYOUT = {
  nodes: {
    'N-A01': { x: 18, y: 21, label: 'A区-01' },
    'N-B07': { x: 20, y: 56, label: 'B区-07' },
    'N-B-AISLE': { x: 36, y: 55, label: 'B区通道口' },
    'N-RECV': { x: 48, y: 75, label: '入库交接站' },
    'N-RCV-AISLE': { x: 40, y: 66, label: '收货暂存位' },
    'N-FG01': { x: 50, y: 21, label: '成品区-01' },
    'N-FG-AISLE': { x: 50, y: 36, label: '成品区巷道' },
    'N-MID': { x: 56, y: 44, label: '主通道交汇' },
    'N-MAINW': { x: 36, y: 42, label: '主通道西段' },
    'N-PICK': { x: 64, y: 44, label: '出库复核站' },
    'N-OUT': { x: 83, y: 23, label: '出库月台' },
    'N-CHARGE': { x: 82, y: 75, label: '充电区' },
  },
  zones: [
    { id: 'zone-a', label: 'A区', caption: '原料 · 重型货架', meta: 'A区-01 / 02 / 03', tone: 'teal', x: 4, y: 7, w: 28, h: 28 },
    { id: 'zone-b', label: 'B区', caption: '通用件 · 中型货架', meta: 'B区-03 / 07', tone: 'blue', x: 4, y: 42, w: 28, h: 28 },
    { id: 'zone-fg', label: '成品区', caption: '托盘成品缓存', meta: 'FG-01 · 已接管出库', tone: 'green', x: 37, y: 7, w: 27, h: 17 },
    { id: 'zone-in', label: '入库口', caption: '卸货 / 收货交接', meta: 'ST-RCV-01', tone: 'amber', x: 37, y: 64, w: 20, h: 24 },
    { id: 'zone-out', label: '出库月台', caption: '成品交接 / 发运', meta: 'ST-SHP-01', tone: 'clay', x: 72, y: 7, w: 24, h: 27 },
    { id: 'zone-charge', label: '充电区', caption: '低电量设备补能', meta: '2 个充电位', tone: 'slate', x: 72, y: 65, w: 21, h: 21 },
  ],
  stations: [
    { id: 'ST-RCV-01', name: '入库交接站', kind: '人工交接', node: 'N-RECV', policy: '收货复核后进入上架搬运' },
    { id: 'ST-SHP-01', name: '出库复核站', kind: '人工交接', node: 'N-PICK', policy: '扫码核对容器、数量后释放出库' },
    { id: 'ST-LINE-01', name: '产线交接点', kind: '线边交接', node: 'N-B-AISLE', policy: '按工单配送到线边并签收' },
  ],
  lanes: [
    ['N-A01', 'N-MAINW'],
    ['N-A01', 'N-FG-AISLE'],
    ['N-B07', 'N-B-AISLE'],
    ['N-B-AISLE', 'N-MAINW'],
    ['N-B-AISLE', 'N-MID'],
    ['N-RECV', 'N-RCV-AISLE'],
    ['N-RCV-AISLE', 'N-MAINW'],
    ['N-RECV', 'N-MID'],
    ['N-FG01', 'N-FG-AISLE'],
    ['N-FG-AISLE', 'N-MID'],
    ['N-MAINW', 'N-MID'],
    ['N-MID', 'N-PICK'],
    ['N-PICK', 'N-OUT'],
    ['N-FG-AISLE', 'N-PICK'],
    ['N-MID', 'N-CHARGE'],
  ],
}

export function smartNode(nodeId) {
  return SMART_LAYOUT.nodes[nodeId] || null
}
