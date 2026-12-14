# lianxu

**在一次次兑现中，建立自己的专注秩序。**

希望大家点点stars
lianxu（中文名“链序”）是一款完全离线、本地保存的专注与习惯管理应用，支持 Windows 和安卓。它把知乎答主 edmond 在[《如何提高自制力？》](https://www.zhihu.com/question/19888447/answer/1930799480401293785)中提出的两套自控方法做成了可以每天使用的工具：

- **链式时延协议（CTDP）**：用“神圣座位”启动专注，用“下必为例”处理例外，用“预约”降低启动难度。
- **递归稳态迭代协议（RSIP）**：把一条条小规则（国策）组织成国策树，逐步改变生活的整体状态。

<p align="center">
  <img src="docs/screenshots/home.png" width="19%" alt="首页：主链与预约链">
  <img src="docs/screenshots/reservation.png" width="19%" alt="预约等待：本次押上的预约链">
  <img src="docs/screenshots/policy-tree.png" width="19%" alt="国策树">
  <img src="docs/screenshots/records-calendar.png" width="19%" alt="记录日历档案">
  <img src="docs/screenshots/theme-orange.png" width="19%" alt="橙色主题">
</p>

## 下载

到 [Releases](../../releases/latest) 下载最新版本：

| 文件 | 适用于 |
| --- | --- |
| `lianxu_Android_版本号.apk` | 安卓 8.0 及以上（含鸿蒙兼容安卓应用的设备） |
| `lianxu_Windows_x64_版本号.exe` | Windows 10 / 11（64 位），需要系统自带的 WebView2 运行时 |
| `lianxu_offline_web_版本号.html` | 任何现代浏览器，双击打开即可试用 |

三个版本功能相同。数据只保存在你自己的设备上，没有账号、没有云端、不联网上传。

## 能做什么

### 专注链（CTDP）

- **主链**：触发你设定的“神圣座位”（例如“坐到书桌前，戴上耳机”）后开始一次专注，成功完成记为 #1、#2、#3……
- **下必为例**：任务中途出现不合规的行为，要么判主链失败、清零重来，要么把这个行为记成判例，以后永久允许。判例会跨轮沿用，可以停用、恢复和删除。
- **预约链**：按下预约，在规定时间内（默认 15 分钟，另有 2 分钟缓冲）开始任务即兑现；失约只清空预约链，主链不受影响。首页并列显示主链和预约链，预约时写明这次押上了什么。
- **精锐链 / 普通链 / 侦查链**：对应原文的“储君继承制”和“侦查任务”。精锐链同一时间只有一条。
- **任务群**：把多个单元组织成任务组、任务群，按顺序执行，支持一次性和可重复，以及整组预约。
- 显示已专注的正向计时，暂停时冻结；记录实际投入，失败尝试不计入专注时长。

### 国策树（RSIP）

- 用节点和连线管理国策：父子依赖决定点亮的前后顺序，上级熄灭时下级跟着回滚。
- **国策组**：带容错名额的外框，组内熄灭数不超过容错时整组仍有效。
- **长按拖动整理**：卡片可以拖到其他卡片旁边排序、拖到卡片上成为下级、拖进国策组或移到最外层；停稳后其他卡片会让出位置，虚线框显示落点。所有移动都遵守树的规则，例如已点亮的国策只能放在已点亮的前置下面。
- 熄灭的国策归档进国策库，保留原因、维持天数和失约次数，可以单条或整支恢复。
- 冻结机制（对应原文的“水密隔舱”）、可强化升级的国策、图库与 ZIP 图标导入、导出图片。

### 记录

- **日历档案**：月历按每天的投入时长分深浅，标出收藏、笔记和预约失约；年视图看全年分布；点任意一天查看当天记录。
- **列表**：原有的文字记录，支持搜索、筛选、统计。
- 每条记录都可以编辑、写笔记、收藏；收藏单独成一个档案库。

### 其他

- 绿、蓝、橙三套主题，支持浅色、深色和跟随系统。
- 完整备份与恢复，导出文件包含国策图片。
- 同一 Wi-Fi 或手机热点下，手机、平板、电脑之间自动同步；不在一起时可以发送同步包。冲突时由你选择保留哪个版本。

## 快速上手

1. 在“任务”里新建一条链，写下它的启动标志（神圣座位）和目标时长。
2. 回到“今日”，写下这一次的小目标，点“现在开始”；不想立刻开始时点“预约”。
3. 中途遇到想打断的情况，点“中断判定”：判失败，或者新增允许判例。
4. 在“国策”里从最容易做到的小规则开始，每天最多点亮一个；长按卡片可以拖动整理。
5. 在“记录”里按日历回顾，把重要的一次专注收藏起来。

## 从源码运行

需要 Node.js 24。在仓库目录运行：

```text
npm run dev
```

在浏览器打开 <http://127.0.0.1:4202/>。运行 `npm test` 执行自动测试。

## 构建

构建脚本需要 Python 3 和 Pillow。用 PowerShell 执行：

```powershell
python -m pip install -r requirements-build.txt
python tools/build.py --assets-only
```

单文件离线版输出到 `dist/`。用 `--windows-only` 或 `--android-only` 分别构建桌面程序和 APK。

- **Windows**：使用系统自带的 .NET Framework C# 编译器。下载 [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) SDK 包，放到 `native/tooling/webview2.nupkg`，或用环境变量 `LIANXU_WEBVIEW2_NUPKG` 指定路径。
- **安卓**：使用 JDK、Android SDK 35 和 Android Gradle 构建工具 8.13.2。设置 `JAVA_HOME` 和 `ANDROID_SDK_ROOT`。脚本会在 Gradle 缓存里寻找 Builder 与 apksig，也可以用 `LIANXU_ANDROID_BUILDER_JAR`、`LIANXU_APKSIG_JAR`、`LIANXU_AAPT2`、`LIANXU_ANDROID_TMP` 指定。
- **签名**：签名文件放在本地 `signing/`，首次构建会自动生成。要覆盖安装已有的应用，必须沿用那一版的签名文件；自己构建的 APK 不能覆盖安装 Releases 里的版本，需要先卸载。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| `src/` | 应用界面与全部业务逻辑（纯 HTML、CSS、JavaScript，无框架） |
| `native/windows/` | Windows WebView2 宿主与局域网同步 |
| `native/android/` | 安卓 WebView 宿主、文件桥与局域网同步 |
| `tests/` | Node.js 自动测试 |
| `tools/` | 开发服务器与构建脚本 |

## 致谢与许可

- 方法来自知乎答主 edmond 的[《如何提高自制力？》](https://www.zhihu.com/question/19888447/answer/1930799480401293785)。原文以类似 MIT 的方式授权，要求注明原作者。链序是独立实现的工具，与原作者无关联，方法的完整论述请阅读原文。
- “国策树”的说法借用自战略游戏中的同名概念。本仓库不包含任何游戏素材，国策图片需要用户自行导入。
- 压缩库 [fflate](https://github.com/101arrowz/fflate) 以 MIT 许可使用，见 `src/vendor/fflate-LICENSE.txt`。Windows 版使用 Microsoft WebView2，许可见 `native/windows/WebView2_许可证.txt`。

链序本身以 [MIT 许可证](LICENSE) 开源。欢迎提交问题和改进。
