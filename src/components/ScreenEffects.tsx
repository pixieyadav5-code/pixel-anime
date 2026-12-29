import React from 'react';

export interface ActiveFx {
  id: number;
  kind: 'win' | 'wrong' | 'zoom' | 'ko';
  label: string;
}

interface ScreenEffectsProps {
  fx: ActiveFx | null;
}

export const ScreenEffects: React.FC<ScreenEffectsProps> = ({ fx }) => {
  if (!fx) return null;

  return (
    <div key={fx.id} className={`fx-overlay fx-${fx.kind}`} aria-hidden="true">
      <div className="fx-speedlines" />
      <div className="fx-flash" />
      {fx.kind === 'win' && <div className="fx-shockwave" />}
      <div className="fx-callout">
        <span>{fx.label}</span>
      </div>
    </div>
  );
};
