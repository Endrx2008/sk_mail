# sk_mail: SKAI for Thunderbird

A Thunderbird add-on of [Skorpion OS](https://github.com/Endrx2008/skorpion_os): **SKAI** in a sidebar on
the right, for mail and for the calendar. *Italiano: [README.it.md](README.it.md).*

## Versions in Skorpion OS

Skorpion OS includes this add-on, but each ISO carries the version that was ready when the ISO was built,
so the one in this repository may be newer. The updates reach Skorpion OS with its next version; you
can also install the latest release yourself at any time, as described below.

## Install

Download `sk-mail_<version>_all.deb` from the [latest release](https://github.com/Endrx2008/sk_mail/releases/latest), then:

```sh
sudo apt install ./sk-mail_*_all.deb
```

Thunderbird finds the add-on at its next start, for every user. Elsewhere, download `skai-thunderbird.xpi` from the [latest release](https://github.com/Endrx2008/sk_mail/releases/latest),
then in Thunderbird open **Add-ons and Themes → gear icon → Install Add-on From File** and select it.
Needs Thunderbird 128 or newer.

## What it does

- **Mail:** *Chat* about the open message, *Summary* in a few sentences, *Reply*: an editable draft and
  **Use this reply** to open it in a compose window.
- **Calendar:** a chat that adds, moves and deletes events; every deletion asks first.
- The toolbar button **SKAI** shows or hides the sidebar; the choice is remembered.

## SKAI

The add-on talks to the SKAI engine (`http://localhost:11434`). The model is chosen in SKAI Manager (the add-on
lists itself there as "SKAI for Thunderbird"); with no choice there, it uses the installed chat model with the most
parameters. If the AI is turned off in SKAI Manager, the "AI unavailable" message appears. The gear in the sidebar
opens the settings: another address of the engine, and the model in use now. When the engine is off, the model is missing or an
answer takes more than 10 minutes, a message says what happened.

When SKAI_ Memory is installed (it comes with the [`sk-notes`](https://github.com/Endrx2008/sk_notes)
package; then `sudo usermod -aG skai <user>`), what the other SKAI apps know is added to the prompt and
each exchange is recorded in the add-on's own notes (`plugins/sk_mail`). Without it nothing changes.

## Build

```sh
python3 tools/build_xpi.py          # → dist/skai-thunderbird.xpi
sh tools/build_deb.sh               # → dist/sk-mail_<version>_all.deb
```

`xpi/lib/skai_memory.js` is generated from `skai_memory/skai_memory.js` of sk_notes:
`python3 tools/make_memory_lib.py <path to skai_memory.js>`. Do not edit it by hand.

## License

GPL-3.0-or-later, see [LICENSE](LICENSE). © 2026 Enrico Miot (EndrX), founder and maintainer of Skorpion OS.
