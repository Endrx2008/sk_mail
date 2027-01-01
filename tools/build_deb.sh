#!/bin/sh
# Copyright (C) 2026 Enrico Miot (EndrX)
# Licensed under GNU GPL v3 or later — see the LICENSE file or <https://www.gnu.org/licenses/>
# SPDX-License-Identifier: GPL-3.0-or-later
# Build dist/sk-mail_<version>_all.deb (Skorpion OS / Debian 13).
set -eu
umask 022
cd "$(dirname "$0")/.."
PKG=sk-mail
VERSION=$(python3 -c 'import json; print(json.load(open("xpi/manifest.json"))["version"])')
STAGE="$PWD/build/deb/${PKG}_${VERSION}_all"
rm -rf "$STAGE"
ID=skai-thunderbird@skorpion-os
python3 tools/build_xpi.py >/dev/null
install -D -m 644 dist/skai-thunderbird.xpi "$STAGE/usr/share/webext/$ID.xpi"
mkdir -p "$STAGE/usr/lib/thunderbird/extensions"
ln -s "../../../share/webext/$ID.xpi" "$STAGE/usr/lib/thunderbird/extensions/$ID.xpi"

install -D -m 644 README.md "$STAGE/usr/share/doc/$PKG/README.md"
cat > "$STAGE/usr/share/doc/$PKG/copyright" <<TXT
Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: sk_mail
Upstream-Contact: Enrico Miot (EndrX)

Files: *
Copyright: 2026 Enrico Miot
License: GPL-3.0-or-later
 On Debian systems the full text is in /usr/share/common-licenses/GPL-3.
TXT
mkdir -p "$STAGE/DEBIAN"
cat > "$STAGE/DEBIAN/control" <<CTL
Package: $PKG
Version: $VERSION
Section: mail
Priority: optional
Architecture: all
Installed-Size: $(du -sk "$STAGE/usr" | cut -f1)
Depends: thunderbird (>= 1:128)
Recommends: skai-manager
Suggests: sk-notes
Maintainer: Enrico Miot (EndrX) <maintainer@localhost>
Homepage: https://github.com/Endrx2008/sk_mail
Description: SKAI for Thunderbird
 A sidebar with the local AI of Skorpion OS for the mail (summary, draft of a
 reply, chat) and for the calendar (a chat that adds, moves and deletes
 events). Thunderbird finds the add-on by itself.
CTL
find "$STAGE" -type d -exec chmod 755 {} +
mkdir -p dist
fakeroot dpkg-deb --build -Zxz "$STAGE" "dist/${PKG}_${VERSION}_all.deb" >/dev/null
echo "built dist/${PKG}_${VERSION}_all.deb"
