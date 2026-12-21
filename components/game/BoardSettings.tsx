import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeftRight, Copy, GalleryHorizontalEnd, Layers, Play, RotateCw, TriangleAlert, Trophy, Zap, type LucideIcon } from 'lucide-react';
import { BOOLEAN_SETTING_KEYS, BOOLEAN_SETTING_LABELS, SETTING_DESCRIPTIONS, type BooleanSettingKey, type GameSettings } from '@/lib/game/settings';
import { cn } from '@/lib/utils';

type HelpKey = BooleanSettingKey | 'manualDraw';
const labels = { ...BOOLEAN_SETTING_LABELS, manualDraw: 'Manual penalty draws' };
const descriptions = {
  ...SETTING_DESCRIPTIONS,
  manualDraw: "Automatic penalty draws are disabled. Tap the draw pile to take the full penalty, even if you can't stack.",
};
const icons: Record<HelpKey, LucideIcon> = {
  manualDraw: TriangleAlert,
  drawStacking: Layers,
  jumpIn: Zap,
  zeroSwap: RotateCw,
  sevenSwap: ArrowLeftRight,
  forcePlay: Play,
  multipleCardPlay: Copy,
};

interface BoardSettingsProps {
  settings: GameSettings;
}

export const BoardSettings = ({ settings }: BoardSettingsProps): React.JSX.Element => {
  const [open, setOpen] = useState<HelpKey | null>(null);
  const tooltipId = useId();
  const rulesRef = useRef<HTMLDivElement>(null);
  const { startingHandSize, scoreLimit } = settings;
  const score = scoreLimit === null ? 'Single Round' : scoreLimit === Infinity ? '∞' : `${scoreLimit} pts`;
  const enabled: HelpKey[] = [];
  for (const key of BOOLEAN_SETTING_KEYS) {
    if (!settings[key]) continue;
    enabled.push(key);
    if (key === 'drawStacking' && !settings.forcePlay) enabled.push('manualDraw');
  }

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: MouseEvent) => {
      if (!rulesRef.current?.contains(event.target as Node)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
    };
    // Disabled cards don't emit clicks; keyboard activation still needs the click listener.
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('click', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('click', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <section aria-label="Game settings" className="relative z-20 shrink-0 pt-2 text-(--cream)">
      <div role="group" aria-label="Basic settings" className="flex items-center gap-4 text-sm font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <GalleryHorizontalEnd size={17} aria-hidden="true" className="text-(--copper-light)" />
          <span className="sr-only">Starting hand: </span>{startingHandSize}<span className="sr-only"> cards</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Trophy size={17} aria-hidden="true" className="text-(--copper-light)" />
          <span className="sr-only">Score mode: </span>
          {scoreLimit === Infinity && <span className="sr-only">Endless </span>}
          {score}
        </span>
      </div>
      {enabled.length > 0 && (
        <div ref={rulesRef} role="group" aria-label="House rules" className="mt-1 flex w-fit gap-1">
          {enabled.map(key => {
            const Icon = icons[key];
            return (
              <button key={key} type="button" aria-label={labels[key]}
                aria-expanded={open === key} aria-describedby={open === key ? tooltipId : undefined}
                onClick={() => setOpen(open === key ? null : key)}
                className={cn(
                  'flex size-9 cursor-pointer items-center justify-center rounded-lg border border-(--copper-border) bg-(--felt-dark) hover:text-(--copper-light) aria-expanded:border-(--cream)',
                  key === 'manualDraw' && 'text-yellow-400'
                )}>
                <Icon aria-hidden="true" size={18} />
              </button>
            );
          })}
          {open && enabled.includes(open) && (
            <div id={tooltipId} role="tooltip"
              className="absolute bottom-full left-0 z-50 w-full max-w-xs rounded-lg border border-(--copper-border) bg-(--felt-dark) px-3 py-2 text-sm shadow-lg">
              <strong className="block text-(--copper-light)">{labels[open]}</strong>{' '}
              {descriptions[open]}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
