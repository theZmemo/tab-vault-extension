# Chrome Web Store 发布资料

版本：0.0.38

插件内产品介绍：`about.html`，从扩展“设置”中打开。

产品官网目标：`https://tidr.dev/xxx`，当前未解析，商店提交时暂不填写首页字段。

发布状态：商店文案、截图、图标和上传包已生成；仓库未记录 Chrome Web Store 条目 ID 或已上线详情页 URL，当前按尚未提交上线处理。Chrome Web Store 详情页由开发者后台提交生成，与插件内 `about.html` 分开。

## 单一用途

帮助用户在本地保存、整理、搜索、休眠、归档和恢复浏览器标签。

上述能力均属于浏览器标签管理这一项单一用途，不包含广告、网页内容注入、搜索引擎替换、账号体系或无关功能。

## 商店摘要

### 中文

在本地保存、分组、搜索、去重、休眠和恢复浏览器标签，降低标签堆积造成的内存占用和资料丢失风险。

### English

Save, organize, search, deduplicate, sleep, and restore browser tabs locally.

## 详细说明

### 中文

标签资产库是一款本地优先的浏览器标签管理扩展。它将网页记录与浏览器中的真实标签分离，让用户可以在不丢失 URL、标题、分组和会话结构的前提下释放内存或关闭标签。

主要功能：

- 自动保存标签 URL、标题、窗口位置和状态。
- 自动保存名称采用候选与冻结两阶段：页面仍打开时跟随后续稳定标题更新，最后一个真实标签关闭、归档或四级深睡时冻结；飞书 `Docs`、`dorado_fe` 等应用壳标题不会成为候选，手工名称永不自动覆盖。
- 永久分组、24 种颜色、规则分类和组内移动。
- 独立置顶视图默认只展示常用资源，支持手工拖动排序；其他视图保留原排序。
- 中文子串、标题、URL、域名和备注搜索。
- 规范化 URL 去重，合并常见跟踪参数造成的重复记录。
- 重复页面支持安全关闭多余标签；原始 URL 完全一致时直接清理，仅跟踪参数不同时再次确认，并优先保留活动、固定、有声或 Chrome 分组内标签。
- 四级渐进式休眠，按当前窗口、所有窗口、强力模式和混合深度休眠逐级增强。
- 内存保护可按已加载标签数量自动回收最久未使用的安全后台标签，也可在设置中立即释放；活动、固定、有声、加载中、受保护和浏览器内部页面不会处理。
- 支持从网页、扩展图标或标签右键菜单完全睡眠单个页面。
- 已休眠和深度休眠标签支持单页或批量解冻，并保留原标签位置、固定状态和 Chrome 原生分组。
- 深度休眠前先保存原 URL。普通后台标签替换为保留原标题、Chrome 本地缓存的原站 favicon、窗口位置和原生标签组的无脚本轻量停放页，活动、固定、有声或加载中的特殊标签使用本地占位页；选中后均先显示确认恢复页，不会直接加载原站。已保护资源和浏览器内部页除外。
- 四级深睡标签使用原站 favicon，确认页显示低饱和版本；缓存不可用时回退本地灰色休眠星标。
- 更新或重新加载扩展时，旧版后台占位页会逐个迁移为无脚本轻量停放状态，避免扩展渲染进程积累。
- 安全归档，在本地写入成功后才关闭真实标签。
- 已归档页面可修改以后打开时使用的保存地址；打开或休眠实例不会被静默改址，重复地址和无效协议会被拒绝。
- 自动及手动会话快照；恢复中心可整批重建全部窗口和标签，但只创建轻量休眠标签，不加载原网站。选择标签并确认后才加载对应页面。
- JSON 备份导出、校验和合并导入。
- 自动适配简中、繁中、英、日、韩、西、法、德、葡、俄语及系统深浅色模式。

隐私说明：

- 数据仅保存在当前浏览器的 IndexedDB 中。
- 不采集网页正文、Cookie、密码或表单内容。
- 不包含广告、分析 SDK、跟踪 SDK 或远程代码。
- 不向开发者或第三方传输标签和浏览数据。

### English

Tab Vault is a local-first browser tab manager. It separates saved page records
from live browser tabs so users can release memory or close tabs without losing
their URLs, titles, groups, and session structure.

Key features:

- Automatically saves tab URLs, titles, window positions, and states.
- Preserves a non-empty title after page loading completes, independently from
  later live-tab title changes.
- Permanent groups, 24 colors, deterministic rules, and group management.
- A dedicated pinned view opens by default and supports manual drag ordering
  without changing the sort order of other views.
- Search across custom names, titles, URLs, domains, and notes.
- Normalized URL deduplication for common tracking parameters.
- Safe duplicate cleanup closes exact extra tabs directly and asks again before
  closing tabs that differ only by tracking parameters, while preferring
  active, pinned, audible, or Chrome-grouped tabs.
- Four progressive sleep levels for the current window, all windows, broader
  manual coverage, or hybrid deep sleep.
- Fully sleep one page from the page, extension action, or tab context menu.
- Single and batch unfreeze for sleeping and deep-sleeping tabs while preserving
  existing tab positions, pinned state, and native Chrome groups.
- Deep sleep persists the original URL. Ordinary background tabs use an inert
  lightweight page that preserves the original title, cached website favicon,
  position, and native Chrome group, while active, pinned, audible, or loading
  tabs use a local confirmation placeholder. Selecting either state opens
  confirmation before the original website loads. Protected and
  browser-internal pages remain excluded.
- Confirmation tabs use a dimmed website favicon and fall back to a local gray
  sleep indicator when the cached favicon is unavailable.
- Safe archiving that persists data before closing live tabs.
- Archived pages can update the address used for future opens. Live or sleeping
  instances are never silently redirected, and invalid or duplicate addresses
  are rejected.
- Automatic and manual session snapshots can rebuild every saved window and
  tab as inert sleeping tabs without loading original websites. A page loads
  only after the user selects its restored tab and confirms.
- Validated JSON backup export, import, and merge.
- Browser-language localization for ten languages and automatic light or dark
  appearance.

Privacy:

- Data stays in the current browser's IndexedDB database.
- No page body content, cookies, passwords, or form values are collected.
- No ads, analytics SDKs, tracking SDKs, or remote code are included.
- Tab and browsing data is not transmitted to the developer or third parties.

## 权限理由

| 权限 | 提交说明 |
|---|---|
| `alarms` | 定时执行用户配置的闲置标签休眠和本地会话快照。 |
| `contextMenus` | 允许用户从浏览器右键菜单完全睡眠当前页面、加入永久分组或打开管理界面。 |
| `favicon` | 从 Chrome 本地 favicon 缓存读取原网站图标，用于深睡标签识别；不向网站发起请求。 |
| `sidePanel` | 在 Chrome 原生侧边栏中提供扩展的主要管理界面。 |
| `tabGroups` | 读取标签组元数据，并在深度休眠、解冻及恢复既有标签时保留原生标签组。 |
| `tabs` | 读取标签 URL、标题和状态，并执行用户请求的聚焦、原生休眠、深度休眠占位替换、关闭和恢复操作。 |
| `unlimitedStorage` | 将大量标签资源、分组和会话快照长期保存在本机 IndexedDB，避免浏览器配额导致资产丢失。 |

扩展不申请主机权限，不注入内容脚本，不读取网页正文。

## 隐私权规范

- 单一用途：使用本页“单一用途”文本。
- 远程代码：选择“否，我没有使用远程代码”。
- 数据类型：披露“网络历史记录 / Web history”。
- 数据用途：仅用于标签管理这一核心功能。
- 数据出售：否。
- 广告用途：否。
- 信用或贷款用途：否。
- 向第三方传输：否。
- 人工读取：否。
- 隐私政策 URL：
  `https://github.com/theZmemo/tab-vault-extension/blob/main/PRIVACY.md`

## 商品链接

- 首页：暂不填写；`https://tidr.dev/xxx` 上线后再补充。
- 支持：`https://github.com/theZmemo/tab-vault-extension/issues`
- 隐私政策：`https://github.com/theZmemo/tab-vault-extension/blob/main/PRIVACY.md`

## 图片资源

| 资源 | 要求 | 状态 |
|---|---|---|
| 商店图标 | 128x128 PNG | 已有 `public/icons/icon-128.png` |
| 截图 | 至少 1 张 1280x800 或 640x400，最多 5 张 | 已生成 `store-assets/screenshot-*.png` |
| 小宣传图 | 440x280 PNG/JPEG | 已生成 `store-assets/small-promo-440x280.png` |
| 滚动宣传图 | 1400x560 PNG/JPEG | 可选 |

截图必须来自当前版本真实界面，不包含用户真实 URL、标题或其他敏感数据。

## 提交前清单

- [ ] Google 开发者账号已启用两步验证。
- [ ] 联系邮箱已验证。
- [ ] 发布商名称和商家/非商家身份已确认。
- [ ] `npm run verify:store` 通过。
- [ ] 使用全新 Chrome 配置手动完成安装、分组、休眠、归档、恢复和备份回归。
- [ ] 上传包根目录直接包含 `manifest.json`。
- [ ] 商店中英文说明与本文件一致。
- [ ] 隐私权规范与 `PRIVACY.md` 一致。
- [ ] 隐私政策 URL 已公开访问。
- [ ] 截图来自 0.0.38 最新界面且尺寸合规。
- [ ] 权限理由逐项填写，无额外权限。
- [ ] 初次发布先选择“未公开”完成审核验证，再切换公开范围。
