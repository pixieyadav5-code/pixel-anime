import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  Palette,
  SkipForward,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  ATTEMPT_POINTS,
  AnimeEntry,
  BG_THEMES,
  BgThemeId,
  GameMode,
  GameTarget,
  LEVELS,
  LevelId,
  PlayStyle,
  PlayerStats,
  ROUNDS_PER_GAME,
  RoomState,
  RoundResult,
} from './types';
import { LevelSelect } from './components/LevelSelect';
import { PixelStage } from './components/PixelStage';
import { WORDLE_POINTS, WordleStage } from './components/WordleStage';
import {
  AUTHENTIC_WORDLE_POINTS,
  AuthenticWordleStage,
  normalizeWordleTitle,
} from './components/AuthenticWordleStage';
import { AnimeSearchInput } from './components/AnimeSearchInput';
import { SummaryScreen } from './components/SummaryScreen';
import { ActiveFx, ScreenEffects } from './components/ScreenEffects';
import { FriendsModal } from './components/FriendsModal';
import { LobbyModal } from './components/LobbyModal';
import { StatsModal } from './components/StatsModal';
import { soundFx } from './utils/soundFx';
import {
  createRoom,
  joinRoom,
  pollMatchmake,
  sendFriendInvite,
  sendProgress,
  startRoom,
} from './utils/multiplayerApi';
import { getDailyDateKey, hashString, seededShuffle } from './utils/dailySeed';
import {
  loadPlayerStats,
  recordRoundStat,
  savePlayerStats,
} from './utils/statsManager';
import { useMultiplayer } from './hooks/useMultiplayer';

const STORAGE_KEY = 'pixel_anime_best_scores_v4';
const THEME_STORAGE_KEY = 'pixel_anime_bg_theme_v2';
const STREAK_STORAGE_KEY = 'pixel_anime_streak_v1';

function loadStreaks(): { streak: number; bestStreak: number } {
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { streak?: number; bestStreak?: number };
      return {
        streak: Number(parsed.streak) || 0,
        bestStreak: Number(parsed.bestStreak) || 0,
      };
    }
  } catch {
    // ignore
  }
  return { streak: 0, bestStreak: 0 };
}

function loadTheme(): BgThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as BgThemeId | null;
    if (saved && BG_THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'liquid';
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadBestScores(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, number>;
  } catch {
    // ignore
  }
  return {};
}

export const App: React.FC = () => {
  const [allAnime, setAllAnime] = useState<AnimeEntry[]>([]);
  const [allCharacters, setAllCharacters] = useState<AnimeEntry[]>([]);
  const [dataReady, setDataReady] = useState(false);

  const [screen, setScreen] = useState<'levels' | 'playing' | 'summary'>('levels');
  const [playStyle, setPlayStyle] = useState<PlayStyle>('solo');
  const [target, setTarget] = useState<GameTarget>('anime');
  const [mode, setMode] = useState<GameMode>('pixelate');
  const [levelId, setLevelId] = useState<LevelId>('newbie');
  const [roundQueue, setRoundQueue] = useState<AnimeEntry[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [attempt, setAttempt] = useState<1 | 2 | 3>(1);
  const [roundStatus, setRoundStatus] = useState<'guessing' | 'won' | 'lost'>('guessing');
  const [guesses, setGuesses] = useState<string[]>([]);
  const [wordleGuesses, setWordleGuesses] = useState<AnimeEntry[]>([]);
  const [authWordleGuesses, setAuthWordleGuesses] = useState<string[]>([]);
  const [wrongIds, setWrongIds] = useState<number[]>([]);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [bestScores, setBestScores] = useState<Record<string, number>>(loadBestScores);
  const [streakState, setStreakState] = useState(loadStreaks);
  const [stats, setStats] = useState<PlayerStats>(loadPlayerStats);
  const [statsOpen, setStatsOpen] = useState(false);
  const [sceneOffset, setSceneOffset] = useState(0);
  const [shake, setShake] = useState(false);
  const [muted, setMuted] = useState(false);
  const [theme, setTheme] = useState<BgThemeId>(loadTheme);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [activeFx, setActiveFx] = useState<ActiveFx | null>(null);
  const [seedBase, setSeedBase] = useState(() => Math.floor(Math.random() * 10000));
  const [botScore, setBotScore] = useState(0);
  const [botRound, setBotRound] = useState(0);

  // Lazy-load datasets to keep main JS bundle fast & small
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      import('./data/animeData.json'),
      import('./data/characterData.json'),
    ]).then(([animeMod, charMod]) => {
      if (cancelled) return;
      setAllAnime(animeMod.default as AnimeEntry[]);
      setAllCharacters(charMod.default as AnimeEntry[]);
      setDataReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentLevel = useMemo(
    () => LEVELS.find((l) => l.id === levelId) || LEVELS[0],
    [levelId]
  );

  const activePool = target === 'character' ? allCharacters : allAnime;

  const launchGameFromRoom = useCallback(
    (r: RoomState) => {
      const pool = r.target === 'character' ? allCharacters : allAnime;
      const byId = new Map(pool.map((item) => [item.id, item]));
      const picked = r.roundIds.map((id) => byId.get(id)).filter(Boolean) as AnimeEntry[];
      setTarget(r.target);
      setMode(r.mode);
      setLevelId(r.levelId);
      setRoundQueue(picked.length > 0 ? picked : shuffle(pool).slice(0, ROUNDS_PER_GAME));
      setRoundIndex(0);
      setAttempt(1);
      setRoundStatus('guessing');
      setGuesses([]);
      setWordleGuesses([]);
      setAuthWordleGuesses([]);
      setWrongIds([]);
      setSceneOffset(0);
      setResults([]);
      setScore(0);
      setBotScore(0);
      setBotRound(0);
      setSeedBase(r.seedBase);
      setScreen('playing');
    },
    [allAnime, allCharacters]
  );

  const mp = useMultiplayer(screen, (r) => {
    mp.setLobbyKind(null);
    launchGameFromRoom(r);
  });

  const currentAnime = roundQueue[roundIndex];
  const currentSceneList = useMemo(() => {
    if (!currentAnime) return [];
    return currentAnime.imagePaths && currentAnime.imagePaths.length > 0
      ? currentAnime.imagePaths
      : [currentAnime.imagePath];
  }, [currentAnime]);

  const currentImagePath = useMemo(() => {
    if (!currentAnime || currentSceneList.length === 0) return '';
    const pickIdx = (seedBase + roundIndex * 31 + currentAnime.id + sceneOffset) % currentSceneList.length;
    return currentSceneList[pickIdx];
  }, [currentAnime, currentSceneList, seedBase, roundIndex, sceneOffset]);

  const hasMultipleScenes = currentSceneList.length > 1;
  const scoreKey = `${target}:${mode}:${levelId}`;

  // Preload next round's scene image in background
  useEffect(() => {
    if (screen !== 'playing') return;
    const nextAnime = roundQueue[roundIndex + 1];
    if (!nextAnime) return;
    const list =
      nextAnime.imagePaths && nextAnime.imagePaths.length > 0
        ? nextAnime.imagePaths
        : [nextAnime.imagePath];
    const nextPath = list[(seedBase + (roundIndex + 1) * 31 + nextAnime.id) % list.length];
    if (nextPath) {
      const preload = new Image();
      preload.crossOrigin = 'anonymous';
      preload.src = /^https?:\/\//i.test(nextPath)
        ? `/img-proxy?url=${encodeURIComponent(nextPath)}`
        : nextPath;
    }
  }, [screen, roundQueue, roundIndex, seedBase]);

  // Global keyboard shortcuts: Esc closes modals, Enter advances on reveal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        mp.setFriendsOpen(false);
        setStatsOpen(false);
        setThemeMenuOpen(false);
      } else if (e.key === 'Enter' && screen === 'playing' && roundStatus !== 'guessing') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          handleNextRound();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSelectTheme = (nextTheme: BgThemeId) => {
    soundFx.playClick();
    setTheme(nextTheme);
    setThemeMenuOpen(false);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore
    }
  };

  const triggerFx = useCallback((kind: ActiveFx['kind'], label: string) => {
    setActiveFx({ id: Date.now() + Math.random(), kind, label });
    setTimeout(() => setActiveFx(null), 820);
  }, []);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundFx.muted = next;
      if (!next) soundFx.playClick();
      return next;
    });
  };

  const buildPool = useCallback(
    (selectedLevel: LevelId) => {
      let pool = activePool.filter((a) => a.level === selectedLevel);
      if (mode === 'wordle') {
        const wordlePool = pool.filter((a) => {
          const len = normalizeWordleTitle(a.titleEnglish).length;
          return len >= 4 && len <= 9;
        });
        pool =
          wordlePool.length >= ROUNDS_PER_GAME
            ? wordlePool
            : activePool.filter((a) => {
                const len = normalizeWordleTitle(a.titleEnglish).length;
                return len >= 4 && len <= 9;
              });
      }
      return pool;
    },
    [activePool, mode]
  );

  const startLevel = useCallback(
    async (selectedLevel: LevelId) => {
      if (!dataReady) return;
      soundFx.playClick();
      const pool = buildPool(selectedLevel);

      if (playStyle === 'daily') {
        const dateKey = getDailyDateKey();
        const picked = seededShuffle(pool, `${dateKey}:${target}:${mode}:${selectedLevel}`).slice(
          0,
          ROUNDS_PER_GAME
        );
        mp.setRoom(null);
        setLevelId(selectedLevel);
        setRoundQueue(picked);
        setRoundIndex(0);
        setAttempt(1);
        setRoundStatus('guessing');
        setGuesses([]);
        setWordleGuesses([]);
        setAuthWordleGuesses([]);
        setWrongIds([]);
        setSceneOffset(0);
        setResults([]);
        setScore(0);
        setSeedBase(hashString(dateKey) % 10000);
        setScreen('playing');
        return;
      }

      if (playStyle === 'endless') {
        const picked = shuffle(pool);
        mp.setRoom(null);
        setLevelId(selectedLevel);
        setRoundQueue(picked);
        setRoundIndex(0);
        setAttempt(1);
        setRoundStatus('guessing');
        setGuesses([]);
        setWordleGuesses([]);
        setAuthWordleGuesses([]);
        setWrongIds([]);
        setSceneOffset(0);
        setResults([]);
        setScore(0);
        setLives(3);
        setSeedBase(Math.floor(Math.random() * 10000));
        setScreen('playing');
        return;
      }

      const picked = shuffle(pool).slice(0, ROUNDS_PER_GAME);
      const roundIds = picked.map((p) => p.id);

      if (playStyle === 'solo') {
        mp.setRoom(null);
        setLevelId(selectedLevel);
        setRoundQueue(picked);
        setRoundIndex(0);
        setAttempt(1);
        setRoundStatus('guessing');
        setGuesses([]);
        setWordleGuesses([]);
        setAuthWordleGuesses([]);
        setWrongIds([]);
        setSceneOffset(0);
        setResults([]);
        setScore(0);
        setSeedBase(Math.floor(Math.random() * 10000));
        setScreen('playing');
        return;
      }

      if (playStyle === 'random1v1') {
        mp.setLobbyError('');
        mp.setRoom(null);
        mp.setLobbyKind('random1v1');
        const poll = async () => {
          const res = await pollMatchmake({
            profile: mp.profile,
            target,
            mode,
            levelId: selectedLevel,
            roundIds,
          });
          if (res.matched && res.room) {
            if (mp.matchmakeTimerRef.current) {
              window.clearInterval(mp.matchmakeTimerRef.current);
              mp.matchmakeTimerRef.current = null;
            }
            mp.setRoom(res.room);
            mp.setLobbyKind(null);
            launchGameFromRoom(res.room);
          }
        };
        void poll();
        mp.matchmakeTimerRef.current = window.setInterval(() => void poll(), 1000);
        return;
      }

      mp.setLobbyError('');
      const created = await createRoom({
        kind: playStyle === 'team' ? 'team' : '1v1',
        profile: mp.profile,
        target,
        mode,
        levelId: selectedLevel,
        roundIds,
      });
      mp.setRoom(created);
      mp.setLobbyKind(playStyle);
    },
    [dataReady, buildPool, playStyle, mp, target, mode, launchGameFromRoom]
  );

  useEffect(() => {
    if (screen === 'summary') {
      soundFx.playFinish();
      setBestScores((prev) => {
        if (score <= (prev[scoreKey] || 0)) return prev;
        const next = { ...prev, [scoreKey]: score };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setStats((prev) => {
        const today = getDailyDateKey();
        const dailyCompletedDates =
          playStyle === 'daily' && !prev.dailyCompletedDates.includes(today)
            ? [...prev.dailyCompletedDates, today]
            : prev.dailyCompletedDates;
        const next: PlayerStats = {
          ...prev,
          gamesPlayed: prev.gamesPlayed + 1,
          dailyCompletedDates,
        };
        savePlayerStats(next);
        return next;
      });
    }
  }, [screen, score, scoreKey, playStyle]);

  const triggerShake = () => {
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    setTimeout(() => setShake(false), 450);
  };

  const advanceOrEndRound = (
    won: boolean,
    updatedGuesses: string[],
    overridePts?: number,
    overrideAttempt?: number
  ) => {
    if (!currentAnime) return;
    const pts =
      overridePts !== undefined ? overridePts : won ? ATTEMPT_POINTS[attempt] : 0;
    const nextScore = score + pts;
    const roundRes: RoundResult = {
      anime: currentAnime,
      attemptWon: won ? ((overrideAttempt || attempt) as 1 | 2 | 3) : null,
      points: pts,
      guesses: updatedGuesses,
    };
    setScore(nextScore);
    setResults((prev) => [...prev, roundRes]);
    setRoundStatus(won ? 'won' : 'lost');

    if (playStyle === 'endless' && !won) {
      setLives((prev) => Math.max(0, prev - 1));
    }

    setStats((prev) => recordRoundStat(prev, pts, levelId, mode));

    setStreakState((prev) => {
      const nextStreak = won ? prev.streak + 1 : 0;
      const nextBest = Math.max(prev.bestStreak, nextStreak);
      const updated = { streak: nextStreak, bestStreak: nextBest };
      try {
        localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    if (mp.room) {
      const opp = mp.room.players.find((p) => p.playerId !== mp.profile.playerId);
      if (opp?.isBot) {
        const botChoices = [100, 50, 50, 10, 0];
        const bPts = botChoices[Math.floor(Math.random() * botChoices.length)];
        setBotScore((prev) => prev + bPts);
        setBotRound(roundIndex + 1);
      }
      void sendProgress({
        roomCode: mp.room.code,
        playerId: mp.profile.playerId,
        score: nextScore,
        roundIndex: roundIndex + 1,
        finished: roundIndex + 1 >= roundQueue.length,
      });
    }
  };

  const handleGuess = (entry: AnimeEntry) => {
    if (roundStatus !== 'guessing' || !currentAnime) return;

    const updatedGuesses = [...guesses, entry.titleEnglish];
    setGuesses(updatedGuesses);

    if (mode === 'clues') {
      const nextWordle = [...wordleGuesses, entry];
      setWordleGuesses(nextWordle);
      const wAttempt = nextWordle.length;
      if (entry.id === currentAnime.id) {
        const pts = WORDLE_POINTS[wAttempt] || 10;
        soundFx.playWin(wAttempt === 1 ? 1 : wAttempt <= 3 ? 2 : 3);
        triggerFx('win', `DEDUCED! +${pts}!`);
        advanceOrEndRound(true, updatedGuesses, pts, wAttempt);
        return;
      }
      setWrongIds((prev) => [...prev, entry.id]);
      triggerShake();
      if (wAttempt >= 5) {
        soundFx.playFail();
        triggerFx('ko', 'K.O.!');
        advanceOrEndRound(false, updatedGuesses, 0);
      } else {
        soundFx.playWrong();
        triggerFx('wrong', 'CLUE UNLOCKED!');
      }
      return;
    }

    if (entry.id === currentAnime.id) {
      soundFx.playWin(attempt);
      const winLabel =
        attempt === 1
          ? 'KAMEHAMEHA! +100!'
          : attempt === 2
            ? 'DIRECT HIT! +50!'
            : 'CLUTCH! +10!';
      triggerFx('win', winLabel);
      advanceOrEndRound(true, updatedGuesses);
      return;
    }

    setWrongIds((prev) => [...prev, entry.id]);
    triggerShake();

    if (attempt < 3) {
      soundFx.playWrong();
      triggerFx('wrong', 'MISS!');
      setAttempt((prev) => (prev + 1) as 1 | 2 | 3);
    } else {
      soundFx.playFail();
      triggerFx('ko', 'K.O.!');
      advanceOrEndRound(false, updatedGuesses);
    }
  };

  const handleAuthWordleSubmit = (word: string) => {
    if (roundStatus !== 'guessing' || !currentAnime) return;
    const targetWord = normalizeWordleTitle(currentAnime.titleEnglish);
    const nextList = [...authWordleGuesses, word];
    setAuthWordleGuesses(nextList);
    const attemptNum = nextList.length;

    if (word === targetWord) {
      const pts = AUTHENTIC_WORDLE_POINTS[attemptNum] || 10;
      soundFx.playWin(attemptNum <= 2 ? 1 : attemptNum <= 4 ? 2 : 3);
      triggerFx('win', `SOLVED! +${pts}!`);
      advanceOrEndRound(true, nextList, pts, attemptNum);
      return;
    }

    triggerShake();
    if (attemptNum >= 6) {
      soundFx.playFail();
      triggerFx('ko', 'K.O.!');
      advanceOrEndRound(false, nextList, 0);
    } else {
      soundFx.playWrong();
    }
  };

  const handleSkip = () => {
    if (roundStatus !== 'guessing' || !currentAnime) return;
    if (mode === 'clues' || mode === 'wordle') {
      soundFx.playFail();
      triggerFx('ko', 'K.O.!');
      advanceOrEndRound(false, [...guesses, 'Gave Up'], 0);
      return;
    }
    const skipLabel = mode === 'pixelate' ? 'Skipped (Less Pixel)' : 'Skipped (Zoom Out)';
    const updatedGuesses = [...guesses, skipLabel];
    setGuesses(updatedGuesses);
    triggerShake();

    if (attempt < 3) {
      soundFx.playZoomOut();
      triggerFx('zoom', mode === 'pixelate' ? 'SHARPEN!' : 'ZOOM OUT!');
      setAttempt((prev) => (prev + 1) as 1 | 2 | 3);
    } else {
      soundFx.playFail();
      triggerFx('ko', 'K.O.!');
      advanceOrEndRound(false, updatedGuesses);
    }
  };

  const handleNextRound = () => {
    if (playStyle === 'endless') {
      if (lives <= 0 || roundIndex + 1 >= roundQueue.length) {
        setScreen('summary');
        return;
      }
    } else if (roundIndex + 1 >= roundQueue.length) {
      setScreen('summary');
      return;
    }

    setRoundIndex((prev) => prev + 1);
    setAttempt(1);
    setRoundStatus('guessing');
    setGuesses([]);
    setWordleGuesses([]);
    setAuthWordleGuesses([]);
    setWrongIds([]);
    setSceneOffset(0);
  };

  const handleInviteFriendFromModal = async (friendCode: string, kind: '1v1' | 'team') => {
    const pool = buildPool(levelId);
    const picked = shuffle(pool).slice(0, ROUNDS_PER_GAME);
    const created = await createRoom({
      kind,
      profile: mp.profile,
      target,
      mode,
      levelId,
      roundIds: picked.map((p) => p.id),
    });
    await sendFriendInvite({
      targetCode: friendCode,
      fromProfile: mp.profile,
      roomCode: created.code,
      kind,
    });
    mp.setFriendsOpen(false);
    mp.setRoom(created);
    mp.setLobbyKind(kind === 'team' ? 'team' : 'friend1v1');
  };

  const effectiveRoom: RoomState | null = useMemo(() => {
    if (!mp.room) return null;
    return {
      ...mp.room,
      players: mp.room.players.map((p) => {
        if (p.playerId === mp.profile.playerId) return { ...p, score, roundIndex };
        if (p.isBot) return { ...p, score: botScore, roundIndex: botRound };
        return p;
      }),
    };
  }, [mp.room, mp.profile.playerId, score, roundIndex, botScore, botRound]);

  const stage: 1 | 2 | 3 | 4 = roundStatus === 'guessing' ? attempt : 4;
  const dailyDoneToday = stats.dailyCompletedDates.includes(getDailyDateKey());

  return (
    <div className={`app-shell theme-${theme} ${shake ? 'screen-shake' : ''}`}>
      <div className="halftone-bg" aria-hidden="true">
        <div className="bg-liquid-blob blob-1" />
        <div className="bg-liquid-blob blob-2" />
        <div className="bg-liquid-blob blob-3" />
        <div className="bg-grid-mesh" />
        <div className="bg-bottom-glow" />
      </div>
      <ScreenEffects fx={activeFx} />

      {mp.incomingInvites.length > 0 && (
        <div className="invite-toast-stack">
          {mp.incomingInvites.map((inv) => (
            <div key={inv.id} className="invite-toast">
              <div className="invite-toast-text">
                <Swords size={16} />
                <span>
                  <strong>{inv.fromName}</strong> invited you to a{' '}
                  {inv.kind === 'team' ? 'Team Battle' : '1v1 Duel'}!
                </span>
              </div>
              <div className="invite-toast-actions">
                <button
                  type="button"
                  className="btn-pop btn-xs-coral"
                  onClick={() => void mp.acceptInvite(inv)}
                >
                  ACCEPT
                </button>
                <button
                  type="button"
                  className="btn-pop btn-xs-plain"
                  onClick={() => mp.dismissOneInvite(inv.id)}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mp.friendsOpen && (
        <FriendsModal
          profile={mp.profile}
          friends={mp.friends}
          onUpdateName={mp.updateName}
          onAddFriend={mp.addFriend}
          onRemoveFriend={mp.removeFriend}
          onInviteFriend={(code, kind) => void handleInviteFriendFromModal(code, kind)}
          onClose={() => mp.setFriendsOpen(false)}
        />
      )}

      {statsOpen && (
        <StatsModal
          stats={stats}
          streak={streakState.streak}
          bestStreak={streakState.bestStreak}
          onClose={() => setStatsOpen(false)}
        />
      )}

      {mp.lobbyKind && (
        <LobbyModal
          modeKind={mp.lobbyKind}
          room={mp.room}
          myPlayerId={mp.profile.playerId}
          friends={mp.friends}
          errorMsg={mp.lobbyError}
          onJoinByCode={(code) => {
            void joinRoom({ roomCode: code, profile: mp.profile }).then((res) => {
              if (res.ok && res.room) {
                mp.setLobbyError('');
                mp.setRoom(res.room);
                if (res.room.status === 'playing') {
                  mp.setLobbyKind(null);
                  launchGameFromRoom(res.room);
                }
              } else {
                mp.setLobbyError(res.error || 'Could not join room.');
              }
            });
          }}
          onSwitchTeam={(team) => {
            if (!mp.room) return;
            void joinRoom({ roomCode: mp.room.code, profile: mp.profile, team }).then((res) => {
              if (res.ok && res.room) mp.setRoom(res.room);
            });
          }}
          onInviteFriend={(code) => {
            if (!mp.room) return;
            void sendFriendInvite({
              targetCode: code,
              fromProfile: mp.profile,
              roomCode: mp.room.code,
              kind: mp.room.kind,
            });
          }}
          onStartMatch={() => {
            if (!mp.room) return;
            void startRoom(mp.room.code).then((started) => {
              if (started) {
                mp.setRoom(started);
                mp.setLobbyKind(null);
                launchGameFromRoom(started);
              }
            });
          }}
          onCancel={mp.cancelLobby}
        />
      )}

      <div className="floating-controls">
        <div className="theme-picker-wrap">
          {themeMenuOpen && (
            <div className="theme-menu" role="menu" aria-label="Background Themes">
              {BG_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === t.id}
                  className={`theme-option ${theme === t.id ? 'is-selected' : ''}`}
                  onClick={() => handleSelectTheme(t.id)}
                >
                  <span className="theme-swatch" style={{ backgroundColor: t.swatch }} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="btn-pop theme-toggle-fab"
            onClick={() => {
              soundFx.playClick();
              setThemeMenuOpen((o) => !o);
            }}
            aria-label="Change background theme"
          >
            <Palette size={17} strokeWidth={2.8} />
            <span>THEME</span>
          </button>
        </div>

        <button
          type="button"
          className="btn-pop sound-toggle-fab"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          title={muted ? 'Unmute SFX' : 'Mute SFX'}
        >
          {muted ? <VolumeX size={18} strokeWidth={2.8} /> : <Volume2 size={18} strokeWidth={2.8} />}
          <span>{muted ? 'SFX OFF' : 'SFX ON'}</span>
        </button>
      </div>

      {screen === 'levels' && (
        <LevelSelect
          playStyle={playStyle}
          onSelectPlayStyle={(ps) => {
            soundFx.playClick();
            setPlayStyle(ps);
          }}
          dailyCompleted={dailyDoneToday}
          friendsCount={mp.friends.length}
          myFriendCode={mp.profile.friendCode}
          onOpenFriends={() => {
            soundFx.playClick();
            mp.setFriendsOpen(true);
          }}
          onOpenStats={() => {
            soundFx.playClick();
            setStatsOpen(true);
          }}
          target={target}
          onSelectTarget={(t) => {
            soundFx.playClick();
            setTarget(t);
          }}
          mode={mode}
          onSelectMode={(m) => {
            soundFx.playClick();
            setMode(m);
          }}
          streak={streakState.streak}
          bestStreak={streakState.bestStreak}
          bestScores={bestScores}
          onSelectLevel={(lvl) => void startLevel(lvl)}
        />
      )}

      {screen === 'playing' && currentAnime && (
        <main className="game-screen">
          <header className="game-topbar">
            <button
              type="button"
              className="btn-pop btn-back"
              onClick={() => {
                mp.setRoom(null);
                setScreen('levels');
              }}
            >
              <ArrowLeft size={16} strokeWidth={2.8} />
              <span>LEVELS</span>
            </button>

            <div className="topbar-center">
              <span className="mode-badge-mini">
                {target === 'character' ? 'CHARACTER' : 'ANIME'} ·{' '}
                {mode === 'pixel'
                  ? '1-PIXEL'
                  : mode === 'clues'
                    ? 'CLUES'
                    : mode === 'wordle'
                      ? 'WORDLE'
                      : 'PIXELATE'}
              </span>
              <span
                className="level-pill"
                style={{ backgroundColor: currentLevel.color }}
              >
                {currentLevel.name}
              </span>
              <span className="round-counter">
                {playStyle === 'endless'
                  ? `ROUND ${roundIndex + 1}`
                  : playStyle === 'daily'
                    ? `DAILY ${roundIndex + 1}/${roundQueue.length}`
                    : `ROUND ${roundIndex + 1}/${roundQueue.length}`}
              </span>
              {playStyle === 'endless' && (
                <span className="lives-pill" title="Lives remaining">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Heart
                      key={i}
                      size={14}
                      fill={i < lives ? '#F2545B' : 'transparent'}
                      strokeWidth={2.6}
                    />
                  ))}
                </span>
              )}
              <span className="streak-pill" title={`Best streak: ${streakState.bestStreak}`}>
                <Flame size={14} strokeWidth={2.8} />
                <span>{streakState.streak}</span>
              </span>
            </div>

            <div className="score-pill">
              <span className="score-label">SCORE</span>
              <span className="score-value">{score}</span>
            </div>
          </header>

          {effectiveRoom && (
            <div className="mp-scoreboard-strip">
              {effectiveRoom.kind === 'team' ? (
                <>
                  <div className="mp-side mp-coral">
                    TEAM CORAL:{' '}
                    <strong>
                      {effectiveRoom.players
                        .filter((p) => p.team === 'red')
                        .reduce((s, p) => s + p.score, 0)}{' '}
                      PTS
                    </strong>
                  </div>
                  <span className="mp-vs">VS</span>
                  <div className="mp-side mp-cerulean">
                    TEAM CERULEAN:{' '}
                    <strong>
                      {effectiveRoom.players
                        .filter((p) => p.team === 'blue')
                        .reduce((s, p) => s + p.score, 0)}{' '}
                      PTS
                    </strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="mp-side mp-coral">
                    YOU ({mp.profile.name}): <strong>{score} PTS</strong>
                  </div>
                  <span className="mp-vs">VS</span>
                  <div className="mp-side mp-cerulean">
                    {(() => {
                      const opp = effectiveRoom.players.find(
                        (p) => p.playerId !== mp.profile.playerId
                      );
                      return opp
                        ? `${opp.name}: ${opp.score} PTS (R${opp.roundIndex}/7)`
                        : 'Waiting for opponent...';
                    })()}
                  </div>
                </>
              )}
            </div>
          )}

          {playStyle !== 'endless' && (
            <div className="round-progress-bar">
              {roundQueue.map((item, idx) => {
                const res = results[idx];
                let bg = '#F3F7F0';
                if (res) {
                  bg = res.points > 0 ? '#4890AD' : '#A93F55';
                } else if (idx === roundIndex) {
                  bg = '#F2545B';
                }
                return (
                  <div
                    key={item.id}
                    className={`progress-pip ${idx === roundIndex ? 'is-current' : ''}`}
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          )}

          <section className="game-stack">
            {mode === 'wordle' ? (
              <AuthenticWordleStage
                targetWord={normalizeWordleTitle(currentAnime.titleEnglish)}
                guesses={authWordleGuesses}
                roundStatus={roundStatus}
                onSubmitWord={handleAuthWordleSubmit}
              />
            ) : mode === 'clues' ? (
              <WordleStage
                targetAnime={currentAnime}
                imagePath={currentImagePath}
                seed={seedBase + currentAnime.id}
                guesses={wordleGuesses}
                roundStatus={roundStatus}
              />
            ) : (
              <PixelStage
                mode={mode}
                imagePath={currentImagePath}
                fallbackPaths={currentSceneList}
                seed={seedBase + currentAnime.id}
                stage={stage}
                attempt={attempt}
                isGuessing={roundStatus === 'guessing'}
                shake={shake}
                won={roundStatus === 'won'}
              />
            )}

            {mode !== 'wordle' && mode !== 'clues' && roundStatus === 'guessing' && attempt >= 2 && (
              <div className="progressive-hints-bar">
                <span className="hint-label">
                  <Lightbulb size={14} strokeWidth={2.8} />
                  <span>HINTS:</span>
                </span>
                {currentAnime.year && (
                  <span className="hint-chip">YEAR: {currentAnime.year}</span>
                )}
                {target === 'character' ? (
                  <>
                    <span className="hint-chip">
                      STARTS WITH: &ldquo;{currentAnime.titleEnglish[0].toUpperCase()}&rdquo;
                    </span>
                    {attempt >= 3 && (
                      <span className="hint-chip">SERIES: {currentAnime.titleRomaji}</span>
                    )}
                  </>
                ) : (
                  <>
                    {currentAnime.genres[0] && (
                      <span className="hint-chip">GENRE: {currentAnime.genres[0]}</span>
                    )}
                    {attempt >= 3 &&
                      currentAnime.genres.slice(1).map((g) => (
                        <span key={g} className="hint-chip">
                          {g}
                        </span>
                      ))}
                  </>
                )}
                {attempt >= 3 && hasMultipleScenes && (
                  <button
                    type="button"
                    className="btn-pop btn-switch-scene"
                    onClick={() => {
                      soundFx.playZoomOut();
                      setSceneOffset((prev) => prev + 1);
                    }}
                  >
                    <ImageIcon size={13} strokeWidth={2.8} />
                    <span>SWITCH SCENE</span>
                  </button>
                )}
              </div>
            )}

            <div className="game-bottom-bar">
              {roundStatus === 'guessing' ? (
                mode === 'wordle' ? (
                  <div className="controls-panel controls-panel-wide wordle-bottom-bar">
                    <span className="wordle-bottom-tip">
                      Type with your keyboard or tap letters above · 6 tries
                    </span>
                    <button
                      type="button"
                      className="btn-pop btn-skip-inline"
                      onClick={handleSkip}
                    >
                      <SkipForward size={15} strokeWidth={2.8} />
                      <span>GIVE UP (0 PTS)</span>
                    </button>
                  </div>
                ) : (
                  <div className="controls-panel controls-panel-wide">
                    <div className="controls-row-wide">
                      <div className="search-slot">
                        <AnimeSearchInput
                          allAnime={activePool}
                          disabled={false}
                          excludedIds={wrongIds}
                          placeholder={
                            target === 'character'
                              ? 'Type a character name or anime...'
                              : 'Type an anime title (English or Romaji)...'
                          }
                          onGuess={handleGuess}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn-pop btn-skip-inline"
                        onClick={handleSkip}
                      >
                        <SkipForward size={15} strokeWidth={2.8} />
                        <span>
                          {mode === 'clues'
                            ? 'GIVE UP (0 PTS)'
                            : attempt < 3
                              ? `${mode === 'pixelate' ? 'SHARPEN' : 'ZOOM OUT'} (${ATTEMPT_POINTS[(attempt + 1) as 2 | 3]} PTS)`
                              : 'REVEAL (0 PTS)'}
                        </span>
                      </button>
                    </div>

                    {guesses.length > 0 && (
                      <div className="guesses-log">
                        <div className="guesses-label">PREVIOUS GUESSES</div>
                        <div className="guess-chips">
                          {guesses.map((g, i) => (
                            <span key={i} className="guess-chip">
                              <XCircle size={13} strokeWidth={2.6} />
                              <span>{g}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div
                  className={`reveal-card reveal-card-wide ${
                    roundStatus === 'won' ? 'is-won' : 'is-lost'
                  }`}
                >
                  <div className="reveal-wide-left">
                    <span className="reveal-badge">
                      {roundStatus === 'won' ? (
                        <>
                          <Sparkles size={16} strokeWidth={2.8} />
                          <span>SPOT ON!</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={16} strokeWidth={2.8} />
                          <span>OUT OF ATTEMPTS · 0 PTS</span>
                        </>
                      )}
                    </span>

                    <h2 className="reveal-title">{currentAnime.titleEnglish}</h2>
                    {currentAnime.titleRomaji.toLowerCase() !==
                      currentAnime.titleEnglish.toLowerCase() && (
                      <div className="reveal-romaji">{currentAnime.titleRomaji}</div>
                    )}

                    <div className="reveal-meta">
                      {currentAnime.year && (
                        <span className="meta-tag">{currentAnime.year}</span>
                      )}
                      {currentAnime.genres.map((g) => (
                        <span key={g} className="meta-tag">
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-pop btn-next btn-next-wide"
                    onClick={handleNextRound}
                  >
                    <span>
                      {playStyle === 'endless'
                        ? lives <= 0 || roundIndex + 1 >= roundQueue.length
                          ? 'VIEW FINAL SCORE'
                          : 'NEXT ROUND'
                        : roundIndex + 1 >= roundQueue.length
                          ? 'VIEW FINAL SCORE'
                          : target === 'character'
                            ? 'NEXT CHARACTER'
                            : 'NEXT ANIME'}
                    </span>
                    <ArrowRight size={18} strokeWidth={2.8} />
                  </button>
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      {screen === 'summary' && (
        <SummaryScreen
          level={currentLevel}
          mode={mode}
          results={results}
          totalScore={score}
          bestScore={Math.max(score, bestScores[scoreKey] || 0)}
          streak={streakState.streak}
          bestStreak={streakState.bestStreak}
          room={effectiveRoom}
          myPlayerId={mp.profile.playerId}
          onPlayAgain={() => void startLevel(levelId)}
          onChangeLevel={() => {
            mp.setRoom(null);
            setScreen('levels');
          }}
        />
      )}
    </div>
  );
};

export default App;
