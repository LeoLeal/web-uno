import { v4 as uuid } from 'uuid';
import type { Doc, Transaction, YMapEvent } from 'yjs';
import { readOutcomes, type DrawOutcome } from '@/lib/game/drawOutcomes';

interface Confirmation {
  hostId: number;
  requestId: string;
  lastOutcomeId: string | null;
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
  onRestore: (baseline: DrawOutcome[]) => void,
): DrawRecovery => {
  const state = doc.getMap('gameState');
  const requests = doc.getMap<string>('drawSyncRequests');
  const confirmations = doc.getMap<Confirmation>('drawSyncConfirmations');
  const key = String(clientId);
  let pendingId: string | undefined;

  const answerRequests = (event: YMapEvent<string>) => {
    if (state.get('hostId') !== clientId) return;
    const lastOutcomeId = readOutcomes(state).at(-1)?.id ?? null;
    event.keysChanged.forEach(player => {
      const requestId = requests.get(player);
      if (typeof requestId === 'string') {
        confirmations.set(player, { hostId: clientId, requestId, lastOutcomeId });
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
    onRestore(history.slice(0, end + 1));
  };

  const resumeWithoutConfirmation = (transaction: Transaction) => {
    if (!pendingId || transaction.local) return;
    // Hosts own the history. Older games without outcomes have nothing to replay.
    if (state.get('hostId') !== clientId && state.has('drawOutcomes')) return;
    pendingId = undefined;
    requests.delete(key);
    onRestore(readOutcomes(state));
  };

  requests.observe(answerRequests);
  confirmations.observe(acceptConfirmation);
  doc.on('afterTransaction', resumeWithoutConfirmation);
  return {
    begin: () => {
      pendingId = uuid();
      if (state.get('hostId') !== clientId && state.has('drawOutcomes')) requests.set(key, pendingId);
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
