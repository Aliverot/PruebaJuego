import { PlayerUpgrades } from '../entities/Player';

export class DamageSystem {
  public static calculateDamage(baseDamage: number, upgrades: PlayerUpgrades, isCrit: boolean): number {
    let damage = baseDamage * (1 + upgrades.damageMultiplier);
    if (isCrit) damage *= 2;
    return Math.round(damage);
  }

  public static checkCritical(critChance: number): boolean {
    return Math.random() < critChance;
  }
}
