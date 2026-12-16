# AI 研习室 · 12 周产品实战

[打开研习室](https://zy13328758697-sys.github.io/ai-study-lab/)。围绕 AI 投资研究助手，从网页原型、数据服务学到 AI Agent 和发布验收。

## 本机学习

- 首次联网打开，点击右上角“安装与离线”，确认“离线内容已就绪”。在电脑上用 Chrome 或 Edge 安装，在 iPhone 上用 Safari 分享菜单添加到主屏幕。安装后先在独立窗口联网打开一次。
- 旧版用户看到“有新版本”时，先在“数据管理”导出 JSON 备份，再点“更新并重新打开”。新版在原浏览器首次启动时自动读取旧进度，保留原始副本。换设备、浏览器或网址后可导入备份。
- 断网可学习、搜索提示词、记录任务与项目、复盘和验收。外部 AI 工具、财报下载、注册登录与网站更新需要联网。
- 点右上角“本机学习”查看个人学习中心。本机模式不上传记录。恢复备份将替换当前模式的记录，登录状态下还会同步至其他设备。清除浏览器数据前请备份。

## 连接 Supabase

仅在需要跨设备同步时设置。项目管理员只需建表一次。

1. 登录 [Supabase 控制台](https://supabase.com/dashboard/projects)，选择自己的 ai-study-lab 项目。若没有项目，可在免费组织内新建，确认费用为零再继续。
2. 打开 SQL Editor，选择 New query，粘贴 [schema.sql](schema.sql) 并点击 Run。脚本创建按用户隔离的进度表和带版本校验的同步函数。可重复运行。
3. 在 Authentication 的 URL Configuration 中，将 Site URL 设为 `https://zy13328758697-sys.github.io/ai-study-lab/`，并把同一地址加入 Redirect URLs。确认 Email 登录已启用。使用其他部署时请替换为实际地址。
4. 从项目的 Connect 或 Settings 获取 Project URL 和以 `sb_publishable_` 开头的 Publishable key。点研习室的“本机学习”“设置云同步”，在每台设备上填写同一项目的两个公开参数。要为整个站点预设项目，可将这两个公开值写入 [config.js](config.js)，更新 sw.js 缓存版本后发布。网页和源码是公开的，严禁填入数据库密码、Secret key、service_role、访问令牌或个人备份。
5. 在研习室注册学习账号，按提示在同一浏览器打开验证邮件。Supabase 控制台登录和学习账号分别管理。点“合并本机进度”前核对邮箱。首次合并会保留本机副本。
6. 等到“已同步”，在另一台设备登录同一学习账号。先用普通任务验证勾选和取消，再离线修改笔记、重连复查。登录出错时检查邮件验证和项目状态。

## 同步和隐私

进度按原网址、项目及账号分别存放于 IndexedDB。登录会话由 Supabase Auth 管理。退出回到本机记录，账号的离线缓存保留在浏览器里，供重新登录时续传。请在可信的个人设备上使用。

同一账号的课程周次、勾选项、自定义任务、验收、成果和复盘保存在一个版本化 JSON 文档中。一次保存原子更新，服务器用行级安全策略限制为本人读写。记录变更、恢复联网、页面回到前台时触发同步，前台另每 45 秒检查一次。点击“立即同步”可手动重试。断网或同步失败时不要清除浏览器数据。

两台设备分别修改的任务会合并。对同一笔记或自定义任务的并发编辑会生成“【冲突副本】”，核对内容后可自行删除多余版本。一边删除、另一边编辑时保留编辑内容。当前周次冲突时采用正在提交的本机选择。同步不能替代独立备份。

## 维护

GitHub Pages 从 main 分支根目录发布，无需构建。课程位于 course.js。发布前更新 sw.js 缓存版本，并将新增运行文件列入缓存清单。保留旧任务编号。直接打开 index.html 也可本机学习，安装、离线缓存和账号功能需要 HTTPS 或 localhost。

- 运行 `node --test tests/progress.test.cjs` 检查数据校验及合并。
- 另两个集成测试从仓库根目录执行。数据库测试依赖 @electric-sql/pglite 0.6.3，运行 `node tests/db.mjs`。浏览器测试依赖 Playwright 和 Chromium，运行 `node tests/check.cjs`。测试使用本地数据库与模拟网络，不会写入真实账号。
- vendor/auth.js 是 @supabase/auth-js 2.120.1 的本地打包文件，附带上游许可。构建入口仅含 `export { AuthClient } from '@supabase/auth-js'`，使用 esbuild 0.28.2 的 `--bundle --minify --format=iife --supported:template-literal=false --global-name=StudyAuth`。升级依赖时同步更新许可及离线缓存版本。
