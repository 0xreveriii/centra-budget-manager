import { neon } from '@neondatabase/serverless';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { VercelRequest, VercelResponse } from '../server/http-types.js';
import { ensureAccountsSchema } from './schema.js';

export interface AccountProfile {
  acc_id: number;
  username: string;
  email: string;
  pnumber: string | null;
  bio: string | null;
  avatar_seed: string | null;
  avatar_url: string | null;
  createdat: string;
}

type AccountContext = Pick<AccountProfile, 'acc_id'>;

interface AccountRow extends AccountProfile {
  neon_auth_id: string | null;
}

interface NeonJwtPayload {
  sub?: string;
  email?: string;
  name?: string;
}

interface NeonAuthUserRow {
  email: string;
  name: string | null;
}

const sql = neon(process.env.DATABASE_URL!);
const NEON_AUTH_MANAGED_PASSWORD = '__neon_auth__';

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(): ReturnType<typeof createRemoteJWKSet> {
  const configuredJwksUrl = process.env.NEON_JWKS_URL;
  const configuredAuthUrl = process.env.NEON_AUTH_ISSUER || process.env.VITE_NEON_AUTH_URL;
  const jwksUrl = configuredJwksUrl || (
    configuredAuthUrl
      ? new URL('.well-known/jwks.json', `${configuredAuthUrl.replace(/\/$/, '')}/`).toString()
      : null
  );
  if (!jwksUrl) throw new Error('NEON_JWKS_URL or VITE_NEON_AUTH_URL is not configured');
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return jwks;
}

function getAuthOrigin(): string {
  const authUrl = process.env.NEON_AUTH_ISSUER || process.env.VITE_NEON_AUTH_URL || process.env.NEON_JWKS_URL;
  if (!authUrl) {
    throw new Error('NEON_AUTH_ISSUER or NEON_JWKS_URL is not configured');
  }
  // Neon Auth JWTs use the auth host origin as iss/aud, not the full /neondb/auth path.
  return new URL(authUrl).origin;
}

function getAuthIssuers(): string[] {
  const configured = process.env.NEON_AUTH_ISSUER || process.env.VITE_NEON_AUTH_URL;
  if (!configured) return [getAuthOrigin()];

  const parsed = new URL(configured);
  const full = configured.replace(/\/$/, '');
  return Array.from(new Set([parsed.origin, full]));
}

function getBearerToken(req: VercelRequest): string | null {
  const header = req.headers?.authorization || req.headers?.Authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function verifyNeonToken(token: string): Promise<NeonJwtPayload | null> {
  try {
    const origin = getAuthOrigin();
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer: getAuthIssuers(),
      audience: [origin, ...getAuthIssuers()],
    });
    return payload as NeonJwtPayload;
  } catch (error) {
    console.error('Neon JWT verification failed:', error);
    return null;
  }
}

async function pickUniqueUsername(baseUsername: string): Promise<string> {
  const base = baseUsername.trim().replace(/\s+/g, '_') || 'user';
  const candidate = (suffix: string) => base.slice(0, 50 - suffix.length) + suffix;
  const names = Array.from({ length: 20 }, (_, i) => candidate(i ? "_" + i : ""));

  // One lookup even for common names. Leave room for the suffix on long names.
  const rows = await sql`SELECT username FROM accounts WHERE username = ANY(${names}::text[])`;
  const taken = new Set(rows.map(row => row.username));
  return names.find(name => !taken.has(name)) ?? candidate("_" + Date.now());
}

async function resolveNeonAuthIdentity(payload: NeonJwtPayload): Promise<{ neonAuthId: string; email: string; name?: string } | null> {
  const neonAuthId = payload.sub?.trim();
  if (!neonAuthId) return null;

  let email = payload.email?.trim();
  let name = payload.name?.trim();

  if (!email) {
    try {
      const rows = await sql`
        SELECT email, name
        FROM neon_auth.users_sync
        WHERE id = ${neonAuthId}
          AND deleted_at IS NULL
        LIMIT 1
      ` as NeonAuthUserRow[];
      if (rows.length > 0) {
        email = rows[0].email?.trim();
        name = name || rows[0].name?.trim() || undefined;
      }
    } catch {
      try {
        const rows = await sql`
          SELECT email, name
          FROM neon_auth."user"
          WHERE id = ${neonAuthId}
          LIMIT 1
        ` as NeonAuthUserRow[];
        if (rows.length > 0) {
          email = rows[0].email?.trim();
          name = name || rows[0].name?.trim() || undefined;
        }
      } catch {
        // neon_auth schema may be unavailable in some environments
      }
    }
  }

  if (!email) return null;
  return { neonAuthId, email, name };
}

async function resolveLocalAccount(payload: NeonJwtPayload): Promise<AccountProfile | null> {
  const identity = await resolveNeonAuthIdentity(payload);
  if (!identity) {
    return null;
  }

  const { neonAuthId, email, name } = identity;

  const findProfile = async () => await sql`
    SELECT acc_id, username, email, pnumber, bio, avatar_seed, avatar_url, createdat, neon_auth_id
    FROM accounts
    WHERE neon_auth_id = ${neonAuthId}
    LIMIT 1
  ` as AccountRow[];

  // Existing accounts need one lookup. Only repair a missing table or column.
  let byNeonId: AccountRow[];
  try {
    byNeonId = await findProfile();
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== "42P01" && code !== "42703") throw error;
    await ensureAccountsSchema();
    byNeonId = await findProfile();
  }

  if (byNeonId.length > 0) {
    const { neon_auth_id: _neonAuthId, ...profile } = byNeonId[0];
    return profile;
  }

  const byEmail = await sql`
    SELECT acc_id, username, email, pnumber, bio, avatar_seed, avatar_url, createdat, neon_auth_id
    FROM accounts
    WHERE LOWER(email) = LOWER(${email})
    LIMIT 1
  ` as AccountRow[];

  if (byEmail.length > 0) {
    const updated = await sql`
      UPDATE accounts
      SET neon_auth_id = ${neonAuthId}
      WHERE acc_id = ${byEmail[0].acc_id}
      RETURNING acc_id, username, email, pnumber, bio, avatar_seed, avatar_url, createdat, neon_auth_id
    ` as AccountRow[];
    const { neon_auth_id: _neonAuthId, ...profile } = updated[0];
    return profile;
  }

  const username = await pickUniqueUsername(name || email.split('@')[0] || 'user');
  const inserted = await sql`
    INSERT INTO accounts (username, email, password, neon_auth_id)
    VALUES (${username}, ${email}, ${NEON_AUTH_MANAGED_PASSWORD}, ${neonAuthId})
    RETURNING acc_id, username, email, pnumber, bio, avatar_seed, avatar_url, createdat, neon_auth_id
  ` as AccountRow[];

  const { neon_auth_id: _neonAuthId, ...profile } = inserted[0];
  return profile;
}

export async function requireAccount(
  req: VercelRequest,
  res: VercelResponse
): Promise<AccountContext | null> {
  const profile = await requireAccountProfile(req, res);
  return profile ? { acc_id: profile.acc_id } : null;
}

export async function requireAccountProfile(
  req: VercelRequest,
  res: VercelResponse
): Promise<AccountProfile | null> {
  const token = getBearerToken(req);
  const payload = token ? await verifyNeonToken(token) : null;
  const profile = payload ? await resolveLocalAccount(payload) : null;
  if (!profile) {
    res.status(401).json({ error: 'Unauthorized' });
  }

  return profile;
}
