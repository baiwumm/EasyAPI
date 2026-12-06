# 修复计划（2026-12 审计）

配套审计报告：[`audit-2026-12.md`](./audit-2026-12.md)。本文件是**执行清单**，按下方顺序逐项推进。

## 执行约定

- 每项独立提交（Conventional Commits + `ai-commit-trailer` trailer），**一项一提交**。
- 每项完成后必须跑该「验收标准」列指定的测试，**全绿才打钩**；未通过则保持 `⬜` 并在「状态」列写失败原因。
- 改 `src/lib` / `src/app/api` 的项必须配套 `tests/` 同名路径测试（AGENTS.md 约束 7）。
- 改 `/api/*` 校验逻辑的项必须同步 `public/openapi.yaml`（`docs/api-docs.md`）。
- **全程不 push**。推送等 owner 明确指令。
- 状态图例：`⬜` 待做 · `🔧` 进行中 · `✅` 已完成并提交 · `⏸️` 等 owner 决策 · `❌` 失败

---

## 第一部分 · 可直接执行（不阻塞、收益明确）

### 1.1 修复 `cross-spawn` / `minimatch` 安全告警 `✅`

- **审计编号**：H1
- **修复内容**：`pnpm update cross-spawn minimatch --recursive` 刷新锁文件到 `cross-spawn ≥7.1.1`、`minimatch ≥11.0.10`。不改 `package.json`。
- **验收标准**：
  1. `pnpm audit` 输出 `critical: 0, high: 0`
  2. `pnpm lint && pnpm typecheck && pnpm test && pnpm build` 四道全绿
- **风险**：极低。仅 dev 依赖链，不进运行时 bundle。
- **提交信息**：`chore(deps): 修复 cross-spawn / minimatch 安全告警`
- **状态**：✅

### 1.2 `qrcode` 的 `size` 改用严格整数解析 `✅`

- **审计编号**：M1
- **修复内容**：`src/app/api/qrcode/route.ts` 的 `parseInt` 改为严格整数判断：
  ```ts
  const sizeRaw = searchParams.get("size") ?? "256";
  const size = Number(sizeRaw);
  if (!/^\d+$/.test(sizeRaw) || !Number.isInteger(size) || size < 64 || size > 1000) {
    /* 原报错文案 */
  }
  ```
  保留「越界报错」语义（与现有 `openapi.yaml` 的 `minimum/maximum` 描述一致），而非钳制。
  新增 `tests/app/api/qrcode-route.test.ts`（mock `qrcode` 包）：
  - `?text=x&size=1e3` → `code:500`（原来是 1 被拒，现在也是拒，但原因一致）
  - `?text=x&size=256abc` → `code:500`（原来放行）
  - `?text=x&size=64` / `?size=1000` → 成功
  - `?text=x&size=63` / `?size=1001` → `code:500`
- **验收标准**：`pnpm test -- tests/app/api/qrcode-route.test.ts` 全绿；`pnpm typecheck` 过。
- **风险**：低。`?size=256abc` 这类原本「碰巧能用」的调用会开始报错——属于契约收紧，openapi 已声明 integer。
- **提交信息**：`fix(api): qrcode size 改严格整数解析，拒绝 256abc 类脏值`
- **状态**：✅

### 1.3 对齐 4 处页面控件上限与路由上限 `✅`

- **审计编号**：M2
- **修复内容**：
  | 文件 | 改动 |
  |---|---|
  | `src/app/random-image/ClientComponent.tsx:104` | `maxValue={50}` → `maxValue={20}` |
  | `src/app/random-person/ClientComponent.tsx:133` | `maxValue={50}` → `maxValue={20}` |
  | `src/app/bmi/ClientComponent.tsx:99` | 身高 `maxValue={1000}` → `maxValue={300}` |
  | `src/app/random-image/ClientComponent.tsx:118` | 尺寸 `maxValue={512}` → `maxValue={1024}`（与路由对齐；或保留 512 并把路由降到 512——**取前者**，路由上限已进 openapi） |
- **验收标准**：`pnpm typecheck` 过（纯 prop 改动，无逻辑）；手动或 jsdom 冒烟：`random-image` 页数量控件最大值显示 20。
- **风险**：极低。只收紧/放宽控件范围，服务端行为不变。
- **提交信息**：`fix(web): 页面数量/尺寸控件上限与路由对齐`
- **状态**：✅

### 1.4 `.env.example` 清空原作者真实值 `✅`

- **审计编号**：M4
- **修复内容**：`NEXT_PUBLIC_ICP` / `NEXT_PUBLIC_GUAN_ICP` / `NEXT_PUBLIC_GOOGLE_ID` / `NEXT_PUBLIC_CLARITY_ID` 四项值清空，每项上方加一行注释「填你自己的；留空则该项隐藏/不加载」。保留 `NEXT_PUBLIC_APP_*` 的示例值（它们是文案，Fork 后本来就要改，且无害）。
- **验收标准**：`git diff` 只动这四行 + 注释；本地 `.env.local` 不受影响（已 gitignore）。
- **风险**：零。`.env.example` 不进构建。
- **提交信息**：`docs(env): .env.example 清空原作者统计 ID 与备案号`
- **状态**：✅

### 1.5 `rls.sql` 对旧函数的 `ALTER` 改条件执行 `✅`

- **审计编号**：M5
- **修复内容**：`supabase/rls.sql` 第 3 节两行 `ALTER FUNCTION public.increment_call_count ...` 包进 `DO $$ ... IF EXISTS (pg_proc) ... END $$;`。
- **验收标准**：本地有 `DATABASE_URL` 时用 `psql "$DATABASE_URL" -f supabase/rls.sql --echo-errors` 跑通（**只读验证**：先 `BEGIN; ... ROLLBACK;` 包一层，不落库）；无 `DATABASE_URL` 则标注「待验证」。`increment_call_count_by_path` 的两行 `ALTER` 保持无条件（该函数一定存在）。
- **风险**：低。只改脚本，不改策略语义。**执行前向 owner 确认是否允许连库验证**。
- **提交信息**：`fix(db): rls.sql 对已删除的旧计数函数跳过 ALTER`
- **状态**：✅（已获 owner 授权，使用 Supabase CLI 对生产库执行两个 `BEGIN; ... ROLLBACK;` 事务，分别验证旧函数缺失/存在；线上状态未变更）

### 1.6 OG / Twitter / manifest URL 改走 `metadataBase` `✅`

- **审计编号**：M6
- **修复内容**：`src/app/layout.tsx` 三处 `${process.env.NEXT_PUBLIC_APP_URL}/...` 改为相对路径 `"/opengraph-image"`、`"/manifest.json"`；`openGraph.url` 改 `"/"`。
- **验收标准**：`pnpm build` 过；构建产物 `grep -r "og:image" .next/server/app/index.html` 应为完整 URL（`metadataBase` 拼接结果），不含 `undefined/`。
- **风险**：极低。`metadataBase` 已有且 Next 自动拼接相对路径。
- **提交信息**：`fix(seo): OG/Twitter/manifest 走 metadataBase，避免 env 缺失产出 undefined 路径`
- **状态**：✅

### 1.7 `color-conversion` / `tailwind-color-palette` 补长度上限与 trim `✅`

- **审计编号**：L1
- **修复内容**：两路由加 `const MAX_COLOR_LENGTH = 64`，超过返回 `参数 color 长度不能超过 64 个字符`；`color-conversion` 补 `.trim()`。`openapi.yaml` 两个 `color` 参数补 `maxLength: 64`。
- **验收标准**：新增/扩展 `tests/app/api/color-conversion-route.test.ts`：`?color=` + 65 字符 → `code:500` 且 `tinycolor` 未被调用；`?color=%20red`（带前导空格）→ 成功。
- **风险**：极低。64 字符远超任何合法颜色值。
- **提交信息**：`fix(api): color 参数补长度上限与 trim`
- **状态**：✅

### 1.8 `chinese-poetry` 客户端创建挪到校验之后 `✅`

- **审计编号**：L2
- **修复内容**：`src/app/api/chinese-poetry/route.ts` 把 `const supabase = await getSupabaseServerClient()` 移到 `author` 长度校验之后。
- **验收标准**：`tests/app/api/supabase-routes.test.ts` 补一条「author 超长时 `supabase.rpc` 未被调用」。
- **风险**：零。
- **提交信息**：`refactor(api): chinese-poetry 校验前置，与其它路由一致`
- **状态**：✅

### 1.9 `twitter.creator` 改用 `AUTHOR_HANDLE` `✅`

- **审计编号**：L3
- **修复内容**：`src/app/layout.tsx` 的 `creator: "baiwumm"` → `creator: AUTHOR_HANDLE`（已在同文件导入）。
- **验收标准**：`pnpm typecheck` 过；`pnpm build` 过。
- **风险**：零。
- **提交信息**：`refactor(seo): twitter.creator 走 AUTHOR_HANDLE 单一来源`
- **状态**：✅

### 1.10 `random-image` 内联宽度加注释说明例外 `✅`

- **审计编号**：M3
- **修复内容**：`src/app/random-image/ClientComponent.tsx:88` 的 `style={{ width: params.width }}` 上方加一行注释：「动态像素宽度无法用 Tailwind 静态类表达，属 AGENTS.md 约束 3 的已知例外（与 GridReveal 内部 aspectRatio 同类）」。不改实现。
- **验收标准**：`git diff` 只加注释。
- **风险**：零。
- **提交信息**：`docs(web): random-image 内联宽度标注为例外`
- **状态**：✅
- **备注**：若 owner 更希望彻底消除内联样式，备选方案是让 `GridReveal` 接收 `width?: number` prop 并在内部用 CSS 变量处理——改动面更大，放到第三部分待决策。

### 1.11 更新 `docs/upgrades.md` 台账 `✅`

- **审计编号**：H2
- **修复内容**：待评估表：`@dicebear/core` latest 改 `11.2.0`，说明补「11 个风格包需同步到 11.x」；新增行 `motion | 14.14.0 | 15.0.1 | 7 处用法，需评估`；新增行 `cn-font-split | 7.4.3 | 8.0.0 | 仅换字体时用，产物已提交，暂不升`。`@types/node` 行说明补「建议先升到 ^22 对齐 CI」。
- **验收标准**：文档与 `pnpm outdated` 输出一致。
- **风险**：零。
- **提交信息**：`docs(upgrades): 同步依赖最新版本台账`
- **状态**：✅

### 1.12 `docs/deployment.md` 补 `NEXT_PUBLIC_APP_URL` 说明 `✅`

- **审计编号**：M6 配套
- **修复内容**：`deployment.md` 环境变量表 `NEXT_PUBLIC_APP_URL` 行「缺失时」列补「1.6 修复后 OG/Twitter/manifest 也走 fallback」；自托管章节补一句「前置代理必须覆写 `x-forwarded-for`，否则 `password-strength` 限流可被伪造头绕过」（对应 L6）。
- **验收标准**：文档改动。
- **风险**：零。
- **提交信息**：`docs(deployment): 补 APP_URL fallback 范围与自托管转发头要求`
- **状态**：✅

---

## 第二部分 · 依赖升级（可执行，需跑全量门禁）

### 2.1 minor/patch 批量升级 `✅`

- **审计编号**：§4
- **修复内容**：`pnpm update next @next/eslint-plugin-next @next/third-parties react-aria react-aria-components @supabase/supabase-js sharp @scalar/nextjs-api-reference @gravity-ui/icons eslint eslint-config-prettier globals @testing-library/user-event`
  （13 个包；其中 4 个固定版本包经 owner 授权后同步修改 `package.json`）
- **验收标准**：四道门禁全绿；重点看 `react-aria` 成对升级后 jsdom 测试（`save-modal.test.tsx` / `ColumnsVisibility` / `QuoteWorld`）与 `sharp` 升级后 `barcode-route.test.ts`。
- **风险**：低。`react-aria` 3.54 / RAC 1.23 是 HeroUI 3.2.8 peer 范围内的 minor。
- **提交信息**：`chore(deps): 批量升级 minor/patch 依赖`
- **状态**：✅
- **备注**：若 Dependabot 已在周一开过同类 PR，先看 `gh pr list` 避免重复。

### 2.2 `@types/node` 升到 `^22` `✅`

- **审计编号**：§4
- **修复内容**：`package.json` devDependencies `@types/node` 从 `^20.19.43` 改 `^22`，`pnpm install`。
- **验收标准**：`pnpm typecheck` 过（重点关注 `tests/` 里 `NodeJS.Timeout`、`Buffer`、`node:` 导入的类型变化）；四道全绿。
- **风险**：低。CI 跑 Node 22，类型对齐后更准。Node 22 类型移除了少数已废弃的 `url` 旧 API 类型，本项目未见使用。
- **提交信息**：`chore(deps): @types/node 升到 22 对齐 CI 运行时`
- **状态**：✅

---

## 第三部分 · 需 owner 决策 / 进一步评估

### 3.1 `@dicebear/*` 9 → 11 升级 `⏸️`

- **审计编号**：H2 / §4
- **内容**：`@dicebear/core` 9.4.3 → 11.2.0，11 个风格包 9.4.2 → 同 major。`random-avatar` 路由用 `createAvatar(style, { seed, size }).toString()`，需核对 10/11 的 API 是否变化（v10 改了 `createAvatar` 签名）。
- **需要决策**：是否现在升？收益是新风格/修复，风险是 SVG 输出变化导致缓存 key 语义漂移（`avatar-cache` 按 `style:size:seed` 缓存，升级后旧缓存产出与新不一致——但缓存是进程内存、部署即清空，无实际影响）。
- **建议**：先在分支升 core 到 10.x 过一轮测试，再决定是否到 11。
- **状态**：⏸️（owner 已决策：暂缓）

### 3.2 `motion` 14 → 15 `⏸️`

- **审计编号**：§4
- **内容**：7 处用法（`HomeContent` / `BackTop` / `GridReveal` / `BlurFade` / `StaggerIn` / `CategoryIndicator` / `layout.tsx` 的 `MotionConfig`）。
- **需要决策**：是否评估？major 通常含 breaking，但 13→14 当时「7 处用法无需改」。
- **建议**：单独分支试升，跑 `GridReveal` 22 条引擎测试 + 7 条 jsdom 测试。
- **状态**：⏸️（owner 已决策：暂缓）

### 3.3 删除两个一次性脚本 `✅`

- **审计编号**：L4
- **内容**：`scripts/migrate-tags-v-prefix.mjs`（tag 迁移已完成）、`scripts/normalize-release-titles.sh`（Release 标题归一已完成）。
- **需要决策**：删除还是归档？删除后 `deployment.md:116` 需同步改措辞。
- **状态**：✅（已删除并同步部署文档）

### 3.4 `GridReveal` 内联样式彻底消除 `✅`

- **审计编号**：M3（1.10 的替代方案）
- **内容**：让 `GridReveal` 接收 `width?: number`，内部通过 `style={{ "--grid-w": \`${width}px\` }}` + `className="w-(--grid-w)"` 处理。仍是 CSS 变量形式的内联，只是把内联从调用方收进组件内部。
- **需要决策**：值得吗？1.10 的注释方案已满足「有据可查」。此项仅在 owner 坚持零内联时做。
- **状态**：✅（owner 已决策：保留 1.10 注释方案，不再改实现）

### 3.5 补 `qrcode` / `color-conversion` 等 20 个路由的测试 `✅`

- **审计编号**：§5 漂移表（`code-standards.md` 说「16 个路由」，实际有无测试路由）
- **内容**：当前 `tests/app/api/` 覆盖 barcode / bmi / ip-region / password-strength / random-avatar / random-image / 分页 / 管理端写路由 / supabase 路由组。无测试的公开路由：`qrcode`（1.2 会补）、`color-conversion`（1.7 会补）、`tailwind-color-palette`、`almanac`、`holiday`、`solar-term`（有 `avatar-solarterm-route.test.ts`）、`idcard`、`random-idcard`、`random-user`、`random-person`、`random-string`、`random-color`、`random-emoji`、`hitokoto`、`bing-wallpaper`、`diary-poetry`、`avatar-proxy`（有）。
- **需要决策**：补哪些？纯 faker/枚举生成的路由（`random-*`）价值低；`almanac` / `holiday` / `idcard` 有日期/校验位逻辑，价值高。
- **建议**：优先 `almanac`（跨年边界）、`idcard`（校验位）、`holiday`（调休累积分支）。
- **状态**：✅（按建议仅补 `almanac` / `idcard` / `holiday`；`qrcode` / `color-conversion` / `tailwind-color-palette` 已由 1.2 / 1.7 覆盖）

### 3.6 `getClientIp` 换成 Vercel 提供的头 `✅`

- **审计编号**：L6
- **内容**：Vercel 提供 `x-vercel-forwarded-for` / `x-real-ip`（不可伪造）；`x-forwarded-for` 首段在非 Vercel 环境可伪造。改为优先 `x-vercel-forwarded-for`，回退现有顺序。
- **需要决策**：是否做？线上 Vercel 已覆写 `x-forwarded-for`，当前实际安全；改动只为自托管场景。若 1.12 的文档说明足够，此项可不做。
- **状态**：✅（已优先 `x-vercel-forwarded-for`，并补 5 条回退顺序测试）

---

## 进度汇总

| 部分 | 总数 | ✅ | 🔧 | ⬜ | ⏸️ | ❌ |
|---|---|---|---|---|---|---|
| 一 · 可直接执行 | 12 | 12 | 0 | 0 | 0 | 0 |
| 二 · 依赖升级 | 2 | 2 | 0 | 0 | 0 | 0 |
| 三 · 待决策 | 6 | 4 | 0 | 0 | 2 | 0 |

> 执行时每完成一项，把对应「状态」改 `✅` 并在本表计数；失败的改 `❌` 并写原因。

## 执行结果（2026-12-06）

- 第一、二部分 14 项已全部完成并逐项提交；第三部分按 owner 决策完成 4 项（删除一次性脚本、保留内联样式注释方案、补高价值路由测试、调整 `getClientIp`），DiceBear 与 Motion 暂缓。代码与文档提交范围 `4b75284..867d958`。
- 追加修复：新增 `almanac` / `idcard` / `holiday` 24 条测试，并修复春节前调休工作日丢失与假期余额受当天时间影响的问题；`getClientIp` 新增 5 条优先级测试。
- 最终门禁：`pnpm lint` 0 error（仅已知 CRLF 噪音与 Windows 平台 `opengraph-image.tsx` 3 条 img 误报）、`pnpm typecheck` 通过、`pnpm test` 373/373 通过、`pnpm build` 通过。
- `pnpm audit --audit-level moderate`：无已知漏洞。
- RLS 脚本已在获授权的生产库回滚事务中验证旧函数缺失/存在两种路径，线上数据库状态未变更。
- 全程未 push。
