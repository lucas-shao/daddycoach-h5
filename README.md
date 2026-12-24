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

前端不读取 `DC_SESSION` Cookie，不把口令写入 `localStorage`。所有写请求携带 `X-CSRF-Token` 与 `Idempotency-Key`。

## 接口对齐

`src/api/` 已按阶段 0 锁定契约实现统一信封、鉴权、家庭配置、日报、留言与媒体播放。

- 登录前 `GET /auth/csrf`，登录 `POST /auth/login`，复验 `GET /auth/session`
- 家庭配置 `GET /family/settings`，头像经 `POST /media/{mediaId}/playback`
- 日报 `GET /reports/{date}`，同日刷新按 `sourceVersion` 丢弃迟到旧快照
- 留言 `GET/PUT /dad-notes/{date}`，删除 `DELETE /dad-notes/{date}?version=`
- 语音 `POST /dad-notes/{date}/audio`，原声 `GET /incomplete-reasons/{id}/voice`

明天日期只使用服务端 `tomorrow`。爸爸头像缺失时兜底 `/dad.svg`。自动转写开关仅在 `dadNoteTranscriptionAvailable === true` 时展示，转写区仅在非空白 `transcript` 时渲染。

H02 预留端点见 `src/api/h02.ts`。

## 脚本

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## 验证边界

当前可用 Mock 在 Chromium 中预览登录、日报、留言和录音降级。真机 iOS Safari / 微信录音、真实 `DC_SESSION` Cookie 与短效媒体地址，需与后端联调。
