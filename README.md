# 链序

链序是一款支持 Windows 和安卓的本地专注管理应用。它将专注任务组织为普通链、精锐链和侦查链，支持任务群、预约、判例和国策树。设备可以通过局域网或同步包交换记录。

当前版本为 2.9.5。执行任务时显示已专注时长，暂停时间不计入。

## 本地运行

使用 Node.js 24，在仓库目录运行以下命令。

~~~text
npm run dev
~~~

在浏览器打开 http://127.0.0.1:4202/。使用 `npm test` 运行自动测试。

## 构建

构建脚本需要 Python 3 和 Pillow。用 PowerShell 执行以下命令。

~~~powershell
python -m pip install -r requirements-build.txt
python tools/build.py --assets-only
~~~

单文件离线版保存在 `dist/`。使用 `--windows-only` 或 `--android-only` 可以分别构建桌面程序和 APK。

- Windows 构建使用系统的 .NET Framework C# 编译器。下载 [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) SDK 包，将文件放到 `native/tooling/webview2.nupkg`，或用环境变量 `LIANXU_WEBVIEW2_NUPKG` 指定其路径。运行桌面版需要 WebView2 运行时。
- 安卓构建使用 JDK、Android SDK 35 和 Android Gradle 构建工具 8.13.2。设置 `JAVA_HOME` 及 `ANDROID_SDK_ROOT`。脚本会在 Gradle 缓存中寻找 Builder 与 apksig，也可通过 `LIANXU_ANDROID_BUILDER_JAR` 和 `LIANXU_APKSIG_JAR` 指定文件。构建可通过 `LIANXU_AAPT2` 指定资源编译工具，通过 `LIANXU_ANDROID_TMP` 指定临时目录。
- 安卓签名文件放在本地 `signing/`。首次构建会生成本地签名。覆盖安装已有应用时，需要沿用那一版使用的签名文件。

应用逻辑在 `src/`，Windows 与安卓的程序入口和局域网传输代码在 `native/`，自动测试在 `tests/`。
