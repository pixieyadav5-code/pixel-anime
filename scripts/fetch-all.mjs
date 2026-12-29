import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT, 'public', 'anime-scenes');
const CHARS_DIR = path.join(ROOT, 'public', 'character-images');
const ANIME_DATA_PATH = path.join(ROOT, 'src', 'data', 'animeData.json');
const CHAR_DATA_PATH = path.join(ROOT, 'src', 'data', 'characterData.json');

const ANIME_PAGE_QUERY = `
query ($page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    media(type: ANIME, sort: POPULARITY_DESC, isAdult: false, format_in: [TV, MOVIE, OVA]) {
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

const CHAR_PAGE_QUERY = `
query ($page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    characters(sort: FAVOURITES_DESC) {
      id
      name {
        full
        native
        alternative
      }
      favourites
      image {
        large
      }
      media(type: ANIME, sort: POPULARITY_DESC, perPage: 1) {
        nodes {
          title {
            english
            romaji
          }
        }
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

async function downloadBuffer(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 3000) throw new Error('Too small');
  return buf;
}

async function gql(query, variables) {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 429) {
    const wait = Number(res.headers.get('retry-after')) || 15;
    console.log(`  Rate-limited (429), waiting ${wait}s...`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return gql(query, variables);
  }
  if (!res.ok) throw new Error(`AniList error ${res.status}`);
  return (await res.json()).data;
}

async function fetchUniqueAnime() {
  await fs.mkdir(SCENES_DIR, { recursive: true });
  const raw = [];
  for (let p = 1; p <= 8; p++) {
    const data = await gql(ANIME_PAGE_QUERY, { page: p, perPage: 50 });
    raw.push(...data.Page.media);
    console.log(`Anime page ${p}/8 fetched`);
  }

  const seenIds = new Set();
  const seenFranchises = new Set();
  const candidates = [];

  for (const m of raw) {
    if (seenIds.has(m.id)) continue;
    seenIds.add(m.id);

    const eng = m.title.english || m.title.romaji;
    const rom = m.title.romaji || eng;
    if (isSequelOrSeason(eng) || isSequelOrSeason(rom)) continue;

    const fKey = franchiseKey(rom);
    const eKey = franchiseKey(eng);
    if (seenFranchises.has(fKey) || seenFranchises.has(eKey)) continue;

    const eps = (m.streamingEpisodes || []).filter((e) => e.thumbnail);
    if (eps.length === 0 && !m.bannerImage) continue;

    seenFranchises.add(fKey);
    seenFranchises.add(eKey);
    candidates.push({ media: m, eps });
  }

  const selected = candidates.slice(0, 165);
  const results = [];
  const BATCH = 15;

  for (let i = 0; i < selected.length; i += BATCH) {
    const slice = selected.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async ({ media, eps }, offset) => {
        const idx = i + offset;
        const filename = `${media.id}.jpg`;
        const dest = path.join(SCENES_DIR, filename);

        let hasFile = false;
        try {
          const st = await fs.stat(dest);
          if (st.size > 3000) hasFile = true;
        } catch {
          // download needed
        }

        if (!hasFile) {
          const urls = [];
          if (eps.length > 0) {
            const epIdx = Math.min(2, eps.length - 1);
            urls.push(eps[epIdx].thumbnail);
            if (epIdx !== 0) urls.push(eps[0].thumbnail);
          }
          if (media.bannerImage) urls.push(media.bannerImage);

          let ok = false;
          for (const url of urls) {
            try {
              const buf = await downloadBuffer(url);
              await fs.writeFile(dest, buf);
              ok = true;
              break;
            } catch {
              // try next
            }
          }
          if (!ok) return;
        }

        results.push({
          id: media.id,
          level: assignLevel(idx, selected.length),
          titleEnglish: media.title.english || media.title.romaji,
          titleRomaji: media.title.romaji,
          synonyms: (media.synonyms || [])
            .filter((s) => s && s.length <= 60 && /^[a-zA-Z0-9\s:;'"!?.,\-&/()]+$/.test(s))
            .slice(0, 5),
          year: media.seasonYear || null,
          genres: (media.genres || []).slice(0, 3),
          accentColor: media.coverImage?.color || '#FF2E63',
          imagePath: `/anime-scenes/${filename}`,
          _rank: idx,
        });
      })
    );
  }

  results.sort((a, b) => a._rank - b._rank);
  const cleaned = results.map(({ _rank, ...rest }) => rest);
  await fs.writeFile(ANIME_DATA_PATH, JSON.stringify(cleaned, null, 2));
  console.log(`Saved ${cleaned.length} unique franchise anime (no seasons)!`);
}

async function fetchCharacters() {
  await fs.mkdir(CHARS_DIR, { recursive: true });
  const raw = [];
  for (let p = 1; p <= 4; p++) {
    const data = await gql(CHAR_PAGE_QUERY, { page: p, perPage: 50 });
    raw.push(...data.Page.characters);
    console.log(`Character page ${p}/4 fetched`);
  }

  const seen = new Set();
  const candidates = [];
  for (const c of raw) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    if (!c.image?.large || c.image.large.includes('default.jpg')) continue;
    const animeNode = c.media?.nodes?.[0];
    if (!animeNode) continue;
    candidates.push({ char: c, animeTitle: animeNode.title.english || animeNode.title.romaji });
  }

  const selected = candidates.slice(0, 165);
  const results = [];
  const BATCH = 15;

  for (let i = 0; i < selected.length; i += BATCH) {
    const slice = selected.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async ({ char, animeTitle }, offset) => {
        const idx = i + offset;
        const filename = `${char.id}.jpg`;
        const dest = path.join(CHARS_DIR, filename);

        let hasFile = false;
        try {
          const st = await fs.stat(dest);
          if (st.size > 3000) hasFile = true;
        } catch {
          // download needed
        }

        if (!hasFile) {
          try {
            const buf = await downloadBuffer(char.image.large);
            await fs.writeFile(dest, buf);
          } catch {
            return;
          }
        }

        results.push({
          id: char.id,
          level: assignLevel(idx, selected.length),
          titleEnglish: char.name.full,
          titleRomaji: animeTitle,
          synonyms: (char.name.alternative || [])
            .filter((s) => s && s.length <= 50 && /^[a-zA-Z0-9\s:;'"!?.,\-&/()]+$/.test(s))
            .slice(0, 4),
          year: null,
          genres: [animeTitle],
          accentColor: '#00E5FF',
          imagePath: `/character-images/${filename}`,
          _rank: idx,
        });
      })
    );
  }

  results.sort((a, b) => a._rank - b._rank);
  const cleaned = results.map(({ _rank, ...rest }) => rest);
  await fs.writeFile(CHAR_DATA_PATH, JSON.stringify(cleaned, null, 2));
  console.log(`Saved ${cleaned.length} anime characters!`);
}

async function main() {
  await fetchUniqueAnime();
  await fetchCharacters();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
