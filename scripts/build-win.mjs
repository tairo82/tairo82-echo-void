// Builds the Windows installer + portable .exe.
//  - On Windows: plain electron-builder.
//  - On Linux/macOS: electron-builder normally runs the intermediate NSIS installer through Wine
//    to obtain the uninstaller. Where Wine is unavailable/broken we switch electron-builder to its
//    built-in pure-JS UninstallerReader (the same code path it uses on macOS Catalina+), which
//    extracts the uninstaller from the installer without executing anything.
//    Icon/version resources are written with `resedit` (pure JS) in both cases.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
if (process.platform !== 'win32' && process.env.ECHO_USE_WINE !== '1') {
  const macosVersion = require('app-builder-lib/out/util/macosVersion');
  macosVersion.isMacOsCatalina = () => true;
  console.log('• Linux/macOS cross-build: NSIS uninstaller extracted with UninstallerReader (no Wine)');
}
const { build, Platform, Arch } = require('electron-builder');
const result = await build({ targets: Platform.WINDOWS.createTarget(['nsis', 'portable'], Arch.x64), publish: 'never' });
console.log('Artifacts:\n' + result.map((f) => '  ' + f).join('\n'));
