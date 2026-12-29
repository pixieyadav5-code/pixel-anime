import React, { useEffect, useRef, useState } from 'react';
import { Eye, Sparkles, ZoomOut } from 'lucide-react';
import { ATTEMPT_POINTS, GameMode } from '../types';
import {
  drawPixelateStage,
  drawZoomStage,
  FocalPoint,
  pickFocalPoint,
} from '../utils/pixelCanvas';

interface PixelStageProps {
  mode: GameMode;
  imagePath: string;
  fallbackPaths?: string[];
  seed: number;
  stage: 1 | 2 | 3 | 4;
  attempt: 1 | 2 | 3;
  isGuessing: boolean;
  shake: boolean;
  won: boolean;
}

const STAGE_META: Record<
  'pixel' | 'pixelate',
  Record<1 | 2 | 3 | 4, { tag: string; color: string; text?: string }>
> = {
  pixel: {
    1: { tag: '1×1 PIXEL · 100 PTS', color: '#F2545B', text: '#F3F7F0' },
    2: { tag: 'ZOOMED OUT · 50 PTS', color: '#4890AD', text: '#F3F7F0' },
    3: { tag: 'FINAL ZOOM · 10 PTS', color: '#A93F55', text: '#F3F7F0' },
    4: { tag: 'FULL REVEAL', color: '#F3F7F0', text: '#231719' },
  },
  pixelate: {
    1: { tag: 'HEAVY PIXELATE · 100 PTS', color: '#F2545B', text: '#F3F7F0' },
    2: { tag: 'MEDIUM PIXELATE · 50 PTS', color: '#4890AD', text: '#F3F7F0' },
    3: { tag: 'LIGHT PIXELATE · 10 PTS', color: '#A93F55', text: '#F3F7F0' },
    4: { tag: 'FULL REVEAL', color: '#F3F7F0', text: '#231719' },
  },
};

export const PixelStage: React.FC<PixelStageProps> = ({
  mode,
  imagePath,
  fallbackPaths = [],
  seed,
  stage,
  attempt,
  isGuessing,
  shake,
  won,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const focalRef = useRef<FocalPoint | null>(null);
  const [loaded, setLoaded] = useState(false);

  const renderCanvas = (img: HTMLImageElement, focal: FocalPoint | null) => {
    if (!canvasRef.current) return;
    if (mode === 'pixelate') {
      drawPixelateStage(canvasRef.current, img, stage, seed);
    } else if (focal) {
      drawZoomStage(canvasRef.current, img, focal, stage);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    focalRef.current = null;

    const candidates = [imagePath, ...fallbackPaths.filter((p) => p !== imagePath)];
    let idx = 0;

    const tryLoad = () => {
      if (cancelled || idx >= candidates.length) return;
      const src = candidates[idx];
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        imgRef.current = img;
        const focal = pickFocalPoint(img, seed);
        focalRef.current = focal;
        setLoaded(true);
        renderCanvas(img, focal);
      };
      img.onerror = () => {
        idx += 1;
        if (idx < candidates.length) {
          tryLoad();
        } else if (!cancelled) {
          setLoaded(true);
        }
      };
      img.src = /^https?:\/\//i.test(src)
        ? `/img-proxy?url=${encodeURIComponent(src)}`
        : src;
    };

    tryLoad();

    return () => {
      cancelled = true;
    };
  }, [imagePath, seed]);

  useEffect(() => {
    if (loaded && imgRef.current) {
      renderCanvas(imgRef.current, focalRef.current);
    }
  }, [stage, mode, loaded]);

  const meta = STAGE_META[mode === 'pixel' ? 'pixel' : 'pixelate'][stage];

  return (
    <div
      className={`pixel-stage-wrapper ${shake ? 'anim-shake' : ''} ${
        won ? 'anim-pop' : ''
      }`}
    >
      <div className="stage-header">
        <span
          className="stage-pill"
          style={{ backgroundColor: meta.color, color: meta.text || '#F3F7F0' }}
        >
          {stage === 1 && <Sparkles size={14} strokeWidth={2.8} />}
          {(stage === 2 || stage === 3) && <ZoomOut size={14} strokeWidth={2.8} />}
          {stage === 4 && <Eye size={14} strokeWidth={2.8} />}
          <span>{meta.tag}</span>
        </span>

        <div className="attempt-pills-inline">
          {([1, 2, 3] as const).map((step) => {
            const isActive = isGuessing && attempt === step;
            const isPast = !isGuessing ? step <= attempt : step < attempt;
            return (
              <span
                key={step}
                className={`attempt-mini ${isActive ? 'is-active' : ''} ${
                  isPast ? 'is-used' : ''
                }`}
              >
                #{step} · {ATTEMPT_POINTS[step]}
              </span>
            );
          })}
        </div>
      </div>

      <div className="manga-viewport">
        {!loaded && <div className="viewport-loading">LOADING SCENE...</div>}
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          className={`pixel-canvas ${
            mode === 'pixel' && stage === 1
              ? 'is-one-pixel'
              : mode === 'pixelate' && stage < 4
                ? 'is-one-pixel'
                : ''
          }`}
        />
        {mode === 'pixel' && stage === 1 && loaded && (
          <div className="pixel-reticle" aria-hidden="true">
            <span className="reticle-label">1 PX</span>
          </div>
        )}
      </div>
    </div>
  );
};
