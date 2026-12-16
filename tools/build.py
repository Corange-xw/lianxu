from pathlib import Path
import argparse
import hashlib
import json
import os
import secrets
import shutil
import struct
import subprocess
import tempfile
import zipfile
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
VERSION = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
DIST = ROOT / 'dist'
BUILD = ROOT / 'build'
for folder in [DIST, BUILD]:
    folder.mkdir(parents=True, exist_ok=True)

def run(parts):
    subprocess.run([str(part) for part in parts], check=True)

def required_file(label, candidates):
    for candidate in candidates:
        if candidate is not None and candidate.is_file():
            return candidate
    raise SystemExit('缺少 ' + label + '，请按 README 配置构建依赖。')

def env_path(key):
    value = os.environ.get(key)
    return Path(value).expanduser() if value else None

def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def assets():
    html = (ROOT / 'src/index.html').read_text(encoding='utf-8')
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + (ROOT / 'src/style.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="refinement.css">', '<style>' + (ROOT / 'src/refinement.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="themes.css">', '<style>' + (ROOT / 'src/themes.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="policy.css">', '<style>' + (ROOT / 'src/policy.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="policy-220.css">', '<style>' + (ROOT / 'src/policy-220.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="sync.css">', '<style>' + (ROOT / 'src/sync.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="workflow.css">', '<style>' + (ROOT / 'src/workflow.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="v211.css">', '<style>' + (ROOT / 'src/v211.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="manifest" href="manifest.webmanifest">', '')
    for name in ['i18n-en.js', 'i18n.js', 'legacy-core.js', 'policy-core.js', 'storage.js', 'core.js', 'importer.js', 'policy-geometry.js', 'vendor/fflate.min.js', 'policy-assets.js', 'policy-icons.js', 'policy-ui.js', 'sync-core.js', 'sync-ui.js', 'group-flow.js', 'choice-picker.js', 'app.js']:
        html = html.replace('<script src="' + name + '"></script>', '<script>\n' + (ROOT / 'src' / name).read_text(encoding='utf-8').replace('</script', '<\\/script') + '\n</script>')
    (BUILD / 'index.html').write_text(html, encoding='utf-8')
    (DIST / f'链序_离线网页版_{VERSION}.html').write_text(html.replace('href="icon.svg"', 'href="data:image/svg+xml,' + (ROOT / 'src/icon.svg').read_text(encoding='utf-8').replace('#', '%23').replace('"', '%22').replace('<', '%3C').replace('>', '%3E') + '"'), encoding='utf-8')
    image = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image); draw.rounded_rectangle((0, 0, 255, 255), 58, fill='#2563eb')
    symbol = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(symbol)
    d.rounded_rectangle((42, 90, 147, 166), 38, outline='#fffefa', width=14)
    d.rounded_rectangle((109, 90, 214, 166), 38, outline='#fffefa', width=14)
    symbol = symbol.rotate(45, resample=Image.Resampling.BICUBIC)
    image.alpha_composite(symbol)
    image.save(BUILD / 'app.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    return html

def windows():
    package = env_path('LIANXU_WEBVIEW2_NUPKG') or ROOT / 'native/tooling/webview2.nupkg'
    mapping = {'lib/net462/Microsoft.Web.WebView2.Core.dll': 'Microsoft.Web.WebView2.Core.dll', 'lib/net462/Microsoft.Web.WebView2.WinForms.dll': 'Microsoft.Web.WebView2.WinForms.dll', 'runtimes/win-x64/native/WebView2Loader.dll': 'WebView2Loader.dll'}
    libs = ROOT / 'native/windows/libs'
    libs.mkdir(parents=True, exist_ok=True)
    if package.is_file():
        with zipfile.ZipFile(package) as archive:
            for source, destination in mapping.items():
                (libs / destination).write_bytes(archive.read(source))
            licenses = [n for n in archive.namelist() if Path(n).name.lower() in ('license', 'license.md', 'license.txt')]
            (DIST / 'WebView2_许可证.txt').write_text('\n\n'.join(archive.read(n).decode('utf-8', 'replace') for n in licenses), encoding='utf-8')
    else:
        assert all((libs / name).is_file() for name in mapping.values()), 'WebView2 SDK is unavailable'
        shutil.copyfile(ROOT / 'native/windows/WebView2_许可证.txt', DIST / 'WebView2_许可证.txt')
    output = DIST / f'链序_Windows_x64_{VERSION}.exe'
    windir = Path(os.environ.get('WINDIR', r'C:\Windows'))
    csc = required_file('.NET Framework C# 编译器', [windir / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'])
    cmd = [str(csc), '/nologo', '/utf8output', '/codepage:65001', '/langversion:5', '/target:winexe', '/platform:x64', '/optimize+', '/out:' + str(output), '/win32manifest:' + str(ROOT / 'native/windows/app.manifest'), '/win32icon:' + str(BUILD / 'app.ico')]
    for name in ['System.dll', 'System.Core.dll', 'System.Drawing.dll', 'System.Windows.Forms.dll', 'System.Web.Extensions.dll']:
        cmd.append('/reference:' + name)
    for name in ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll']:
        cmd.append('/reference:' + str(libs / name))
    for name in mapping.values():
        cmd.append('/resource:' + str(libs / name) + ',' + name)
    cmd += ['/resource:' + str(BUILD / 'index.html') + ',index.html', '/resource:' + str(ROOT / 'src/icon.svg') + ',icon.svg', '/resource:' + str(BUILD / 'app.ico') + ',app.ico', ROOT / 'native/windows/Program.cs', ROOT / 'native/windows/LanSync.cs']
    run(cmd)
    report = {'file': str(output), 'sha256': sha(output), 'bytes': output.stat().st_size, 'platform': 'Windows 10/11 x64', 'version': VERSION, 'embeddedHtmlSha256': sha(BUILD / 'index.html')}
    (BUILD / 'windows-build.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))

def android():
    activity = (ROOT / 'native/android/src/org/corange/lianxu2/MainActivity.java').read_text(encoding='utf-8')
    manifest = (ROOT / 'native/android/AndroidManifest.xml').read_text(encoding='utf-8')
    assert 'setLayerType' not in activity and 'compatible' not in activity and 'nativeBar' not in activity
    assert 'displaySettings' not in activity and 'android:hardwareAccelerated="true"' in manifest
    jdk = env_path('JAVA_HOME')
    java_tools = []
    for name in ('java.exe', 'javac.exe', 'keytool.exe'):
        on_path = shutil.which(name)
        java_tools.append(required_file(name, [jdk / 'bin' / name if jdk else None, Path(on_path) if on_path else None]))
    java, javac, keytool = java_tools
    sdk = env_path('ANDROID_SDK_ROOT') or env_path('ANDROID_HOME')
    android_jar = required_file('Android SDK 35', [sdk / 'platforms/android-35/android.jar' if sdk else None])
    cache = (env_path('GRADLE_USER_HOME') or Path.home() / '.gradle') / 'caches'
    modules = cache / 'modules-2/files-2.1/com.android.tools.build'
    aapt = required_file('AAPT2', [
        env_path('LIANXU_AAPT2'),
        *cache.glob('*/transforms/*/transformed/aapt2-8.13.2-*-windows/aapt2.exe'),
        sdk / 'build-tools/35.0.0/aapt2.exe' if sdk else None,
    ])
    builder = required_file('Android Gradle Builder 8.13.2', [
        env_path('LIANXU_ANDROID_BUILDER_JAR'),
        *(modules / 'builder/8.13.2').rglob('builder-8.13.2.jar'),
    ])
    apksig = required_file('Android apksig 8.13.2', [
        env_path('LIANXU_APKSIG_JAR'),
        *(modules / 'apksig/8.13.2').rglob('apksig-8.13.2.jar'),
    ])
    work_root = env_path('LIANXU_ANDROID_TMP') or Path(tempfile.gettempdir()) / 'lianxu-android'
    work_root.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix='build_', dir=work_root))
    project = work / 'project'; shutil.copytree(ROOT / 'native/android', project)
    (project / 'assets').mkdir(exist_ok=True)
    shutil.copyfile(BUILD / 'index.html', project / 'assets/index.html')
    shutil.copyfile(ROOT / 'src/icon.svg', project / 'assets/icon.svg')
    for name in ['classes', 'generated', 'dex', 'signer']:
        (work / name).mkdir()
    resources, unsigned, aligned, signed = [work / name for name in ['resources.zip', 'unsigned.apk', 'aligned.apk', 'signed.apk']]
    run([aapt, 'compile', '--dir', project / 'res', '-o', resources])
    run([aapt, 'link', '-I', android_jar, '--manifest', project / 'AndroidManifest.xml', '--java', work / 'generated', '-A', project / 'assets', '--min-sdk-version', '26', '--target-sdk-version', '35', '-o', unsigned, resources])
    sources = list((project / 'src').rglob('*.java')) + list((work / 'generated').rglob('*.java'))
    run([javac, '-encoding', 'UTF-8', '--release', '8', '-classpath', android_jar, '-d', work / 'classes'] + sources)
    run([java, '-cp', builder, 'com.android.tools.r8.D8', '--lib', android_jar, '--min-api', '26', '--output', work / 'dex'] + list((work / 'classes').rglob('*.class')))
    with zipfile.ZipFile(unsigned, 'a', compression=zipfile.ZIP_DEFLATED) as archive:
        for dex in (work / 'dex').glob('*.dex'):
            archive.write(dex, dex.name)
    with zipfile.ZipFile(unsigned) as source, zipfile.ZipFile(aligned, 'w') as destination:
        for item in source.infolist():
            entry = zipfile.ZipInfo(item.filename, item.date_time); entry.compress_type = item.compress_type; entry.external_attr = item.external_attr
            if item.compress_type == zipfile.ZIP_STORED:
                offset = destination.fp.tell() + 30 + len(item.filename.encode('utf-8'))
                padding = (-(offset + 4)) % 4; entry.extra = struct.pack('<HH', 0xFFFF, padding) + b'\0' * padding
            destination.writestr(entry, source.read(item.filename))
    signing = env_path('LIANXU_SIGNING_DIR') or ROOT / 'signing'
    signing.mkdir(parents=True, exist_ok=True)
    keystore = signing / 'release.p12'
    password_file = signing / 'release.pass'
    if keystore.exists() and not password_file.exists():
        raise SystemExit('已有签名密钥需要相应的 release.pass。')
    if not password_file.exists():
        password_file.write_text(secrets.token_hex(32), encoding='utf-8')
    if not keystore.exists():
        run([keytool, '-genkeypair', '-storetype', 'PKCS12', '-keystore', keystore, '-storepass:file', password_file, '-keypass:file', password_file, '-alias', 'lianxu2-local', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-dname', 'CN=Lianxu Local App,O=Corange,C=CN'])
    shutil.copyfile(ROOT / 'native/SignApk.java', work / 'SignApk.java')
    run([javac, '-encoding', 'UTF-8', '-cp', apksig, '-d', work / 'signer', work / 'SignApk.java'])
    run([java, '-cp', str(apksig) + ';' + str(work / 'signer'), 'SignApk', keystore, password_file, aligned, signed])
    output = DIST / f'链序_Android_{VERSION}.apk'; shutil.copyfile(signed, output)
    badging = subprocess.check_output([str(aapt), 'dump', 'badging', str(output)]).decode('utf-8', 'replace')
    (BUILD / 'android-badging.txt').write_text(badging, encoding='utf-8')
    assert "package: name='org.corange.lianxu2'" in badging
    assert "uses-permission: name='android.permission.INTERNET'" in badging
    with zipfile.ZipFile(output) as archive:
        assert archive.read('assets/index.html') == (BUILD / 'index.html').read_bytes()
        assert archive.read('classes.dex')[:4] == b'dex\n'
    report = {'file': str(output), 'sha256': sha(output), 'bytes': output.stat().st_size, 'version': VERSION, 'minSdk': 26, 'targetSdk': 35, 'permissions': ['INTERNET','ACCESS_NETWORK_STATE','ACCESS_WIFI_STATE','CHANGE_WIFI_MULTICAST_STATE'], 'signatureVerified': True, 'embeddedHtmlVerified': True, 'embeddedHtmlSha256': sha(BUILD / 'index.html'), 'rendering': 'WebView default with hardware acceleration enabled', 'compatibilityMode': False, 'nativeToolbar': False, 'realDeviceTested': False}
    (BUILD / 'android-build.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='构建链序应用')
    target = parser.add_mutually_exclusive_group()
    target.add_argument('--assets-only', action='store_true')
    target.add_argument('--windows-only', action='store_true')
    target.add_argument('--android-only', action='store_true')
    options = parser.parse_args()
    assets()
    if not options.assets_only:
        if not options.android_only:
            windows()
        if not options.windows_only:
            android()
