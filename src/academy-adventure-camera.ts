import type { Point } from './types';

/** Keep the game behind its HUD, at an integer source-pixel scale, focused on ORRBI.
 * Opening a window never changes the viewport, zoom or player framing. */
export function adventureCameraView(width: number, height: number, player: Point) {
  return {
    x: 0,
    y: 0,
    width,
    height,
    zoom: width >= 1200 && height >= 760 ? 6 : 4,
    centerX: player.x * 16,
    centerY: player.y * 16 - 6,
  };
}
