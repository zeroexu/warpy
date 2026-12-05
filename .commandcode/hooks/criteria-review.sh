#!/usr/bin/env sh
# Hook PostToolUse: pide juicio advisory sobre los criterios cuando se escribe una tarjeta.
# Contrato: hooks.md (PostToolUse, advisory) y docs/propuestas/0001 (pieza B1).
# Copiar a .commandcode/hooks/criteria-review.sh y cablear en settings.json.
#
# Es advisory por diseño: `PostToolUse` no puede bloquear, y B1 no debe bloquear. El
# bloqueo estructural ya lo hace `card-check` (determinista). Acá se suma la señal de
# juicio: "este criterio no es verificable", antes de que un humano lo apruebe.
#
# Solo actúa si:
#   - el archivo escrito es una tarjeta (docs/cards/**);
#   - existe scripts/criteria-review;
#   - CRITERIA_REVIEW_MODEL está definido (sin modelo no se gasta un token).
#
# La señal se entrega con `systemMessage` (aviso al humano) y `additionalContext`
# (contexto para el modelo), no con exit 2: no devuelve el turno a corregir, solo avisa.
set -u

payload=$(cat)

read_field() {
  field=$1
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$payload" | jq -r ".tool_input.$field // empty" 2>/dev/null
  elif command -v python3 >/dev/null 2>&1; then
    # La variable va en el proceso que la usa (python3), no en el printf.
    printf '%s' "$payload" | FIELD=$field python3 -c 'import json,os,sys
try:
    print(json.load(sys.stdin).get("tool_input", {}).get(os.environ["FIELD"], ""))
except Exception:
    print("")' 2>/dev/null
  elif command -v node >/dev/null 2>&1; then
    printf '%s' "$payload" | FIELD=$field node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write(String((j.tool_input||{})[process.env.FIELD]||""))}catch(e){}})'
  else
    printf ''
  fi
}

path=$(read_field file_path)

# Un parser ausente no puede parecer "sin opinión": si no se leyó la ruta, se avisa.
case "$payload" in
  *file_path*)
    if [ -z "$path" ]; then
      printf 'criteria-review: no pude leer file_path del payload (¿jq/python3/node?)\n' >&2
      exit 0
    fi
    ;;
esac

case "$path" in
  */docs/cards/*.md | docs/cards/*.md) ;;
  *) exit 0 ;;
esac

project="${COMMANDCODE_PROJECT_DIR:-$PWD}"
review="$project/scripts/criteria-review"

if [ ! -x "$review" ]; then
  exit 0
fi

# Sin modelo configurado no hay juicio: no se gasta latencia ni tokens.
model="${CRITERIA_REVIEW_MODEL:-}"
if [ -z "$model" ]; then
  exit 0
fi

if ! out=$(cd "$project" && CRITERIA_MODEL="$model" "$review" "$path" 2>&1); then
  # Advisory: un revisor que falla no rompe el loop, pero no se silencia.
  printf 'criteria-review: no se pudo revisar %s\n' "$path" >&2
  exit 0
fi

case "$out" in
  *'sin hallazgos'*) exit 0 ;;
esac

# Hay hallazgos: se avisa al humano y se le da contexto al modelo, sin bloquear.
findings=$(printf '%s\n' "$out" | grep -E '^  - |^HALLAZGO:' || printf '%s\n' "$out")

systemMessage=$(printf '%s\n' "$findings")
if command -v jq >/dev/null 2>&1; then
  jq -n --arg msg "$systemMessage" \
    '{"systemMessage": $msg, "hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": $msg}}'
else
  # Sin jq: se escapa a mano lo mínimo (comillas, barras y saltos de línea).
  esc=$(printf '%s' "$systemMessage" | sed 's/\\/\\\\/g; s/"/\\"/g' | awk 'BEGIN{ORS="\\n"} {print}')
  printf '{"systemMessage":"%s","hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"%s"}}\n' "$esc" "$esc"
fi

exit 0
