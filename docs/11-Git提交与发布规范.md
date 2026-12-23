# 11 Git 提交与发布规范

> 适用范围：本仓库全部源码、文档、截图、测试和 GitHub Pages 发布
> 默认分支：`main`
> 远端仓库：`https://github.com/Pickles-0116/platformStore-Prototype.git`

## 1. 基本目标

Git 历史必须能回答三个问题：

1. 这次提交改变了什么业务或工程能力。
2. 为什么需要这次改变。
3. 通过什么验证证明它可以提交。

禁止把 Git 当成网盘，禁止用“update”“修改”“提交一下”这类无信息量的提交说明，禁止把多个互不相关的功能、重构、文档和截图混进同一个提交。

## 2. 分支与发布原则

- `main` 是稳定展示和自动发布分支，必须保持可构建。
- 每次推送 `main` 会自动触发 `.github/workflows/deploy-pages.yml`，构建并部署到 GitHub Pages。
- 小范围、单一目的的修改可以在完成提交前检查后直接提交到 `main`。
- 大功能、跨模块重构、可能影响主链的实验，先在本地创建短期分支，例如：
  - `feat/smart-wms-transport-staging`
  - `fix/pda-label-replacement`
  - `refactor/detail-workspace`
  - `docs/git-release-rules`
- 功能分支验证通过后再合并回 `main`，合并后删除临时分支。
- 禁止向 `main` 强推，禁止改写已经推送的公共历史，禁止对已推送提交执行 `commit --amend` 后再强推。

## 3. 提交信息格式

统一使用 Conventional Commits：

```text
<type>(<scope>): <summary>
```

示例：

```text
feat(smart-wms): add PDA transport staging flow
fix(pda): keep inventory unchanged when replacing damaged label
docs(product): add task merge responsibility rules
refactor(detail): unify all detail workspaces as dense tables
test(smart-wms): cover manual confirmation and exception rollback
ci(pages): deploy static prototype from GitHub Actions
```

### 3.1 type 取值

| type | 用途 |
|---|---|
| `feat` | 新增用户可感知功能或业务能力 |
| `fix` | 修复缺陷、错误数据、错误状态或交互阻断 |
| `docs` | 仅文档、规则、索引、汇报材料变化 |
| `refactor` | 不改变外部行为的结构调整 |
| `perf` | 性能、分页、渲染或大数据量优化 |
| `test` | 验收脚本、测试数据和测试手段变化 |
| `build` | 依赖、构建配置和打包方式变化 |
| `ci` | GitHub Actions、Pages 和自动发布变化 |
| `chore` | 不进入产品行为的维护工作 |
| `style` | 纯视觉样式、格式或布局修正 |
| `revert` | 明确回滚既有提交 |

### 3.2 scope 建议

常用 scope：

```text
pc
pda
smart-wms
smart-tasks
smart-devices
smart-board
wms
inventory
mes
platform
docs
test
build
ci
release
```

新增 scope 使用小写英文和短横线，不使用中文、空格或文件名。

### 3.3 summary 规则

- 使用祈使语气，说明“做了什么”，不写“update”“changes”“fix bug”。
- 优先英文，产品中文术语可以在正文说明。
- 摘要不超过 72 个字符，末尾不加句号。
- 一个提交只表达一个主要目的。
- 破坏性变更在正文或 footer 明确写 `BREAKING CHANGE:`。

## 4. 提交正文

简单修改可以只写标题。涉及业务规则、数据状态、跨端联动或较大重构时，正文至少说明：

```text
feat(smart-wms): add multi-order merged transport task

- create child tasks before merging source orders
- keep parent-child links for rollback and dispatch control
- show 100 material lines in a paged dense detail table
- write task creation and merge events to interface logs

Verification:
- npm run build
- VERIFY_GREP="智能仓任务管理" node scripts/verify.mjs
```

正文重点写“为什么”和“影响范围”，不要逐行复述代码 diff。

## 5. 提交粒度

一个提交应尽量满足：

- 可以独立解释。
- 可以独立回滚。
- 构建和受影响测试可以通过。
- 不依赖未提交的本地文件。

推荐拆分：

```text
docs(product): define transport staging responsibility
feat(smart-wms): implement PDA transport staging
test(smart-wms): verify staging and merge flow
```

不推荐：

```text
feat: update project
fix: 修改了一些东西
chore: add pages and fix bugs and update docs
```

产品代码和必要文档可以同提交；大规模纯格式调整必须与行为修改分开。

## 6. 提交前检查

### 6.1 所有提交

```text
git status --short --branch
git diff --check
git diff --cached --stat
```

必须检查：

1. 是否混入无关文件、临时文件、日志、构建产物或用户未要求的改动。
2. 是否包含真实密钥、Token、密码、个人信息或外网凭据。
3. 文档链接、截图路径和版本记录是否正确。
4. 暂存内容是否确实属于本次提交目的。

禁止提交：

```text
node_modules/
dist/
*.log
.env
真实账号凭据或访问令牌
```

演示账号和明确标记为演示的密码可以保留在种子数据中。

### 6.2 代码、数据和交互修改

涉及 `src/`、`scripts/`、Vite 配置或业务数据的提交，至少执行：

```text
npm run build
```

涉及主链、状态、库存、任务、回执、单据、权限、导入导出或公共组件的提交，还必须执行对应 `VERIFY_GREP` 检查；影响范围较大时执行全量：

```text
node scripts/verify.mjs
```

提交说明的 `Verification` 中写清楚实际执行了什么。未执行的测试必须明确说明原因，不能默认写成已通过。

### 6.3 仅文档修改

至少检查：

- Markdown 相对链接和绝对截图路径是否存在。
- 新增规则是否同步更新索引、版本记录和必要的 `AGENTS.md`。
- 文档结论是否与当前代码、状态机和验收结果一致。

仅文档修改仍会触发 Pages 工作流重建，因为站点与文档在同一仓库。

## 7. 暂存与提交操作

优先显式暂存本次文件：

```text
git add <file1> <file2>
git diff --cached
git commit -m "<type>(<scope>): <summary>"
```

避免在不检查 `git status` 的情况下直接 `git add .`。如果工作区已有用户或其他任务的改动，必须保留它们，不能为了提交本次内容而回退或清理无关改动。

AI 执行提交时必须遵守：

1. 只暂存与当前任务直接相关的文件。
2. 不撤销用户未要求撤销的改动。
3. 不使用 `git reset --hard`、`git checkout --` 等破坏性命令。
4. 提交前确认远端状态；发现远端有新提交时先读取并整合，不能直接强推。
5. 提交后报告提交号和所在分支。

## 8. 同步与推送

推送前确认：

```text
git status --short --branch
git fetch origin
git log --oneline main..origin/main
```

如果远端领先：

```text
git pull --rebase origin main
```

发生冲突时先解决冲突并重新验证，不得跳过冲突直接强推。

正常推送：

```text
git push origin main
```

推送后确认本地与远端一致：

```text
git status --short --branch
git ls-remote origin refs/heads/main
```

## 9. GitHub Pages 发布规则

发布工作流：

```text
.github/workflows/deploy-pages.yml
```

触发条件：

- 推送到 `main`
- 在 Actions 页面手动执行 `workflow_dispatch`

站点地址：

- 入口：`https://pickles-0116.github.io/platformStore-Prototype/`
- PC：`https://pickles-0116.github.io/platformStore-Prototype/pc.html`
- PDA：`https://pickles-0116.github.io/platformStore-Prototype/pda.html`

发布要求：

1. 仓库 `Settings → Pages → Source` 必须为 `GitHub Actions`。
2. Vite 在 GitHub Actions 中根据 `GITHUB_REPOSITORY` 自动使用 `/<repo>/` 子路径，本地开发仍使用 `/`。
3. 推送后必须检查 `Deploy prototype to GitHub Pages` 的 `build` 和 `deploy` 两个 job 均成功。
4. 发布后至少验证 PC、PDA 两个页面可以打开，而不是只看工作流变绿。
5. 页面资源、入口跳转和截图链接必须使用适配子路径的相对路径或 Vite 注入路径。

## 10. 回滚规则

优先使用新的提交回滚，不重写公共历史：

```text
git revert <commit>
```

回滚后同样执行构建和受影响验证，再按普通提交流程推送。

## 11. 推荐提交模板

```text
<type>(<scope>): <summary>

Why:
- 说明业务问题或工程原因

What:
- 说明核心变化和影响范围

Verification:
- 写明实际执行的构建和测试
```

## 12. 当前仓库操作基线

- 分支：`main`
- 远端：`origin`
- 远端地址：`https://github.com/Pickles-0116/platformStore-Prototype.git`
- Pages 工作流：`.github/workflows/deploy-pages.yml`
- 典型提交：`feat(smart-wms): add PDA transport staging flow`
- 典型文档提交：`docs(product): add Git commit and release rules`
