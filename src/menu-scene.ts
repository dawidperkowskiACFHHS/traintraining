import { advanceMenuFlight, menuFlightView, type MenuCamera, type FlightState } from './menu-flight';

export type MenuWorld = 'academy' | 'classic';
let images: Promise<HTMLImageElement[]> | undefined;
const load = (src: string) => {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
};

/** Small baked scene layers only. No game imports, world generation or simulation. */
export class MenuScene {
  reduced = false;
  private art?: HTMLImageElement[];
  private canvas: HTMLCanvasElement;
  private previews: HTMLCanvasElement[];
  private flight: FlightState = { position: 0, velocity: 0 };
  private target = 0;
  private last = -Infinity;
  private frozen = false;
  private redraw = false;
  private layer = document.createElement('canvas');
  constructor(root: HTMLElement) {
    this.canvas = root.querySelector('.ac-title-canvas')!;
    this.previews = [...root.querySelectorAll<HTMLCanvasElement>('.shared-preview')];
    this.layer.width = 960;
    this.layer.height = 600;
    images ??= Promise.all([load('/art/shared-menu.png'), load('/art/menu-scenes.png')]);
    void images
      .then((art) => {
        this.art = art;
        this.last = -Infinity;
      })
      .catch(() => {
        images = undefined; // The CSS backdrop and real controls still work offline if art is missing.
      });
  }
  select(world: MenuWorld | 'hybrid') {
    this.target = world === 'hybrid' ? 0 : world === 'academy' ? -1 : 1;
    this.redraw = true;
    this.frozen = false;
  }
  draw(now: number) {
    const travelling = this.flight.position !== this.target || this.flight.velocity !== 0;
    const interval = 1000 / (travelling ? 60 : 30);
    if (!this.art || !this.canvas.isConnected || (!this.redraw && now - this.last < interval - 0.5)) return;
    if (this.reduced && this.frozen) return;
    const dt = Number.isFinite(this.last) ? (now - this.last) / 1000 : 0;
    this.last = now;
    this.redraw = false;
    this.flight = this.reduced
      ? { position: this.target, velocity: 0 }
      : advanceMenuFlight(this.flight, this.target, dt);
    const t = this.reduced ? 0 : now / 1000;
    const [hybrid, atlas] = this.art;
    const c = this.canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 960, 600);
    const view = menuFlightView(this.flight.position);
    if (view.blend < 1) this.drawEnvironment(c, 0, view.hybrid, 1, hybrid, atlas, t);
    if (view.blend > 0) this.drawEnvironment(c, view.scene, view.destination, view.blend, hybrid, atlas, t);
    const sprite = (
      ctx: CanvasRenderingContext2D,
      sx: number,
      sy: number,
      w: number,
      h: number,
      x: number,
      y: number,
      scale = 1,
    ) => ctx.drawImage(atlas, sx, sy, w, h, Math.round(x), Math.round(y), w * scale, h * scale);
    this.previews.forEach((preview, index) => {
      const p = preview.getContext('2d')!;
      p.imageSmoothingEnabled = false;
      p.drawImage(atlas, index * 320, 1200, 320, 144, 0, 0, 320, 144);
      if (index === 0) {
        const frame = this.reduced ? 0 : Math.floor(t / 2) % 2;
        sprite(p, 320, 1360, 32, 36, 124, 65, 2);
        sprite(p, 352 + frame * 32, 1360, 32, 32, 194, 83, 1.5);
        p.fillStyle = Math.sin(t * 1.1) > 0 ? '#f8f8f8' : '#287878';
        p.fillRect(172, 49, 64, 2);
        p.fillStyle = '#287878';
        p.fillRect(180, 57 + (Math.floor(t * 3) % 12), 32, 1);
      } else {
        sprite(p, 0, 1360, 224, 56, this.reduced ? 205 : ((205 + t * 24) % 560) - 224, 60);
        // Waiting traveler is in front of the passing train, on the safe platform.
        sprite(p, 416, 1360, 24, 32, 116, 72, 2);
        p.fillStyle = Math.sin(t / 2) > 0 ? '#f8d038' : '#f89828';
        p.fillRect(187, 41, 7, 7);
      }
    });
    this.frozen = this.reduced;
  }
  private drawEnvironment(
    c: CanvasRenderingContext2D,
    scene: number,
    camera: MenuCamera,
    alpha: number,
    hybrid: HTMLImageElement,
    atlas: HTMLImageElement,
    t: number,
  ) {
    const layer = this.layer.getContext('2d')!;
    layer.imageSmoothingEnabled = false;
    if (scene === 0) {
      layer.drawImage(hybrid, 0, 0);
      layer.drawImage(
        atlas,
        0,
        1360,
        224,
        56,
        this.reduced ? 382 : Math.round(((382 + t * 13) % 1200) - 224),
        512,
        224,
        56,
      );
      layer.drawImage(
        atlas,
        224,
        1360,
        96,
        54,
        Math.round(800 + Math.sin(t / 4) * 5),
        Math.round(122 + Math.sin(t / 3) * 2),
        96,
        54,
      );
      layer.fillStyle = Math.sin(t * 1.2) > 0 ? '#f8d038' : '#f89828';
      layer.fillRect(787, 30, 6, 4);
    } else {
      layer.drawImage(atlas, 0, (scene - 1) * 600, 960, 600, 0, 0, 960, 600);
      if (scene === 1) this.drawOrbit(layer, atlas, t);
      else
        layer.drawImage(
          atlas,
          0,
          1360,
          224,
          56,
          this.reduced ? 680 : Math.round(((t * 32 + 680) % 1200) - 224),
          486,
          336,
          84,
        );
    }
    // Compose at source resolution first so camera scaling never softens the sprite pixels.
    const x = Math.max(480 / camera.zoom, Math.min(960 - 480 / camera.zoom, camera.x));
    const y = Math.max(300 / camera.zoom, Math.min(600 - 300 / camera.zoom, camera.y));
    c.save();
    c.globalAlpha = alpha;
    c.setTransform(camera.zoom, 0, 0, camera.zoom, 480 - x * camera.zoom, 300 - y * camera.zoom);
    c.drawImage(this.layer, 0, 0);
    c.restore();
  }
  private drawOrbit(c: CanvasRenderingContext2D, atlas: HTMLImageElement, t: number) {
    const r = (x: number, y: number, w: number, h: number, ink: string) => {
      c.fillStyle = ink;
      c.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const sprite = (sx: number, w: number, h: number, x: number, y: number, scale: number, flip = false) => {
      c.save();
      c.translate(Math.round(x) + (flip ? w * scale : 0), Math.round(y));
      if (flip) c.scale(-1, 1);
      c.drawImage(atlas, sx, 1360, w, h, 0, 0, w * scale, h * scale);
      c.restore();
    };
    // Two independent approach / dock / departure loops, with no world or timers.
    for (const side of [0, 1]) {
      const p = this.reduced ? 0.5 : ((t + side * 9) % (side ? 29 : 24)) / (side ? 29 : 24);
      const arriving = p < 0.4,
        docked = p >= 0.4 && p <= 0.6;
      const q = arriving ? p / 0.4 : docked ? 1 : 1 - (p - 0.6) / 0.4;
      const ease = q * q * (3 - 2 * q);
      const startX = side ? 1010 : -80,
        dockX = side ? 778 : 144;
      const startY = arriving ? (side ? 470 : 62) : side ? 80 : 440,
        dockY = side ? 309 : 253;
      const x = startX + (dockX - startX) * ease;
      const y = startY + (dockY - startY) * ease + Math.sin(q * Math.PI) * 28;
      const flip = side ? arriving || docked : !arriving && !docked;
      if (!docked) r(x + (flip ? 46 : -4), y + 12, 6, 3, '#f89828');
      sprite(224, 96, 54, x, y, 0.5, flip);
    }
    // Satellites drift on broad orbits; small rocks add a quieter depth layer.
    for (const [phase, scale] of [
      [0.4, 0.75],
      [3.6, 0.5],
    ]) {
      const angle = (t / 85) * Math.PI * 2 + phase;
      sprite(448, 64, 48, 480 + Math.cos(angle) * 412, 285 + Math.sin(angle) * 250, scale);
    }
    for (const [x, y, scale] of [
      [65, 96, 1],
      [888, 478, 1.5],
      [171, 550, 0.75],
      [705, 34, 0.5],
    ])
      sprite(512, 24, 24, x + Math.sin(t / 28 + x) * 7, y + Math.cos(t / 24 + x) * 5, scale);
    for (const [x, y] of [
      [181, 250],
      [785, 342],
      [446, 83],
      [508, 515],
    ])
      r(x, y, 4, 2, Math.sin(t * 1.3 + x) > 0 ? '#f8d038' : '#f89828');
    // Brief, infrequent meteor trails stay at the edges, with no flashes or shake.
    if (!this.reduced) {
      for (const [offset, period, right] of [
        [3, 14, 0],
        [9, 19, 1],
      ]) {
        const phase = (t + offset) % period;
        if (phase > 2.5) continue;
        const x = right ? 942 - phase * 48 : 45 + phase * 68;
        const y = right ? 440 + phase * 25 : 9 + phase * 22;
        for (let trail = 5; trail >= 0; trail--)
          r(x + (right ? 1 : -1) * trail * 5, y - trail * 2, 4, 2, trail > 2 ? '#403040' : '#707078');
        r(x, y, 3, 3, '#f8f8f8');
      }
    }
  }
}
