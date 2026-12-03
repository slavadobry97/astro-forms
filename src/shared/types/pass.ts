import type {PassReason} from '../../config/university';

export type PassStatus =
  | 'pending'
  | 'approved'
  | 'issued'
  | 'completed'
  | 'revoked';

export type IssuedPass = {
  id: string;
  seqNumber: number;
  fullName: string;
  groupName: string;
  course: number;
  program: string;
  studyForm: string;
  reason: PassReason;
  reasonLabel: string;
  reasonOther: string;
  validDate: string;
  issuedAt: string;
  expiresAt: string;
  status: PassStatus;
  registryVerified: boolean;
  verifyCode: string;
  sig: string;
  verifyUrl: string;
  enteredAt: string | null;
  scanCount: number;
  // Admin-only fields (optional)
  studentLogin?: string | null;
  phone?: string;
  email?: string;
  adminNote?: string;
  revokedAt?: string | null;
};

export interface PassRequestFormValues {
  fullName: string;
  course: string;
  program: string;
  studyForm: string;
  phone: string;
  email: string;
  reason: PassReason | '';
  reasonOther: string;
  consentAccepted: boolean;
  website: string; // honeypot
}

export interface HealthInfo {
  ok: boolean;
  db: string;
  timezone: string;
  serverTime: string;
  formToken: string;
  powRequired: boolean;
  powDifficulty: number;
}

export interface SubmitResponse {
  ok: boolean;
  deduplicated: boolean;
  pass: IssuedPass;
  notifyStatus: string;
}

export interface VerifyResponse {
  ok: boolean;
  valid: boolean;
  effectiveStatus: PassStatus | 'expired' | 'not_found' | 'invalid_signature';
  serverTime?: string;
  canManage?: boolean;
  pass?: IssuedPass;
  error?: string;
}

export interface AdminUser {
  username: string;
  role: 'admin' | 'guard';
  displayName: string;
}

export interface AdminStats {
  summary: {
    total: number;
    pending: number;
    approved: number;
    issued: number;
    completed: number;
    revoked: number;
    entered: number;
    registryVerified: number;
    uniqueStudents: number;
  };
  byReason: Array<{label: string; count: number}>;
  byProgram: Array<{label: string; count: number}>;
  byCourse: Array<{label: string; count: number}>;
  byStudyForm: Array<{label: string; count: number}>;
  byDate: Array<{date: string; count: number}>;
  repeatStudents: Array<{
    fullName: string;
    studentLogin: string | null;
    groupName: string;
    course: number;
    program: string;
    totalRequests: number;
    forgotCount: number;
    lostCount: number;
  }>;
}
