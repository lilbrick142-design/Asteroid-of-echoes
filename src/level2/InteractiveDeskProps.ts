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

function drawDiaryPageTexture(
  entry: DiaryEntryData,
  pageIdx: number,
  totalPages: number,
  deckTitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Aged cream linen paper
  const grad = ctx.createLinearGradient(0, 0, 768, 1024);
  grad.addColorStop(0, '#f3ebd8');
  grad.addColorStop(1, '#e5d8bc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 1024);

  // Subtle horizontal ink ruling
  ctx.strokeStyle = 'rgba(130, 114, 92, 0.22)';
  ctx.lineWidth = 1.5;
  for (let y = 160; y <= 920; y += 38) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(704, y);
    ctx.stroke();
  }

  // Left margin line
  ctx.strokeStyle = 'rgba(165, 88, 72, 0.28)';
  ctx.beginPath();
  ctx.moveTo(96, 68);
  ctx.lineTo(96, 956);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#6f5c46';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(deckTitle.toUpperCase(), 112, 84);

  ctx.fillStyle = '#3c2e22';
  ctx.font = 'italic 600 28px Georgia, serif';
  ctx.fillText(`${entry.date} — ${entry.heading}`, 112, 134);

  // Body lines wrapped cleanly
  ctx.fillStyle = '#2e241b';
  ctx.font = '23px Georgia, serif';
  const words = entry.body.replace(/\n\n/g, ' \n ').split(' ');
  let line = '';
  let y = 200;
  for (const w of words) {
    if (w === '\n') {
      ctx.fillText(line.trim(), 112, y);
      line = '';
      y += 58;
      continue;
    }
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 560) {
      ctx.fillText(line.trim(), 112, y);
      line = w + ' ';
      y += 38;
    } else {
      line = test;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), 112, y);
    y += 48;
  }

  // Pencil sketch motif at bottom-right
  ctx.save();
  ctx.translate(555, 760);
  ctx.strokeStyle = 'rgba(65, 55, 45, 0.65)';
  ctx.lineWidth = 2.4;
  if (entry.sketch === 'desk_lamp') {
    ctx.beginPath();
    ctx.moveTo(-40, 48);
    ctx.lineTo(30, 48);
    ctx.moveTo(-5, 48);
    ctx.lineTo(-18, -8);
    ctx.lineTo(18, -32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(24, -30, 18, Math.PI, 0);
    ctx.stroke();
  } else if (entry.sketch === 'window_stars') {
    ctx.strokeRect(-60, -40, 120, 76);
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(0, 36);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(28, -12, 12, 0, Math.PI * 2);
    ctx.stroke();
  } else if (entry.sketch === 'rocky_paw') {
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
    }
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.moveTo(0, -46);
    ctx.lineTo(0, 46);
    ctx.moveTo(-46, 0);
    ctx.lineTo(46, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Margin note & page counter
  ctx.fillStyle = '#7b4338';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(entry.marginNote, 112, 898);

  ctx.fillStyle = '#6f5c46';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`Page ${pageIdx + 1} / ${totalPages}`, 690, 964);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawPhotoFrontTexture(photo: PhotographData): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 400;
  const ctx = c.getContext('2d')!;

  // Photographic paper border
  ctx.fillStyle = '#ebe4d5';
  ctx.fillRect(0, 0, 512, 400);

  // Inner image frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(26, 26, 460, 300);
  ctx.clip();

  if (photo.motif === 'harbor_lights') {
    const g = ctx.createLinearGradient(0, 26, 0, 326);
    g.addColorStop(0, '#1e283b');
    g.addColorStop(0.6, '#394659');
    g.addColorStop(1, '#18202c');
    ctx.fillStyle = g;
    ctx.fillRect(26, 26, 460, 300);
    // Warm rain streetlamps & reflections
    [110, 220, 355].forEach((lx) => {
      const rg = ctx.createRadialGradient(lx, 145, 2, lx, 145, 42);
      rg.addColorStop(0, 'rgba(255, 212, 138, 0.95)');
      rg.addColorStop(1, 'rgba(255, 190, 100, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(lx - 45, 100, 90, 90);
      ctx.fillStyle = 'rgba(255, 198, 120, 0.25)';
      ctx.fillRect(lx - 6, 200, 12, 110);
    });
    ctx.fillStyle = '#141922';
    ctx.fillRect(26, 220, 460, 106);
  } else if (photo.motif === 'hill_observatory') {
    const g = ctx.createLinearGradient(0, 26, 0, 326);
    g.addColorStop(0, '#27314f');
    g.addColorStop(0.7, '#755348');
    g.addColorStop(1, '#262328');
    ctx.fillStyle = g;
    ctx.fillRect(26, 26, 460, 300);
    ctx.fillStyle = '#1f222a';
    ctx.beginPath();
    ctx.moveTo(26, 326);
    ctx.quadraticCurveTo(256, 178, 486, 326);
    ctx.fill();
    ctx.fillStyle = '#3b4252';
    ctx.beginPath();
    ctx.arc(285, 208, 34, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(251, 208, 68, 36);
  } else {
    const g = ctx.createLinearGradient(0, 26, 0, 326);
    g.addColorStop(0, '#131d33');
    g.addColorStop(1, '#313d57');
    ctx.fillStyle = g;
    ctx.fillRect(26, 26, 460, 300);
    // Warm observation window frame + two mugs on sill
    ctx.strokeStyle = '#6c5a46';
    ctx.lineWidth = 8;
    ctx.strokeRect(70, 56, 372, 185);
    ctx.fillStyle = '#2d231c';
    ctx.fillRect(46, 244, 420, 82);
    ctx.fillStyle = '#d49d65';
    ctx.fillRect(190, 212, 26, 32);
    ctx.fillStyle = '#7ea8c7';
    ctx.fillRect(255, 216, 24, 28);
  }
  ctx.restore();

  ctx.fillStyle = '#403429';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText(photo.frontCaption, 32, 368);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawPhotoBackTexture(photo: PhotographData): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 400;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7dec9';
  ctx.fillRect(0, 0, 512, 400);

  ctx.strokeStyle = 'rgba(130, 114, 95, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 476, 364);

  ctx.fillStyle = '#6b5743';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(photo.backDate.toUpperCase(), 42, 68);

  ctx.fillStyle = '#332820';
  ctx.font = 'italic 24px Georgia, serif';
  const words = photo.backNote.split(' ');
  let line = '';
  let y = 128;
  for (const w of words) {
    const t = line + w + ' ';
    if (ctx.measureText(t).width > 420) {
      ctx.fillText(line.trim(), 42, y);
      line = w + ' ';
      y += 40;
    } else {
      line = t;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), 42, y);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawLetterTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 960;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 768, 960);
  g.addColorStop(0, '#f4ecdb');
  g.addColorStop(1, '#e6d8be');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 768, 960);

  ctx.fillStyle = '#35291f';
  ctx.font = 'italic 25px Georgia, serif';
  const paras = text.split(/\n+/);
  let y = 115;
  for (const para of paras) {
    const words = para.trim().split(/\s+/);
    let line = '';
    for (const w of words) {
      const test = line + w + ' ';
      if (ctx.measureText(test).width > 620) {
        ctx.fillText(line.trim(), 74, y);
        line = w + ' ';
        y += 40;
      } else {
        line = test;
      }
    }
    if (line.trim()) {
      ctx.fillText(line.trim(), 74, y);
      y += 58;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawCalendarTexture(month: string, markedDay: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 480;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ede5d4';
  ctx.fillRect(0, 0, 384, 480);
  ctx.fillStyle = '#993e36';
  ctx.fillRect(0, 0, 384, 86);

  ctx.fillStyle = '#f8f3e9';
  ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(month, 192, 54);

  ctx.fillStyle = '#322921';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  const cols = 7;
  for (let d = 1; d <= 31; d++) {
    const col = (d - 1) % cols;
    const row = Math.floor((d - 1) / cols);
    const x = 44 + col * 49;
    const y = 148 + row * 56;
    ctx.fillText(String(d), x, y);
    if (d === markedDay) {
      ctx.strokeStyle = '#a8342b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 7, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
 * Diary with animated page turning, 3D flippable Photographs, Folded Letter,
 * sliding Desk Drawers, Brass Desk Lamp, Cassette Players, Magnetic Board, and Keepsake Box.
 */
export class InteractiveDeskProps {
  public readonly diaryGroup = new THREE.Group();
  public readonly diaryPageMesh: THREE.Mesh;
  private readonly diaryTurnPivot = new THREE.Group();
  private readonly diaryTurnPageMesh: THREE.Mesh;
  private diaryTextures: THREE.CanvasTexture[] = [];
  private diaryPageTurnAnim = 0;

  public readonly photos = new Map<string, PhotoMeshEntry>();

  public readonly letterGroup = new THREE.Group();
  private readonly letterLeftFlap = new THREE.Group();
  private readonly letterRightFlap = new THREE.Group();
  private letterTex: THREE.CanvasTexture;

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
  private readonly keepsakeLidPivot = new THREE.Group();
  private keepsakeOpen = false;
  private keepsakeLidAngle = 0;

  private readonly cassetteReels: THREE.Mesh[] = [];
  private readonly analogNeedles: THREE.Mesh[] = [];
  private readonly texturesToDispose: THREE.Texture[] = [];

  constructor(private readonly content: MemoryDeckContentData) {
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

    this.diaryTextures = content.diary.entries.map((entry, idx) =>
      drawDiaryPageTexture(entry, idx, content.diary.entries.length, content.diary.title)
    );
    this.texturesToDispose.push(...this.diaryTextures);

    const coverBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.32), leatherMat);
    const pageBlock = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.024, 0.295), pageEdgeMat);
    pageBlock.position.y = 0.017;

    const currentPageMat = new THREE.MeshStandardMaterial({
      map: this.diaryTextures[0],
      roughness: 0.86,
      metalness: 0.02,
    });
    this.diaryPageMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.28), currentPageMat);
    this.diaryPageMesh.rotation.x = -Math.PI / 2;
    this.diaryPageMesh.position.set(0.105, 0.031, 0);

    const leftPageMat = new THREE.MeshStandardMaterial({
      map: this.diaryTextures[0],
      roughness: 0.86,
      color: 0xe6dcc8,
    });
    const leftStaticPage = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.28), leftPageMat);
    leftStaticPage.rotation.x = -Math.PI / 2;
    leftStaticPage.position.set(-0.105, 0.031, 0);

    // Animated turning page leaf hinged along book spine
    this.diaryTurnPivot.position.set(0, 0.033, 0);
    const turnMat = new THREE.MeshStandardMaterial({
      map: this.diaryTextures[0],
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    this.diaryTurnPageMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.28), turnMat);
    this.diaryTurnPageMesh.rotation.x = -Math.PI / 2;
    this.diaryTurnPageMesh.position.set(0.102, 0, 0);
    this.diaryTurnPivot.add(this.diaryTurnPageMesh);
    this.diaryTurnPivot.visible = false;

    const bookmarkRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.003, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x8f2d2b, roughness: 0.75 })
    );
    bookmarkRibbon.position.set(0.02, 0.032, 0.04);

    this.diaryGroup.add(
      coverBack,
      pageBlock,
      leftStaticPage,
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

    // 3. Physical 3D Tri-Fold Letter
    this.letterTex = drawLetterTexture(content.letterBody);
    this.texturesToDispose.push(this.letterTex);
    const letterFrontMat = new THREE.MeshStandardMaterial({
      map: this.letterTex,
      roughness: 0.86,
    });
    const letterBackMat = new THREE.MeshStandardMaterial({
      color: 0xd8cab0,
      roughness: 0.9,
    });

    const centerSheet = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.002, 0.24), letterFrontMat);
    this.letterLeftFlap.position.set(-0.055, 0.002, 0);
    const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.002, 0.24), letterBackMat);
    leftLeaf.position.set(-0.052, 0, 0);
    this.letterLeftFlap.add(leftLeaf);

    this.letterRightFlap.position.set(0.055, 0.004, 0);
    const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.002, 0.24), letterBackMat);
    rightLeaf.position.set(0.052, 0, 0);
    const waxSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.005, 14),
      new THREE.MeshStandardMaterial({ color: 0x82252a, roughness: 0.4 })
    );
    waxSeal.position.set(0.06, 0.003, 0);
    this.letterRightFlap.add(rightLeaf, waxSeal);

    this.letterGroup.add(centerSheet, this.letterLeftFlap, this.letterRightFlap);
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
    // Pocket compass + Rocky's smooth stone inside
    const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 18), brassMat);
    compass.position.set(-0.05, 0.1, 0);
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.03, 1),
      new THREE.MeshStandardMaterial({ color: 0x6f675b, roughness: 0.75 })
    );
    stone.scale.set(1.2, 0.65, 1.0);
    stone.position.set(0.055, 0.1, 0.01);

    this.keepsakeLidPivot.position.set(0, 0.09, -0.1);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.284, 0.025, 0.204), brassMat);
    lid.position.set(0, 0.012, 0.1);
    this.keepsakeLidPivot.add(lid);

    this.keepsakeBoxGroup.add(boxBase, velvetPad, compass, stone, this.keepsakeLidPivot);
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
      nc.width = 256;
      nc.height = 256;
      const nctx = nc.getContext('2d')!;
      nctx.fillStyle = idx === 0 ? '#f4e4ad' : '#e6e1d3';
      nctx.fillRect(0, 0, 256, 256);
      nctx.fillStyle = '#33291f';
      nctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      nctx.fillText(note.title, 20, 40);
      nctx.font = '16px Georgia, serif';
      const words = note.text.split(' ');
      let l = '';
      let y = 78;
      for (const w of words) {
        if (nctx.measureText(l + w).width > 214) {
          nctx.fillText(l, 20, y);
          l = w + ' ';
          y += 28;
        } else {
          l += w + ' ';
        }
      }
      if (l) nctx.fillText(l, 20, y);
      const tex = new THREE.CanvasTexture(nc);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.texturesToDispose.push(tex);

      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.28),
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
    const tex = this.diaryTextures[clamped];
    if (tex) {
      const mat = this.diaryPageMesh.material as THREE.MeshStandardMaterial;
      mat.map = tex;
      mat.needsUpdate = true;
      if (triggerTurn) {
        const turnMat = this.diaryTurnPageMesh.material as THREE.MeshStandardMaterial;
        turnMat.map = tex;
        this.diaryPageTurnAnim = 1.0;
      }
    }
  }

  public setLetterUnfold(alpha: number) {
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    const rightOpen = THREE.MathUtils.smoothstep(a, 0, 0.58);
    const leftOpen = THREE.MathUtils.smoothstep(a, 0.32, 1.0);
    this.letterRightFlap.rotation.z = THREE.MathUtils.lerp(Math.PI * 0.96, 0.04, rightOpen);
    this.letterLeftFlap.rotation.z = -THREE.MathUtils.lerp(Math.PI * 0.94, 0.04, leftOpen);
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
