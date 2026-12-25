# 国际金融 · 全考点刷题室（在线 AI 版）

国际金融期末复习刷题网站：**102 道题、10 个模块、即时判分与解析**，并新增 **AI 联网搜题**。

🌐 **在线访问（GitHub Pages）**：<https://sssisidro88-ctrl.github.io/international-finance-quiz/>

> 这是原离线刷题网站的在线副本；离线版和私有学习资料仓库保持原样，不受影响。

![在线版首页](预览图/线上首页.png)

![AI 联网搜索页](预览图/AI搜索页.png)

## 功能

### 刷题（无需登录、无需 API Key）

- 随机练手感：从 70 道单选、15 道判断中随机抽 10 题；
- 按题型 / 按章节练习；
- 单选、判断选择后立即显示对错、正确答案和解析；
- 10 道简答、5 道计算、2 道论述：先作答，再看带要点的参考答案并自评；
- 错题本（重练答对自动移出）、收藏、学习统计、继续上次；
- 学习进度保存在浏览器 `localStorage`，不上传服务器。

### AI 搜题（需要自己的 OpenRouter API Key）

- **先搜本站题库**：每次提问都会用本地算法匹配相关题，点“练这题”可直接进入练习；
- **联网搜索**：调用 [OpenRouter](https://openrouter.ai) 的 Chat Completions API，并使用其 `web` 搜索插件检索网页；
- **带来源的回答**：显示 Markdown 回答、参考来源链接，以及本次模型的用量信息；
- **多种模型**：默认 `google/gemini-3.1-flash-lite`；选项中包含 **DeepSeek**（`deepseek/deepseek-v4.1-flash-1214`、`deepseek/deepseek-v4-pro-0813`、`deepseek/deepseek-chat`）以及 OpenAI、Gemini 等，也可手动输入其他 OpenRouter 模型 ID；
- **降级模式**：关闭“联网搜索”后只让模型凭已有知识回答，不产生搜索费用；
- **最近搜索**：保存在浏览器本地，可一键重问。

## 如何启用 AI 搜索

1. 登录 [OpenRouter](https://openrouter.ai)，在 [API Keys 页面](https://openrouter.ai/settings/keys) 创建一个 API Key；
2. 打开网站，点击右上角或 AI 页面里的 **“设置 / 配置 Key”**；
3. 粘贴 API Key，点“测试连接”确认可用，再点“保存设置”；
4. 回到 AI 页面输入问题，确认“联网搜索”开关打开，点“AI 搜索”。

**Key 的安全与存储**

- 这是纯静态的 GitHub Pages 网站，没有自己的后端，也不保存你的 Key；
- Key 只存在你浏览器的 `sessionStorage`（默认，仅当前标签页）或 `localStorage`（勾选“在此浏览器记住 Key”时）；
- 浏览器会**直接请求 OpenRouter**；不要在公共电脑勾选记住，使用后可在设置中“清除 Key”；
- 仓库里没有、也不要提交任何 API Key。

**费用提醒**：AI 搜索会在你的 OpenRouter 账户产生费用——包括所选模型调用的 token 费，以及联网搜索插件/引擎的费用（即使使用免费模型，开启联网搜索也可能产生搜索费）。价格以 [OpenRouter 定价](https://openrouter.ai/pricing) 与你的实际账单为准。普通刷题功能完全免费，不依赖 OpenRouter。

## 本地运行

```powershell
python -m http.server 8765
# 浏览器打开 http://127.0.0.1:8765/index.html
```

也可以直接双击 `index.html`。不过某些浏览器在 `file://` 下会阻止跨域 API 请求；使用 AI 搜索时建议通过 `https://` 的 GitHub Pages 页面或 `http://127.0.0.1` 本地服务器打开。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 页面入口 |
| `styles.css` | 全站样式（桌面/手机自适应，含 AI 页面） |
| `app.js` | 刷题逻辑 + AI 搜索配置、请求、Markdown 渲染、题库匹配 |
| `questions.js` | 102 题结构化题库（70 单选、15 判断、10 简答、5 计算、2 论述） |
| `favicon.svg` | 站点图标 |
| `使用说明.md` | 用户向使用说明 |

## AI 请求大致流程

1. 在本地题库里匹配 0–3 道相关题，作为系统提示中的课程口径参考；
2. 仅在“联网搜索”开启时加入 `plugins: [{ id: "web", max_results: 5 }]`；
3. 把问题和课程助教提示词 POST 到 `https://openrouter.ai/api/v1/chat/completions`；
4. 读取 `choices[0].message.content` 并用安全的轻量 Markdown 渲染器展示；
5. 读取 `message.annotations` 里的 `url_citation`，整理为可点击的参考来源。

## 已验证情况

- 102 题题库沿用原版，题库自检 17 项通过；
- JavaScript 语法检查通过；
- 真实 Chrome 检查：首页/导航/AI 页面/设置弹窗/移动端布局、无 Key 提示、本地题库匹配、保存设置、清除 Key；
- 使用**无效 Key 真实请求 OpenRouter**（包括在正式 GitHub Pages 链接上）：浏览器跨域直连成功，正确显示 401 友好错误；
- 使用本地模拟响应验证成功路径：请求体包含模型、课程参考、`web` 搜索插件（5 条）与鉴权头；回答的标题、表格、列表、代码块、行内链接、参考来源、tokens/费用信息均正常渲染；
- 说明：让 AI 正常回答需要你有可用的 OpenRouter Key；仓库不包含任何真实 Key，也无法替未配置 Key 的访客付费调用。
- 线上检查：GitHub Pages 构建 `built`，首页/AI 页/全部静态资源正常返回 200；正式链接已成功加载并显示在线版界面。

## 内容说明

题目和解析来自之前已校对的自制学习资料，依据老师《考试要点》与《国际金融（第七版）》公开配套资源整理。本仓库只包含网页运行所需文件；不包含出版社原版 PPT/资源包、付费电子书或私有学习资料。
