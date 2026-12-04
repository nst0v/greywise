import { extractJWT } from 'payload';

import { isAdmin } from '@/access';
import { needsSecondFactor } from '@/modules/admin-safety/navigation';

import { readSessionClaims } from './claims';

import type { AuthStrategy, Payload } from 'payload';

export function installSessionGuard(payload: Payload) {
  payload.authStrategies = payload.authStrategies.map((strategy) => {
    if (strategy.name !== 'local-jwt') return strategy;
    return {
      ...strategy,
      authenticate: async (args) => {
        const result = await strategy.authenticate(args);
        if (!result.user) return result;
        const claims = readSessionClaims(extractJWT(args));
        const user = result.user;
        if (
          !claims ||
          (needsSecondFactor(user) && !claims.secondFactor) ||
          claims.sessionVersion !== (user.sessionVersion ?? 0) ||
          user.bannedAt ||
          user.deletedAt ||
          user.anonymizedAt
        )
          return { user: null };
        if (claims.impersonatedBy) {
          const actor = await payload.findByID({
            collection: 'users',
            id: claims.impersonatedBy,
            overrideAccess: true,
            depth: 0,
            disableErrors: true,
          });
          if (
            !actor ||
            !isAdmin(actor) ||
            actor.anonymizedAt ||
            claims.actorVersion !== (actor.sessionVersion ?? 0) ||
            !actor.sessions?.some(
              (session) =>
                session.id === claims.actorSid &&
                new Date(session.expiresAt).getTime() > Date.now(),
            )
          )
            return { user: null };
        }
        return result;
      },
    };
  });
}

export const telegramStrategy: AuthStrategy = {
  name: 'telegram',
  authenticate: async ({ headers, payload }) => {
    const ticket = headers.get('x-telegram-auth-ticket');
    if (!ticket || !/^[a-f0-9]{64}$/u.test(ticket)) return { user: null };
    const { redeemTelegramTicket } = await import('./providers');
    const user = await redeemTelegramTicket(payload, ticket);
    return { user: user ? { ...user, collection: 'users', _strategy: 'telegram' } : null };
  },
};
