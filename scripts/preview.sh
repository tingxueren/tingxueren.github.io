#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."

# Fail before rebuilding if another process already owns the preview port.
node --input-type=module <<'NODE'
import { createServer } from 'node:net';
const server = createServer();
server.on('error', error => {
  console.error('Preview port unavailable:', error.code);
  process.exitCode = 1;
});
server.listen(14627, '127.0.0.1', () => server.close());
NODE

KEYSTATIC_ENABLE=false npm run build
node scripts/check-site.mjs
exec timeout -k 5s 3h uv run --offline --no-project --python /usr/bin/python3 \
  python -I -B -m http.server --bind 127.0.0.1 --directory dist 14627
