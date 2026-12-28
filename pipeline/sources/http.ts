import robotsParser from 'robots-parser';

type Robot = ReturnType<typeof robotsParser>;

const userAgent = 'feed-collector/1.0';
const timeoutMs = 30_000;
const attempts = 2;
const retryDelayMs = 2_000;

export class FetchError extends Error {}

async function request(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': userAgent, Accept: 'application/rss+xml, application/atom+xml, application/xml, application/json, text/html;q=0.9, */*;q=0.5' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const isTemporary = response.status === 429 || response.status >= 500;
      if (!isTemporary || attempt === attempts) return response;
    } catch (cause) {
      if (attempt === attempts) throw new FetchError(`No response from ${new URL(url).host}`, { cause });
    }
    await Bun.sleep(retryDelayMs);
  }
}

const robots = new Map<string, Promise<Robot>>();

async function loadRobots(origin: string): Promise<Robot> {
  const url = `${origin}/robots.txt`;
  const response = await request(url);
  if (response.ok) return robotsParser(url, await response.text());
  const rules = response.status >= 500 ? 'User-agent: *\nDisallow: /' : '';
  return robotsParser(url, rules);
}

async function isAllowed(url: string): Promise<boolean> {
  const { origin } = new URL(url);
  if (!robots.has(origin)) robots.set(origin, loadRobots(origin));
  return (await robots.get(origin)!).isAllowed(url, userAgent) ?? true;
}

export async function fetchAllowed(url: string, { ignoreRobots = false } = {}): Promise<Response> {
  if (!ignoreRobots && !(await isAllowed(url))) throw new FetchError('Disallowed by robots.txt');
  const response = await request(url);
  if (!response.ok) throw new FetchError(`HTTP ${response.status}`);
  return response;
}

export const fetchText = async (url: string, options?: { ignoreRobots?: boolean }): Promise<string> =>
  (await fetchAllowed(url, options)).text();
