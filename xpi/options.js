/* Copyright (C) 2026 Enrico Miot (EndrX)
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
"use strict";

const $ = (id) => document.getElementById(id);

// The model is chosen only in SKAI Manager: this page shows what would be used now.
async function showModel() {
  const host = $("host").value.trim() || SKAI_DEFAULT_HOST;
  const { model, enabled } = await skaiResolve(host); // the host typed here counts at once, unsaved
  $("effective").textContent = !enabled
    ? "SKAI is turned off in SKAI Manager."
    : model
      ? `Model: chosen in SKAI Manager. Used now: ${model}.`
      : `Model: chosen in SKAI Manager. None available: Ollama is not reachable at ${host} or has no chat model installed.`;
}

async function load() {
  const settings = await skaiSettings();
  $("host").value = settings.ollama_host;
  await showModel();
}

$("refresh").addEventListener("click", showModel);
$("host").addEventListener("change", showModel);
$("save").addEventListener("click", async () => {
  await browser.storage.local.set({
    ollama_host: $("host").value.trim() || SKAI_DEFAULT_HOST,
  });
  $("status").textContent = "Saved.";
  setTimeout(() => ($("status").textContent = ""), 2000);
  await showModel();
});

load();
