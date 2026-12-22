#!/usr/bin/env bash
# prune_baselines.sh — poda .github/*-baseline.txt en cualquier repo ABDSynths cuando se paga deuda.
# Uso: bash ../ABDShared/Scripts/hygiene/prune_baselines.sh [--repo-dir <ruta>] [--dry-run] [--help]

set -u

dry=0
repo_dir="$PWD"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run) dry=1 ;;
    --repo-dir)
      shift
      [ -n "${1:-}" ] || { echo "ERROR: --repo-dir requiere una ruta."; exit 1; }
      repo_dir="$1" ;;
    -h|--help)
      echo "Uso: bash prune_baselines.sh [--repo-dir <ruta>] [--dry-run]"
      exit 0 ;;
    *)
      echo "ERROR: opcion desconocida '$1'. Usa --help."
      exit 1 ;;
  esac
  shift
done

cd "$repo_dir" || exit 1
[ -d .git ] || { echo "ERROR: $(pwd) no es la raiz de un repo git."; exit 1; }
repo=$(basename "$PWD")

cpp_cmd=""
fmt_mode=""
case "$repo" in
  ABDShared)
    fmt_mode=ninguno
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --template='{severity}|{file}|{line}|{message}' Code/" ;;
  ABDAudioLab)
    fmt_mode=hook
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --suppress='*:BuildVersion.h' --template='{severity}|{file}|{line}|{message}' src/" ;;
  ABDCZ101)
    fmt_mode=hook
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --suppress='*:httplib.h' --suppress='*:CircularBuffer.h' --suppress='*:BuildVersion.h' --suppress='*:*.gen.*' --template='{severity}|{file}|{line}|{message}' Source/" ;;
  ABDJUNiO601|ABDMS2000|ABDNeural)
    [ "$repo" = "ABDMS2000" ] && fmt_mode=ninguno || fmt_mode=hook
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --suppress='*:BuildVersion.h' --suppress='*:*.gen.*' --template='{severity}|{file}|{line}|{message}' Source/" ;;
  ABDScope)
    fmt_mode=hook
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --template='{severity}|{file}|{line}|{message}' Source/" ;;
  ABDSharedCode)
    fmt_mode=ninguno
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem -i Scope/build --template='{severity}|{file}|{line}|{message}' AudioComparator AutoUpdater BankManager DspCore DspEffects HardwareDrivers HardwareMidiDetect LcdDisplay LutDSP MidiKeyboard Scope Segmented StudioTopology SynthCore WebView2Bridge tests visualizers" ;;
  ABDBankManager)
    fmt_mode=hook
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --suppress='*:*.gen.*' --template='{severity}|{file}|{line}|{message}' Source apps cpp" ;;
  ABDOmegaUnified)
    fmt_mode=hook
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --template='{severity}|{file}|{line}|{message}' engine modules host/src host/legacy" ;;
  ABDEep)
    fmt_mode=directo
    cpp_cmd="cppcheck --enable=warning,performance,portability --std=c++20 --suppress=missingIncludeSystem --suppress='*:BuildVersion.h' --suppress='*:*.gen.*' --template='{severity}|{file}|{line}|{message}' Source/" ;;
  *)
    echo "ERROR: el repo '$repo' no esta en la tabla de prune_baselines.sh."
    exit 1 ;;
esac

tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT

medir_formato() {
  command -v clang-format >/dev/null 2>&1 || { echo "ERROR: clang-format no esta en el PATH."; return 1; }
  set +e
  if [ "$fmt_mode" = hook ]; then
    [ -f .githooks/pre-commit ] || { echo "ERROR: no existe .githooks/pre-commit."; return 1; }
    VERIFY_ONLY=1 bash .githooks/pre-commit > "$tmp/fmt.log" 2>&1
    codigo=$?
  else
    mapfile -t ficheros < <(git ls-files 'Source/*.h' 'Source/*.cpp' 'Source/*.hpp' 'Source/*.mm')
    printf '%s\0' "${ficheros[@]}" | xargs -0 clang-format --dry-run --Werror > "$tmp/fmt.log" 2>&1
    codigo=$?
  fi
  tr -d '\r' < "$tmp/fmt.log" > "$tmp/fmt.cr"
  avisos=$(grep -c 'code should be clang-formatted' "$tmp/fmt.cr" || true)
  if [ "$codigo" -ne 0 ] && [ "$avisos" -eq 0 ]; then
    echo "ERROR: la medicion de formato fallo (codigo $codigo) sin avisos."
    tail -30 "$tmp/fmt.cr"; return 1
  fi
  { grep 'code should be clang-formatted' "$tmp/fmt.cr" || true; } \
    | sed -E 's/^([^:]+):[0-9]+:[0-9]+: [a-z]+: (.*)$/\1|\2/' | sort -u > "$tmp/fmt.sig"
}

medir_cppcheck() {
  command -v cppcheck >/dev/null 2>&1 || { echo "ERROR: cppcheck no esta en el PATH."; return 1; }
  salida=$(bash -c "$cpp_cmd" 2>&1)
  [ -n "$salida" ] || { echo "ERROR: cppcheck no ha producido salida."; return 1; }
  printf '%s\n' "$salida" | tr -d '\r' > "$tmp/cpp.cr"
  awk -F'|' '
    /^(warning|performance|portability|error)\|/ && NF >= 4 {
      msg = $4; for (i = 5; i <= NF; i++) msg = msg "|" $i
      gsub(/\\/, "/", $2)
      print $1 "|" $2 "|" msg
    }' "$tmp/cpp.cr" | sort -u > "$tmp/cpp.sig"
}

rc=0
podar() {
  local baseline=$1 sig=$2 et=$3 bl="$tmp/bl" nuevos obsoletas antes despues
  tr -d '\r' < "$baseline" > "$bl"
  antes=$(grep -cv '^#' "$bl" || true)
  nuevos=$(grep -vxF -f "$bl" "$sig" || true)
  obsoletas=$(grep -v '^#' "$bl" | grep -vxF -f "$sig" | grep -c . || true)
  despues=$((antes - obsoletas))
  if [ "$obsoletas" -eq 0 ]; then
    echo "OK: $et: $antes firmas, ninguna obsoleta."
  elif [ "$dry" -eq 1 ]; then
    echo "DRY-RUN: $et: se eliminarian $obsoletas firmas obsoletas ($antes -> $despues)."
  else
    awk -v s="$sig" '
      BEGIN { while ((getline l < s) > 0) ok[l] = 1 }
      /^#/ { print; next }
      ($0 in ok) { print }
    ' "$bl" > "$tmp/nuevo" && mv "$tmp/nuevo" "$baseline"
    echo "PODADA: $et: $obsoletas firmas eliminadas ($antes -> $despues) en $baseline."
  fi
  if [ -n "$nuevos" ]; then
    echo "REGRESION en $et: firmas NUEVAS fuera de la baseline:"
    printf '%s\n' "$nuevos" | sed -n '1,30p'
    rc=1
  fi
}

hay_fmt=0; hay_cpp=0
[ -f .github/clang-format-baseline.txt ] && hay_fmt=1
[ -f .github/cppcheck-baseline.txt ] && hay_cpp=1
[ "$hay_fmt" -eq 1 ] && [ "$fmt_mode" = ninguno ] && { echo "ERROR: $repo tiene baseline de formato pero fmt_mode=ninguno."; exit 1; }
[ "$hay_fmt" -eq 1 ] && { echo "== clang-format ($fmt_mode) =="; medir_formato || exit 1; podar .github/clang-format-baseline.txt "$tmp/fmt.sig" "clang-format"; }
[ "$hay_cpp" -eq 1 ] && { echo "== cppcheck =="; medir_cppcheck || exit 1; podar .github/cppcheck-baseline.txt "$tmp/cpp.sig" "cppcheck"; }
[ "$hay_fmt" -eq 0 ] && [ "$hay_cpp" -eq 0 ] && echo "nota: $repo no tiene baselines en .github/ — nada que podar."
exit "$rc"
