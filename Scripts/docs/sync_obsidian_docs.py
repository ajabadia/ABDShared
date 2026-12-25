#!/usr/bin/env python3
"""sync_obsidian_docs.py — Validador y mantenedor del Vault Obsidian en ABDShared/Docs."""

import argparse
import json
import re
import sys
from pathlib import Path

EXCLUDED_DIRS = {"_Deprecados", ".obsidian", ".trash", "node_modules"}
MAP_FILE = "00_MAPA_DOCUMENTACION_OBSIDIAN.md"
CANVAS_FILE = "00_GRAFO_ARQUITECTURA.canvas"

INV_START = "<!-- AUTO-INVENTORY:START -->"
INV_END = "<!-- AUTO-INVENTORY:END -->"
REL_START = "<!-- AUTO-RELATIONS:START -->"
REL_END = "<!-- AUTO-RELATIONS:END -->"

FENCED_CODE_RE = re.compile(r"```.*?```|~~~.*?~~~", re.S)
INLINE_CODE_RE = re.compile(r"`[^`\n]+`")
WIKILINK_RE = re.compile(r"\[\[([^\]]+)\]\]")
MD_LINK_RE = re.compile(r"(?<!!)\[([^\]]*)\]\(([^)]+)\)")
HEADING_RE = re.compile(r"^#{1,6}\s+(.+)$", re.M)
EXTERNAL_SCHEMES = ("http://", "https://", "mailto:", "file://", "data:")
NORMATIVE_LINE_LIMIT = 400
NORMATIVE_DIRS = {"architecture", "dsp", "factory", "integration", "ui-ux"}
DEV_PATH_RE = re.compile(r"D:[/\\]desarrollos", re.I)


class Doc:
    __slots__ = ("path", "rel", "stem", "title", "wikilinks", "md_links", "incoming")

    def __init__(self, path: Path, root: Path):
        self.path = path
        self.rel = path.relative_to(root).as_posix()
        self.stem = path.stem
        self.title = ""
        self.wikilinks = []
        self.md_links = []
        self.incoming = 0


def strip_code(text: str) -> str:
    text = FENCED_CODE_RE.sub("", text)
    return INLINE_CODE_RE.sub("", text)


def clean_md_target(raw: str) -> str:
    t = raw.strip()
    if t.startswith("<") and ">" in t:
        t = t[1:t.index(">")].strip()
    elif " " in t and not (t.lower().startswith(EXTERNAL_SCHEMES)):
        t = t.split(" ", 1)[0].strip()
    return t.split("#", 1)[0].strip()


def clean_wiki_target(raw: str) -> str:
    return raw.split("|", 1)[0].split("#", 1)[0].strip()


def scan_docs(root: Path) -> dict:
    docs = {}
    for p in sorted(root.rglob("*.md")):
        parts = p.relative_to(root).parts
        if any(part in EXCLUDED_DIRS or part.startswith(".") for part in parts):
            continue
        text = p.read_text(encoding="utf-8")
        doc = Doc(p, root)
        m = HEADING_RE.search(text)
        if m:
            doc.title = m.group(1).strip()
        body = strip_code(text)
        for wm in WIKILINK_RE.finditer(body):
            doc.wikilinks.append(wm.group(1).strip())
        for mm in MD_LINK_RE.finditer(body):
            doc.md_links.append(mm.group(2).strip())
        docs[doc.rel] = doc
    return docs


def build_lookup(docs: dict):
    by_rel_lower = {rel.lower(): rel for rel in docs}
    by_stem_lower = {}
    for rel, doc in docs.items():
        by_stem_lower.setdefault(doc.stem.lower(), []).append(rel)
    return by_rel_lower, by_stem_lower


def resolve_wikilink(raw: str, doc: Doc, root: Path, by_rel: dict, by_stem: dict):
    t = clean_wiki_target(raw)
    if not t:
        return ("IGNORE", None)
    t_posix = t.replace("\\", "/").lstrip("./")
    if t_posix.lower().endswith(".canvas"):
        if (root / t_posix).is_file() or (doc.path.parent / t_posix).is_file():
            return ("ASSET", None)
        return ("BROKEN", None)
    candidates = [t_posix] if t_posix.lower().endswith(".md") else [t_posix + ".md", t_posix]
    for cand in candidates:
        if cand.lower() in by_rel:
            return ("DOC", by_rel[cand.lower()])
        rel_cand = (doc.path.parent / cand).resolve()
        try:
            rel_key = rel_cand.relative_to(root.resolve()).as_posix().lower()
            if rel_key in by_rel:
                return ("DOC", by_rel[rel_key])
        except ValueError:
            pass
    if "/" not in t_posix:
        matches = by_stem.get(t_posix.lower(), [])
        if len(matches) == 1:
            return ("DOC", matches[0])
    return ("BROKEN", None)


def resolve_md_link(raw: str, doc: Doc, root: Path, by_rel: dict):
    t = clean_md_target(raw)
    if not t or t.lower().startswith(EXTERNAL_SCHEMES) or raw.strip().startswith("#"):
        return ("IGNORE", None)
    target_path = (doc.path.parent / t).resolve()
    try:
        rel_key = target_path.relative_to(root.resolve()).as_posix().lower()
        if rel_key in by_rel:
            return ("DOC", by_rel[rel_key])
        if target_path.exists():
            return ("ASSET", None)
        return ("BROKEN", None)
    except ValueError:
        return ("EXTERNAL_OK", None) if target_path.exists() else ("BROKEN", None)


def analyze_vault(root: Path):
    docs = scan_docs(root)
    by_rel, by_stem = build_lookup(docs)
    for doc in docs.values():
        doc.incoming = 0

    broken = []
    map_targets = set()
    for doc in docs.values():
        seen = set()
        for raw in doc.wikilinks:
            kind, target = resolve_wikilink(raw, doc, root, by_rel, by_stem)
            if kind == "DOC" and target in docs:
                seen.add(target)
                if doc.rel == MAP_FILE:
                    map_targets.add(target)
            elif kind == "BROKEN":
                broken.append((doc.rel, raw, "wikilink"))
        for raw in doc.md_links:
            kind, target = resolve_md_link(raw, doc, root, by_rel)
            if kind == "DOC" and target in docs:
                seen.add(target)
                if doc.rel == MAP_FILE:
                    map_targets.add(target)
            elif kind == "BROKEN":
                broken.append((doc.rel, raw, "markdown"))
        for target in seen:
            if target != doc.rel and doc.rel != MAP_FILE:
                docs[target].incoming += 1

    orphans = [
        doc for rel, doc in docs.items()
        if rel != MAP_FILE and doc.incoming == 0 and rel not in map_targets
    ]
    return docs, orphans, broken


def validate_canvas(root: Path) -> list:
    canvas_path = root / CANVAS_FILE
    if not canvas_path.is_file():
        return [(CANVAS_FILE, "no existe")]
    errors = []
    try:
        data = json.loads(canvas_path.read_text(encoding="utf-8"))
        for node in data.get("nodes", []):
            if node.get("type") == "file":
                f = node.get("file", "")
                if not f or not (root / f).is_file():
                    errors.append((CANVAS_FILE, f or "<vacío>"))
    except json.JSONDecodeError as exc:
        errors.append((CANVAS_FILE, f"JSON inválido: {exc}"))
    return errors


def validate_governance(docs: dict) -> list:
    violations = []
    for rel, doc in sorted(docs.items()):
        text = doc.path.read_text(encoding="utf-8")
        lines = text.splitlines()
        head = "\n".join(lines[:25])
        body = strip_code(text)
        folder = Path(rel).parts[0] if len(Path(rel).parts) > 1 else "."
        if folder != "decisions":
            for field in ("Tipo", "Alcance", "Estado"):
                if not re.search(rf"\*\*{field}:\*\*", head):
                    violations.append((rel, f"Falta cabecera canónica '**{field}:**' en las primeras 25 líneas"))
            if "file:///" in body:
                violations.append((rel, "Contiene URI local 'file:///' fuera de decisions/"))
        if folder in NORMATIVE_DIRS and DEV_PATH_RE.search(body):
            violations.append((rel, "Contiene ruta local 'D:/desarrollos' en carpeta normativa"))
        if rel != MAP_FILE and WIKILINK_RE.search(body):
            violations.append((rel, "Contiene wikilink [[...]] fuera de 00_MAPA_DOCUMENTACION_OBSIDIAN.md"))
        if folder in NORMATIVE_DIRS and len(lines) > NORMATIVE_LINE_LIMIT:
            violations.append((rel, f"Excede límite normativo de {NORMATIVE_LINE_LIMIT} líneas ({len(lines)})"))
    return violations


def inventory_block(docs: dict) -> str:
    stem_counts = {}
    for rel, doc in docs.items():
        if rel != MAP_FILE:
            stem_counts[doc.stem.lower()] = stem_counts.get(doc.stem.lower(), 0) + 1

    folders = {}
    for rel, doc in docs.items():
        if rel == MAP_FILE:
            continue
        parts = Path(rel).parts
        folder = parts[0] if len(parts) > 1 else "."
        folders.setdefault(folder, []).append((rel, doc))

    lines = []
    for folder in sorted(folders, key=lambda f: (f != ".", f)):
        label = "`Docs/`" if folder == "." else f"`{folder}/`"
        items = sorted(folders[folder], key=lambda item: item[0].lower())
        lines.append(f"### {label} — {len(items)} documentos")
        for rel, doc in items:
            if stem_counts.get(doc.stem.lower(), 0) > 1:
                no_ext = rel[:-3] if rel.lower().endswith(".md") else rel
                lines.append(f"- [[{no_ext}|{no_ext}]]")
            else:
                lines.append(f"- [[{doc.stem}]]")
        lines.append("")
    return "\n".join(lines).rstrip()


def relations_block(docs: dict) -> str:
    folder_stats = {}
    for rel, doc in docs.items():
        if rel == MAP_FILE:
            continue
        folder = Path(rel).parts[0] if len(Path(rel).parts) > 1 else "."
        count, inc = folder_stats.get(folder, (0, 0))
        folder_stats[folder] = (count + 1, inc + doc.incoming)

    lines = [
        "## Relaciones detectadas (auto-generado)",
        "",
        "| Carpeta | Documentos | Enlaces entrantes |",
        "|---|---:|---:|",
    ]
    for folder in sorted(folder_stats, key=lambda f: (f != ".", f)):
        count, inc = folder_stats[folder]
        label = "`Docs/`" if folder == "." else f"`{folder}/`"
        lines.append(f"| {label} | {count} | {inc} |")
    lines.extend(["", "**Top 10 hubs (enlaces entrantes):**", ""])
    top = sorted((d for r, d in docs.items() if r != MAP_FILE), key=lambda d: (-d.incoming, d.rel))[:10]
    for d in top:
        lines.append(f"- `{d.rel}` ({d.incoming})")
    return "\n".join(lines)


def replace_block(content: str, start: str, end: str, block: str) -> str:
    pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    replacement = f"{start}\n{block}\n{end}"
    if pattern.search(content):
        return pattern.sub(replacement, content, count=1)
    sep = "\n\n" if content.strip() else ""
    return content.rstrip() + sep + replacement + "\n"


def render_map(docs: dict, current_text: str) -> str:
    updated = replace_block(current_text, INV_START, INV_END, inventory_block(docs))
    return replace_block(updated, REL_START, REL_END, relations_block(docs))


def print_report(docs: dict, orphans: list, broken: list, canvas_errors: list, gov_errors: list, in_sync: bool):
    folders = {Path(r).parts[0] if len(Path(r).parts) > 1 else "." for r in docs}
    print("=== Informe Obsidian Vault (ABDShared/Docs) ===")
    print(f"Documentos .md: {len(docs)} | Carpetas: {len(folders)}")
    print(f"Huérfanos: {len(orphans)}")
    for d in sorted(orphans, key=lambda x: x.rel)[:10]:
        print(f"  - {d.rel}")
    print(f"Enlaces rotos: {len(broken)}")
    for rel, target, kind in sorted(broken)[:15]:
        print(f"  - {rel} -> {target} ({kind})")
    print(f"Canvas ({CANVAS_FILE}): {'OK' if not canvas_errors else f'{len(canvas_errors)} error(es)'}")
    for _, f in canvas_errors[:5]:
        print(f"  - {f}")
    print(f"Gobernanza LLM: {'OK' if not gov_errors else f'{len(gov_errors)} violación(es)'}")
    for rel, msg in gov_errors[:10]:
        print(f"  - {rel}: {msg}")
    print(f"Mapa sincronizado con --write: {'sí' if in_sync else 'NO'}")
    print("\nTop 10 hubs:")
    for d in sorted((d for r, d in docs.items() if r != MAP_FILE), key=lambda x: (-x.incoming, x.rel))[:10]:
        print(f"  {d.incoming:3d}  {d.rel}")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Validador y mantenedor Obsidian para ABDShared/Docs")
    parser.add_argument("--docs-dir", default=None, help="Ruta a Docs (por defecto ABDShared/Docs)")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--report", action="store_true", help="Muestra resumen en consola (por defecto)")
    mode.add_argument("--write", action="store_true", help="Actualiza bloques autogenerados del mapa")
    mode.add_argument("--check", action="store_true", help="Modo CI solo lectura (exit 0 si todo OK)")
    args = parser.parse_args(argv)

    docs_dir = Path(args.docs_dir).resolve() if args.docs_dir else (Path(__file__).resolve().parents[2] / "Docs")
    if not docs_dir.is_dir():
        print(f"ERROR: no existe la carpeta Docs: {docs_dir}", file=sys.stderr)
        return 2

    docs, orphans, broken = analyze_vault(docs_dir)
    canvas_errors = validate_canvas(docs_dir)
    gov_errors = validate_governance(docs)
    map_path = docs_dir / MAP_FILE
    map_text = map_path.read_text(encoding="utf-8") if map_path.is_file() else ""
    expected_map = render_map(docs, map_text)
    in_sync = (expected_map == map_text)

    if args.write:
        if not in_sync:
            map_path.write_text(expected_map, encoding="utf-8", newline="\n")
            print(f"Mapa actualizado: {map_path}")
        else:
            print("Mapa ya estaba sincronizado.")
        return 0

    if args.check:
        if orphans:
            print("DOCUMENTOS HUÉRFANOS:")
            for d in sorted(orphans, key=lambda x: x.rel):
                print(f"  - {d.rel}")
        if broken:
            print("ENLACES ROTOS:")
            for rel, target, kind in sorted(broken):
                print(f"  - {rel} -> {target} ({kind})")
        if canvas_errors:
            print(f"ERRORES EN {CANVAS_FILE}:")
            for _, f in canvas_errors:
                print(f"  - {f}")
        if gov_errors:
            print("VIOLACIONES DE GOBERNANZA LLM:")
            for rel, msg in gov_errors:
                print(f"  - {rel}: {msg}")
        if not in_sync:
            print("MAPA DESINCRONIZADO: ejecuta con --write.")
        ok = not (orphans or broken or canvas_errors or gov_errors or not in_sync)
        print("OK: Vault Obsidian consistente." if ok else
              f"FALLO: {len(orphans)} huérfanos, {len(broken)} enlaces rotos, {len(canvas_errors)} canvas, {len(gov_errors)} gobernanza, sync={in_sync}.")
        return 0 if ok else 1

    print_report(docs, orphans, broken, canvas_errors, gov_errors, in_sync)
    return 0


if __name__ == "__main__":
    sys.exit(main())
