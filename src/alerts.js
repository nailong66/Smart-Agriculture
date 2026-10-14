import { teaImages } from './images/index.js';

export const diseaseAlerts = [
  { id:'disease-high', image:teaImages.teaBlister, severity:'高', title:'茶饼病发生高风险', hazard:'茶饼病', mode:'病害风险', time:'2026-09-10 08:30', plot:4 },
  { id:'disease-medium', image:teaImages.teaBlister, severity:'中', title:'茶饼病发生中风险', hazard:'茶饼病', mode:'病害风险', time:'2026-09-09 14:20', plot:6 },
  { id:'disease-low-ring', image:teaImages.teaRingSpot, severity:'低', title:'茶轮斑病发生低风险', hazard:'茶轮斑病', mode:'病害风险', time:'2026-09-08 10:05', plot:3 },
  { id:'disease-low-anthracnose', image:teaImages.teaAnthracnose, severity:'低', title:'茶炭疽病发生低风险', hazard:'茶炭疽病', mode:'病害风险', time:'2026-09-07 16:40', plot:1 },
];

export const pestAlerts = [
  { id:'pest-high', image:teaImages.teaLeafhopper, severity:'高', title:'茶小绿叶蝉发生高风险', hazard:'茶小绿叶蝉', mode:'虫害风险', time:'2026-09-10 08:30', plot:9 },
  { id:'pest-medium', image:teaImages.teaLeafhopper, severity:'中', title:'茶小绿叶蝉发生中风险', hazard:'茶小绿叶蝉', mode:'虫害风险', time:'2026-09-09 14:20', plot:2 },
  { id:'pest-low-geometrid', image:teaImages.teaGeometrid, severity:'低', title:'茶尺蠖发生低风险', hazard:'茶尺蠖', mode:'虫害风险', time:'2026-09-08 10:05', plot:3 },
  { id:'pest-low-whitefly', image:teaImages.blackSpinyWhitefly, severity:'低', title:'黑刺粉虱发生低风险', hazard:'黑刺粉虱', mode:'虫害风险', time:'2026-09-07 16:40', plot:6 },
];
