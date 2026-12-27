import { handle } from '@astrojs/cloudflare/handler';
import { dailyUpkeep } from './daily-upkeep';
import { sendDailyHealth } from './email-health';
export default {
  fetch: handle,
  async scheduled(
    controller: { scheduledTime: number },
    env: { RESEND_API_KEY?: string },
  ) {
    // A clean-up fault must not stop the health email, and must not stay hidden.
    const [upkeep] = await Promise.allSettled([dailyUpkeep(env)]);
    await sendDailyHealth(controller.scheduledTime, env);
    if (upkeep.status === 'rejected') throw Error('Daily upkeep failed');
  },
};
