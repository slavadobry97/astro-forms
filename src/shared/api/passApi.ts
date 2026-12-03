import {CONSENT_VERSION} from '../../config/university';
import type {
  AdminStats,
  AdminUser,
  HealthInfo,
  IssuedPass,
  PassRequestFormValues,
  PassStatus,
  SubmitResponse,
  VerifyResponse,
} from '../types/pass';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || '/api';
export const API_BASE = RAW_API_BASE.replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;
  readonly refreshToken?: boolean;

  constructor(
    message: string,
    status: number,
    code: string,
    fields?: Record<string, string>,
    refreshToken?: boolean,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.refreshToken = refreshToken;
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      credentials: 'same-origin',
      signal: init?.signal ?? AbortSignal.timeout(12000),
    });
  } catch (err) {
    throw new ApiError(
      navigator.onLine
        ? 'Не удалось связаться с сервером pass.rgsu.by. Повторите попытку.'
        : 'Нет подключения к интернету. Проверьте связь и попробуйте снова.',
      0,
      'ERR_NETWORK',
    );
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new ApiError(
      `Сервер вернул некорректный ответ (${res.status}).`,
      res.status,
      'ERR_BAD_RESPONSE',
    );
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Ошибка сервера (${res.status})`,
      res.status,
      typeof data.code === 'string' ? data.code : 'ERR_SERVER',
      data.fields && typeof data.fields === 'object'
        ? (data.fields as Record<string, string>)
        : undefined,
      Boolean(data.refreshToken),
    );
  }

  return data as unknown as T;
}

export async function solvePowChallenge(
  formToken: string,
  difficultyBits: number,
): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return '';
  }
  const encoder = new TextEncoder();
  const fullBytes = Math.floor(difficultyBits / 8);
  const remBits = difficultyBits % 8;
  const mask = remBits > 0 ? (0xff << (8 - remBits)) & 0xff : 0;

  for (let nonce = 0; nonce < 2_000_000; nonce++) {
    const candidate = nonce.toString(36);
    const digest = new Uint8Array(
      await crypto.subtle.digest('SHA-256', encoder.encode(`${formToken}:${candidate}`)),
    );
    let ok = true;
    for (let i = 0; i < fullBytes; i++) {
      if (digest[i] !== 0) {
        ok = false;
        break;
      }
    }
    if (ok && remBits > 0 && (digest[fullBytes] & mask) !== 0) {
      ok = false;
    }
    if (ok) {
      return candidate;
    }
  }
  return '';
}

export async function fetchHealth(): Promise<HealthInfo> {
  return fetchJson<HealthInfo>(`${API_BASE}/health.php`);
}

export async function submitPassRequest(params: {
  clientRequestId: string;
  values: PassRequestFormValues;
  formToken: string;
  powNonce?: string;
}): Promise<SubmitResponse> {
  return fetchJson<SubmitResponse>(`${API_BASE}/submit.php`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      clientRequestId: params.clientRequestId,
      fullName: params.values.fullName.trim(),
      course: Number(params.values.course),
      program: params.values.program,
      studyForm: params.values.studyForm,
      phone: params.values.phone.trim(),
      email: params.values.email.trim(),
      reason: params.values.reason,
      reasonOther: params.values.reasonOther.trim(),
      consentAccepted: params.values.consentAccepted,
      consentVersion: CONSENT_VERSION,
      website: params.values.website,
      formToken: params.formToken,
      powNonce: params.powNonce ?? '',
    }),
  });
}

export async function verifyPass(params: {
  id?: string;
  sig?: string;
  code?: string;
}): Promise<VerifyResponse> {
  const qs = new URLSearchParams();
  if (params.id && params.sig) {
    qs.set('id', params.id);
    qs.set('sig', params.sig);
  } else if (params.code) {
    qs.set('code', params.code);
  }
  return fetchJson<VerifyResponse>(`${API_BASE}/verify.php?${qs.toString()}`);
}

export async function fetchAuthMe(): Promise<{
  ok: boolean;
  authenticated: boolean;
  user: AdminUser | null;
}> {
  return fetchJson(`${API_BASE}/auth.php?action=me`);
}

export async function loginAdmin(
  username: string,
  password: string,
): Promise<{ok: boolean; user: AdminUser}> {
  return fetchJson(`${API_BASE}/auth.php?action=login`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({username, password}),
  });
}

export async function logoutAdmin(): Promise<void> {
  await fetchJson(`${API_BASE}/auth.php?action=logout`, {method: 'POST'});
}

export interface AdminListFilters {
  from: string;
  to: string;
  program?: string;
  course?: string;
  studyForm?: string;
  reason?: string;
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export async function fetchAdminStats(
  from: string,
  to: string,
): Promise<{
  ok: boolean;
  from: string;
  to: string;
  registryCount: number;
  stats: AdminStats;
}> {
  const qs = new URLSearchParams({action: 'stats', from, to});
  return fetchJson(`${API_BASE}/admin.php?${qs.toString()}`);
}

export async function fetchAdminPasses(filters: AdminListFilters): Promise<{
  ok: boolean;
  from: string;
  to: string;
  items: IssuedPass[];
  total: number;
  page: number;
  limit: number;
}> {
  const qs = new URLSearchParams({action: 'list', from: filters.from, to: filters.to});
  if (filters.program) qs.set('program', filters.program);
  if (filters.course) qs.set('course', filters.course);
  if (filters.studyForm) qs.set('studyForm', filters.studyForm);
  if (filters.reason) qs.set('reason', filters.reason);
  if (filters.status) qs.set('status', filters.status);
  if (filters.q) qs.set('q', filters.q);
  if (filters.page) qs.set('page', String(filters.page));
  if (filters.limit) qs.set('limit', String(filters.limit));
  return fetchJson(`${API_BASE}/admin.php?${qs.toString()}`);
}

export function getAdminExportUrl(filters: AdminListFilters): string {
  const qs = new URLSearchParams({action: 'export', from: filters.from, to: filters.to});
  if (filters.program) qs.set('program', filters.program);
  if (filters.course) qs.set('course', filters.course);
  if (filters.studyForm) qs.set('studyForm', filters.studyForm);
  if (filters.reason) qs.set('reason', filters.reason);
  if (filters.status) qs.set('status', filters.status);
  if (filters.q) qs.set('q', filters.q);
  return `${API_BASE}/admin.php?${qs.toString()}`;
}

export async function updatePassStatus(params: {
  id: string;
  status: PassStatus;
  note?: string;
  markEntered?: boolean;
}): Promise<{ok: boolean; pass: IssuedPass}> {
  return fetchJson(`${API_BASE}/admin.php`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      action: 'update_status',
      id: params.id,
      status: params.status,
      note: params.note,
      markEntered: Boolean(params.markEntered),
    }),
  });
}

export async function importStudentsCsv(csv: string): Promise<{
  ok: boolean;
  imported: number;
  skipped: number;
  totalActive: number;
}> {
  return fetchJson(`${API_BASE}/admin.php`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      action: 'import_students',
      csv,
    }),
  });
}
