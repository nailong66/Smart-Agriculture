import weatherSnapshot from './dataCenterWeather.json';
import { monitoringPoints, latestMonitoringTime } from './monitoringData';
import { diseaseAlerts, pestAlerts } from './alerts';
import { initialHistory, getSample } from './diagnosis-data';
import { initialDecisionTasks, decisionRisks } from './decisionData';
import { evaluationSeedRecords, evaluationSourceRecords, calculateEvaluation } from './evaluationData';

export const dataCenterReferenceTime = latestMonitoringTime;
export const dataCenterSources = [
  { value: 'all', label: '全部来源' },
  { value: 'device', label: '设备采集' },
  { value: 'survey', label: '人工调查' },
  { value: 'image', label: '影像识别' },
  { value: 'public', label: '公开参考' },
];
export const dataCenterCategories = [
  { value: 'environment', label: '环境监测' },
  { value: 'disease', label: '病情数据' },
  { value: 'pest', label: '虫情数据' },
  { value: 'image', label: '影像资料' },
  { value: 'control', label: '防控记录' },
  { value: 'evaluation', label: '防效评估' },
];
export const dataCenterWeatherSource = weatherSnapshot.source;

const round = value => Number(value.toFixed(1));
const pad = value => String(value).padStart(2, '0');
const platformNote = '平台示例记录，用于展示，未连接现场采集设备。';

// Deterministic sample history: daytime warming, overnight cooling, inverse
// humidity, and longer leaf wetness at night. The last 24 hours reuse the
// monitoring page's examples rather than creating a competing set of readings.
function environmentRecords() {
  const records = [];
  for (let day = 1; day <= 10; day++) {
    const lastHour = day === 10 ? 8 : 23;
    for (let hour = 0; hour <= lastHour; hour++) {
      for (const point of monitoringPoints) {
        const wave = Math.cos((hour - 14) * Math.PI / 12);
        const weatherVariation = Math.sin(day * 1.3) * 1.1;
        let temp = round(26 + wave * 3.9 + weatherVariation + (point.plotId - 3) * 0.15);
        let humidity = Math.round(80 - wave * 14 - weatherVariation * 2 + (point.plotId % 3 - 1) * 2);
        let leafWetness = Math.round(59 - wave * 21 + (point.plotId % 3 - 1) * 3);
        if ((day === 9 && hour >= 9) || day === 10) {
          const index = day === 9 ? hour - 9 : hour + 15;
          temp = point.trend.temperature[index];
          humidity = point.trend.humidity[index];
          leafWetness = humidity == null ? null : Math.min(98, Math.max(10, Math.round((humidity - 45) * 1.65)));
        }
        let qualityReason = '';
        // Deliberate missing/invalid examples are preserved, never filled with
        // interpolated values and presented as successful measurements.
        if ((day * 24 + hour + point.plotId * 7) % 139 === 0) {
          humidity = null;
          qualityReason = '空气湿度通道示例缺测；其他有效指标保留。';
        }
        if (day === 6 && hour === 13 && point.id === 'M03') {
          temp = 61.4;
          qualityReason = '温度超出本演示质量规则（-10～50℃），保留原值并标记异常。';
        }
        if (day === 4 && hour === 2 && point.id === 'M02') {
          humidity = 104;
          qualityReason = '空气湿度超出0～100%有效范围，保留原值并标记异常。';
        }
        const status = temp == null || humidity == null || leafWetness == null ? '缺测'
          : temp > 50 || temp < -10 || humidity > 100 || humidity < 0 ? '异常' : '正常';
        if (status === '缺测' && !qualityReason) qualityReason = '监测点离线，当前时次没有有效采集值。';
        records.push({
          id: 'environment-' + point.id + '-09-' + pad(day) + '-' + pad(hour),
          category: 'environment', time: '2026-09-' + pad(day) + ' ' + pad(hour) + ':00',
          plotId: point.plotId, plotLabel: point.plotId + '号地块',
          deviceId: point.id, deviceLabel: point.name + ' ' + point.id,
          source: 'device', provenance: 'demo', status,
          values: { temp, humidity, leafWetness, precipitation: null },
          summary: '小时环境采集示例',
          details: { '采集口径': '每小时一条；叶面湿度为示例传感器相对湿润度（%）', '质量说明': qualityReason || '各指标通过演示质量规则。', '数据说明': platformNote },
        });
      }
    }
  }
  // Current online readings match the monitoring module exactly.
  for (const point of monitoringPoints.filter(item => item.online)) {
    records.push({
      id: 'environment-' + point.id + '-latest', category: 'environment', time: latestMonitoringTime,
      plotId: point.plotId, plotLabel: point.plotId + '号地块', deviceId: point.id, deviceLabel: point.name + ' ' + point.id,
      source: 'device', provenance: 'demo', status: '正常',
      values: { temp: point.readings.temperature, humidity: point.readings.humidity, leafWetness: point.readings.leafWetness, precipitation: null },
      summary: '最新环境采集示例', details: { '采集口径': '与监测预警页面最新读数一致', '数据说明': platformNote },
    });
  }
  return records;
}

const weatherRows = weatherSnapshot.apiResponse.hourly.time.map((time, index) => ({
  id: 'weather-era5-' + time, category: 'environment', time: time.replace('T', ' '),
  plotId: null, plotLabel: '武汉地区网格', deviceId: null, deviceLabel: 'ERA5 再分析',
  source: 'public', provenance: 'public', status: '正常',
  values: {
    temp: weatherSnapshot.apiResponse.hourly.temperature_2m[index],
    humidity: weatherSnapshot.apiResponse.hourly.relative_humidity_2m[index],
    precipitation: weatherSnapshot.apiResponse.hourly.precipitation[index],
    leafWetness: null,
  },
  summary: '武汉历史气象公开参考',
  details: {
    '数据集': 'ECMWF ERA5 · Open-Meteo 历史接口',
    '地面高度': '气温和相对湿度为距地面2m变量',
    '降水口径': '上一小时累计降水（mm）',
    '网格坐标': '30.50°N / 114.25°E，约25km网格',
    '时间口径': 'Asia/Shanghai，2025-09-01～2025-09-10',
    '叶面湿度': '该数据集未提供此指标，不以空气湿度替代。',
    '许可与署名': weatherSnapshot.source.attribution + ' · CC BY 4.0',
    '下载日期': weatherSnapshot.source.retrievedAt.slice(0, 10),
  },
  reference: {
    title: 'Open-Meteo / ECMWF ERA5',
    url: weatherSnapshot.source.documentationUrl,
    dataUrl: weatherSnapshot.source.sourceUrl,
    location: '武汉地区（ERA5 网格）',
    period: '2025-09-01～2025-09-10',
    note: '历史再分析参考，不是茶园监测点实测；叶面湿度未提供。',
  },
}));

function alertRecords(alerts, category) {
  return alerts.map(alert => ({
    id: 'archive-' + alert.id, category, time: alert.time,
    plotId: alert.plot, plotLabel: alert.plot + '号地块',
    deviceId: null, deviceLabel: '人工巡查示例',
    source: 'survey', provenance: 'demo', status: '正常', image: alert.image,
    values: { hazard: alert.hazard, metric: '风险等级', value: alert.severity, unit: '', risk: alert.severity },
    summary: alert.title,
    details: { '记录类型': '风险提示，非确诊或发病率实测', '风险等级': alert.severity, '记录说明': '沿用首页预警示例，不据此补造发病率或虫口密度。', '数据说明': platformNote },
  }));
}

const diagnosisRows = initialHistory.map(record => {
  const sample = getSample(record.sampleId);
  const plotId = Number(record.fileName.match(/^(\d+)号/)?.[1]) || null;
  const base = {
    time: record.time, plotId, plotLabel: plotId ? plotId + '号地块' : '未关联地块',
    deviceId: null, deviceLabel: '样本影像', source: 'image', provenance: 'demo', status: '正常', image: sample.image,
    details: { '样本文件': record.fileName, '识别口径': '沿用诊断页面示例置信度，非模型实时推理。', '数据说明': '图像素材和识别结果为展示示例，不代表实际田间采集。' },
  };
  return {
    ...base, id: record.id, category: 'image',
    values: { name: record.fileName, hazard: sample.name, confidence: record.confidence },
    summary: sample.name + ' · 示例识别',
  };
});
const diagnosedRecords = diagnosisRows.filter(row => getSample(initialHistory.find(item => item.id === row.id).sampleId).type !== '健康').map(row => {
  const sample = getSample(initialHistory.find(item => item.id === row.id).sampleId);
  return {
    ...row, id: 'diagnosis-' + row.id, category: sample.type === '虫害' ? 'pest' : 'disease',
    values: { hazard: sample.name, metric: '识别置信度', value: row.values.confidence, unit: '%', risk: sample.risk },
  };
});
const controlRows = initialDecisionTasks.map(task => {
  const risk = decisionRisks.find(item => item.id === task.riskId);
  return {
    id: 'archive-' + task.id, category: 'control', time: task.completedAt || task.plannedAt,
    plotId: task.plotId, plotLabel: task.plotId + '号地块', deviceId: null, deviceLabel: '田间作业',
    source: 'survey', provenance: 'demo', status: '正常',
    values: { hazard: task.hazard, measure: task.executionNotes || task.notes, recordStatus: task.status },
    summary: risk?.arrangement || '防控作业记录',
    details: { '作业状态': task.status, '计划时间': task.plannedAt, '完成时间': task.completedAt || '待执行', '执行说明': task.executionNotes || task.notes, '数据说明': platformNote },
  };
});

function evaluationRows() {
  return [...evaluationSeedRecords, ...evaluationSourceRecords].flatMap(record => {
    const isPublic = record.provenance === 'literature';
    return record.measures.filter(measure => measure.day > 0 && (measure.treatment != null || measure.control != null)).map(measure => {
      const result = calculateEvaluation(record, measure.day);
      const source = record.source;
      return {
        id: 'archive-' + record.id + '-day-' + measure.day, category: 'evaluation',
        time: isPublic ? null : measure.observedAt,
        period: isPublic ? record.operationPeriod : null,
        plotId: record.plotId, plotLabel: isPublic ? '咸宁公开试验' : record.plotId + '号地块',
        deviceId: null, deviceLabel: isPublic ? '论文田间试验' : '人工复查',
        source: isPublic ? 'public' : 'survey', provenance: isPublic ? 'public' : 'demo', status: '正常',
        values: { hazard: record.hazard, day: measure.day, efficacy: result.efficacy == null ? null : Number(result.efficacy.toFixed(2)), recordStatus: result.status },
        summary: record.hazard + ' · 防控后' + measure.day + '天',
        details: {
          '阶段': '防控后' + measure.day + '天',
          '处理区采样均值': measure.treatment == null ? '未提供' : measure.treatment.toFixed(2) + ' ' + record.unit,
          '对照区采样均值': measure.control == null ? '未提供' : measure.control.toFixed(2) + ' ' + record.unit,
          '校正防效': result.efficacy == null ? '未能计算：' + result.reason : result.efficacy.toFixed(2) + '%',
          '标准误（SE）': result.efficacySE == null ? '未提供重复数据' : result.efficacySE.toFixed(2) + '%',
          '计算口径': result.method === 'paired-replicates' ? '3次重复分别作前后校正，防效取均值。' : result.reason,
          '数据说明': isPublic ? source.note : platformNote,
          ...(isPublic ? { '试验时期': record.operationPeriod + '，具体施药日未披露', '文献': source.title, '数据表': source.table, 'DOI': source.doi } : {}),
        },
        ...(isPublic ? { reference: { title: 'Zeng 等（2018）· PeerJ', url: source.url, location: '湖北咸宁', period: record.operationPeriod, note: source.note } } : {}),
      };
    });
  });
}

export const dataCenterRecords = [
  ...environmentRecords(),
  ...weatherRows,
  ...alertRecords(diseaseAlerts, 'disease'),
  ...alertRecords(pestAlerts, 'pest'),
  ...diagnosisRows,
  ...diagnosedRecords,
  ...controlRows,
  ...evaluationRows(),
].sort((a, b) => (b.time || '').localeCompare(a.time || '') || (a.plotId || 0) - (b.plotId || 0));
