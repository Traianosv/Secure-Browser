# assets/icons

Place your app icons here. electron-builder expects:

| File         | Format | Size       | Platform      |
|-------------|--------|------------|---------------|
| icon.icns   | ICNS   | 512×512+   | macOS         |
| icon.ico    | ICO    | 256×256    | Windows       |
| icon.png    | PNG    | 512×512    | Linux         |

## Quick Generation

If you have a 1024×1024 PNG masterfile, you can generate all required
formats using the `electron-icon-builder` package:

```bash
npx electron-icon-builder --input=./assets/icons/icon-master.png --output=./assets/icons
```
