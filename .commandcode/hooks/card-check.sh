#!/usr/bin/env sh
# Hook PostToolUse: valida una tarjeta en cuanto se escribe o edita.
# Contrato: hooks.md (PostToolUse) y SLICING.md §3.
# Copiar a .commandcode/hooks/card-check.sh y cablear en settings.json (ver templates/README.md).
#
# Solo actúa sobre escrituras dentro de cartas de slice. Para cualquier otro archivo
# devuelve "sin opinión" (stdout vacío, exit 0), así no agrega ruido al loop.
#
# jq no es universal: si falta, cae a python3 y luego a node. Si no hay ninguno, sale 0
# pero avisa por stderr, para que "el hook no corre" nunca parezca "todo está bien".
set -u

payload=$(cat)

read_path() {
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$payload" | jq -r '.tool_input.file_path // empty' 2>/dev/null
  elif command -v python3 >/dev/null 2>&1; then
    printf '%s' "$payload" | python3 -c 'import json,sys
try:
    print(json.load(sys.stdin).get("tool_input", {}).get("file_path", ""))
except Exception:
    print("")' 2>/dev/null
  elif command -v node >/dev/null 2>&1; then
    printf '%s' "$payload" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write((j.tool_input&&j.tool_input.file_path)||"")}catch(e){}})'
  else
    printf 'card-check: no hay jq, python3 ni node para parsear el payload\n' >&2
    exit 0
  fi
}

path=$(read_path)

case "$path" in
  */docs/cards/*.md | docs/cards/*.md) ;;
  *) exit 0 ;;
esac

check="${COMMANDCODE_PROJECT_DIR:-$PWD}/scripts/card-check"
if [ ! -x "$check" ]; then
  printf 'card-check: existe una tarjeta pero no scripts/card-check (copiá templates/check/card-check.sh)\n' >&2
  exit 0
fi

if ! out=$("$check" "$path" 2>&1); then
  # exit 2 devuelve el diagnóstico al modelo como salida de herramienta, no como
  # "corregí tu prosa": el agente actúa sobre las líneas exactas.
  printf '%s\n' "$out" >&2
  exit 2
fi

exit 0
