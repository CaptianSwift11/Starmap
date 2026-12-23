#!/bin/sh
set -eu
cd -- "$(dirname -- "$0")"
appdir="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
id=starmap3-companion.desktop
mkdir -p "$appdir"
node --input-type=module - "$appdir/$id" <<'JS'
import fs from 'node:fs'
const launcher=fs.realpathSync('Start Starmap 3.sh')
if(/["\\$`%\r\n]/.test(launcher))throw Error('Unsupported special character in launcher path')
fs.writeFileSync(process.argv[2],`[Desktop Entry]
Type=Application
Name=Starmap 3 Player Companion
Exec=/bin/sh "${launcher}" --player-link %u
Terminal=false
NoDisplay=true
MimeType=x-scheme-handler/starmap-companion;
`)
JS
desktop-file-validate "$appdir/$id"
update-desktop-database "$appdir"
xdg-mime default "$id" x-scheme-handler/starmap-companion
xdg-mime query default x-scheme-handler/starmap-companion
