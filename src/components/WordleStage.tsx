import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, HelpCircle } from 'lucide-react';
import { AnimeEntry } from '../types';
import { drawPixelateStage } from '../utils/pixelCanvas';

export const WORDLE_POINTS: Record<number, number> = {
  1: 100,
  2: 75,
  3: 50,
  4: 25,
  5: 10,
};

interface WordleStageProps {
  targetAnime: AnimeEntry;
  imagePath: string;
  seed: number;
  guesses: AnimeEntry[];
  roundStatus: 'guessing' | 'won' | 'lost';
}

export const WordleStage: React.FC<WordleStageProps> = ({
  targetAnime,
  imagePath,
  seed,
  guesses,
  roundStatus,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setImgEl(img);
    };
    const resolvedSrc = /^https?:\/\//i.test(imagePath)
      ? `/img-proxy?url=${encodeURIComponent(imagePath)}`
      : imagePath;
    img.src = resolvedSrc;
    return () => {
      cancelled = true;
    };
  }, [imagePath]);

  const stage: 1 | 2 | 3 | 4 =
    roundStatus !== 'guessing'
      ? 4
      : guesses.length === 0
        ? 1
        : guesses.length <= 2
          ? 2
          : 3;

  useEffect(() => {
    if (imgEl && canvasRef.current) {
      drawPixelateStage(canvasRef.current, imgEl, stage, seed);
    }
  }, [imgEl, stage, seed]);

  const targetYear = targetAnime.year || 0;
  const targetLen = targetAnime.titleEnglish.length;
  const attemptNum = Math.min(5, guesses.length + 1);

  return (
    <div className="wordle-stage-wrap">
      <div className="wordle-top-clues">
        <div className="wordle-mini-preview">
          <canvas
            ref={canvasRef}
            width={320}
            height={180}
            className="wordle-mini-canvas"
          />
          <span className="wordle-mini-tag">
            {roundStatus === 'guessing'
              ? `ATTEMPT ${attemptNum}/5 · ${WORDLE_POINTS[attemptNum]} PTS`
              : 'REVEALED'}
          </span>
        </div>

        <div className="wordle-clue-chips">
          <div className="wordle-clue-heading">
            <HelpCircle size={14} strokeWidth={2.8} />
            <span>UNLOCKED CLUES</span>
          </div>
          <div className="clue-badges-row">
            <span className="clue-badge is-unlocked">
              PIXEL CLUE #{stage}
            </span>
            <span className={`clue-badge ${guesses.length >= 1 || roundStatus !== 'guessing' ? 'is-unlocked' : ''}`}>
              {guesses.length >= 1 || roundStatus !== 'guessing'
                ? `STARTS WITH: "${targetAnime.titleEnglish[0].toUpperCase()}"`
                : 'STARTS WITH: ? (Guess 1)'}
            </span>
            <span className={`clue-badge ${guesses.length >= 2 || roundStatus !== 'guessing' ? 'is-unlocked' : ''}`}>
              {guesses.length >= 2 || roundStatus !== 'guessing'
                ? `GENRE: ${targetAnime.genres[0] || 'Anime'}`
                : 'GENRE: ? (Guess 2)'}
            </span>
            <span className={`clue-badge ${guesses.length >= 3 || roundStatus !== 'guessing' ? 'is-unlocked' : ''}`}>
              {guesses.length >= 3 || roundStatus !== 'guessing'
                ? `YEAR: ${targetAnime.year || 'N/A'}`
                : 'YEAR: ? (Guess 3)'}
            </span>
          </div>
        </div>
      </div>

      <div className="wordle-table">
        <div className="wordle-row wordle-head">
          <span>ANIME GUESS</span>
          <span>YEAR</span>
          <span>GENRES</span>
          <span>LENGTH</span>
        </div>

        {guesses.length === 0 ? (
          <div className="wordle-empty">
            Type an anime below! Every guess gives Year, Genre &amp; Length clues + sharpens the pixel preview.
          </div>
        ) : (
          guesses.map((g) => {
            const gYear = g.year || 0;
            const yearExact = gYear === targetYear && targetYear > 0;
            const yearClose =
              !yearExact && targetYear > 0 && gYear > 0 && Math.abs(gYear - targetYear) <= 3;

            const sharedGenres = g.genres.filter((gen) =>
              targetAnime.genres.includes(gen)
            );
            const genresExact =
              sharedGenres.length === targetAnime.genres.length &&
              g.genres.length === targetAnime.genres.length;

            const gLen = g.titleEnglish.length;
            const lenExact = gLen === targetLen;
            const lenClose = !lenExact && Math.abs(gLen - targetLen) <= 3;

            return (
              <div key={g.id} className="wordle-row">
                <span className="wordle-cell cell-title">{g.titleEnglish}</span>

                <span
                  className={`wordle-cell ${
                    yearExact ? 'cell-green' : yearClose ? 'cell-amber' : 'cell-dark'
                  }`}
                >
                  <span>{gYear || '—'}</span>
                  {!yearExact && targetYear > 0 && gYear > 0 && (
                    gYear < targetYear ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                  )}
                  {yearExact && <Check size={13} />}
                </span>

                <span
                  className={`wordle-cell cell-genres ${
                    genresExact
                      ? 'cell-green'
                      : sharedGenres.length > 0
                        ? 'cell-amber'
                        : 'cell-dark'
                  }`}
                >
                  {g.genres.slice(0, 2).join(', ') || '—'}
                </span>

                <span
                  className={`wordle-cell ${
                    lenExact ? 'cell-green' : lenClose ? 'cell-amber' : 'cell-dark'
                  }`}
                >
                  <span>{gLen} ch</span>
                  {!lenExact && (gLen < targetLen ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                  {lenExact && <Check size={13} />}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
