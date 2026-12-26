# DaddyCoach 爸爸手机端 H5

爸爸用手机查看女儿每日总结、回听说明，并给今天或明天的她留言。本仓库覆盖登录、日报、历史切日、周计划与学习详情、留言冲突处理和 H02 设置页。

## 本地开发

需要 Node 22。

```bash
cp .env.example .env
npm ci
npm run dev
```

浏览器打开 `http://localhost:5173`。开发默认进入 Mock 预览。

演示口令：`family-demo`

Mock 业务日固定为 `2026-12-23`，日报内容对齐 05 样稿的中性示例数据，不含真实儿童信息。

## Mock 预览

```bash
VITE_API_MODE=mock npm run dev
```

生产构建预览 Mock：

```bash
VITE_API_MODE=mock npm run build
npm run preview
```

## 与 daddycoach-server 真实联调

先在本机启动后端（默认 `http://127.0.0.1:8080`），再让 H5 走同源代理：

```bash
VITE_API_MODE=real npm run dev
```

浏览器仍打开 `http://localhost:5173`。`/api` 由 Vite `server.proxy` / `preview.proxy` 转到 `VITE_API_PROXY_TARGET`（默认 `http://127.0.0.1:8080`），因此 `credentials: 'include'`、`DC_SESSION` Cookie 与 `X-CSRF-Token` 保持同源。

生产构建默认 `real`，不会因为缺少配置而回退到 Mock。

```bash
VITE_API_MODE=real npm run build
npm run preview
```

## 环境变量

| 变量 | 说明 |
|---|---|
| `VITE_API_MODE` | `mock` 或 `real`。开发默认 `mock`，生产构建默认 `real` |
| `VITE_USE_MOCK` | 兼容旧开关，仅当未设置 `VITE_API_MODE` 时生效 |
| `VITE_API_BASE` | 后端源站，留空则请求同源 `/api/v1` |
| `VITE_API_PROXY_TARGET` | Vite 把 `/api` 代理到该地址，默认 `http://127.0.0.1:8080` |
| `VITE_MOCK_PASSPHRASE` | Mock 口令，默认 `family-demo` |
| `VITE_FEATURE_LEARNING` | 仅当值为 `true` 时开启数学/英文摘要与详情；默认 `false` |

前端不读取 `DC_SESSION` Cookie，不把口令写入 `localStorage`。所有写请求携带 `X-CSRF-Token` 与 `Idempotency-Key`。

## 接口对齐

`src/api/` 按 `api-contract-v1.md` 实现统一信封、鉴权、家庭配置、日报、二级详情、留言、媒体与 H02。

- 登录前 `GET /auth/csrf`，登录 `POST /auth/login`，复验 `GET /auth/session`
- 家庭配置 `GET /family/settings`，头像经 `POST /media/{mediaId}/playback`
- 日报 `GET /reports/{date}`，切日取消在途请求，同日刷新按 `sourceVersion` 丢弃迟到旧快照
- 周计划 `GET /weekly-plans/{weekStart}`
- 数学 / 英文详情 `GET /reports/{date}/math/{id}`、`GET /reports/{date}/english/{id}`（仅 `VITE_FEATURE_LEARNING=true` 时注册路由并请求）
- 留言 `GET/PUT /dad-notes/{date}`，删除 `DELETE /dad-notes/{date}?version=`
- 语音 `POST /dad-notes/{date}/audio`，支持 200 同步与 202 轮询 `GET /jobs/{id}`
- 设置页设备、配对码、隐私确认与家庭数据清空

留言默认可发给服务端 `tomorrow`，也可切换到业务日当天。今天 / 明天各自独立读写 `GET/PUT/DELETE /dad-notes/{targetDate}` 与 `POST /dad-notes/{targetDate}/audio`。爸爸头像缺失时兜底 `/dad.svg`。自动转写开关仅在 `dadNoteTranscriptionAvailable === true` 时展示，转写区仅在非空白 `transcript` 时渲染。桌面录音优先 `audio/mp4`，否则在上传前转成单声道 16kHz 16-bit PCM `audio/wav`，以便 iPad `AVAudioPlayer` 播放。

## 脚本

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## 验证边界

当前可用 Mock 在 Chromium 中预览登录、历史日报、二级详情、留言冲突和设置页。真机 iOS Safari / 微信录音、真实 `DC_SESSION` Cookie 与短效媒体地址，需与后端联调。`prd-v1.3-final.md` 与 `ui-spec-v1.0.md` 未随本仓落盘，页面交互以本次任务说明、05 暖纸视觉和 `daddycoach-server` 中的 `docs/api-contract-v1.md` 为准。
