export const COIN = 100_000_000n;
export const MAX_SUPPLY = 21_000_000n * COIN;
export const INITIAL_BLOCK_REWARD = 50n * COIN;
export const HALVING_INTERVAL = 210_000;
export const TARGET_BLOCK_SECONDS = 600;
export const INITIAL_DIFFICULTY = 3;

export function blockReward(height: number): bigint {
  const halvings = Math.floor(height / HALVING_INTERVAL);
  if (halvings >= 64) return 0n;
  return INITIAL_BLOCK_REWARD >> BigInt(halvings);
}

export function formatZcn(units: bigint): string {
  const whole = units / COIN;
  const fraction = (units % COIN).toString().padStart(8, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}
