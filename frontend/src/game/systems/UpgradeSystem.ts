import { SeededRandom } from '../core/SeededRandom';
import { PlayerUpgrades } from '../entities/Player';

export type UpgradeType = 'damage_up' | 'speed_up' | 'health_up' | 'multi_shot' | 'fast_reload' | 'regeneration' | 'critical_chance';

export interface UpgradeDefinition {
  type: UpgradeType;
  name: string;
  description: string;
  icon: string;
  maxStacks: number;
}

export const UPGRADE_DEFS: Record<UpgradeType, UpgradeDefinition> = {
  damage_up: { type: 'damage_up', name: 'Power Surge', description: '+25% damage', icon: '⚔️', maxStacks: 5 },
  speed_up: { type: 'speed_up', name: 'Velocity Boost', description: '+20% speed', icon: '🏃', maxStacks: 4 },
  health_up: { type: 'health_up', name: 'Reinforced Hull', description: '+30 max HP', icon: '💚', maxStacks: 5 },
  multi_shot: { type: 'multi_shot', name: 'Spread Fire', description: '+1 projectile', icon: '🔥', maxStacks: 3 },
  fast_reload: { type: 'fast_reload', name: 'Quick Hands', description: '-20% reload', icon: '⚡', maxStacks: 4 },
  regeneration: { type: 'regeneration', name: 'Bio Repair', description: '+1 HP/sec', icon: '💗', maxStacks: 3 },
  critical_chance: { type: 'critical_chance', name: 'Precision', description: '+10% crit', icon: '🎯', maxStacks: 5 },
};

const ALL_UPGRADES: UpgradeType[] = Object.keys(UPGRADE_DEFS) as UpgradeType[];

export class UpgradeSystem {
  public static getRandomUpgrades(
    rng: SeededRandom,
    count: number,
    currentUpgrades: UpgradeType[]
  ): UpgradeType[] {
    // Count stacks of each type
    const stacks = new Map<UpgradeType, number>();
    for (const u of currentUpgrades) {
      stacks.set(u, (stacks.get(u) || 0) + 1);
    }

    // Filter out maxed upgrades
    const available = ALL_UPGRADES.filter(u => {
      const current = stacks.get(u) || 0;
      return current < UPGRADE_DEFS[u].maxStacks;
    });

    if (available.length === 0) return ALL_UPGRADES.slice(0, count);

    const shuffled = rng.shuffle(available);
    return shuffled.slice(0, Math.min(count, shuffled.length));
  }

  public static applyUpgrade(upgrades: PlayerUpgrades, type: UpgradeType): PlayerUpgrades {
    const result = { ...upgrades };
    switch (type) {
      case 'damage_up': result.damageMultiplier += 0.25; break;
      case 'speed_up': result.speedMultiplier += 0.20; break;
      case 'health_up': result.healthBonus += 30; break;
      case 'multi_shot': result.extraProjectiles += 1; break;
      case 'fast_reload': result.reloadMultiplier -= 0.20; break;
      case 'regeneration': result.regenPerSecond += 1; break;
      case 'critical_chance': result.critChance += 0.10; break;
    }
    return result;
  }

  public static getUpgradeStacks(upgrades: UpgradeType[], type: UpgradeType): number {
    return upgrades.filter(u => u === type).length;
  }
}
