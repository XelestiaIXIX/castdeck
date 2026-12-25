# CastDeck

**面向 ChatGPT、Google Gemini 与 PixAI 的纯本地角色参考图管理与导演提示词助手。**

[![CI](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-MV3-4f46e5.svg)](#安装方式)
[![Zero Backend](https://img.shields.io/badge/Backend-零后端%20%2F%20纯本地-059669.svg)](#隐私与架构)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

[English](README.md) | 简体中文 | [日本語](README.ja.md) | [한국어](README.ko.md)

<p align="center">
  <img src="docs/demo-workflow.svg" alt="CastDeck 工作流演示" width="100%">
</p>

---

## 为什么做 CastDeck？

只要在网页版 AI 工具里画固定角色（OC、漫画分镜、概念设定、连载插图），几乎每天都会踩这四个坑：

1. **反复手动翻图上传**：每开一个新对话都要重新拖拽正脸、侧脸和体型图。
2. **负面词反向召唤**：写一句「不要戴眼镜」，模型反而把眼镜画上去——因为「眼镜」本身就带有强权重。
3. **网页富文本编辑器挑刺**：ProseMirror / Lexical / Quill 会把长文折叠成附件、吃掉空行，或者把上传口藏在懒加载菜单里。
4. **多人同框串特征**：两个人同时出场时，改其中一个人的发色或配饰很容易污染另一个人。

**CastDeck** 完全跑在浏览器本地——**无需后端、无需命令行、无需注册账号**。

---

## 核心特性

<p align="center">
  <img src="docs/ui-overview.svg" alt="CastDeck 弹窗与角色管理界面总览" width="100%">
</p>

- **三站跨平台 DOM 注入引擎（`ChatGPT` / `Gemini` / `PixAI`）**
  - **ChatGPT**：SPA 切换聊天仍精准定位可见输入框与上传口、Markdown 原样回读、可选资料空间指纹复用（带 `dHash` 缩略图比对）、长文粘贴防折叠（≥ 1000 字保持纯文本）。
  - **Google Gemini**：合成指针事件撬开懒加载 `<uploader>` 菜单、两轮节点稳定性校验、Lexical 粘贴写入、Quill 空行 `<p><br></p>` 结构化识别，以及「体型前置防缩水」参考图排序。
  - **PixAI**：自动打开参考图弹窗、6 槽位上限规划与同草稿复用、积分变化提示条，以及上传后自动将 `@图片N` / `@ImageN` 转为原生引用标签。
- **可视化角色母版库（Options Studio）**
  - 拖拽上传 PNG / JPG / WebP / SVG 参考图，支持 `正脸 / 侧脸 / 体型 / 一体 / 配饰` 五类槽位与关键词触发。
  - 前端自动缩放（最长边 2048 px）并计算 SHA-256 指纹，借助 `unlimitedStorage` 存在本地。
  - 内置一键 **加载演示角色（Aria & Kael）**（纯代码生成轻量参考卡），装完 10 秒即可体验完整链路。
  - 支持完整 JSON 备份导出与导入恢复。
- **中英双语导演台（自动跟随浏览器 / 一键切换）**
  - 正交的 **画法 × 光影调性** 配方（用显式替换句式盖掉参考图默认质感）。
  - 镜头视角、相机预设、构图、动作、表情、场景空间、画面比例、生成张数（`n=N`）与自由发挥开关。
  - 支持 **`🎲 随机`**（点击瞬间确定性抽签一次）与 **`🤖 交给模型`**（让模型按原文主动替换呆板棚拍默认，多张时互不重复）。
- **防召唤冲突确认卡片**
  - 原文与角色特征锁冲突时自动弹出右下角浮动卡片。
  - 选 **按原文**：在导演块里直接*抹掉*冲突默认特征，绝不写「不要 X」。
  - 选 **按默认**：干净删除原文里的冲突词，保留母版设定。
  - 支持 **一键全默认**、**继续** 与 **取消**。
- **可选自带 API Key（BYOK）语义查冲突**
  - 默认关闭：开箱走零延迟本地关键词规则，绝不弹出「AI 离线」吓人横幅。
  - 开启后可填入自己的 **OpenAI 兼容接口** 或 **Google Gemini API Key** 做多人主语隔离与语义识别；超时或报错时自动退回本地规则并明确标注。

---

## 安装方式

1. 下载 Release 中的 `castdeck-v0.1.0.zip` 并解压（或直接克隆本仓库）。
2. 打开 `chrome://extensions/`（Brave / Edge 同理）。
3. 打开右上角 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择 `castdeck` 目录。
5. 点击扩展图标 → **管理角色库** → 点击 **加载演示角色（Aria & Kael）**，或上传自己的角色图。
6. 刷新 ChatGPT、Gemini 或 PixAI 页面，在输入框 `+` 旁点击 **导演+参考图**、**只挂参考图** 或 **只写导演词**。

---

## 本地开发与验证

零运行时 npm 依赖，只需 Node.js ≥ 18：

```bash
# 语法检查 + 单元测试
npm test

# manifest、图标与仓库卫生检查
npm run check:hygiene

# 重新生成图标（纯 Node zlib）
npm run generate-icons

# 打包发布压缩包至 dist/castdeck-v0.1.0.zip
npm run package
```

---

## 隐私与架构

- **100% 本地优先**：角色配置与压缩图片仅存储在你的浏览器 `chrome.storage.local`（`unlimitedStorage`）中，确保弹窗、管理页与各站点内容脚本都能无缝共享图片，无需任何后端服务器。
- **最小权限原则**：默认仅申请 `chatgpt.com`、`chat.openai.com`、`gemini.google.com`、`pixai.art`；BYOK 外部 API 权限通过 `optional_host_permissions` 按需动态申请。
- **不自动发送**：插件只负责准备草稿与挂图，永远由你肉眼核对后亲自点击发送。

欢迎查看 [CONTRIBUTING.md](CONTRIBUTING.md) 一起维护各大 AI 网页改版后的选择器适配。

---

## 开源协议

[MIT](LICENSE)
