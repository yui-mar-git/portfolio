import cloud1 from '@/assets/games/common/images/scenery/cloud-1.svg?url&no-inline';
import cloud2 from '@/assets/games/common/images/scenery/cloud-2.svg?url&no-inline';
import cloud3 from '@/assets/games/common/images/scenery/cloud-3.svg?url&no-inline';
import hills from '@/assets/games/common/images/scenery/hills.svg?url&no-inline';
import moon from '@/assets/games/common/images/scenery/moon.svg?url&no-inline';
import mountains from '@/assets/games/common/images/scenery/mountains.svg?url&no-inline';
import stars from '@/assets/games/common/images/scenery/stars.svg?url&no-inline';
import sunHigh from '@/assets/games/common/images/scenery/sun-high.svg?url&no-inline';
import sunSetting from '@/assets/games/common/images/scenery/sun-setting.svg?url&no-inline';
import trees from '@/assets/games/common/images/scenery/trees.svg?url&no-inline';

/** 背景の絵。山・丘・木・雲は白で描いてあり、時間帯の色を掛けて使う */
export const SCENERY_IMAGES = {
  sunHigh,
  sunSetting,
  moon,
  stars,
  mountains,
  hills,
  trees,
  cloud1,
  cloud2,
  cloud3,
};

export const CLOUD_KEYS = ['cloud1', 'cloud2', 'cloud3'] as const;

/** 時間帯ごとの色。敵や味方より目立たないよう、空に近い控えめな色にする */
export const SCENERY_COLORS = {
  day: { mountains: 0x86b3c9, hills: 0x7db08c, trees: 0x5a9068, cloud: 0xffffff },
  evening: { mountains: 0xb87a68, hills: 0x9c705a, trees: 0x745544, cloud: 0xffd9c2 },
  night: { mountains: 0x26345a, hills: 0x223150, trees: 0x1b2942, cloud: 0x62709c },
};
