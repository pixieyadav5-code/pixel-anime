import React, { useEffect, useState } from 'react';
import { Delete, CornerDownLeft } from 'lucide-react';

export const AUTHENTIC_WORDLE_POINTS: Record<number, number> = {
  1: 100,
  2: 80,
  3: 60,
  4: 40,
  5: 20,
  6: 10,
};

type TileState = 'correct' | 'present' | 'absent' | 'empty';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

export function normalizeWordleTitle(title: string): string {
  return title.toUpperCase().replace(/[^A-Z]/g, '');
}

function evaluateRow(guess: string, target: string): TileState[] {
  const result: TileState[] = Array(target.length).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < target.length; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      remaining[target[i]] = (remaining[target[i]] || 0) + 1;
    }
  }

  for (let i = 0; i < target.length; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] && remaining[ch] > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

interface AuthenticWordleStageProps {
  targetWord: string;
  guesses: string[];
  roundStatus: 'guessing' | 'won' | 'lost';
  onSubmitWord: (word: string) => void;
}

export const AuthenticWordleStage: React.FC<AuthenticWordleStageProps> = ({
  targetWord,
  guesses,
  roundStatus,
  onSubmitWord,
}) => {
  const [currentInput, setCurrentInput] = useState('');
  const [notice, setNotice] = useState('');
  const wordLen = targetWord.length;
  const maxRows = 6;

  useEffect(() => {
    setCurrentInput('');
    setNotice('');
  }, [targetWord, guesses.length]);

  const handleKey = (key: string) => {
    if (roundStatus !== 'guessing') return;
    setNotice('');

    if (key === 'BACK') {
      setCurrentInput((prev) => prev.slice(0, -1));
      return;
    }

    if (key === 'ENTER') {
      if (currentInput.length < wordLen) {
        setNotice(`Enter all ${wordLen} letters!`);
        return;
      }
      onSubmitWord(currentInput);
      setCurrentInput('');
      return;
    }

    if (/^[A-Z]$/.test(key) && currentInput.length < wordLen) {
      setCurrentInput((prev) => prev + key);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (roundStatus !== 'guessing') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleKey('BACK');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleKey('ENTER');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKey(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Compute keyboard letter best states
  const keyStates: Record<string, TileState> = {};
  const priority: Record<TileState, number> = {
    correct: 3,
    present: 2,
    absent: 1,
    empty: 0,
  };

  for (const g of guesses) {
    const evals = evaluateRow(g, targetWord);
    for (let i = 0; i < g.length; i++) {
      const ch = g[i];
      const st = evals[i];
      if (!keyStates[ch] || priority[st] > priority[keyStates[ch]]) {
        keyStates[ch] = st;
      }
    }
  }

  return (
    <div className="auth-wordle-wrap">
      <div className="auth-wordle-header">
        <span className="auth-wordle-badge">
          ANIME WORDLE · {wordLen} LETTERS · ATTEMPT {Math.min(maxRows, guesses.length + 1)}/{maxRows}
        </span>
        <span className="auth-wordle-legend">
          <span className="legend-dot dot-correct" /> Right Spot
          <span className="legend-dot dot-present" /> Wrong Spot
          <span className="legend-dot dot-absent" /> Not In Title
        </span>
      </div>

      <div className="auth-wordle-grid">
        {Array.from({ length: maxRows }).map((_, rowIdx) => {
          const submitted = guesses[rowIdx];
          const isCurrent = rowIdx === guesses.length && roundStatus === 'guessing';
          const evals = submitted ? evaluateRow(submitted, targetWord) : null;

          return (
            <div
              key={rowIdx}
              className="auth-wordle-row"
              style={{ gridTemplateColumns: `repeat(${wordLen}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: wordLen }).map((__, colIdx) => {
                const char = submitted
                  ? submitted[colIdx] || ''
                  : isCurrent
                    ? currentInput[colIdx] || ''
                    : '';
                const stateClass = evals
                  ? `tile-${evals[colIdx]}`
                  : char
                    ? 'tile-typing'
                    : 'tile-empty';

                return (
                  <div key={colIdx} className={`auth-wordle-tile ${stateClass}`}>
                    {char}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {notice && <div className="auth-wordle-notice">{notice}</div>}

      <div className="auth-wordle-keyboard">
        {KEYBOARD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="kb-row">
            {row.map((key) => {
              const st = keyStates[key];
              const isWide = key === 'ENTER' || key === 'BACK';
              return (
                <button
                  key={key}
                  type="button"
                  disabled={roundStatus !== 'guessing'}
                  className={`kb-key ${isWide ? 'is-wide' : ''} ${
                    st ? `kb-${st}` : ''
                  }`}
                  onClick={() => handleKey(key)}
                >
                  {key === 'BACK' ? (
                    <Delete size={16} strokeWidth={2.6} />
                  ) : key === 'ENTER' ? (
                    <span className="kb-enter-inner">
                      <CornerDownLeft size={14} strokeWidth={2.8} />
                      <span>ENTER</span>
                    </span>
                  ) : (
                    key
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
