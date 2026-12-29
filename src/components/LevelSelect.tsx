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
  newbie: <Sparkles size={20} strokeWidth={2.6} />,
  casual: <Star size={20} strokeWidth={2.6} />,
  twoYear: <Zap size={20} strokeWidth={2.6} />,
  veteran: <Shield size={20} strokeWidth={2.6} />,
  dieHard: <Flame size={20} strokeWidth={2.6} />,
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
      <div className="menu-topbar">
        <div className="hero-kicker">
          🔥 STREAK {streak} (BEST {bestStreak})
        </div>
        <div className="menu-topbar-actions">
          <button type="button" className="btn-pop btn-topbar-mini" onClick={onOpenFriends}>
            <Users size={14} strokeWidth={2.8} />
            <span>FRIENDS ({friendsCount}) · {myFriendCode}</span>
          </button>
          <button type="button" className="btn-pop btn-topbar-mini btn-stats-mini" onClick={onOpenStats}>
            <BarChart3 size={14} strokeWidth={2.8} />
            <span>STATS</span>
          </button>
        </div>
      </div>

      <header className="hero-banner hero-banner-clean">
        <h1 className="hero-title">
          PIXEL <span className="hero-accent">ANIME</span>
        </h1>
      </header>

      <div className="clean-controls-card">
        <div className="clean-row">
          <div className="segmented-toggle" role="tablist" aria-label="Guess Target">
            <button
              type="button"
              role="tab"
              aria-selected={target === 'anime'}
              className={`seg-btn ${target === 'anime' ? 'is-active' : ''}`}
              onClick={() => onSelectTarget('anime')}
            >
              <Film size={15} strokeWidth={2.8} />
              <span>ANIME</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={target === 'character'}
              className={`seg-btn ${target === 'character' ? 'is-active' : ''}`}
              onClick={() => {
                onSelectTarget('character');
                if (mode === 'clues' || mode === 'wordle') onSelectMode('pixelate');
              }}
            >
              <User size={15} strokeWidth={2.8} />
              <span>CHARACTERS</span>
            </button>
          </div>

          <div className="segmented-toggle" role="tablist" aria-label="Game Format">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'pixel'}
              className={`seg-btn ${mode === 'pixel' ? 'is-active-coral' : ''}`}
              onClick={() => onSelectMode('pixel')}
            >
              <Grid size={14} strokeWidth={2.8} />
              <span>1-PIXEL</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'pixelate'}
              className={`seg-btn ${mode === 'pixelate' ? 'is-active-coral' : ''}`}
              onClick={() => onSelectMode('pixelate')}
            >
              <LayoutGrid size={14} strokeWidth={2.8} />
              <span>PIXELATE</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'clues'}
              className={`seg-btn ${mode === 'clues' ? 'is-active-coral' : ''}`}
              onClick={() => {
                onSelectMode('clues');
                if (target === 'character') onSelectTarget('anime');
              }}
            >
              <Table2 size={14} strokeWidth={2.8} />
              <span>CLUES</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'wordle'}
              className={`seg-btn ${mode === 'wordle' ? 'is-active-coral' : ''}`}
              onClick={() => {
                onSelectMode('wordle');
                if (target === 'character') onSelectTarget('anime');
              }}
            >
              <Keyboard size={14} strokeWidth={2.8} />
              <span>WORDLE</span>
            </button>
          </div>
        </div>

        <div className="playstyle-bar" role="tablist" aria-label="Play Mode">
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'solo'}
            className={`playstyle-pill ${playStyle === 'solo' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('solo')}
          >
            <User size={14} strokeWidth={2.8} />
            <span>SOLO</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'daily'}
            className={`playstyle-pill ${playStyle === 'daily' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('daily')}
          >
            <Calendar size={14} strokeWidth={2.8} />
            <span>{dailyCompleted ? 'DAILY ✓' : 'DAILY'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'endless'}
            className={`playstyle-pill ${playStyle === 'endless' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('endless')}
          >
            <Heart size={14} strokeWidth={2.8} />
            <span>ENDLESS</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'random1v1'}
            className={`playstyle-pill ${playStyle === 'random1v1' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('random1v1')}
          >
            <Shuffle size={14} strokeWidth={2.8} />
            <span>1v1 RANDOM</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'friend1v1'}
            className={`playstyle-pill ${playStyle === 'friend1v1' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('friend1v1')}
          >
            <Swords size={14} strokeWidth={2.8} />
            <span>1v1 FRIEND</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={playStyle === 'team'}
            className={`playstyle-pill ${playStyle === 'team' ? 'is-selected' : ''}`}
            onClick={() => onSelectPlayStyle('team')}
          >
            <Users size={14} strokeWidth={2.8} />
            <span>TEAM</span>
          </button>
        </div>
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
