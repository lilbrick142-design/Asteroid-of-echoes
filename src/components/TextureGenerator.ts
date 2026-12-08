import * as THREE from 'three';
import { SongItem } from '../types';

const albumCanvasCache = new Map<number, HTMLCanvasElement>();
const albumTextureCache = new Map<number, THREE.CanvasTexture>();
const albumDataUrlCache = new Map<number, string>();

function renderAlbumCanvas(song: SongItem): HTMLCanvasElement {
  const existing = albumCanvasCache.get(song.id);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, song.color);
  grad.addColorStop(0.55, song.secondaryColor);
  grad.addColorStop(1, '#100c1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle paper/starlight shimmer dots
  ctx.fillStyle = 'rgba(243, 238, 248, 0.16)';
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 137 + song.id * 97) % 480) + 16;
    const sy = ((i * 211 + song.id * 53) % 340) + 16;
    const sr = (i % 3 === 0 ? 2.1 : 1.1);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  if (song.id === 1) {
    // My Love Mine All Mine — Celestial Rose & Wishing Comet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(256, 206, 108, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 240, 243, 0.88)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.arc(256 + Math.cos(angle) * 58, 206 + Math.sin(angle) * 58, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(241, 223, 180, 0.9)';
    ctx.beginPath();
    ctx.arc(256, 206, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (song.id === 2) {
    // Lady — Zero-Gravity Intersecting Orbits
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(226, 206, 92, 52, -0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(286, 206, 92, 52, 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffafcc';
    ctx.beginPath();
    ctx.arc(210, 178, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8f1ff';
    ctx.beginPath();
    ctx.arc(302, 232, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (song.id === 3) {
    // Heather — Moon & Lavender Stems
    ctx.fillStyle = 'rgba(238, 230, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(256, 172, 72, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.74)';
    ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(256 + i * 28, 326);
      ctx.quadraticCurveTo(256 + i * 32, 262, 256 + i * 40, 218);
      ctx.stroke();
    }
  } else if (song.id === 4) {
    // Best Part — Constellation Burst
    ctx.strokeStyle = 'rgba(255, 232, 178, 0.88)';
    ctx.lineWidth = 2.5;
    const pts: [number, number][] = [
      [150, 218],
      [210, 162],
      [270, 192],
      [345, 142],
      [310, 252],
    ];
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    ctx.fillStyle = '#fff8e7';
    pts.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (song.id === 5) {
    // Midnight Sun — Luminous Horizon Sun
    ctx.fillStyle = 'rgba(255, 243, 176, 0.92)';
    ctx.beginPath();
    ctx.arc(256, 224, 84, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 3;
    for (let y = 240; y <= 310; y += 16) {
      ctx.beginPath();
      ctx.moveTo(125, y);
      ctx.lineTo(387, y);
      ctx.stroke();
    }
  } else if (song.id === 6) {
    // Come Over and Love Me — Nested Gallery Frames
    ctx.strokeStyle = 'rgba(255, 240, 235, 0.88)';
    ctx.lineWidth = 5;
    ctx.strokeRect(156, 114, 200, 200);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(180, 138, 152, 152);
    ctx.fillStyle = 'rgba(241, 223, 180, 0.25)';
    ctx.fillRect(198, 156, 116, 116);
  } else {
    // Beige — Two Dancing Silhouettes & Flowing Ribbons
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.88)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(234, 208, 48, 86, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(205, 180, 219, 0.9)';
    ctx.beginPath();
    ctx.ellipse(278, 208, 48, 86, 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath();
    ctx.arc(224, 136, 12, 0, Math.PI * 2);
    ctx.arc(288, 144, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(241, 223, 180, 0.48)';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 484, 484);

  const vig = ctx.createRadialGradient(256, 256, 140, 256, 256, 360);
  vig.addColorStop(0, 'rgba(11,10,31,0)');
  vig.addColorStop(1, 'rgba(11,10,31,0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#f3eef8';
  ctx.shadowColor = 'rgba(11,10,31,0.9)';
  ctx.shadowBlur = 10;

  ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(song.title, 256, 414, 444);

  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(241, 223, 180, 0.88)';
  ctx.fillText(song.artist, 256, 452, 420);

  albumCanvasCache.set(song.id, canvas);
  return canvas;
}

export class TextureGenerator {
  /**
   * Returns a cached shared CanvasTexture for the given song so collectibles,
   * orbit ring, and replay reuse identical GPU textures without duplication.
   */
  static getCachedAlbumTexture(song: SongItem, maxAnisotropy = 4): THREE.CanvasTexture {
    const cached = albumTextureCache.get(song.id);
    if (cached) {
      if (cached.anisotropy !== maxAnisotropy) {
        cached.anisotropy = maxAnisotropy;
        cached.needsUpdate = true;
      }
      return cached;
    }
    const canvas = renderAlbumCanvas(song);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;
    texture.userData.sharedAsset = true;
    albumTextureCache.set(song.id, texture);
    return texture;
  }

  /**
   * Backwards-compatible alias that now delegates to the shared cache.
   */
  static createAlbumTexture(song: SongItem, maxAnisotropy = 4): THREE.CanvasTexture {
    return TextureGenerator.getCachedAlbumTexture(song, maxAnisotropy);
  }

  /**
   * Cached data URL of the generated album cover for 2D UI (Jukebox / Victory).
   */
  static getAlbumCoverDataUrl(song: SongItem): string {
    const cached = albumDataUrlCache.get(song.id);
    if (cached) return cached;
    if (typeof document === 'undefined') return '';
    const canvas = renderAlbumCanvas(song);
    try {
      const url = canvas.toDataURL('image/png');
      albumDataUrlCache.set(song.id, url);
      return url;
    } catch {
      return '';
    }
  }

  /**
   * High-resolution 2:1 equirectangular starfield & subtle Milky Way dome texture.
   */
  static createStarfieldTexture(width = 2048): THREE.CanvasTexture {
    const w = Math.max(1024, Math.min(4096, width));
    const h = Math.round(w / 2);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#070618');
    bgGrad.addColorStop(0.5, '#0d0b24');
    bgGrad.addColorStop(1, '#060514');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle tilted Milky Way band (Letters from the Moon palette: plum, violet, rose, champagne)
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-0.32);
    const bandGrad = ctx.createLinearGradient(0, -h * 0.28, 0, h * 0.28);
    bandGrad.addColorStop(0, 'rgba(42, 23, 69, 0)');
    bandGrad.addColorStop(0.32, 'rgba(107, 78, 155, 0.14)');
    bandGrad.addColorStop(0.5, 'rgba(185, 167, 230, 0.17)');
    bandGrad.addColorStop(0.68, 'rgba(227, 178, 156, 0.09)');
    bandGrad.addColorStop(1, 'rgba(27, 16, 51, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(-w * 0.75, -h * 0.28, w * 1.5, h * 0.56);
    ctx.restore();

    const nebulaGradients = [
      { x: 0.22, y: 0.34, r: 0.28, c1: 'rgba(107, 78, 155, 0.18)', c2: 'rgba(27, 16, 51, 0)' },
      { x: 0.72, y: 0.58, r: 0.32, c1: 'rgba(127, 214, 220, 0.09)', c2: 'rgba(11, 10, 31, 0)' },
      { x: 0.42, y: 0.62, r: 0.26, c1: 'rgba(227, 178, 156, 0.13)', c2: 'rgba(42, 23, 69, 0)' },
      { x: 0.84, y: 0.28, r: 0.24, c1: 'rgba(241, 223, 180, 0.09)', c2: 'rgba(0, 0, 0, 0)' },
    ];

    nebulaGradients.forEach((n) => {
      const g = ctx.createRadialGradient(n.x * w, n.y * h, 8, n.x * w, n.y * h, n.r * w);
      g.addColorStop(0, n.c1);
      g.addColorStop(1, n.c2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });

    // Deterministic seeded stars so texture stays harmonious across quality changes
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const starColors = ['#f3eef8', '#b9a7e6', '#f1dfb4', '#e3b29c', '#cfe2ff', '#7fd6dc'];
    const starCount = Math.round(1100 * (w / 1024));
    const scale = w / 2048;

    for (let i = 0; i < starCount; i++) {
      const x = rand() * w;
      const inBand = i % 3 !== 0;
      let y: number;
      if (inBand) {
        const bandCenter = h * 0.5 + Math.sin((x / w) * Math.PI * 2) * h * 0.18;
        y = (bandCenter + (rand() - 0.5 + (rand() - 0.5)) * h * 0.24 + h) % h;
      } else {
        y = rand() * h;
      }
      const rRoll = rand();
      const radius = (rRoll < 0.9 ? 0.55 + rand() * 0.9 : 1.5 + rand() * 1.4) * Math.max(0.75, scale);
      const alpha = 0.28 + rand() * 0.68;
      const color = starColors[Math.floor(rand() * starColors.length)];

      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();

      if (rRoll > 0.985) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.7 * Math.max(0.75, scale);
        ctx.globalAlpha = alpha * 0.55;
        const arm = 7 * Math.max(0.75, scale);
        ctx.beginPath();
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1.0;

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
  }

  static createNebulaCloudTexture(size = 256): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    const puffs = [
      { x: 0.5, y: 0.5, r: 0.48, a: 0.36 },
      { x: 0.36, y: 0.44, r: 0.32, a: 0.26 },
      { x: 0.65, y: 0.55, r: 0.34, a: 0.24 },
      { x: 0.48, y: 0.34, r: 0.26, a: 0.18 },
      { x: 0.54, y: 0.66, r: 0.28, a: 0.16 },
    ];
    for (const p of puffs) {
      const g = ctx.createRadialGradient(
        p.x * size,
        p.y * size,
        0,
        p.x * size,
        p.y * size,
        p.r * size
      );
      g.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
      g.addColorStop(0.55, `rgba(255, 255, 255, ${p.a * 0.28})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  static createAsteroidRockTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#2d2242';
    ctx.fillRect(0, 0, 512, 512);

    let seed = 8813;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 55; i++) {
      const cx = rand() * 512;
      const cy = rand() * 512;
      const cr = 10 + rand() * 30;

      const g = ctx.createRadialGradient(cx, cy, cr * 0.15, cx, cy, cr);
      g.addColorStop(0, '#1a132c');
      g.addColorStop(0.76, '#483868');
      g.addColorStop(1, '#2d2242');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine mineral flecks in plum and faint rose-gold
    for (let i = 0; i < 220; i++) {
      const sx = rand() * 512;
      const sy = rand() * 512;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(227, 178, 156, 0.35)' : 'rgba(139, 111, 184, 0.28)';
      ctx.fillRect(sx, sy, 2, 2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    return texture;
  }

  static createEarthTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 256);
    oceanGrad.addColorStop(0, '#dce9fa');
    oceanGrad.addColorStop(0.11, '#244e85');
    oceanGrad.addColorStop(0.5, '#112a54');
    oceanGrad.addColorStop(0.89, '#244e85');
    oceanGrad.addColorStop(1, '#dce9fa');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 512, 256);

    const blobs = [
      { x: 110, y: 112, rx: 52, ry: 34, c: '#2f6b56' },
      { x: 145, y: 156, rx: 28, ry: 38, c: '#428e72' },
      { x: 265, y: 98, rx: 64, ry: 32, c: '#39684c' },
      { x: 280, y: 148, rx: 38, ry: 34, c: '#54a984' },
      { x: 375, y: 118, rx: 55, ry: 36, c: '#2f6b56' },
      { x: 405, y: 170, rx: 28, ry: 18, c: '#589e7c' },
    ];
    blobs.forEach((b) => {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx, b.ry, 0.2, 0, Math.PI * 2);
      ctx.fill();
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
  }

  /**
   * Warm golden city-lights clusters aligned roughly with the stylized Earth continents.
   */
  static createEarthNightLightsTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 512, 256);

    const centers = [
      { x: 108, y: 108, rx: 42, ry: 22 },
      { x: 146, y: 155, rx: 18, ry: 26 },
      { x: 260, y: 96, rx: 50, ry: 20 },
      { x: 280, y: 145, rx: 24, ry: 22 },
      { x: 376, y: 118, rx: 44, ry: 24 },
      { x: 404, y: 170, rx: 18, ry: 12 },
    ];

    let seed = 31337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (const c of centers) {
      for (let i = 0; i < 48; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.pow(rand(), 0.7);
        const px = c.x + Math.cos(a) * c.rx * d;
        const py = c.y + Math.sin(a) * c.ry * d;
        const rad = 0.8 + rand() * 2.2;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad * 2.1);
        g.addColorStop(0, 'rgba(255, 224, 158, 0.92)');
        g.addColorStop(0.5, 'rgba(227, 178, 156, 0.42)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rad * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }
}
