import { cn } from '@/lib/utils';

interface PlayDirectionIndicatorProps {
  direction: 1 | -1;
}

const arrowClass = 'w-8 md:w-10 transition-opacity duration-200';

export const PlayDirectionIndicator = ({ direction }: PlayDirectionIndicatorProps): React.JSX.Element => (
  <div
    role="status"
    aria-atomic="true"
    className="flex items-center justify-center gap-3 py-4 compact-board:py-0 whitespace-nowrap text-sm font-medium text-(--cream)"
  >
    <img
      src="/icons/play-direction.svg"
      alt=""
      className={cn(arrowClass, '-scale-x-100', direction === -1 ? 'opacity-100' : 'opacity-33')}
    />
    <span>
      PLAY DIRECTION<span className="sr-only">: {direction === 1 ? 'clockwise' : 'counterclockwise'}</span>
    </span>
    <img
      src="/icons/play-direction.svg"
      alt=""
      className={cn(arrowClass, direction === 1 ? 'opacity-100' : 'opacity-33')}
    />
  </div>
);
