import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT, 'public', 'anime-scenes');
const ANIME_DATA_PATH = path.join(ROOT, 'src', 'data', 'animeData.json');

const ANIME_PAGE_QUERY = `
query ($page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    pageInfo {
      hasNextPage
    }
    media(type: ANIME, sort: POPULARITY_DESC, isAdult: false, format_in: [TV, MOVIE, OVA, ONA]) {
      id
      title {
        romaji
        english
      }
      synonyms
      seasonYear
      genres
      bannerImage
      streamingEpisodes {
        thumbnail
      }
      coverImage {
        color
      }
    }
  }
}
`;

const SEASON_PATTERNS = [
  /\bseason\s*\d+/i,
  /\b\d+(st|nd|rd|th)\s+season\b/i,
  /\bpart\s*\d+/i,
  /\bcour\s*\d+/i,
  /\bfinal\s+season\b/i,
  /\bshippuden\b/i,
  /\bbrotherhood\b/i,
  /:\s*(entertainment district|swordsmith village|hashira training|mugen train|shibuya incident|hidden inventory|thousand-year blood war|the final chapters)/i,
  /\b(II|III|IV|V)\b$/,
];

function isSequelOrSeason(title) {
  if (!title) return false;
  return SEASON_PATTERNS.some((re) => re.test(title));
}

function franchiseKey(title) {
  return (title || '')
    .toLowerCase()
    .replace(/[:\-–—!?.()'"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 3)
    .join(' ');
}

function assignLevel(idx, total) {
  const pct = idx / total;
  if (pct < 0.2) return 'newbie';
  if (pct < 0.4) return 'casual';
  if (pct < 0.6) return 'twoYear';
  if (pct < 0.8) return 'veteran';
  return 'dieHard';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gql(query, variables) {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 429) {
    const wait = Number(res.headers.get('retry-after')) || 20;
    console.log(`  Rate-limited (429), waiting ${wait}s...`);
    await sleep(wait * 1000);
    return gql(query, variables);
  }
  if (!res.ok) throw new Error(`AniList error ${res.status}`);
  return (await res.json()).data;
}

function pickMultipleScenes(media, hasLocal) {
  const urls = [];
  if (hasLocal) {
    urls.push(`/anime-scenes/${media.id}.jpg`);
  }

  const eps = (media.streamingEpisodes || [])
    .map((e) => e.thumbnail)
    .filter(Boolean);

  if (eps.length > 0) {
    // Spread picks across the series (start, 20%, 40%, 60%, 80%, end)
    const indices = new Set([
      0,
      Math.floor(eps.length * 0.2),
      Math.floor(eps.length * 0.4),
      Math.floor(eps.length * 0.6),
      Math.floor(eps.length * 0.8),
      eps.length - 1,
    ]);
    for (const idx of indices) {
      if (eps[idx] && !urls.includes(eps[idx])) {
        urls.push(eps[idx]);
      }
    }
  }

  if (media.bannerImage && !urls.includes(media.bannerImage)) {
    urls.push(media.bannerImage);
  }

  return urls.slice(0, 6);
}

async function main() {
  let localFiles = new Set();
  try {
    const files = await fs.readdir(SCENES_DIR);
    localFiles = new Set(files);
  } catch {
    // no local cache dir
  }

  const seenIds = new Set();
  const seenFranchises = new Set();
  const collected = [];

  let page = 1;
  let hasNext = true;

  while (hasNext && collected.length < 1050 && page <= 45) {
    const data = await gql(ANIME_PAGE_QUERY, { page, perPage: 50 });
    const list = data.Page.media || [];
    hasNext = Boolean(data.Page.pageInfo?.hasNextPage);

    for (const m of list) {
      if (seenIds.has(m.id)) continue;
      seenIds.add(m.id);

      const eng = m.title.english || m.title.romaji;
      const rom = m.title.romaji || eng;
      if (isSequelOrSeason(eng) || isSequelOrSeason(rom)) continue;

      const fKey = franchiseKey(rom);
      const eKey = franchiseKey(eng);
      if (seenFranchises.has(fKey) || seenFranchises.has(eKey)) continue;

      const hasLocal = localFiles.has(`${m.id}.jpg`);
      const imagePaths = pickMultipleScenes(m, hasLocal);
      if (imagePaths.length === 0) continue;

      seenFranchises.add(fKey);
      seenFranchises.add(eKey);
      collected.push({ media: m, imagePaths });
    }

    console.log(`Page ${page}: total unique anime with scenes = ${collected.length}`);
    page++;
    await sleep(750);
  }

  const total = collected.length;
  const output = collected.map(({ media, imagePaths }, idx) => ({
    id: media.id,
    level: assignLevel(idx, total),
    titleEnglish: media.title.english || media.title.romaji,
    titleRomaji: media.title.romaji,
    synonyms: (media.synonyms || [])
      .filter((s) => s && s.length <= 60 && /^[a-zA-Z0-9\s:;'"!?.,\-&/()]+$/.test(s))
      .slice(0, 5),
    year: media.seasonYear || null,
    genres: (media.genres || []).slice(0, 3),
    accentColor: media.coverImage?.color || '#F2545B',
    imagePath: imagePaths[0],
    imagePaths,
  }));

  await fs.writeFile(ANIME_DATA_PATH, JSON.stringify(output, null, 2));

  const multiCount = output.filter((a) => a.imagePaths.length > 1).length;
  const totalImages = output.reduce((sum, a) => sum + a.imagePaths.length, 0);
  const byLevel = output.reduce((acc, a) => {
    acc[a.level] = (acc[a.level] || 0) + 1;
    return acc;
  }, {});

  console.log(`\nSaved ${output.length} anime entries (${totalImages} total scene pictures, ${multiCount} anime with multiple pictures)!`);
  console.log('Counts by level:', byLevel);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
