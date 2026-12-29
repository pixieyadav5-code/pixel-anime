import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCENES_DIR = path.join(ROOT, 'public', 'anime-scenes');
const DATA_PATH = path.join(ROOT, 'src', 'data', 'animeData.json');

const QUERY = `
query ($ids: [Int]) {
  Page(perPage: 50) {
    media(id_in: $ids, type: ANIME) {
      id
      bannerImage
      streamingEpisodes {
        title
        thumbnail
      }
      coverImage {
        extraLarge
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
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 4000) {
    throw new Error(`Image too small (${buf.length} bytes): ${url}`);
  }
  return buf;
}

async function main() {
  const data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
  const ids = data.map((d) => d.id);

  await fs.mkdir(SCENES_DIR, { recursive: true });

  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query: QUERY, variables: { ids } }),
  });

  if (!res.ok) {
    throw new Error(`AniList API error ${res.status}`);
  }

  const json = await res.json();
  const byId = Object.fromEntries(json.data.Page.media.map((m) => [m.id, m]));

  let epCount = 0;
  let bannerCount = 0;

  for (const entry of data) {
    const media = byId[entry.id];
    const eps = (media?.streamingEpisodes || []).filter((e) => e.thumbnail);

    // Pick an early iconic episode (e.g. Ep 1 or Ep 2) if available
    const candidateUrls = [];
    if (eps.length > 0) {
      candidateUrls.push({ url: eps[0].thumbnail, kind: 'episode' });
      if (eps.length > 1) candidateUrls.push({ url: eps[1].thumbnail, kind: 'episode' });
    }
    if (media?.bannerImage) {
      candidateUrls.push({ url: media.bannerImage, kind: 'banner' });
    }
    if (media?.coverImage?.extraLarge) {
      candidateUrls.push({ url: media.coverImage.extraLarge, kind: 'cover' });
    }

    let saved = false;
    for (const candidate of candidateUrls) {
      try {
        const buf = await downloadBuffer(candidate.url);
        const filename = `${entry.id}.jpg`;
        await fs.writeFile(path.join(SCENES_DIR, filename), buf);
        entry.imagePath = `/anime-scenes/${filename}`;
        if (candidate.kind === 'episode') epCount++;
        else if (candidate.kind === 'banner') bannerCount++;
        console.log(`✓ [${entry.id}] ${entry.titleEnglish} -> ${candidate.kind}`);
        saved = true;
        break;
      } catch (err) {
        // try next candidate
      }
    }

    if (!saved) {
      console.warn(`✗ Failed all candidates for ${entry.titleEnglish}`);
    }
  }

  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2));
  console.log(`\nDone! Episode stills: ${epCount}, Wide scene banners: ${bannerCount}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
