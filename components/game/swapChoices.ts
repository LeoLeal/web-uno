export interface SwapOpponent {
  clientId: number;
  name: string;
  avatar: string;
  playerNumber?: number;
  cardCount: number;
  isDisconnected: boolean;
}

export const getSwapChoices = (opponents: SwapOpponent[]): SwapOpponent[] =>
  opponents
    .filter(player => player.playerNumber !== undefined && !player.isDisconnected && player.cardCount > 0)
    .sort((a, b) => a.playerNumber! - b.playerNumber!);
