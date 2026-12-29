import React, { useEffect, useState } from 'react';
import { Award, BarChart3, Clock, Flame, Lock, Trophy, X } from 'lucide-react';
import { PlayerStats } from '../types';
import { formatTimeUntilReset, getDailyDateKey } from '../utils/dailySeed';
import { getAchievements } from '../utils/statsManager';

interface StatsModalProps {
  stats: PlayerStats;
  streak: number;
  bestStreak: number;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({
  stats,
  streak,
  bestStreak,
  onClose,
}) => {
  const [countdown, setCountdown] = useState(formatTimeUntilReset);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatTimeUntilReset());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const winPct =
    stats.roundsPlayed > 0
      ? Math.round((stats.roundsWon / stats.roundsPlayed) * 100)
      : 0;

  const distMax = Math.max(
    1,
    stats.dist100,
    stats.dist50,
    stats.dist10,
    stats.distMiss
  );

  const achievements = getAchievements(stats, bestStreak);
  const dailyDoneToday = stats.dailyCompletedDates.includes(getDailyDateKey());

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <BarChart3 size={22} strokeWidth={2.8} />
            <h2>STATS &amp; ACHIEVEMENTS</h2>
          </div>
          <button type="button" className="btn-pop btn-close-sm" onClick={onClose}>
            <X size={16} strokeWidth={2.8} />
          </button>
        </div>

        <div className="stats-kpi-grid">
          <div className="stats-kpi">
            <div className="kpi-val">{stats.gamesPlayed}</div>
            <div className="kpi-lbl">GAMES</div>
          </div>
          <div className="stats-kpi">
            <div className="kpi-val">{winPct}%</div>
            <div className="kpi-lbl">WIN RATE</div>
          </div>
          <div className="stats-kpi">
            <div className="kpi-val">
              <Flame size={16} strokeWidth={2.8} /> {streak}
            </div>
            <div className="kpi-lbl">STREAK</div>
          </div>
          <div className="stats-kpi">
            <div className="kpi-val">
              <Trophy size={16} strokeWidth={2.8} /> {bestStreak}
            </div>
            <div className="kpi-lbl">BEST STREAK</div>
          </div>
        </div>

        <div className="daily-status-strip">
          <span className="daily-status-left">
            <Clock size={15} strokeWidth={2.8} />
            <span>Next Daily Reset: {countdown} UTC</span>
          </span>
          <span className={`daily-done-pill ${dailyDoneToday ? 'is-done' : ''}`}>
            {dailyDoneToday ? 'TODAY COMPLETED ✓' : 'TODAY AVAILABLE'}
          </span>
        </div>

        <div className="dist-section">
          <div className="mini-label">ROUND SCORE DISTRIBUTION</div>
          {[
            { label: '100 PTS', count: stats.dist100, color: '#F2545B' },
            { label: '50–80 PTS', count: stats.dist50, color: '#4890AD' },
            { label: '10–40 PTS', count: stats.dist10, color: '#8C5E58' },
            { label: 'MISSED', count: stats.distMiss, color: '#231719' },
          ].map((row) => (
            <div key={row.label} className="dist-row">
              <span className="dist-label">{row.label}</span>
              <div className="dist-bar-track">
                <div
                  className="dist-bar-fill"
                  style={{
                    width: `${Math.max(8, Math.round((row.count / distMax) * 100))}%`,
                    backgroundColor: row.color,
                  }}
                >
                  {row.count}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="achievements-section">
          <div className="mini-label">
            ACHIEVEMENTS ({achievements.filter((a) => a.unlocked).length}/{achievements.length})
          </div>
          <div className="achievements-grid">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`achievement-card ${ach.unlocked ? 'is-unlocked' : 'is-locked'}`}
              >
                <div className="ach-icon">
                  {ach.unlocked ? <Award size={18} strokeWidth={2.6} /> : <Lock size={16} />}
                </div>
                <div>
                  <div className="ach-title">{ach.title}</div>
                  <div className="ach-desc">{ach.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
