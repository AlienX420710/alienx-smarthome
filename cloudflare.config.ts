import { readFileSync } from 'node:fs';
import { bindings, defineConfig, triggers } from 'cf/config';

// Shared Worker definition. Site identity, domains and the form rate limiter come
// from engineering.config.json; secrets stay in Cloudflare, never in this file.
// Deployed with `cf deploy --prebuilt` from the Astro build output.
const { worker: site } = JSON.parse(
  readFileSync(new URL('./engineering.config.json', import.meta.url), 'utf8'),
);
const limiter = site?.rateLimiter;
// Optional: one database, named in engineering.config.json. Each site's own
// code decides whether it only reads it or also writes to it.
const database = site?.database;
// Optional: another Worker of the same owner that may be told about new messages.
const alerts = site?.alerts;
const plannerAi = site?.plannerAi;
if (
  !/^[a-z][a-z0-9-]*$/.test(site?.name) ||
  !Array.isArray(site.domains) ||
  !site.domains.length ||
  !site.domains.every((domain: unknown) =>
    /^[a-z0-9.-]+\.[a-z]{2,}$/.test(String(domain)),
  ) ||
  !/^[A-Z][A-Z0-9_]*_RATE_LIMITER$/.test(limiter?.binding) ||
  !/^\d+$/.test(limiter.namespace) ||
  !Number.isInteger(limiter.limit) ||
  !Number.isInteger(limiter.period) ||
  (alerts &&
    (!/^[A-Z][A-Z0-9_]*$/.test(alerts.binding) ||
      !/^[a-z][a-z0-9-]*$/.test(alerts.worker) ||
      !/^[A-Z][A-Za-z0-9]*$/.test(alerts.entrypoint))) ||
  (plannerAi !== undefined && typeof plannerAi?.enabled !== 'boolean') ||
  (database &&
    (!/^[A-Z][A-Z0-9_]*$/.test(database.binding) ||
      !/^[a-z][a-z0-9-]*$/.test(database.name) ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(database.id)))
)
  throw Error('Invalid Worker configuration in engineering.config.json');

export default defineConfig({
  worker: {
    name: site.name,
    compatibilityDate: '2025-10-08',
    compatibilityFlags: ['nodejs_compat', 'disable_nodejs_process_v2'],
    entrypoint: './src/worker.ts',
    observability: { enabled: true },
    domains: site.domains,
    triggers: [
      triggers.scheduled({ schedule: '0 10 * * *' }),
      triggers.scheduled({ schedule: '0 11 * * *' }),
    ],
    env: {
      TURNSTILE_HOSTNAMES: bindings.text(site.domains.join(',')),
      [limiter.binding]: bindings.rateLimit({
        namespace: limiter.namespace,
        simple: { limit: limiter.limit, period: limiter.period },
      }),
      ASSETS: bindings.assets(),
      ...(plannerAi && {
        PLANNER_AI: bindings.ai({ dev: { remote: false } }),
        AI_ENABLED: bindings.text(
          plannerAi.enabled === true ? 'true' : 'false',
        ),
      }),
      ...(database && {
        [database.binding]: bindings.d1({
          name: database.name,
          id: database.id,
        }),
      }),
      ...(alerts && {
        [alerts.binding]: bindings.worker({
          worker: alerts.worker,
          exportName: alerts.entrypoint,
        }),
      }),
    },
  },
});
