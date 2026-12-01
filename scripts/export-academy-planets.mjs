// Export the pinned PixelPlanets shaders to PNGs; no generator runs in the game.
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = 'public/art/space/planets/';
const source = {};
for (const name of ['PlanetUnder', 'PlanetLandmass', 'NoAtmosphere'])
  source[name] = await readFile(root + 'source/' + name + '.gdshader', 'utf8');
const worlds = [
  {
    id: 'verdant',
    name: 'Verdant',
    seed: 7.947,
    ocean: ['#78b9bd', '#397a91', '#20384e'],
    land: ['#c7ce88', '#78a375', '#426d69', '#263f50'],
    cutoff: 0.53,
  },
  {
    id: 'glacier',
    name: 'Glacier',
    seed: 4.731,
    ocean: ['#b9d8dc', '#6d9eb7', '#344c72'],
    land: ['#ecedda', '#b7d6d5', '#7da6b5', '#405d7a'],
    cutoff: 0.48,
  },
  { id: 'moon', name: 'Lunar relay', seed: 3.14, ocean: ['#c5c5ac', '#83949c', '#3c5269'] },
];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  for (const world of worlds) {
    const png = await page.evaluate(
      ({ source, world }) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 96;
        const gl = canvas.getContext('webgl2', {
          alpha: true,
          premultipliedAlpha: false,
          preserveDrawingBuffer: true,
        });
        if (!gl) throw new Error('WebGL2 required for development export');
        function layer(name, colors, overrides = {}) {
          const values = {
            pixels: 96,
            rotation: 0.2,
            light_origin: [0.31, 0.29],
            time_speed: 0.2,
            dither_size: 1,
            light_border_1: 0.38,
            light_border_2: 0.63,
            size: 5.228,
            OCTAVES: 5,
            seed: world.seed,
            time: 4,
            should_dither: true,
            land_cutoff: world.cutoff ?? 0.5,
            ...overrides,
          };
          const vector = (hex) =>
            `vec4(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(7)).join(',')},1.0)`;
          const declarations =
            Object.entries(values)
              .map(([key, value]) => {
                if (Array.isArray(value)) return `const vec2 ${key}=vec2(${value.join(',')});`;
                if (typeof value === 'boolean') return `const bool ${key}=${value};`;
                return `const ${key === 'OCTAVES' ? 'int' : 'float'} ${key}=${key === 'OCTAVES' ? value : Number(value).toFixed(7)};`;
              })
              .join('\n') +
            `\nconst vec4 colors[${colors.length}]=vec4[${colors.length}](${colors.map(vector).join(',')});`;
          const fragment =
            '#version 300 es\nprecision highp float;\nin vec2 UV;\nout vec4 COLOR;\n' +
            declarations +
            '\n' +
            source[name]
              .replace(/^shader_type.*$|^render_mode.*$|^uniform.*$/gm, '')
              .replace('void fragment()', 'void main()');
          function compile(type, text) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, text);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
              throw new Error(gl.getShaderInfoLog(shader));
            return shader;
          }
          const program = gl.createProgram();
          gl.attachShader(
            program,
            compile(
              gl.VERTEX_SHADER,
              '#version 300 es\nin vec2 p;out vec2 UV;void main(){UV=vec2((p.x+1.0)*0.5,(1.0-p.y)*0.5);gl_Position=vec4(p,0.0,1.0);}',
            ),
          );
          gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
          gl.linkProgram(program);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS))
            throw new Error(gl.getProgramInfoLog(program));
          gl.useProgram(program);
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW,
          );
          const attr = gl.getAttribLocation(program, 'p');
          gl.enableVertexAttribArray(attr);
          gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        layer(world.land ? 'PlanetUnder' : 'NoAtmosphere', world.ocean);
        if (world.land)
          layer('PlanetLandmass', world.land, {
            size: 4.292,
            OCTAVES: 6,
            light_border_1: 0.32,
            light_border_2: 0.534,
          });
        return canvas.toDataURL('image/png').split(',')[1];
      },
      { source, world },
    );
    const bytes = Buffer.from(png, 'base64');
    await writeFile(root + world.id + '.png', bytes);
    world.sha256 = createHash('sha256').update(bytes).digest('hex');
  }
} finally {
  await browser.close();
}
await writeFile(
  root + 'exports.json',
  JSON.stringify(
    {
      renderer: 'PixelPlanets Godot canvas shaders mechanically adapted to GLSL ES 3 for development export',
      resolution: 96,
      license: 'MIT',
      worlds,
    },
    null,
    2,
  ) + '\n',
);
console.log('Exported ' + worlds.map((w) => w.id).join(', ') + ' as local 96px PNGs.');
