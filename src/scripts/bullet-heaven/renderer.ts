import {
  ENEMIES,
  ENEMY_BULLET,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  enemyTypes,
} from '../../data/bullet-heaven/config';
import { BULLET_BURST, GEM_HEAL } from './engine';
import type { EnemyType } from '../../data/bullet-heaven/config';
import type { Engine } from './engine';

export interface Stick {
  active: boolean;
  originX: number;
  originY: number;
  x: number;
  y: number;
  range: number;
}

const WALK_FRAMES = 2;
const TILE = 256;
const BACKGROUND_COLOR = '#0b0f19';
const CYAN = '#00f2fe';

interface Sprite {
  image: HTMLCanvasElement;
  size: number;
}

/**
 * 同じ形を毎回描くと重いため、最初に1枚ずつ画像にしておき、ゲーム中は貼るだけにする。
 */
export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private scale = 0;
  private enemySprites: Sprite[][] = [];
  private flashSprites: Sprite[] = [];
  private bulletSprites: Sprite[] = [];
  private playerSprite!: Sprite;
  private orbitSprite!: Sprite;
  private enemyBulletSprite!: Sprite;
  private gemSprites: Sprite[] = [];
  private healSprite!: Sprite;
  private starLayers: Sprite[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }

  /** 表示の大きさに合わせて解像度を決める。高解像度の画面でも、描く量は2倍までに抑える */
  resize() {
    const displayRate = (this.canvas.getBoundingClientRect().width || VIEW_WIDTH) / VIEW_WIDTH;
    const scale = Math.min(2, Math.max(1, displayRate * window.devicePixelRatio));
    if (Math.abs(scale - this.scale) < 0.01) return;
    this.scale = scale;
    this.canvas.width = Math.round(VIEW_WIDTH * scale);
    this.canvas.height = Math.round(VIEW_HEIGHT * scale);
    this.createSprites();
  }

  private sprite(size: number, draw: (c: CanvasRenderingContext2D) => void): Sprite {
    const image = document.createElement('canvas');
    image.width = image.height = Math.ceil(size * this.scale);
    const c = image.getContext('2d')!;
    c.scale(this.scale, this.scale);
    c.translate(size / 2, size / 2);
    draw(c);
    return { image, size };
  }

  // 自機・敵・弾・回復の形と色は、レトロシューティング（createGameTextures）にそろえている
  private createSprites() {
    this.enemySprites = enemyTypes.map((type) =>
      Array.from({ length: WALK_FRAMES }, (_, frame) =>
        this.enemy(type, ENEMIES[type].color, frame),
      ),
    );
    // 真っ白にすると、大群に当てたときに画面がちらつくため、元の色を明るくするだけにする
    this.flashSprites = enemyTypes.map((type) =>
      this.enemy(type, `color-mix(in srgb, ${ENEMIES[type].color}, white 50%)`, 0),
    );
    this.playerSprite = this.sprite(44, (c) => {
      c.scale(0.8, 0.8);
      c.translate(-22, -24);
      polygon(c, '#ff8c00', [17, 36, 27, 36, 22, 48]);
      polygon(c, '#ffeb3b', [19, 36, 25, 36, 22, 44]);
      polygon(c, '#00d2ff', [22, 2, 42, 32, 32, 34, 22, 38, 12, 34, 2, 32]);
      polygon(c, '#ffffff', [22, 6, 30, 28, 14, 28]);
      circle(c, 22, 18, 5, CYAN);
    });
    this.bulletSprites = [
      this.laser(16, 5, CYAN),
      this.sprite(12, (c) => {
        circle(c, 0, 0, 5, '#ffd700');
        circle(c, 0, 0, 2.5, '#ffffff');
      }),
      this.laser(34, 8, '#22c55e'),
    ];
    this.orbitSprite = this.sprite(22, (c) => {
      circle(c, 0, 0, 10, CYAN);
      circle(c, 0, 0, 5, '#ffffff');
    });
    this.enemyBulletSprite = this.sprite(16, (c) => {
      circle(c, 0, 0, ENEMY_BULLET.radius, '#ef4444');
      circle(c, 0, 0, ENEMY_BULLET.radius / 2, '#ffffff');
    });
    this.gemSprites = [this.gem(5.5, '#00bfff'), this.gem(7, '#86efac'), this.gem(8.5, '#ffd700')];
    this.healSprite = this.sprite(28, (c) => {
      circle(c, 0, 0, 13, '#22c55e');
      c.fillStyle = '#ffffff';
      c.fillRect(-3, -8, 6, 16);
      c.fillRect(-8, -3, 16, 6);
    });
    this.starLayers = [this.stars(26, 2, 0.45), this.stars(9, 3, 0.8)];
  }

  private enemy(type: EnemyType, color: string, frame: number) {
    const { radius } = ENEMIES[type];
    const size = radius * 2.8;
    if (type === 'shooter') {
      return this.sprite(size, (c) => {
        c.scale(size / 52, size / 52);
        c.translate(-24, -13);
        circle(c, 24, 10, 8, CYAN);
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(24, 16, 23, 7, 0, 0, Math.PI * 2);
        c.fill();
        for (const x of [12, 24, 36]) circle(c, x, 16, 3, frame === 0 ? '#ffeb3b' : '#ffffff');
      });
    }
    const isCrab = type === 'quick';
    return this.sprite(size, (c) => {
      c.scale(size / 42, size / 42);
      c.translate(-18, -16);
      c.fillStyle = color;
      const body = isCrab
        ? [6, 0, 24, 24, 0, 8, 36, 10, 4, 18, 28, 8]
        : [8, 0, 20, 24, 0, 6, 36, 12, 4, 18, 28, 8];
      // 足（はさみ）の位置を1コマごとに変えて、歩いているように見せる
      const limbs = isCrab
        ? [0, frame * 5, 6, 8, 30, frame * 5, 6, 8]
        : [2 + frame * 3, 26, 8, 6, 14, 26, 8, 6 - frame * 3, 26 - frame * 3, 26, 8, 6];
      rects(c, [...body, ...limbs]);
      const eyeY = isCrab ? 6 : 8;
      c.fillStyle = '#ffffff';
      rects(c, [8, eyeY, 6, 6, 22, eyeY, 6, 6]);
      c.fillStyle = '#000000';
      rects(c, [10, eyeY + 2, 3, 3, 24, eyeY + 2, 3, 3]);
    });
  }

  /** 右向きに描き、貼るときに進む向きへ回す */
  private laser(length: number, width: number, color: string) {
    return this.sprite(length + 4, (c) => {
      c.fillStyle = color;
      c.fillRect(-length / 2, -width / 2, length, width);
      c.fillStyle = '#ffffff';
      c.fillRect(-length / 2 + 2, -width / 4, length - 4, width / 2);
    });
  }

  /** 背景の星と見分けられるよう、まわりを淡く光らせる */
  private gem(size: number, color: string) {
    const glowRadius = size * 2.4;
    return this.sprite(glowRadius * 2, (c) => {
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, glowRadius);
      glow.addColorStop(0, `${color}80`);
      glow.addColorStop(1, `${color}00`);
      circle(c, 0, 0, glowRadius, glow);
      polygon(c, color, [0, -size * 1.2, size, 0, 0, size * 1.2, -size, 0]);
    });
  }

  private stars(count: number, size: number, alpha: number) {
    return this.sprite(TILE, (c) => {
      c.fillStyle = '#ffffff';
      for (let i = 0; i < count; i++) {
        c.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
        // 端にかかると継ぎ目で欠けるため、内側にだけ置く
        const position = () => (Math.random() - 0.5) * (TILE - size * 2);
        c.fillRect(position(), position(), size, size);
      }
    });
  }

  draw(engine: Engine, stick: Stick) {
    const { context: c } = this;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const originX = VIEW_WIDTH / 2 - engine.player.x;
    const originY = VIEW_HEIGHT / 2 - engine.player.y;

    this.drawBackground(originX, originY);
    this.drawRipple(engine, originX, originY);
    this.drawGems(engine, originX, originY);
    this.drawEnemies(engine, originX, originY);
    this.drawParticles(engine, originX, originY);
    this.drawBullets(engine, originX, originY);
    this.drawPlayer(engine);
    this.drawEnemyBullets(engine, originX, originY);
    this.drawTexts(engine, originX, originY);
    if (stick.active) this.drawStick(stick);
  }

  private paste(sprite: Sprite, x: number, y: number) {
    const half = sprite.size / 2;
    if (x < -half || y < -half || x > VIEW_WIDTH + half || y > VIEW_HEIGHT + half) return;
    this.context.drawImage(sprite.image, x - half, y - half, sprite.size, sprite.size);
  }

  private pasteRotated(sprite: Sprite, x: number, y: number, angle: number) {
    const { context: c } = this;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.drawImage(sprite.image, -sprite.size / 2, -sprite.size / 2, sprite.size, sprite.size);
    c.restore();
  }

  private drawBackground(originX: number, originY: number) {
    const { context: c } = this;
    c.fillStyle = BACKGROUND_COLOR;
    c.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    this.starLayers.forEach((layer, i) => {
      // 奥の星ほどゆっくり動かして、進んでいる感じを出す
      const depth = i === 0 ? 0.5 : 1;
      const startX = wrap(originX * depth) - TILE;
      const startY = wrap(originY * depth) - TILE;
      for (let y = startY; y < VIEW_HEIGHT; y += TILE) {
        for (let x = startX; x < VIEW_WIDTH; x += TILE) c.drawImage(layer.image, x, y, TILE, TILE);
      }
    });
  }

  private drawRipple({ ripple }: Engine, originX: number, originY: number) {
    if (!ripple.active) return;
    const { context: c } = this;
    c.globalAlpha = 1 - (ripple.radius / ripple.maxRadius) * 0.7;
    c.strokeStyle = CYAN;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(ripple.x + originX, ripple.y + originY, ripple.radius, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  }

  private drawGems({ gems }: Engine, originX: number, originY: number) {
    const { x, y, value, kind } = gems.data;
    for (let i = 0; i < gems.count; i++) {
      let sprite = this.gemSprites[0];
      if (kind[i] === GEM_HEAL) sprite = this.healSprite;
      else if (value[i] >= 4) sprite = this.gemSprites[2];
      else if (value[i] >= 3) sprite = this.gemSprites[1];
      this.paste(sprite, x[i] + originX, y[i] + originY);
    }
  }

  private drawEnemies({ enemies, time }: Engine, originX: number, originY: number) {
    const { x, y, type, flash, phase } = enemies.data;
    for (let i = 0; i < enemies.count; i++) {
      const frame = Math.floor(time * 3 + phase[i]) % WALK_FRAMES;
      const sprite = flash[i] > 0 ? this.flashSprites[type[i]] : this.enemySprites[type[i]][frame];
      this.paste(sprite, x[i] + originX, y[i] + originY);
    }
  }

  private drawPlayer(engine: Engine) {
    const { player, orbitLevel } = engine;
    const { context: c } = this;
    const x = VIEW_WIDTH / 2;
    const y = VIEW_HEIGHT / 2;
    c.globalAlpha = player.invincible > 0 ? 0.55 : 1;
    this.pasteRotated(this.playerSprite, x, y, Math.atan2(player.dirY, player.dirX) + Math.PI / 2);
    c.globalAlpha = 1;

    c.fillStyle = '#0d1526';
    c.fillRect(x - 20, y + 26, 40, 5);
    const rate = player.hp / player.maxHp;
    c.fillStyle = rate > 0.35 ? '#22c55e' : '#ef4444';
    c.fillRect(x - 19, y + 27, 38 * rate, 3);

    if (!orbitLevel) return;
    for (let n = 0; n < orbitLevel.count; n++) {
      const angle = engine.orbitAngle + (n / orbitLevel.count) * Math.PI * 2;
      this.paste(
        this.orbitSprite,
        x + Math.cos(angle) * orbitLevel.radius,
        y + Math.sin(angle) * orbitLevel.radius,
      );
    }
  }

  private drawBullets({ bullets }: Engine, originX: number, originY: number) {
    const b = bullets.data;
    for (let i = 0; i < bullets.count; i++) {
      const x = b.x[i] + originX;
      const y = b.y[i] + originY;
      const sprite = this.bulletSprites[b.kind[i]];
      if (b.kind[i] === BULLET_BURST) this.paste(sprite, x, y);
      else this.pasteRotated(sprite, x, y, Math.atan2(b.vy[i], b.vx[i]));
    }
  }

  private drawEnemyBullets({ enemyBullets }: Engine, originX: number, originY: number) {
    const e = enemyBullets.data;
    for (let i = 0; i < enemyBullets.count; i++) {
      this.paste(this.enemyBulletSprite, e.x[i] + originX, e.y[i] + originY);
    }
  }

  private drawParticles({ particles }: Engine, originX: number, originY: number) {
    const { context: c } = this;
    const { x, y, life, type } = particles.data;
    for (let i = 0; i < particles.count; i++) {
      c.fillStyle = ENEMIES[enemyTypes[type[i]]].color;
      const size = 2 + life[i] * 12;
      c.fillRect(x[i] + originX - size / 2, y[i] + originY - size / 2, size, size);
    }
  }

  private drawTexts({ texts }: Engine, originX: number, originY: number) {
    const { context: c } = this;
    const { x, y, value } = texts.data;
    c.font = 'bold 13px sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    for (let i = 0; i < texts.count; i++) {
      c.fillText(String(value[i]), x[i] + originX, y[i] + originY);
    }
  }

  private drawStick(stick: Stick) {
    const { context: c } = this;
    c.globalAlpha = 0.28;
    circle(c, stick.originX, stick.originY, stick.range, '#ffffff');
    c.globalAlpha = 0.6;
    circle(c, stick.x, stick.y, stick.range * 0.43, '#ffffff');
    c.globalAlpha = 1;
  }
}

function circle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
}

/** x, y, x, y… の順に並べた点を結んで塗る */
function polygon(c: CanvasRenderingContext2D, color: string, points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
}

/** x, y, 幅, 高さ… の順に並べた四角を塗る */
function rects(c: CanvasRenderingContext2D, values: number[]) {
  for (let i = 0; i < values.length; i += 4) {
    c.fillRect(values[i], values[i + 1], values[i + 2], values[i + 3]);
  }
}

function wrap(value: number) {
  return ((value % TILE) + TILE) % TILE;
}
