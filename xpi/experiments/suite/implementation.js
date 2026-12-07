/* Copyright (C) 2026 Enrico Miot (EndrX)
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
/* Experiment: the Skorpion suite settings file for the add-on.
 *
 * Reads ~/.config/skorpion-suite/settings.json ($XDG_CONFIG_HOME), where SKAI Manager
 * writes which model each app uses and whether its AI is on, and writes this app's
 * descriptor in ~/.local/share/skorpion-suite/apps.d/ ($XDG_DATA_HOME) so SKAI Manager
 * lists it. Nothing else on disk is reachable from here.
 */
"use strict";

var { ExtensionCommon } = ChromeUtils.importESModule("resource://gre/modules/ExtensionCommon.sys.mjs");

const SUITE_DIR = "skorpion-suite";
const KINDS = ["chat", "embedding"];

function homeDir() {
  return Services.dirsvc.get("Home", Ci.nsIFile).path;
}

// $VAR when it is an absolute path, else ~/<fallback> (the XDG rule).
function xdgDir(variable, fallback) {
  const value = Services.env.exists(variable) ? Services.env.get(variable) : "";
  return value && value.startsWith("/") ? value : PathUtils.join(homeDir(), ...fallback);
}

function settingsPath() {
  return PathUtils.join(xdgDir("XDG_CONFIG_HOME", [".config"]), SUITE_DIR, "settings.json");
}

function appsDir() {
  return PathUtils.join(xdgDir("XDG_DATA_HOME", [".local", "share"]), SUITE_DIR, "apps.d");
}

this.skaiSuite = class extends ExtensionCommon.ExtensionAPI {
  getAPI() {
    return {
      skaiSuite: {
        async readSettings() {
          try {
            return await IOUtils.readUTF8(settingsPath());
          } catch (e) {
            return "";
          }
        },

        async registerApp(id, name, description, models) {
          try {
            if (!/^[a-z][a-z0-9_]*$/.test(id)) {
              return;
            }
            const kinds = (models || []).filter((k) => KINDS.includes(k));
            const text = JSON.stringify({ id, name, description, models: kinds.length ? kinds : ["chat"] }, null, 2) + "\n";
            const dir = appsDir();
            const path = PathUtils.join(dir, `${id}.json`);
            if (await IOUtils.exists(path)) {
              try {
                if ((await IOUtils.readUTF8(path)) === text) {
                  return;
                }
              } catch (e) {
                // unreadable: write it again
              }
            }
            await IOUtils.makeDirectory(dir, { createAncestors: true });
            await IOUtils.writeUTF8(path, text, { tmpPath: `${path}.tmp` });
          } catch (e) {
            console.warn("SKAI: cannot write the SKAI Manager descriptor", e);
          }
        },
      },
    };
  }
};
