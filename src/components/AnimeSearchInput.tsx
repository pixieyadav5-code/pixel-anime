import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Send } from 'lucide-react';
import { AnimeEntry } from '../types';

interface AnimeSearchInputProps {
  allAnime: AnimeEntry[];
  disabled: boolean;
  excludedIds: number[];
  placeholder?: string;
  onGuess: (entry: AnimeEntry) => void;
}

export const AnimeSearchInput: React.FC<AnimeSearchInputProps> = ({
  allAnime,
  disabled,
  excludedIds,
  placeholder = 'Type an anime title (English or Romaji)...',
  onGuess,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    return allAnime
      .filter((entry) => !excludedIds.includes(entry.id))
      .filter((entry) => {
        const eng = entry.titleEnglish.toLowerCase();
        const rom = entry.titleRomaji.toLowerCase();
        return eng.startsWith(q) || rom.startsWith(q);
      })
      .sort((a, b) => {
        const aEng = a.titleEnglish.toLowerCase().startsWith(q) ? 0 : 1;
        const bEng = b.titleEnglish.toLowerCase().startsWith(q) ? 0 : 1;
        if (aEng !== bEng) return aEng - bEng;
        return a.titleEnglish.localeCompare(b.titleEnglish);
      })
      .slice(0, 8);
  }, [allAnime, query, excludedIds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [suggestions.length, query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const submitEntry = (entry: AnimeEntry) => {
    onGuess(entry);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submitEntry(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="search-box-wrap" ref={containerRef}>
      <div className="search-input-row">
        <div className="search-field-shell">
          <Search size={18} strokeWidth={2.8} className="search-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            disabled={disabled}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="search-input"
            autoComplete="off"
          />
        </div>
        <button
          type="button"
          className="btn-pop btn-guess"
          disabled={disabled || suggestions.length === 0}
          onClick={() => {
            if (suggestions[activeIndex]) submitEntry(suggestions[activeIndex]);
          }}
        >
          <Send size={16} strokeWidth={2.8} />
          <span>GUESS</span>
        </button>
      </div>

      {open && query.trim().length > 0 && (
        <ul className="suggestions-dropdown" role="listbox">
          {suggestions.length === 0 ? (
            <li className="suggestion-empty">No matching anime found in database.</li>
          ) : (
            suggestions.map((entry, idx) => {
              const showRomaji =
                entry.titleRomaji.toLowerCase() !== entry.titleEnglish.toLowerCase();
              return (
                <li
                  key={entry.id}
                  role="option"
                  aria-selected={idx === activeIndex}
                  className={`suggestion-item ${idx === activeIndex ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    submitEntry(entry);
                  }}
                >
                  <span className="suggestion-title">{entry.titleEnglish}</span>
                  {showRomaji && (
                    <span className="suggestion-romaji">{entry.titleRomaji}</span>
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
};
