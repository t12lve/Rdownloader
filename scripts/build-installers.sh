#!/usr/bin/env bash
set -euo pipefail

# BloodDownloader — Reproducible Multi-OS Native Compiler & Installer Packager
# Builds real native binaries + OS installers for Windows x64, Linux x64, macOS arm64 & macOS x64
# Runs cleanly on Ubuntu 24.04 / GitHub Actions ubuntu-latest (zero fragile macOS hosted runners).

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="${1:-2.2.0}"
OUT="$ROOT/dist-installer"
STAGE="$OUT/.stage"

echo "==> [1/6] Preparing clean staging directory ($OUT) for BloodDownloader v$VERSION"
rm -rf "$OUT"
mkdir -p "$OUT" "$STAGE/win" "$STAGE/linux-deb" "$STAGE/linux-tar" "$STAGE/macos-arm64" "$STAGE/macos-x64"

echo "==> [2/6] Building production Dracula Web UI (embedded with --base=./)"
cd "$ROOT"
npx vite build --base=./ --outDir="$STAGE/webdist"
# Keep embedded webdist lean (exclude docs/ & installer/ static copies from inside the binary)
rm -rf "$STAGE/webdist/docs" "$STAGE/webdist/installer"

# Temporarily populate desktop/webdist for go:embed, always restoring fallback on exit
BACKUP_INDEX="$(mktemp)"
cp "$ROOT/desktop/webdist/index.html" "$BACKUP_INDEX"
cleanup_webdist() {
  rm -rf "$ROOT/desktop/webdist"
  mkdir -p "$ROOT/desktop/webdist"
  cp "$BACKUP_INDEX" "$ROOT/desktop/webdist/index.html"
  rm -f "$BACKUP_INDEX" "$ROOT/desktop/resource_windows_amd64.syso"
}
trap cleanup_webdist EXIT

rm -rf "$ROOT/desktop/webdist"
cp -a "$STAGE/webdist" "$ROOT/desktop/webdist"

echo "==> [3/6] Compiling pure native Blood Linux binary (native/blooddownloader)"
if command -v blood >/dev/null 2>&1 || [ -x "$HOME/.blood/bin/blood" ]; then
  export PATH="$HOME/.blood/bin:$PATH"
  (
    cd "$ROOT/native"
    blood build -o "$STAGE/blooddownloader-blood-linux"
    "$STAGE/blooddownloader-blood-linux" --version
  )
else
  echo "ERROR: blood compiler not found on PATH" >&2
  exit 1
fi

echo "==> [4/6] Compiling Windows x64 .exe binaries (embedded ruby icon) & NSIS Setup .exe"
x86_64-w64-mingw32-windres --preprocessor=cpp \
  -i "$ROOT/desktop/blooddownloader.rc" \
  -o "$ROOT/desktop/resource_windows_amd64.syso" \
  -O coff -F pe-x86-64

(
  cd "$ROOT/desktop"
  go test -v ./...
  # GUI binary (no black console window on double-click, embeds ruby icon + Dracula UI)
  CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags="-s -w -H=windowsgui" -o "$STAGE/win/BloodDownloader.exe" .
  # Console CLI & MCP stdio binary (for PowerShell / Claude Desktop / Cursor)
  CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o "$STAGE/win/blooddownloader-cli.exe" .
)

# Build genuine Windows NSIS 3 solid-LZMA installer (.exe)
makensis -V2 \
  -DAPP_VERSION="$VERSION" \
  -DWIN_STAGE_DIR="$STAGE/win" \
  -DOUT_FILE="$OUT/BloodDownloader-Setup-x64.exe" \
  "$ROOT/installer/blooddownloader.nsi"

# Build Windows Portable ZIP (extract & double-click BloodDownloader.exe)
mkdir -p "$STAGE/win-portable/BloodDownloader-$VERSION-Portable"
cp "$STAGE/win/BloodDownloader.exe" "$STAGE/win-portable/BloodDownloader-$VERSION-Portable/"
cp "$STAGE/win/blooddownloader-cli.exe" "$STAGE/win-portable/BloodDownloader-$VERSION-Portable/"
cp "$ROOT/installer/blooddownloader.ico" "$STAGE/win-portable/BloodDownloader-$VERSION-Portable/"
cat > "$STAGE/win-portable/BloodDownloader-$VERSION-Portable/LISEZMOI.txt" <<EOF
BloodDownloader v$VERSION — Edition Portable Windows x64
=======================================================

- Double-cliquez sur BloodDownloader.exe pour ouvrir l'interface Dracula en local.
- Utilisez blooddownloader-cli.exe en ligne de commande ou en serveur MCP :
    blooddownloader-cli.exe --mcp
    blooddownloader-cli.exe analyze <fichier>
    blooddownloader-cli.exe download <url>
EOF
(cd "$STAGE/win-portable" && python3 -c "
import os, zipfile
with zipfile.ZipFile('$OUT/BloodDownloader-windows-x64-portable.zip', 'w', zipfile.ZIP_DEFLATED) as zf:
    for r, _, files in os.walk('BloodDownloader-$VERSION-Portable'):
        for fn in sorted(files):
            full = os.path.join(r, fn)
            zf.write(full, full)
")

echo "==> [5/6] Building Linux x64 native binaries, Debian/Ubuntu .deb installer & universal .tar.gz"
(
  cd "$ROOT/desktop"
  CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o "$STAGE/blooddownloader-app-linux" .
)

# 5a. Debian/Ubuntu .deb package
DEB="$STAGE/linux-deb"
mkdir -p \
  "$DEB/DEBIAN" \
  "$DEB/usr/bin" \
  "$DEB/usr/share/blooddownloader/assets" \
  "$DEB/usr/share/applications" \
  "$DEB/usr/share/icons/hicolor/256x256/apps" \
  "$DEB/usr/share/icons/hicolor/512x512/apps" \
  "$DEB/usr/share/mime/packages"

install -m 0755 "$STAGE/blooddownloader-blood-linux" "$DEB/usr/bin/blooddownloader"
install -m 0755 "$STAGE/blooddownloader-app-linux" "$DEB/usr/bin/blooddownloader-app"
cp -a "$ROOT/native/assets/." "$DEB/usr/share/blooddownloader/assets/"
install -m 0644 "$ROOT/installer/blooddownloader-256.png" "$DEB/usr/share/icons/hicolor/256x256/apps/blooddownloader.png"
install -m 0644 "$ROOT/installer/blooddownloader-512.png" "$DEB/usr/share/icons/hicolor/512x512/apps/blooddownloader.png"

cat > "$DEB/usr/share/applications/blooddownloader.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=BloodDownloader
GenericName=Gestionnaire de téléchargements
Comment=Gestionnaire de téléchargements natif en Blood (149 hébergeurs, multi-segments, MCP)
Exec=/usr/bin/blooddownloader-app %U
Icon=blooddownloader
Terminal=false
Categories=Network;FileTransfer;
MimeType=application/x-jdownloader-dlc;application/x-jdownloader-crawljob;application/metalink4+xml;
StartupNotify=true
EOF

cat > "$DEB/usr/share/mime/packages/blooddownloader-jd.xml" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
  <mime-type type="application/x-jdownloader-dlc">
    <comment>Conteneur BloodDownloader / JDownloader (.dlc)</comment>
    <glob pattern="*.dlc"/>
    <glob pattern="*.ccf"/>
    <glob pattern="*.rsdf"/>
    <glob pattern="*.jdc"/>
  </mime-type>
  <mime-type type="application/x-jdownloader-crawljob">
    <comment>File de téléchargements BloodDownloader (.crawljob)</comment>
    <glob pattern="*.crawljob"/>
  </mime-type>
</mime-info>
EOF

INSTALLED_KB="$(du -sk "$DEB/usr" | awk '{print $1}')"
cat > "$DEB/DEBIAN/control" <<EOF
Package: blooddownloader
Version: $VERSION
Section: net
Priority: optional
Architecture: amd64
Installed-Size: $INSTALLED_KB
Maintainer: BloodDownloader Contributors <https://github.com/t12lve/Rdownloader>
Homepage: https://t12lve.github.io/Rdownloader/
Description: Gestionnaire de telechargements natif en Blood
 Gestionnaire de telechargements rapide sans JVM : binaire natif Blood
 (/usr/bin/blooddownloader), interface locale Dracula (/usr/bin/blooddownloader-app),
 149 hebergeurs, multi-segments HTTP Range, conteneurs JDownloader et serveur MCP.
EOF

cat > "$DEB/DEBIAN/postinst" <<'EOF'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v update-mime-database >/dev/null 2>&1; then
  update-mime-database /usr/share/mime || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
exit 0
EOF
chmod 0755 "$DEB/DEBIAN/postinst"

cat > "$DEB/DEBIAN/postrm" <<'EOF'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v update-mime-database >/dev/null 2>&1; then
  update-mime-database /usr/share/mime || true
fi
exit 0
EOF
chmod 0755 "$DEB/DEBIAN/postrm"

dpkg-deb --root-owner-group --build "$DEB" "$OUT/BloodDownloader-linux-x64.deb"

# 5b. Universal Linux tarball with install.sh / uninstall.sh
LTAR="$STAGE/linux-tar/BloodDownloader-linux-x64"
mkdir -p "$LTAR/assets"
install -m 0755 "$STAGE/blooddownloader-blood-linux" "$LTAR/blooddownloader"
install -m 0755 "$STAGE/blooddownloader-app-linux" "$LTAR/blooddownloader-app"
cp -a "$ROOT/native/assets/." "$LTAR/assets/"
cp "$ROOT/installer/blooddownloader-256.png" "$LTAR/blooddownloader.png"
cp "$DEB/usr/share/applications/blooddownloader.desktop" "$LTAR/blooddownloader.desktop"

cat > "$LTAR/install.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PREFIX="${PREFIX:-$HOME/.local}"
mkdir -p "$PREFIX/bin" "$PREFIX/share/blooddownloader/assets" "$PREFIX/share/applications" "$PREFIX/share/icons/hicolor/256x256/apps"
install -m 0755 "$DIR/blooddownloader" "$PREFIX/bin/blooddownloader"
install -m 0755 "$DIR/blooddownloader-app" "$PREFIX/bin/blooddownloader-app"
cp -a "$DIR/assets/." "$PREFIX/share/blooddownloader/assets/"
install -m 0644 "$DIR/blooddownloader.png" "$PREFIX/share/icons/hicolor/256x256/apps/blooddownloader.png"
sed "s|/usr/bin/blooddownloader-app|$PREFIX/bin/blooddownloader-app|g" "$DIR/blooddownloader.desktop" > "$PREFIX/share/applications/blooddownloader.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database -q "$PREFIX/share/applications" || true
echo "BloodDownloader installé dans $PREFIX/bin (CLI: blooddownloader, UI: blooddownloader-app)."
EOF
chmod 0755 "$LTAR/install.sh"

cat > "$LTAR/uninstall.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
PREFIX="${PREFIX:-$HOME/.local}"
rm -f "$PREFIX/bin/blooddownloader" "$PREFIX/bin/blooddownloader-app" \
      "$PREFIX/share/applications/blooddownloader.desktop" \
      "$PREFIX/share/icons/hicolor/256x256/apps/blooddownloader.png"
rm -rf "$PREFIX/share/blooddownloader"
echo "BloodDownloader désinstallé de $PREFIX."
EOF
chmod 0755 "$LTAR/uninstall.sh"

tar -czf "$OUT/BloodDownloader-linux-x64.tar.gz" -C "$STAGE/linux-tar" BloodDownloader-linux-x64

echo "==> [6/6] Building macOS Apple Silicon (arm64) & Intel (x64) .app bundles & .dmg installers"
build_macos_dmg() {
  local GOARCH_VAL="$1"
  local LABEL="$2"
  local DMG_NAME="$3"
  local MSTAGE="$STAGE/macos-$LABEL"
  local APP="$MSTAGE/BloodDownloader.app"

  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
  (
    cd "$ROOT/desktop"
    CGO_ENABLED=0 GOOS=darwin GOARCH="$GOARCH_VAL" go build -trimpath -ldflags="-s -w" -o "$APP/Contents/MacOS/BloodDownloader" .
  )
  chmod 0755 "$APP/Contents/MacOS/BloodDownloader"
  cp "$ROOT/installer/BloodDownloader.icns" "$APP/Contents/Resources/BloodDownloader.icns"

  cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>fr</string>
  <key>CFBundleExecutable</key>
  <string>BloodDownloader</string>
  <key>CFBundleIconFile</key>
  <string>BloodDownloader</string>
  <key>CFBundleIdentifier</key>
  <string>io.github.t12lve.blooddownloader</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>BloodDownloader</string>
  <key>CFBundleDisplayName</key>
  <string>BloodDownloader</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>$VERSION</string>
  <key>CFBundleVersion</key>
  <string>$VERSION</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>CFBundleDocumentTypes</key>
  <array>
    <dict>
      <key>CFBundleTypeName</key>
      <string>BloodDownloader Container</string>
      <key>CFBundleTypeRole</key>
      <string>Viewer</string>
      <key>CFBundleTypeExtensions</key>
      <array>
        <string>dlc</string>
        <string>crawljob</string>
        <string>meta4</string>
        <string>metalink</string>
        <string>ccf</string>
        <string>rsdf</string>
      </array>
    </dict>
  </array>
</dict>
</plist>
EOF

  ln -s /Applications "$MSTAGE/Applications"
  cat > "$MSTAGE/LISEZMOI.txt" <<EOF
BloodDownloader v$VERSION — macOS ($LABEL)
==========================================

Installation :
1. Glissez BloodDownloader.app dans le dossier Applications.
2. Si macOS Gatekeeper signale une app open source non signée Apple Developer :
     xattr -dr com.apple.quarantine /Applications/BloodDownloader.app

Serveur MCP / CLI dans le Terminal :
  /Applications/BloodDownloader.app/Contents/MacOS/BloodDownloader --mcp
  /Applications/BloodDownloader.app/Contents/MacOS/BloodDownloader --version
EOF

  xorriso -as mkisofs \
    -V "BloodDownloader" \
    -hfsplus \
    -r -J \
    -o "$OUT/$DMG_NAME" \
    "$MSTAGE" >/dev/null 2>&1
}

build_macos_dmg "arm64" "arm64" "BloodDownloader-macos-arm64.dmg"
build_macos_dmg "amd64" "x64" "BloodDownloader-macos-x64.dmg"

echo "==> Generating SHA256SUMS.txt & verifying every produced installer"
(
  cd "$OUT"
  rm -rf "$STAGE"
  sha256sum \
    BloodDownloader-Setup-x64.exe \
    BloodDownloader-windows-x64-portable.zip \
    BloodDownloader-linux-x64.deb \
    BloodDownloader-linux-x64.tar.gz \
    BloodDownloader-macos-arm64.dmg \
    BloodDownloader-macos-x64.dmg > SHA256SUMS.txt
  ls -lh
  echo "--- Binary & Archive Format Verification ---"
  file \
    BloodDownloader-Setup-x64.exe \
    BloodDownloader-windows-x64-portable.zip \
    BloodDownloader-linux-x64.deb \
    BloodDownloader-linux-x64.tar.gz \
    BloodDownloader-macos-arm64.dmg \
    BloodDownloader-macos-x64.dmg
  dpkg-deb -I BloodDownloader-linux-x64.deb
)
