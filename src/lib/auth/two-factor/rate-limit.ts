import { isIP } from "node:net";
import { Prisma } from "@/generated/prisma/client";
import type { TwoFactorRateLimitScope } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { hashNeonSessionId, hashRateLimitIp, hashToken } from "./crypto";

export type RateLimitPolicy = {
  maximum: number;
  windowMs: number;
  blockMs: number;
};

export type RateLimitState = {
  failures: number;
  windowStarted: Date;
  blockedUntil: Date | null;
};

export type RateLimitKey = {
  scope: TwoFactorRateLimitScope;
  keyHash: string;
  /** Implicit, limita scope-ului. */
  policy?: RateLimitPolicy;
};

export const USER_SESSION_POLICY = {
  maximum: 5,
  windowMs: 10 * 60_000,
  blockMs: 15 * 60_000,
} as const;

export const IP_POLICY = {
  maximum: 25,
  windowMs: 10 * 60_000,
  blockMs: 15 * 60_000,
} as const;

/**
 * Pe cont, indiferent de sesiune și de IP. Fără ea, cine are parola deschide o
 * sesiune nouă după fiecare 5 coduri greșite și încearcă la nesfârșit.
 */
export const USER_POLICY = {
  maximum: 20,
  windowMs: 24 * 60 * 60_000,
  blockMs: 60 * 60_000,
} as const;

export class TwoFactorLockedError extends Error {
  readonly retryAt: Date;

  constructor(retryAt: Date) {
    super("Prea multe încercări. Încearcă din nou mai târziu.");
    this.name = "TwoFactorLockedError";
    this.retryAt = retryAt;
  }
}

export function nextFailureState(
  current: RateLimitState | null,
  now: Date,
  policy: RateLimitPolicy,
): RateLimitState {
  if (!current || now.getTime() - current.windowStarted.getTime() >= policy.windowMs) {
    return { failures: 1, windowStarted: now, blockedUntil: null };
  }

  const failures = current.failures + 1;
  return {
    failures,
    windowStarted: current.windowStarted,
    blockedUntil:
      failures >= policy.maximum
        ? new Date(now.getTime() + policy.blockMs)
        : current.blockedUntil,
  };
}

export function rateLimitDecision(state: RateLimitState | null, now: Date) {
  const retryAt = state?.blockedUntil ?? null;
  return retryAt && retryAt.getTime() > now.getTime()
    ? { allowed: false as const, retryAt }
    : { allowed: true as const, retryAt: null };
}

export function buildRateLimitKeys(
  userId: string,
  sessionId: string,
  ip: string | null,
  pepper: Buffer,
) {
  const keys: RateLimitKey[] = [
    {
      scope: "USER_SESSION",
      keyHash: hashToken(
        `rate:user-session:${userId}:${hashNeonSessionId(sessionId)}`,
      ),
    },
    {
      scope: "USER_SESSION",
      keyHash: hashToken(`rate:user:${userId}`),
      policy: USER_POLICY,
    },
  ];
  if (ip) {
    keys.push({ scope: "IP", keyHash: hashRateLimitIp(ip, pepper) });
  }
  return keys;
}

/** Parola: pe utilizator + IP (ca un străin să nu poată bloca contul altcuiva) și pe IP. */
export function buildLoginRateLimitKeys(username: string, ip: string | null, pepper: Buffer) {
  const client = ip ?? "unknown";
  return [
    {
      scope: "USER_SESSION",
      keyHash: hashRateLimitIp(`login:${username}:${client}`, pepper),
    },
    { scope: "IP", keyHash: hashRateLimitIp(`login:${client}`, pepper) },
  ] satisfies RateLimitKey[];
}

function policyFor(key: RateLimitKey) {
  return key.policy ?? (key.scope === "IP" ? IP_POLICY : USER_SESSION_POLICY);
}

function latestDate(dates: Array<Date | null>) {
  return dates.reduce<Date | null>((latest, date) => {
    if (!date) return latest;
    return !latest || date > latest ? date : latest;
  }, null);
}

function isSerializableConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

async function withSerializableRetry<T>(operation: () => Promise<T>) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isSerializableConflict(error) || attempt >= 3) throw error;
    }
  }
}

/**
 * Consumă o încercare ÎNAINTE de verificarea codului, într-o singură tranzacție.
 * Cu „verifică limita, apoi notează eșecul", o rafală de cereri paralele trecea
 * toată prin verificare până apuca primul eșec să fie scris.
 */
export async function consumeAttempt(keys: RateLimitKey[], now = new Date()) {
  if (keys.length === 0) return;
  const retryAt = await withSerializableRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const states = await tx.twoFactorRateLimit.findMany({
          where: { OR: keys.map(({ scope, keyHash }) => ({ scope, keyHash })) },
          select: {
            scope: true,
            keyHash: true,
            failures: true,
            windowStarted: true,
            blockedUntil: true,
          },
        });
        const blocked = latestDate(
          states.map((state) => rateLimitDecision(state, now).retryAt),
        );
        if (blocked) return blocked;

        for (const key of keys) {
          const { scope, keyHash } = key;
          const current = states.find(
            (state) => state.scope === scope && state.keyHash === keyHash,
          );
          const next = nextFailureState(current ?? null, now, policyFor(key));
          await tx.twoFactorRateLimit.upsert({
            where: { scope_keyHash: { scope, keyHash } },
            create: { scope, keyHash, ...next },
            update: next,
          });
        }
        return null;
      },
      { isolationLevel: "Serializable" },
    ),
  );
  if (retryAt) throw new TwoFactorLockedError(retryAt);
}

/**
 * Codul a fost bun: prima cheie (sesiunea, respectiv utilizatorul) pornește de la
 * zero, iar celelalte primesc înapoi doar încercarea asta. Șterse cu totul, un
 * cont valid ar reseta la nesfârșit limita de IP pentru ghicit alte conturi.
 */
export async function refundAttempt([own, ...shared]: RateLimitKey[]) {
  if (!own) return;
  await prisma.$transaction([
    prisma.twoFactorRateLimit.deleteMany({
      where: { scope: own.scope, keyHash: own.keyHash },
    }),
    ...shared.map((key) =>
      prisma.twoFactorRateLimit.updateMany({
        where: {
          scope: key.scope,
          keyHash: key.keyHash,
          failures: { gt: 0, lte: policyFor(key).maximum },
        },
        data: { failures: { decrement: 1 }, blockedUntil: null },
      }),
    ),
  ]);
}

export async function cleanupExpiredRateLimits(now = new Date()) {
  const staleBefore = new Date(now.getTime() - 24 * 60 * 60_000);
  const stale = await prisma.twoFactorRateLimit.findMany({
    where: {
      updatedAt: { lt: staleBefore },
      OR: [{ blockedUntil: null }, { blockedUntil: { lte: now } }],
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: 100,
  });
  if (stale.length === 0) return 0;
  const result = await prisma.twoFactorRateLimit.deleteMany({
    where: { id: { in: stale.map(({ id }) => id) } },
  });
  return result.count;
}

function normalizeFirstIp(value: string | null) {
  const candidate = value?.split(",", 1)[0]?.trim().toLowerCase() ?? "";
  if (!candidate) return null;
  if (isIP(candidate)) return candidate;

  const bracketed = candidate.match(/^\[([^\]]+)](?::\d+)?$/)?.[1];
  if (bracketed && isIP(bracketed)) return bracketed;

  const ipv4WithPort = candidate.match(/^([^:]+):\d+$/)?.[1];
  return ipv4WithPort && isIP(ipv4WithPort) === 4 ? ipv4WithPort : null;
}

export function trustedClientIp(
  headers: Pick<Headers, "get">,
  env: Record<string, string | undefined> = process.env,
) {
  if (env.NETLIFY === "true") {
    return normalizeFirstIp(headers.get("x-nf-client-connection-ip"));
  }
  if (env.VERCEL === "1") {
    return normalizeFirstIp(headers.get("x-vercel-forwarded-for"));
  }
  if (env.NODE_ENV !== "production") {
    return normalizeFirstIp(headers.get("x-forwarded-for"));
  }
  return null;
}
