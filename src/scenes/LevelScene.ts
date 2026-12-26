import Phaser from 'phaser';
import { playMusic, duckMusic, stopMusic, levelSongId } from '../music';
import { TILE, GAME_W, GAME_H, textStyle } from '../constants';
import { LEVELS, BOSS_CHAINS, chainCount, type LevelDef, type WorldId } from '../levels';
import { Hero } from '../entities/Hero';
import { Enemy, Walker, Flyer, Jelly, type WalkerKind, type FlyerKind } from '../entities/Enemies';
import { Boss, RobotTurkey, Crocodile, RoboShark, RoboSphinx } from '../entities/Bosses';
import { Controls, resetTouch } from '../controls';
import { HERO_KINDS, type HeroKind } from '../heroes';
import { sfx, toggleMute, setJetSound } from '../audio';
import { recordLevel, type LevelResult } from '../save';
import { addBackdrop, backdropKey, scrollBackdrop, type LiveLayer } from '../backdrop';
import { Seesaw } from '../entities/Seesaw';
import { difficultySettings, type DifficultySettings } from '../difficulty';
import { EDGE_LEFT, EDGE_RIGHT, EDGE_UNDER, TOP_EDGES, FILL_EDGES, FILL_VARIANTS, rng, baseScale } from '../draw';
import { CHAIN_GLINT_FRAMES, type DecalTheme } from '../artScenes';
import { ensureMenuArt, heroKey } from '../artMenu';
import { irisClose, irisOpen } from './WipeScene';

type Sprite = Phaser.Physics.Arcade.Sprite;
type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
const SIGN_HERO: Record<string, HeroKind> = { '1': 'acorn', '2': 'dog', '3': 'cat' };
const WALKER_CHARS: Record<string, WalkerKind> = { b: 'croc', a: 'croca', k: 'crab', m: 'mummy', s: 'scarab' };
const FLYER_BY_WORLD: Record<WorldId, FlyerKind> = { 1: 'pigeon', 2: 'pigeon', 3: 'fish', 4: 'vulture' };
/** Hitbox sizes of the boss shots (their textures are bigger, to fit the glow). */
const PROJECTILE_HITBOX: Record<string, [number, number]> = { feather: [32, 12], tooth: [16, 12], orb: [20, 20] };

const DIRT_TINT: Record<WorldId, number> = { 1: 0xc08457, 2: 0xfcd34d, 3: 0xfef3c7, 4: 0xfde68a };

/** Tile indexes in each world's tileset (edge variants of the ground come after these: see autoTiles). */
const T_PLATFORM = 2;
/** Decal kinds per theme (see DECALS in artScenes). */
const DECAL_KINDS = 4;
/** Height of a checkpoint cloth's top above the floor, lowered and raised. */
const CLOTH_LOW = 26;
const CLOTH_HIGH = 61;
const T_DIRT = 3;
const T_CRACKED = 4;

export class LevelScene extends Phaser.Scene {
  levelIndex = 0;
  def!: LevelDef;
  layer!: Phaser.Tilemaps.TilemapLayer;
  player!: Hero;
  enemies!: Phaser.Physics.Arcade.Group;
  boss?: Boss;
  chainsGot = 0;
  chainsTotal = 0;
  finished = false;
  /** Level clock in ms. Starts at 0 each level and only advances while the level is running (not while paused). */
  clock = 0;
  /** Settings for the chosen difficulty, read when the level starts. */
  diff: DifficultySettings = difficultySettings();

  /** Secret gem collected this run. */
  secretFound = false;

  puffs!: Emitter;
  sparks!: Emitter;
  stars!: Emitter;
  bubbles!: Emitter;
  private dirt!: Emitter;
  private rocks!: Emitter;
  private flames!: Emitter;
  private dust!: Emitter;
  private armorBits!: Emitter;
  private wrapBits!: Emitter;
  /** Soft shadows under the hero and enemies (and fixed ones under pickups). */
  private shadows = new Map<Phaser.GameObjects.GameObject, Phaser.GameObjects.Image>();
  private chainStreak = 0;
  /** Halos and glints that follow the chains in the level. */
  private chainShine: { item: Sprite; halo: Phaser.GameObjects.Image; glint: Phaser.GameObjects.Sprite; sweep: { t: number } }[] = [];
  private lastChainAt = -1000;
  /** For the wrong-hero nudge: how long the hero has been pushing against an obstacle, and which hero it needs. */
  private stuckFor = 0;
  private stuckNeeds: HeroKind | null = null;
  private lastLaserPush = -1000;
  private rescuing = false;

  private acorns!: Phaser.Physics.Arcade.Group;
  /** Boss projectiles: they hurt the hero and break on walls. */
  private hazards!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private burst!: Phaser.Physics.Arcade.Group;
  private checkpoints!: Phaser.Physics.Arcade.StaticGroup;
  private tramps!: Phaser.Physics.Arcade.StaticGroup;
  private lasers!: Phaser.Physics.Arcade.StaticGroup;
  private controls!: Controls;
  private bg: LiveLayer[] = [];
  private seesaws: Seesaw[] = [];
  private worldW = 0;
  private worldH = 0;
  private respawn = { x: 0, y: 0 };
  private startPoint = { x: 0, y: 0 };
  private nextZap = 0;
  private startKind: HeroKind = 'acorn';
  private pendingExits: { x: number; floor: number }[] = [];
  private result: LevelResult = { newBest: false, unlockedNew: false };
  /** Game speed for the boss-defeat slow motion (1 is normal). */
  private timeScale = 1;
  private slowMoLeft = 0;
  /** Steps of the boss intro, run on the level clock so pausing holds them. */
  private introSteps: { at: number; run: () => void }[] = [];

  constructor() {
    super('Level');
  }

  init(data: { index?: number; kind?: HeroKind }): void {
    this.levelIndex = Phaser.Math.Clamp(data?.index ?? 0, 0, LEVELS.length - 1);
    this.startKind = data?.kind ?? 'acorn';
    this.clock = 0;
    this.diff = difficultySettings();
    this.chainsGot = 0;
    this.chainsTotal = 0;
    this.finished = false;
    this.secretFound = false;
    this.shadows = new Map();
    this.chainStreak = 0;
    this.chainShine = [];
    this.lastChainAt = -1000;
    this.stuckFor = 0;
    this.stuckNeeds = null;
    this.lastLaserPush = -1000;
    this.rescuing = false;
    this.boss = undefined;
    this.bg = [];
    this.seesaws = [];
    this.pendingExits = [];
    this.timeScale = 1;
    this.slowMoLeft = 0;
    this.introSteps = [];
  }

  create(): void {
    this.def = LEVELS[this.levelIndex];
    const rows = this.def.rows;
    this.worldW = rows[0].length * TILE;
    this.worldH = rows.length * TILE;
    this.chainsTotal = chainCount(this.def);

    this.createBackground();
    this.createMap(rows);
    this.createDecals(rows);
    this.createEffects();
    for (const k of ['flag', 'goal']) {
      const key = `${k}-wave`;
      const prefix = k === 'flag' ? 'flag-cloth-on' : 'goal-cloth';
      if (!this.anims.exists(key)) this.anims.create({ key, frames: [{ key: `${prefix}-0` }, { key: `${prefix}-1` }], frameRate: 4, repeat: -1 });
    }

    this.enemies = this.physics.add.group();
    this.acorns = this.physics.add.group({ allowGravity: false });
    this.hazards = this.physics.add.group({ allowGravity: false });
    this.pickups = this.physics.add.group({ allowGravity: false, immovable: true });
    this.burst = this.physics.add.group({ bounceY: 0.45, collideWorldBounds: true });
    this.checkpoints = this.physics.add.staticGroup();
    this.tramps = this.physics.add.staticGroup();
    this.lasers = this.physics.add.staticGroup();

    this.spawnEntities(rows);
    this.player = new Hero(this, this.respawn.x, this.respawn.y, this.startKind);
    this.createColliders();
    for (const e of this.pendingExits) this.createExit(e.x, e.floor);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.setDeadzone(120, 80);
    // The iris opens on the hero (and follows them if they move while it opens).
    irisOpen(this, () => ({ x: this.player.x - cam.scrollX, y: this.player.y - cam.scrollY }), false);

    this.controls = new Controls(this);
    this.events.on('resume', this.onResume, this);
    // Switching tabs or putting the tablet to sleep pauses the game, with no buttons left held down.
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.onHidden, this);
    this.events.on('postupdate', this.updateShadows, this);
    this.events.on('postupdate', this.updateChainShine, this);
    this.events.once('shutdown', () => {
      this.events.off('resume', this.onResume, this);
      this.events.off('postupdate', this.updateShadows, this);
      this.events.off('postupdate', this.updateChainShine, this);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.onHidden, this);
      this.setTimeScale(1);
      setJetSound(false);
      this.scene.stop('Hud');
      resetTouch();
    });
    this.addShadow(this.player, 1);

    this.banner(`${this.def.id}  ${this.def.name}`, 1800);
    if (this.boss) {
      this.time.delayedCall(400, () => this.boss && this.banner(this.boss.bossName.toUpperCase() + '!', 1400, 200));
      this.bossIntro(this.boss);
    }
    resetTouch();
    this.scene.launch('Hud');
    playMusic(levelSongId(this.def));
  }

  // ------------------------------------------------------------ setup

  private createBackground(): void {
    // Sky plus parallax layers for the level's world or special theme (tomb, sunken ship).
    this.bg = addBackdrop(this, backdropKey(this.def));
  }


  private createMap(rows: string[]): void {
    const data = rows.map((r, y) =>
      Array.from(r, (ch, x) => {
        if (ch === '#') return this.terrainFrame(rows, x, y);
        if (ch === '=') return T_PLATFORM;
        if (ch === 'D') return T_DIRT;
        if (ch === 'X') return T_CRACKED;
        return -1;
      }),
    );
    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tilesetKey = this.def.theme === 'ship' ? 'tilesship' : `tiles${this.def.world}`;
    const tiles = map.addTilesetImage('tiles', tilesetKey, TILE, TILE, 0, 0)!;
    this.layer = map.createLayer(0, tiles, 0, 0)!;
    this.layer.setDepth(2);
    // Everything solid collides: the plain frames, dirt, cracked rock and every edge variant.
    this.layer.setCollisionByExclusion([-1, T_PLATFORM]);
    // One-way platforms: you can jump up through them and land on top.
    this.layer.forEachTile((t) => {
      if (t.index === T_PLATFORM) t.setCollision(false, false, true, false);
    });
    this.physics.world.setBounds(0, 0, this.worldW, this.worldH);
    this.physics.world.setBoundsCollision(true, true, true, false);
    if (new URLSearchParams(window.location.search).has('debug')) {
      this.physics.world.createDebugGraphic();
    }
  }

  /**
   * Which ground frame a '#' cell uses: a top (open above) or a fill, picked by which sides are open,
   * so platform ends and pit walls get rims and rounded corners. Plain fill gets a random variant.
   */
  private terrainFrame(rows: string[], x: number, y: number): number {
    const solid = (cx: number, cy: number) => {
      if (cx < 0 || cx >= rows[0].length || cy >= rows.length) return true;
      if (cy < 0) return false;
      return '#DX'.includes(rows[cy][cx]);
    };
    const top = !(y > 0 && rows[y - 1][x] === '#');
    const mask = (solid(x - 1, y) ? 0 : EDGE_LEFT) | (solid(x + 1, y) ? 0 : EDGE_RIGHT) | (solid(x, y + 1) ? 0 : EDGE_UNDER);
    if (top) return TOP_EDGES + mask;
    if (mask) return FILL_EDGES + mask;
    const h = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(this.levelIndex + 1, 83492791)) >>> 0;
    const pick = h % 3;
    return pick === 0 ? FILL_EDGES : FILL_VARIANTS[pick - 1];
  }

  private createEffects(): void {
    const base = { lifespan: 450, emitting: false };
    this.puffs = this.add
      .particles(0, 0, 'puff', { ...base, speed: { min: 30, max: 130 }, scale: { start: 1.2, end: 0 }, alpha: { start: 0.9, end: 0 } })
      .setDepth(20);
    this.sparks = this.add
      .particles(0, 0, 'spark', { ...base, lifespan: 550, speed: { min: 80, max: 240 }, scale: { start: 1, end: 0 }, tint: [0xfacc15, 0xfde68a, 0xffffff] })
      .setDepth(20);
    this.stars = this.add
      .particles(0, 0, 'star', { ...base, lifespan: 700, speedY: { min: -60, max: -30 }, speedX: { min: -40, max: 40 }, scale: { start: 1, end: 0.3 }, alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 } })
      .setDepth(20);
    this.dirt = this.add
      .particles(0, 0, 'puff', { ...base, speed: { min: 60, max: 180 }, gravityY: 500, scale: { start: 0.9, end: 0.2 }, tint: DIRT_TINT[this.def.world] })
      .setDepth(20);
    this.rocks = this.add
      .particles(0, 0, 'rock-bit', { ...base, lifespan: 600, speed: { min: 90, max: 220 }, gravityY: 700, rotate: { min: 0, max: 360 } })
      .setDepth(20);
    this.bubbles = this.add
      .particles(0, 0, 'bubble', { ...base, lifespan: 1400, speedY: { min: -90, max: -50 }, speedX: { min: -15, max: 15 }, scale: { start: 0.8, end: 1.3 }, alpha: { start: 0.9, end: 0 } })
      .setDepth(20);
    const dustTint: Record<WorldId, number> = { 1: 0xe2e8f0, 2: 0xd6b27a, 3: 0xfef3c7, 4: 0xfde68a };
    this.dust = this.add
      .particles(0, 0, 'puff', { ...base, lifespan: 380, speedX: { min: -90, max: 90 }, speedY: { min: -50, max: -10 }, scale: { start: 0.7, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: dustTint[this.def.world] })
      .setDepth(9);
    this.armorBits = this.add
      .particles(0, 0, 'plate-bit', { ...base, lifespan: 700, speed: { min: 120, max: 240 }, angle: { min: 200, max: 340 }, gravityY: 900, rotate: { min: 0, max: 360 } })
      .setDepth(20);
    this.wrapBits = this.add
      .particles(0, 0, 'wrap-bit', { ...base, lifespan: 800, speed: { min: 90, max: 200 }, angle: { min: 200, max: 340 }, gravityY: 600, rotate: { min: 0, max: 360 } })
      .setDepth(20);
    this.flames = this.add
      .particles(0, 0, 'puff', { ...base, lifespan: 260, speedY: { min: 90, max: 170 }, speedX: { min: -25, max: 25 }, scale: { start: 0.8, end: 0 }, tint: [0xf97316, 0xfacc15, 0xef4444] })
      .setDepth(9);
  }

  private spawnEntities(rows: string[]): void {
    rows.forEach((row, y) => {
      Array.from(row).forEach((ch, x) => {
        const px = x * TILE + TILE / 2;
        const py = y * TILE + TILE / 2;
        const floor = (y + 1) * TILE;
        switch (ch) {
          case 'S':
            this.respawn = { x: px, y: floor - 24 };
            this.startPoint = { ...this.respawn };
            break;
          case 'c':
          case 'h':
          case 'f':
          case 'G': {
            const key = ch === 'c' ? 'chain' : ch === 'h' ? 'heart' : ch === 'f' ? 'fuel' : 'gem';
            const item = this.pickups.create(px, py, key) as Sprite;
            item.setData('type', key).setDepth(4);
            this.tweens.add({ targets: item, y: py - 5, duration: 700 + (x % 3) * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            if (ch === 'G') {
              this.tweens.add({ targets: item, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1 });
              this.twinkle(px, py - 4);
            }
            const shadow = this.addFixedShadow(px, py);
            if (shadow) item.setData('shadow', shadow);
            if (ch === 'c') this.addChainShine(item, x);
            break;
          }
          case '*':
            this.twinkle(px, py);
            break;
          case 'C': {
            const flag = this.add.image(px, floor - 32, 'flag-pole').setDepth(3);
            // The cloth starts lowered at the foot of the pole and is raised when the hero reaches it.
            const cloth = this.add.sprite(px, floor - CLOTH_LOW, 'flag-cloth-off').setOrigin(0, 0).setDepth(3);
            // The trigger is a tall column so flying over the flag still counts.
            const zone = this.add.zone(px, floor / 2, 40, floor).setData('flag', flag).setData('cloth', cloth).setData('floor', floor);
            this.checkpoints.add(zone);
            break;
          }
          case 'E':
            this.pendingExits.push({ x: px, floor });
            break;
          case 'b':
          case 'a':
          case 'k':
          case 'm':
          case 's':
            this.addEnemy(new Walker(this, px, py, WALKER_CHARS[ch]));
            break;
          case 'p':
            this.addEnemy(new Flyer(this, px, py, FLYER_BY_WORLD[this.def.world]));
            break;
          case 'j':
            this.addEnemy(new Jelly(this, px, py));
            break;
          case 'T': {
            const t = this.tramps.create(px + TILE / 2, floor - 11, 'tramp') as Sprite;
            t.setDepth(3);
            break;
          }
          case 'W':
            this.seesaws.push(new Seesaw(this, x * TILE + 80, floor));
            break;
          case 'B':
            this.boss = this.createBoss(px, py, floor);
            break;
          case '1':
          case '2':
          case '3':
            this.createSign(px, floor, SIGN_HERO[ch]);
            break;
        }
      });
    });
    this.createLasers(rows);
  }

  private createBoss(px: number, py: number, floor: number): Boss {
    switch (this.def.boss) {
      case 'croc':
        return new Crocodile(this, px, floor - 55);
      case 'shark':
        return new RoboShark(this, px, py);
      case 'sphinx':
        return new RoboSphinx(this, px, floor - 70);
      case 'turkey':
      default:
        return new RobotTurkey(this, px, floor - 64);
    }
  }

  /** A twinkling star that hints a secret is near. */
  private twinkle(x: number, y: number): void {
    const t = this.add.image(x, y, 'twinkle').setDepth(5).setScale(0.4).setAlpha(0.2);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, angle: 90, duration: 700, yoyo: true, repeat: -1, repeatDelay: 500, delay: (x % 5) * 140 });
  }

  // ------------------------------------------------------------ shadows

  /** A shadow that follows an object and sits on the ground below it. */
  addShadow(obj: Phaser.GameObjects.GameObject, scale: number): void {
    this.shadows.set(obj, this.add.image(0, 0, 'shadow').setDepth(3).setScale(scale).setData('base', scale));
  }

  /** A fixed shadow on the ground below a floating pickup (removed when the pickup is). */
  private addFixedShadow(x: number, y: number): Phaser.GameObjects.Image | null {
    const ground = this.groundBelow(x, y, 4);
    return ground === null ? null : this.add.image(x, ground, 'shadow').setDepth(3).setScale(0.45);
  }

  private dropShadowOf(item: Sprite): void {
    (item.getData('shadow') as Phaser.GameObjects.Image | undefined)?.destroy();
    item.setData('shadow', undefined);
  }

  /** The y of the first solid tile top below (x, y), searching at most `tiles` tiles down. */
  private groundBelow(x: number, y: number, tiles: number): number | null {
    const startRow = this.layer.worldToTileY(y);
    const col = this.layer.worldToTileX(x);
    for (let r = startRow; r <= startRow + tiles && r < this.layer.layer.height; r++) {
      const t = this.layer.getTileAt(col, r);
      if (t && t.collideUp) return r * TILE;
    }
    return null;
  }

  private updateShadows(): void {
    for (const [obj, shadow] of this.shadows) {
      const o = obj as Phaser.Physics.Arcade.Sprite;
      if (!o.active || !o.body) {
        shadow.destroy();
        this.shadows.delete(obj);
        continue;
      }
      const body = o.body as Phaser.Physics.Arcade.Body;
      const ground = this.groundBelow(o.x, body.bottom - 2, 6);
      if (ground === null || !o.visible || (o instanceof Enemy && o.dead)) {
        shadow.setVisible(false);
        continue;
      }
      const height = Math.max(0, ground - body.bottom);
      const k = Phaser.Math.Clamp(1 - height / 220, 0.35, 1) * (shadow.getData('base') as number);
      shadow.setVisible(true).setPosition(o.x, ground).setScale(k).setAlpha(Phaser.Math.Clamp(1 - height / 260, 0.3, 1));
    }
  }

  /** A small puff of dust at the hero's feet (bubbles underwater). */
  landDust(x: number, y: number, strength: number): void {
    if (this.def.water) this.bubbles.explode(Math.round(2 + strength * 3), x, y - 4);
    else this.dust.explode(Math.round(3 + strength * 6), x, y - 2);
  }

  /** Raises a checkpoint's cloth up the pole with a bounce, then sets it waving. */
  private raiseFlag(zone: Phaser.GameObjects.Zone): void {
    const cloth = zone.getData('cloth') as Phaser.GameObjects.Sprite;
    const floor = zone.getData('floor') as number;
    this.tweens.killTweensOf(cloth);
    cloth.setTexture('flag-cloth-on-0').play('flag-wave');
    this.tweens.add({ targets: cloth, y: floor - CLOTH_HIGH, duration: 400, ease: 'Back.easeOut' });
    if (!zone.getData('glint')) zone.setData('glint', this.flagGlint(cloth.x - 1, floor - 60, 300));
  }

  /** Lowers a checkpoint's cloth again (when a hard-mode restart resets the checkpoints). */
  private lowerFlag(zone: Phaser.GameObjects.Zone): void {
    const cloth = zone.getData('cloth') as Phaser.GameObjects.Sprite;
    this.tweens.killTweensOf(cloth);
    cloth.stop().setTexture('flag-cloth-off').setY((zone.getData('floor') as number) - CLOTH_LOW);
    (zone.getData('glint') as Phaser.GameObjects.Image | undefined)?.destroy();
    zone.setData('glint', undefined);
  }

  /** An occasional little glint on a flagpole's knob. */
  private flagGlint(x: number, y: number, delay: number): Phaser.GameObjects.Image {
    const g = this.add.image(x, y, 'twinkle').setDepth(4).setScale(0).setAlpha(0.95);
    this.tweens.add({ targets: g, scale: 0.7, angle: 90, duration: 260, yoyo: true, repeat: -1, repeatDelay: 2600, delay: 600 + delay });
    return g;
  }

  /** A soft warm halo behind a chain and a white glint that sweeps across it now and then. */
  private addChainShine(item: Sprite, col: number): void {
    const halo = this.add.image(item.x, item.y, 'chain-halo').setDepth(3.9).setAlpha(0.8);
    const glint = this.add.sprite(item.x, item.y, 'chain-glint', 0).setDepth(4.1).setVisible(false);
    const sweep = { t: 0 };
    this.tweens.add({
      targets: sweep,
      t: 1,
      duration: 320,
      repeat: -1,
      repeatDelay: 2200,
      delay: 300 + (col % 7) * 260,
      onRepeat: () => glint.setVisible(false),
      onUpdate: () => {
        glint.setVisible(sweep.t > 0 && sweep.t < 1).setFrame(Math.min(CHAIN_GLINT_FRAMES - 1, Math.floor(sweep.t * CHAIN_GLINT_FRAMES)));
      },
    });
    this.tweens.add({ targets: halo, scale: 1.15, alpha: 0.55, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.chainShine.push({ item, halo, glint, sweep });
  }

  /** Keeps chain halos and glints on their chains (they bob and get pulled in), and removes them with the chain. */
  private updateChainShine(): void {
    this.chainShine = this.chainShine.filter((s) => {
      if (!s.item.active || s.item.getData('pulled')) {
        this.tweens.killTweensOf([s.halo, s.sweep]);
        s.halo.destroy();
        s.glint.destroy();
        return false;
      }
      s.halo.setPosition(s.item.x, s.item.y);
      s.glint.setPosition(s.item.x, s.item.y).setAngle(s.item.angle);
      return true;
    });
  }

  /**
   * Small props on some ground tops (AC units on roofs, dandelions, shells, pottery, bones, rope). Seeded per
   * level so they're always in the same places. They don't collide, sit behind everything that moves, and
   * keep clear of pickups, signs, flags and other things placed in the level.
   */
  private createDecals(rows: string[]): void {
    const theme: DecalTheme = this.def.theme ?? (['city', 'playground', 'reef', 'desert'] as const)[this.def.world - 1];
    const kinds = DECAL_KINDS;
    const r = rng(9173 + this.levelIndex * 7919);
    const clear = (x: number, y: number) => y < 0 || x < 0 || x >= rows[0].length || '.bakmspj'.includes(rows[y][x]);
    let last = -10;
    for (let y = 1; y < rows.length; y++) {
      for (let x = 1; x < rows[y].length - 1; x++) {
        const roll = r();
        if (rows[y][x] !== '#' || rows[y - 1][x] === '#' || x - last < 3 || roll > 0.13) continue;
        // Only on flat ground with nothing placed just above or beside.
        if (rows[y][x - 1] !== '#' || rows[y][x + 1] !== '#') continue;
        let ok = true;
        for (let dx = -2; dx <= 2 && ok; dx++) ok = clear(x + dx, y - 1) && clear(x + dx, y - 2);
        if (!ok) continue;
        const frame = `${theme}-${Math.floor(r() * kinds)}`;
        const d = this.add.image(x * TILE + TILE / 2 + (r() - 0.5) * 10, y * TILE + 3, 'decals', frame).setOrigin(0.5, 1).setDepth(1.5);
        if (r() < 0.5) d.setFlipX(true);
        last = x;
      }
      last = -10;
    }
  }

  private createSign(x: number, floor: number, kind: HeroKind): void {
    this.add.image(x, floor - 25, 'sign').setDepth(1);
    const face = this.add.image(x, floor - 33, `${kind}-0`).setScale(0.6).setDepth(1);
    this.tweens.add({ targets: face, scale: 0.7, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private createLasers(rows: string[]): void {
    const width = rows[0].length;
    for (let x = 0; x < width; x++) {
      let y = 0;
      while (y < rows.length) {
        if (rows[y][x] !== '!') {
          y++;
          continue;
        }
        const top = y;
        while (y < rows.length && rows[y][x] === '!') y++;
        const px = x * TILE + TILE / 2;
        const h = (y - top) * TILE;
        const beam = this.add.tileSprite(px, top * TILE, TILE, h, 'laser').setOrigin(0.5, 0).setDepth(4);
        // Lasers stay red everywhere (underwater too), so they never look like gold chains or coins.
        this.tweens.add({ targets: beam, alpha: 0.55, duration: 120, yoyo: true, repeat: -1 });
        this.add.image(px, y * TILE - 6, 'laser-base').setDepth(4);
        const zone = this.add.zone(px, top * TILE + h / 2, 14, h);
        this.lasers.add(zone);
      }
    }
  }

  private addEnemy(e: Enemy): void {
    this.enemies.add(e);
    e.setup();
    this.addShadow(e, e.walker ? 0.8 : 0.6);
  }

  /** Bits flying off when an armored croc loses its armor or a mummy unwraps. */
  debris(x: number, y: number, kind: 'armor' | 'wrap'): void {
    (kind === 'armor' ? this.armorBits : this.wrapBits).explode(7, x, y);
  }

  private createExit(x: number, floor: number): void {
    this.add.image(x, floor - 48, 'goal-pole').setDepth(3);
    this.add.sprite(x, floor - 89, 'goal-cloth-0').setOrigin(0, 0).setDepth(3).play('goal-wave');
    this.flagGlint(x - 2, floor - 88, 0);
    // The exit only counts when the hero is standing on the ground at the flag. Jumping, jetpacking or
    // swimming over it does not finish the level, so chains scattered past the flag can still be collected.
    // (Checkpoints are different: their trigger is a tall column so flying over still counts.)
    const zone = this.add.zone(x, floor / 2, 40, floor);
    this.physics.add.existing(zone, true);
    this.physics.add.overlap(this.player, zone, () => {
      if (this.player.onGround) this.completeLevel();
    });
  }

  private createColliders(): void {
    const p = this.player;
    this.physics.add.collider(p, this.layer);
    this.physics.add.collider(this.enemies, this.layer, undefined, (e) => (e as Enemy).walker, this);
    this.physics.add.collider(p, this.tramps, (_p, t) => this.onTramp(t as Sprite));
    for (const seesaw of this.seesaws) {
      for (const { side, zone } of seesaw.halves) {
        this.physics.add.collider(
          p,
          zone,
          () => {
            p.standOnPlatform();
            seesaw.stoodOn(side);
          },
          () => seesaw.canLand(p.body, zone),
        );
      }
    }
    this.physics.add.overlap(p, this.enemies, (_p, e) => this.onPlayerEnemy(e as Enemy));
    this.physics.add.collider(this.acorns, this.layer, (a, t) => this.onAcornTile(a as Sprite, t as Phaser.Tilemaps.Tile));
    this.physics.add.overlap(this.acorns, this.enemies, (a, e) => this.onAcornEnemy(a as Sprite, e as Enemy));
    this.physics.add.overlap(p, this.pickups, (_p, item) => this.onPickup(item as Sprite));
    // Shooting a heart with an acorn collects it (handy when it's out of reach). Other pickups ignore acorns.
    this.physics.add.overlap(
      this.acorns,
      this.pickups,
      (a, item) => {
        this.popAcorn(a as Sprite);
        this.onPickup(item as Sprite);
      },
      (a, item) => (a as Sprite).active && (item as Sprite).getData('type') === 'heart',
    );
    this.physics.add.collider(this.burst, this.layer);
    this.physics.add.overlap(p, this.burst, (_p, item) => this.onPickup(item as Sprite));
    this.physics.add.overlap(p, this.checkpoints, (_p, cp) => this.onCheckpoint(cp as Phaser.GameObjects.Zone));
    this.physics.add.overlap(p, this.lasers, (_p, z) => this.onLaser(z as Phaser.GameObjects.Zone));
    this.physics.add.collider(this.hazards, this.layer, (h) => this.popHazard(h as Sprite));
    this.physics.add.overlap(p, this.hazards, (_p, h) => {
      p.hurt((h as Sprite).x);
      this.popHazard(h as Sprite);
    });
    if (this.boss) {
      const boss = this.boss;
      // Bosses ignore one-way platforms so they stay on the arena floor.
      this.physics.add.collider(boss, this.layer, undefined, (_b, t) => (t as Phaser.Tilemaps.Tile).index !== T_PLATFORM, this);
      this.physics.add.overlap(p, boss, () => this.onPlayerBoss(boss));
      // Sprite first, group second: Phaser passes (sprite, groupChild) to the callback.
      this.physics.add.overlap(boss, this.acorns, (_b, a) => this.onAcornBoss(a as Sprite, boss));
    }
  }

  // ------------------------------------------------------------ loop

  update(_gameTime: number, delta: number): void {
    // Gameplay timers use this.clock rather than this.time.now: Phaser's scene clock jumps forward
    // by the length of a pause on resume, which would expire every timer at once.
    const real = Math.min(delta, 50);
    if (this.slowMoLeft > 0) {
      this.slowMoLeft -= real;
      if (this.slowMoLeft <= 0) this.setTimeScale(1);
    }
    this.clock += real * this.timeScale;
    const time = this.clock;
    while (this.introSteps.length && this.introSteps[0].at <= time) this.introSteps.shift()!.run();
    const cam = this.cameras.main;
    scrollBackdrop(this.bg, cam.scrollX, this.clock);
    if (this.finished) return;

    const inp = this.controls.read();
    if (inp.mute) toggleMute();
    if (inp.pause) {
      setJetSound(false);
      this.scene.launch('Pause');
      this.scene.pause();
      return;
    }
    let switchTo = inp.switchTo;
    if (inp.cycle) switchTo = HERO_KINDS[(HERO_KINDS.indexOf(this.player.kind) + 1) % HERO_KINDS.length];
    if (switchTo) this.player.setKind(switchTo);

    this.player.tick(time, delta, inp);
    if (this.player.jetting) this.flames.explode(2, this.player.x - this.player.facing * 13, this.player.y + 16);
    setJetSound(this.player.jetting);
    if (!this.player.frozen && !this.rescuing && this.player.y > this.worldH + 60) this.playerFell();
    this.pullChains();
    this.checkStuck(delta, inp.left, inp.right);
  }

  /** Chains close to the hero drift in toward him. */
  private pullChains(): void {
    const p = this.player;
    if (p.frozen) return;
    const r = this.diff.magnetRadius;
    for (const group of [this.pickups, this.burst]) {
      for (const obj of group.getChildren()) {
        const c = obj as Sprite;
        if (!c.active || c.getData('type') !== 'chain') continue;
        const dx = p.x - c.x;
        const dy = p.y - c.y;
        if (dx * dx + dy * dy > r * r || !this.clearBetween(p.x, p.y, c.x, c.y)) continue;
        if (!c.getData('pulled')) {
          c.setData('pulled', true);
          this.tweens.killTweensOf(c);
          this.dropShadowOf(c);
        }
        c.x += dx * 0.25;
        c.y += dy * 0.25;
      }
    }
  }

  /** True if no solid tile or laser lies on the straight line between two points. */
  private clearBetween(x0: number, y0: number, x1: number, y1: number): boolean {
    for (let i = 1; i < 6; i++) {
      const t = this.layer.getTileAtWorldXY(x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6);
      if (t?.collides && t.index !== T_PLATFORM) return false;
    }
    for (const obj of this.lasers.getChildren()) {
      const z = obj as Phaser.GameObjects.Zone;
      const between = (z.x - x0) * (z.x - x1) <= 0;
      const top = z.y - z.height / 2;
      if (between && Math.max(y0, y1) >= top && Math.min(y0, y1) <= top + z.height) return false;
    }
    return true;
  }

  /**
   * Wrong-hero nudge: after about 2 seconds of pushing against something only another hero can pass
   * (dirt for Dog, cracked rock for Acorn, a laser for Cat, a wall too tall to jump for Acorn's
   * jetpack), the HUD shows which hero to switch to.
   */
  private checkStuck(delta: number, left: boolean, right: boolean): void {
    const p = this.player;
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    const needs = dir !== 0 && !p.frozen ? this.heroNeeded(dir) : null;
    if (!needs || needs === p.kind) {
      this.stuckFor = Math.min(this.stuckFor, 0) + (this.stuckFor < 0 ? delta : 0);
      this.stuckNeeds = null;
      return;
    }
    if (needs !== this.stuckNeeds) {
      this.stuckNeeds = needs;
      this.stuckFor = Math.max(this.stuckFor, 0);
    }
    this.stuckFor += delta;
    if (this.stuckFor > 2000) {
      this.events.emit('nudge', needs);
      this.stuckFor = -4000;
    }
  }

  private heroNeeded(dir: number): HeroKind | null {
    const p = this.player;
    const b = p.body;
    // A laser keeps pushing the hero back, so remember it for a full push-and-walk-back cycle.
    if (this.clock - this.lastLaserPush < 1000) return 'cat';
    if (!(dir > 0 ? b.blocked.right : b.blocked.left)) return null;
    const fx = dir > 0 ? b.right + 4 : b.left - 4;
    const L = this.layer;
    for (const y of [b.bottom - 4, b.top + 6]) {
      const t = L.getTileAtWorldXY(fx, y);
      if (t?.index === T_DIRT) return 'dog';
      if (t?.index === T_CRACKED) return 'acorn';
    }
    // A wall too tall to jump (4+ tiles above the feet) with open space on top: Acorn's jetpack.
    if (!this.def.water && p.onGround) {
      const col = L.worldToTileX(fx);
      let row = L.worldToTileY(b.bottom - 4);
      let height = 0;
      while (row >= 0 && L.getTileAt(col, row)?.collides) {
        height++;
        row--;
      }
      if (height >= 4 && row >= 0) return 'acorn';
    }
    return null;
  }

  private onHidden(): void {
    if (this.finished || !this.scene.isActive()) return;
    resetTouch();
    setJetSound(false);
    this.scene.launch('Pause');
    this.scene.pause();
  }

  private onResume(): void {
    this.controls.flush();
    resetTouch();
  }

  // ------------------------------------------------------------ interactions

  private onPlayerEnemy(e: Enemy): void {
    if (e.dead || this.player.frozen) return;
    const pb = this.player.body;
    if (pb.velocity.y > 0 && pb.bottom - e.body.top < 18) {
      e.stomped();
      this.player.bounce(-460);
      sfx.stomp();
      this.sparks.explode(6, e.x, e.body.top);
      return;
    }
    this.player.hurt(e.x);
  }

  private onPlayerBoss(boss: Boss): void {
    if (boss.dead || this.player.frozen) return;
    const pb = this.player.body;
    if (pb.velocity.y > 0 && pb.bottom - boss.body.top < 22) {
      if (boss.takeHit(2)) {
        this.player.bounce(-560);
        this.sparks.explode(10, this.player.x, pb.bottom);
      } else {
        this.player.bounce(-480);
        sfx.ping();
      }
      return;
    }
    if (boss.vulnerable) return;
    this.player.hurt(boss.x);
  }

  private onAcornEnemy(a: Sprite, e: Enemy): void {
    if (e.dead || !a.active) return;
    this.popAcorn(a);
    e.shot();
    if (e.dead) sfx.stomp();
  }

  private onAcornBoss(a: Sprite, boss: Boss): void {
    if (!a.active || boss.dead) return;
    this.popAcorn(a);
    if (!boss.takeHit(1)) sfx.ping();
  }

  private onPickup(item: Sprite): void {
    // After the exit is touched the score is already saved, so stop collecting.
    if (!item.active || this.finished) return;
    const type = item.getData('type') as string;
    const p = this.player;
    if (type === 'chain') {
      this.chainsGot++;
      // Quick pickups climb the scale; the last chain in the level gets a fanfare.
      this.chainStreak = this.clock - this.lastChainAt < 1000 ? this.chainStreak + 1 : 0;
      this.lastChainAt = this.clock;
      if (this.chainsGot === this.chainsTotal) sfx.allChains();
      else sfx.chain(this.chainStreak);
    } else if (type === 'heart') {
      p.hearts = Math.min(p.maxHearts, p.hearts + 1);
      sfx.heart();
    } else if (type === 'fuel') {
      p.fuel = 100;
      sfx.fuel();
    } else if (type === 'gem') {
      this.secretFound = true;
      sfx.secret();
      this.banner('SECRET!', 1100, 40);
    }
    // The HUD flies a copy of the item up to its counter.
    const cam = this.cameras.main;
    this.events.emit('collect', type, item.x - cam.scrollX, item.y - cam.scrollY);
    this.sparks.explode(type === 'gem' ? 24 : 8, item.x, item.y);
    this.dropShadowOf(item);
    item.destroy();
  }

  private onCheckpoint(zone: Phaser.GameObjects.Zone): void {
    if (zone.getData('on')) return;
    const flag = zone.getData('flag') as Phaser.GameObjects.Image;
    zone.setData('on', true);
    this.raiseFlag(zone);
    this.respawn = { x: flag.x, y: flag.y + 8 };
    if (this.diff.checkpointRefill) this.player.hearts = this.player.maxHearts;
    sfx.checkpoint();
    this.sparks.explode(14, flag.x, flag.y - 20);
  }

  /** Lasers (and underwater electric barriers) hurt and push back anyone but a sneaking Cat. */
  private onLaser(zone: Phaser.GameObjects.Zone): void {
    if (this.player.frozen) return;
    if (this.player.sneaking) {
      this.player.lastLaserTouch = this.clock;
      return;
    }
    this.lastLaserPush = this.clock;
    // On Easy lasers only push back; on Medium and Hard they also cost a heart.
    if (!this.diff.lasersHurt || !this.player.hurt(zone.x)) this.player.pushBack(zone.x);
    const now = this.clock;
    if (now > this.nextZap) {
      sfx.zap();
      this.sparks.explode(6, zone.x, this.player.y);
      this.nextZap = now + 300;
    }
  }

  private onTramp(t: Sprite): void {
    const p = this.player;
    // This runs inside a real collision, so touching is reliable here (Phaser sets touching, not blocked,
    // for static bodies). Requiring both sides rules out stray flags from overlap-only objects.
    if (!p.body.touching.down || !(t.body as Phaser.Physics.Arcade.StaticBody).touching.up) return;
    p.bounce(-880);
    this.landDust(p.x, p.body.bottom, 0.8);
    sfx.boing();
    this.tweens.add({ targets: t, scaleY: 0.6, duration: 80, yoyo: true });
  }

  // ------------------------------------------------------------ actions used by heroes and bosses

  shootAcorn(x: number, y: number, dir: number): void {
    const a = this.acorns.create(x, y, 'acorn') as Sprite;
    a.setVelocityX(dir * 560).setDepth(8);
    a.setAngularVelocity(dir * 720);
    this.time.delayedCall(700, () => a.active && a.destroy());
    // Pressed right up against a wall, the acorn can start inside a tile, where Phaser never reports
    // a collision. Check the tile just ahead of the spawn point directly.
    const ahead = this.layer.getTileAtWorldXY(x + dir * 8, y);
    if (ahead && ahead.collides && ahead.index !== T_PLATFORM) this.onAcornTile(a, ahead);
  }

  /** Acorns break cracked rock: the tile hit plus the ones just above and below. */
  private onAcornTile(a: Sprite, tile: Phaser.Tilemaps.Tile): void {
    if (a.active && tile.index === T_CRACKED) {
      for (let dy = -1; dy <= 1; dy++) {
        const t = this.layer.getTileAt(tile.x, tile.y + dy);
        if (t && t.index === T_CRACKED) {
          this.layer.removeTileAt(tile.x, tile.y + dy);
          this.rocks.explode(6, tile.x * TILE + TILE / 2, (tile.y + dy) * TILE + TILE / 2);
        }
      }
      sfx.crack();
      this.cameras.main.shake(80, 0.004);
    }
    this.popAcorn(a);
  }

  private popAcorn(a: Sprite): void {
    if (!a.active) return;
    this.puffs.explode(3, a.x, a.y);
    a.destroy();
  }

  /**
   * Captain Bones digs dirt: in front first, then above his head, then below his feet.
   * Holding Up (or the jump button) digs upward first.
   */
  dig(hero: Hero, preferUp = false, pressed = true): void {
    const L = this.layer;
    const b = hero.body;
    const fx = L.worldToTileX(hero.x + hero.facing * 26);
    const feetRow = L.worldToTileY(b.bottom - 2);
    const headRow = L.worldToTileY(b.top + 2);
    const cx = L.worldToTileX(hero.x);
    let dug = 0;
    const tryDig = (tx: number, ty: number) => {
      const t = L.getTileAt(tx, ty);
      if (t && t.index === T_DIRT) {
        L.removeTileAt(tx, ty);
        this.dirt.explode(8, tx * TILE + TILE / 2, ty * TILE + TILE / 2);
        dug++;
      }
    };
    const digFront = () => {
      for (let r = feetRow - 2; r <= feetRow; r++) tryDig(fx, r);
    };
    // Up: a 3-wide, 2-tall opening above the head, so he can jump up through it.
    const digUp = () => {
      for (let dy = 1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) tryDig(cx + dx, headRow - dy);
    };
    const digDown = () => {
      for (let dx = -1; dx <= 1; dx++) tryDig(cx + dx, feetRow + 1);
    };
    const order = preferUp ? [digUp, digFront, digDown] : [digFront, digUp, digDown];
    for (const attempt of order) {
      if (dug) break;
      attempt();
    }
    if (dug) {
      sfx.dig();
      this.cameras.main.shake(80, 0.004);
    } else if (pressed) {
      // Only a fresh press barks at nothing; holding the button stays quiet.
      sfx.bark();
    }
  }

  /**
   * A boss projectile (feather, tooth or laser orb) flying straight at a point. It hurts the hero on
   * touch and breaks on walls. The texture should point right; it is rotated to face where it flies.
   */
  fireProjectile(key: string, x: number, y: number, tx: number, ty: number, speed: number): void {
    speed *= this.diff.projectileSpeed;
    const o = this.hazards.create(x, y, key) as Sprite;
    const body = o.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    // The textures have a glow around them; keep the hitbox the size of the shot itself.
    const hit = PROJECTILE_HITBOX[key.split('-')[0]];
    if (hit) body.setSize(hit[0], hit[1], true);
    const a = Phaser.Math.Angle.Between(x, y, tx, ty);
    o.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed).setRotation(a).setDepth(7);
    // The red danger halo pulses.
    const pulse = `${key}-pulse`;
    if (this.textures.exists(pulse)) {
      const ev = this.time.addEvent({
        delay: 120,
        loop: true,
        callback: () => (o.active ? o.setTexture(o.texture.key === key ? pulse : key) : ev.remove()),
      });
    }
    // Safety net in case one flies off without hitting anything.
    this.time.delayedCall(4000, () => o.active && o.destroy());
  }

  /** Slow motion for a moment (boss defeat). Restored in update(), and on shutdown in case the level ends first. */
  slowMo(ms: number, scale: number): void {
    this.slowMoLeft = ms;
    this.setTimeScale(scale);
  }

  private setTimeScale(s: number): void {
    this.timeScale = s;
    this.time.timeScale = s;
    this.tweens.timeScale = s;
    // Arcade physics' timeScale works the other way round: 2 is half speed.
    if (this.physics.world) this.physics.world.timeScale = 1 / s;
    for (const em of [this.puffs, this.sparks, this.stars, this.armorBits, this.wrapBits]) if (em?.active) em.timeScale = s;
  }

  /**
   * The boss intro: the camera pans and zooms to the boss, it roars with a squash and a small shake,
   * then the camera pans back. The hero waits (and can't be hurt) until it's over; the boss stays in
   * its intro mode a little longer, so it can't attack during it.
   */
  private bossIntro(boss: Boss): void {
    const cam = this.cameras.main;
    const p = this.player;
    p.frozen = true;
    const at = (ms: number, run: () => void) => this.introSteps.push({ at: this.clock + ms, run });
    at(0, () => {
      cam.stopFollow();
      cam.pan(boss.x, boss.y - 20, 450, 'Sine.easeInOut');
      cam.zoomTo(1.15, 450, 'Sine.easeInOut');
    });
    at(500, () => {
      if (boss.dead) return;
      boss.roar();
      cam.shake(320, 0.006);
    });
    at(1050, () => {
      cam.pan(p.x, p.y, 400, 'Sine.easeInOut');
      cam.zoomTo(1, 400, 'Sine.easeInOut');
    });
    at(1500, () => {
      cam.startFollow(p, true, 0.12, 0.12);
      if (!this.finished && !this.rescuing && p.hearts > 0) p.frozen = false;
    });
  }

  private popHazard(h: Sprite): void {
    if (!h.active) return;
    this.puffs.explode(6, h.x, h.y);
    h.destroy();
  }

  /** A seesaw flings chains up into the air from one end. */
  launchChains(x: number, y: number, n: number, dir: number): void {
    for (let i = 0; i < n; i++) {
      const c = this.burst.create(x, y, 'chain') as Sprite;
      c.setData('type', 'chain').setDepth(8);
      // Mostly straight up, drifting back over the seesaw, so they land where the hero can reach them
      // (not off a nearby ledge or past the exit).
      c.setVelocity(-dir * Phaser.Math.Between(10, 70), Phaser.Math.Between(-820, -620));
      c.setDrag(160, 0);
    }
    this.sparks.explode(12, x, y);
  }

  /** A seesaw end swinging up knocks out any enemy standing on it. */
  launchEnemiesNear(x: number, y: number, radius: number): void {
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (e.dead || Math.abs(e.x - x) > radius || Math.abs(e.body.bottom - (y + 20)) > 40) continue;
      this.sparks.explode(10, e.x, e.y);
      sfx.stomp();
      e.die();
    }
  }

  /** Bosses call helpers: two minions drop in from the arena's top corners. */
  summon(kind: 'croc' | 'fish' | 'mummy'): void {
    const alive = this.enemies.getChildren().filter((c) => !(c as Enemy).dead).length;
    if (alive >= 4) return;
    const left = 3 * TILE;
    const right = this.worldW - 3 * TILE;
    if (kind === 'fish') {
      this.addEnemy(new Flyer(this, left, 4 * TILE, 'fish'));
      this.addEnemy(new Flyer(this, right, 4 * TILE, 'fish'));
    } else if (kind === 'mummy') {
      this.addEnemy(new Walker(this, left, 2 * TILE, 'mummy'));
      this.addEnemy(new Walker(this, right, 2 * TILE, 'scarab'));
    } else {
      this.addEnemy(new Walker(this, left, 2 * TILE, 'croc'));
      this.addEnemy(new Walker(this, right, 2 * TILE, 'croca'));
    }
  }

  onBossDefeated(x: number, y: number): void {
    for (const e of [...this.enemies.getChildren()]) (e as Enemy).die();
    this.player.cheer(1500);
    // The boss song stops, and a short cheerful version of the world's theme plays instead.
    stopMusic(0.4);
    this.time.delayedCall(1000, () => playMusic(`win-${this.def.world}`));
    for (let i = 0; i < BOSS_CHAINS; i++) {
      const c = this.burst.create(x, y - 30, 'chain') as Sprite;
      c.setData('type', 'chain').setDepth(8);
      c.setVelocity(Phaser.Math.Between(-260, 260), Phaser.Math.Between(-620, -320));
      c.setDrag(40, 0);
    }
    this.time.delayedCall(900, () => this.banner('YOU DID IT!', 1600));
    this.time.delayedCall(1600, () => {
      this.createExit(15 * TILE + TILE / 2, 13 * TILE);
      this.sparks.explode(30, 15 * TILE + TILE / 2, 13 * TILE - 48);
    });
  }

  // ------------------------------------------------------------ player life

  private playerFell(): void {
    if (this.diff.pitRescue) {
      this.rescueFromPit();
      return;
    }
    sfx.fall();
    this.player.hearts--;
    if (this.player.hearts <= 0) this.playerOutOfHearts();
    else this.respawnPlayer();
  }

  /** Easy: a bubble floats the hero back up to the last ground he stood on. No heart lost. */
  private rescueFromPit(): void {
    const p = this.player;
    const safe = p.lastSafe;
    this.rescuing = true;
    p.frozen = true;
    p.body.setEnable(false);
    p.setVelocity(0, 0);
    p.setPosition(safe.x, this.worldH - 10);
    const bubble = this.add.image(p.x, p.y, 'rescue-bubble').setDepth(11).setScale(0.8);
    // Saved! The hero cheers inside the bubble on the way up.
    p.anims.stop();
    p.setTexture(`${p.skin}-cheer`);
    sfx.rescue();
    this.tweens.add({
      targets: [p, bubble],
      y: safe.y - 30,
      duration: 900,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.bubbles.explode(12, p.x, p.y);
        bubble.destroy();
        p.revive(safe.x, safe.y - 30);
        this.rescuing = false;
      },
    });
  }

  playerOutOfHearts(): void {
    const p = this.player;
    if (p.frozen) return;
    p.frozen = true;
    p.setVisible(false);
    p.body.setEnable(false);
    sfx.oops();
    this.dizzyKnockout(p.x, p.y, p.flipX ? -1 : 1);
    this.time.delayedCall(800, () => {
      p.hearts = p.maxHearts;
      // Hard: back to the start of the level, and the checkpoints have to be reached again.
      if (this.diff.restartOnOut) {
        this.respawn = { ...this.startPoint };
        for (const z of this.checkpoints.getChildren()) {
          z.setData('on', false);
          this.lowerFlag(z as Phaser.GameObjects.Zone);
        }
      }
      this.respawnPlayer();
    });
  }

  /** Out of hearts: the hero spins down in the hurt pose with three stars circling the head (700 ms). */
  private dizzyKnockout(x: number, y: number, facing: number): void {
    const ko = this.add.image(x, y, `${this.player.skin}-hurt`).setDepth(11).setFlipX(facing < 0);
    const stars = [0, 1, 2].map(() => this.add.image(x, y, 'star').setDepth(12).setScale(0.7));
    const spin = { t: 0 };
    this.tweens.add({
      targets: spin,
      t: 1,
      duration: 700,
      onUpdate: () => {
        const t = spin.t;
        // a little hop up, then a drop, turning round and round
        const dy = t < 0.25 ? -Math.sin((t / 0.25) * Math.PI * 0.5) * 22 : -22 + ((t - 0.25) / 0.75) ** 2 * 70;
        ko.setPosition(x, y + dy).setAngle(-facing * t * 540);
        ko.setAlpha(t > 0.8 ? (1 - t) / 0.2 : 1);
        stars.forEach((s, i) => {
          const a = t * Math.PI * 6 + (i * Math.PI * 2) / 3;
          s.setPosition(ko.x + Math.cos(a) * 15, ko.y - 22 + Math.sin(a) * 5)
            .setDepth(Math.sin(a) > 0 ? 12 : 10)
            .setAlpha(ko.alpha)
            .setAngle(t * 720);
        });
      },
      onComplete: () => {
        this.puffs.explode(8, ko.x, ko.y);
        ko.destroy();
        stars.forEach((s) => s.destroy());
      },
    });
  }

  /** The hero drops in from above with a sparkle column, then lands with a big squash. */
  private respawnPlayer(): void {
    const p = this.player;
    const { x, y } = this.respawn;
    const DROP = 150;
    p.frozen = true;
    p.body.setEnable(false);
    p.setVelocity(0, 0);
    p.setAngle(0);
    p.setVisible(true);
    p.setLookAlpha(1);
    p.anims.stop();
    p.setTexture(`${p.skin}-fall`);
    p.setPosition(x, y - DROP);
    for (let i = 0; i < 6; i++) {
      const tw = this.add.image(x + Phaser.Math.Between(-6, 6), y - DROP + (i * DROP) / 5, 'twinkle').setDepth(11).setScale(0);
      this.tweens.add({
        targets: tw,
        scale: { from: 0, to: 1.1 },
        alpha: { from: 1, to: 0 },
        angle: 90,
        delay: i * 50,
        duration: 420,
        onComplete: () => tw.destroy(),
      });
    }
    this.tweens.add({
      targets: p,
      y,
      duration: 360,
      ease: 'Quad.easeIn',
      onComplete: () => {
        p.revive(x, y);
        p.dropLanded();
        this.sparks.explode(10, x, y + 20);
      },
    });
  }

  private completeLevel(): void {
    if (this.finished) return;
    this.finished = true;
    const p = this.player;
    p.frozen = true;
    p.setVelocity(0, 0);
    p.setLookAlpha(1);
    setJetSound(false);
    // Keep the music going, just quieter under the victory jingle.
    duckMusic(true);
    this.time.delayedCall(1600, () => duckMusic(false));
    sfx.win();
    this.result = recordLevel(this.levelIndex, this.def.id, this.chainsGot, this.secretFound);
    this.sparks.explode(40, p.x, p.y);
    p.anims.stop();
    p.setTexture(`${p.skin}-cheer`);
    this.tweens.add({ targets: p, y: p.y - 30, duration: 220, yoyo: true, repeat: 3, ease: 'Quad.easeOut', onRepeat: () => p.setFlipX(!p.flipX) });
    this.time.delayedCall(900, () => this.showComplete());
  }

  /**
   * The level-complete card: a 'Great Job!' ribbon, a cheering hero, and three medal slots (chains, crown,
   * gem) that fill in one by one. The tally takes about a second and a half; a tap skips straight to the end.
   */
  private showComplete(): void {
    this.scene.stop('Hud');
    ensureMenuArt(this);
    const panel = this.add.container(GAME_W / 2, GAME_H / 2 + 6).setScrollFactor(0).setDepth(200);
    const card = this.add.image(0, 0, 'ui-card').setScale(baseScale(this, 'ui-card'));
    const ribbon = this.add.image(0, -150, 'ui-ribbon').setScale(baseScale(this, 'ui-ribbon'));
    const title = this.add.text(0, -158, 'Great Job!', textStyle(46, '#ffffff', '#7f1d1d')).setOrigin(0.5);
    // A tapping hand (not words) says "tap to go on".
    const hint = this.add.image(0, 136, 'tap-hand').setScale(0.9);
    const keyHint = this.add.text(40, 144, 'SPACE', textStyle(16, '#64748b', '#fef3c7')).setOrigin(0, 0.5);
    panel.add([card, ribbon, title, hint, keyHint]);

    const perfect = this.chainsGot >= this.chainsTotal;
    const SLOT_Y = -30;
    const slotX = [-150, 0, 150];
    for (const x of slotX) panel.add(this.add.image(x, SLOT_Y, 'ui-slot'));
    // Empty slots show a dim silhouette of what goes there.
    const ghost = (x: number, key: string, scale: number) =>
      this.add.image(x, SLOT_Y, key).setScale(scale).setTint(0x0f172a).setAlpha(0.45);
    const chain = this.add.image(slotX[0], SLOT_Y, 'chain').setScale(2);
    const count = this.add.text(slotX[0], SLOT_Y + 62, `0 / ${this.chainsTotal}`, textStyle(34)).setOrigin(0.5);
    const crownGhost = ghost(slotX[1], 'crown', 1.3);
    const gemGhost = ghost(slotX[2], 'gem', 1.5);
    const crown = this.add.image(slotX[1], SLOT_Y, 'crown').setScale(1.3).setVisible(false);
    const gem = this.add.image(slotX[2], SLOT_Y, 'gem').setScale(1.5).setVisible(false);
    if (this.chainsGot === 0) chain.setTint(0x0f172a).setAlpha(0.45);
    panel.add([chain, count, crownGhost, gemGhost, crown, gem]);
    const callout = perfect
      ? this.add.text(0, 86, 'ALL CHAINS!', textStyle(32, '#fde047'))
      : this.result.newBest
        ? this.add.text(0, 86, 'NEW BEST!', textStyle(30, '#86efac'))
        : undefined;
    callout?.setOrigin(0.5).setVisible(false);
    if (callout) panel.add(callout);

    // The hero cheers, bouncing, at the corner of the card.
    const heroTex = heroKey(this.player.kind, 'cheer', !!this.def.water);
    const heroBase = 2.4 * baseScale(this, heroTex);
    const hero = this.add.image(-262, 92, heroTex).setScale(heroBase);
    panel.add(hero);
    this.tweens.add({ targets: hero, y: 62, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: hero, scaleX: heroBase * 1.08, scaleY: heroBase * 0.92, duration: 120, yoyo: true, repeat: -1, repeatDelay: 480, delay: 480 });

    // Sparkles in front of the card (screen space).
    const sparkle = this.add
      .particles(0, 0, 'spark', { speed: { min: 60, max: 200 }, lifespan: 600, scale: { start: 1, end: 0 }, tint: [0xfacc15, 0xffffff], emitting: false })
      .setScrollFactor(0)
      .setDepth(201);
    const burst = (x: number, n: number) => sparkle.explode(n, panel.x + x, panel.y + SLOT_Y);
    const pop = (o: Phaser.GameObjects.Image | Phaser.GameObjects.Text, to: number) => {
      this.tweens.add({ targets: o, scale: { from: to * 1.35, to }, duration: 140, ease: 'Quad.easeOut' });
    };

    panel.setScale(0.5).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: hint, y: 130, scale: 0.8, duration: 450, yoyo: true, repeat: -1 });

    // The tally: chains count up with a tick, then the crown drops in, then the gem slides in.
    const steps: Phaser.Time.TimerEvent[] = [];
    let done = false;
    const at = (ms: number, fn: () => void) => steps.push(this.time.delayedCall(ms, fn));
    const showCrown = (animate: boolean) => {
      crown.setVisible(true);
      crownGhost.setVisible(false);
      this.tweens.add({ targets: crown, angle: { from: -10, to: 10 }, duration: 500, yoyo: true, repeat: -1 });
      if (!animate) return;
      crown.y = SLOT_Y - 120;
      this.tweens.add({ targets: crown, y: SLOT_Y, duration: 380, ease: 'Bounce.easeOut' });
      this.time.delayedCall(260, () => burst(slotX[1], 22));
      sfx.allChains();
    };
    const showGem = (animate: boolean) => {
      gem.setVisible(true);
      gemGhost.setVisible(false);
      if (!animate) return;
      gem.x = slotX[2] + 160;
      gem.setAlpha(0);
      this.tweens.add({ targets: gem, x: slotX[2], alpha: 1, duration: 260, ease: 'Back.easeOut', onComplete: () => burst(slotX[2], 14) });
      sfx.secret();
    };
    const tallyStart = 350;
    const tickMs = this.chainsGot > 0 ? Math.min(90, 700 / this.chainsGot) : 0;
    for (let i = 1; i <= this.chainsGot; i++) {
      at(tallyStart + i * tickMs, () => {
        count.setText(`${i} / ${this.chainsTotal}`);
        pop(chain, 2);
        sfx.chain(Math.min(i, 8));
      });
    }
    let t = tallyStart + this.chainsGot * tickMs + 200;
    if (callout) {
      at(t, () => {
        callout.setVisible(true);
        pop(callout, 1);
      });
    }
    if (perfect) {
      at(t, () => showCrown(true));
      t += 450;
    }
    if (this.secretFound) {
      at(t, () => showGem(true));
      t += 300;
    }
    at(t, () => (done = true));

    /** Jump to the end of the tally (a tap while it runs). */
    const skip = () => {
      for (const e of steps) e.remove(false);
      steps.length = 0;
      count.setText(`${this.chainsGot} / ${this.chainsTotal}`);
      callout?.setVisible(true).setScale(1);
      if (perfect && !crown.visible) showCrown(false);
      if (this.secretFound && !gem.visible) showGem(false);
      done = true;
    };

    let leaving = false;
    let armedAt = Infinity;
    const go = () => {
      if (leaving) return;
      if (!done) {
        skip();
        armedAt = this.time.now + 250;
        return;
      }
      if (this.time.now < armedAt) return;
      const last = this.levelIndex === LEVELS.length - 1;
      const cam = this.cameras.main;
      const closed = irisClose(this, { x: this.player.x - cam.scrollX, y: this.player.y - cam.scrollY }, () => {
        if (last) this.scene.start('Ending');
        else this.scene.start('Map', { select: this.levelIndex + 1, unlockedNew: this.result.unlockedNew });
      });
      if (closed) leaving = true;
    };
    this.time.delayedCall(300, () => {
      armedAt = this.time.now;
      const kb = this.input.keyboard!;
      kb.on('keydown-SPACE', go);
      kb.on('keydown-ENTER', go);
      this.input.on('pointerdown', go);
    });
  }

  private banner(text: string, hold: number, yOffset = 0): void {
    const t = this.add
      .text(GAME_W / 2, GAME_H / 2 - 60 + yOffset, text, textStyle(48, '#fde047'))
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(150)
      .setScale(0.3);
    this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: hold, duration: 400, onComplete: () => t.destroy() });
  }
}
