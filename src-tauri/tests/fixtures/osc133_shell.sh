#!/bin/sh
# Shell guionizado para el contract test de OSC 133 (CARD-0003a).
# Emite los marcadores A/B/C/D alrededor de cada línea leída del PTY.

while :; do
  printf '\033]133;A\007'
  printf '\033]133;B\007'
  IFS= read -r line || break
  printf '\033]133;C\007'
  case "$line" in
    "echo hola")
      printf 'hola\n'
      code=0
      ;;
    "false")
      code=1
      ;;
    *)
      printf '%s\n' "$line"
      code=0
      ;;
  esac
  printf '\033]133;D;%d\007' "$code"
done
