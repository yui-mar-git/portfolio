import { CLOUD_KEYS, SCENERY_COLORS, SCENERY_IMAGES } from '../../data/common/scenery';

const CLOUD_COUNT = 5;
/** 上の記録表示に隠れない高さから、山にかからない高さまで */
const CLOUD_MIN_Y = 65;
const CLOUD_Y_RANGE = 125;
/** 太陽と月の中心 */
const LIGHT_X = 610;
const LIGHT_Y = 105;
/** 地面の動きに対する、流れる速さの割合。奥のものほど遅くする */
const SCROLL_RATES = { mountains: 0.06, hills: 0.14, trees: 0.28 };
const LAYERS = Object.keys(SCROLL_RATES);
const CLOUD_RATE_MIN = 0.08;
const CLOUD_RATE_RANGE = 0.12;

/** 白で描いた絵に色を掛ける。毎回の描画では重いので、読み込んだときに1度だけ作る */
function tintImage(image, color) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'multiply';
  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = 'destination-in';
  context.drawImage(image, 0, 0);
  return canvas;
}

function loadImage(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

async function loadScenes() {
  const entries = await Promise.all(
    Object.entries(SCENERY_IMAGES).map(async ([key, url]) => [key, await loadImage(url)]),
  );
  const images = Object.fromEntries(entries);
  const createScene = (colors) => ({
    ...Object.fromEntries(LAYERS.map((key) => [key, tintImage(images[key], colors[key])])),
    ...Object.fromEntries(CLOUD_KEYS.map((key) => [key, tintImage(images[key], colors.cloud)])),
  });
  return {
    day: { ...createScene(SCENERY_COLORS.day), light: images.sunHigh },
    night: { ...createScene(SCENERY_COLORS.night), light: images.moon, stars: images.stars },
  };
}

/** 空の色と同じく、サイトの表示が明るいときは昼、暗いときは夜の景色にする */
export function createScenery() {
  let scenes = null;
  let travelled = 0;
  let clouds = [];

  loadScenes()
    .then((loaded) => {
      scenes = loaded;
    })
    .catch((error) => console.warn('背景の絵を読み込めませんでした', error));

  function createCloud(x) {
    return {
      key: CLOUD_KEYS[Math.floor(Math.random() * CLOUD_KEYS.length)],
      x,
      y: CLOUD_MIN_Y + Math.random() * CLOUD_Y_RANGE,
      scale: 0.6 + Math.random() * 0.5,
      rate: CLOUD_RATE_MIN + Math.random() * CLOUD_RATE_RANGE,
    };
  }

  return {
    reset(viewWidth) {
      travelled = 0;
      clouds = Array.from({ length: CLOUD_COUNT }, () => createCloud(Math.random() * viewWidth));
    },

    update(scrollSpeed, viewWidth) {
      travelled += scrollSpeed;
      clouds = clouds.map((cloud) => {
        const x = cloud.x - scrollSpeed * cloud.rate;
        const width = scenes ? scenes.day[cloud.key].width * cloud.scale : 0;
        return x + width < 0 ? createCloud(viewWidth + Math.random() * 120) : { ...cloud, x };
      });
    },

    draw(ctx, viewWidth, horizonY) {
      if (!scenes) return;
      const scene = document.documentElement.dataset.theme === 'dark' ? scenes.night : scenes.day;

      if (scene.stars) ctx.drawImage(scene.stars, 0, 0);
      ctx.drawImage(
        scene.light,
        LIGHT_X - scene.light.naturalWidth / 2,
        LIGHT_Y - scene.light.naturalHeight / 2,
      );

      ctx.save();
      ctx.globalAlpha = 0.8;
      for (const { key, x, y, scale } of clouds) {
        const image = scene[key];
        ctx.drawImage(image, x, y, image.width * scale, image.height * scale);
      }
      ctx.restore();

      for (const key of LAYERS) {
        const image = scene[key];
        const offset = (travelled * SCROLL_RATES[key]) % image.width;
        // つなぎ目に細いすき間が見えないよう、描く位置を整数にする
        for (let x = -Math.round(offset); x < viewWidth; x += image.width) {
          ctx.drawImage(image, x, horizonY - image.height);
        }
      }
    },
  };
}
