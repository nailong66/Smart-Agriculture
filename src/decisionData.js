export const latestDecisionTime = '2026-09-10 08:30';

// Object-specific decision examples from the supplied design. These are
// assessment items, not a replacement for the map's demonstration risk layer.
export const decisionRisks = [
  { id: 'decision-4-blister', plotId: 4, type: 'disease', hazard: '茶饼病', severity: '高',
    measures: ['现场核查并清理病叶；', '结合核查结果选择生物防控'], arrangement: '优先核查',
    plan: {
      basis: '近期持续高湿，嫩叶和芽梢出现疑似病斑，需现场核实病情。',
      objective: '核实病害发生范围，减少病叶和残体，降低后续扩散风险。',
      steps: ['按地块内不同位置巡查嫩叶和芽梢，记录疑似病叶比例与位置。', '清理明显病叶及病残体，规范收集处理，避免在茶园内堆放。', '改善通风与排水；核查后再决定是否采取适用的生物防控措施。'],
      monitoring: '完成核查后加强连续监测，记录叶面湿度及新发病斑，3天内复查。',
      precautions: ['疑似病害须结合现场调查确认，避免仅凭风险等级直接施药。', '确需使用防控产品时，以茶树适用登记、产品标签与当地植保指导为准。'],
    } },
  { id: 'decision-6-leafhopper', plotId: 6, type: 'pest', hazard: '茶小绿叶蝉', severity: '高',
    measures: ['核查虫口密度；', '加强诱捕，必要时开展定点防控'], arrangement: '优先核查',
    plan: {
      basis: '虫情调查提示嫩梢虫口密度升高，叶片出现疑似取食痕迹。',
      objective: '确认虫口密度和受害范围，优先控制重点发生区域。',
      steps: ['选择代表性位置调查嫩梢和叶背，记录若虫与成虫数量。', '检查诱捕设施运行和布设情况，清理或更换失效诱捕部件。', '结合调查结果和当地防控阈值，必要时对重点区域开展定点防控。'],
      monitoring: '加密虫情调查并记录诱捕数量，关注新梢受害情况，2天内复查。',
      precautions: ['避免将诱捕数量直接等同于田间虫口密度。', '保护天敌，防控方式及适用产品应按当地植保指导确定。'],
    } },
  { id: 'decision-8-anthracnose', plotId: 8, type: 'disease', hazard: '茶炭疽病', severity: '高',
    measures: ['清理病残体并改善通风；', '结合核查结果安排防控'], arrangement: '优先核查',
    plan: {
      basis: '地块内发现疑似炭疽病斑，病残体积累且局部通风较差。',
      objective: '核实病斑性质，减少病源积累并改善茶园环境。',
      steps: ['现场检查病斑形态与分布，必要时采样进一步鉴定。', '清理病叶、枯枝与病残体，改善树冠通风和地表排水。', '结合发病范围与复查结果，安排适用的物理或生物防控措施。'],
      monitoring: '记录新增病斑与雨后湿度变化，完成环境改善后3天内复查。',
      precautions: ['病斑可能与其他病害相似，现场确认后再制定针对性措施。', '维护操作避开持续降雨，工具按规范清洁。'],
    } },
  { id: 'decision-2-blister', plotId: 2, type: 'disease', hazard: '茶饼病', severity: '中',
    measures: ['加密病情监测；', '及时清理病叶，做好防控准备'], arrangement: '加密监测',
    plan: {
      basis: '高湿天气增加发病可能，局部嫩叶存在疑似病斑，尚需持续观察。',
      objective: '及早识别病情变化，做好现场核查与防控准备。',
      steps: ['对嫩叶和芽梢开展定点巡查，记录病斑位置和变化。', '及时清理确认的病叶与残体，保持通风和排水良好。', '若病情持续发展，安排进一步核查并调整防控计划。'],
      monitoring: '每日记录病情及叶面湿度，3天内复核风险变化。',
      precautions: ['以监测与环境管理为主，避免未核实病情就使用药剂。', '记录核查照片与地块位置，便于后续复查比较。'],
    } },
  { id: 'decision-5-leafhopper', plotId: 5, type: 'pest', hazard: '茶小绿叶蝉', severity: '中',
    measures: ['加密虫情调查；', '结合诱捕结果跟踪虫口变化'], arrangement: '加密监测',
    plan: {
      basis: '近期诱捕和巡查结果提示虫口数量上升，需核查田间实际发生情况。',
      objective: '掌握虫口变化，及时发现需要防控的重点位置。',
      steps: ['按固定位置与方法调查嫩梢，记录虫口数量。', '检查并维护诱捕设施，结合田间调查分析诱捕结果。', '对虫情上升区域加密巡查，达到当地防控条件后再调整措施。'],
      monitoring: '连续记录虫情，2天内复查；重点比较相同位置和调查方法。',
      precautions: ['监测点离线时开展人工补充调查，避免把缺测解释为低风险。', '保护天敌，避免不必要的广泛防治。'],
    } },
  { id: 'decision-9-geometrid', plotId: 9, type: 'pest', hazard: '茶尺蠖', severity: '中',
    measures: ['巡查幼虫与受害叶片；', '局部发生时开展定点处理'], arrangement: '加密监测',
    plan: {
      basis: '巡查发现疑似幼虫及取食痕迹，目前呈局部发生趋势。',
      objective: '核实幼虫发生位置和虫龄，减少局部受害。',
      steps: ['检查受害叶片与枝条，记录幼虫数量、虫龄和发生位置。', '局部发生时优先开展人工清除或适用的定点处理。', '若范围扩大，依据现场调查和当地防控指导调整措施。'],
      monitoring: '持续巡查幼虫与新受害叶片，2天内复查发生范围。',
      precautions: ['核实害虫种类与虫龄，避免对相似虫害作错误处理。', '操作时注意人员防护，保护茶园有益生物。'],
    } },
];

export const riskKey = risk => risk.id;

export const initialDecisionTasks = [
  { id: 'task-demo-5', riskId: 'decision-5-leafhopper', plotId: 5, hazard: '茶小绿叶蝉', type: 'pest',
    plannedAt: '2026-09-10 16:00', status: '待执行', completedAt: null, notes: '开展嫩梢虫情调查并检查诱捕设施。', executionNotes: '', feedback: '', rating: '' },
  { id: 'task-demo-2', riskId: 'decision-2-blister', plotId: 2, hazard: '茶饼病', type: 'disease',
    plannedAt: '2026-09-09 16:00', status: '已完成', completedAt: '2026-09-09 17:10',
    notes: '复查疑似病斑并清理病叶。', executionNotes: '已完成地块巡查和病叶清理，记录疑似病斑位置，安排后续复查。', feedback: '', rating: '' },
];
