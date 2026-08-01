# FitTracker

![License](https://img.shields.io/badge/license-MIT-green.svg)
![Expo](https://img.shields.io/badge/Expo-55-000020?logo=expo)
![React Native](https://img.shields.io/badge/React%20Native-0.83-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)
![SQLite](https://img.shields.io/badge/SQLite-local--first-003B57?logo=sqlite)

**中文**

FitTracker 是一个本地优先的 AI 健身 App，基于 Expo、React Native、TypeScript 和 SQLite 构建。  
它想解决的问题很直接：少一点课程推销和订阅套路，多一点真正围绕训练、饮食、跑步和持续调整的实用能力。

这个项目的核心不是把 AI 当成噱头，而是把 AI 放在一个完整闭环里：

1. 生成训练计划
2. 记录真实完成情况
3. 用真实反馈推动下一轮调整

**English**

FitTracker is a local-first AI fitness app built with Expo, React Native, TypeScript, and SQLite.  
The goal is simple: less subscription-first product design, more practical tooling around training, nutrition, running, and iterative adjustment.

The app treats AI as part of a real feedback loop:

1. generate a plan
2. log what actually happened
3. use real data to improve the next plan

## Highlights / 亮点

- AI workout planning with exercise-level daily detail  
  AI 训练计划细化到每天动作、组数和次数
- Configurable 7 / 14 / 28 day plan generation  
  支持 7 / 14 / 28 天周期生成
- Per-exercise workout logging with sets, reps, weight, and notes  
  支持逐动作记录完成组数、次数、重量和备注
- Meal logging via manual entry, camera, and photo library recognition  
  支持手动记录、拍照识别、相册识别
- Running tracking with time, distance, pace, and route points  
  支持跑步时间、距离、配速和轨迹点记录
- Automatic e1RM / PR / volume stats with trend charts  
  自动估算 e1RM、识别个人纪录（重量/容量/1RM）、统计训练容量与趋势图
- Progressive overload suggestions and workout streaks  
  渐进超负荷建议与连续打卡统计
- Local-first data storage with secure local API key handling  
  数据本地优先，API Key 使用本地安全存储

## Why This Project / 为什么做这个项目

**中文**

很多健身产品更像内容平台、课程平台或者订阅平台。  
FitTracker 想做的是另一种路径：把用户自己的训练和记录数据留在本地，把 AI 当成计划和分析层，而不是把用户体验建立在“先付费、再解锁基础功能”上。

**English**

Many fitness products are optimized for content delivery, subscriptions, or course packaging.  
FitTracker takes a different approach: keep user data local, use AI as a planning and analysis layer, and treat structured personal records as the real source of truth.

## Current Scope / 当前功能范围

### Training / 训练

- current plan view / 当前计划页
- day detail and check-in / 单日详情与打卡
- exercise-level completion logging / 动作级完成记录
- local fallback plan when AI fails / AI 失败时自动回退本地详细计划

### Stats / 统计

- dedicated 6th tab / 独立「统计」Tab
- e1RM estimation (Epley) and automatic PR detection / e1RM 估算与自动 PR 识别
- weekly / monthly training volume / 周/月训练容量
- per-exercise history with SVG trend charts / 逐动作历史与趋势图
- progressive overload suggestions / 渐进超负荷建议
- workout streak / 连续打卡统计

### Nutrition / 饮食

- meal timeline / 饮食时间线
- calorie and macro summary / 热量与三大营养素汇总
- manual entry / 手动录入
- AI food image recognition / AI 食物识别
- camera + photo library support / 拍照与相册识别

### Running / 跑步

- run dashboard / 跑步主页
- GPS-based tracking / GPS 跑步记录
- elapsed time, distance, and pace / 时间、距离、配速
- route-point persistence / 轨迹点存储
- Baidu Map integration hooks reserved / 已预留百度地图接入接口

### Profile & Settings / 个人资料与设置

- body baseline entry / 身体基础信息
- goal settings / 目标设置
- AI provider settings / AI 服务商设置
- app-level settings / 应用级设置

## Tech Stack / 技术栈

- Expo 55
- React Native 0.83
- React 19
- Expo Router
- TypeScript
- Expo SQLite
- Expo Secure Store
- Expo Location
- Expo Image Picker

## Architecture / 架构概览

### App Layer / 页面层

`app/` contains Expo Router screens and navigation structure.  
`app/` 目录负责 Expo Router 页面与导航结构。

- `app/(tabs)/`: main tab experience
- `app/logs/`: logging-related pages
- `app/profile/`: profile and goal pages
- `app/settings/`: AI and app settings
- `app/run/`: active running flow

### Data Layer / 数据层

`src/database/` owns the SQLite schema and service layer.  
`src/database/` 负责 SQLite 表结构与服务封装。

- [`schema.ts`](./src/database/schema.ts): database schema
- `services/`: table-specific service classes
- `services/index.ts`: service container

Main persisted domains:

- user profile / 用户资料
- goal profile / 目标信息
- workout plans and completions / 训练计划与完成记录
- food entries and AI food analysis / 饮食记录与 AI 识别结果
- run sessions and route points / 跑步记录与轨迹点
- AI plan versions and adjustment events / AI 计划版本与调整事件

### Shared Layer / 共享层

`src/shared/` contains reusable UI, hooks, constants, types, and utilities.  
`src/shared/` 提供公共组件、Hooks、常量、类型和工具函数。

## Repository Layout / 仓库结构

```text
app/                    Expo Router screens
assets/                 icons and splash assets
docs/                   product and schema notes
src/database/           SQLite schema and services
src/features/           feature modules
src/shared/             shared UI, hooks, types, and utils
app.json                Expo app config
eas.json                EAS build config
package.json            scripts and dependencies
```

## Getting Started / 本地运行

### Requirements / 环境要求

- Node.js 20+
- npm
- Android Studio / Android SDK
- Android device or emulator

### Install / 安装依赖

```bash
npm install
```

The repo includes `.npmrc` with `legacy-peer-deps=true`.  
仓库内已包含 `.npmrc`，用于减少本地安装依赖时的 peer dependency 问题。

### Start / 启动开发环境

```bash
npm run start
```

### Run On Android / 在 Android 上运行

```bash
npx expo run:android
```

### Build Release APK / 本地构建 Release APK

```powershell
cd android
.\gradlew.bat assembleRelease
```

### Quality Gates / 质量检查

```bash
npm run typecheck   # TypeScript 严格检查
npm run lint        # ESLint
npm test            # Jest 单元测试（日期工具与统计引擎）
npm run format:check # Prettier 格式检查
```

## Stats Engine / 统计引擎

FitTracker 根据打卡记录自动计算训练数据，无需手动标记：

- **e1RM**：Epley 公式 `重量 × (1 + 次数/30)`，仅对 1–15 次力量动作估算
- **PR 自动识别**：重量、预估 1RM、训练容量，超过历史最佳时自动弹出「新纪录」
- **训练容量**：`重量 × 次数 × 组数`，按日 / 周 / 月聚合
- **渐进超负荷**：上次达到计划次数上限时，建议下次 +2.5kg 或 +5%
- **连续打卡**：训练或跑步完成日连续天数

纯计算逻辑位于 `src/shared/stats/`，全部有单元测试覆盖。

## AI Integration / AI 接入说明

FitTracker uses OpenAI-compatible `chat/completions` style APIs through configurable provider settings.  
FitTracker 通过可配置的 OpenAI-compatible `chat/completions` 接口接入不同 AI 服务商。

Current provider presets / 当前内置 provider:

- Kimi
- MiMo
- MiniMax

Current AI usage / 当前 AI 用途:

- workout plan generation / 训练计划生成
- food image analysis / 食物图片识别

### Storage Model / 存储原则

- API keys are stored locally with `expo-secure-store`
- Provider settings are stored locally
- Accepted AI outputs can be versioned into SQLite
- User-confirmed records remain the source of truth

API Key 使用 `expo-secure-store` 本地安全存储；  
用户确认后的记录始终是真实数据来源，AI 结果只是建议或中间产物。

## Open Source Notes / 开源说明

- No API key is included
- No cloud backend is included
- No remote sync is currently implemented
- Build artifacts and local private config are ignored

仓库中不包含 API Key、云端后端或远程同步能力；  
构建产物和本地私有配置已通过 `.gitignore` 排除。

## Documentation / 文档

- [App Navigation V2](./docs/app-navigation-v2.md)
- [Database Schema V2](./docs/database-schema-v2.md)
- [Contributing](./CONTRIBUTING.md)

## Limitations / 当前边界

- AI quality depends on provider latency and model quality
- no cloud sync yet
- running background behavior can still be improved
- food recognition may still require manual confirmation

## Roadmap / 后续计划

- better AI adjustment based on completion history / 基于完成历史的 AI 计划动态调整
- plan history review and clearer weekly summary / 计划历史回顾与更清晰的周报
- stronger map rendering for running routes / 跑步轨迹地图渲染
- better nutrition parsing and confirmation UX / 更好的营养解析与确认体验
- more robust AI diagnostics and validation / 更完善的 AI 诊断与校验

## License

MIT. See [LICENSE](./LICENSE).
