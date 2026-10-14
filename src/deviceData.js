export const devices = [
  {
    id: 'GP-001', name: '便携式光谱仪', icon: 'Radio', model: 'HS-01', online: false,
    image: '/images/devices/spectrometer.svg', plotId: 3, location: '3号地块 · 东侧监测点',
    battery: 85, collectedAt: '2026-09-10 05:00', connection: '蓝牙 / 4G网关', interval: '每次采样后上传',
    serial: 'HS01-202609-001', maintainedAt: '2026-09-01',
    readings: [{ label: '叶绿素指数', value: '42.6 SPAD' }, { label: '叶片含水率', value: '72.8%' }, { label: '采集光谱范围', value: '400–1,000 nm' }],
  },
  {
    id: 'QX-002', name: '气象站', icon: 'Wind', model: 'WX-06',
    image: '/images/devices/weather-station.svg', plotId: 5, location: '5号地块 · 北侧气象点',
    battery: 96, collectedAt: '2026-09-10 08:35', connection: '4G / 太阳能供电', interval: '每5分钟',
    serial: 'WX06-202609-002', maintainedAt: '2026-09-03',
    readings: [{ label: '空气温度', value: '26.8°C' }, { label: '空气湿度', value: '87%' }, { label: '风速 / 降雨量', value: '1.8 m/s / 0 mm' }],
  },
  {
    id: 'CAM-003', name: '田间相机', icon: 'Camera', model: 'TC-400',
    image: '/images/devices/field-camera.svg', plotId: 4, location: '4号地块 · 南侧观测点',
    battery: 78, collectedAt: '2026-09-10 08:30', connection: '4G / 太阳能供电', interval: '每30分钟',
    serial: 'TC400-202609-003', maintainedAt: '2026-09-02',
    readings: [{ label: '采集分辨率', value: '2,560 × 1,440' }, { label: '今日采集影像', value: '18张' }, { label: '影像上传状态', value: '全部上传完成' }],
  },
  {
    id: 'CQ-004', name: '虫情测报灯', icon: 'Radar', model: 'IP-80',
    image: '/images/devices/insect-trap.svg', plotId: 9, location: '9号地块 · 西侧虫情点',
    battery: 92, collectedAt: '2026-09-10 08:20', connection: '4G / 市电供电', interval: '每20分钟',
    serial: 'IP80-202609-004', maintainedAt: '2026-09-04',
    readings: [{ label: '今日诱捕数量', value: '126头' }, { label: '茶小绿叶蝉', value: '86头' }, { label: '诱捕灯状态', value: '待机 · 夜间自动开启' }],
  },
  {
    id: 'TR-005', name: '土壤墒情监测', icon: 'Thermometer', model: 'SM-30',
    image: '/images/devices/soil-sensor.svg', plotId: 7, location: '7号地块 · 中部墒情点',
    battery: 89, collectedAt: '2026-09-10 08:35', connection: 'LoRa / 4G网关', interval: '每10分钟',
    serial: 'SM30-202609-005', maintainedAt: '2026-09-01',
    readings: [{ label: '土壤含水率', value: '28.6%' }, { label: '土壤温度', value: '24.3°C' }, { label: '监测深度', value: '10 / 20 / 30 cm' }],
  },
];
