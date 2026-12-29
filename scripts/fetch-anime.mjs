import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const IMAGES_DIR = path.join(ROOT, 'public', 'anime-images');
const DATA_PATH = path.join(ROOT, 'src', 'data', 'animeData.json');

const CURATED = {
  newbie: [
    'Naruto',
    'Shingeki no Kyojin',
    'Kimetsu no Yaiba',
    'ONE PIECE',
    'DEATH NOTE',
    'Jujutsu Kaisen',
    'Boku no Hero Academia',
    'Sen to Chihiro no Kamikakushi',
    'Dragon Ball Z',
    'Hagane no Renkinjutsushi: FULLMETAL ALCHEMIST',
  ],
  casual: [
    'HUNTER×HUNTER (2011)',
    'Tokyo Ghoul',
    'Sword Art Online',
    'Chainsaw Man',
    'SPY×FAMILY',
    'One Punch Man',
    'Haikyuu!!',
    'Kimi no Na wa.',
    'Cowboy Bebop',
    'BLEACH',
  ],
  twoYear: [
    'Steins;Gate',
    'VINLAND SAGA',
    'Made in Abyss',
    'Mob Psycho 100',
    'MONSTER',
    'Odd Taxi',
    'Mushishi',
    '3-gatsu no Lion',
    'Ping Pong THE ANIMATION',
    'Yojouhan Shinwa Taikei',
  ],
  veteran: [
    'Baccano!',
    'Mousou Dairinin',
    'Samurai Champloo',
    'FLCL',
    'DEVILMAN crybaby',
    'Houseki no Kuni',
    'Sonny Boy',
    'PSYCHO-PASS',
    'Dororo',
    'Dorohedoro',
  ],
  dieHard: [
    'Kaiba',
    'TEXHNOLYZE',
    'serial experiments lain',
    { id: 2246 },
    'Ergo Proxy',
    'Mawaru Penguindrum',
    'Kyousougiga',
    'Saraiya Goyou',
    'Shouwa Genroku Rakugo Shinjuu',
    'Ginga Eiyuu Densetsu',
  ],
};

const QUERY_BY_SEARCH = `
query ($search: String) {
  Media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
    id
    title {
      romaji
      english
    }
    synonyms
    seasonYear
    genres
    coverImage {
      extraLarge
      color
    }
  }
}
`;

const QUERY_BY_ID = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    title {
      romaji
      english
    }
    synonyms
    seasonYear
    genres
    coverImage {
      extraLarge
      color
    }
  }
}
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchMedia(target, attempt = 1) {
  const isId = typeof target === 'object' && target !== null && 'id' in target;
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query: isId ? QUERY_BY_ID : QUERY_BY_SEARCH,
      variables: isId ? { id: target.id } : { search: target },
    }),
  });

  if (res.status === 429 && attempt <= 3) {
    const retryAfter = Number(res.headers.get('retry-after')) || 20;
    console.log(`  Rate-limited (429), waiting ${retryAfter}s...`);
    await sleep(retryAfter * 1000);
    return fetchMedia(target, attempt + 1);
  }

  if (!res.ok) {
    throw new Error(`AniList API error ${res.status} for "${JSON.stringify(target)}"`);
  }
  const json = await res.json();
  if (!json.data?.Media) {
    throw new Error(`No AniList match for "${JSON.stringify(target)}"`);
  }
  return json.data.Media;
}

async function downloadImage(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Image download failed ${res.status}: ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
}

async function main() {
  await fs.mkdir(IMAGES_DIR, { recursive: true });
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });

  const results = [];

  for (const [level, titles] of Object.entries(CURATED)) {
    console.log(`\nFetching level: ${level}`);
    for (const search of titles) {
      const media = await fetchMedia(search);
      const imageUrl = media.coverImage?.extraLarge;
      if (!imageUrl) {
        console.warn(`Skipping ${search}: no coverImage`);
        continue;
      }

      const ext = imageUrl.toLowerCase().includes('.png') ? 'png' : 'jpg';
      const filename = `${media.id}.${ext}`;
      const destPath = path.join(IMAGES_DIR, filename);

      await downloadImage(imageUrl, destPath);

      const entry = {
        id: media.id,
        level,
        titleEnglish: media.title.english || media.title.romaji,
        titleRomaji: media.title.romaji,
        synonyms: (media.synonyms || []).filter(
          (s) => s && s.length <= 60 && /^[a-zA-Z0-9\s:;'"!?.,\-&/()]+$/.test(s)
        ).slice(0, 5),
        year: media.seasonYear || null,
        genres: (media.genres || []).slice(0, 3),
        accentColor: media.coverImage.color || '#FF2E63',
        imagePath: `/anime-images/${filename}`,
      };

      results.push(entry);
      console.log(`  ✓ [${media.id}] ${entry.titleEnglish} (${entry.titleRomaji})`);
      await sleep(900);
    }
  }

  await fs.writeFile(DATA_PATH, JSON.stringify(results, null, 2));
  console.log(`\nSaved ${results.length} anime entries to ${DATA_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
