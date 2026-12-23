<div align="center">

<img src="./public/cat-icon.svg" alt="MeowBacus Logo" width="88" height="88" />

# MeowBacus · 喵算盘

**科学猫咪每日喂食量计算、自动喂食器排餐与成长曲线追踪工具**  
*Science-based Feline Feeding Calculator, Auto-Feeder Planner & Growth Tracker*

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-D97736.svg)](./LICENSE)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA + SQLite](https://img.shields.io/badge/Mode-PWA%20%2B%20SQLite%20LAN%20Sync-5A0FC8?logo=sqlite&logoColor=white)](#两种部署模式对比)
[![Standards](https://img.shields.io/badge/Nutrition-WSAVA%20%26%20NRC%202006%20%2F%20FEDIAF-2E7D5B)](#科学计算方法)

</div>

---

## ✨ 项目简介

**MeowBacus（喵算盘）** 是一款面向单猫与多猫家庭的科学喂养管理工具，采用 **一套代码 · 双模式自适应架构**：
- **便携单端模式（Static PWA）**：零服务器、纯浏览器本地 IndexedDB 离线存储，打开 GitHub Pages 网址即可在 iOS / Android / macOS / Windows 添加到主屏幕离线使用；
- **家庭主机同步模式（SQLite 后端）**：基于 Node.js 22+ 原生内置 `node:sqlite`（零 C++ 编译依赖），支持 **Windows / macOS / Linux / NAS（Docker Compose）** 通用部署，数据持久化落盘至硬盘 `data/meowbacus.sqlite`（WAL 模式 + 自动滚动备份），同一 Wi-Fi 下全屋手机/iPad/电脑实时共享同步！

核心算法结合国际权威兽医营养学标准（**WSAVA / AAHA** 与 **NRC 2006 / FEDIAF** 双引擎），根据每只猫的出生日期（实时算龄）、绝育状态、体况评分与当前体重，结合猫粮代谢能（`kJ/100g` / `kcal/kg`），自动计算每日推荐喂食克重、智能换算自动喂食器份数与分餐排布，并绘制多维交互式成长图表。

---

## 📸 界面预览

> 以下展示图为**家庭主机 SQLite 同步模式**下的实机截图（右上角自动显示 `● SQLite 硬盘同步（局域网共享）` 与手动同步按钮；在 GitHub Pages 等静态部署环境下将自动切换为 `● 便携模式 · 浏览器本地存储`）。

### 深色模式 · 今日科学喂食驾驶舱（默认主题）
> 支持实时输入体重动态试算、查看透明计算链路、自动喂食器按份排餐与单袋余粮天数预估。

![今日科学喂食驾驶舱（深色模式）](./docs/screenshots/dashboard-dark.png)

### 多维交互式图表中心（ECharts）
> 涵盖体重–喂食量多阶段理论关系图（含猫咪实时坐标）、2 月龄→14 岁全生命周期演变仿真、单猫实测成长双轴图与多猫同龄对齐对比图，均支持导出高清 PNG。

![多维交互式图表中心（深色模式）](./docs/screenshots/charts-dark.png)

### 浅色模式 · 清爽日间视图
> 顶部一键切换深色 / 浅色模式并自动记忆，ECharts 图表与导出图片背景同步联动。

![浅色模式视图](./docs/screenshots/dashboard-light.png)

---

## 🚀 核心特性

- **权威双引擎营养算法**
  - 默认采用 **WSAVA / AAHA** 临床体系，支持一键切换对比 **NRC 2006 / FEDIAF** 科研体系，同时给出双体系安全参考区间。
  - 独创**幼猫月龄平滑插值曲线**：按精确天龄连续过渡生命阶段系数 $K$，彻底消除传统分段表在满 4 / 8 / 12 月龄当天克重断崖式跳变的问题。
- **全喂养场景与自动喂食器适配**
  - 支持 **纯干粮、干湿混喂、双粮/7 日渐进换粮过渡、纯湿粮/主食冻干** 以及 **零食 10% 热量扣减**。
  - **自动喂食器按份出粮引擎**：自定义每份克重（如 `10g/份`）与每日餐数，自动凑整、计算每日克重误差、顺应猫咪晨昏习性分配各餐份数，并在半份误差较大时给出**单/双日交替平滑建议**。
- **通用化按需勾选模块（不写死任何特例）**
  - 每只猫可独立按需勾选：`幼猫平滑插值`、`大型晚熟品种（生长期延至 18 月龄）`、`BCS 9 分制体况管理（超重按理想体重算 RER）`、`高龄（>11 岁）消化率补偿`、`孕产期模式（妊娠/哺乳）`、`个体代谢微调系数（0.75–1.30）`。
- **防猫咪急性脂肪肝安全护栏**
  - 自动监测相邻称重记录：周均减重 $> 1.5\%$ 触发温和提醒，$> 2.0\%$ 或目标热量低于 $0.8 \times \text{RER}$ 立即触发红色高危警告。
- **实用猫粮代谢能工具**
  - 录入代谢能支持 `kJ/100g`、`kcal/kg`、`kcal/100g` 自由切换并自动换算；内置**包装成分表 ME 估算器**（改良阿特沃特法 & NRC 2006 猫专用公式）。
- **双模式自适应存储 & 100% 全量无缝迁移**
  - 前端启动时自动探测 `/api/health`：检测到 SQLite 后端自动进入**家庭主机局域网同步模式**，否则静默回落至**浏览器本地 IndexedDB 便携模式**。
  - **JSON 完整备份（v2）100% 覆盖全部 6 大模块**：猫咪档案及特殊勾选项、猫粮代谢能库、喂食器与混喂方案、全部历史称重与推荐克重快照、成长里程碑事件、以及深浅界面主题偏好；便携版与 SQLite 主机版之间可随时无损互导。
  - 支持 **一键固定当前数据为默认快照**、**从浏览器一键迁移已有数据至 SQLite 硬盘**、**CSV 兽医体检报表导出** 及 **一键清空为空白账本**。

---

## 🧮 科学计算方法

### 1. 基础静息能量需求（RER）
采用全年龄精确指数公式（避免线性公式对 $<2\text{ kg}$ 幼猫误差过大的问题）：
$$\text{RER (kcal/天)} = 70 \times \text{BW}_{\text{基准}}^{0.75}, \qquad \text{RER (kJ/天)} = \text{RER (kcal/天)} \times 4.184$$

### 2. 每日能量需求（DER）双体系对照

| 体系 | 适用阶段 | 核心公式 |
| :--- | :--- | :--- |
| **WSAVA / AAHA**<br>（默认临床体系） | 幼猫（0–12 月，大型猫 18 月） | $\text{DER} = \text{RER} \times K(\text{月龄}, \text{绝育})$，按天龄平滑插值（未绝育 `2.5→1.4`，已绝育 `2.15→1.2`） |
| | 成年已绝育（室内常规 / 低活跃） | $1.2 \times \text{RER}$ / $1.0 \times \text{RER}$ |
| | 成年未绝育 | $1.4 \times \text{RER}$（区间 `1.4–1.6`） |
| | 减重期（BCS ≥ 6） | $0.8 \times \text{RER}_{\text{理想体重}}$（理想体重估算：$\text{BW} \div [1 + 0.10 \times (\text{BCS} - 5)]$） |
| | 初老（7–11 岁）/ 高龄（>11 岁） | $1.1 \times \text{RER}$ / 勾选消化率补偿后 $1.3 \times \text{RER}$（预防老年肌少症） |
| **NRC 2006 / FEDIAF**<br>（科研可选对照） | 成年室内已绝育 / 活跃未绝育 | $75 \times \text{BW}^{0.67}\text{ kcal/天}$ / $100 \times \text{BW}^{0.67}\text{ kcal/天}$ |
| | 幼猫动态生长 | $100 \times \text{BW}^{0.67} \times 6.7 \times (e^{-0.189p} - 0.66)$，$p = \text{BW} / \text{BW}_{\text{成年}}$ |

### 3. 每日喂食克重换算
$$\text{每日主粮克重 (g)} = \frac{\text{DER (kJ/天)} - E_{\text{零食/湿粮 (kJ)}}}{\text{主粮代谢能 (kJ/100g)}} \times 100$$

---

## 🛠️ 两种部署模式对比 & 快速开始

| 对比维度 | 模式 A：便携单端模式（Static PWA） | 模式 B：家庭主机同步模式（SQLite + 局域网共享） |
| :--- | :--- | :--- |
| **适用人群** | 仅手机单端使用、零门槛试用、或直接打开在线网址的朋友 | 有电脑 / 树莓派 / NAS 的多猫家庭，追求硬盘固化与全家多设备同步 |
| **数据存储位置** | 设备浏览器本地 IndexedDB（离线可用） | 主机硬盘 `data/meowbacus.sqlite`（WAL + 自动滚动备份，清浏览器不丢） |
| **多设备同步** | 单机隔离（支持 JSON 100% 全量导出/导入迁移） | 同一 Wi-Fi 下手机 / iPad / 电脑打开局域网地址**实时共享同步** |
| **跨平台支持** | Windows / macOS / iOS Safari / Android Chrome | Windows / macOS / Linux / 群晖 / 威联通 / 飞牛 / 极空间 / 绿联 / Unraid |

---

### 方式一：家庭主机完整部署（SQLite 硬盘存储 + 局域网手机同步）

#### 1. 电脑 / 服务器直接运行（需 Node.js 22.5+，零 C++ 编译依赖）

```bash
# 1. 克隆仓库
git clone https://github.com/GHLYB/MeowBacus.git
cd MeowBacus

# 2. 安装构建依赖并构建前端
npm install
npm run build

# 3. 启动家庭主机 SQLite 服务（默认监听 0.0.0.0:3080）
npm run server
```

* **Windows 快捷方式**：直接双击根目录的 **`启动家庭主机版.bat`**，自动构建并启动 SQLite 服务，控制台会打印本机地址与局域网手机访问地址（如 `http://192.168.x.x:3080`）。
* **macOS / Linux 快捷方式**：运行 `bash start-server.sh`（支持 `PORT=3080 DATA_DIR=./data` 自定义）。

#### 2. NAS / Docker Compose 一键部署（群晖 / 威联通 / 飞牛 / 极空间 / 绿联通用）

```bash
git clone https://github.com/GHLYB/MeowBacus.git
cd MeowBacus
docker compose up -d
```

* 默认映射端口 `3080:3080`，并将宿主机 `./data` 挂载至容器 `/app/data`，持久化保存 `meowbacus.sqlite` 与 `backups/` 自动滚动备份（镜像基于 `node:22-slim`，支持 `amd64` 与 `arm64` 全架构）。

> **局域网安全提示**：家庭主机模式默认面向家庭可信局域网（LAN）免密共享，**请勿将 3080 端口无鉴权直接暴露至公网**；如需远程访问，建议通过 Tailscale / WireGuard 组网或反向代理配置访问认证。

---

### 方式二：便携在线 PWA（GitHub Pages 免费部署）

本仓库已内置 `.github/workflows/deploy-pages.yml` 自动部署工作流：
1. Fork 或推送本项目至你的 GitHub 仓库（分支名 `main`）；
2. 在仓库进入 **Settings → Pages → Source**，选择 **GitHub Actions**；
3. 推送代码后自动完成前后端测试、构建并发布上线！打开网址后：
   - **iOS (Safari)**：点击底部「分享 → 添加到主屏幕」
   - **Android (Chrome)**：点击菜单「安装应用 / 添加到主屏幕」
   - **Windows / macOS (Chrome / Edge)**：点击地址栏右侧「安装应用」图标

### 本地开发与测试命令

```bash
npm run dev          # 前端热更新开发（自动代理 /api 至 3080）
npm test             # 运行营养算法单元测试 (Vitest)
npm run test:server  # 运行 SQLite 后端与 API 集成测试
npm run test:all     # 运行全部前后端测试
```

---

## 📂 项目结构

```text
meowbacus/
├── .github/workflows/
│   └── deploy-pages.yml       # GitHub Pages 自动测试与静态部署工作流
├── docs/screenshots/          # README 展示截图
├── public/cat-icon.svg        # PWA 应用图标
├── server/                    # 家庭主机后端（零第三方编译依赖）
│   ├── sqliteStore.mjs        # Node 22+ 原生 node:sqlite (WAL + 自动滚动备份)
│   ├── index.mjs              # 轻量 HTTP API + 静态前端一体化托管服务
│   └── sqlite.test.mjs        # SQLite 持久化与 API 集成测试
├── src/
│   ├── core/nutrition/        # 纯函数兽医营养计算引擎（含完整 Vitest 单测）
│   │   ├── age.ts             # 精准年龄计算
│   │   ├── units.ts           # 能量单位换算 & 营养保证值 ME 估算器
│   │   ├── engine.ts          # WSAVA / FEDIAF / 喂食器排餐 / 防脂肪肝监测
│   │   └── engine.test.ts     # 单元测试
│   ├── storage/               # 双模式自适应数据层（统一 StorageAdapter 接口）
│   │   ├── db.ts              # IndexedDB (Dexie.js) 便携模式存储
│   │   ├── serverStorage.ts   # SQLite 家庭主机 HTTP 存储客户端
│   │   ├── runtime.ts         # /api/health 自动探测与引擎切换
│   │   └── seed.ts            # 通用演示数据 & CSV 报表生成器
│   ├── context/               # ThemeContext（深浅主题）& AppContext（全局状态）
│   ├── components/            # 模态框（档案/喂养方案/批量称重/BCS图解）与 EChartBox
│   └── pages/                 # 驾驶舱、成长图表中心、猫咪档案、猫粮库、数据与标准
├── Dockerfile                 # 多阶段容器镜像（支持 amd64 / arm64 NAS）
├── docker-compose.yml         # NAS / Docker 一键编排文件
├── LICENSE                    # GNU AGPLv3 开源许可证
├── 启动家庭主机版.bat          # Windows 一键启动 SQLite 局域网同步版
├── start-server.sh            # macOS / Linux 一键启动 SQLite 局域网同步版
└── 启动喵算盘.bat              # Windows 便携开发启动脚本
```

---

## ⚠️ 权责声明与免责提示（Disclaimer）

> **请在使用本软件前仔细阅读以下条款：**

1. **非兽医医疗建议声明**  
   本软件的计算模型整理自公开的兽医营养学行业指南（WSAVA、AAHA、NRC 2006、FEDIAF），**仅用于健康猫咪的日常家庭喂养参考，不构成任何形式的兽医诊断、临床处方或医疗建议**。若您的猫咪患有慢性肾病（CKD）、糖尿病、甲状腺功能亢进、下泌尿道综合征、肝胆疾病或出现异常消瘦/厌食/呕吐等症状，请立即就医并在执业兽医师指导下使用处方粮。
2. **个体代谢差异与防脂肪肝安全提示**  
   所有数学公式均只能提供**科学起始参考值**，实际环境中不同猫咪的个体基础代谢率可存在 **±20% 甚至更高**的差异。请每 1–2 周定期称重并结合体况评分（BCS）动态微调喂食量。**严禁对超重猫咪采取断食或剧烈节食**（安全减重速率应控制在每周体重的 **0.5%–1.5%**，切勿超过 2%/周），以免诱发致命性猫急性脂肪肝（Hepatic Lipidosis）。
3. **隐私保护与本地数据责任**  
   本软件严格遵循隐私优先原则，**不会收集、追踪或向任何第三方远程服务器上传您与猫咪的数据**：
   - **便携单端模式（PWA）**：所有档案与历史记录均存储于您个人设备的浏览器本地（IndexedDB / localStorage），清理浏览器站点数据、卸载浏览器或更换设备前请主动导出 JSON 完整备份；
   - **家庭主机模式（SQLite）**：数据存储在您自己掌控的电脑 / NAS 硬盘 `data/meowbacus.sqlite` 中（含 `data/backups/` 自动滚动备份），请妥善管理内网访问权限与硬盘备份；因未备份或不当公网暴露导致的数据丢失/泄露由用户自行承担。
4. **开源许可与责任限制（GNU AGPLv3）**  
   本项目采用 [GNU Affero General Public License v3.0 (AGPLv3)](./LICENSE) 开源协议发布。任何基于本项目的修改、二次分发或通过网络向他人提供修改后在线服务的行为，均须遵守 AGPLv3 协议条款并同协议开源对应源码。软件按“现状（AS IS）”提供，不附带任何明示或暗示的担保；作者及贡献者不对因使用或无法使用本软件计算结果而导致的任何直接、间接或附带损失承担法律责任。

---

## 🤝 参与贡献

欢迎所有爱猫开发者与宠物营养爱好者提交 **Issue** 或 **Pull Request**！你可以协助：
- 完善更多地区猫粮营养标准或常见主食罐/冻干参数预设；
- 贡献多语言（i18n）翻译；
- 基于已预留的 `StorageAdapter` 接口（目前已内置 IndexedDB 便携模式与 SQLite 主机模式），继续扩展 WebDAV / 云端加密同步，或封装 Capacitor（iOS / Android）与 Tauri（macOS / Windows）原生安装包。

如果这个小工具帮到了你和你的毛孩子，欢迎点一个 ⭐ **Star** 支持！
