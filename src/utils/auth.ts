import { UserAccount, UserPermissions, UserRole } from '../types/pos';

const LEGACY_AUTH_KEY = 'salvius_pos_auth_v1';
const USERS_STORAGE_KEY = 'salvius_pos_users_v1';
const SESSION_USER_KEY = 'salvius_pos_session_user_v1';

interface StoredUserAccount extends UserAccount {
  salt: string;
  hash: string;
  recoverySalt?: string;
  recoveryHash?: string;
}

export type LoginResult =
  | { user: UserAccount; error?: undefined }
  | { user: null; error: 'not_found' | 'suspended' | 'wrong_password' };

function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
    return bytesToHex(arr);
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

async function hashWithSalt(secret: string, salt: string): Promise<string> {
  const payload = `${salt}:${secret}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getDefaultPermissions(role: UserRole): UserPermissions {
  if (role === 'admin') {
    return {
      canSell: true,
      canViewProducts: true,
      canViewExpenses: true,
      canViewCredits: true,
      canViewReports: true,
      canVoidSales: true,
    };
  }
  return {
    canSell: true,
    canViewProducts: false,
    canViewExpenses: false,
    canViewCredits: true,
    canViewReports: false,
    canVoidSales: false,
  };
}

export function roleLabelSw(role: UserRole): string {
  return role === 'admin' ? 'Msimamizi' : 'Mfanyakazi';
}

function stripSecrets(stored: StoredUserAccount): UserAccount {
  return {
    id: stored.id,
    name: stored.name,
    username: stored.username,
    role: stored.role,
    active: stored.active,
    permissions: stored.permissions,
    hint: stored.hint,
    recoveryQuestion: stored.recoveryQuestion,
    createdAt: stored.createdAt,
  };
}

function readStoredUsers(defaultAdminName = 'Donatus Salvius'): StoredUserAccount[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (u): u is StoredUserAccount =>
            u &&
            typeof u.id === 'string' &&
            typeof u.name === 'string' &&
            typeof u.salt === 'string' &&
            typeof u.hash === 'string',
        );
      }
    }

    // Automatically migrate any single-password record created previously into the Admin account
    const legacyRaw = localStorage.getItem(LEGACY_AUTH_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        salt?: string;
        hash?: string;
        hint?: string;
        updatedAt?: string;
      };
      if (typeof legacy.salt === 'string' && typeof legacy.hash === 'string') {
        const migrated: StoredUserAccount = {
          id: 'usr_admin_1',
          name: defaultAdminName,
          role: 'admin',
          active: true,
          permissions: getDefaultPermissions('admin'),
          hint: typeof legacy.hint === 'string' ? legacy.hint : undefined,
          salt: legacy.salt,
          hash: legacy.hash,
          createdAt: typeof legacy.updatedAt === 'string' ? legacy.updatedAt : new Date().toISOString(),
        };
        saveStoredUsers([migrated]);
        return [migrated];
      }
    }
    return [];
  } catch {
    return [];
  }
}

function saveStoredUsers(users: StoredUserAccount[]): void {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function matchesIdentifier(user: StoredUserAccount, identifier: string): boolean {
  const norm = normalizeIdentifier(identifier);
  if (!norm) return false;
  if (user.username && normalizeIdentifier(user.username) === norm) return true;
  if (normalizeIdentifier(user.name) === norm) return true;
  return false;
}

export function getAllAccounts(defaultAdminName?: string): UserAccount[] {
  return readStoredUsers(defaultAdminName).map(stripSecrets);
}

export function getActiveAccounts(defaultAdminName?: string): UserAccount[] {
  return getAllAccounts(defaultAdminName).filter((u) => u.active);
}

export function hasAnyAccount(defaultAdminName?: string): boolean {
  return readStoredUsers(defaultAdminName).length > 0;
}

export function findAccountByIdentifier(
  identifier: string,
  defaultAdminName?: string,
): UserAccount | null {
  const users = readStoredUsers(defaultAdminName);
  const target = users.find((u) => matchesIdentifier(u, identifier));
  return target ? stripSecrets(target) : null;
}

export function hasRecoveryConfigured(userId: string): boolean {
  const users = readStoredUsers();
  const target = users.find((u) => u.id === userId);
  return Boolean(target && target.recoverySalt && target.recoveryHash);
}

export async function verifyRecoveryAnswer(userId: string, answer: string): Promise<boolean> {
  const users = readStoredUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return false;
  if (!target.recoverySalt || !target.recoveryHash) return true;
  const normalized = normalizeIdentifier(answer);
  if (!normalized) return false;
  const candidateHash = await hashWithSalt(normalized, target.recoverySalt);
  return candidateHash === target.recoveryHash;
}

export async function createUserAccount(payload: {
  name: string;
  username?: string;
  password: string;
  role: UserRole;
  hint?: string;
  recoveryQuestion?: string;
  recoveryAnswer?: string;
  permissions?: UserPermissions;
}): Promise<UserAccount> {
  const users = readStoredUsers();
  const cleanName = payload.name.trim();
  const cleanUsername = payload.username?.trim().replace(/\s+/g, '') || undefined;

  if (cleanUsername && users.some((u) => matchesIdentifier(u, cleanUsername))) {
    throw new Error('Jina hili la mtumiaji tayari linatumika. Tafadhali chagua jina lingine.');
  }
  if (!cleanUsername && users.some((u) => matchesIdentifier(u, cleanName))) {
    throw new Error('Akaunti yenye jina hili tayari ipo. Tafadhali tumia jina la mtumiaji tofauti.');
  }

  const salt = generateSalt();
  const hash = await hashWithSalt(payload.password, salt);

  let recoverySalt: string | undefined;
  let recoveryHash: string | undefined;
  let recoveryQuestion: string | undefined;

  if (payload.recoveryAnswer && payload.recoveryAnswer.trim()) {
    recoverySalt = generateSalt();
    recoveryHash = await hashWithSalt(normalizeIdentifier(payload.recoveryAnswer), recoverySalt);
    recoveryQuestion = payload.recoveryQuestion?.trim() || 'Swali la usalama';
  }

  const account: StoredUserAccount = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    username: cleanUsername,
    role: payload.role,
    active: true,
    permissions:
      payload.role === 'admin'
        ? getDefaultPermissions('admin')
        : payload.permissions || getDefaultPermissions('staff'),
    hint: payload.hint?.trim() || undefined,
    recoveryQuestion,
    recoverySalt,
    recoveryHash,
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  saveStoredUsers([...users, account]);
  return stripSecrets(account);
}

export async function verifyLoginByUsername(
  identifier: string,
  candidate: string,
  defaultAdminName?: string,
): Promise<LoginResult> {
  const users = readStoredUsers(defaultAdminName);
  const target = users.find((u) => matchesIdentifier(u, identifier));
  if (!target) {
    return { user: null, error: 'not_found' };
  }
  if (!target.active) {
    return { user: null, error: 'suspended' };
  }
  const candidateHash = await hashWithSalt(candidate, target.salt);
  if (candidateHash !== target.hash) {
    return { user: null, error: 'wrong_password' };
  }
  return { user: stripSecrets(target) };
}

export async function verifyUserPassword(userId: string, candidate: string): Promise<UserAccount | null> {
  const users = readStoredUsers();
  const target = users.find((u) => u.id === userId && u.active);
  if (!target) return null;
  const candidateHash = await hashWithSalt(candidate, target.salt);
  if (candidateHash !== target.hash) return null;
  return stripSecrets(target);
}

export async function resetUserPassword(
  userId: string,
  newPassword: string,
  hint?: string,
): Promise<boolean> {
  const users = readStoredUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;
  const salt = generateSalt();
  const hash = await hashWithSalt(newPassword, salt);
  users[idx] = {
    ...users[idx],
    salt,
    hash,
    hint: hint !== undefined ? hint.trim() || undefined : users[idx].hint,
  };
  saveStoredUsers(users);
  return true;
}

export function updateUserPermissions(
  userId: string,
  permissions: UserPermissions,
  role?: UserRole,
): boolean {
  const users = readStoredUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;
  const nextRole = role || users[idx].role;
  users[idx] = {
    ...users[idx],
    role: nextRole,
    permissions: nextRole === 'admin' ? getDefaultPermissions('admin') : permissions,
  };
  saveStoredUsers(users);
  return true;
}

export function toggleUserActive(userId: string, active: boolean): boolean {
  const users = readStoredUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;
  if (!active && users[idx].role === 'admin') {
    const otherActiveAdmins = users.filter((u) => u.id !== userId && u.role === 'admin' && u.active);
    if (otherActiveAdmins.length === 0) return false;
  }
  users[idx] = { ...users[idx], active };
  saveStoredUsers(users);
  return true;
}

export function deleteUserAccount(userId: string): boolean {
  const users = readStoredUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return false;
  if (target.role === 'admin') {
    const otherActiveAdmins = users.filter((u) => u.id !== userId && u.role === 'admin' && u.active);
    if (otherActiveAdmins.length === 0) return false;
  }
  saveStoredUsers(users.filter((u) => u.id !== userId));
  return true;
}

export function getSessionUser(defaultAdminName?: string): UserAccount | null {
  try {
    const userId = sessionStorage.getItem(SESSION_USER_KEY);
    if (!userId) return null;
    const found = getActiveAccounts(defaultAdminName).find((u) => u.id === userId);
    return found || null;
  } catch {
    return null;
  }
}

export function setSessionUser(userId: string): void {
  try {
    sessionStorage.setItem(SESSION_USER_KEY, userId);
  } catch {
    // Ignore storage errors
  }
}

export function clearSessionUser(): void {
  try {
    sessionStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}
