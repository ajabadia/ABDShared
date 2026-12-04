import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { scanWorkspace } from "./webView2UserDataFolderGate.mjs";

const HEADER = `#pragma once
#include <juce_core/juce_core.h>
namespace abd::webview2
{
inline juce::File webView2UserDataFolder (const juce::String& productFolderName);
}
`;

const rules = (result) => result.findings.map((f) => f.rule);

/** Workspace falso: `shared/Code/WebView2Bridge` + los proyectos que se pasen. */
function workspace(projects) {
  const root = mkdtempSync(join(tmpdir(), "abd-gate-"));
  const shared = join(root, "shared");
  mkdirSync(join(shared, "Code", "WebView2Bridge"), { recursive: true });
  writeFileSync(join(shared, "Code", "WebView2Bridge", "WebView2UserDataFolder.h"), HEADER);
  for (const [project, files] of Object.entries(projects)) {
    for (const [name, body] of Object.entries(files)) {
      const file = join(root, project, name);
      mkdirSync(join(file, ".."), { recursive: true });
      writeFileSync(file, body);
    }
  }
  return { root, shared, result: scanWorkspace({ root, shared }) };
}

const CONSUMER = `#include <WebView2Bridge/WebView2UserDataFolder.h>
// El gate no debe confundirse con un helper citado en un comentario:
// juce::File localUserDataFolder() no es codigo.
juce::File folder() { return abd::webview2::webView2UserDataFolder("Demo"); }
`;

test("pasa con un proyecto que delega en el helper compartido", () => {
  const { root, result } = workspace({ Demo: { "Source/Editor.cpp": CONSUMER } });
  try {
    assert.deepEqual(rules(result), []);
    assert.equal(result.ok, true);
    assert.equal(result.projects.find((p) => p.project === "Demo").calls, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("falla si un proyecto declara su propio helper por PID", () => {
  const { root, result } = workspace({
    Demo: {
      "Source/Editor.cpp": `#include <windows.h>
juce::File getAndPrepareWebView2UserDataFolder()
{
    const auto pid = ::GetCurrentProcessId();
    return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory)
        .getChildFile ("WebView2").getChildFile (juce::String (pid));
}
juce::File folder() { return getAndPrepareWebView2UserDataFolder(); }
`,
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.ok(rules(result).includes("helper local"));
    assert.ok(rules(result).includes("PID a mano"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("falla si un proyecto lee WEBVIEW2_USER_DATA_FOLDER fuera del helper", () => {
  const { root, result } = workspace({
    Demo: {
      "Source/Editor.cpp": `const auto raw = juce::SystemStats::getEnvironmentVariable ("WEBVIEW2_USER_DATA_FOLDER", "");
`,
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.ok(rules(result).includes("base reinventada"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("falla si un proyecto arma la carpeta bajo userApplicationDataDirectory", () => {
  const { root, result } = workspace({
    Demo: {
      "Source/Editor.cpp": `const auto base = juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory)
    .getChildFile ("ABDSynths").getChildFile ("Demo").getChildFile ("WebView2");
`,
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.ok(rules(result).includes("base reinventada"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("falla si llama al helper sin calificar o sin incluir la cabecera", () => {
  const { root, result } = workspace({
    Demo: {
      "Source/Editor.cpp": `juce::File folder() { return webView2UserDataFolder ("Demo"); }
`,
    },
  });
  try {
    assert.equal(result.ok, false);
    assert.ok(rules(result).includes("sin calificar"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("no confunde los setters de JUCE ni abrir una carpeta con un helper local", () => {
  const { root, result } = workspace({
    Demo: {
      "Source/Editor.cpp": `#include <WebView2Bridge/WebView2UserDataFolder.h>
// withUserDataFolder es un setter de JUCE y openDataFolder abre el explorador;
// ninguno es la carpeta por PID.
options = options.withWinWebView2Options (WinWebView2{}.withUserDataFolder (folder));
void openDataFolder (const juce::File& dir);
juce::File folder() { return abd::webview2::webView2UserDataFolder ("Demo"); }
`,
    },
  });
  try {
    assert.deepEqual(rules(result), []);
    assert.equal(result.ok, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("en --shared-only no exige consumidores y vigila solo al dueño del helper", () => {
  const { root, shared } = workspace({ Demo: { "Source/Empty.cpp": "int x = 0;\n" } });
  try {
    const result = scanWorkspace({ root, shared: join(root, "shared"), sharedOnly: true });
    assert.deepEqual(rules(result), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("falla si no escanea ningún consumidor (root equivocado)", () => {
  const { root, result } = workspace({ Demo: { "Source/Empty.cpp": "int x = 0;\n" } });
  try {
    assert.equal(result.ok, false);
    assert.ok(rules(result).includes("escaneo vacío"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
