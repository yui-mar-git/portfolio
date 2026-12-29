import type { UpgradeId } from './config';

const files = import.meta.glob<string>('../../assets/games/bullet-heaven/images/upgrades/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});

/** 強化の種類に対応する絵のアドレス。ファイル名を強化の id とそろえている */
export function upgradeIcon(id: UpgradeId): string {
  return files[`../../assets/games/bullet-heaven/images/upgrades/${id}.svg`];
}
