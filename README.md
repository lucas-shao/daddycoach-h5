# DaddyCoach 爸爸手机端 H5

爸爸用手机查看女儿每日总结、回听说明，并给明天的她留言。本仓库是首版工程骨架与核心页面。

## 本地开发

需要 Node 22。

```bash
cp .env.example .env
npm ci
npm run dev
```

浏览器打开 `http://localhost:5173`。默认进入 Mock 预览。

演示口令：`family-demo`

Mock 业务日固定为 `2026-12-23`，日报内容对齐 05 样稿的中性示例数据，不含真实儿童信息。

## Mock 预览

以下任一条件会启用内置 Mock：

- `VITE_USE_MOCK=true`
- 未配置 `VITE_API_BASE`

生产构建预览：

```bash
VITE_USE_MOCK=true npm run build
npm run preview
```

## 环境变量

| 变量 | 说明 |
|---|---|
| `VITE_USE_MOCK` | `true` 启用演示 Mock |
| `VITE_API_BASE` | 后端源站，留空则请求同源 `/api/v1` |
| `VITE_MOCK_PASSPHRASE` | Mock 口令，默认 `family-demo` |

前端不保存会话 Cookie，不把口令写入 `localStorage`。写请求预留 `X-CSRF-Token` 与 `X-Client-Request-Id`。

## 接口对齐

`src/api/` 按技术方案中的 PRD 3.15 / 4.5.7 / 4.8 预留路径、DTO、校验和错误映射。后端 `api-contract-v1.md` 落盘后，只需调整适配层。

当前预留：

- `POST /auth/login`、`POST /auth/logout`、`GET /auth/session`
- `GET /reports/{date}`
- `GET/PUT/DELETE /dad-notes/{date}`、`POST /dad-notes/{date}/audio`
- `GET /incomplete-reasons/{id}/voice`、`POST /media/{id}/playback`

家庭头像与女儿昵称读取 `family.dadAvatarUrl`、`family.childNickname`，缺失时分别兜底 `/dad.svg` 与「孩子」。爸爸留言默认隐藏自动转写开关；仅当 `capabilities.whisper === true` 时展示，且仅在后端返回非空 `transcript` 时展示转写区。

## 脚本

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## 验证边界

当前可用 Mock 在 Chromium 中预览登录、日报、留言和录音降级。真机 iOS Safari / 微信录音、真实 Cookie 鉴权与短效媒体地址，需等后端契约落盘后联调。
