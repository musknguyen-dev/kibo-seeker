import { Hono } from 'hono';
import { faucetRoutes } from './routes/faucet';
import { tradeRoutes } from './routes/trade';
import { rewardRoutes } from './routes/rewards';
import { cors } from 'hono/cors';
import type { AppEnv, Env } from './env';
import { errorBody, handleError } from './lib/errors';
import { auth } from './middleware/auth';
import { rateLimit } from './middleware/rateLimit';
import { authRoutes } from './routes/auth';
import { meRoutes } from './routes/me';
import { cgRoutes } from './routes/cg';
import { riskRoutes } from './routes/risk';
import { kiboRoutes } from './routes/kibo';
import { imgRoutes, metaRoutes } from './routes/meta';
import { xpRoutes } from './routes/xp';
import { questRoutes } from './routes/quests';
import { guessRoutes, resolveGuesses } from './routes/guess';
import { bitesRoutes, shopRoutes } from './routes/shop';
import { swapRoutes } from './routes/swap';
import { gachaRoutes } from './routes/gacha';
import { addressBookRoutes, alertRoutes, pushRoutes, watchlistRoutes } from './routes/lists';

export function createApp() {
  const app = new Hono<AppEnv>();

  app.use('*', cors({ origin: '*', allowHeaders: ['authorization', 'content-type'], maxAge: 600 }));
  app.use('*', auth);
  app.use('*', rateLimit);

  app.get('/health', (c) =>
    c.json({
      ok: true,
      service: 'kibo-api',
      cluster: c.env.CLUSTER,
      time: new Date().toISOString(),
      configured: {
        jwt: !!c.env.JWT_SECRET,
        authority: !!c.env.KIBO_AUTHORITY_SECRET,
        coingeckoKey: !!c.env.CG_API_KEY,
        cgPlan: c.env.CG_PLAN,
        jupiterKey: !!c.env.JUP_API_KEY,
        jupiterReferral: !!c.env.JUP_REFERRAL_ACCOUNT,
      },
    }),
  );

  app.route('/auth', authRoutes);
  app.route('/me', meRoutes);
  app.route('/cg', cgRoutes);
  app.route('/risk', riskRoutes);
  app.route('/kibo', kiboRoutes);
  app.route('/meta', metaRoutes);
  app.route('/img', imgRoutes);
  app.route('/xp', xpRoutes);
  app.route('/quests', questRoutes);
  app.route('/guess', guessRoutes);
  app.route('/guesses', guessRoutes); // GET /guesses (alias of GET /guess)
  app.route('/bites', bitesRoutes);
  app.route('/shop', shopRoutes);
  app.route('/gacha', gachaRoutes);
  app.route('/swap', swapRoutes);
  app.route('/watchlist', watchlistRoutes);
  app.route('/address-book', addressBookRoutes);
  app.route('/alerts', alertRoutes);
  app.route('/push', pushRoutes);
  app.route('/faucet', faucetRoutes);
  app.route('/trade', tradeRoutes);
  app.route('/rewards', rewardRoutes);

  app.notFound((c) => c.json(errorBody('NOT_FOUND', 'Route not found'), 404));
  app.onError(handleError);
  return app;
}

const app = createApp();

/** Cron (every 5 min): resolve candle guesses. Alerts/push, swap verification and rebates are TODO. */
export async function scheduled(env: Env, now = Date.now()) {
  const resolved = await resolveGuesses(env, now);
  // TODO: evaluate alerts and send Expo Push; verify executed swaps; weekly rebate settlement.
  return { resolved };
}

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      scheduled(env).then(
        (r) => console.log('cron ok', r),
        (e) => console.error('cron failed', e),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
