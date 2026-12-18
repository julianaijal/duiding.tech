export function parseAttributes(tag) {
  const attributes = {};
  for (const match of tag.matchAll(/([A-Za-z0-9_:-]+)="([^"]*)"/g)) {
    attributes[match[1]] = match[2];
  }
  return attributes;
}

export function parsePage(xml) {
  if (!/<feed[\s>]/i.test(xml)) {
    throw new Error("Feed is not an Atom feed (missing <feed> root)");
  }

  const entryBlocks = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(
    (match) => match[1],
  );

  const entries = entryBlocks.map((block) => {
    const text = (tag) =>
      block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? "";
    if (!text("id") || !text("updated")) {
      throw new Error("Atom entry is missing <id> or <updated>");
    }
    const content = block.match(/<content\b[^>]*>([\s\S]*?)<\/content>/)?.[1] ?? "";
    const enclosure = block.match(
      /<link\b[^>]*\brel="enclosure"[^>]*\bhref="([^"]*)"/,
    )?.[1];
    const sourceUpdated = content.match(/\bijgewerkt="([^"]*)"/)?.[1] ?? "";
    const entityId = content.match(/\bid="([^"]*)"/)?.[1] ?? text("id");
    const category = block.match(/\bcategory\b[^>]*\bterm="([^"]*)"/)?.[1] ?? "";

    return {
      id: text("id"),
      entityId,
      updated: text("updated"),
      sourceUpdated,
      category,
      deleted: /verwijderd="(?:true|1)"/i.test(content),
      soort: content.match(/<(?:[\w-]+:)?soort>([^<]*)</)?.[1] ?? "",
      status: content.match(/<(?:[\w-]+:)?status>([^<]*)</)?.[1] ?? "",
      enclosure,
      raw: block,
    };
  });

  const rootEnd = xml.indexOf("<entry>");
  const rootXml = rootEnd === -1 ? xml : xml.slice(0, rootEnd);
  const rootLinks = [...rootXml.matchAll(/<link\b([^>]*)>/g)].map((match) => ({
    ...parseAttributes(match[1]),
  }));

  return {
    entries,
    next: rootLinks.find((link) => link.rel === "next")?.href ?? null,
    resume: rootLinks.find((link) => link.rel === "resume")?.href ?? null,
  };
}

export async function fetchPage(url) {
  const timeoutMs = Number(process.env.SYNC_FEED_TIMEOUT_MS || 30_000);
  const attempts = Number(process.env.SYNC_FEED_RETRIES || 3);
  let lastError;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { accept: "application/xml" },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.ok) return response.text();

      lastError = new Error(
        `GET ${url} failed: ${response.status} ${response.statusText}`,
      );
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      lastError = error;
    }

    await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
  }

  throw lastError;
}

export async function collectFeed({ startUrl, maxPages, maxEntries }) {
  const pages = [];
  const entries = [];
  const visited = new Set();
  let url = startUrl;
  let next = null;
  let resume = null;
  let complete = false;

  while (pages.length < maxPages && entries.length < maxEntries) {
    if (visited.has(url)) {
      next = url.href;
      break;
    }
    visited.add(url.href);

    const xml = await fetchPage(url);
    const page = parsePage(xml);
    pages.push({
      url: url.href,
      entries: page.entries.length,
      firstUpdated: page.entries[0]?.updated ?? null,
      lastUpdated: page.entries.at(-1)?.updated ?? null,
    });
    entries.push(...page.entries);
    next = page.next;
    resume = page.resume;

    if (!page.next && !page.resume) {
      complete = true;
      break;
    }

    url = new URL(page.next ?? page.resume);
  }

  return { pages, entries, next, resume, complete };
}