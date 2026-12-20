#!/bin/zsh
# GPT-6 Codex · AI 심의관 기본 실행. 같은 폴더의 공개 자료만 불러옵니다.
set -eu
cd -- "${0:A:h}"
if ! command -v python3 >/dev/null || ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))'; then
  print 'Python 3.9 이상으로 실행해 주세요. 자세한 방법은 README.md에 있습니다.'
  exit 1
fi
if (( $# == 0 )); then set -- --inbox examples/inbox; fi
exec python3 -X utf8 -B judge.py --port 8991 --open "$@"
