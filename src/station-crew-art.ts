import { CHARACTER_POSES } from './art';
import { authoredCrewAtlas } from './orrbi';
import { ORRBI_ROLES, type OrrbiRole } from './orrbi-roles';

export const STATION_CREW_SOURCE = '/art/space/orrbi/station-roles.png';
let stationSource: CanvasImageSource | undefined;
export function stationCrewImage(source?: CanvasImageSource): CanvasImageSource {
  if (source) stationSource = source;
  return (stationSource ??= authoredStationCrewAtlas());
}

/** Clothing follows the same facing, lean and crouch as the source shell. */
function uniform(c: CanvasRenderingContext2D, role: OrrbiRole, dir: number, pose: string, frame: number) {
  const side = dir % 2 !== 0,
    front = dir === 2,
    back = dir === 0;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const ink = '#172c46';
  const cap = (color: string, band: string) => {
    r(10, 8, 12, 2, ink);
    r(9, 10, 14, 2, color);
    r(dir === 1 ? 20 : dir === 3 ? 5 : 7, 12, side ? 7 : 18, 1, band);
    r(15, 8, 2, 2, role.shade); // The antenna passes through the crown.
  };
  const bag = (color: string) => {
    const x = dir === 3 ? 2 : 24;
    r(x, 24, 6, 7, ink);
    r(x + 1, 25, 4, 5, color);
    r(x + 2, 24, 2, 1, role.trim);
    return x;
  };
  const belt = () => {
    r(9, 27, 14, 2, ink);
    r(14, 27, 3, 1, role.trim);
  };
  c.save();
  c.translate(
    pose === 'run' && side ? (dir === 1 ? 1 : -1) : 0,
    ['hide', 'crouch', 'peek'].includes(pose) ? 3 : 0,
  );
  // Shared tailored lower torso, hem and side sleeves leave every white face readable.
  r(10, 24, 12, 4, role.uniform);
  r(11, 28, 10, 1, ink);
  r(8, 23, 2, 4, role.uniform);
  r(22, 23, 2, 4, role.uniform);
  if (role.id === 'pilot') {
    cap(role.uniform, role.trim);
    r(6, 16, 2, 5, ink);
    r(24, 16, 2, 5, ink);
    if (!back) {
      r(dir === 3 ? 5 : 24, 21, 1, 3, ink);
      r(dir === 3 ? 6 : 21, 24, 4, 1, ink);
    }
    r(10, 24, 3, 1, role.trim);
    r(19, 24, 3, 1, role.trim);
    r(14, 25, 4, 1, role.trim);
    r(15, 24, 2, 3, role.trim);
    if (back) {
      r(12, 18, 8, 8, role.uniform);
      r(14, 20, 4, 1, role.trim);
    }
  } else if (role.id === 'civilian') {
    // Knitted scarf, long jacket and a cross-body day bag.
    r(8, 25, 16, 2, role.trim);
    r(dir === 3 ? 8 : 22, 26, 2, 5, role.trim);
    r(15, 27, 1, 2, '#d9bd87');
    if (back || side) {
      r(dir === 1 ? 8 : 20, 18, 2, 9, '#d8ae83');
      bag('#bf886b');
    }
  } else if (role.id === 'trader') {
    // An apron, sample satchel and handheld stock ledger distinguish the merchant.
    r(8, 18, 2, 9, role.uniform);
    r(22, 18, 2, 9, role.uniform);
    r(11, 24, 10, 5, role.uniform);
    r(12, 25, 8, 1, role.trim);
    r(12, 27, 3, 2, '#ae8b54');
    r(17, 27, 3, 2, '#ae8b54');
    bag('#be8a4e');
    if (!back) {
      const x = dir === 3 ? 3 : 23;
      r(x, 21, 5, 6, ink);
      r(x + 1, 22, 3, 4, '#d5dec6');
      r(x + 1, 23, 2, 1, '#6c8c9a');
    }
  } else if (role.id === 'security') {
    cap('#263f63', '#a5c0c8');
    r(7, 21, 3, 4, '#afc2cb');
    r(22, 21, 3, 4, '#afc2cb');
    belt();
    if (back) {
      r(10, 16, 12, 10, role.uniform);
      r(12, 18, 8, 2, '#a5c0c8');
      r(14, 21, 4, 1, '#697f99');
    } else {
      const x = dir === 3 ? 10 : 18;
      r(x, 24, 3, 2, role.trim);
      r(x + 1, 26, 1, 1, role.trim);
    }
    r(dir === 3 ? 6 : 24, 24, 2, 5, ink);
    r(dir === 3 ? 6 : 24, 24, 1, 2, '#63c7d5');
  } else if (role.id === 'engineer') {
    cap('#e7b34c', '#f6d989');
    r(10, 9, 2, 3, '#fff0ba');
    r(20, 9, 1, 3, '#ae772e');
    r(9, 22, 2, 5, '#d2b57b');
    r(21, 22, 2, 5, '#d2b57b');
    belt();
    r(10, 26, 3, 3, '#825e35');
    r(19, 26, 3, 3, '#825e35');
    const x = dir === 3 ? 4 : 26;
    r(x, 24, 2, 6, '#a8c5cd');
    r(x - 1, 23, 4, 2, '#a8c5cd');
    r(x, 23, 2, 1, ink);
    if (back) {
      r(12, 18, 8, 7, role.uniform);
      r(13, 19, 2, 5, '#c5af71');
    }
  } else if (role.id === 'medic') {
    cap('#e2eade', '#42b7be');
    r(9, 24, 3, 5, role.uniform);
    r(20, 24, 3, 5, role.uniform);
    r(15, 24, 2, 5, role.trim);
    const x = bag('#e2eade');
    r(x + 2, 26, 2, 3, role.trim);
    r(x + 1, 27, 4, 1, role.trim);
    if (back) {
      r(11, 17, 10, 10, role.uniform);
      r(15, 19, 2, 5, role.trim);
      r(13, 21, 6, 1, role.trim);
    }
  } else if (role.id === 'botanist') {
    cap('#c4ae70', '#e6d298');
    r(5, 12, 22, 1, '#e6d298');
    r(9, 20, 2, 7, role.uniform);
    r(21, 20, 2, 7, role.uniform);
    r(11, 24, 10, 5, role.uniform);
    r(13, 25, 6, 3, '#879665');
    if (back) {
      r(11, 18, 2, 8, role.uniform);
      r(19, 18, 2, 8, role.uniform);
    }
    const x = bag('#b99765');
    r(x + 2, 24, 1, 4, '#6a9d67');
    r(x + 1, 24, 3, 1, '#9dce7d');
  } else if (role.id === 'dockworker') {
    cap('#d7a93e', '#f0d477');
    r(10, 9, 2, 3, '#f7e5a2');
    r(8, 21, 3, 7, role.uniform);
    r(21, 21, 3, 7, role.uniform);
    r(9, 24, 2, 1, role.trim);
    r(21, 24, 2, 1, role.trim);
    r(10, 27, 12, 1, role.trim);
    r(15, 24, 2, 3, ink);
    if (back) {
      r(10, 17, 12, 9, role.uniform);
      r(11, 19, 2, 7, role.trim);
      r(19, 19, 2, 7, role.trim);
    }
    const x = bag('#54738c');
    r(x + 1, 26, 4, 1, '#c8d9d9');
  }
  // One extra contact pixel makes the near sleeve follow the working gesture.
  if (front && ['interact', 'inspect', 'rummage'].includes(pose))
    r(6 + frame * 2, 23 - frame, 2, 2, role.uniform);
  c.restore();
}

/** Exported PNG contains eight complete jobs, including all four facings and twelve poses. */
export function authoredStationCrewAtlas(source: CanvasImageSource = authoredCrewAtlas()) {
  const base = document.createElement('canvas');
  base.width = 384;
  base.height = CHARACTER_POSES.length * 36;
  const b = base.getContext('2d')!;
  b.drawImage(source, 0, 0);
  const pixels = b.getImageData(0, 0, base.width, base.height);
  const sheet = document.createElement('canvas');
  sheet.width = 384;
  sheet.height = base.height * ORRBI_ROLES.length;
  const c = sheet.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  ORRBI_ROLES.forEach((role, member) => {
    const colored = new ImageData(new Uint8ClampedArray(pixels.data), base.width, base.height);
    const colors = [
      [7, 133, 237, role.shell],
      [7, 91, 194, role.shade],
      [83, 186, 255, role.light],
    ] as const;
    for (let i = 0; i < colored.data.length; i += 4) {
      const replace = colors.find(
        ([r, g, b]) => colored.data[i] === r && colored.data[i + 1] === g && colored.data[i + 2] === b,
      );
      if (replace) {
        const value = parseInt(replace[3].slice(1), 16);
        colored.data[i] = value >> 16;
        colored.data[i + 1] = (value >> 8) & 255;
        colored.data[i + 2] = value & 255;
      }
    }
    c.putImageData(colored, 0, member * base.height);
    CHARACTER_POSES.forEach((pose, p) => {
      for (let dir = 0; dir < 4; dir++)
        for (let frame = 0; frame < 3; frame++) {
          c.save();
          c.translate((dir * 3 + frame) * 32, (member * CHARACTER_POSES.length + p) * 36);
          c.beginPath();
          c.rect(0, 0, 32, 36);
          c.clip();
          uniform(c, role, dir, pose, frame);
          c.restore();
        }
    });
  });
  return sheet;
}
