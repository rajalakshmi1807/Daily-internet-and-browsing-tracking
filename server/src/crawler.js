import * as cheerio from 'cheerio';

const IGNORED_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp|svg|ico|pdf|zip|tar|gz|mp4|mp3|css|js|json|xml|woff2?)$/i;
const USER_AGENT = 'LocalSeekBot/1.0 (+custom-search-engine)';

function normalizeUrl(rawUrl, baseUrl) {
  try {
    const parsed = baseUrl ? new URL(rawUrl, baseUrl) : new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    parsed.hash = '';
    if (IGNORED_EXTENSIONS.test(parsed.pathname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Crawl starting from seedUrl using breadth-first traversal.
 */
export async function crawlWebsite(
  seedUrl,
  { maxPages = 10, maxDepth = 1, sameDomainOnly = true } = {}
) {
  const startUrl = normalizeUrl(seedUrl);
  if (!startUrl) {
    throw new Error('Please provide a valid http:// or https:// URL.');
  }

  const boundedMaxPages = Math.min(Math.max(1, Number(maxPages) || 10), 50);
  const boundedMaxDepth = Math.min(Math.max(0, Number(maxDepth) ?? 1), 3);
  const seedHost = new URL(startUrl).hostname;

  const queue = [{ url: startUrl, depth: 0 }];
  const visited = new Set([startUrl]);
  const crawledDocs = [];
  const errors = [];

  while (queue.length > 0 && crawledDocs.length < boundedMaxPages) {
    const { url, depth } = queue.shift();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'follow',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/html')) {
        errors.push({ url, reason: `Skipped (${response.status} ${contentType.split(';')[0]})` });
        continue;
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      // Strip non-content elements before extracting readable body text.
      $('script, style, noscript, iframe, svg').remove();

      const title = $('title').first().text().trim() || url;
      const description =
        $('meta[name="description"]').attr('content')?.trim() ||
        $('meta[property="og:description"]').attr('content')?.trim() ||
        '';
      const h1 = $('h1').first().text().trim();
      const bodyText = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 25000);

      const finalUrl = response.url || url;
      const domain = new URL(finalUrl).hostname;

      crawledDocs.push({
        url: finalUrl,
        domain,
        title,
        description,
        h1,
        text: bodyText,
        crawledAt: new Date().toISOString(),
      });

      if (depth < boundedMaxDepth) {
        $('a[href]').each((_, el) => {
          const href = $(el).attr('href');
          const nextUrl = normalizeUrl(href, finalUrl);
          if (!nextUrl || visited.has(nextUrl)) return;

          if (sameDomainOnly && new URL(nextUrl).hostname !== seedHost) {
            return;
          }

          visited.add(nextUrl);
          queue.push({ url: nextUrl, depth: depth + 1 });
        });
      }
    } catch (err) {
      errors.push({
        url,
        reason: err.name === 'AbortError' ? 'Request timed out' : err.message,
      });
    }
  }

  return {
    seedUrl: startUrl,
    crawledCount: crawledDocs.length,
    errorCount: errors.length,
    errors: errors.slice(0, 10),
    docs: crawledDocs,
  };
}
