import * as THREE from 'three';
import {
  DiaryEntryData,
  InteractableArtifactId,
  MagneticNoteData,
  MemoryDeckContentData,
  PhotographData,
} from './types';

export interface InteractiveTargetInfo {
  id: InteractableArtifactId;
  object: THREE.Object3D;
  worldPos: THREE.Vector3;
  radius: number;
  label: string;
}

function configureCrispPaperTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function drawSketchMotif(
  ctx: CanvasRenderingContext2D,
  sketch: string,
  cx: number,
  cy: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(54, 42, 32, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (sketch === 'desk_lamp') {
    ctx.beginPath();
    ctx.moveTo(-46, 54);
    ctx.lineTo(36, 54);
    ctx.moveTo(-6, 54);
    ctx.lineTo(-22, -10);
    ctx.lineTo(22, -36);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(28, -32, 22, Math.PI, 0);
    ctx.stroke();
    // Soft pencil rays
    ctx.strokeStyle = 'rgba(176, 124, 58, 0.55)';
    ctx.lineWidth = 1.8;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(28 + i * 7, -6);
      ctx.lineTo(34 + i * 11, 22);
      ctx.stroke();
    }
  } else if (sketch === 'window_stars') {
    ctx.strokeRect(-70, -46, 140, 88);
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(0, 42);
    ctx.moveTo(-70, -2);
    ctx.lineTo(70, -2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(36, -20, 14, 0, Math.PI * 2);
    ctx.stroke();
    // Ringed world arc
    ctx.beginPath();
    ctx.ellipse(36, -20, 26, 7, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (sketch === 'rocky_paw') {
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.moveTo(Math.cos(a) * 52 - 5, Math.sin(a) * 52 - 5);
    }
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.moveTo(0, -54);
    ctx.lineTo(0, 54);
    ctx.moveTo(-54, 0);
    ctx.lineTo(54, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDiaryLeftTexture(
  entry: DiaryEntryData,
  pageIdx: number,
  totalPages: number,
  deckTitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 1360);
  grad.addColorStop(0, '#efe5cf');
  grad.addColorStop(0.88, '#e6d8bc');
  grad.addColorStop(1, '#d4c3a4'); // Subtle spine fold shading on right edge
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1360);

  // Ornamental inner border
  ctx.strokeStyle = 'rgba(130, 108, 84, 0.34)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(72, 72, 868, 1216);
  ctx.strokeStyle = 'rgba(130, 108, 84, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(86, 86, 840, 1188);

  // Header metadata
  ctx.fillStyle = '#6f5942';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(deckTitle.toUpperCase(), 506, 168);

  ctx.fillStyle = '#33251b';
  ctx.font = 'italic 600 42px Georgia, serif';
  ctx.fillText(entry.date, 506, 238);

  ctx.fillStyle = '#5c4632';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText(`Entry ${pageIdx + 1} · ${entry.heading}`, 506, 294);

  // Divider line with diamond ornament
  ctx.strokeStyle = 'rgba(128, 96, 66, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 340);
  ctx.lineTo(792, 340);
  ctx.stroke();

  // Large clear pencil illustration on left spread
  drawSketchMotif(ctx, entry.sketch, 506, 670, 2.35);

  // Margin annotation & chapter footer
  ctx.fillStyle = '#7b3e33';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.textAlign = 'center';
  const noteWords = entry.marginNote.split(' ');
  let noteLine = '';
  let ny = 1040;
  for (const w of noteWords) {
    const test = noteLine + w + ' ';
    if (ctx.measureText(test).width > 720) {
      ctx.fillText(noteLine.trim(), 506, ny);
      noteLine = w + ' ';
      ny += 44;
    } else {
      noteLine = test;
    }
  }
  if (noteLine.trim()) ctx.fillText(noteLine.trim(), 506, ny);

  ctx.fillStyle = '#6f5c46';
  ctx.font = '500 21px "JetBrains Mono", monospace';
  ctx.fillText(`HAVEN ARCHIVE · ${pageIdx + 1} / ${totalPages}`, 506, 1236);

  return configureCrispPaperTexture(canvas);
}

function drawDiaryPageTexture(
  entry: DiaryEntryData,
  pageIdx: number,
  totalPages: number,
  deckTitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d')!;

  // Aged cream linen paper with subtle spine shading on left edge
  const grad = ctx.createLinearGradient(0, 0, 1024, 1360);
  grad.addColorStop(0, '#d8c8a9');
  grad.addColorStop(0.08, '#f5eedc');
  grad.addColorStop(1, '#e8dcc1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1360);

  // Subtle horizontal ink ruling
  ctx.strokeStyle = 'rgba(130, 114, 92, 0.2)';
  ctx.lineWidth = 1.6;
  for (let y = 236; y <= 1188; y += 52) {
    ctx.beginPath();
    ctx.moveTo(96, y);
    ctx.lineTo(942, y);
    ctx.stroke();
  }

  // Left margin rule
  ctx.strokeStyle = 'rgba(165, 88, 72, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 92);
  ctx.lineTo(128, 1268);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#6f5c46';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(deckTitle.toUpperCase(), 148, 124);

  ctx.fillStyle = '#2d2016';
  ctx.font = 'italic 700 34px Georgia, serif';
  ctx.fillText(`${entry.date} — ${entry.heading}`, 148, 186, 780);

  // Crisp high-contrast serif prose
  ctx.fillStyle = '#231912';
  ctx.font = '32px Georgia, serif';
  const words = entry.body.replace(/\n\n/g, ' \n ').split(' ');
  let line = '';
  let y = 282;
  for (const w of words) {
    if (w === '\n') {
      ctx.fillText(line.trim(), 148, y);
      line = '';
      y += 66;
      continue;
    }
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 760) {
      ctx.fillText(line.trim(), 148, y);
      line = w + ' ';
      y += 52;
    } else {
      line = test;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), 148, y);
  }

  // Margin note & page counter
  ctx.fillStyle = '#7b3e33';
  ctx.font = 'italic 27px Georgia, serif';
  ctx.fillText(entry.marginNote, 148, 1188);

  ctx.fillStyle = '#6f5c46';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`Page ${pageIdx + 1} / ${totalPages}`, 924, 1272);

  return configureCrispPaperTexture(canvas);
}

function drawPhotoFrontTexture(photo: PhotographData): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 600;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#efe8d9';
  ctx.fillRect(0, 0, 768, 600);

  ctx.save();
  ctx.beginPath();
  ctx.rect(38, 38, 692, 452);
  ctx.clip();

  if (photo.motif === 'harbor_lights') {
    const g = ctx.createLinearGradient(0, 38, 0, 490);
    g.addColorStop(0, '#1a2438');
    g.addColorStop(0.6, '#39475b');
    g.addColorStop(1, '#161d29');
    ctx.fillStyle = g;
    ctx.fillRect(38, 38, 692, 452);
    [165, 330, 535].forEach((lx) => {
      const rg = ctx.createRadialGradient(lx, 215, 3, lx, 215, 64);
      rg.addColorStop(0, 'rgba(255, 212, 138, 0.95)');
      rg.addColorStop(1, 'rgba(255, 190, 100, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(lx - 68, 148, 136, 136);
      ctx.fillStyle = 'rgba(255, 198, 120, 0.25)';
      ctx.fillRect(lx - 9, 298, 18, 168);
    });
    ctx.fillStyle = '#141922';
    ctx.fillRect(38, 330, 692, 160);
  } else if (photo.motif === 'hill_observatory') {
    const g = ctx.createLinearGradient(0, 38, 0, 490);
    g.addColorStop(0, '#27314f');
    g.addColorStop(0.7, '#755348');
    g.addColorStop(1, '#262328');
    ctx.fillStyle = g;
    ctx.fillRect(38, 38, 692, 452);
    ctx.fillStyle = '#1f222a';
    ctx.beginPath();
    ctx.moveTo(38, 490);
    ctx.quadraticCurveTo(384, 266, 730, 490);
    ctx.fill();
    ctx.fillStyle = '#3b4252';
    ctx.beginPath();
    ctx.arc(428, 312, 52, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(376, 312, 104, 54);
  } else {
    const g = ctx.createLinearGradient(0, 38, 0, 490);
    g.addColorStop(0, '#131d33');
    g.addColorStop(1, '#313d57');
    ctx.fillStyle = g;
    ctx.fillRect(38, 38, 692, 452);
    ctx.strokeStyle = '#6c5a46';
    ctx.lineWidth = 12;
    ctx.strokeRect(104, 84, 560, 276);
    ctx.fillStyle = '#2d231c';
    ctx.fillRect(68, 366, 632, 124);
    ctx.fillStyle = '#d49d65';
    ctx.fillRect(284, 318, 40, 48);
    ctx.fillStyle = '#7ea8c7';
    ctx.fillRect(384, 324, 36, 42);
  }
  ctx.restore();

  ctx.fillStyle = '#362a20';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText(photo.frontCaption, 46, 550);

  return configureCrispPaperTexture(c);
}

function drawPhotoBackTexture(photo: PhotographData): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 600;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ebe2cd';
  ctx.fillRect(0, 0, 768, 600);

  ctx.strokeStyle = 'rgba(130, 114, 95, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 716, 548);

  ctx.fillStyle = '#6b5743';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(photo.backDate.toUpperCase(), 62, 100);

  ctx.fillStyle = '#281f18';
  ctx.font = 'italic 34px Georgia, serif';
  const words = photo.backNote.split(' ');
  let line = '';
  let y = 186;
  for (const w of words) {
    const t = line + w + ' ';
    if (ctx.measureText(t).width > 635) {
      ctx.fillText(line.trim(), 62, y);
      line = w + ' ';
      y += 54;
    } else {
      line = t;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), 62, y);

  ctx.fillStyle = '#7a634d';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText(photo.title.toUpperCase(), 62, 526);

  return configureCrispPaperTexture(c);
}

function drawLetterTexture(
  text: string,
  pageIdx: number,
  totalPages: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1360;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 1024, 1360);
  g.addColorStop(0, '#f5eedc');
  g.addColorStop(1, '#e8dbc2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1360);

  // Vertical tri-fold crease shadows matching the 3 physical paper panels
  [341, 683].forEach((fx) => {
    const crease = ctx.createLinearGradient(fx - 14, 0, fx + 14, 0);
    crease.addColorStop(0, 'rgba(90, 72, 52, 0)');
    crease.addColorStop(0.5, 'rgba(90, 72, 52, 0.14)');
    crease.addColorStop(1, 'rgba(90, 72, 52, 0)');
    ctx.fillStyle = crease;
    ctx.fillRect(fx - 14, 0, 28, 1360);
  });

  // Delicate cream stationery border
  ctx.strokeStyle = 'rgba(138, 106, 72, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, 916, 1252);

  ctx.fillStyle = '#6f5942';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('PERSONAL CORRESPONDENCE · HAVEN ARCHIVE', 96, 118);

  ctx.fillStyle = '#241a12';
  ctx.font = 'italic 33px Georgia, serif';
  const paras = text.split(/\n+/);
  let y = 205;
  for (const para of paras) {
    const words = para.trim().split(/\s+/);
    let line = '';
    for (const w of words) {
      const test = line + w + ' ';
      if (ctx.measureText(test).width > 828) {
        ctx.fillText(line.trim(), 96, y);
        line = w + ' ';
        y += 54;
      } else {
        line = test;
      }
    }
    if (line.trim()) {
      ctx.fillText(line.trim(), 96, y);
      y += 78;
    }
  }

  ctx.fillStyle = '#6f5942';
  ctx.font = '500 21px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    totalPages > 1 ? `Sheet ${pageIdx + 1} / ${totalPages}` : 'Sealed with Red Wax',
    926,
    1264
  );

  return configureCrispPaperTexture(c);
}

function slicePlaneUV(geo: THREE.PlaneGeometry, uMin: number, uMax: number) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    uv.setX(i, THREE.MathUtils.lerp(uMin, uMax, u));
  }
  uv.needsUpdate = true;
}

function drawCalendarTexture(month: string, markedDay: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe7d6';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#993e36';
  ctx.fillRect(0, 0, 512, 116);

  ctx.fillStyle = '#f8f3e9';
  ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(month, 256, 72);

  ctx.fillStyle = '#2c231c';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  const cols = 7;
  for (let d = 1; d <= 31; d++) {
    const col = (d - 1) % cols;
    const row = Math.floor((d - 1) / cols);
    const x = 58 + col * 65;
    const y = 196 + row * 74;
    ctx.fillText(String(d), x, y);
    if (d === markedDay) {
      ctx.strokeStyle = '#a8342b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y - 9, 25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return configureCrispPaperTexture(c);
}

export interface PhotoMeshEntry {
  data: PhotographData;
  group: THREE.Group;
  frontTex: THREE.CanvasTexture;
  backTex: THREE.CanvasTexture;
  homePos: THREE.Vector3;
  homeQuat: THREE.Quaternion;
}

/**
 * Manages the physical 3D interactive objects in Areas A, B, and C:
 * Diary with animated page turning & legible two-page spreads,
 * 3D flippable Photographs, UV-mapped unfolding Folded Letter,
 * sliding Desk Drawers, Brass Desk Lamp, Cassette Players, Magnetic Board, and Keepsake Box.
 */
export class InteractiveDeskProps {
  public readonly diaryGroup = new THREE.Group();
  public readonly diaryPageMesh: THREE.Mesh;
  public readonly diaryHomePos = new THREE.Vector3();
  public readonly diaryHomeQuat = new THREE.Quaternion();
  private readonly diaryLeftPageMesh: THREE.Mesh;
  private readonly diaryTurnPivot = new THREE.Group();
  private readonly diaryTurnPageMesh: THREE.Mesh;
  private diaryLeftTextures: THREE.CanvasTexture[] = [];
  private diaryTextures: THREE.CanvasTexture[] = [];
  private diaryPageTurnAnim = 0;

  public readonly photos = new Map<string, PhotoMeshEntry>();

  public readonly letterGroup = new THREE.Group();
  public readonly letterHomePos = new THREE.Vector3();
  public readonly letterHomeQuat = new THREE.Quaternion();
  private readonly letterLeftFlap = new THREE.Group();
  private readonly letterRightFlap = new THREE.Group();
  private readonly letterFaceMats: THREE.MeshStandardMaterial[] = [];
  private letterPageTextures: THREE.CanvasTexture[] = [];
  private letterPageTurnTimer = 0;

  public readonly upperDrawerPivot = new THREE.Group();
  public readonly lowerDrawerPivot = new THREE.Group();
  private upperDrawerOpen = false;
  private lowerDrawerOpen = false;
  private upperDrawerSlide = 0;
  private lowerDrawerSlide = 0;

  public readonly deskLampLight = new THREE.SpotLight(0xffb86c, 4.4, 7.5, Math.PI * 0.36, 0.55, 1.3);
  private readonly lampShadeBulbMat: THREE.MeshStandardMaterial;
  public deskLampOn = true;

  public readonly keepsakeBoxGroup = new THREE.Group();
  public readonly keepsakeHomePos = new THREE.Vector3();
  public readonly keepsakeHomeQuat = new THREE.Quaternion();
  private readonly keepsakeLidPivot = new THREE.Group();
  private keepsakeOpen = false;
  private keepsakeLidAngle = 0;

  private readonly cassetteReels: THREE.Mesh[] = [];
  private readonly analogNeedles: THREE.Mesh[] = [];
  private readonly texturesToDispose: THREE.Texture[] = [];

  constructor(private content: MemoryDeckContentData) {
    // 1. Open Leather-Bound Diary
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x4b2e22,
      roughness: 0.72,
      metalness: 0.08,
    });
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xdfd3ba,
      roughness: 0.88,
    });

    this.buildDiaryTextures(content);

    const coverBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.32), leatherMat);
    const pageBlock = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.024, 0.295), pageEdgeMat);
    pageBlock.position.y = 0.017;

    const currentPageMat = new THREE.MeshStandardMaterial({
      map: this.diaryTextures[0],
      roughness: 0.84,
      metalness: 0.02,
    });
    this.diaryPageMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.28), currentPageMat);
    this.diaryPageMesh.rotation.x = -Math.PI / 2;
    this.diaryPageMesh.position.set(0.105, 0.031, 0);

    const leftPageMat = new THREE.MeshStandardMaterial({
      map: this.diaryLeftTextures[0],
      roughness: 0.84,
      metalness: 0.02,
    });
    this.diaryLeftPageMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.28), leftPageMat);
    this.diaryLeftPageMesh.rotation.x = -Math.PI / 2;
    this.diaryLeftPageMesh.position.set(-0.105, 0.031, 0);

    // Animated turning page leaf hinged along book spine
    this.diaryTurnPivot.position.set(0, 0.033, 0);
    const turnMat = new THREE.MeshStandardMaterial({
      map: this.diaryTextures[0],
      side: THREE.DoubleSide,
      roughness: 0.84,
    });
    this.diaryTurnPageMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.28), turnMat);
    this.diaryTurnPageMesh.rotation.x = -Math.PI / 2;
    this.diaryTurnPageMesh.position.set(0.102, 0, 0);
    this.diaryTurnPivot.add(this.diaryTurnPageMesh);
    this.diaryTurnPivot.visible = false;

    const bookmarkRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.0025, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x8f2d2b, roughness: 0.75 })
    );
    bookmarkRibbon.position.set(0.008, 0.032, 0.045);

    this.diaryGroup.add(
      coverBack,
      pageBlock,
      this.diaryLeftPageMesh,
      this.diaryPageMesh,
      this.diaryTurnPivot,
      bookmarkRibbon
    );

    // 2. Three Physical Flippable 3D Photographs
    content.photographs.forEach((pData) => {
      const frontTex = drawPhotoFrontTexture(pData);
      const backTex = drawPhotoBackTexture(pData);
      this.texturesToDispose.push(frontTex, backTex);

      const pGroup = new THREE.Group();
      const cardMat = new THREE.MeshStandardMaterial({ color: 0xe5dcc8, roughness: 0.82 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.175), cardMat);
      const frontFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.214, 0.168),
        new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.48 })
      );
      frontFace.rotation.x = -Math.PI / 2;
      frontFace.position.y = 0.0024;

      const backFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.214, 0.168),
        new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.85 })
      );
      backFace.rotation.x = Math.PI / 2;
      backFace.rotation.z = Math.PI;
      backFace.position.y = -0.0024;

      pGroup.add(body, frontFace, backFace);
      this.photos.set(pData.id, {
        data: pData,
        group: pGroup,
        frontTex,
        backTex,
        homePos: new THREE.Vector3(),
        homeQuat: new THREE.Quaternion(),
      });
    });

    // 3. Physical 3D Tri-Fold Unfolding Letter (seamless 3-panel UV-sliced sheet)
    this.buildLetterTextures([content.letterBody]);
    const letterBackMat = new THREE.MeshStandardMaterial({
      color: 0xe2d4ba,
      roughness: 0.88,
    });

    const panelW = 0.084;
    const panelH = 0.305;

    const makeLetterPanelFace = (uMin: number, uMax: number) => {
      const geo = new THREE.PlaneGeometry(panelW, panelH);
      slicePlaneUV(geo, uMin, uMax);
      const mat = new THREE.MeshStandardMaterial({
        map: this.letterPageTextures[0],
        roughness: 0.84,
        metalness: 0.02,
      });
      this.letterFaceMats.push(mat);
      const face = new THREE.Mesh(geo, mat);
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.0014;
      return face;
    };

    const centerBacking = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.002, panelH), letterBackMat);
    const centerFront = makeLetterPanelFace(1 / 3, 2 / 3);
    centerBacking.add(centerFront);

    this.letterLeftFlap.position.set(-panelW * 0.5, 0.0015, 0);
    const leftBacking = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.002, panelH), letterBackMat);
    leftBacking.position.set(-panelW * 0.5, 0, 0);
    const leftFront = makeLetterPanelFace(0, 1 / 3);
    leftBacking.add(leftFront);
    this.letterLeftFlap.add(leftBacking);

    this.letterRightFlap.position.set(panelW * 0.5, 0.003, 0);
    const rightBacking = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.002, panelH), letterBackMat);
    rightBacking.position.set(panelW * 0.5, 0, 0);
    const rightFront = makeLetterPanelFace(2 / 3, 1);
    rightBacking.add(rightFront);

    const waxSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.017, 0.004, 16),
      new THREE.MeshStandardMaterial({ color: 0x82252a, roughness: 0.42 })
    );
    waxSeal.position.set(panelW * 0.52, -0.0026, 0.015);
    this.letterRightFlap.add(rightBacking, waxSeal);

    this.letterGroup.add(centerBacking, this.letterLeftFlap, this.letterRightFlap);
    this.setLetterUnfold(0);

    // 4. Lamp bulb material
    this.lampShadeBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: 0xffb866,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });

    // 5. Inscribed Brass Keepsake Box (Archive)
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb78f54,
      roughness: 0.34,
      metalness: 0.78,
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x263242,
      roughness: 0.92,
    });
    const boxBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.2), brassMat);
    boxBase.position.y = 0.045;
    const velvetPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.16), velvetMat);
    velvetPad.position.y = 0.08;
    const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 18), brassMat);
    compass.position.set(-0.05, 0.1, 0);
    const compassFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.004, 18),
      new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.65 })
    );
    compassFace.position.set(-0.05, 0.11, 0);
    const compassNeedle = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.004, 0.048),
      new THREE.MeshStandardMaterial({ color: 0x99342c, roughness: 0.45 })
    );
    compassNeedle.position.set(-0.05, 0.113, 0);
    compassNeedle.rotation.y = 0.45;
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.03, 1),
      new THREE.MeshStandardMaterial({ color: 0x525a69, roughness: 0.72, metalness: 0.18 })
    );
    stone.scale.set(1.2, 0.65, 1.0);
    stone.position.set(0.055, 0.1, 0.01);

    this.keepsakeLidPivot.position.set(0, 0.09, -0.1);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.284, 0.025, 0.204), brassMat);
    lid.position.set(0, 0.012, 0.1);
    this.keepsakeLidPivot.add(lid);

    this.keepsakeBoxGroup.add(
      boxBase,
      velvetPad,
      compass,
      compassFace,
      compassNeedle,
      stone,
      this.keepsakeLidPivot
    );
  }

  private buildDiaryTextures(content: MemoryDeckContentData) {
    this.diaryTextures.forEach((t) => t.dispose());
    this.diaryLeftTextures.forEach((t) => t.dispose());
    this.diaryTextures = content.diary.entries.map((entry, idx) =>
      drawDiaryPageTexture(entry, idx, content.diary.entries.length, content.diary.title)
    );
    this.diaryLeftTextures = content.diary.entries.map((entry, idx) =>
      drawDiaryLeftTexture(entry, idx, content.diary.entries.length, content.diary.title)
    );
    this.texturesToDispose.push(...this.diaryTextures, ...this.diaryLeftTextures);
  }

  private buildLetterTextures(pages: string[]) {
    this.letterPageTextures.forEach((t) => t.dispose());
    const safePages = pages.length > 0 ? pages : [this.content.letterBody];
    this.letterPageTextures = safePages.map((p, idx) =>
      drawLetterTexture(p, idx, safePages.length)
    );
    this.texturesToDispose.push(...this.letterPageTextures);
  }

  public refreshContent(content: MemoryDeckContentData, letterPages: string[]) {
    this.content = content;
    this.buildDiaryTextures(content);
    this.setDiaryPage(0, false);
    this.setLetterPages(letterPages);
  }

  public setLetterPages(pages: string[]) {
    this.buildLetterTextures(pages);
    this.setLetterPage(0, false);
  }

  public setLetterPage(pageIdx: number, triggerTurn = false) {
    const clamped = THREE.MathUtils.clamp(
      pageIdx,
      0,
      Math.max(0, this.letterPageTextures.length - 1)
    );
    const tex = this.letterPageTextures[clamped];
    if (tex) {
      this.letterFaceMats.forEach((mat) => {
        mat.map = tex;
        mat.needsUpdate = true;
      });
      if (triggerTurn) {
        this.letterPageTurnTimer = 0.35;
      }
    }
  }

  public createMagneticBoardMesh(notes: MagneticNoteData[]): THREE.Group {
    const group = new THREE.Group();
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0x28303b,
      roughness: 0.65,
      metalness: 0.25,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x634530,
      roughness: 0.62,
    });

    const backing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.76, 0.03), boardMat);
    const borderTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.045), frameMat);
    borderTop.position.y = 0.39;
    const borderBot = borderTop.clone();
    borderBot.position.y = -0.39;
    group.add(backing, borderTop, borderBot);

    notes.slice(0, 2).forEach((note, idx) => {
      const nc = document.createElement('canvas');
      nc.width = 512;
      nc.height = 512;
      const nctx = nc.getContext('2d')!;
      nctx.fillStyle = idx === 0 ? '#f4e4ad' : '#e6e1d3';
      nctx.fillRect(0, 0, 512, 512);
      nctx.fillStyle = '#2d231a';
      nctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
      nctx.fillText(note.title, 40, 78);
      nctx.font = '32px Georgia, serif';
      const words = note.text.split(' ');
      let l = '';
      let y = 152;
      for (const w of words) {
        if (nctx.measureText(l + w).width > 426) {
          nctx.fillText(l, 40, y);
          l = w + ' ';
          y += 52;
        } else {
          l += w + ' ';
        }
      }
      if (l) nctx.fillText(l, 40, y);
      const tex = configureCrispPaperTexture(nc);
      this.texturesToDispose.push(tex);

      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.3),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
      );
      paper.position.set(-0.28 + idx * 0.44, 0.05 - idx * 0.08, 0.02);
      paper.rotation.z = idx === 0 ? -0.05 : 0.06;
      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xb9925a, metalness: 0.7, roughness: 0.3 })
      );
      pin.position.set(paper.position.x, paper.position.y + 0.11, 0.03);
      group.add(paper, pin);
    });

    return group;
  }

  public createCalendarMesh(): THREE.Mesh {
    const tex = drawCalendarTexture(
      this.content.archive.calendarMonth,
      this.content.archive.markedDay
    );
    this.texturesToDispose.push(tex);
    return new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.54, 0.015),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82 })
    );
  }

  public createCassetteDeckMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.09, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.45, metalness: 0.55 })
    );
    body.position.y = 0.045;
    const windowRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.015, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.25 })
    );
    windowRecess.position.set(-0.03, 0.09, 0);
    g.add(body, windowRecess);

    [-0.07, 0.01].forEach((rx) => {
      const reel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12),
        new THREE.MeshStandardMaterial({ color: 0xd4c8b2, roughness: 0.5 })
      );
      reel.position.set(rx, 0.096, 0);
      this.cassetteReels.push(reel);
      g.add(reel);
    });
    return g;
  }

  public registerAnalogNeedle(needle: THREE.Mesh) {
    this.analogNeedles.push(needle);
  }

  public getLampBulbMaterial(): THREE.MeshStandardMaterial {
    return this.lampShadeBulbMat;
  }

  public setDiaryPage(pageIdx: number, triggerTurn = false) {
    const clamped = THREE.MathUtils.clamp(pageIdx, 0, Math.max(0, this.diaryTextures.length - 1));
    const rightTex = this.diaryTextures[clamped];
    const leftTex = this.diaryLeftTextures[clamped];
    if (rightTex) {
      const mat = this.diaryPageMesh.material as THREE.MeshStandardMaterial;
      mat.map = rightTex;
      mat.needsUpdate = true;
      if (triggerTurn) {
        const turnMat = this.diaryTurnPageMesh.material as THREE.MeshStandardMaterial;
        turnMat.map = rightTex;
        turnMat.needsUpdate = true;
        this.diaryPageTurnAnim = 1.0;
      }
    }
    if (leftTex) {
      const lMat = this.diaryLeftPageMesh.material as THREE.MeshStandardMaterial;
      lMat.map = leftTex;
      lMat.needsUpdate = true;
    }
  }

  public setLetterUnfold(alpha: number) {
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    const rightOpen = THREE.MathUtils.smoothstep(a, 0, 0.58);
    const leftOpen = THREE.MathUtils.smoothstep(a, 0.3, 1.0);
    this.letterRightFlap.rotation.z = THREE.MathUtils.lerp(Math.PI * 0.96, 0.025, rightOpen);
    this.letterLeftFlap.rotation.z = -THREE.MathUtils.lerp(Math.PI * 0.94, 0.025, leftOpen);
  }

  public toggleDrawer(which: 'upper' | 'lower'): boolean {
    if (which === 'upper') {
      this.upperDrawerOpen = !this.upperDrawerOpen;
      return this.upperDrawerOpen;
    }
    this.lowerDrawerOpen = !this.lowerDrawerOpen;
    return this.lowerDrawerOpen;
  }

  public toggleLamp(): boolean {
    this.deskLampOn = !this.deskLampOn;
    return this.deskLampOn;
  }

  public setKeepsakeOpen(open: boolean) {
    this.keepsakeOpen = open;
  }

  public update(delta: number, elapsed: number, tapePlaying: boolean) {
    // Animate diary turning leaf
    if (this.diaryPageTurnAnim > 0) {
      this.diaryPageTurnAnim = Math.max(0, this.diaryPageTurnAnim - delta * 2.4);
      this.diaryTurnPivot.visible = this.diaryPageTurnAnim > 0.02;
      this.diaryTurnPivot.rotation.z = THREE.MathUtils.lerp(0, Math.PI * 0.95, 1 - this.diaryPageTurnAnim);
    } else {
      this.diaryTurnPivot.visible = false;
    }

    // Gentle sheet flex when flipping between letter pages
    if (this.letterPageTurnTimer > 0) {
      this.letterPageTurnTimer = Math.max(0, this.letterPageTurnTimer - delta);
      const pulse = Math.sin((this.letterPageTurnTimer / 0.35) * Math.PI) * 0.25;
      this.letterRightFlap.rotation.z = 0.025 + pulse;
    }

    // Sliding desk drawers
    this.upperDrawerSlide = THREE.MathUtils.damp(
      this.upperDrawerSlide,
      this.upperDrawerOpen ? 0.3 : 0,
      7.5,
      delta
    );
    this.lowerDrawerSlide = THREE.MathUtils.damp(
      this.lowerDrawerSlide,
      this.lowerDrawerOpen ? 0.28 : 0,
      7.5,
      delta
    );
    this.upperDrawerPivot.position.z = this.upperDrawerSlide;
    this.lowerDrawerPivot.position.z = this.lowerDrawerSlide;

    // Brass desk lamp warmth
    const targetLamp = this.deskLampOn ? 4.4 : 0;
    this.deskLampLight.intensity = THREE.MathUtils.damp(this.deskLampLight.intensity, targetLamp, 8, delta);
    this.lampShadeBulbMat.emissiveIntensity = this.deskLampOn ? 1.55 : 0.08;

    // Keepsake box hinged lid
    const targetLid = this.keepsakeOpen ? -Math.PI * 0.58 : 0;
    this.keepsakeLidAngle = THREE.MathUtils.damp(this.keepsakeLidAngle, targetLid, 7.0, delta);
    this.keepsakeLidPivot.rotation.x = this.keepsakeLidAngle;

    // Cassette reels rotate softly while audio log plays
    if (tapePlaying) {
      this.cassetteReels.forEach((r) => {
        r.rotation.y += delta * 2.2;
      });
    }

    // Subtle analog console gauge needle drift
    this.analogNeedles.forEach((n, idx) => {
      n.rotation.z = Math.sin(elapsed * 0.7 + idx * 1.9) * 0.38 - 0.15;
    });
  }

  public dispose() {
    this.texturesToDispose.forEach((t) => t.dispose());
  }
}
