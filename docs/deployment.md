# 部署说明

推荐部署到 Vercel：

1. Fork 本项目
2. 在 Vercel 中导入仓库
3. 配置环境变量（见下表）
4. 点击 Deploy

自托管同样可行，只需保证 Node 环境可跑 `pnpm build && pnpm start`，
并补齐下方的服务端变量（`NEXT_PUBLIC_SUPABASE_*` 缺失时接口直接不可用）。
前置代理必须覆写 `x-forwarded-for`，否则 `password-strength` 限流可被伪造头绕过。

> **Vercel 环境变量三个环境都要配**：Production / Preview / Development 勾选同一批
> `NEXT_PUBLIC_*` 公开变量。Preview 漏配时，PR 预览部署会在 `/api/*` 与页面预渲染阶段报
> `@supabase/ssr: Your project's URL and API key are required` 直接构建失败（生产不受影响），
> 表现为所有 PR 的 Vercel 检查都红、而本地带 `.env.local` 的 `pnpm build` 全绿。

## 环境变量清单

`.env.example` 是唯一权威来源，下面是逐项说明与缺失时的表现。

### 必需（缺失则功能直接不可用）

| 变量 | 用途 | 缺失时 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目地址 | 所有接口 500 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 公开 publishable key（`sb_publishable_` 新格式，进前端 bundle） | 所有接口 500 |

> **登录与权限模型（2026-11 起）**：注册已在 Supabase Dashboard 关闭
> （Authentication → Sign In / Providers → Email → 取消 *Allow new users
> to sign up*），账号仅通过 Authentication → Users → **Add user** 添加，
> 「已登录」即受信任（可进 `/admin`、可写接口）；`ADMIN_EMAILS` 白名单已
> 移除，RLS 写策略放行 `authenticated` 角色（见 `supabase/rls.sql`，
> 2026-11 已在线上库执行）。未受邀的第三方账号 OAuth 登录会被 Supabase
> 以 `signup_disabled` 拒绝、不会入库，登录页会给出提示。
>
> 另有两个**本地运维变量**：`DATABASE_URL`（psql/node 直连改库）与
> `SUPABASE_SECRET_KEY`（`sb_secret_` 密钥，可调 Auth Admin API 批量管理
> 用户）。应用运行时不读取，不进 `.env.example`、不配到 Vercel，
> 均为机密、禁止加 `NEXT_PUBLIC_` 前缀。

### 站点展示（有默认值，缺失则退化）

| 变量 | 用途 | 缺失时 |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | 站点域名 | `layout.tsx（含 OG/Twitter/manifest）` / `sitemap.ts` / `robots.ts` 有 fallback `https://api.baiwumm.com`；**`login/ClientComponent.tsx` 的 OAuth `redirectTo` 没有 fallback，会让 Google/GitHub 登录直接失败** |
| `NEXT_PUBLIC_APP_NAME` | 站点名 | 标题模板出现字面 `undefined` |
| `NEXT_PUBLIC_APP_TITLE` | 站点标题 | OG 图有 fallback，metadata 无 |
| `NEXT_PUBLIC_APP_DESC` | 站点描述 | metadata 为空 |
| `NEXT_PUBLIC_APP_KEYWORDS` | 关键词 | metadata 为空 |

> 版权/作者身份不走 env：展示名固定为 GitHub 用户名，bio 与头像运行时从
> GitHub 账户拉取（缓存一天），单一来源见 `src/lib/author.ts`。

### 备案与统计（缺失则对应入口隐藏或不加载）

| 变量 | 用途 | 缺失时 |
|---|---|---|
| `NEXT_PUBLIC_ICP` | ICP 备案号 | 页脚该项不渲染（已按空值过滤） |
| `NEXT_PUBLIC_GUAN_ICP` | 公网安备 | 同上 |
| `NEXT_PUBLIC_GOOGLE_ID` | Google Analytics | 仅在 `NODE_ENV=production` 且非 Vercel preview 时加载 |
| `NEXT_PUBLIC_CLARITY_ID` | Microsoft Clarity | 同上 |

## Agent 运维指令（免人工 Dashboard）

本地 `.env` 的两个机密密钥是 Agent 做运维的合法通道。**可脚本化的操作
Agent 直接执行，不要推给用户去 Dashboard 手动点**：

| 密钥 | 通道 | Agent 可直接执行 |
|---|---|---|
| `DATABASE_URL` | psql / node `pg` 直连（pooler 事务端口 6543，角色 `postgres`） | 执行 `supabase/*.sql`；核对 `pg_policies` / `pg_proc` / 触发器 / 表行数；RLS 变更与回滚 |
| `SUPABASE_SECRET_KEY` | Supabase Auth Admin API（`/auth/v1/admin/*`，Bearer 密钥） | 列出/创建/删除用户、设置密码；探测注册开关（`POST /auth/v1/signup` 故意用废密码验证返回 `signup_disabled`，不落库） |

硬性约束：

- 两个密钥**只存在于本地 `.env`**：不进仓库、不进 Vercel、不进 CI secrets、
  禁止加 `NEXT_PUBLIC_` 前缀；任何输出（日志/报告/终端回显）不得出现密钥值
- 破坏性操作（删用户、DROP/替换策略、改表结构）执行前必须向用户确认范围
  与清单，执行后立即复核结果
- `auth.users` 是唯一用户账本（没有 public.users / profiles 表）：注册已关闭，
  账号仅经 Admin API 或 Dashboard Add user 进入，登录态即权限（模型说明见
  「环境变量清单」）

仍然必须人工的事项（平台层，Agent 无权限）：Vercel 环境变量、GitHub Actions
secrets、Supabase Dashboard 的 OAuth provider 配置与 Redirect URLs 白名单、
域名/DNS、发版工作流的触发决策。

## CI 与自动发版

仓库有三个 GitHub Actions workflow（`.github/workflows/`）：

| workflow | 触发 | 内容 |
|---|---|---|
| `ci.yml` | push(main) / PR | `lint` + `typecheck` + `test` 三道门禁，轻量回归拦截；生产构建交给 Vercel |
| `dependabot-auto-merge.yml` | dependabot PR | 非 major 更新直接开 GitHub 原生 auto-merge；是否真合仍由 ruleset 的必需检查决定 |
| `release.yml` | push tag `v*` | 本地 `pnpm release` 打出 tag 后触发：校验 tag 落在 main 且版本一致 → lint / typecheck / test / build 复检 → 取 CHANGELOG 对应段落创建 GitHub Release |

### 触发发版（本地一条命令）

发版动作全部在本地完成（为什么必须本地，见下方「发版相关约定」最后一条）：

```bash
pnpm release                       # patch
pnpm exec release-it minor         # minor
pnpm exec release-it major         # major
pnpm exec release-it 3.1.0         # 自定义版本号
```

release-it 一次性完成 版本号 bump → openapi.yaml 同步（after:bump hook）→ CHANGELOG.md →
Release 提交 → annotated tag `v*` → 推送 main 与 tag。tag 推上远端即触发 `release.yml`
做校验、四道门禁复检并创建 GitHub Release。全程**无需 GITHUB_TOKEN**（github 插件已移除）。

### 发版相关约定

- **tag 自 v2.10.0 起带 v 前缀**（`.release-it.json` 的 `git.tagName: "v${version}"` 锁定；
  历史 35 个 tag 与 34 个 Release 已由 `scripts/migrate-tags-v-prefix.mjs` 迁移）。
- **`public/openapi.yaml` 的 `info.version` 不用手改**：`.release-it.json` 的 `after:bump`
  hook 会读 bump 后的 `package.json` 自动写入并纳入 Release 提交
  （`scripts/sync-openapi-version.mjs`，找不到 version 行即中止发版）。
- **Actions secrets**（build 预检需要，均为前端公开值）：
  `NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`、`NEXT_PUBLIC_APP_URL`
  （生产域名 `https://api.baiwumm.com`，供 sitemap/metadata 等构建期内联；
  2026-11 起由 ANON_KEY 迁移为 PUBLISHABLE_KEY，旧 secret 需从 GitHub/Vercel 移除）。
- **发版推送必须本地做**：main ruleset 要求 `Lint / Typecheck / Test` 必需检查，而 GITHUB_TOKEN
  触发的推送不会连带运行任何 workflow（该检查永远出不来），个人仓库 ruleset 又无法把 GitHub Actions
  加进 bypass 名单——所以 release-it 推 main 必须用 owner 身份在本地完成（owner 有 bypass always）。
  `release.yml` 只做不涉及推 main 的部分；创建 GitHub Release 是 API 调用，不受 ruleset 限制。
  Release 提交作者为本地 git 配置的 owner（不再由 `github-actions[bot]` 产生）；`concurrency: release-*` 按 tag 隔离。
  （旧 workflow_dispatch 让 release-it 在 CI 里用 GITHUB_TOKEN 直接推 main，ruleset 上线后必被拒，已废弃。）

## 仓库治理（GitHub 侧配置）

这些配置不在代码里，改动用 `gh api` 直连，**不要只在网页点**（下次核对时以本节为准）。

| 项 | 现状 |
|---|---|
| Ruleset `main` | 禁删除、禁强推；必需检查 `Lint / Typecheck / Test`；维护者（bypass `always`）可直接推 |
| 合并 | squash / merge / rebase 全开；合并后自动删分支；auto-merge 与 update branch 可用 |
| 安全 | Dependabot alerts + 自动安全更新、CodeQL（default setup，weekly）、Secret scanning + push protection、私密漏洞报告 全开 |
| 社区 | Issues + Discussions 开；Wiki 关；`SECURITY.md` / `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` / 模板齐全 |
| 行尾 | `.gitattributes` 强制 LF，覆盖 Windows 的 `core.autocrlf=true` |

改 ruleset 的必需检查名时要与 `ci.yml` 里的 `jobs.<id>.name` 对齐，否则 PR 会永远等一个不存在的检查。
核对命令：

```bash
gh api repos/baiwumm/EasyAPI/rulesets --jq '.[].id'
gh api repos/baiwumm/EasyAPI/rulesets/<id> --jq '.rules'
```

## 构建产物注意

- `src/app/page.tsx` 是 ISR（`revalidate = 300`），后台保存接口/分类后会
  `revalidatePath('/')`，变更最迟在下次访问时生效（F2 已修）。
- `src/app/bing-wallpaper/page.tsx` 是 ISR 24h。`getBingWallpaper()` 已在返回前
  校验地址可解析且带 id，Bing 改返回结构时走缓存兜底不会缓存坏数据（C9 已修）。
- `supabase/rls.sql` 不在构建流程内：2026-11 已在线上库执行过；后续变更
  用本地 `psql "$DATABASE_URL" -f supabase/rls.sql` 直连执行（见
  「Agent 运维指令」），无需开 Dashboard。
- 字体分片产物（78 个 woff2 分片 + `src/app/maple-mono-cn.css`）已随仓库提交，
  只有换字体才需要重跑 `pnpm split-font`。重跑前要手动补 cn-font-split 的原生 DLL
  ——pnpm 会拦 postinstall 下载，npm 包版本（7.4.3）又落后于 GitHub release
  （7.6.8，无 7.4.x tag，作者预期拉 latest 配套）：

  ```bash
  gh release download 7.6.8 --repo KonghaYao/cn-font-split \
    --pattern "libffi-x86_64-pc-windows-msvc.dll" \
    --output node_modules/.pnpm/cn-font-split@7.4.3/node_modules/cn-font-split/dist/libffi-x86_64-pc-windows-msvc.dll
  ```
