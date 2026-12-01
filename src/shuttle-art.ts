import type { State } from './types';
import { CHARACTER_POSES, type CharacterPose } from './art';
import { orrbiCrewCanvas } from './orrbi';
import { stationCrewImage } from './station-crew-art';
import { journeyProgress } from './service-conditions';
import { shuttleManifest, shuttleStage } from './shuttle';
import { drawPip } from './pip-art';

type C = CanvasRenderingContext2D;
function polygon(c: C, points: number[][], fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function rect(c: C, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function hull(c: C, cutaway: boolean, thrust = false) {
  const r = (x: number, y: number, w: number, h: number, color: string) => rect(c, x, y, w, h, color);
  // Swept wings, paired engines and a glazed nose establish the craft's silhouette.
  polygon(
    c,
    [
      [84, 110],
      [63, 48],
      [116, 48],
      [255, 110],
    ],
    '#1c3143',
  );
  polygon(
    c,
    [
      [84, 250],
      [63, 312],
      [116, 312],
      [255, 250],
    ],
    '#1c3143',
  );
  polygon(
    c,
    [
      [85, 103],
      [72, 56],
      [111, 56],
      [227, 103],
    ],
    '#718b97',
  );
  polygon(
    c,
    [
      [85, 257],
      [72, 304],
      [111, 304],
      [227, 257],
    ],
    '#405d70',
  );
  for (const y of [126, 214]) {
    r(28, y, 62, 42, '#102330');
    r(31, y + 3, 53, 33, '#607d8d');
    r(32, y + 8, 22, 23, '#243f55');
    r(25, y + 9, 8, 22, '#91d7e3');
    r(19, y + 13, 6, 14, thrust ? '#c1eff3' : '#456c7c');
    if (thrust)
      polygon(
        c,
        [
          [19, y + 12],
          [5, y + 20],
          [19, y + 29],
        ],
        '#5cb5cc',
      );
  }
  polygon(
    c,
    [
      [58, 96],
      [468, 96],
      [551, 133],
      [603, 178],
      [551, 229],
      [468, 266],
      [58, 266],
      [42, 246],
      [42, 116],
    ],
    '#101f31',
  );
  polygon(
    c,
    [
      [65, 103],
      [466, 103],
      [546, 140],
      [589, 178],
      [546, 222],
      [466, 259],
      [65, 259],
      [50, 241],
      [50, 121],
    ],
    '#78919c',
  );
  polygon(
    c,
    [
      [72, 111],
      [465, 111],
      [537, 145],
      [574, 178],
      [537, 216],
      [465, 251],
      [72, 251],
      [59, 235],
      [59, 127],
    ],
    cutaway ? '#253e4d' : '#3e5d70',
  );
  r(90, 107, 349, 4, '#c4d2c9');
  r(90, 252, 349, 3, '#2a4257');
  r(298, 101, 44, 10, '#b9ae83');
  r(305, 104, 30, 4, '#304b59');
  // The pilot's cockpit remains visible in both exterior and cabin views.
  polygon(
    c,
    [
      [468, 124],
      [527, 151],
      [556, 178],
      [527, 206],
      [468, 235],
    ],
    '#102d42',
  );
  polygon(
    c,
    [
      [478, 135],
      [522, 157],
      [543, 178],
      [522, 197],
      [478, 219],
    ],
    '#346d85',
  );
  r(474, 139, 3, 76, '#a1c7ca');
  r(483, 176, 57, 3, '#799da8');
  if (!cutaway) {
    r(95, 136, 338, 88, '#486879');
    r(112, 143, 309, 3, '#8fa6ad');
    for (const x of [115, 180, 245, 370]) {
      r(x, 113, 27, 13, '#16364b');
      r(x + 3, 115, 20, 3, '#71bbcc');
    }
    r(297, 119, 47, 117, '#314b5d');
    r(302, 127, 37, 99, '#657f89');
    r(318, 134, 3, 80, '#d4ba75');
    r(104, 230, 119, 4, '#d4ba75');
    r(106, 235, 65, 2, '#263f51');
  }
}

export function shuttleExteriorCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  hull(canvas.getContext('2d')!, false);
  return canvas;
}

/** The Academy's direct service shares the existing hull and native crew pixels. */
export function drawAdventureShuttle(c: C, elapsed: number, reducedMotion: boolean, quietPet: boolean) {
  c.reset(); c.imageSmoothingEnabled = false;
  rect(c,0,0,640,360,'#070e1d');
  for(let i=0;i<50;i++)rect(c,(i*83+(reducedMotion?0:elapsed*18))%640,10+i*47%338,i%9?1:2,1,'#718b97');
  const arriving=elapsed>6.8, boarding=elapsed<1.2;
  hull(c,true,!arriving&&!boarding);
  rect(c,77,125,373,117,'#304b57');rect(c,88,204,351,29,'#233a48');
  for(const x of [168,282]){
    rect(c,x-25,151,50,49,'#152c40');rect(c,x-22,155,44,39,'#75929e');
    rect(c,x-19,158,38,29,'#426579');rect(c,x-23,196,46,14,'#476575');
  }
  const t=reducedMotion?1:boarding?elapsed/1.2:arriving?Math.max(0,(8-elapsed)/1.2):1;
  const x=89+(168-89)*t,y=222-22*t,crew=orrbiCrewCanvas();
  if(t<.98)frame(c,crew,0,'walk',arriving?3:1,Math.floor(elapsed*8)%3,x,y);
  else{
    c.drawImage(crew,192,0,32,28,136,142,64,56);
    rect(c,152,198,12,12,'#0785ed');rect(c,172,198,12,12,'#0785ed');
    rect(c,150,208,14,6,'#102b46');rect(c,172,208,14,6,'#102b46');
    rect(c,152,192,32,4,'#d5bf83');
  }
  c.save();c.translate(89+(282-89)*t-32,222-18*t-60);c.scale(2,2);
  drawPip(c,t<.98?'walk':'sit',t<.98?arriving?3:1:0,reducedMotion||quietPet?0:Math.floor(elapsed*8));c.restore();
  if(t>=.98)rect(c,261,196,42,4,'#d5bf83');
  rect(c,472,159,34,46,'#182d41');c.drawImage(stationCrewImage(),96,0,32,28,459,136,64,56);
  rect(c,512,161,14,33,'#1c354a');rect(c,514,164,8,12,'#6ad3d5');
  c.font='13px Atkinson';c.textAlign='center';c.fillStyle='#e8ebd3';c.fillText('You',168,248);c.fillText('Pip',282,248);
}

function frame(
  c: C,
  source: CanvasImageSource,
  member: number,
  pose: CharacterPose,
  dir: number,
  f: number,
  x: number,
  y: number,
) {
  c.drawImage(
    source,
    (dir * 3 + f) * 32,
    (member * CHARACTER_POSES.length + CHARACTER_POSES.indexOf(pose)) * 36,
    32,
    36,
    Math.round(x - 32),
    Math.round(y - 66),
    64,
    72,
  );
}

export function drawShuttleJourney(c: C, s: State) {
  c.reset();
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => rect(c, x, y, w, h, color);
  r(0, 0, 640, 360, '#070e1d');
  const leg = s.actors[0].journey[0],
    progress = journeyProgress(leg, s.time),
    stage = shuttleStage(s);
  const shift = s.settings.reducedMotion ? 0 : progress * 180;
  for (let i = 0; i < 72; i++)
    r(
      (((i * 83 - shift) % 650) + 650) % 650,
      12 + ((i * 47) % 338),
      i % 9 ? 1 : 2,
      1,
      i % 9 ? '#33455e' : '#90a5b2',
    );
  // A distant planet, kept outside the transparent cutaway.
  polygon(
    c,
    [
      [514, 0],
      [640, 0],
      [640, 88],
      [613, 73],
      [578, 43],
    ],
    '#142c40',
  );
  polygon(
    c,
    [
      [540, 0],
      [640, 0],
      [640, 55],
      [612, 39],
      [578, 18],
    ],
    '#294454',
  );
  hull(c, true, stage === 'riding');
  r(77, 125, 373, 117, '#304b57');
  r(88, 204, 351, 29, '#233a48');
  for (const x of [117, 205, 293, 381]) {
    r(x, 205, 29, 1, '#68818a');
    r(x, 230, 29, 1, '#4e6a77');
  }
  // Portholes and stored cabin equipment sit on the hull, not an enormous window wall.
  for (const x of [111, 202, 293, 384]) {
    r(x, 113, 29, 17, '#142e42');
    r(x + 3, 116, 23, 10, '#315e76');
    r(x + 4, 116, 17, 2, '#7cbbc7');
  }
  r(80, 151, 28, 42, '#4e6b78');
  r(83, 155, 22, 33, '#243e51');
  r(89, 160, 10, 3, '#b4c6b8');
  r(433, 144, 13, 53, '#172d40');
  r(436, 149, 6, 12, '#62c2c9');
  r(436, 170, 6, 3, '#dfbd73');
  // Dock gangway opens only for the actual beginning/end of this journey.
  const open = stage !== 'riding';
  r(78, 157, 23, 81, open ? '#73858b' : '#536c77');
  r(82, 161, 15, 73, open ? '#b4baa0' : '#243d50');
  const crew = orrbiCrewCanvas(),
    party = shuttleManifest(s);
  const duration = Math.min(2.4, (leg.arrive - leg.depart) * 0.15);
  const seatX = [168, 267, 366],
    seatY = 200;
  for (const x of seatX) {
    r(x - 25, 151, 50, 49, '#152c40');
    r(x - 22, 155, 44, 39, '#75929e');
    r(x - 19, 158, 38, 29, '#426579');
    r(x - 23, 196, 46, 14, '#476575');
    r(x - 27, 187, 4, 24, '#9aaeb0');
    r(x + 23, 187, 4, 24, '#9aaeb0');
    r(x - 21, 211, 4, 8, '#152b3c');
    r(x + 17, 211, 4, 8, '#152b3c');
  }
  party.forEach((actor, i) => {
    let seated = true,
      x = seatX[i],
      y = seatY;
    if (!s.settings.reducedMotion && stage === 'boarding') {
      const t = Math.max(0, Math.min(1, (s.time - leg.depart - i * 0.18) / (duration - 0.45)));
      seated = t >= 1;
      const walk = Math.min(1, t * 1.5);
      x = 89 + (seatX[i] - 89) * walk;
      y = 222 - Math.max(0, t * 3 - 2) * 40;
    }
    if (!s.settings.reducedMotion && stage === 'arriving') {
      const t = Math.max(0, Math.min(1, (duration - (leg.arrive - s.time) - i * 0.15) / duration));
      seated = t < 0.15;
      x = seatX[i] + (89 - seatX[i]) * Math.max(0, (t - 0.35) / 0.65);
      y = seatY + 40 * Math.min(1, t / 0.35);
    }
    if (seated) {
      // Keep the face/torso pixels, replace standing feet with bent knees and planted boots.
      c.drawImage(crew, 6 * 32, actor.id * 12 * 36, 32, 28, seatX[i] - 32, seatY - 58, 64, 56);
      const shell = ['#0785ed', '#00a6b4', '#f24e65'][actor.id];
      r(seatX[i] - 16, seatY - 2, 12, 12, shell);
      r(seatX[i] + 4, seatY - 2, 12, 12, shell);
      r(seatX[i] - 18, seatY + 10, 14, 6, '#102b46');
      r(seatX[i] + 4, seatY + 10, 14, 6, '#102b46');
      r(seatX[i] - 16, seatY - 8, 32, 4, '#d5bf83');
      r(seatX[i] - 2, seatY - 10, 6, 8, '#f0dfaa');
    } else
      frame(
        c,
        crew,
        actor.id,
        'walk',
        stage === 'arriving' ? 3 : y < 220 ? 0 : 1,
        Math.floor(s.time * 8) % 3,
        x,
        y,
      );
    c.font = '10px Atkinson,sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#d4e0d5';
    c.fillText(actor.id === 0 ? 'You' : actor.id === 1 ? 'Mira' : 'Kit', seatX[i], 248);
  });
  // A uniformed service pilot and a small console give the pointed cockpit a purpose.
  r(472, 159, 34, 46, '#182d41');
  c.drawImage(stationCrewImage(), 96, 0, 32, 28, 459, 136, 64, 56);
  r(493, 190, 16, 8, '#243c62');
  r(507, 195, 9, 5, '#102b46');
  r(483, 184, 20, 3, '#d5bf83');
  r(512, 161, 14, 33, '#1c354a');
  r(514, 164, 8, 12, '#6ad3d5');
  r(514, 182, 8, 3, '#dfbd73');
}
