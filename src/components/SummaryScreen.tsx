import React, { useState } from 'react';
import { ArrowLeft, Check, Flame, RotateCcw, Share2, Trophy } from 'lucide-react';
import { GameMode, LevelConfig, ROUNDS_PER_GAME, RoomState, RoundResult } from '../types';

interface SummaryScreenProps {
  level: LevelConfig;
  mode: GameMode;
  results: RoundResult[];
  totalScore: number;
  bestScore: number;
  streak: number;
  bestStreak: number;
  room?: RoomState | null;
  myPlayerId?: string;
  onPlayAgain: () => void;
  onChangeLevel: () => void;
}

function getRank(score: number): { grade: string; label: string; color: string } {
  const max = ROUNDS_PER_GAME * 100;
  const pct = score / max;
  if (pct >= 0.85) return { grade: 'S+', label: 'PIXEL GOD!', color: '#F2545B' };
  if (pct >= 0.65) return { grade: 'S', label: 'SHARPSHOOTER!', color: '#4890AD' };
  if (pct >= 0.45) return { grade: 'A', label: 'TRUE FAN!', color: '#8C5E58' };
  if (pct >= 0.25) return { grade: 'B', label: 'NICE TRY!', color: '#A93F55' };
  return { grade: 'C', label: 'KEEP WATCHING!', color: '#A93F55' };
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  level,
  mode,
  results,
  totalScore,
  bestScore,
  streak,
  bestStreak,
  room,
  myPlayerId,
  onPlayAgain,
  onChangeLevel,
}) => {
  const [copied, setCopied] = useState(false);
  const rank = getRank(totalScore);
  const maxScore = ROUNDS_PER_GAME * 100;

  const handleShare = () => {
    const emojis = results
      .map((r) => {
        if (r.points >= 100) return '🔥';
        if (r.points >= 50) return '🟦';
        if (r.points > 0) return '🟨';
        return '⬛';
      })
      .join('');

    const modeLabel =
      mode === 'pixel'
        ? '1-PIXEL'
        : mode === 'clues'
          ? 'CLUES'
          : mode === 'wordle'
            ? 'WORDLE'
            : 'PIXELATE';
    const text = [
      `PIXEL ANIME · ${level.name} (${modeLabel})`,
      `Score: ${totalScore}/${maxScore} · Rank: ${rank.grade} · Streak: ${streak}🔥`,
      emojis,
    ].join('\n');

    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  let mpBanner: { label: string; detail: string; bg: string } | null = null;
  if (room && room.players.length > 0) {
    if (room.kind === 'team') {
      const redScore = room.players
        .filter((p) => p.team === 'red')
        .reduce((s, p) => s + p.score, 0);
      const blueScore = room.players
        .filter((p) => p.team === 'blue')
        .reduce((s, p) => s + p.score, 0);
      const me = room.players.find((p) => p.playerId === myPlayerId);
      const myTeam = me?.team || 'red';
      const myTeamScore = myTeam === 'red' ? redScore : blueScore;
      const oppTeamScore = myTeam === 'red' ? blueScore : redScore;
      mpBanner = {
        label:
          myTeamScore > oppTeamScore
            ? 'TEAM VICTORY!'
            : myTeamScore < oppTeamScore
              ? 'TEAM DEFEAT!'
              : 'TEAM TIE!',
        detail: `Team Coral: ${redScore} pts vs Team Cerulean: ${blueScore} pts`,
        bg: myTeamScore >= oppTeamScore ? '#4890AD' : '#A93F55',
      };
    } else {
      const opp = room.players.find((p) => p.playerId !== myPlayerId);
      if (opp) {
        mpBanner = {
          label:
            totalScore > opp.score
              ? 'DUEL VICTORY!'
              : totalScore < opp.score
                ? 'DUEL DEFEAT!'
                : 'DUEL TIE!',
          detail: `You: ${totalScore} pts vs ${opp.name}: ${opp.score} pts`,
          bg: totalScore >= opp.score ? '#4890AD' : '#A93F55',
        };
      }
    }
  }

  return (
    <div className="summary-screen">
      {mpBanner && (
        <div className="mp-result-banner" style={{ backgroundColor: mpBanner.bg }}>
          <span className="mp-result-title">{mpBanner.label}</span>
          <span className="mp-result-detail">{mpBanner.detail}</span>
        </div>
      )}

      <div className="summary-hero">
        <div className="rank-stamp" style={{ backgroundColor: rank.color }}>
          <span className="rank-grade">{rank.grade}</span>
        </div>
        <div className="summary-score-block">
          <div className="summary-kicker">
            {level.name.toUpperCase()} · {rank.label}
          </div>
          <div className="summary-total">
            {totalScore} <span className="summary-max">/ {maxScore} PTS</span>
          </div>
          <div className="summary-badges-row">
            <div className="summary-best">
              <Trophy size={15} strokeWidth={2.8} />
              <span>Best: {bestScore} pts</span>
            </div>
            <div className="summary-best">
              <Flame size={15} strokeWidth={2.8} />
              <span>Streak: {streak} (Best: {bestStreak})</span>
            </div>
          </div>
        </div>
      </div>

      <div className="summary-actions">
        <button type="button" className="btn-pop btn-share" onClick={handleShare}>
          {copied ? <Check size={17} strokeWidth={2.8} /> : <Share2 size={17} strokeWidth={2.8} />}
          <span>{copied ? 'COPIED TO CLIPBOARD!' : 'SHARE SCORE'}</span>
        </button>
        <button type="button" className="btn-pop btn-primary" onClick={onPlayAgain}>
          <RotateCcw size={17} strokeWidth={2.8} />
          <span>PLAY AGAIN ({level.name})</span>
        </button>
        <button type="button" className="btn-pop btn-secondary" onClick={onChangeLevel}>
          <ArrowLeft size={17} strokeWidth={2.8} />
          <span>CHANGE LEVEL</span>
        </button>
      </div>

      <div className="summary-grid">
        {results.map((r, idx) => (
          <div key={r.anime.id} className="summary-card">
            <div className="summary-thumb-wrap">
              <img
                src={r.anime.imagePath}
                alt={r.anime.titleEnglish}
                className="summary-thumb"
              />
              <span
                className="summary-pts-badge"
                style={{
                  backgroundColor:
                    r.points === 100
                      ? '#F2545B'
                      : r.points === 50 || r.points === 75
                        ? '#4890AD'
                        : r.points > 0
                          ? '#8C5E58'
                          : '#A93F55',
                  color: '#F3F7F0',
                }}
              >
                {r.points > 0 ? `+${r.points}` : '0 PTS'}
              </span>
            </div>
            <div className="summary-card-info">
              <div className="summary-round-num">ROUND {idx + 1}</div>
              <div className="summary-anime-title">{r.anime.titleEnglish}</div>
              <div className="summary-attempt-meta">
                {r.attemptWon
                  ? `Guessed on Attempt ${r.attemptWon}`
                  : 'Missed'}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
