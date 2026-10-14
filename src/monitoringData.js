export const latestMonitoringTime = '2026-09-10 08:30';

// Hourly demonstration readings for the previous 24 hours, ending at 08:00.
// Daytime heating and overnight cooling are paired with inverse humidity changes.
const labels = Array.from({ length: 24 }, (_, index) => `${String((index + 9) % 24).padStart(2, '0')}:00`);
const temperature = [26.4, 27.1, 28.3, 29.1, 29.6, 30.2, 29.7, 29.5, 28.9, 27.6, 26.8, 26.1, 25.0, 24.7, 24.0, 23.8, 23.3, 23.4, 22.9, 22.6, 22.5, 23.0, 24.2, 25.6];
const humidity = [79, 77, 72, 69, 64, 63, 66, 67, 70, 75, 78, 81, 85, 86, 88, 87, 90, 90, 92, 93, 93, 91, 86, 82];

function readingsForPoint(offset, humidityOffset, offline = false) {
  const pointTemperatures = temperature.map(value => Number((value + offset).toFixed(1)));
  const pointHumidity = humidity.map(value => Math.min(100, Math.max(0, value + humidityOffset)));
  // An offline point has missing recent readings; its line stops at its last sample.
  if (offline) {
    pointTemperatures.splice(21, 3, null, null, null);
    pointHumidity.splice(21, 3, null, null, null);
  }
  return { labels: [...labels], temperature: pointTemperatures, humidity: pointHumidity };
}

export const monitoringPoints = [
  { id: 'M01', name: '气象站', icon: 'Wind', plotId: 1, online: true,
    updatedAt: latestMonitoringTime, time: '08:30',
    readings: { temperature: 25.2, humidity: 80, leafWetness: 68, pestDensity: 5 },
    trend: readingsForPoint(-0.4, -2) },
  { id: 'M02', name: '土壤墒情监测', icon: 'Thermometer', plotId: 2, online: true,
    updatedAt: latestMonitoringTime, time: '08:30',
    readings: { temperature: 25.4, humidity: 84, leafWetness: 72, pestDensity: 8 },
    trend: readingsForPoint(-0.2, 2) },
  { id: 'M03', name: '田间相机', icon: 'Camera', plotId: 3, online: true,
    updatedAt: latestMonitoringTime, time: '08:30',
    readings: { temperature: 25.8, humidity: 81, leafWetness: 70, pestDensity: 6 },
    trend: readingsForPoint(0.2, -1) },
  { id: 'M04', name: '虫情测报灯', icon: 'Radar', plotId: 4, online: true,
    updatedAt: latestMonitoringTime, time: '08:30',
    readings: { temperature: 25.6, humidity: 82, leafWetness: 76, pestDensity: 12 },
    trend: readingsForPoint(0, 0) },
  { id: 'M05', name: '光谱监测点', icon: 'Radio', plotId: 5, online: false,
    updatedAt: '2026-09-10 05:00', time: '05:00',
    readings: { temperature: 22.8, humidity: 92, leafWetness: 83, pestDensity: 4 },
    trend: readingsForPoint(0.3, -1, true) },
];

export const monitoringPointCount = monitoringPoints.length;
export const onlineMonitoringPointCount = monitoringPoints.filter(point => point.online).length;

export const monitoringAlerts = [
  { id: 'monitor-disease-4', type: 'disease', plotId: 4, hazard: '茶饼病', content: '茶饼病发生风险升高',
    severity: '高', status: '待确认', time: '2026-09-10 08:30',
    basis: '持续高湿，叶面湿度升高', suggestion: '优先开展现场核查，重点检查嫩叶和芽梢。' },
  { id: 'monitor-pest-9', type: 'pest', plotId: 9, hazard: '茶小绿叶蝉', content: '茶小绿叶蝉虫口密度超过阈值',
    severity: '高', status: '待确认', time: '2026-09-10 08:15',
    basis: '虫口密度连续上升，诱捕数量增多', suggestion: '检查叶背和嫩梢，结合田间调查核实虫口密度。' },
  { id: 'monitor-pest-2', type: 'pest', plotId: 2, hazard: '茶小绿叶蝉', content: '茶小绿叶蝉虫口密度上升',
    severity: '中', status: '已确认', time: '2026-09-09 16:40',
    basis: '近两次监测虫口密度上升', suggestion: '加强巡查，持续观察密度变化。' },
  { id: 'monitor-disease-6', type: 'disease', plotId: 6, hazard: '茶饼病', content: '茶饼病发生风险升高',
    severity: '中', status: '待确认', time: '2026-09-09 14:20',
    basis: '夜间高湿持续时间增加', suggestion: '复核叶面湿度，并检查地块通风和排水情况。' },
];
