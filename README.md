<div align="center">

<img src="./public/cat-icon.svg" alt="MeowBacus Logo" width="88" height="88" />

# MeowBacus · 喵算盘

**科学猫咪每日喂食量计算、自动喂食器排餐与成长曲线追踪工具**  
*Science-based Feline Feeding Calculator, Auto-Feeder Planner & Growth Tracker*

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-D97736.svg)](./LICENSE)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite PWA](https://img.shields.io/badge/PWA-Local--First-5A0FC8?logo=pwa&logoColor=white)](https://vite-pwa-org.netlify.app/)
[![Standards](https://img.shields.io/badge/Nutrition-WSAVA%20%26%20NRC%202006%20%2F%20FEDIAF-2E7D5B)](#科学计算方法)

</div>

---

## ✨ 项目简介

**MeowBacus（喵算盘）** 是一款面向单猫与多猫家庭的 **Local-First PWA（本地优先渐进式 Web 应用）**。它结合国际权威兽医营养学标准（**WSAVA / AAHA** 与 **NRC 2006 / FEDIAF** 双引擎），根据每只猫的出生日期（实时算龄）、绝育状态、体况评分与当前体重，结合猫粮代谢能（`kJ/100g` / `kcal/kg`），自动计算每日推荐喂食克重、智能换算自动喂食器份数与分餐排布，并绘制多维交互式成长图表。

所有数据**完全保存在本地浏览器 IndexedDB** 中，无需注册账号、不依赖任何后端服务器、零隐私泄露，支持 **Windows / macOS / iOS / Android** 跨端离线运行。

---

## 📸 界面预览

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
- **本地持久化、零成本多端运行**
  - 基于 **IndexedDB（Dexie.js）** 本地持久存储，刷新或断网不丢失；支持 **一键固定当前数据为本机默认快照**、**JSON 完整备份导入/导出**、**CSV 兽医体检报表导出** 及 **一键清空为空白账本**。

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

## 🛠️ 快速开始

### 本地运行（需 Node.js 18+）

```bash
# 1. 克隆仓库
git clone https://github.com/GHLYB/MeowBacus.git
cd MeowBacus

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器（同时支持同一 Wi-Fi 下手机扫码/输入局域网 IP 访问）
npm run dev

# 运行营养算法单元测试
npm test

# 构建静态 PWA 生产产物（输出至 dist/）
npm run build
```

> **Windows 快捷方式**：直接双击根目录的 `启动喵算盘.bat` 即可自动检查依赖、启动服务并打开浏览器。

### 免费一键部署到 GitHub Pages（分享给养猫朋友）

本仓库已内置 `.github/workflows/deploy-pages.yml` 自动部署工作流：
1. Fork 或推送本项目至你的 GitHub 仓库（分支名 `main`）；
2. 在仓库进入 **Settings → Pages → Source**，选择 **GitHub Actions**；
3. 推送代码后自动完成单元测试、构建并发布上线！朋友们打开网址后：
   - **iOS (Safari)**：点击底部「分享 → 添加到主屏幕」
   - **Android (Chrome)**：点击菜单「安装应用 / 添加到主屏幕」
   - **Windows / macOS (Chrome / Edge)**：点击地址栏右侧「安装应用」图标

---

## 📂 项目结构

```text
meowbacus/
├── .github/workflows/
│   └── deploy-pages.yml       # GitHub Pages 自动测试与静态部署工作流
├── docs/screenshots/          # README 展示截图
├── public/cat-icon.svg        # PWA 应用图标
├── src/
│   ├── core/nutrition/        # 纯函数兽医营养计算引擎（含完整 Vitest 单测）
│   │   ├── age.ts             # 精准年龄计算
│   │   ├── units.ts           # 能量单位换算 & 营养保证值 ME 估算器
│   │   ├── engine.ts          # WSAVA / FEDIAF / 喂食器排餐 / 防脂肪肝监测
│   │   └── engine.test.ts     # 单元测试
│   ├── storage/               # Local-First 数据层（抽象 StorageAdapter）
│   │   ├── db.ts              # IndexedDB (Dexie.js) + 本机默认快照持久化
│   │   └── seed.ts            # 通用演示数据 & CSV 报表生成器
│   ├── context/               # ThemeContext（深浅主题）& AppContext（全局状态）
│   ├── components/            # 模态框（档案/喂养方案/批量称重/BCS图解）与 EChartBox
│   └── pages/                 # 驾驶舱、成长图表中心、猫咪档案、猫粮库、数据与标准
├── LICENSE                    # GNU AGPLv3 开源许可证
└── 启动喵算盘.bat              # Windows 一键启动脚本
```

---

## ⚠️ 权责声明与免责提示（Disclaimer）

> **请在使用本软件前仔细阅读以下条款：**

1. **非兽医医疗建议声明**  
   本软件的计算模型整理自公开的兽医营养学行业指南（WSAVA、AAHA、NRC 2006、FEDIAF），**仅用于健康猫咪的日常家庭喂养参考，不构成任何形式的兽医诊断、临床处方或医疗建议**。若您的猫咪患有慢性肾病（CKD）、糖尿病、甲状腺功能亢进、下泌尿道综合征、肝胆疾病或出现异常消瘦/厌食/呕吐等症状，请立即就医并在执业兽医师指导下使用处方粮。
2. **个体代谢差异与防脂肪肝安全提示**  
   所有数学公式均只能提供**科学起始参考值**，实际环境中不同猫咪的个体基础代谢率可存在 **±20% 甚至更高**的差异。请每 1–2 周定期称重并结合体况评分（BCS）动态微调喂食量。**严禁对超重猫咪采取断食或剧烈节食**（安全减重速率应控制在每周体重的 **0.5%–1.5%**，切勿超过 2%/周），以免诱发致命性猫急性脂肪肝（Hepatic Lipidosis）。
3. **隐私保护与本地数据责任**  
   本软件为纯前端离线应用（Local-First），**不会收集、追踪或向任何远程服务器上传您与猫咪的数据**。所有档案与历史记录均存储于您个人设备的浏览器本地（IndexedDB / localStorage）。清理浏览器站点数据、卸载浏览器或更换设备前，请主动使用「数据与标准」页的 **导出 JSON 完整备份** 功能妥善保存数据；因未备份导致的数据丢失由用户自行承担。
4. **开源许可与责任限制（GNU AGPLv3）**  
   本项目采用 [GNU Affero General Public License v3.0 (AGPLv3)](./LICENSE) 开源协议发布。任何基于本项目的修改、二次分发或通过网络向他人提供修改后在线服务的行为，均须遵守 AGPLv3 协议条款并同协议开源对应源码。软件按“现状（AS IS）”提供，不附带任何明示或暗示的担保；作者及贡献者不对因使用或无法使用本软件计算结果而导致的任何直接、间接或附带损失承担法律责任。

---

## 🤝 参与贡献

欢迎所有爱猫开发者与宠物营养爱好者提交 **Issue** 或 **Pull Request**！你可以协助：
- 完善更多地区猫粮营养标准或常见主食罐/冻干参数预设；
- 贡献多语言（i18n）翻译；
- 基于已预留的 `StorageAdapter` 接口扩展 WebDAV / 云端加密同步，或封装 Capacitor（iOS / Android）与 Tauri（macOS / Windows）原生安装包。

如果这个小工具帮到了你和你的毛孩子，欢迎点一个 ⭐ **Star** 支持！
