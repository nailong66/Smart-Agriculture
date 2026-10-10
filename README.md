# 欧标茶园病虫害智慧防控

图一首页与图二病情/虫情诊断展示原型，Vue 3 + Vite + ECharts + Lucide。

## 启动

```sh
npm install
npm run dev
```

`npm run build` 生成静态发布文件。

首页：`http://localhost:5173/`，诊断页：`http://localhost:5173/#/diagnosis`，虫害识别入口：`http://localhost:5173/#/diagnosis/pests`。支持顶部导航和首页快速入口切换，以及浏览器前进/后退。

## GitHub 调研

- https://github.com/DataV-Team/DataV ：MIT，数据可视化大屏组件库，适合通用监测展示，不能直接提供设计稿中的农业业务页面。
- https://github.com/DataV-Team/DataV-Vue3 ：MIT，Vue 3 版本，仓库描述标注 WIP。
- https://github.com/vbenjs/vue-vben-admin ：MIT，通用后台框架，适合后续系统管理，但与本次大屏布局差异较大。
- https://github.com/HeyZhuang/agri-aid-platform ：智慧助农平台，调研时 API 没有返回许可证，需要在复用前核实授权。
- https://github.com/arifulmrislam/Smart-farming-dashboard-with-ThingsBoard ：农业监测案例，调研时 API 没有返回许可证。

未找到可以直接复用且匹配图一的完整茶园病虫害防控首页，因此自行实现。没有复制上述仓库的源码。

## 原型边界

- 图表、预警、环境和方案均为演示数据，日期采用设计稿中的 2026-09-10。
- 地图和叶片图像裁剪自用户设计稿。`garden-clean.png` 已清理原图内的按钮、标签和图例，界面只渲染一套可交互元素，地块标签随地图缩放。地图仍为静态风险着色的栅格图片，不是 GIS 地图；风险模式目前仅切换选中状态。
- 天气城市支持搜索选择，气温随城市切换，当前使用演示天气数据。茶园选择使用圆角菜单，可切换面积和监测点数量。
- 病情/虫情诊断已实现独立浅色页面。顶部其余模块仍通过弹窗预览相关信息，尚未实现独立业务页面。
- 支持选择地块联动方案、预警类型、识别类型、环境曲线、趋势时间范围、效果阶段切换、方案 JSON 导出和本地反馈演示。反馈没有持久化或模型训练接口。
- `scripts/assets.mjs` 是素材裁剪脚本，原设计稿路径为本机路径，裁剪后会运行 `scripts/clean-map.mjs` 清理地图；后者也可单独运行。已生成的素材位于 `public/images`，运行站点不依赖原稿路径。
- 诊断页素材由 `scripts/diagnosis-assets.mjs` 裁剪自图二，已保存于 `public/images/diagnosis`。示例可切换正常叶片、病害与虫害；标注定位、分割和热力图仅提供炭疽病示例，不是实时推理输出。
- 图片上传仅在浏览器本地预览，支持 JPG/PNG、单张20MB内、批量最多20张；“查看演示结果”展示明确标注的参考示例，不会推断上传图片。真实识别服务尚未连接。
- 诊断历史和巡查记录保存在本机浏览器 localStorage，不包含上传原图。可导出历史 CSV 和演示防控方案 TXT；页面支持图谱、典型案例、服务状态与常见问题。

## 验证

`node scripts/check.mjs` 检查首页；`node scripts/check-diagnosis.mjs` 检查诊断入口、示例切换、图片验证、批量预览、导出、本机记录与响应式布局。需要先运行开发服务器和安装 Playwright Chromium。
