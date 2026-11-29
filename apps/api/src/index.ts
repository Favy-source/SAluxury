import { buildServer } from "./server";
import { env } from "./env";
import { expireStalePendingOrders } from "./routes/checkout";
import { getRegistrableSite } from "./utils/security";

async function start() {
  const app = await buildServer();

  // Warn loudly on startup if SameSite=Lax is configured across different registrable sites
  // (e.g., saluxury-api.onrender.com + saluxury.vercel.app, or two different *.onrender.com hosts).
  if (env.isProd && env.cookieSameSite === "lax") {
    const apiSite = getRegistrableSite(env.publicApiUrl);
    const webSite = getRegistrableSite(env.webAppUrl);
    const adminSite = getRegistrableSite(env.adminAppUrl);
    if (apiSite && ((webSite && webSite !== apiSite) || (adminSite && adminSite !== apiSite))) {
      app.log.warn(
        `COOKIE_SAME_SITE=lax is set while PUBLIC_API_URL (${env.publicApiUrl}) is on a different site than WEB_APP_URL (${env.webAppUrl}) or ADMIN_APP_URL (${env.adminAppUrl}). Attach a custom domain (e.g. api.yourdomain.com) OR set COOKIE_SAME_SITE=none until then.`
      );
    }
  }

  // Periodically cancel abandoned PENDING_PAYMENT orders (>3 hours old, longer than Stripe's 2-hour expires_at)
  // and release reserved promo slots. Late payments arriving after expiry are recovered in markOrderPaidAtomically.
  const cleanupTimer = setInterval(() => {
    void expireStalePendingOrders(180)
      .then((res) => {
        if (res.expiredCount > 0 || res.reconciledPaidCount > 0) {
          app.log.info(
            `Reconciled ${res.reconciledPaidCount} paid order(s), expired ${res.expiredCount} stale unpaid order(s), and released ${res.releasedPromos} promo slot(s).`
          );
        }
      })
      .catch((err) => {
        app.log.error({ err }, "Stale pending-order cleanup failed");
      });
  }, 5 * 60 * 1000);
  cleanupTimer.unref();

  try {
    await app.listen({ port: env.port, host: env.host });
    app.log.info(`Commerce API ready at http://localhost:${env.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void start();
