import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT, 'public', 'anime-scenes');
const DATA_PATH = path.join(ROOT, 'src', 'data', 'animeData.json');

const PAGE_QUERY = `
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
      popularity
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

async function downloadBuffer(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 3500) throw new Error('Too small');
  return buf;
}

async function fetchPage(page) {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: PAGE_QUERY, variables: { page, perPage: 50 } }),
  });
  if (!res.ok) throw new Error(`AniList Page ${page} error ${res.status}`);
  const json = await res.json();
  return json.data.Page.media;
}

function assignLevel(idx) {
  if (idx < 35) return 'newbie';
  if (idx < 70) return 'casual';
  if (idx < 105) return 'twoYear';
  if (idx < 140) return 'veteran';
  return 'dieHard';
}

async function main() {
  await fs.mkdir(SCENES_DIR, { recursive: true });

  // Fetch pages 1..6 (300 top anime) in 6 fast calls to get 175+ unique titles with scene stills/banners
  const allMedia = [];
  for (let p = 1; p <= 6; p++) {
    const items = await fetchPage(p);
    allMedia.push(...items);
    console.log(`Fetched page ${p} (${items.length} entries)`);
  }

  // Deduplicate and keep entries with episode thumbnails or bannerImage
  const seen = new Set();
  const candidates = [];
  for (const m of allMedia) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    const eps = (m.streamingEpisodes || []).filter((e) => e.thumbnail);
    if (eps.length === 0 && !m.bannerImage) continue;
    candidates.push({ media: m, eps });
  }

  console.log(`Valid scene candidates: ${candidates.length}`);

  // Cap at 180 anime (36 per level across 5 levels)
  const selected = candidates.slice(0, 180);
  const results = [];

  // Download images in concurrent batches of 15
  const BATCH = 15;
  for (let i = 0; i < selected.length; i += BATCH) {
    const slice = selected.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async ({ media, eps }, offset) => {
        const globalIdx = i + offset;
        const filename = `${media.id}.jpg`;
        const dest = path.join(SCENES_DIR, filename);

        // Reuse already-downloaded scene if it exists
        let hasFile = false;
        try {
          const stat = await fs.stat(dest);
          if (stat.size > 3500) hasFile = true;
        } catch {
          // not cached yet
        }

        if (!hasFile) {
          const urls = [];
          if (eps.length > 0) {
            // Pick a recognizable early/mid episode frame
            const epIdx = Math.min(2, eps.length - 1);
            urls.push(eps[epIdx].thumbnail);
            if (epIdx !== 0) urls.push(eps[0].thumbnail);
          }
          if (media.bannerImage) urls.push(media.bannerImage);

          let downloaded = false;
          for (const url of urls) {
            try {
              const buf = await downloadBuffer(url);
              await fs.writeFile(dest, buf);
              downloaded = true;
              break;
            } catch {
              // try fallback
            }
          }
          if (!downloaded) return;
        }

        results.push({
          id: media.id,
          level: assignLevel(globalIdx),
          titleEnglish: media.title.english || media.title.romaji,
          titleRomaji: media.title.romaji,
          synonyms: (media.synonyms || [])
            .filter((s) => s && s.length <= 60 && /^[a-zA-Z0-9\s:;'"!?.,\-&/()]+$/.test(s))
            .slice(0, 5),
          year: media.seasonYear || null,
          genres: (media.genres || []).slice(0, 3),
          accentColor: media.coverImage?.color || '#FF2E63',
          imagePath: `/anime-scenes/${filename}`,
          _rank: globalIdx,
        });
      })
    );
    console.log(`Processed ${Math.min(i + BATCH, selected.length)}/${selected.length}`);
  }

  results.sort((a, b) => a._rank - b._rank);
  const cleaned = results.map(({ _rank, ...rest }) => rest);

  await fs.writeFile(DATA_PATH, JSON.stringify(cleaned, null, 2));
  const counts = cleaned.reduce((acc, r) => {
    acc[r.level] = (acc[r.level] || 0) + 1;
    return acc;
  }, {});
  console.log(`Saved ${cleaned.length} anime entries! Counts by level:`, counts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
