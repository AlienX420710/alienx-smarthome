const HOOK =
  /^https:\/\/api\.cloudflare\.com\/client\/v4\/workers\/builds\/deploy_hooks\/[A-Za-z0-9_-]+$/;
// The push build waits twelve minutes for approval. Past this age it has given up,
// or soon will; a second build of the same approved revision changes nothing.
export const BUILD_STILL_WAITING_MS = 10 * 60 * 1000;

/**
 * Asks Cloudflare to build an approved revision whose push build stopped waiting.
 * It approves nothing: the new build runs the same release gate. The hook address
 * is a credential, so no message or error may contain it.
 */
export async function startReleaseBuild({
  hook,
  pushedAt,
  now = Date.now(),
  fetchImpl = fetch,
}) {
  if (!hook?.trim()) return 'No deploy hook is configured; no build started';
  if (!HOOK.test(hook.trim())) throw Error('The deploy hook is not valid');
  if (!Number.isFinite(pushedAt)) throw Error('The push time is not known');
  if (now - pushedAt < BUILD_STILL_WAITING_MS)
    return 'The push build is still waiting and will release this revision';
  let response;
  let body;
  try {
    response = await fetchImpl(hook.trim(), {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    body = response.ok ? await response.json() : null;
  } catch {
    throw Error('The deploy hook request failed; details suppressed');
  }
  if (!response.ok)
    throw Error(`The deploy hook failed: HTTP ${response.status}`);
  if (!body?.success || !body.result?.build_uuid)
    throw Error('The deploy hook did not confirm a build');
  if (body.result.branch && body.result.branch !== 'main')
    throw Error('The deploy hook builds a branch other than main');
  return body.result.already_exists
    ? 'A build of main was already queued'
    : 'Started a new build of main';
}
