import type {IssuedPass} from '../types/pass';

const ACTIVE_PASS_KEY = 'rgsu_pass_v1_active';
const PENDING_REQ_KEY = 'rgsu_pass_v1_pending_req';

interface StoredActivePass {
  version: 1;
  savedAt: number;
  pass: IssuedPass;
}

interface PendingReq {
  version: 1;
  clientRequestId: string;
  createdAt: number;
}

const memoryFallback = new Map<string, string>();
let volatileMode = false;

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    volatileMode = true;
    return memoryFallback.get(key) ?? null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    volatileMode = true;
    memoryFallback.set(key, value);
  }
}

function removeRaw(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    volatileMode = true;
    memoryFallback.delete(key);
  }
}

export function isStorageVolatile(): boolean {
  return volatileMode;
}

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getOrCreatePendingRequestId(): string {
  const raw = readRaw(PENDING_REQ_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as PendingReq;
      if (
        parsed &&
        parsed.version === 1 &&
        typeof parsed.clientRequestId === 'string' &&
        Date.now() - parsed.createdAt < 12 * 3600 * 1000
      ) {
        return parsed.clientRequestId;
      }
    } catch {
      // Ignore corrupt entry
    }
  }
  const id = generateUuidV4();
  const entry: PendingReq = {version: 1, clientRequestId: id, createdAt: Date.now()};
  writeRaw(PENDING_REQ_KEY, JSON.stringify(entry));
  return id;
}

export function clearPendingRequestId(): void {
  removeRaw(PENDING_REQ_KEY);
}

export function saveActivePass(pass: IssuedPass): void {
  const payload: StoredActivePass = {
    version: 1,
    savedAt: Date.now(),
    pass,
  };
  writeRaw(ACTIVE_PASS_KEY, JSON.stringify(payload));
}

export function loadActivePass(): IssuedPass | null {
  const raw = readRaw(ACTIVE_PASS_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as StoredActivePass;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !parsed.pass ||
      typeof parsed.pass.id !== 'string' ||
      typeof parsed.pass.expiresAt !== 'string'
    ) {
      removeRaw(ACTIVE_PASS_KEY);
      return null;
    }
    return parsed.pass;
  } catch {
    removeRaw(ACTIVE_PASS_KEY);
    return null;
  }
}

export function clearActivePass(): void {
  removeRaw(ACTIVE_PASS_KEY);
}

export function subscribePassStorageChange(onChange: () => void): () => void {
  const handler = (e: StorageEvent) => {
    if (e.key === ACTIVE_PASS_KEY || e.key === null) {
      onChange();
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
