import * as THREE from 'three';
import { MemoryDeckContentData, MemorySequencePayload } from './types';

export interface ActiveMemoryDisplay {
  speaker: string;
  text: string;
  mood: 'warm' | 'nostalgic' | 'gentle' | 'starlight';
  alpha: number;
}

/**
 * Drives curated, sparse multi-sensory Memory Sequences triggered by anchor artifacts
 * inside The Memory Deck. Guarantees zero overlap, zero softlocks, and smooth fade-in/out.
 */
export class MemorySequenceManager {
  private readonly playedIds = new Set<string>();
  private activeSeq: MemorySequencePayload | null = null;
  private elapsed = 0;
  private alpha = 0;
  private cooldown = 0;

  constructor(private content: MemoryDeckContentData) {}

  public setContent(content: MemoryDeckContentData) {
    this.content = content;
  }

  public reset() {
    this.playedIds.clear();
    this.activeSeq = null;
    this.elapsed = 0;
    this.alpha = 0;
    this.cooldown = 0;
  }

  public triggerById(id: string): boolean {
    if (this.activeSeq || this.cooldown > 0) return false;
    if (this.playedIds.has(id)) return false;
    const payload = this.content.memorySequences[id];
    if (!payload) return false;

    this.playedIds.add(id);
    this.activeSeq = payload;
    this.elapsed = 0;
    this.alpha = 0;
    return true;
  }

  public isActive(): boolean {
    return this.activeSeq !== null && this.alpha > 0.02;
  }

  public getAlpha(): number {
    return this.alpha;
  }

  public getMood(): 'warm' | 'nostalgic' | 'gentle' | 'starlight' | null {
    return this.activeSeq ? this.activeSeq.mood : null;
  }

  public getDisplay(): ActiveMemoryDisplay | null {
    if (!this.activeSeq || this.alpha < 0.02) return null;
    return {
      speaker: this.activeSeq.speaker,
      text: this.activeSeq.text,
      mood: this.activeSeq.mood,
      alpha: this.alpha,
    };
  }

  public update(delta: number) {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - delta);
    }

    if (!this.activeSeq) {
      this.alpha = THREE.MathUtils.damp(this.alpha, 0, 6, delta);
      return;
    }

    this.elapsed += delta;
    const dur = Math.max(3.5, this.activeSeq.duration);
    const fadeIn = THREE.MathUtils.smoothstep(this.elapsed, 0, 0.9);
    const fadeOut = 1 - THREE.MathUtils.smoothstep(this.elapsed, dur - 1.2, dur);
    this.alpha = THREE.MathUtils.clamp(fadeIn * fadeOut, 0, 1);

    if (this.elapsed >= dur) {
      this.activeSeq = null;
      this.elapsed = 0;
      this.alpha = 0;
      this.cooldown = 2.0;
    }
  }
}
