export type LevelId = 'newbie' | 'casual' | 'twoYear' | 'veteran' | 'dieHard';

export type GameMode = 'pixel' | 'pixelate' | 'clues' | 'wordle';

export type GameTarget = 'anime' | 'character';

export type PlayStyle = 'solo' | 'daily' | 'endless' | 'random1v1' | 'friend1v1' | 'team';

export interface PlayerStats {
  gamesPlayed: number;
  roundsPlayed: number;
  roundsWon: number;
  dist100: number;
  dist50: number;
  dist10: number;
  distMiss: number;
  dieHardWins: number;
  wordleWins: number;
  dailyCompletedDates: string[];
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

export interface FriendEntry {
  code: string;
  name: string;
  online?: boolean;
}

export interface RoomPlayer {
  playerId: string;
  name: string;
  team: 'red' | 'blue';
  score: number;
  roundIndex: number;
  finished: boolean;
  isBot?: boolean;
}

export interface RoomState {
  code: string;
  kind: '1v1' | 'team';
  hostId: string;
  target: GameTarget;
  mode: GameMode;
  levelId: LevelId;
  seedBase: number;
  roundIds: number[];
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
}

export interface InviteItem {
  id: string;
  fromId: string;
  fromName: string;
  roomCode: string;
  kind: '1v1' | 'team';
}

export type BgThemeId = 'liquid' | 'grid' | 'cream' | 'berry';

export const BG_THEMES: Array<{ id: BgThemeId; label: string; swatch: string }> = [
  { id: 'liquid', label: 'Coolors Wave', swatch: '#4890AD' },
  { id: 'grid', label: 'Crimson Cyber', swatch: '#E63946' },
  { id: 'cream', label: 'Sakura Sky', swatch: '#FF4D8D' },
  { id: 'berry', label: 'Synthwave', swatch: '#FF007F' },
];

export interface AnimeEntry {
  id: number;
  level: LevelId;
  titleEnglish: string;
  titleRomaji: string;
  synonyms: string[];
  year: number | null;
  genres: string[];
  accentColor: string;
  imagePath: string;
  imagePaths?: string[];
}

export interface LevelConfig {
  id: LevelId;
  name: string;
  subtitle: string;
  description: string;
  badge: string;
  color: string;
  accent: string;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 'newbie',
    name: 'Newbie',
    subtitle: 'Easy & Popular',
    description: 'Iconic mainstream hits everyone knows and loves.',
    badge: 'LVL 1',
    color: '#4890AD',
    accent: '#356E85',
  },
  {
    id: 'casual',
    name: 'Casual',
    subtitle: 'Popular Classics',
    description: 'Beloved modern hits and must-watch series.',
    badge: 'LVL 2',
    color: '#4890AD',
    accent: '#356E85',
  },
  {
    id: 'twoYear',
    name: '2-Year Fan',
    subtitle: 'A Bit Niche',
    description: 'Acclaimed cult classics and seasoned fan favorites.',
    badge: 'LVL 3',
    color: '#4890AD',
    accent: '#356E85',
  },
  {
    id: 'veteran',
    name: 'Veteran',
    subtitle: 'Cult & Niche',
    description: 'Stylish, cerebral, and offbeat anime gems.',
    badge: 'LVL 4',
    color: '#4890AD',
    accent: '#356E85',
  },
  {
    id: 'dieHard',
    name: 'Die-Hard',
    subtitle: 'Deep Niche',
    description: 'Avant-garde masterpieces & true connoisseur territory.',
    badge: 'LVL 5',
    color: '#4890AD',
    accent: '#356E85',
  },
];

export const ATTEMPT_POINTS: Record<1 | 2 | 3, number> = {
  1: 100,
  2: 50,
  3: 10,
};

export const ROUNDS_PER_GAME = 7;

export interface RoundResult {
  anime: AnimeEntry;
  attemptWon: 1 | 2 | 3 | null;
  points: number;
  guesses: string[];
}
