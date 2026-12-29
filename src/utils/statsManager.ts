import { Achievement, GameMode, LevelId, PlayerStats } from '../types';

const STATS_KEY = 'pixel_anime_stats_v1';

const DEFAULT_STATS: PlayerStats = {
  gamesPlayed: 0,
  roundsPlayed: 0,
  roundsWon: 0,
  dist100: 0,
  dist50: 0,
  dist10: 0,
  distMiss: 0,
  dieHardWins: 0,
  wordleWins: 0,
  dailyCompletedDates: [],
};

export function loadPlayerStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      return { ...DEFAULT_STATS, ...(JSON.parse(raw) as Partial<PlayerStats>) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_STATS };
}

export function savePlayerStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function recordRoundStat(
  prev: PlayerStats,
  pts: number,
  levelId: LevelId,
  mode: GameMode
): PlayerStats {
  const won = pts > 0;
  const next: PlayerStats = {
    ...prev,
    roundsPlayed: prev.roundsPlayed + 1,
    roundsWon: prev.roundsWon + (won ? 1 : 0),
    dist100: prev.dist100 + (pts === 100 ? 1 : 0),
    dist50: prev.dist50 + (pts === 50 || pts === 75 || pts === 80 ? 1 : 0),
    dist10: prev.dist10 + (won && pts < 50 ? 1 : 0),
    distMiss: prev.distMiss + (!won ? 1 : 0),
    dieHardWins: prev.dieHardWins + (won && levelId === 'dieHard' ? 1 : 0),
    wordleWins: prev.wordleWins + (won && mode === 'wordle' ? 1 : 0),
  };
  savePlayerStats(next);
  return next;
}

export function getAchievements(stats: PlayerStats, bestStreak: number): Achievement[] {
  return [
    {
      id: 'sniper',
      title: '1-Pixel Sniper',
      desc: 'Score 100 pts on a round (first attempt)',
      unlocked: stats.dist100 >= 1,
    },
    {
      id: 'streak5',
      title: 'Super Saiyan Streak',
      desc: 'Reach a win streak of 5 or more',
      unlocked: bestStreak >= 5,
    },
    {
      id: 'wordle_pro',
      title: 'Title Decoder',
      desc: 'Win 3 rounds in Anime Wordle mode',
      unlocked: stats.wordleWins >= 3,
    },
    {
      id: 'diehard',
      title: 'Die-Hard Otaku',
      desc: 'Win 5 rounds on Die-Hard difficulty',
      unlocked: stats.dieHardWins >= 5,
    },
    {
      id: 'daily',
      title: 'Daily Challenger',
      desc: 'Complete a Daily Challenge',
      unlocked: stats.dailyCompletedDates.length >= 1,
    },
    {
      id: 'veteran25',
      title: 'Anime Encyclopedia',
      desc: 'Win 25 total rounds across any mode',
      unlocked: stats.roundsWon >= 25,
    },
  ];
}
