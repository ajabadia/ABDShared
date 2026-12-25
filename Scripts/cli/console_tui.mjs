/**
 * @file console_tui.mjs
 * @brief Primitivas TUI sobrias con bordes Unicode redondeados y paleta claro/oscuro (< 175 líneas).
 */

import process from 'node:process';
import readline from 'node:readline';

export const ANSI = Object.freeze({
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  muted: '\x1b[90m',
  accent: '\x1b[36m',
  ok: '\x1b[32m',
  warn: '\x1b[33m',
  err: '\x1b[31m',
});

export function stripAnsi(s) {
  return String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');
}

export function padVisible(s, width) {
  const str = String(s ?? '');
  const len = stripAnsi(str).length;
  return len >= width ? str : `${str}${' '.repeat(width - len)}`;
}

export function renderBox({ title, subtitle = '', statusLine = '', rows = [], footer = '', width = 76 }) {
  const inner = width - 4;
  const line = (txt = '') => `${ANSI.muted}│${ANSI.reset} ${padVisible(txt, inner)} ${ANSI.muted}│${ANSI.reset}`;
  const sep = `${ANSI.muted}├${'─'.repeat(width - 2)}┤${ANSI.reset}`;
  const out = [
    `${ANSI.muted}╭${'─'.repeat(width - 2)}╮${ANSI.reset}`,
    line(`${ANSI.bold}${title}${ANSI.reset}`),
  ];
  if (subtitle) out.push(line(`${ANSI.muted}${subtitle}${ANSI.reset}`));
  if (statusLine) out.push(line(statusLine));
  out.push(sep);
  for (const r of rows) out.push(r === '---' ? sep : line(r));
  if (footer) out.push(sep, line(`${ANSI.muted}${footer}${ANSI.reset}`));
  out.push(`${ANSI.muted}╰${'─'.repeat(width - 2)}╯${ANSI.reset}`);
  return out.join('\n');
}

export function colorizeOutput(text) {
  return String(text || '').split(/\r?\n/).map((l) => {
    if (/\[(DANGER|FAIL)\]|\bFALLO\b|\bERROR\b/.test(l)) return `${ANSI.err}${l}${ANSI.reset}`;
    if (/\[(HIGH|WARN|MEDIUM)\]/.test(l)) return `${ANSI.warn}${l}${ANSI.reset}`;
    if (/\[(OK)\]|score=100%|OK —|OK:/.test(l)) return `${ANSI.ok}${l}${ANSI.reset}`;
    return l;
  }).join('\n');
}

export function readKey() {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    readline.emitKeypressEvents(stdin);
    const wasRaw = Boolean(stdin.isRaw);
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    const onKey = (str, key = {}) => {
      stdin.removeListener('keypress', onKey);
      if (stdin.isTTY) stdin.setRawMode(wasRaw);
      if (key.ctrl && key.name === 'c') {
        process.stdout.write('\x1b[?25h\n');
        process.exit(0);
      }
      resolve({ str: str || '', name: key.name || '' });
    };
    stdin.on('keypress', onKey);
  });
}

export async function waitForAnyKey(msg = 'Pulsa cualquier tecla para volver al menú...') {
  process.stdout.write(`\n${ANSI.muted}${msg}${ANSI.reset}\n`);
  await readKey();
}

export async function selectMenu({ title, subtitle, statusLine, items, footer = '↑/↓ mover · Enter confirmar · Tecla 1..9 · 0/Esc salir' }) {
  let cursor = 0;
  const selectable = items.map((it, idx) => (it.sep ? -1 : idx)).filter((i) => i >= 0);
  while (true) {
    const rows = items.map((it, idx) => {
      if (it.sep) return '---';
      const active = idx === selectable[cursor];
      const mark = active ? `${ANSI.accent}❯${ANSI.reset}` : ' ';
      const keyBadge = `${ANSI.accent}[${it.key}]${ANSI.reset}`;
      const label = active ? `${ANSI.bold}${it.label}${ANSI.reset}` : it.label;
      const hint = it.hint ? ` ${ANSI.muted}${it.hint}${ANSI.reset}` : '';
      return `${mark} ${keyBadge} ${label}${hint}`;
    });
    process.stdout.write(`\x1b[2J\x1b[H${renderBox({ title, subtitle, statusLine, rows, footer })}\n`);
    const k = await readKey();
    if (k.name === 'up') cursor = (cursor - 1 + selectable.length) % selectable.length;
    else if (k.name === 'down') cursor = (cursor + 1) % selectable.length;
    else if (k.name === 'return') return items[selectable[cursor]].key;
    else if (k.name === 'escape' || k.str === '0' || k.str.toLowerCase() === 'q') return '0';
    else {
      const hit = items.find((it) => !it.sep && it.key === k.str);
      if (hit) return hit.key;
    }
  }
}

export async function selectChoice(title, options, defaultIdx = 0) {
  let idx = defaultIdx;
  while (true) {
    const pills = options.map((o, i) => (i === idx ? `${ANSI.accent}[ ${ANSI.bold}${o}${ANSI.reset}${ANSI.accent} ]${ANSI.reset}` : `${ANSI.muted}  ${o}  ${ANSI.reset}`)).join(' ');
    const box = renderBox({ title, rows: [pills], footer: '←/→ elegir · Enter confirmar · Esc cancelar' });
    process.stdout.write(`\x1b[2J\x1b[H${box}\n`);
    const k = await readKey();
    if (k.name === 'left') idx = (idx - 1 + options.length) % options.length;
    else if (k.name === 'right') idx = (idx + 1) % options.length;
    else if (k.name === 'return') return options[idx];
    else if (k.name === 'escape') return null;
  }
}

export async function selectProduct(products, actionLabel) {
  let filter = '';
  let idx = 0;
  while (true) {
    const list = products.filter((p) => !filter || p.repoName.toLowerCase().includes(filter.toLowerCase()));
    if (idx >= list.length) idx = Math.max(0, list.length - 1);
    const rows = [`Filtro: ${ANSI.accent}${filter || '(escribe para filtrar)'}${ANSI.reset}`, '---'];
    for (let i = 0; i < list.length; i += 2) {
      const cell = (j) => {
        if (j >= list.length) return '';
        const act = j === idx;
        return `${act ? `${ANSI.accent}❯${ANSI.reset} ` : '  '}${act ? ANSI.bold : ''}${list[j].repoName}${ANSI.reset}`;
      };
      rows.push(`${padVisible(cell(i), 35)} ${cell(i + 1)}`);
    }
    const box = renderBox({ title: actionLabel, rows, footer: '↑/↓/←/→ mover · Escribir filtro · Enter elegir · Esc volver' });
    process.stdout.write(`\x1b[2J\x1b[H${box}\n`);
    const k = await readKey();
    if (k.name === 'escape') return null;
    if (k.name === 'return' && list[idx]) return list[idx].repoName;
    if (k.name === 'backspace') filter = filter.slice(0, -1);
    else if (k.name === 'down' && list.length) idx = Math.min(list.length - 1, idx + 2);
    else if (k.name === 'up' && list.length) idx = Math.max(0, idx - 2);
    else if (k.name === 'right' && list.length) idx = Math.min(list.length - 1, idx + 1);
    else if (k.name === 'left' && list.length) idx = Math.max(0, idx - 1);
    else if (k.str && /^[A-Za-z0-9_-]$/.test(k.str)) { filter += k.str; idx = 0; }
  }
}
