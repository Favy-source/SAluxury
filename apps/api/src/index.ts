import { buildServer } from "./server";
import { env } from "./env";

async function start() {
  const app = await buildServer();
  try {
    await app.listen({ port: env.port, host: env.host });
    app.log.info(`Commerce API ready at http://localhost:${env.port} (docs at /docs)`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void start();
