export const evaluationReferenceDate = '2026-09-10';
export const stageDays = [0, 3, 7, 14];

const samples = (date, values, controls) => stageDays.map((day, index) => ({
  day,
  observedAt: values[index] == null && controls[index] == null ? null : addDays(date, day),
  treatment: values[index] ?? null,
  control: controls[index] ?? null,
}));

export function addDays(date, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
  const value = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(value.getTime()) || value.toISOString().slice(0, 10) !== date) return null;
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

// These local plot records reproduce the design's demonstration states.
// Published field trials are separate records with explicit source metadata.
export const evaluationSeedRecords = [
  {
    id: 'eval-4-blister', type: 'disease', plotId: 4, hazard: '茶饼病',
    operationDate: '2026-09-03', taskLabel: '茶饼病 · 09-03作业',
    metric: '病情指数', unit: '', provenance: 'demo',
    measures: samples('2026-09-03', [30, 18, 6, null], [30, 30, 30, null]),
    images: [], feedback: '', feedbackRating: '',
  },
  {
    id: 'eval-5-leafhopper', type: 'pest', plotId: 5, hazard: '茶小绿叶蝉',
    operationDate: '2026-09-05', taskLabel: '茶小绿叶蝉 · 09-05作业',
    metric: '虫口密度', unit: '头/百梢', provenance: 'demo',
    measures: samples('2026-09-05', [24, 16, null, null], [null, null, null, null]),
    images: [], feedback: '', feedbackRating: '',
  },
  {
    id: 'eval-2-anthracnose', type: 'disease', plotId: 2, hazard: '茶炭疽病',
    operationDate: '2026-09-08', taskLabel: '茶炭疽病 · 09-08作业',
    metric: '病情指数', unit: '', provenance: 'demo',
    measures: samples('2026-09-08', [22, null, null, null], [20, null, null, null]),
    images: [], feedback: '', feedbackRating: '',
  },
];

export const evaluationPublicStudies = [
  {
    id: 'peerj-2018-tea-saponin', type: 'pest', hazard: '茶尺蠖',
    title: '茶皂素对茶尺蠖的田间防效',
    articleTitle: 'Tea saponin reduces the damage of Ectropis obliqua to tea crops, and exerts reduced effects on the spiders Ebrechtella tricuspidata and Evarcha albaria compared to chemical insecticides',
    authors: 'Chi Zeng, Lingbing Wu, Yao Zhao, Yueli Yun, Yu Peng',
    journal: 'PeerJ', year: 2018, table: 'Table 3', doi: '10.7717/peerj.4534',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5863709/',
    license: 'CC BY 4.0',
    context: '湖北咸宁茶园，2015年6—7月；随机区组设计，3次重复。',
    treatment: '论文中的30%茶皂素处理组',
    method: '依据处理区与清水对照区虫口减退率校正；数值为均值±标准误（SE）。',
    note: '公开试验参考，不代表本平台地块实测；虫口原数来自补充Table S4，校正防效来自正文Table 3。论文未提供同一监测点前、3天、7天的连续影像。',
    results: [
      { day: 1, efficacy: 15.93, error: 2.58 },
      { day: 3, efficacy: 49.16, error: 6.40 },
      { day: 5, efficacy: 77.02, error: 3.93 },
      { day: 7, efficacy: 58.87, error: 4.44 },
    ],
  },
];

const studyDays = [0, 1, 3, 5, 7];
const treatmentCounts = [[10, 8, 4, 2, 4], [15, 12, 6, 3, 5], [12, 10, 7, 4, 4]];
const controlCounts = [[10, 9, 9, 11, 8], [10, 10, 9, 10, 9], [12, 12, 11, 13, 11]];
const study = evaluationPublicStudies[0];
export const evaluationSourceRecords = [{
  id: 'eval-literature-tea-saponin', type: 'pest', plotId: null, plotLabel: '公开试验参考', hazard: '茶尺蠖',
  operationDate: null, operationPeriod: '2015年6—7月', taskLabel: '茶尺蠖 · 茶皂素公开试验',
  metric: '采样幼虫数', unit: '头/重复', provenance: 'literature',
  source: { ...study, title: 'Zeng等（2018）· 茶尺蠖田间试验', table: 'Table 3 / Supplemental Table S4',
    note: `${study.note} 虫数曲线为3次重复的均值；防效逐重复校正后求均值。具体施药日未披露。`,
  },
  measures: [...studyDays.map((day, index) => ({ day, observedAt: null,
    treatment: treatmentCounts.reduce((sum, row) => sum + row[index], 0) / 3,
    control: controlCounts.reduce((sum, row) => sum + row[index], 0) / 3,
  })), { day: 14, observedAt: null, treatment: null, control: null }],
  replicates: treatmentCounts.map((counts, index) => ({ id: index + 1,
    measures: studyDays.map((day, dayIndex) => ({ day, treatment: counts[dayIndex], control: controlCounts[index][dayIndex] })),
  })),
  images: [], feedback: '', feedbackRating: '',
}];

const measured = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function calculateEvaluation(record, requestedDay = 7) {
  const measures = Array.isArray(record?.measures) ? record.measures : [];
  const baseline = measures.find(item => item.day === 0) || null;
  const current = measures.find(item => item.day === requestedDay) || null;
  const result = { efficacy: null, efficacySE: null, change: null, reason: '', status: '待复查', baseline, current, hasControl: false, day: requestedDay, method: 'single', replicateCount: 1 };
  if (!Number.isInteger(requestedDay) || requestedDay <= 0) {
    result.reason = '防控前是评估基线，需等待防控后的复查数据。';
    return result;
  }
  if (!measured(baseline?.treatment) || !measured(current?.treatment)) {
    result.reason = record?.provenance === 'literature' ? '文献未提供该阶段的测量数据，暂不计算防效。' : '该阶段的处理区复查数据尚未完整，暂不计算防效。';
    return result;
  }
  if (baseline.treatment === 0) {
    result.status = '待补充数据';
    result.reason = '处理区防控前数值为0，无法计算下降率或校正防效。';
    return result;
  }
  result.change = (1 - current.treatment / baseline.treatment) * 100;
  result.status = '待补充数据';
  if (!measured(baseline.control) || !measured(current.control)) {
    result.reason = '缺少同期对照数据，仅展示处理区前后变化。';
    return result;
  }
  if (baseline.control === 0 || current.control === 0) {
    result.reason = '对照区防控前或复查值为0，无法可靠计算校正防效。';
    return result;
  }
  result.hasControl = true;
  if (Array.isArray(record.replicates) && record.replicates.length) {
    const efficacies = record.replicates.map(replicate => {
      const before = replicate.measures?.find(row => row.day === 0);
      const after = replicate.measures?.find(row => row.day === requestedDay);
      if (![before?.treatment, before?.control, after?.treatment, after?.control].every(measured)
        || before.treatment === 0 || before.control === 0 || after.control === 0) return null;
      return (1 - after.treatment * before.control / (before.treatment * after.control)) * 100;
    });
    if (efficacies.some(value => value === null)) {
      result.hasControl = false;
      result.reason = '该阶段的重复试验数据不完整，暂不计算校正防效。';
      return result;
    }
    result.method = 'paired-replicates';
    result.replicateCount = efficacies.length;
    result.efficacy = efficacies.reduce((sum, value) => sum + value, 0) / efficacies.length;
    if (efficacies.length > 1) result.efficacySE = Math.sqrt(efficacies.reduce((sum, value) => sum + (value - result.efficacy) ** 2, 0) / (efficacies.length - 1) / efficacies.length);
  } else result.efficacy = (1 - current.treatment * baseline.control / (baseline.treatment * current.control)) * 100;
  result.status = '已评估';
  result.reason = result.efficacy < 0 ? '处理区相对对照区恶化，校正防效为负值，需重新核查。'
    : result.method === 'paired-replicates' ? `每次重复分别作前后校正，再对${result.replicateCount}次重复防效求均值。` : '按处理区与对照区防控前后数据校正。';
  return result;
}
