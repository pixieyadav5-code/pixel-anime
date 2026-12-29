import React from 'react';
import {
  BarChart3,
  Calendar,
  Film,
  Flame,
  Grid,
  Heart,
  Keyboard,
  LayoutGrid,
  Play,
  Shield,
  Shuffle,
  Sparkles,
  Star,
  Swords,
  Table2,
  Trophy,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { GameMode, GameTarget, LEVELS, LevelConfig, LevelId, PlayStyle } from '../types';

interface LevelSelectProps {
  playStyle: PlayStyle;
  onSelectPlayStyle: (style: PlayStyle) => void;
  dailyCompleted: boolean;
  friendsCount: number;
  myFriendCode: string;
  onOpenFriends: () => void;
  onOpenStats: () => void;
  target: GameTarget;
  onSelectTarget: (target: GameTarget) => void;
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  streak: number;
  bestStreak: number;
  bestScores: Record<string, number>;
  onSelectLevel: (level: LevelId) => void;
}

const LEVEL_ICON: Record<LevelId, React.ReactNode> = {
  newbie: <Sparkles size={24} strokeWidth={2.6} />,
  casual: <Star size={24} strokeWidth={2.6} />,
  twoYear: <Zap size={24} strokeWidth={2.6} />,
  veteran: <Shield size={24} strokeWidth={2.6} />,
  dieHard: <Flame size={24} strokeWidth={2.6} />,
};

export const LevelSelect: React.FC<LevelSelectProps> = ({
  playStyle,
  onSelectPlayStyle,
  dailyCompleted,
  friendsCount,
  myFriendCode,
  onOpenFriends,
  onOpenStats,
  target,
  onSelectTarget,
  mode,
  onSelectMode,
  streak,
  bestStreak,
  bestScores,
  onSelectLevel,
}) => {
  return (
    <div className="level-screen">
      <header className="hero-banner">
        <div className="hero-kicker">
          ANIME &amp; CHARACTERS · 4 MODES · 5 LEVELS · 🔥 STREAK {streak} (BEST {bestStreak})
        </div>
        <h1 className="hero-title">
          PIXEL <span className="hero-accent">ANIME</span>
        </h1>
        <p className="hero-subtitle">
          {mode === 'wordle'
            ? 'Authentic Anime Wordle! Guess the anime title letter-by-letter in 6 tries using Green & Coral color clues.'
            : mode === 'clues'
              ? 'Deduce the mystery anime in 5 guesses using Year, Genre & Length clues plus a sharpening pixel preview!'
              : target === 'character'
                ? mode === 'pixel'
                  ? 'Guess the anime character from a single 1×1 pixel for 100 PTS, or zoom out for 50 / 10 PTS!'
                  : 'Guess the anime character from a heavy pixel mosaic for 100 PTS, or sharpen for 50 / 10 PTS!'
                : mode === 'pixel'
                  ? 'Spot the anime from a single 1×1 pixel for 100 PTS. Miss, and it zooms out for 50 PTS, then 10 PTS!'
                  : 'Guess the iconic anime scene from a heavy pixel mosaic for 100 PTS. Miss, and it sharpens for 50 PTS, then 10 PTS!'}
        </p>
      </header>

      <div className="switchers-wrap">
        <div className="playstyle-bar" role="tablist" aria-label="Play Mode">
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'solo'}
            className={`playstyle-pill ${playStyle === 'solo' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('solo')}
          >
            <User size={15} strokeWidth={2.8} />
            <span>SOLO</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'daily'}
            className={`playstyle-pill ${playStyle === 'daily' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('daily')}
          >
            <Calendar size={15} strokeWidth={2.8} />
            <span>{dailyCompleted ? 'DAILY ✓' : 'DAILY CHALLENGE'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'endless'}
            className={`playstyle-pill ${playStyle === 'endless' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('endless')}
          >
            <Heart size={15} strokeWidth={2.8} />
            <span>ENDLESS (3 LIVES)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'random1v1'}
            className={`playstyle-pill ${playStyle === 'random1v1' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('random1v1')}
          >
            <Shuffle size={15} strokeWidth={2.8} />
            <span>1v1 RANDOM</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'friend1v1'}
            className={`playstyle-pill ${playStyle === 'friend1v1' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('friend1v1')}
          >
            <Swords size={15} strokeWidth={2.8} />
            <span>1v1 FRIEND</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'team'}
            className={`playstyle-pill ${playStyle === 'team' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('team')}
          >
            <Users size={15} strokeWidth={2.8} />
            <span>TEAM BATTLE</span>
          </button>
          <button
            type="button"
            className="playstyle-pill friends-trigger-pill"
            onClick={onOpenFriends}
          >
            <Users size={15} strokeWidth={2.8} />
            <span>FRIENDS ({friendsCount}) · {myFriendCode}</span>
          </button>
          <button
            type="button"
            className="playstyle-pill stats-trigger-pill"
            onClick={onOpenStats}
          >
            <BarChart3 size={15} strokeWidth={2.8} />
            <span>STATS</span>
          </button>
        </div>

        <div className="mode-switcher" role="tablist" aria-label="Guess Target">
          <button
            type="button"
            role="tab"
            aria-selected={target === 'anime'}
            className={`mode-tab target-tab ${target === 'anime' ? 'is-active-cyan' : ''}`}
            onClick={() => onSelectTarget('anime')}
          >
            <Film size={18} strokeWidth={2.8} />
            <div className="mode-tab-text">
              <span className="mode-tab-title">ANIME SCENES</span>
              <span className="mode-tab-sub">1,050+ Series · Multi-Scene</span>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={target === 'character'}
            className={`mode-tab target-tab ${target === 'character' ? 'is-active-cyan' : ''}`}
            onClick={() => onSelectTarget('character')}
          >
            <User size={18} strokeWidth={2.8} />
            <div className="mode-tab-text">
              <span className="mode-tab-title">CHARACTERS</span>
              <span className="mode-tab-sub">165 Iconic Characters</span>
            </div>
          </button>
        </div>

        <div className="mode-switcher" role="tablist" aria-label="Game Format">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pixel'}
            className={`mode-tab ${mode === 'pixel' ? 'is-active' : ''}`}
            onClick={() => onSelectMode('pixel')}
          >
            <Grid size={18} strokeWidth={2.8} />
            <div className="mode-tab-text">
              <span className="mode-tab-title">1-PIXEL ZOOM</span>
              <span className="mode-tab-sub">1×1 px → Zooms Out</span>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pixelate'}
            className={`mode-tab ${mode === 'pixelate' ? 'is-active' : ''}`}
            onClick={() => onSelectMode('pixelate')}
          >
            <LayoutGrid size={18} strokeWidth={2.8} />
            <div className="mode-tab-text">
              <span className="mode-tab-title">PIXELATE REVEAL</span>
              <span className="mode-tab-sub">Heavy Mosaic → Sharpens</span>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'clues'}
            className={`mode-tab ${mode === 'clues' ? 'is-active' : ''}`}
            onClick={() => {
              onSelectMode('clues');
              if (target === 'character') onSelectTarget('anime');
            }}
          >
            <Table2 size={18} strokeWidth={2.8} />
            <div className="mode-tab-text">
              <span className="mode-tab-title">CLUE DEDUCTION</span>
              <span className="mode-tab-sub">5 Guesses · Year/Genre/Pixel</span>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'wordle'}
            className={`mode-tab ${mode === 'wordle' ? 'is-active' : ''}`}
            onClick={() => {
              onSelectMode('wordle');
              if (target === 'character') onSelectTarget('anime');
            }}
          >
            <Keyboard size={18} strokeWidth={2.8} />
            <div className="mode-tab-text">
              <span className="mode-tab-title">ANIME WORDLE</span>
              <span className="mode-tab-sub">6 Tries · Letter Colors</span>
            </div>
          </button>
        </div>
      </div>

      <div className="rules-strip">
        {mode === 'wordle' ? (
          <>
            <div className="rule-chip" style={{ backgroundColor: '#22c55e', color: '#F3F7F0' }}>
              <span className="rule-num">GREEN</span> Right Letter, Right Spot
            </div>
            <div className="rule-chip" style={{ backgroundColor: '#F2545B', color: '#F3F7F0' }}>
              <span className="rule-num">CORAL</span> Right Letter, Wrong Spot
            </div>
            <div className="rule-chip" style={{ backgroundColor: '#231719', color: '#F3F7F0' }}>
              <span className="rule-num">1–6</span> Up to <strong>100 pts</strong>
            </div>
          </>
        ) : mode === 'clues' ? (
          <>
            <div className="rule-chip" style={{ backgroundColor: '#F2545B', color: '#F3F7F0' }}>
              <span className="rule-num">1st</span> Guess = <strong>100 pts</strong>
            </div>
            <div className="rule-chip" style={{ backgroundColor: '#4890AD', color: '#F3F7F0' }}>
              <span className="rule-num">2–3</span> Year/Genre Clues = <strong>75 / 50 pts</strong>
            </div>
            <div className="rule-chip" style={{ backgroundColor: '#A93F55', color: '#F3F7F0' }}>
              <span className="rule-num">4–5</span> Pixel + Letter = <strong>25 / 10 pts</strong>
            </div>
          </>
        ) : (
          <>
            <div className="rule-chip" style={{ backgroundColor: '#F2545B', color: '#F3F7F0' }}>
              <span className="rule-num">1st</span>{' '}
              {mode === 'pixel' ? '1×1 Pixel' : 'Heavy Pixelate'} = <strong>100 pts</strong>
            </div>
            <div className="rule-chip" style={{ backgroundColor: '#4890AD', color: '#F3F7F0' }}>
              <span className="rule-num">2nd</span>{' '}
              {mode === 'pixel' ? 'Zoom Out' : 'Medium Pixelate'} = <strong>50 pts</strong>
            </div>
            <div className="rule-chip" style={{ backgroundColor: '#A93F55', color: '#F3F7F0' }}>
              <span className="rule-num">3rd</span>{' '}
              {mode === 'pixel' ? 'Final Zoom' : 'Light Pixelate'} = <strong>10 pts</strong>
            </div>
          </>
        )}
      </div>

      <div className="levels-grid levels-grid-5">
        {LEVELS.map((lvl: LevelConfig) => {
          const best = bestScores[`${target}:${mode}:${lvl.id}`] || 0;
          return (
            <button
              key={lvl.id}
              type="button"
              className="level-card"
              onClick={() => onSelectLevel(lvl.id)}
            >
              <div className="level-card-top" style={{ backgroundColor: lvl.color }}>
                <span className="level-badge">{lvl.badge}</span>
                <span className="level-icon-box">{LEVEL_ICON[lvl.id]}</span>
              </div>

              <div className="level-card-body">
                <h2 className="level-name">{lvl.name}</h2>
                <div className="level-subtitle">{lvl.subtitle}</div>
                <p className="level-desc">{lvl.description}</p>
              </div>

              <div className="level-card-footer">
                <span className="best-score-tag">
                  <Trophy size={14} strokeWidth={2.8} />
                  <span>BEST: {best}/700</span>
                </span>
                <span className="play-cta">
                  <span>PLAY</span>
                  <Play size={14} fill="currentColor" strokeWidth={2.5} />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
