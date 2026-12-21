import { useId } from 'react';
import { Modal } from '@/components/ui/Modal';
import type { SwapOpponent } from '@/components/game/swapChoices';

interface SwapTargetModalProps {
  isOpen: boolean;
  choices: SwapOpponent[];
  onSelect: (targetId: number) => void;
  onCancel: () => void;
}

export const SwapTargetModal = ({ isOpen, choices, onSelect, onCancel }: SwapTargetModalProps): React.JSX.Element => {
  const title = useId();
  return (
    <Modal isOpen={isOpen} onClose={onCancel} aria-labelledby={title} className="flex flex-col gap-4 text-(--cream)">
      <h2 id={title} className="text-center text-2xl font-bold">Swap hands</h2>
      <p className="text-center text-sm text-(--cream-dark)">Choose who gets your remaining cards when you play this 7.</p>
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
        {isOpen && choices.map(({ clientId, name, avatar, playerNumber, cardCount }) => {
          const count = `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`;
          return (
            <button
              key={clientId}
              type="button"
              aria-label={`Swap with player ${playerNumber}, ${name}, ${count}`}
              className="flex min-h-14 shrink-0 items-center gap-2 rounded-xl border border-(--copper-border) bg-(--felt-dark) px-3 py-2 hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-yellow-400"
              onClick={() => onSelect(clientId)}
            >
              <span className="text-xl">{avatar}</span>
              <span className="text-sm text-(--cream-dark)">#{playerNumber}</span>
              <span className="min-w-0 flex-1 text-left font-bold wrap-anywhere">{name}</span>
              <span className="shrink-0 text-sm">{count}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="min-h-11 shrink-0 rounded-lg font-bold hover:bg-white/10" onClick={onCancel}>
        Cancel
      </button>
    </Modal>
  );
};
