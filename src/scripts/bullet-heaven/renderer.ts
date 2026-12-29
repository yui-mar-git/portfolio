import {
  ENEMIES,
  ENEMY_BULLET,
  PLAYER,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  enemyTypes,
} from '../../data/bullet-heaven/config';
import { BULLET_LANCE, GEM_HEAL } from './engine';
import type { Engine } from './engine';

export interface Stick {
  active: boolean;
  originX: number;
  originY: number;
  x: number;
  y: number;
}

const SQUASH_FRAMES = 6;
const TILE = 96;
const PLAYER_COLOR = '#fff6e0';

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
  private background!: Sprite;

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

  private createSprites() {
    this.enemySprites = enemyTypes.map((type) =>
      Array.from({ length: SQUASH_FRAMES }, (_, frame) => {
        const squash = Math.sin((frame / SQUASH_FRAMES) * Math.PI * 2) * 0.09;
        return this.blob(ENEMIES[type].radius, ENEMIES[type].color, squash, type === 'boss');
      }),
    );
    // 真っ白にすると、大群に当てたときに画面がちらつくため、元の色を明るくするだけにする
    this.flashSprites = enemyTypes.map((type) =>
      this.blob(
        ENEMIES[type].radius,
        `color-mix(in srgb, ${ENEMIES[type].color}, white 45%)`,
        0.06,
      ),
    );
    this.playerSprite = this.sprite(48, (c) => {
      circle(c, 0, 0, PLAYER.radius + 2, '#2b3a67');
      circle(c, 0, 0, PLAYER.radius, PLAYER_COLOR);
      c.fillStyle = '#ff7a59';
      c.fillRect(-PLAYER.radius + 1, 4, PLAYER.radius * 2 - 2, 4);
      circle(c, -4, -2, 1.8, '#2b3a67');
      circle(c, 4, -2, 1.8, '#2b3a67');
    });
    this.bulletSprites = [
      this.glow(6, '#7fe3ff'),
      this.glow(5, '#ffe27a'),
      this.sprite(40, (c) => {
        c.fillStyle = '#b7f5d2';
        c.beginPath();
        c.moveTo(18, 0);
        c.lineTo(-6, 6);
        c.lineTo(-14, 0);
        c.lineTo(-6, -6);
        c.fill();
      }),
    ];
    this.orbitSprite = this.glow(9, '#c9b6ff');
    this.enemyBulletSprite = this.sprite(20, (c) => {
      circle(c, 0, 0, ENEMY_BULLET.radius + 2, '#ff3b3b');
      circle(c, 0, 0, ENEMY_BULLET.radius - 2, '#ffffff');
    });
    this.gemSprites = [this.gem(4, '#6fd3ff'), this.gem(5.5, '#8ff0a4'), this.gem(7, '#ffd166')];
    this.healSprite = this.sprite(24, (c) => {
      circle(c, 0, 0, 10, '#ffffff');
      c.fillStyle = '#e2574c';
      c.fillRect(-2, -6, 4, 12);
      c.fillRect(-6, -2, 12, 4);
    });
    this.background = this.sprite(TILE, (c) => {
      c.fillStyle = '#1b2742';
      c.fillRect(-TILE / 2, -TILE / 2, TILE, TILE);
      circle(c, -24, -24, 2, '#2b3b60');
      circle(c, 24, 24, 2, '#2b3b60');
      circle(c, 22, -26, 7, '#1f2d4d');
    });
  }

  private blob(radius: number, color: string, squash: number, angry = false) {
    return this.sprite(radius * 2.6, (c) => {
      c.scale(1 + squash, 1 - squash);
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, 0, radius, radius * 0.94, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgb(255 255 255 / 35%)';
      c.beginPath();
      c.ellipse(-radius * 0.35, -radius * 0.45, radius * 0.28, radius * 0.16, -0.6, 0, Math.PI * 2);
      c.fill();
      for (const side of [-1, 1]) {
        circle(c, side * radius * 0.34, 0, radius * 0.13, '#1b2742');
        if (!angry) continue;
        c.strokeStyle = '#1b2742';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(side * radius * 0.55, -radius * 0.32);
        c.lineTo(side * radius * 0.16, -radius * 0.18);
        c.stroke();
      }
    });
  }

  private glow(radius: number, color: string) {
    return this.sprite(radius * 3, (c) => {
      c.globalAlpha = 0.35;
      circle(c, 0, 0, radius * 1.4, color);
      c.globalAlpha = 1;
      circle(c, 0, 0, radius * 0.9, color);
      circle(c, 0, 0, radius * 0.45, '#ffffff');
    });
  }

  private gem(size: number, color: string) {
    return this.sprite(size * 3, (c) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, -size * 1.2);
      c.lineTo(size, 0);
      c.lineTo(0, size * 1.2);
      c.lineTo(-size, 0);
      c.fill();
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

  private drawBackground(originX: number, originY: number) {
    const startX = (((originX % TILE) + TILE) % TILE) - TILE;
    const startY = (((originY % TILE) + TILE) % TILE) - TILE;
    for (let y = startY; y < VIEW_HEIGHT; y += TILE) {
      for (let x = startX; x < VIEW_WIDTH; x += TILE) {
        // 継ぎ目に線が出ないよう、1px だけ重ねる
        this.context.drawImage(this.background.image, x, y, TILE + 1, TILE + 1);
      }
    }
  }

  private drawRipple({ ripple }: Engine, originX: number, originY: number) {
    if (!ripple.active) return;
    const { context: c } = this;
    c.globalAlpha = 1 - (ripple.radius / ripple.maxRadius) * 0.7;
    c.strokeStyle = '#7fe3ff';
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
      const frame = Math.floor(time * 9 + phase[i]) % SQUASH_FRAMES;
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
    this.paste(this.playerSprite, x, y);
    c.globalAlpha = 1;

    c.fillStyle = '#0d1526';
    c.fillRect(x - 20, y + 20, 40, 5);
    const rate = player.hp / player.maxHp;
    c.fillStyle = rate > 0.35 ? '#5ed3a4' : '#ff6b5e';
    c.fillRect(x - 19, y + 21, 38 * rate, 3);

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
    const { context: c } = this;
    const b = bullets.data;
    for (let i = 0; i < bullets.count; i++) {
      const x = b.x[i] + originX;
      const y = b.y[i] + originY;
      const sprite = this.bulletSprites[b.kind[i]];
      if (b.kind[i] !== BULLET_LANCE) {
        this.paste(sprite, x, y);
        continue;
      }
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(b.vy[i], b.vx[i]));
      c.drawImage(sprite.image, -sprite.size / 2, -sprite.size / 2, sprite.size, sprite.size);
      c.restore();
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
    circle(c, stick.originX, stick.originY, 46, '#ffffff');
    c.globalAlpha = 0.6;
    circle(c, stick.x, stick.y, 20, '#ffffff');
    c.globalAlpha = 1;
  }
}

function circle(c: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
}
