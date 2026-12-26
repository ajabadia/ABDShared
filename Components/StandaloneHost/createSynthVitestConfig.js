import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHARED_ROOT = path.resolve(HERE, '..', '..');

export function createSynthVitestConfig({
  synthRoot,
  environment = 'jsdom',
  include = ['WebUI/src/**/*.test.js', 'Tests/**/*.test.js'],
  setupFiles = [],
  extraAliases = {},
} = {}) {
  const rootDir = path.resolve(synthRoot);
  const suiteRoot = path.resolve(rootDir, '..');
  const bankManagerWorkspaceRoot = path.join(suiteRoot, 'ABDBankManager', 'packages', 'workspace', 'src');
  const midiKeybDir = path.join(rootDir, 'node_modules', '@abdsynths', 'midi-keyb');

  return {
    test: {
      environment,
      include,
      ...(setupFiles.length ? { setupFiles } : {}),
    },
    resolve: {
      alias: {
        '@abdsynths/bank-manager-workspace': path.join(bankManagerWorkspaceRoot, 'index.js'),
        '@abdsynths/shared/standalone-host/certification': path.join(SHARED_ROOT, 'Components', 'StandaloneHost', 'runStandaloneSynthCertification.js'),
        '@abdsynths/shared/standalone-host': path.join(SHARED_ROOT, 'Components', 'StandaloneHost', 'index.js'),
        '@abdsynths/shared/wasm/universal-worklet': path.join(SHARED_ROOT, 'Utils', 'Wasm', 'universalSynthWorklet.js'),
        ...(fs.existsSync(midiKeybDir)
          ? {
            '@abdsynths/midi-keyb/keyboard.css': path.join(fs.realpathSync(midiKeybDir), 'src', 'keyboard.css'),
            '@abdsynths/midi-keyb': fs.realpathSync(midiKeybDir),
          }
          : {}),
        ...extraAliases,
      },
    },
  };
}
