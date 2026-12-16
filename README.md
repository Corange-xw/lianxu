# lianxu

English | [简体中文](README.zh-CN.md)

**Build your own order of focus, one kept promise at a time.**

⭐ If lianxu helps you, please give it a star!

lianxu (Chinese name 链序, "chain order") is a fully offline focus and habit app for Windows and Android. All data stays on your own devices. It turns the two self-control methods from edmond's Zhihu essay [*How to Improve Self-Control?*](https://www.zhihu.com/question/19888447/answer/1930799480401293785) (in Chinese) into a tool you can use every day:

- **Chained Time-Delay Protocol (CTDP)**: a "sacred seat" starts each focus session, "precedent rules" settle every exception, and "reservations" make starting easier.
- **Recursive Stabilization Iteration Protocol (RSIP)**: small rules ("policies") are organized into a policy tree that gradually shifts your whole daily routine.

<p align="center">
  <img src="docs/screenshots/home.png" width="24%" alt="Home on one screen">
  <img src="docs/screenshots/reservation.png" width="24%" alt="Waiting reservation and what is at stake">
  <img src="docs/screenshots/chains.png" width="24%" alt="Reservation chains with levels">
  <img src="docs/screenshots/chain-detail.png" width="24%" alt="Chain detail with radar chart and session grid">
</p>
<p align="center">
  <img src="docs/screenshots/policy-tree.png" width="24%" alt="Policy tree with the card slot open">
  <img src="docs/screenshots/policy-library.png" width="24%" alt="Policy library as cards">
  <img src="docs/screenshots/levels.png" width="24%" alt="Rank, experience and reviews">
  <img src="docs/screenshots/records-calendar.png" width="24%" alt="Records calendar">
</p>

The app is available in English and Chinese. It follows your system language at first; change it any time under **Settings → Appearance → Language**.

## Download

Get the latest version from [Releases](../../releases/latest):

| File | For |
| --- | --- |
| `lianxu_Android_<version>.apk` | Android 8.0 or later (including HarmonyOS devices that run Android apps) |
| `lianxu_Windows_x64_<version>.exe` | Windows 10 / 11 (64-bit); needs the WebView2 runtime, which most systems already have |
| `lianxu_offline_web_<version>.html` | Any modern browser; double-click to try it |

All three have the same features, except that automatic sync over the local network needs the Android or Windows app. There is no account, no cloud and no upload.

## Features

### Focus chains (CTDP)

- **Focus chains**: trigger your "sacred seat" (for example, "sit at the desk and put on headphones") to start a session. Each success adds a link: #1, #2, #3…
- **Reservation chains** are created and managed on their own. Each has a signal (for example, snapping your fingers), a time window (15 minutes by default, plus a 2-minute grace period), its own count and its own precedents. Give the signal, then start focusing before time runs out. Missing a reservation resets only that reservation chain.
- **Precedent rules**: if something off-limits happens mid-session, either fail the chain and start again from #1, or record the behavior as a precedent that is allowed from then on. Precedents carry across rounds and can be disabled, restored or deleted.
- **Levels**: focus chains rise with hours of successful focus, reservation chains with reservations kept (levels at 0, 10, 30, 100, 300 and 1000). Tap a level to see the full table and how far the next one is. A detail page shows a radar chart against your other chains, a grid of past sessions, and the chain's precedents.
- **Elite, ordinary and scout chains**, matching the essay's "crown-prince succession" and "scouting tasks". Only one chain can be elite at a time.
- **Task groups**: arrange units into groups and run them in order, once or repeatedly, with group-level reservations.
- A running timer counts focused time and freezes while paused. Only successful sessions count toward focus time, and a session that runs past midnight counts for the day it started.

### Policy tree (RSIP)

- Parent-child links decide which policies must be lit first; when a parent goes out, its branch goes out with it.
- **Policy groups**: frames with a tolerance budget. A group stays valid while the number of failed members stays within its tolerance.
- **Long-press to rearrange**: drag a card beside another to reorder, onto a card to make it a child, into a group frame, or onto empty space to move it to the top level. Other cards slide aside and a dashed outline previews where it will land. Every move follows the tree's rules; for example, a lit policy can only sit under lit prerequisites.
- **Library and card slot**: browse every policy as a card, on the tree or archived. Open the slot on the tree page and drag an archived policy straight back onto the tree; a branch archived together comes back together.
- **Points** measure the tree as it stands: +1 per lit policy, +1 per reinforcement level, and +0.01 per day for each policy that stays lit. They leave with the policy when it goes out. Every 10 points is a new rank; tap your rank to see all of them.
- **Experience** is kept: +0.01 for every day a policy was lit, plus the points lost in a setback once you write a review of it. Reviews can be edited, deleted and restored.
- An optional **fantasy mode** names the ranks after the cultivation realms of Chinese fantasy novels. The rules stay the same.
- Freezing during emergencies (the essay's "watertight compartment"), an image gallery with ZIP import, and image export of the tree.

### Records

- **Calendar archive**: five shades for focused time, with marks for policy changes, favorites, notes and missed reservations. A year view shows the whole year; tap any day to see its records and what changed on the tree.
- **List**: the full text log with search, filters and statistics.
- Every record can be edited, annotated and favorited. Favorites have their own archive.

### Other

- Green, blue and orange themes, each in light, dark or follow-system mode.
- Full backup and restore, including focus images.
- Automatic sync between phone, tablet and PC on the same Wi-Fi or phone hotspot. Sync packages cover devices that are apart. You choose which version to keep when records conflict.

## Getting started

1. In **Chains**, create a focus chain and write its focus sign (your sacred seat) and target. Create a reservation chain too if you want a gentler way to start.
2. Back in **Today**, write a small goal for this session and press **Focus now**, or **Reserve** if you are not ready yet.
3. If something tempts you mid-session, press **Interrupt**: fail the session, or add a precedent.
4. In **Policies**, start with the easiest small rules and light at most one per day. Long-press a card to rearrange it. If one goes out, write a short review and turn it into a better rule.
5. In **Records**, look back on the calendar and favorite the sessions that matter.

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

Interface text is written in Chinese in the source, with English in `src/i18n-en.js`. After changing any text, run `node --expose-internals tools/check_i18n.cjs` to find anything left untranslated.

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
- The 2.13 redesign and the level and review mechanics were inspired by [Chain](https://www.chainfocusapp.com/), another app built on the same essay. lianxu shares no code or artwork with it and is not affiliated with it.
- The [fflate](https://github.com/101arrowz/fflate) compression library is used under the MIT license (see `src/vendor/fflate-LICENSE.txt`). The Windows version uses Microsoft WebView2 (see `native/windows/WebView2_许可证.txt`).

lianxu is open source under the [MIT License](LICENSE). Issues and improvements are welcome.
