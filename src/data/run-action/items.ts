const shoesImg = new URL(
  '../../assets/games/run-action/images/item/shoes_sneaker.png',
  import.meta.url,
).href;
const coinDoubleImg = new URL(
  '../../assets/games/run-action/images/item/coin_double.svg',
  import.meta.url,
).href;
const magnetImg = new URL('../../assets/games/run-action/images/item/magnet.svg', import.meta.url)
  .href;

export interface ShopItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  /** 3つの目標を達成すると入荷するステージ。最初から買える商品には書かない */
  requiredStage?: number;
  img: string;
}

export const ITEM_DB: ShopItem[] = [
  {
    id: 'double_coins',
    name: 'コイン2倍',
    desc: '獲得コイン数が 2倍 に増加',
    price: 40,
    img: coinDoubleImg,
  },
  {
    id: 'double_jump',
    name: '2段ジャンプ',
    desc: '空中でもう1回ジャンプが可能になる',
    price: 80,
    img: shoesImg,
  },
  {
    id: 'magnet_coin',
    name: 'マグネット',
    desc: '近くのコインを自動引き寄せる',
    price: 120,
    requiredStage: 1,
    img: magnetImg,
  },
  {
    id: 'high_jump',
    name: 'ハイジャンプ',
    desc: '長押しでより高く跳べる',
    price: 150,
    requiredStage: 2,
    img: shoesImg,
  },
  {
    id: 'infinite_jump',
    name: '無限ジャンプ',
    desc: '空中でも何回でも連続ジャンプが可能',
    price: 250,
    requiredStage: 3,
    img: shoesImg,
  },
];
