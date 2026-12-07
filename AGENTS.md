# AGENTS.md

AI agents 在本仓库工作的入口规范。本文件只放「不看就会踩坑」的内容，专题细则按 [docs/README.md](./docs/README.md) 的索引查阅。

## Project

**EasyAPI** — 基于 Next.js（App Router）+ Supabase 的 API 聚合平台（api.baiwumm.com），收录 30+ 个高频接口（每日推荐、随机生成、心灵语录、生活服务等），支持亮暗主题、响应式布局、登录后的接口分类与管理。

技术栈与版本以 `package.json` 为准：Next.js + React + **HeroUI v3** + **Tailwind CSS v4** + Supabase（`@supabase/ssr` / `@supabase/supabase-js`）+ Vitest，包管理 pnpm。

## Commands

| Action | Command |
|---|---|
| 启动开发服务器 | `pnpm dev` |
| 生产构建 | `pnpm build:secrets`（= 注入密钥后 `pnpm build`；本机不保留 `.env.local`，见「密钥」） |
| 本地开发（注入密钥） | `pnpm dev:secrets`；自检 `pnpm secrets:check` |
| 类型检查 | `pnpm typecheck` |
| Lint 检查 / 自动修复 | `pnpm lint` / `pnpm lint:fix` |
| 运行测试 | `pnpm test`（watch：`pnpm test:watch`） |
| 启动生产服务 | `pnpm start` |
| 发布 | `pnpm release`（release-it；**本地执行**，tag 触发 CI 校验并创建 Release） |

## 密钥

环境变量真源是 Infisical 项目 `EasyAPI`（环境 `prod`），本机不保留 `.env` / `.env.local`。

每台新机器（`.infisical.yaml` 已 gitignore，绑定不随仓库同步）：

```bash
npm i -g @infisical/cli
infisical login                                        # 交互式，必须本人执行
infisical init --project-id d1b6fcc1-af63-457a-8d30-6b00ae1b8ebb
pnpm secrets:check                                     # 自检：必需键全部 set
```

需要环境变量的命令用 `pnpm dev:secrets` / `pnpm build:secrets`，其余命令前置
`infisical run --env prod --`（`--env` 默认是 `dev`，漏写会静默取错环境）。`pnpm lint` /
`typecheck` / `test` 不读 env，照旧直接跑。密钥不得进仓库、聊天、日志。

## Architecture

```
src/
├── app/                  # App Router；每个 API 功能一个目录（index.tsx + ClientComponent.tsx）
│   ├── admin/            # 后台管理（apis / categorys 表格 + CRUD）
│   ├── docs/             # 接口文档页：是 Route Handler 而非 page.tsx，渲染 public/openapi.yaml
│   └── login/            # 登录页
├── components/           # 共享组件（一个组件一个目录，入口 index.tsx）
├── hooks/                # use-swr、use-committed-params、use-supabase-user 等
├── lib/                  # 工具（utils、request、icons、server/、supabase/、swr）
├── services/             # Supabase 数据访问（apis、categorys、common）
├── enums/                # enum-plus 枚举（入口 index.ts）
└── typings/              # 全局类型（index.ts；table-types.ts 禁改，见下）
tests/                    # 镜像 src 结构，*.test.ts；eslint 已忽略，但必须过 tsc
supabase/rls.sql          # RLS 策略（线上库已执行；变更/核对用本地 .env 的 DATABASE_URL 直连，见 docs/deployment.md「Agent 运维指令」）
public/openapi.yaml       # 手工维护的 OpenAPI 3.1（/docs 数据源；版本号发版时自动同步）
```

## 硬性约束

1. **HeroUI v3 API（CRITICAL）**：不要套用 v2 记忆里的模式——`<HeroUIProvider>`、`@heroui/theme`、扁平 props 均已废弃。本项目不需要 Provider，组件用 `<Card>` / `<Card.Header>` 这类 **compound 子组件**组合；组件一律从 `@heroui/react` 导入，禁止安装或 import 子包。
2. **UI 只用 HeroUI 构建**：禁止引入其他 UI 库；禁止用 div+CSS 模拟 HeroUI 已有组件（Modal、Dropdown 等）。语义变体用 `primary` / `secondary` / `tertiary` / `danger` / `ghost` / `outline`，不用原始颜色；事件优先 `onPress` 而非 `onClick`。
3. **样式只用 Tailwind CSS**：禁止内联样式或 CSS-in-JS；主题走 CSS 变量 + `oklch`（亮暗由 next-themes 切换），`globals.css` 里 `@import 'tailwindcss'` 必须在 `@heroui/styles` 之前。
4. **客户端数据获取必须走 SWR**（封装见 `src/hooks/use-swr.ts`）；带查询参数的页面一律 `useCommittedParams` + `[pathname, params]` 作为 key（细则见 `docs/code-standards.md`）。
5. **Supabase 操作必须经过 RLS**。
6. **新增 API 页面**：`index.tsx`（server component 数据获取 + 布局）+ `ClientComponent.tsx`（'use client' 交互），并同步补 `public/openapi.yaml`（细则见 `docs/api-docs.md`）。
7. **改 `src/lib` 与 `src/app/api` 逻辑必须配套 `tests/` 下同名路径的测试**（细则见 `docs/code-standards.md`）。
8. **代码产出遵循 `vercel-react-best-practices` Skill**（`.agents/skills/vercel-react-best-practices`，性能与正确性硬规范，以 Skill 原文为准、勿凭记忆转述）；规则库之间冲突时提问等人工裁决，不得擅自决定。
9. 命名与类型：路由目录 kebab-case（`random-avatar`），组件目录 PascalCase（`UserAvatar`）且入口 `index.tsx`；中文注释；类型集中放 `src/typings/index.ts`，页面内部类型就近声明。

## 禁止修改的文件

`src/typings/table-types.ts`、`eslint.config.mjs`、`next.config.ts`。确需改动时**先提问等人工裁决**，不得擅自修改。`src/lib/supabase/*.ts` 可修改，但须谨慎并配套测试。

## 提交前门禁

四道全绿才能提交，任一不过不要提：`pnpm lint`（以 0 warning 为准）、`pnpm typecheck`、`pnpm test`、`pnpm build`。细则见 `docs/code-standards.md`。

- `pnpm build` 需要 env：不带注入时会在 `/api/*` 与页面预渲染阶段报 `@supabase/ssr: Your project's URL and API key are required`，本机一律跑 `pnpm build:secrets`（本机不保留 `.env.local`，密钥见「密钥」节）。
- CI 兜底：push(main)/PR 自动跑 lint/typecheck/test；发版在本地 `pnpm release`（owner 身份推 main，绕过 ruleset），tag 触发 Release workflow 做校验 / 四道复检并创建 GitHub Release。细则见 `docs/deployment.md` 的「CI 与自动发版」。

## 提交信息规范

所有项目提交（含本文档所属仓库）统一遵循 `ai-commit-trailer` skill：

- 提交信息用 Conventional Commits（feat / fix / docs / test / chore / refactor，scope 用目录或模块名）。
- **AI 参与**的提交必须带 trailer：正文后空一行追加连续 trailer 块，`Co-authored-by` 与
  `Assisted-by` **各自独占一行**；`Co-authored-by` 只写产品名与 registry 邮箱（模型名不进这里），
  模型名只进 `Assisted-by` 的 `host:model`；纯人工改动不加 trailer。
- 具体写法、身份表与校验流程以 `ai-commit-trailer` skill 为唯一规范，本文不重复其定义；身份按
  实际运行本次会话的产品匹配其 `references/agents.json`，不得照抄其它产品。
- 提交前用该 skill 的 `normalize.mjs check --message <文件>` 自检，exit 0 才算通过（`fix --write`
  可自动归位 trailer）。

## Windows 本地坑

- **lint 冒出上万条 `Delete ␍`**：本机 `core.autocrlf=true` 把 LF 检出成 CRLF 所致
  （仓库已加 `.gitattributes`（`* text=auto eol=lf`）从源头修；老工作区需
  `git add --renormalize .` 后提交一次才能真正落地）。判 lint 是否干净看
  **去掉 `prettier/prettier` 后还剩几条**：`pnpm exec eslint src -f json` 过滤即可。
- **`src/app/opengraph-image.tsx` 的 img 告警**：Windows 平台误报（CI 判定正常且该文件本就被规则豁免），忽略即可；**不要加** `eslint-disable @next/next/no-img-element`（CI 会报 unused）。GridReveal 的行级豁免是真命中，保留。
- 其余踩坑按主题查：password-strength 测试词库 → `docs/code-standards.md`；HeroUI `render` 用法 → `docs/ai-tooling.md`；换字体补原生 DLL → `docs/deployment.md`。

## 文档索引

| 时机 | 文档 |
|---|---|
| 每次开工前（认领待办） | `docs/backlog.md` |
| 改 `/api/*` 前后 | `docs/api-docs.md` |
| 写代码前 / 提交前 | `docs/code-standards.md` |
| 查 HeroUI 用法、Skill、MCP | `docs/ai-tooling.md` |
| 部署、环境变量、发版、仓库治理 | `docs/deployment.md` |
| 贡献流程、行为准则、安全问题上报 | `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` / `SECURITY.md` |
| 改库 / 管理用户 / 密钥运维（免人工 Dashboard） | `docs/deployment.md` 的「Agent 运维指令」 |
| 升级依赖前 | `docs/upgrades.md` |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
