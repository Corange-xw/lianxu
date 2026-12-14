# lianxu

**Build your own order of focus, one kept promise at a time.**

⭐ If lianxu helps you, please give it a star!

lianxu (Chinese name 链序, "chain order") is a fully offline focus and habit app for Windows and Android. All data stays on your own devices. It turns the two self-control methods from edmond's Zhihu essay [*How to Improve Self-Control?*](https://www.zhihu.com/question/19888447/answer/1930799480401293785) (in Chinese) into a tool you can use every day:

- **Chained Time-Delay Protocol (CTDP)**: a "sacred seat" starts each focus session, "precedent rules" settle every exception, and "reservations" make starting easier.
- **Recursive Stabilization Iteration Protocol (RSIP)**: small rules ("national focuses") are organized into a focus tree that gradually shifts your whole daily routine.

<p align="center">
  <img src="docs/screenshots/home.png" width="19%" alt="Home: main chain and reservation chain">
  <img src="docs/screenshots/reservation.png" width="19%" alt="Waiting reservation and what is at stake">
  <img src="docs/screenshots/policy-tree.png" width="19%" alt="Focus tree">
  <img src="docs/screenshots/records-calendar.png" width="19%" alt="Records calendar">
  <img src="docs/screenshots/theme-orange.png" width="19%" alt="Orange theme">
</p>

The interface is currently in Chinese.

## Download

Get the latest version from [Releases](../../releases/latest):

| File | For |
| --- | --- |
| `lianxu_Android_<version>.apk` | Android 8.0 or later (including HarmonyOS devices that run Android apps) |
| `lianxu_Windows_x64_<version>.exe` | Windows 10 / 11 (64-bit); needs the WebView2 runtime, which most systems already have |
| `lianxu_offline_web_<version>.html` | Any modern browser; double-click to try it |

All three have the same features. There is no account, no cloud and no upload.

## Features

### Focus chains (CTDP)

- **Main chain**: trigger your "sacred seat" (for example, "sit at the desk and put on headphones") to start a session. Each success adds a link: #1, #2, #3…
- **Precedent rules**: if something off-limits happens mid-session, either fail the chain and start again from #1, or record the behavior as a precedent that is allowed from then on. Precedents carry across rounds and can be disabled, restored or deleted.
- **Reservation chain**: press "reserve" and start within the window (15 minutes by default, plus a 2-minute grace period). Missing it resets only the reservation chain; the main chain is untouched. The home screen shows both chains side by side, and a waiting reservation shows exactly what is at stake.
- **Elite, ordinary and scout chains**, matching the essay's "crown-prince succession" and "scouting tasks". Only one chain can be elite at a time.
- **Task groups**: arrange units into groups and run them in order, once or repeatedly, with group-level reservations.
- A running timer counts focused time and freezes while paused. Only successful sessions count toward focus time.

### Focus tree (RSIP)

- Parent-child links decide which focuses must be lit first; when a parent goes out, its branch rolls back.
- **Focus groups**: frames with a tolerance budget. A group stays valid while the number of failed members stays within its tolerance.
- **Long-press to rearrange**: drag a card beside another to reorder, onto a card to make it a sub-focus, into a group frame, or onto empty space to move it to the top level. Other cards slide aside and a dashed outline previews where it will land. Every move follows the tree's rules; for example, a lit focus can only sit under lit prerequisites.
- Extinguished focuses are archived with their reason, days held and miss count, and can be restored singly or as a whole branch.
- Freezing during emergencies (the essay's "watertight compartment"), upgradable focuses, an image gallery with ZIP import, and image export of the tree.

### Records

- **Calendar archive**: each day is shaded by focused time, with marks for favorites, notes and missed reservations. A year view shows the whole year; tap any day to see its records.
- **List**: the full text log with search, filters and statistics.
- Every record can be edited, annotated and favorited. Favorites have their own archive.

### Other

- Green, blue and orange themes, each in light, dark or follow-system mode.
- Full backup and restore, including focus images.
- Automatic sync between phone, tablet and PC on the same Wi-Fi or phone hotspot. Sync packages cover devices that are apart. You choose which version to keep when records conflict.

## Getting started

1. In "任务" (Tasks), create a chain and write its start trigger (your sacred seat) and target duration.
2. Back in "今日" (Today), write a small goal for this session and press "现在开始" (Start now), or "预约" (Reserve) if you are not ready yet.
3. If something tempts you mid-session, use "中断判定" (Judge interruption): fail the chain, or add a precedent.
4. In "国策" (Focus tree), start with the easiest small rules and light at most one per day. Long-press a card to rearrange it.
5. In "记录" (Records), look back on the calendar and favorite the sessions that matter.

## Run from source

Requires Node.js 24. In the repository folder:

```text
npm run dev
```

Open <http://127.0.0.1:4202/>. Run `npm test` for the automated tests.

## Build

The build script needs Python 3 and Pillow. In PowerShell:

```powershell
python -m pip install -r requirements-build.txt
python tools/build.py --assets-only
```

The single-file offline version is written to `dist/`. Use `--windows-only` or `--android-only` to build the desktop program or the APK.

- **Windows**: uses the system's .NET Framework C# compiler. Download the [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) SDK package and place it at `native/tooling/webview2.nupkg`, or point `LIANXU_WEBVIEW2_NUPKG` to it.
- **Android**: uses a JDK, Android SDK 35 and Android Gradle build tools 8.13.2. Set `JAVA_HOME` and `ANDROID_SDK_ROOT`. The script looks for Builder and apksig in the Gradle cache; you can also set `LIANXU_ANDROID_BUILDER_JAR`, `LIANXU_APKSIG_JAR`, `LIANXU_AAPT2` and `LIANXU_ANDROID_TMP`.
- **Signing**: the signing files live in a local `signing/` folder, created on the first build. To install over an existing copy you must reuse that copy's signing files, so an APK you build yourself cannot replace the one from Releases without uninstalling it first.

## Project layout

| Folder | Contents |
| --- | --- |
| `src/` | The whole interface and app logic (plain HTML, CSS and JavaScript, no framework) |
| `native/windows/` | Windows WebView2 host and local-network sync |
| `native/android/` | Android WebView host, file bridge and local-network sync |
| `tests/` | Node.js automated tests |
| `tools/` | Dev server and build scripts |

## Credits and license

- The methods come from edmond's Zhihu essay [*How to Improve Self-Control?*](https://www.zhihu.com/question/19888447/answer/1930799480401293785). The essay is shared under MIT-style terms that ask for credit to the original author. lianxu is an independent implementation with no affiliation with the author; read the essay for the full reasoning behind the methods.
- The "national focus tree" idea borrows a concept from strategy games. This repository contains no game assets; focus images are imported by each user.
- The [fflate](https://github.com/101arrowz/fflate) compression library is used under the MIT license (see `src/vendor/fflate-LICENSE.txt`). The Windows version uses Microsoft WebView2 (see `native/windows/WebView2_许可证.txt`).

lianxu is open source under the [MIT License](LICENSE). Issues and improvements are welcome.
