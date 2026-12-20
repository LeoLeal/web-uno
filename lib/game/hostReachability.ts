import type { WebrtcProvider, WebrtcProviderEvents } from 'y-webrtc';

interface PeerLinks {
  peerId: string;
  neighbors: string[];
}

// Presence alone can outlive a network interruption. Follow the links reported
// by each reachable player, without treating a cycle of isolated tabs as a host.
const hasHostRoute = (
  provider: WebrtcProvider,
  hostId: unknown,
  neighbors: string[],
): boolean => {
  if (!neighbors.length) return false;
  const { awareness } = provider;
  if (hostId === awareness.clientID) return true;
  const states = awareness.getStates();
  if (typeof hostId !== 'number') return false;
  const hostPeerId = states.get(hostId)?.roomLinks?.peerId;
  if (typeof hostPeerId !== 'string') return false;
  if (neighbors.includes(hostPeerId)) return true;

  const routes = new Map<string, string[]>();
  states.forEach((state, id) => {
    const links = state.roomLinks;
    if (id !== awareness.clientID && typeof links?.peerId === 'string' && Array.isArray(links.neighbors)) {
      routes.set(links.peerId, links.neighbors);
    }
  });
  // Set.forEach also visits newly added peers, once per peer.
  const reachable = new Set(neighbors);
  reachable.forEach(peer => {
    for (const next of routes.get(peer) ?? []) reachable.add(next);
  });
  return reachable.has(hostPeerId);
};

/** Share ephemeral transport links independently of the player's lobby identity. */
export const observeHostReachability = (
  provider: WebrtcProvider,
  getHostId: () => unknown,
  onLost: () => void,
): (() => void) => {
  const { awareness } = provider;
  let neighbors: string[] = [];
  let reachable = false;
  let disposed = false;

  const check = () => {
    const previous = reachable;
    reachable = hasHostRoute(provider, getHostId(), neighbors);
    if (previous && !reachable) onLost();
  };

  const publish = () => {
    const room = provider.room;
    if (!room || disposed) return;
    neighbors = Array.from(room.bcConns);
    room.webrtcConns.forEach((connection, id) => {
      if (connection.connected) neighbors.push(id);
    });
    const links: PeerLinks = { peerId: room.peerId, neighbors };
    awareness.setLocalStateField('roomLinks', links);
  };

  const onPeers: WebrtcProviderEvents['peers'] = ({ added, removed }) => {
    // y-webrtc announces a peer before its data channel is open.
    for (const id of added) {
      const connection = provider.room?.webrtcConns.get(id);
      if (connection && !connection.connected) connection.peer.once('connect', publish);
    }
    const previouslyReachable = reachable;
    publish();
    // A second interruption must invalidate any outstanding host confirmation,
    // even if the first connection never finished synchronizing.
    if (removed.length && !previouslyReachable && !reachable) onLost();
  };

  awareness.on('change', check);
  provider.on('peers', onPeers);
  return () => {
    disposed = true;
    provider.off('peers', onPeers);
    awareness.off('change', check);
  };
};
