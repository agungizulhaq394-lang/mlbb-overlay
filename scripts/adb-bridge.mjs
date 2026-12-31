#!/usr/bin/env node
/**
 * Optional Audited Read-Only ADB Companion Bridge Helper
 *
 * Security & Integrity Guarantees:
 * - Read-only: ONLY runs `adb devices` and `adb exec-out screencap -p`.
 * - NEVER modifies any APK, game files, or memory.
 * - NEVER reads Moonton credentials or session tokens.
 * - Communicates ONLY with your local tracker server (`http://127.0.0.1:3847/api/bridge/event`).
 *
 * Usage:
 *   node scripts/adb-bridge.mjs --check                  # Verify ADB device connection
 *   node scripts/adb-bridge.mjs --capture out.png        # Capture single frame via ADB
 *   node scripts/adb-bridge.mjs --push WIN 1522298835 16372 --hero 78 --kda 8/1/12
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const args = process.argv.slice(2);
const serverUrl = process.env.MLBB_SERVER_URL || 'http://127.0.0.1:3847';
const bridgeSecret = process.env.MLBB_BRIDGE_SECRET || 'mlbb-local-bridge-key';

function runAdb(adbArgs) {
  return execFileSync('adb', adbArgs, { timeout: 8000 });
}

async function main() {
  if (args.includes('--check')) {
    const out = runAdb(['devices']).toString('utf8');
    console.log('ADB Connected Devices:\n' + out.trim());
    return;
  }

  const capIdx = args.indexOf('--capture');
  if (capIdx >= 0) {
    const outPath = args[capIdx + 1] || 'adb-frame.png';
    const png = runAdb(['exec-out', 'screencap', '-p']);
    fs.writeFileSync(outPath, png);
    console.log(`Captured read-only frame (${png.length} bytes) -> ${outPath}`);
    return;
  }

  const pushIdx = args.indexOf('--push');
  if (pushIdx >= 0) {
    const result = String(args[pushIdx + 1] || '').toUpperCase();
    const roleId = Number(args[pushIdx + 2]);
    const zoneId = Number(args[pushIdx + 3]);
    const heroIdx = args.indexOf('--hero');
    const kdaIdx = args.indexOf('--kda');

    const heroId = heroIdx >= 0 ? Number(args[heroIdx + 1]) : 0;
    const [kills = 0, deaths = 0, assists = 0] =
      kdaIdx >= 0 ? String(args[kdaIdx + 1]).split('/').map(Number) : [0, 0, 0];

    const res = await fetch(`${serverUrl}/api/bridge/event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bridge-secret': bridgeSecret,
      },
      body: JSON.stringify({ roleId, zoneId, result, heroId, kills, deaths, assists }),
    });
    const json = await res.json();
    console.log(`Bridge push HTTP ${res.status}:`, JSON.stringify({ ok: json.ok, inserted: json.inserted, error: json.error }));
    return;
  }

  console.log('Usage:\n  node scripts/adb-bridge.mjs --check\n  node scripts/adb-bridge.mjs --capture frame.png\n  node scripts/adb-bridge.mjs --push <WIN|LOSS|INVALID> <roleId> <zoneId> [--hero <id>] [--kda K/D/A]');
}

main().catch((err) => {
  console.error('ADB Bridge Error:', err.message);
  process.exit(1);
});
