import { useState } from 'react';
import { GameId } from '../types/store';

interface GameArtworkProps {
  gameId: GameId;
  name: string;
  imagePath?: string;
  className?: string;
}

export function GameArtwork({ gameId, name, imagePath, className = '' }: GameArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (gameId === GameId.GENSHIN_IMPACT || !imagePath || failed) {
    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-[#151821] flex items-center justify-center ${className}`}
        role="img"
        aria-label={`${name} artwork`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(234,88,12,0.22),transparent_62%)]"
        />
        <svg
          viewBox="0 0 400 300"
          className="w-full h-full relative z-10"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="gemCore" x1="200" y1="62" x2="200" y2="238" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDBA74" />
              <stop offset="48%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>
            <linearGradient id="gemSide" x1="120" y1="150" x2="280" y2="150" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="50%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <circle cx="200" cy="150" r="96" stroke="#2D3446" strokeWidth="1.2" />
          <circle cx="200" cy="150" r="72" stroke="#3B4256" strokeWidth="1" strokeDasharray="5 6" />
          <path d="M200 44L228 122L306 150L228 178L200 256L172 178L94 150L172 122L200 44Z" fill="url(#gemSide)" stroke="#475569" strokeWidth="1.2" />
          <path d="M200 68L221 129L282 150L221 171L200 232L179 171L118 150L179 129L200 68Z" fill="url(#gemCore)" />
          <path d="M200 68L200 232M118 150L282 150" stroke="#FFF7ED" strokeOpacity="0.45" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={imagePath}
      alt={`${name} key art`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
