// Local receiver for scripts/crawl.browser.js. Merges posted titles into data/titles.json.
// Run: node scripts/collect-server.mjs
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const FILE = new URL('../data/titles.json', import.meta.url);
mkdirSync(new URL('../data/', import.meta.url), { recursive: true });

const byId = new Map(existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')).map(t => [t.id, t]) : []);

const cors = {
  'access-control-allow-origin': 'https://www.netflix.com',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-private-network': 'true', // Chrome Private Network Access preflight
};

createServer((req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (req.method === 'GET') {
    // existing ids + their similars, so the crawler can resume where it left off
    // genres(한국어 장르 이름)는 crawl-genres.browser.js 가 장르별 개수를 셀 때 쓴다
    const seen = [...byId.values()].map(t => ({ id: t.id, similar_ids: t.similar_ids, genres: t.genres.map(g => g.name_ko ?? "") }));
    return res.writeHead(200, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify(seen));
  }
  let body = '';
  req.on('data', c => (body += c));
  req.on('end', () => {
    try {
      for (const t of JSON.parse(body)) if (Number.isInteger(t?.id)) byId.set(t.id, t);
      // ponytail: rewrites the whole file per batch, fine for a few thousand titles
      writeFileSync(FILE, JSON.stringify([...byId.values()], null, 2));
      console.log(`saved ${byId.size} titles`);
      res.writeHead(200, cors).end(String(byId.size));
    } catch (e) {
      res.writeHead(400, cors).end(String(e));
    }
  });
}).listen(4949, '127.0.0.1', () => console.log(`listening on :4949, ${byId.size} titles loaded`));
