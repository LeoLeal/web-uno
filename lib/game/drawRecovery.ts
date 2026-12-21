import { v4 as uuid } from 'uuid';
import type { Doc, Transaction, YMapEvent } from 'yjs';
import { readOutcomes, type DrawOutcome } from '@/lib/game/drawOutcomes';
import { readSwapOutcomes, type SwapOutcome } from '@/lib/game/swapOutcomes';

interface Confirmation {
  hostId: number;
  requestId: string;
  lastOutcomeId: string | null;
  lastSwapId?: string | null;
}

interface DrawRecovery {
  begin: () => void;
  pending: () => boolean;
  destroy: () => void;
}

/**
 * Two returning guests can sync with each other before either reaches the host.
 * A fresh host write in the same Y.Doc is causally ordered after the missed
 * outcomes, even when another player relays it.
 */
export const observeDrawRecovery = (
  doc: Doc,
  clientId: number,
  onRestore: (baseline: DrawOutcome[], swaps: SwapOutcome[]) => void,
): DrawRecovery => {
  const state = doc.getMap('gameState');
  const requests = doc.getMap<string>('drawSyncRequests');
  const confirmations = doc.getMap<Confirmation>('drawSyncConfirmations');
  const key = String(clientId);
  let pendingId: string | undefined;

  const answerRequests = (event: YMapEvent<string>) => {
    if (state.get('hostId') !== clientId) return;
    const lastOutcomeId = readOutcomes(state).at(-1)?.id ?? null;
    const lastSwapId = readSwapOutcomes(state).at(-1)?.id ?? null;
    event.keysChanged.forEach(player => {
      const requestId = requests.get(player);
      if (typeof requestId === 'string') {
        confirmations.set(player, { hostId: clientId, requestId, lastOutcomeId, lastSwapId });
      } else {
        confirmations.delete(player);
      }
    });
  };

  const acceptConfirmation = () => {
    const reply = confirmations.get(key);
    if (!pendingId || reply?.requestId !== pendingId || reply.hostId !== state.get('hostId')) return;
    pendingId = undefined;
    requests.delete(key);
    // A subsequent live draw can arrive in the same update as the confirmation.
    // If the marker has rolled out of the bounded history, every entry is new.
    const history = readOutcomes(state);
    const end = history.findIndex(event => event.id === reply.lastOutcomeId);
    const swaps = readSwapOutcomes(state);
    // Older hosts omit the marker. A null marker explicitly confirms an empty history.
    const swapEnd = reply.lastSwapId === undefined
      ? swaps.length
      : swaps.findIndex(event => event.id === reply.lastSwapId) + 1;
    onRestore(history.slice(0, end + 1), swaps.slice(0, swapEnd));
  };

  const needsConfirmation = () =>
    state.get('hostId') !== clientId && (state.has('drawOutcomes') || state.has('swapOutcomes'));

  const resumeWithoutConfirmation = (transaction: Transaction) => {
    if (!pendingId || transaction.local) return;
    // Hosts own the history. Older games without outcomes have nothing to replay.
    if (needsConfirmation()) return;
    pendingId = undefined;
    requests.delete(key);
    onRestore(readOutcomes(state), readSwapOutcomes(state));
  };

  requests.observe(answerRequests);
  confirmations.observe(acceptConfirmation);
  doc.on('afterTransaction', resumeWithoutConfirmation);
  return {
    begin: () => {
      pendingId = uuid();
      if (needsConfirmation()) requests.set(key, pendingId);
    },
    pending: () => pendingId !== undefined,
    destroy: () => {
      requests.unobserve(answerRequests);
      confirmations.unobserve(acceptConfirmation);
      doc.off('afterTransaction', resumeWithoutConfirmation);
      if (pendingId) requests.delete(key);
    },
  };
};
