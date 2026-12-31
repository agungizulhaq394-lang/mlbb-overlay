/**
 * Moonton Native SDP Game Protocol Client (Read-Only Public Profile & Battle Data)
 *
 * Adapted & TypeScript-hardened from the MIT-licensed open-source protocol implementations:
 * - Original SDP sniffing: Arsyilla (@xstbot/sniff-mlbb-stalk, MIT)
 * - Protocol update for MLBB 2.2.38.1258.1: HiuraKiyowoo (HiuraKiyowoo/mlbb-stalk, MIT)
 *
 * Security Audit Notes:
 * - Uses ONLY Node.js built-in `node:net` and `node:zlib` (Zstandard).
 * - Connects ONLY to Moonton's public login (`login.ml.youngjoygame.com:30021`) and returned zone server.
 * - Uses a read-only guest session — NEVER asks for user passwords, NEVER accesses private credentials,
 *   NEVER modifies APK/game files, and ONLY queries public profile & battle data by Role ID + Zone ID.
 */

import net from 'node:net';
import zlib from 'node:zlib';
import type { RawMatchItem, RawModeStats, RawPlayerProfile, RawPlayerStats } from './types.js';

export const GAME_PROTOCOL_VERSION = '2.2.38.1258.1';
const GAME_AUTH_HOST = 'login.ml.youngjoygame.com';
const GAME_AUTH_PORT = 30021;

const GAME_OP_AUTH = 0x70000101;
const GAME_OP_AUTH_SC = 0x70000201;
const GAME_OP_UPGRADE = 0x70000501;
const GAME_OP_UPGRADE_SC = 0x70000601;

const GAME_CMD_CONNECT = 10001;
const GAME_CMD_CONNECT_SC = 10002;
const GAME_CMD_ROLE_INIT = 10101;
const GAME_CMD_ROLE_INIT_SC = 10102;
const GAME_CMD_PROFILE = 10143;
const GAME_CMD_PROFILE_SC = 10144;
const GAME_CMD_BATTLE_DATA = 19030;
const GAME_CMD_BATTLE_DATA_SC = 19031;

const GAME_TEMPLATES = {
  loginInner:
    'cAABAQFFrwhwQFhhbmRfY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZhODM0NTZhZWI3ZTg5OTIyMTQ2ZDU1YWQtZTVkMi00MDYyLTgwZmYtOTAwMTEwZmI0YzQ1QXtncHNfYWRpZD0xNDZkNTVhZC1lNWQyLTQwNjItODBmZi05MDAxMTBmYjRjNDUmYW5kcm9pZF9pZD1hODM0NTZhZWI3ZTg5OTIyJmRldmljZV91bmlxdWVfaWQ9Y2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZCDTIuMi4xNi4xMjMyLjFDB2FuZF91c2FEAmVuBQJJAlVTTREyMDE5LTIuMDEuMDA1Ni4wOE6IAWdwc19hZGlkPTE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NSZhbmRyb2lkX2lkPWE4MzQ1NmFlYjdlODk5MjImaWRmYT0maWRmdj0mb3NfdmVyc2lvbj0xMyZkZXZpY2VfbmFtZT0yMTA4MTExMVJHJmlzc2ltdWxhdG9yPTBvDwFABGlkZmFAJDE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NX8QEAFBPWJ1aWxkX2JyYW5kPVJlZG1pJmJ1aWxkX2RldmljZT1tZXJsaW54JmxvZ2luc3ZpcD0mY291bnRyaWVzPTSAfxNAB2FuZHJvaWRDJDE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NUQQYTgzNDU2YWViN2U4OTkyMkUkNjA1N2QxMmYtNTM4NC0xMmEyLTNmN2YtMWU1ZmQzMTA2YWQ1RiA3OTdjNTIzM2I5MTg4NTUwNmE4M2YwMzUwM2Y4YTE5OYBPFFhhbmRfY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZhODM0NTZhZWI3ZTg5OTIyMTQ2ZDU1YWQtZTVkMi00MDYyLTgwZmYtOTAwMTEwZmI0YzQ1TxUgY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZPFgxhb3NwX21lcmxpbnhPFwJlbg8YZQ8ZAU8afGNIQUJBVU1CTUVRQk1JQkJKUWkyVlVvNzVMMHY4bllFYnJTeTJudWhET0RvZ0RmcG9YZ2xRRG5xNGVMUUFmZ3d4UVJDS0dJMlkyUTBZbU5sT0daaU5UTm1ZV1psT0RjMU1HUmtORGRsWTJNNE9ESmlNbUV4Wm1NeE56ZUFPGyA3Yjc2ODllOWIzZDhmMDM5ZTUwMzQ1YjZkMGVhN2NiYQ8ctgEPHQVPJCQyZWE5YWVmMi0zZGRlLTRlNWMtYTY5MS0wOTM3ZDVhY2RmY2JPJQMxODIPJlpPKiBlZTliZjhhNDE2YWYzMjJhMTJkZDlmZjllNTAzNjc0NQ8sAoCA',
  checkUpgrade:
    'cADRoq6eAUFES1o5eU5mbCtlazZkNC9FemdtdExldU11eVNyUHJ0OW5XeSt5K1kwRkQzKzNrQis4VnVmUGwrbTlrcE9HSkYxN0FnPT1CDTIuMi4xNi4xMjMyLjEFgkhGB2FuZF91c2FKDjE1OC4xNDAuMTcwLjgxC9Oo/N8FDAFNAlVTDw9ZDxECTxICSURfExRAKTQ0X3Jlc291cmNlbWFuYWdlP3siZ3JvdXBfdGFnIjoiY29udHJvbCJ9QCk0MjJfY3BsdXNkb3dubG9hZD97Imdyb3VwX3RhZyI6ImNvbnRyb2wifUAhNzBfcHJvZF9tbGJicmVjX29ic2VydmVfMjAyNjAzMjU/QC03MF9wcm9kX21sYmJyZWNfYnV5X2ZpbHRlcl9zdHJhdGVneV8yMDI2MDMyNj9AMTcwX3Byb2RfbWxiYnJlY19taW5pYnV5X2ZpbHRlcl9zdHJhdGVneV8yMDI2MDMyNj9AFDYwX1NlYXNvbkhlcm9Qb29sXzI/QBNkaXNwYXRjaGVyXzg4Ml9vbGQ/QB44OF9lbnRlcl9iYXR0bGVfY29yeV8yP2NvbnRyb2xAGjg4Ml9haV9yZWNvbW1hbmRhdGlvbl9wcm8/QBc4OF9lbnRlcl9iYXR0bGVfY29yeV80P0ANMTZfbW9sYV9vbGQxP0AcMTZfcHNzX3ZlcnNpb24xX2hvdXlhbmd5YW5nP0ArMTZfYWlfcmVjb21tYW5kYXRpb25fb25seW0yX29sZHBsYXllcj90ZXN0MUASMTZfU2Vhc29uSGVyb1Bvb2w/QBwxNl9Mb3dSZXNPcmRlcl9uZXcwOTI4P3Rlc3QyQAwxNl9yZWRkb3RzMT9AFTE2X2VudGVyX2JhdHRsZV9jb3J5P0AVMTZfTG9naW5UaW1lT3B0aW1pemU/QBcxNl9Mb3dSZXNPcmRlcl9uZXcxMDIwP0AXMTZfTG93UmVzT3JkZXJfbmV3MTExMj9PFCBkZGUzN2ViNzQxNzg0YmEyYmVmYjY5NGY4YjE2NDhkNw8VtgEPFloPFwIPGAGAgA==',
  netConnect:
    'cADRoq6eAUFEQi80MnVFakcrMUI0YnFFRjhiQnovRzVKNnNTODE0YzNpR2wwSHdFRWxpTWZaOUc1Mno5ZGhqUTdLT0NUR3ZpaEFnPT0CgkhEDTIuMi4xNi4xMjM1LjEGAkcOMTU4LjE0MC4xNzAuODFICTIxMTgxMjMyMkkCSURKEGUwNzQ3NDZkN2E4MjU0NTVLDTIuMi4yMy4xMjM1LjFNB2FuZF91c2FOF1hpYW9taSAyMTA4MTExMVJHLUFSTTY0Tw9YYW5kX2NkOWU0NTllYTcwOGE5NDhkNWMyZjVhNmNhODgzOGNmYTgzNDU2YWViN2U4OTkyMjE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NU8RDTIuMi4xNi4xMjMyLjFPEgBPExBhODM0NTZhZWI3ZTg5OTIyfxRAB2FuZHJvaWRBAEIAQyQxNDZkNTVhZC1lNWQyLTQwNjItODBmZi05MDAxMTBmYjRjNDVEEGE4MzQ1NmFlYjdlODk5MjJFJDYwNTdkMTJmLTUzODQtMTJhMi0zZjdmLTFlNWZkMzEwNmFkNUYgNzk3YzUyMzNiOTE4ODU1MDZhODNmMDM1MDNmOGExOTlHAEgAgA8XtwFPGABPGSQyZWE5YWVmMi0zZGRlLTRlNWMtYTY5MS0wOTM3ZDVhY2RmY2JPGgMxODKAgA==',
  roleInit:
    'cABlQQdhbmRfdXNhAgJDF1hpYW9taSAyMTA4MTExMVJHLUFSTTY0RAJlbgWAiXoGnR1HAklESFhhbmRfY2Q5ZTQ1OWVhNzA4YTk0OGQ1YzJmNWE2Y2E4ODM4Y2ZhODM0NTZhZWI3ZTg5OTIyMTQ2ZDU1YWQtZTVkMi00MDYyLTgwZmYtOTAwMTEwZmI0YzQ1SQgxODcyLDg2NEoQYTgzNDU2YWViN2U4OTkyMksATABNJDE0NmQ1NWFkLWU1ZDItNDA2Mi04MGZmLTkwMDExMGZiNGM0NU8PIEFuZHJvaWQgT1MgMTM7VFEzQS4yNTAxMDYuMDAzLlMzTxARMjAxOS0yLjAxLjAwNTYuMDhPERRQVC4gRWthIE1hcyBSZXB1Ymxpa08SAE8TAA8UBA8VAg8WAU8XAE8YBDIwMTl/GUARWGlhb21pIDIxMDgxMTExUkdBEkhhcmR3YXJlCTogTVQ2NzY5WkIITWFsaS1HNTIDnR0EAYBPGlpwNWFRWTdGYzY2VngzNmxEZTlJaG1HTmxsMDdKcmpRWSszRzc0d3lwYkQvQmYzN2RiN2J5ZkR4TGI2Rzl4SW80M0VCeHliRjVRK051Z1pjbUx4SzVkcWJpNTdPGw0yLjIuMTYuMTIzNS4xTxwNMi4yLjIzLjEyMzUuMU8dEGE4MzQ1NmFlYjdlODk5MjJPHiBjZDllNDU5ZWE3MDhhOTQ4ZDVjMmY1YTZjYTg4MzhjZk8fIDc5N2M1MjMzYjkxODg1NTA2YTgzZjAzNTAzZjhhMTk5DyABfyFAB2FuZHJvaWRBAEIAQyQxNDZkNTVhZC1lNWQyLTQwNjItODBmZi05MDAxMTBmYjRjNDVEEGE4MzQ1NmFlYjdlODk5MjJFJDYwNTdkMTJmLTUzODQtMTJhMi0zZjdmLTFlNWZkMzEwNmFkNUYgNzk3YzUyMzNiOTE4ODU1MDZhODNmMDM1MDNmOGExOTlHAEgAgE8iEmNvbS5tb2JpbGUubGVnZW5kc38kgA8lAU8mIDEyNWZjMDZiOGU1YmJhZDE2YzA3ZWQ0NzAzMTczNDVkDyfKstDXBg8otwFPKgBPKyQyZWE5YWVmMi0zZGRlLTRlNWMtYTY5MS0wOTM3ZDVhY2RmY2JPLAMxODNfMQJAE1N5c3RlbV9TdXJwcmlzZUNhcmRAGFN5c3RlbV9NYWluSW50ZXJmYWNlMjAyNA8yAg8z0QVPNCBhYTZhN2UwNzA5MmM3Y2VjMmUwOTcxMjljMjQwNTliY082AA86Ak87AE88AE8+AA8/AYCA',
  battleData: 'cADRoq6eAQGCSEwAgIA=',
};

export type MlbbErrorCode =
  | 'INVALID_INPUT'
  | 'ACCOUNT_NOT_FOUND'
  | 'RATE_LIMITED'
  | 'NETWORK_TIMEOUT'
  | 'CONNECTION_CLOSED'
  | 'PROTOCOL_ERROR'
  | 'CLIENT_TOO_OLD';

export class MlbbProtocolError extends Error {
  public readonly code: MlbbErrorCode;
  public readonly serverCode?: number;

  constructor(message: string, code: MlbbErrorCode, serverCode?: number) {
    super(message);
    this.name = 'MlbbProtocolError';
    this.code = code;
    this.serverCode = serverCode;
  }
}

interface SdpNode {
  tag: number;
  type: number;
  v?: bigint | number;
  raw?: Buffer;
  items?: SdpNode[];
  entries?: Array<[SdpNode, SdpNode]>;
  fields?: SdpNode[];
}

const SDP_INT = 0;
const SDP_NEG = 1;
const SDP_FLOAT = 2;
const SDP_DOUBLE = 3;
const SDP_STRING = 4;
const SDP_LIST = 5;
const SDP_MAP = 6;
const SDP_STRUCT = 7;
const SDP_END = 8;

const readVar = (buffer: Buffer, position: number): { value: bigint; next: number } => {
  let value = 0n;
  let shift = 0n;
  let index = position;
  for (;;) {
    if (index >= buffer.length) throw new MlbbProtocolError('Truncated SDP varint', 'PROTOCOL_ERROR');
    const byte = buffer[index++];
    value |= BigInt(byte & 0x7f) << shift;
    if (!(byte & 0x80)) break;
    shift += 7n;
    if (shift > 70n) throw new MlbbProtocolError('SDP varint overflow', 'PROTOCOL_ERROR');
  }
  return { value, next: index };
};

const writeVar = (value: number | bigint): Buffer => {
  let rest = BigInt(value);
  const bytes: number[] = [];
  do {
    let byte = Number(rest & 0x7fn);
    rest >>= 7n;
    if (rest !== 0n) byte |= 0x80;
    bytes.push(byte);
  } while (rest !== 0n);
  return Buffer.from(bytes);
};

const readSdpHead = (buffer: Buffer, position: number) => {
  const byte = buffer[position++];
  const type = byte >> 4;
  let tag = byte & 0x0f;
  if (tag === 15) {
    const ext = readVar(buffer, position);
    tag = Number(ext.value);
    position = ext.next;
  }
  return { type, tag, next: position };
};

const decodeSdpNode = (buffer: Buffer, position: number): [SdpNode, number] => {
  const head = readSdpHead(buffer, position);
  const index = head.next;
  if (head.type === SDP_INT) {
    const value = readVar(buffer, index);
    return [{ tag: head.tag, type: SDP_INT, v: value.value }, value.next];
  }
  if (head.type === SDP_NEG) {
    const value = readVar(buffer, index);
    return [{ tag: head.tag, type: SDP_NEG, v: -value.value }, value.next];
  }
  if (head.type === SDP_FLOAT) {
    return [{ tag: head.tag, type: SDP_FLOAT, v: buffer.readFloatLE(index) }, index + 4];
  }
  if (head.type === SDP_DOUBLE) {
    return [{ tag: head.tag, type: SDP_DOUBLE, v: buffer.readDoubleLE(index) }, index + 8];
  }
  if (head.type === SDP_STRING) {
    const length = readVar(buffer, index);
    const size = Number(length.value);
    return [
      { tag: head.tag, type: SDP_STRING, raw: Buffer.from(buffer.subarray(length.next, length.next + size)) },
      length.next + size,
    ];
  }
  if (head.type === SDP_LIST) {
    const count = readVar(buffer, index);
    const items: SdpNode[] = [];
    let cursor = count.next;
    for (let i = 0n; i < count.value; i += 1n) {
      const [node, next] = decodeSdpNode(buffer, cursor);
      items.push(node);
      cursor = next;
    }
    return [{ tag: head.tag, type: SDP_LIST, items }, cursor];
  }
  if (head.type === SDP_MAP) {
    const count = readVar(buffer, index);
    const entries: Array<[SdpNode, SdpNode]> = [];
    let cursor = count.next;
    for (let i = 0n; i < count.value; i += 1n) {
      const [key, keyNext] = decodeSdpNode(buffer, cursor);
      const [val, valNext] = decodeSdpNode(buffer, keyNext);
      entries.push([key, val]);
      cursor = valNext;
    }
    return [{ tag: head.tag, type: SDP_MAP, entries }, cursor];
  }
  if (head.type === SDP_STRUCT) {
    const fields: SdpNode[] = [];
    let cursor = index;
    for (;;) {
      if (cursor >= buffer.length) throw new MlbbProtocolError('Unclosed SDP struct', 'PROTOCOL_ERROR');
      if (buffer[cursor] >> 4 === SDP_END) {
        cursor = readSdpHead(buffer, cursor).next;
        break;
      }
      const [node, next] = decodeSdpNode(buffer, cursor);
      fields.push(node);
      cursor = next;
    }
    return [{ tag: head.tag, type: SDP_STRUCT, fields }, cursor];
  }
  if (head.type === SDP_END) return [{ tag: head.tag, type: SDP_END }, index];
  throw new MlbbProtocolError(`Unknown SDP type ${head.type}`, 'PROTOCOL_ERROR');
};

const decodeSdp = (buffer: Buffer): SdpNode[] => {
  const nodes: SdpNode[] = [];
  let cursor = 0;
  while (cursor < buffer.length) {
    const [node, next] = decodeSdpNode(buffer, cursor);
    nodes.push(node);
    cursor = next;
  }
  return nodes;
};

const writeSdpHead = (tag: number, type: number): Buffer => {
  if (tag < 15) return Buffer.from([(type << 4) | tag]);
  return Buffer.concat([Buffer.from([(type << 4) | 15]), writeVar(tag)]);
};

const encodeSdpNode = (node: SdpNode): Buffer => {
  const head = writeSdpHead(node.tag, node.type);
  if (node.type === SDP_INT || node.type === SDP_NEG) {
    const rawVal = BigInt(node.v ?? 0);
    return Buffer.concat([head, writeVar(node.type === SDP_NEG ? -rawVal : rawVal)]);
  }
  if (node.type === SDP_FLOAT) {
    const body = Buffer.alloc(4);
    body.writeFloatLE(Number(node.v ?? 0));
    return Buffer.concat([head, body]);
  }
  if (node.type === SDP_DOUBLE) {
    const body = Buffer.alloc(8);
    body.writeDoubleLE(Number(node.v ?? 0));
    return Buffer.concat([head, body]);
  }
  if (node.type === SDP_STRING) {
    const raw = node.raw ?? Buffer.alloc(0);
    return Buffer.concat([head, writeVar(raw.length), raw]);
  }
  if (node.type === SDP_LIST) {
    const items = node.items ?? [];
    return Buffer.concat([head, writeVar(items.length), ...items.map(encodeSdpNode)]);
  }
  if (node.type === SDP_MAP) {
    const entries = node.entries ?? [];
    const pairs = entries.flatMap(([k, v]) => [encodeSdpNode(k), encodeSdpNode(v)]);
    return Buffer.concat([head, writeVar(entries.length), ...pairs]);
  }
  if (node.type === SDP_STRUCT) {
    const fields = node.fields ?? [];
    return Buffer.concat([head, ...fields.map(encodeSdpNode), writeSdpHead(0, SDP_END)]);
  }
  if (node.type === SDP_END) return head;
  throw new MlbbProtocolError(`Unknown SDP type ${node.type}`, 'PROTOCOL_ERROR');
};

const encodeSdp = (nodes: SdpNode[]): Buffer => Buffer.concat(nodes.map(encodeSdpNode));

const sdpTag = (nodes: SdpNode[] | undefined, tag: number): SdpNode | null =>
  Array.isArray(nodes) ? nodes.find((n) => n.tag === tag) ?? null : null;

const sdpInt = (nodes: SdpNode[] | undefined, tag: number, fallback = 0): number => {
  const field = sdpTag(nodes, tag);
  if (!field || (field.type !== SDP_INT && field.type !== SDP_NEG)) return fallback;
  return Number(field.v ?? fallback);
};

const sdpBig = (nodes: SdpNode[] | undefined, tag: number, fallback = '0'): string => {
  const field = sdpTag(nodes, tag);
  if (!field || (field.type !== SDP_INT && field.type !== SDP_NEG)) return fallback;
  return String(field.v ?? fallback);
};

const sdpText = (nodes: SdpNode[] | undefined, tag: number): string | null => {
  const field = sdpTag(nodes, tag);
  if (!field || field.type !== SDP_STRING || !field.raw) return null;
  return field.raw.toString('utf8');
};

const setSdp = (nodes: SdpNode[], tag: number, value: string | number | bigint): SdpNode[] => {
  const field = sdpTag(nodes, tag);
  if (!field) throw new MlbbProtocolError(`SDP template field ${tag} missing`, 'PROTOCOL_ERROR');
  if (typeof value === 'string') {
    field.type = SDP_STRING;
    field.raw = Buffer.from(value, 'utf8');
    delete field.v;
  } else {
    const big = BigInt(value);
    field.type = big < 0n ? SDP_NEG : SDP_INT;
    field.v = big < 0n ? -big : big;
    delete field.raw;
  }
  delete field.items;
  delete field.entries;
  delete field.fields;
  return nodes;
};

const fieldsOf = (node: SdpNode | null | undefined): SdpNode[] =>
  node && node.type === SDP_STRUCT && node.fields ? node.fields : [];

const isoFromSeconds = (seconds: number): string | null =>
  Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const authWrap = (inner: Buffer): Buffer => {
  const payload = zlib.zstdCompressSync(inner);
  const head = Buffer.alloc(4);
  head.writeUInt16BE(0x1000, 0);
  head.writeUInt16BE(payload.length + 4, 2);
  return Buffer.concat([head, payload]);
};

const innerFrame = (opcode: number, seq: number, body: Buffer): Buffer => {
  const head = Buffer.alloc(6);
  head.writeUInt32BE(opcode >>> 0, 0);
  head[4] = seq & 0xff;
  head[5] = 0x45;
  return Buffer.concat([head, writeVar(body.length - 1), body]);
};

const parseInner = (raw: Buffer) => {
  const opcode = raw.readUInt32BE(0);
  for (let i = 4; i < Math.min(raw.length - 1, 24); i += 1) {
    if (raw[i] !== 0x45 && raw[i] !== 0x46) continue;
    const declared = readVar(raw, i + 1);
    const end = declared.next + Number(declared.value) + 1;
    if (end <= raw.length) return { opcode, body: raw.subarray(declared.next, end), consumed: end };
  }
  throw new MlbbProtocolError('Cannot parse auth frame', 'PROTOCOL_ERROR');
};

const readZoneFrame = (buffer: Buffer) => {
  if (buffer.length < 9) return null;
  const length = buffer.readUInt32BE(0);
  if (length < 9 || length > buffer.length) return null;
  const opcode = buffer.readUInt32BE(4);
  const limit = Math.min(length - 1, 24);
  for (let i = 8; i < limit; i += 1) {
    if (buffer[i] !== 0x45 && buffer[i] !== 0x46) continue;
    try {
      const declared = readVar(buffer, i + 1);
      const end = declared.next + Number(declared.value) + 1;
      if (end === length) return { length, opcode, body: buffer.subarray(declared.next, end) };
    } catch {
      return null;
    }
  }
  return { length, opcode, body: buffer.subarray(9, length) };
};

const buildGameFrame = (cmdId: number, seq: number, body: Buffer): Buffer => {
  const req = encodeSdp([
    {
      tag: 0,
      type: SDP_STRUCT,
      fields: [
        { tag: 0, type: SDP_INT, v: BigInt(cmdId) },
        { tag: 1, type: SDP_INT, v: BigInt(seq) },
        { tag: 5, type: SDP_STRING, raw: body },
      ],
    },
  ]);
  const head = Buffer.alloc(4);
  head[0] = 0x00;
  head.writeUIntBE(req.length + 4, 1, 3);
  return Buffer.concat([head, req]);
};

interface ParsedGameFrame {
  length: number;
  flags: number;
  cmdId: number;
  seq: number;
  code: number;
  data: Buffer;
  error?: Error;
}

const parseGameFrame = (buffer: Buffer): ParsedGameFrame | null => {
  const flags = buffer[0];
  const total = buffer.readUIntBE(1, 3);
  if (total < 4 || total > buffer.length) return null;
  let payload = buffer.subarray(4, total);
  if (flags & 0x02) throw new MlbbProtocolError('Encrypted game frame not supported', 'PROTOCOL_ERROR');
  if (flags & 0x10) payload = zlib.zstdDecompressSync(payload);
  else if (flags & 0x01) payload = zlib.inflateSync(payload);
  const nodes = decodeSdp(payload);
  const root = sdpTag(nodes, 0);
  if (!root || root.type !== SDP_STRUCT) {
    throw new MlbbProtocolError('Invalid game server response envelope', 'PROTOCOL_ERROR');
  }
  const dataNode = sdpTag(root.fields, 6);
  return {
    length: total,
    flags,
    cmdId: sdpInt(root.fields, 0),
    seq: sdpInt(root.fields, 1),
    code: sdpInt(root.fields, 5),
    data: dataNode && dataNode.type === SDP_STRING && dataNode.raw ? dataNode.raw : Buffer.alloc(0),
  };
};

class AuthSocket {
  private socket: net.Socket | null = null;
  private buffer = Buffer.alloc(0);
  private frames: Array<{ opcode: number; body: Buffer }> = [];
  private waiters: Array<{ resolve: (f: { opcode: number; body: Buffer }) => void; reject: (e: Error) => void }> = [];

  constructor(private readonly host: string, private readonly port: number, private readonly timeout: number) {}

  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.close();
        reject(new MlbbProtocolError('Auth server TCP connect timed out', 'NETWORK_TIMEOUT'));
      }, this.timeout);

      this.socket = net.connect({ host: this.host, port: this.port });
      this.socket.setNoDelay(true);
      this.socket.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
      this.socket.once('error', (err) => {
        clearTimeout(timer);
        reject(new MlbbProtocolError(`Auth connection error: ${err.message}`, 'NETWORK_TIMEOUT'));
      });
      this.socket.on('data', (chunk) => this.receive(chunk));
      this.socket.on('close', () => {
        while (this.waiters.length) {
          this.waiters.shift()!.reject(new MlbbProtocolError('Auth connection closed', 'CONNECTION_CLOSED'));
        }
      });
    });
  }

  private receive(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      if (this.buffer.length >= 4 && this.buffer.readUInt16BE(0) === 0x1000) {
        const total = this.buffer.readUInt16BE(2);
        if (total < 4 || this.buffer.length < total) return;
        const raw = zlib.zstdDecompressSync(this.buffer.subarray(4, total));
        this.buffer = this.buffer.subarray(total);
        let rest = raw;
        while (rest.length >= 7) {
          try {
            const frame = parseInner(rest);
            this.push({ opcode: frame.opcode, body: frame.body });
            rest = rest.subarray(frame.consumed);
          } catch {
            const zf = readZoneFrame(rest);
            if (!zf) break;
            this.push({ opcode: zf.opcode, body: zf.body });
            rest = rest.subarray(zf.length);
          }
        }
        continue;
      }
      const plain = readZoneFrame(this.buffer);
      if (!plain) return;
      this.buffer = this.buffer.subarray(plain.length);
      this.push({ opcode: plain.opcode, body: plain.body });
    }
  }

  private push(frame: { opcode: number; body: Buffer }): void {
    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(frame);
    else this.frames.push(frame);
  }

  private read(timeout: number): Promise<{ opcode: number; body: Buffer }> {
    if (this.frames.length) return Promise.resolve(this.frames.shift()!);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.resolve === wrappedResolve);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new MlbbProtocolError('Auth server did not respond', 'NETWORK_TIMEOUT'));
      }, timeout);
      const wrappedResolve = (f: { opcode: number; body: Buffer }) => {
        clearTimeout(timer);
        resolve(f);
      };
      this.waiters.push({ resolve: wrappedResolve, reject });
    });
  }

  async expect(opcode: number, timeout = this.timeout): Promise<{ opcode: number; body: Buffer }> {
    const deadline = Date.now() + timeout;
    for (;;) {
      const left = deadline - Date.now();
      if (left <= 0) throw new MlbbProtocolError('Auth server did not respond in time', 'NETWORK_TIMEOUT');
      const frame = await this.read(left);
      if (frame.opcode === opcode) return frame;
    }
  }

  writeRaw(buf: Buffer): void {
    this.socket?.write(buf);
  }

  close(): void {
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
  }
}

class GameSocket {
  private socket: net.Socket | null = null;
  private buffer = Buffer.alloc(0);
  private frames: ParsedGameFrame[] = [];
  private waiters: Array<{ resolve: (f: ParsedGameFrame) => void; reject: (e: Error) => void }> = [];
  public closed = false;

  constructor(private readonly host: string, private readonly port: number, private readonly timeout: number) {}

  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.close();
        reject(new MlbbProtocolError('Zone server TCP connect timed out', 'NETWORK_TIMEOUT'));
      }, this.timeout);

      this.socket = net.connect({ host: this.host, port: this.port });
      this.socket.setNoDelay(true);
      this.socket.setKeepAlive(true, 15000);
      this.socket.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
      this.socket.once('error', (err) => {
        clearTimeout(timer);
        this.closed = true;
        reject(new MlbbProtocolError(`Zone server error: ${err.message}`, 'NETWORK_TIMEOUT'));
      });
      this.socket.on('data', (chunk) => this.receive(chunk));
      this.socket.on('close', () => {
        this.closed = true;
        while (this.waiters.length) {
          this.waiters.shift()!.reject(new MlbbProtocolError('Zone server connection closed', 'CONNECTION_CLOSED'));
        }
      });
    });
  }

  private receive(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      if (this.buffer.length < 4) return;
      const total = this.buffer.readUIntBE(1, 3);
      if (total < 4) {
        this.buffer = Buffer.alloc(0);
        return;
      }
      if (this.buffer.length < total) return;
      const raw = this.buffer.subarray(0, total);
      this.buffer = this.buffer.subarray(total);
      try {
        const parsed = parseGameFrame(raw);
        if (parsed) this.push(parsed);
      } catch (err) {
        this.push({
          length: total,
          flags: 0,
          cmdId: 0,
          seq: 0,
          code: -1,
          data: Buffer.alloc(0),
          error: err instanceof Error ? err : new Error(String(err)),
        });
      }
    }
  }

  private push(frame: ParsedGameFrame): void {
    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(frame);
    else this.frames.push(frame);
  }

  private read(timeout: number): Promise<ParsedGameFrame> {
    if (this.frames.length) return Promise.resolve(this.frames.shift()!);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.resolve === wrappedResolve);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new MlbbProtocolError('Zone server did not respond (account/zone may not exist)', 'NETWORK_TIMEOUT'));
      }, timeout);
      const wrappedResolve = (f: ParsedGameFrame) => {
        clearTimeout(timer);
        resolve(f);
      };
      this.waiters.push({ resolve: wrappedResolve, reject });
    });
  }

  async expect(cmdId: number, timeout = this.timeout): Promise<ParsedGameFrame> {
    const deadline = Date.now() + timeout;
    for (;;) {
      const left = deadline - Date.now();
      if (left <= 0) {
        throw new MlbbProtocolError(`Zone server timed out waiting for cmd ${cmdId}`, 'NETWORK_TIMEOUT');
      }
      const frame = await this.read(left);
      if (frame.error) throw frame.error;
      if (frame.cmdId === cmdId || frame.code !== 0) return frame;
    }
  }

  writeRaw(buf: Buffer): void {
    if (this.closed || !this.socket) {
      throw new MlbbProtocolError('Zone socket is closed', 'CONNECTION_CLOSED');
    }
    this.socket.write(buf);
  }

  close(): void {
    this.closed = true;
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
  }
}

export interface GuestAuthMetadata {
  account: number;
  sessionKey: string;
  ip: string;
  zoneId: number;
  host: string;
  port: number;
  version: string;
}

export class MoontonGameSession {
  private seq = 0;

  constructor(
    private readonly link: GameSocket,
    public readonly auth: GuestAuthMetadata,
    private readonly defaultTimeout = 8000
  ) {}

  get isAlive(): boolean {
    return !this.link.closed;
  }

  async request(cmdId: number, expectCmdId: number, body: Buffer, timeoutMs = this.defaultTimeout): Promise<Buffer> {
    this.seq = (this.seq % 250) + 1;
    const frame = buildGameFrame(cmdId, this.seq, body);
    this.link.writeRaw(frame);
    const reply = await this.link.expect(expectCmdId, timeoutMs);
    if (reply.code !== 0) {
      if (reply.code === -20) {
        throw new MlbbProtocolError('Moonton rejected client version (-20: Error_Client_TooOld)', 'CLIENT_TOO_OLD', reply.code);
      }
      if (reply.code === -45) {
        throw new MlbbProtocolError('Moonton server rate limit (-45)', 'RATE_LIMITED', reply.code);
      }
      throw new MlbbProtocolError(`Game server rejected cmd ${expectCmdId} with code ${reply.code}`, 'PROTOCOL_ERROR', reply.code);
    }
    return reply.data;
  }

  async fetchProfile(roleId: number, zoneId: number, timeoutMs = 6000): Promise<RawPlayerProfile> {
    const nodes = decodeSdp(Buffer.from(GAME_TEMPLATES.battleData, 'base64'));
    setSdp(nodes[0].fields!, 0, roleId);
    setSdp(nodes[0].fields!, 1, zoneId);
    const data = await this.request(GAME_CMD_PROFILE, GAME_CMD_PROFILE_SC, encodeSdp(nodes), timeoutMs);
    const fields = decodeSdp(data);
    const base = sdpTag(fields, 0);
    const bf = fieldsOf(base);
    const name = sdpText(bf, 2);
    if (!name && sdpInt(bf, 0) === 0) {
      throw new MlbbProtocolError(`Account ${roleId} (${zoneId}) not found`, 'ACCOUNT_NOT_FOUND');
    }
    return {
      roleId: sdpInt(bf, 0) || roleId,
      zoneId: sdpInt(bf, 1) || zoneId,
      name: name ?? '',
      level: sdpInt(bf, 3),
      faceId: sdpInt(bf, 4),
      facePath: sdpText(bf, 14),
      rankLevel: sdpInt(bf, 6),
      highestRankPoints: sdpInt(bf, 148),
      creditScore: sdpInt(bf, 20),
      countryCode: sdpText(bf, 136) ?? '',
      lastLoginAt: isoFromSeconds(sdpInt(bf, 21)),
      totalMatches: sdpInt(bf, 22),
    };
  }

  async fetchStats(roleId: number, zoneId: number, timeoutMs = 6000): Promise<RawPlayerStats> {
    const body = encodeSdp([
      {
        tag: 0,
        type: SDP_STRUCT,
        fields: [
          { tag: 0, type: SDP_INT, v: BigInt(roleId) },
          { tag: 1, type: SDP_INT, v: BigInt(zoneId) },
        ],
      },
    ]);
    const data = await this.request(GAME_CMD_BATTLE_DATA, GAME_CMD_BATTLE_DATA_SC, body, timeoutMs);
    const nodes = decodeSdp(data);
    const root = sdpTag(nodes, 0);
    const fields = fieldsOf(root);
    const baseFields = fieldsOf(sdpTag(fields, 19));

    const total = sdpInt(fields, 0);
    const wins = sdpInt(fields, 1);

    const matchesNode = sdpTag(fields, 31);
    const matches: RawMatchItem[] = (matchesNode?.items ?? []).map((item) => {
      const mf = fieldsOf(item);
      const df = fieldsOf(sdpTag(mf, 7));
      return {
        battleId: sdpBig(mf, 0),
        duration: sdpInt(mf, 1),
        time: sdpInt(mf, 2),
        winCamp: sdpInt(mf, 3),
        pvpType: sdpInt(mf, 4),
        valid: sdpInt(mf, 6) === 1,
        detail: {
          camp: sdpInt(df, 1),
          position: sdpInt(df, 2),
          heroId: sdpInt(df, 3),
          kills: sdpInt(df, 5),
          deaths: sdpInt(df, 6),
          assists: sdpInt(df, 7),
          money: sdpInt(df, 8),
          heroDamage: sdpInt(df, 12),
          towerDamage: sdpInt(df, 13),
        },
      };
    });

    const byTypeNode = sdpTag(fields, 32);
    const byType: Record<string, RawModeStats> = {};
    for (const [key, val] of byTypeNode?.entries ?? []) {
      const modeKey = String(sdpInt([key], 0));
      const vf = val.fields ?? [];
      byType[modeKey] = {
        matches: sdpInt(vf, 0),
        wins: sdpInt(vf, 1),
        mvp: sdpInt(vf, 2),
        avg: {
          kda: sdpInt(vf, 8) / 100,
          join: sdpInt(vf, 9) / 100,
          money: sdpInt(vf, 10),
          damage: sdpInt(vf, 11),
          taken: sdpInt(vf, 12),
          tower: sdpInt(vf, 13),
        },
      };
    }

    const heroesNode = sdpTag(fields, 30);
    const heroes = (heroesNode?.items ?? []).map((item) => {
      const hf = fieldsOf(item);
      return {
        heroId: sdpInt(hf, 0),
        matches: sdpInt(hf, 1),
        wins: sdpInt(hf, 2),
      };
    });

    return {
      roleId: sdpInt(fields, 17) || roleId,
      zoneId: sdpInt(fields, 18) || zoneId,
      name: sdpText(baseFields, 2),
      totalMatches: total,
      wins,
      losses: Math.max(0, total - wins),
      winRate: total > 0 ? Number(((wins / total) * 100).toFixed(2)) : 0,
      mvp: sdpInt(fields, 5),
      loseMvp: sdpInt(fields, 23),
      seasonMaxRankId: sdpInt(fields, 24),
      avg: {
        kda: sdpInt(fields, 11) / 100,
        join: sdpInt(fields, 12) / 100,
        money: sdpInt(fields, 13),
        damage: sdpInt(fields, 14),
        taken: sdpInt(fields, 15),
        tower: sdpInt(fields, 16),
      },
      matches,
      byType,
      heroes,
    };
  }

  close(): void {
    this.link.close();
  }
}

export async function openMoontonGuestSession(options?: {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}): Promise<MoontonGameSession> {
  if (typeof zlib.zstdCompressSync !== 'function') {
    throw new MlbbProtocolError('Node.js >= 22.15 with native zstd support is required', 'PROTOCOL_ERROR');
  }
  const timeout = options?.timeoutMs ?? 9000;
  const maxRetries = Math.max(1, options?.retries ?? 3);
  const retryDelayMs = options?.retryDelayMs ?? 1800;

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    try {
      const auth = await performGuestAuth(timeout);
      const gameLink = new GameSocket(auth.host, auth.port, timeout);
      await gameLink.open();
      const session = new MoontonGameSession(gameLink, auth, timeout);
      try {
        const connect = decodeSdp(Buffer.from(GAME_TEMPLATES.netConnect, 'base64'));
        setSdp(connect[0].fields!, 0, auth.account);
        setSdp(connect[0].fields!, 1, auth.sessionKey);
        setSdp(connect[0].fields!, 2, auth.zoneId);
        setSdp(connect[0].fields!, 7, auth.ip);
        setSdp(connect[0].fields!, 4, auth.version);
        setSdp(connect[0].fields!, 11, auth.version);
        setSdp(connect[0].fields!, 17, auth.version);

        await session.request(GAME_CMD_CONNECT, GAME_CMD_CONNECT_SC, encodeSdp(connect), timeout);
        await sleep(320);
        await session.request(
          GAME_CMD_ROLE_INIT,
          GAME_CMD_ROLE_INIT_SC,
          Buffer.from(GAME_TEMPLATES.roleInit, 'base64'),
          timeout
        );
        return session;
      } catch (err) {
        session.close();
        throw err;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries - 1) {
        await sleep(retryDelayMs * (attempt + 1));
      }
    }
  }
  throw lastError ?? new MlbbProtocolError('Failed to open Moonton guest session', 'NETWORK_TIMEOUT');
}

async function performGuestAuth(timeout: number): Promise<GuestAuthMetadata> {
  const link = new AuthSocket(GAME_AUTH_HOST, GAME_AUTH_PORT, timeout);
  await link.open();
  try {
    const loginRaw = Buffer.from(GAME_TEMPLATES.loginInner, 'base64');
    const loginFrame = parseInner(loginRaw);
    const loginNodes = decodeSdp(loginFrame.body);
    setSdp(loginNodes[0].fields!, 2, GAME_PROTOCOL_VERSION);
    link.writeRaw(authWrap(innerFrame(loginFrame.opcode, 1, encodeSdp(loginNodes))));

    const authFrame = await link.expect(GAME_OP_AUTH_SC, timeout);
    const authReply = decodeSdp(authFrame.body);
    const authStruct = sdpTag(authReply, 0);
    if (!authStruct || authStruct.type !== SDP_STRUCT) {
      const code = sdpInt(authReply, 5);
      if (code === -45) {
        throw new MlbbProtocolError('Moonton auth server rate-limited guest login (-45)', 'RATE_LIMITED', code);
      }
      throw new MlbbProtocolError(
        code ? `Moonton auth rejected with code ${code}` : 'Moonton auth returned empty account',
        'PROTOCOL_ERROR',
        code
      );
    }

    const authNodes = authStruct.fields ?? [];
    const account = sdpInt(authNodes, 0);
    const sessionKey = sdpText(authNodes, 1);
    const ip = sdpText(authNodes, 7) ?? '';
    const zoneField = sdpTag(authNodes, 2);
    const zoneId = zoneField && zoneField.fields ? sdpInt(zoneField.fields, 0) : 0;

    if (!account || !sessionKey) {
      throw new MlbbProtocolError('Moonton auth missing account or session key', 'PROTOCOL_ERROR');
    }

    const upgrade = decodeSdp(Buffer.from(GAME_TEMPLATES.checkUpgrade, 'base64'));
    setSdp(upgrade[0].fields!, 0, account);
    setSdp(upgrade[0].fields!, 1, sessionKey);
    setSdp(upgrade[0].fields!, 2, GAME_PROTOCOL_VERSION);
    setSdp(upgrade[0].fields!, 5, zoneId);
    setSdp(upgrade[0].fields!, 10, ip);
    link.writeRaw(authWrap(innerFrame(GAME_OP_UPGRADE, 1, encodeSdp(upgrade))));

    const upgradeFrame = await link.expect(GAME_OP_UPGRADE_SC, timeout);
    const upgradeNodes = fieldsOf(sdpTag(decodeSdp(upgradeFrame.body), 0));
    const serverAddr = sdpText(upgradeNodes, 1);
    if (!serverAddr) {
      throw new MlbbProtocolError('CheckUpgrade did not return a zone server address', 'PROTOCOL_ERROR');
    }

    const [host, portStr] = serverAddr.trim().split(':');
    const port = Number(portStr) > 0 ? Number(portStr) : 30103;
    const version = sdpText(upgradeNodes, 2) || GAME_PROTOCOL_VERSION;
    return { account, sessionKey, ip, zoneId, host, port, version };
  } finally {
    link.close();
  }
}
