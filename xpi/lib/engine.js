/* Copyright (C) 2026 Enrico Miot (EndrX)
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
/* Minimal client for the REST API of the local SKAI engine, shared by the sidebar,
 * the options page and the background script.
 *
 * Same behaviour as every SKAI tool:
 * - the host comes from the add-on settings (storage.local);
 * - the model and the on/off switch come from SKAI Manager, through
 *   ~/.config/skorpion-suite/settings.json (read by the skaiSuite experiment
 *   each time): the model chosen there for "sk_mail" when it is installed,
 *   otherwise the installed chat model with the most parameters
 *   (parameter_size from /api/tags, the size on disk only breaking ties).
 *   Embedding models are never used for chat. Rules: SKAI_APPS.md of
 *   SKAI Manager;
 * - /api/chat is called streaming (pieces joined here), optional JSON mode
 *   and temperature.
 */
"use strict";

const SKAI_DEFAULT_HOST = "http://localhost:11434";
const SKAI_MODELS_TIMEOUT = 5000;
// Generous: on a slow CPU just reading a long email takes minutes, and
// giving up early shows "AI unavailable" although the SKAI engine is working.
const SKAI_CHAT_TIMEOUT = 600000;
// How this add-on is listed in, and configured by, SKAI Manager.
const SKAI_APP_ID = "sk_mail";
const SKAI_APP_NAME = "SKAI for Thunderbird";
const SKAI_APP_DESCRIPTION = "Mail and calendar: SKAI chat, summaries, replies";
const SKAI_APP_MODELS = ["chat"];

/* Every failure carries a kind, so the sidebar can show the right message:
 *   unavailable    the SKAI engine cannot be reached, no model is installed, or the AI is
 *                  turned off in SKAI Manager
 *   model_missing  the SKAI engine says the model it was asked to use is not installed
 *   timeout        nothing arrived from the SKAI engine for too long
 *   interrupted    the answer stopped half way (the SKAI engine closed or restarted)
 *   server         the SKAI engine answered with an error (e.g. out of memory)
 *   invalid        the SKAI engine's answer could not be read
 *   empty          the model answered with no text
 */
class EngineError extends Error {
  constructor(kind, message, detail = "") {
    super(message);
    this.kind = kind;
    this.detail = detail;
  }
}

function skaiBaseUrl(host) {
  return (host || SKAI_DEFAULT_HOST).replace(/\/+$/, "");
}

async function skaiFetchJson(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(url, { ...options, signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted) {
      throw new EngineError("timeout", `No answer from ${url} in ${timeoutMs} ms.`);
    }
    throw new EngineError("unavailable", `Cannot reach the SKAI engine at ${url}: ${e.message || e}`);
  } finally {
    clearTimeout(timer);
  }
  let data;
  try {
    data = await response.json();
  } catch (e) {
    throw new EngineError("invalid", `Invalid reply from the SKAI engine (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    const detail = (data && data.error) || `HTTP ${response.status}`;
    throw new EngineError("server", `SKAI engine error: ${detail}`, detail);
  }
  return data;
}

async function skaiSettings() {
  const stored = await browser.storage.local.get(null);
  // an address saved by an older version, whose key had a longer name, still counts
  const older = Object.keys(stored).find((k) => k.endsWith("_host"));
  return { host: stored.host || stored[older] || SKAI_DEFAULT_HOST };
}

/** Installed models with their details, like list_models_detailed(). */
async function skaiListModelsDetailed(host) {
  const data = await skaiFetchJson(`${skaiBaseUrl(host)}/api/tags`, {}, SKAI_MODELS_TIMEOUT);
  return (data.models || [])
    .filter((m) => m && m.name)
    .map((m) => ({
      name: m.name,
      size: m.size || 0,
      parameter_size: (m.details && m.details.parameter_size) || "",
      quantization_level: (m.details && m.details.quantization_level) || "",
      family: (m.details && m.details.family) || "",
      families: (m.details && m.details.families) || [],
    }));
}

/** '14.8B', '494.03M', '8x7B' -> comparable number; empty or unknown -> 0. */
function skaiParameterCount(parameterSize) {
  const match = /^(?:(\d+)\s*x\s*)?([\d.]+)\s*([kmbt]?)/i.exec((parameterSize || "").trim());
  if (!match) {
    return 0;
  }
  const mult = { "": 1, k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[match[3].toLowerCase()];
  const count = parseFloat(match[2]) * mult * (match[1] ? parseInt(match[1], 10) : 1);
  return Number.isFinite(count) ? count : 0;
}

const SKAI_EMBED_NAME = /embed|minilm|bge-|bge:|mxbai|nomic-embed|snowflake-arctic-embed|granite-embedding/i;
const SKAI_EMBED_FAMILIES = ["bert", "nomic-bert", "xlm-roberta", "jina-bert-v2"];

/** True for an embedding model (it cannot chat): decided from the name and the family. */
function skaiIsEmbeddingModel(model) {
  const families = [model.family, ...(model.families || [])].map((f) => String(f || "").toLowerCase());
  return SKAI_EMBED_NAME.test(model.name || "") || families.some((f) => SKAI_EMBED_FAMILIES.includes(f));
}

/** The installed model with the most parameters (then the biggest file), or "". */
function skaiPickBest(models) {
  const chat = models.filter((m) => !skaiIsEmbeddingModel(m));
  if (!chat.length) {
    return "";
  }
  const best = chat.reduce((a, b) => {
    const pa = skaiParameterCount(a.parameter_size);
    const pb = skaiParameterCount(b.parameter_size);
    if (pb !== pa) {
      return pb > pa ? b : a;
    }
    return (b.size || 0) > (a.size || 0) ? b : a;
  });
  return best.name;
}

/** The chosen model if it is installed ("x" also matches "x:latest"), else the best chat model, or "". */
function skaiPickChatModel(chosen, models) {
  if (chosen) {
    for (const candidate of [chosen, `${chosen}:latest`]) {
      // an embedding model can't chat: never taken, even when chosen
      if (models.some((m) => m.name === candidate && !skaiIsEmbeddingModel(m))) {
        return candidate;
      }
    }
  }
  return skaiPickBest(models);
}

/** What SKAI Manager wrote in settings.json, read now (never cached): {} when missing or not valid. */
async function skaiSuiteSettings() {
  try {
    const data = JSON.parse(await browser.skaiSuite.readSettings());
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (e) {
    return {};
  }
}

/** {enabled, chat_model} chosen in SKAI Manager for this add-on. */
function skaiAppConfig(suite) {
  const apps = suite.skai_apps;
  let entry = apps && typeof apps === "object" ? apps[SKAI_APP_ID] : null;
  entry = entry && typeof entry === "object" ? entry : {};
  return {
    enabled: suite.skai_enabled !== false && entry.enabled !== false,
    chat_model: String(entry.chat_model || ""),
  };
}

/** Lists this add-on in SKAI Manager (descriptor file); called once at start-up, never throws. */
async function skaiRegisterApp() {
  try {
    await browser.skaiSuite.registerApp(SKAI_APP_ID, SKAI_APP_NAME, SKAI_APP_DESCRIPTION, SKAI_APP_MODELS);
  } catch (e) {
    console.warn("SKAI: cannot register in SKAI Manager", e);
  }
}

/**
 * Host and model to use now: {host, model, enabled}. enabled is false when the
 * AI is turned off in SKAI Manager (then model is ""); model is also "" when
 * the SKAI engine cannot be reached or has no chat model. hostOverride (the options
 * page, before saving) replaces the stored host.
 */
async function skaiResolve(hostOverride = "") {
  const settings = await skaiSettings();
  const host = hostOverride || settings.host || SKAI_DEFAULT_HOST;
  const config = skaiAppConfig(await skaiSuiteSettings());
  if (!config.enabled) {
    return { host, model: "", enabled: false };
  }
  let model = "";
  try {
    model = skaiPickChatModel(config.chat_model, await skaiListModelsDetailed(host));
  } catch (e) {
    model = "";
  }
  return { host, model, enabled: true };
}

/**
 * Sends a conversation ({role, content} list) and returns the assistant's
 * text. Throws EngineError (see its kinds above) on any failure.
 *
 * The answer is streamed: the SKAI engine sends each piece as soon as it is made, so
 * neither Thunderbird's own 5-minute "no answer yet" limit nor our timeout
 * cut off a slow model. The timeout counts from the last piece received.
 */
async function skaiChat(messages, { json = false, temperature = null, timeout = SKAI_CHAT_TIMEOUT } = {}) {
  const { host, model, enabled } = await skaiResolve();
  if (!enabled) {
    throw new EngineError("unavailable", "The AI is turned off in SKAI Manager.");
  }
  if (!model) {
    throw new EngineError("unavailable", "The SKAI engine is not reachable or no model installed.");
  }
  const payload = { model, messages, stream: true };
  if (json) {
    payload.format = "json";
  }
  if (temperature !== null) {
    payload.options = { temperature };
  }
  const url = `${skaiBaseUrl(host)}/api/chat`;
  const controller = new AbortController();
  let timer = null;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), timeout);
  };
  arm();
  let content = "";
  try {
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (e) {
      if (controller.signal.aborted) {
        throw new EngineError("timeout", `The SKAI engine sent nothing for ${timeout / 1000} s.`);
      }
      throw new EngineError("unavailable", `Cannot reach the SKAI engine at ${url}: ${e.message || e}`);
    }
    if (!response.ok) {
      let detail = "";
      try {
        detail = (await response.json()).error || "";
      } catch (e) {
        // not JSON
      }
      detail = detail || `HTTP ${response.status}`;
      // The SKAI engine answers 404 "model 'x' not found" for a model that is not installed
      if (response.status === 404 && /model/i.test(detail)) {
        throw new EngineError("model_missing", `Model ${model} is not installed.`, model);
      }
      throw new EngineError("server", `SKAI engine error: ${detail}`, detail);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const handle = (line) => {
      line = line.trim();
      if (!line) {
        return;
      }
      let data;
      try {
        data = JSON.parse(line);
      } catch (e) {
        throw new EngineError("invalid", "Invalid reply from the SKAI engine.");
      }
      if (data.error) {
        throw new EngineError("server", `SKAI engine error: ${data.error}`, String(data.error));
      }
      content += (data.message && data.message.content) || "";
    };
    for (;;) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (e) {
        if (controller.signal.aborted) {
          throw new EngineError("timeout", `The SKAI engine sent nothing for ${timeout / 1000} s.`);
        }
        throw new EngineError("interrupted", `The SKAI engine stopped answering: ${e.message || e}`);
      }
      if (chunk.done) {
        break;
      }
      arm();
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      lines.forEach(handle);
    }
    handle(buffer + decoder.decode());
  } finally {
    clearTimeout(timer);
  }
  content = content.trim();
  if (!content) {
    throw new EngineError("empty", "The SKAI engine returned an empty reply.");
  }
  return content;
}
