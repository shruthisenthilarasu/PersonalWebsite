// Vercel serverless function: a few U.S. headlines that aren't tech or business,
// from NPR's National feed. RSS has no CORS headers, so the Now page can't read it
// directly; this fetches it server-side and returns plain JSON.

const FEED = "https://feeds.npr.org/1003/rss.xml";
// Belt and braces: skip anything that's really a tech or business story.
const SKIP = /\b(ai|a\.i\.|tech|startup|stocks?|wall street|nasdaq|earnings|crypto|bitcoin|nvidia|openai|apple|google|amazon|meta|microsoft|tesla)\b/i;

const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&apos;|&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/<[^>]+>/g, "")
    .trim();

const tag = (item, name) => {
  const m = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : "";
};

export default async function handler(req, res) {
  try {
    const r = await fetch(FEED, { headers: { "User-Agent": "living-room-times/1.0" } });
    if (!r.ok) throw new Error(`NPR responded ${r.status}`);
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
      .map(([, it]) => ({ title: tag(it, "title"), url: tag(it, "link"), date: tag(it, "pubDate") }))
      .filter((i) => i.title && /^https:\/\/(www\.)?npr\.org\//.test(i.url) && !SKIP.test(i.title) && !/news brief/i.test(i.title))
      .slice(0, 4);

    res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=3600");
    res.status(200).json({ source: "NPR", items });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
