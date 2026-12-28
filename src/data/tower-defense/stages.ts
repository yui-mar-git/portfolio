import type { EnemyData } from './enemies';
import { ENEMY_DB } from './enemies';

interface WaveInfo {
  enemyCount: number;
  /** 敵が出てくる間隔（ミリ秒） */
  spawnDelay: number;
}

export interface StageWaveConfig {
  stageId: number;
  name: string;
  waves: WaveInfo[];
  bgm: string;
  getEnemyForSpawn: (waveIndex: number, isLastEnemyInFinalWave: boolean) => EnemyData;
}

export const STAGE_CONFIGS: Record<number, StageWaveConfig> = {
  1: {
    stageId: 1,
    name: 'ステージ1 (初級)',
    waves: [{ enemyCount: 15, spawnDelay: 2000 }],
    bgm: 'field05',
    getEnemyForSpawn: () => ENEMY_DB.slime,
  },
  2: {
    stageId: 2,
    name: 'ステージ2 (中級)',
    waves: [
      { enemyCount: 15, spawnDelay: 2000 },
      { enemyCount: 25, spawnDelay: 1500 },
    ],
    bgm: 'field11',
    getEnemyForSpawn: (_wave, isLast) => {
      if (isLast) return ENEMY_DB.ogre;
      return Math.random() < 0.5 ? ENEMY_DB.goblin : ENEMY_DB.slime;
    },
  },
  3: {
    stageId: 3,
    name: 'ステージ3 (上級)',
    waves: [
      { enemyCount: 15, spawnDelay: 2000 },
      { enemyCount: 25, spawnDelay: 1500 },
      { enemyCount: 1, spawnDelay: 5000 }, // ボスだけ
    ],
    bgm: 'boss02',
    getEnemyForSpawn: (_wave, isLast) => {
      if (isLast) return ENEMY_DB.orc;
      return ENEMY_DB.goblin;
    },
  },
};

/** ステージが1つ進むごとに、ボス以外の敵の体力と攻撃力に足す割合 */
export const STAGE_ENEMY_BUFF = 0.6;
