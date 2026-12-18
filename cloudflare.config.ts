import { readFileSync } from 'node:fs';
import { bindings, defineConfig, triggers } from 'cf/config';

// Shared Worker definition. Site identity, domains and the form rate limiter come
// from engineering.config.json; secrets stay in Cloudflare, never in this file.
// Deployed with `cf deploy --prebuilt` from the Astro build output.
const { worker: site } = JSON.parse(
  readFileSync(new URL('./engineering.config.json', import.meta.url), 'utf8'),
);
const limiter = site?.rateLimiter;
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
  !Number.isInteger(limiter.period)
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
    },
  },
});
