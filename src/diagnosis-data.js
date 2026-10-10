const image = name => `/images/diagnosis/${name}.png`;
export const samples = [
  { id:'healthy',name:'正常叶片',type:'健康',image:image('healthy'),confidence:98.6,
    description:'叶片色泽均匀、叶脉清晰，未见明显病斑或虫咬痕迹。建议继续开展日常巡查，关注新梢和叶片背面。',
    risk:'低',riskText:'示例叶片状态良好，保持通风透光，做好日常监测。',temperature:'25.2°C',humidity:'68%',rain:'2.4 mm',wetness:'低',scores:[18,22,20],
    candidates:[['healthy',98.6],['anthracnose',0.8],['blight',0.3],['leafhopper',0.2],['worm',0.1]] },
  { id:'anthracnose',name:'炭疽病',type:'病害',image:image('anthracnose'),thumbnail:image('spots'),confidence:92.3,analysis:true,
    description:'为茶树主要叶片病害之一，常在高温多雨季节发生，表现为叶片出现褐色不规则病斑，后期病斑扩大并融合，严重时导致叶片枯死。',
    risk:'高',riskText:'当前示例环境条件有利于炭疽病发生，未来3天风险较高，建议及时巡查与防控。',temperature:'26.8°C',humidity:'87%',rain:'18.2 mm',wetness:'高',scores:[72,81,76],
    candidates:[['anthracnose',92.3],['spots',5.6],['blight',1.2],['leafhopper',0.6],['worm',0.3]] },
  { id:'spots',name:'茶轮斑病',type:'病害',image:'/images/blight.png',thumbnail:image('spots'),confidence:88.4,
    description:'病斑多呈圆形或不规则形，具有同心轮纹。高湿、叶片受伤及采摘后管理不当时较易发生，应加强病叶检查与田间卫生管理。',
    risk:'中',riskText:'示例环境湿度偏高，应留意病斑扩展，结合田间调查确定防控时机。',temperature:'25.6°C',humidity:'82%',rain:'12.6 mm',wetness:'高',scores:[55,63,58],
    candidates:[['spots',88.4],['anthracnose',7.8],['blight',2.3],['leafhopper',0.9],['worm',0.6]] },
  { id:'blight',name:'茶云纹叶枯病',shortName:'叶枯病',type:'病害',image:image('blight'),confidence:91.2,
    description:'叶片病斑由局部褐变逐渐扩展，可出现不规则云纹状斑块。应及时清理病叶，改善茶园通风，避免长时间叶面湿润。',
    risk:'中',riskText:'连续湿润天气可能加快病斑扩展，建议加强田间巡查并记录病叶比例。',temperature:'24.9°C',humidity:'84%',rain:'15.8 mm',wetness:'高',scores:[52,65,60],
    candidates:[['blight',91.2],['anthracnose',4.6],['spots',2.9],['leafhopper',0.8],['worm',0.5]] },
  { id:'leafhopper',name:'茶小绿叶蝉',type:'虫害',image:'/images/insect.png',thumbnail:image('leafhopper'),confidence:90.6,
    description:'成虫和若虫主要刺吸茶树嫩梢汁液，受害嫩叶可出现叶缘卷曲、黄化等症状。应重点调查嫩梢与叶片背面，结合虫口密度判断防控需求。',
    risk:'高',riskText:'示例茶园嫩梢较多，环境适宜虫害活动，建议开展虫口密度调查与诱捕监测。',temperature:'27.1°C',humidity:'79%',rain:'8.6 mm',wetness:'中',scores:[68,75,71],
    candidates:[['leafhopper',90.6],['worm',5.2],['healthy',2.4],['anthracnose',1.2],['spots',0.6]] },
  { id:'worm',name:'茶尺蠖',type:'虫害',image:'/images/worm.png',thumbnail:image('worm'),confidence:86.8,
    description:'幼虫取食茶树叶片，受害叶片可出现缺刻或仅剩叶脉。应检查叶片和枝梢，记录幼虫数量与龄期，优先采取适时、精准的综合防控措施。',
    risk:'中',riskText:'示例地块出现取食痕迹，建议检查幼虫龄期及虫口密度，关注后续变化。',temperature:'25.8°C',humidity:'76%',rain:'6.2 mm',wetness:'中',scores:[48,57,52],
    candidates:[['worm',86.8],['leafhopper',8.6],['healthy',2.5],['anthracnose',1.4],['spots',0.7]] },
];
export const getSample = id => samples.find(sample => sample.id === id) || samples[1];
export const exampleIds = ['healthy','anthracnose','blight','leafhopper','worm'];
export const initialHistory = [
 { id:'example-1',sampleId:'anthracnose',fileName:'3号地块_茶叶样本.jpg',time:'2026-09-10 08:30',source:'示例',confidence:92.3 },
 { id:'example-2',sampleId:'leafhopper',fileName:'5号地块_嫩梢样本.jpg',time:'2026-09-09 14:20',source:'示例',confidence:90.6 },
 { id:'example-3',sampleId:'healthy',fileName:'1号地块_巡查样本.jpg',time:'2026-09-09 10:15',source:'示例',confidence:98.6 },
];
