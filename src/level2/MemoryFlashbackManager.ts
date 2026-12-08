import {
  ActiveMemoryDisplay,
  MemoryFragment,
  MemoryTriggerContext,
} from './types';

const FALLBACK_FRAGMENTS: MemoryFragment[] = [
  {
    id: 'mem_seedling_promise',
    triggers: ['collect_seedling', 'plant_flower'],
    weight: 1.0,
    duration: 5.0,
    mood: 'warm',
    speaker: 'Him',
    text: '"Start with just one small thing. Even a quiet room changes once something is growing in it."',
    visualHint: 'hands_warmth',
    letterKeywords: ['small', 'begin', 'growing'],
  },
];

/**
 * Manages editable emotional memory recollections inside The Verdant Haven.
 * Enforces non-repeating history, cooldowns, and strict blocks so memories never
 * interrupt physical carrying, planting, airlock doors, or active animations.
 */
export class MemoryFlashbackManager {
  private fragments: MemoryFragment[] = [...FALLBACK_FRAGMENTS];
  private recentIds: string[] = [];
  private activeFragment: MemoryFragment | null = null;
  private activeElapsed = 0;
  private cooldownTimer = 6.0;
  private triggeredLetterPages = new Set<number>();

  public async loadFromContent(): Promise<void> {
    try {
      const res = await fetch(`/content/level2-memories.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const raw = await res.text();
      if (raw.trimStart().startsWith('<')) return;
      const parsed = JSON.parse(raw) as { fragments?: MemoryFragment[] };
      if (parsed && Array.isArray(parsed.fragments) && parsed.fragments.length > 0) {
        this.fragments = parsed.fragments;
      }
    } catch {
      // Keep fallback safely
    }
  }

  public isActive(): boolean {
    return this.activeFragment !== null;
  }

  public triggerRandom(
    context: MemoryTriggerContext,
    canInterrupt: boolean,
    probability = 0.55
  ): MemoryFragment | null {
    if (!canInterrupt || this.activeFragment || this.cooldownTimer > 0) {
      return null;
    }
    if (Math.random() > probability) {
      return null;
    }

    const candidates = this.fragments.filter((f) => f.triggers.includes(context));
    if (candidates.length === 0) return null;

    // Prefer unseen or least-recently-used fragments
    const fresh = candidates.filter((f) => !this.recentIds.includes(f.id));
    const pool = fresh.length > 0 ? fresh : candidates;

    let totalWeight = 0;
    for (const item of pool) totalWeight += Math.max(0.1, item.weight || 1);
    let r = Math.random() * totalWeight;
    let chosen = pool[pool.length - 1];
    for (const item of pool) {
      r -= Math.max(0.1, item.weight || 1);
      if (r <= 0) {
        chosen = item;
        break;
      }
    }

    this.activate(chosen);
    return chosen;
  }

  /**
   * Triggers a contextually connected memory flash matched against the visible letter passage.
   */
  public triggerForLetterPage(pageIndex: number, pageText: string): MemoryFragment | null {
    if (this.activeFragment || this.triggeredLetterPages.has(pageIndex)) return null;
    this.triggeredLetterPages.add(pageIndex);

    const lower = pageText.toLowerCase();
    const scored = this.fragments
      .filter((f) => f.triggers.includes('letter_passage') || (f.letterKeywords && f.letterKeywords.length > 0))
      .map((f) => {
        const kw = f.letterKeywords ?? [];
        const hits = kw.filter((k) => lower.includes(k.toLowerCase())).length;
        const freshBonus = this.recentIds.includes(f.id) ? 0 : 2;
        return { f, score: hits * 3 + freshBonus + (f.triggers.includes('letter_passage') ? 1 : 0) };
      })
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0 || scored[0].score <= 0) return null;
    this.activate(scored[0].f);
    return scored[0].f;
  }

  private activate(fragment: MemoryFragment) {
    this.activeFragment = fragment;
    this.activeElapsed = 0;
    this.cooldownTimer = 15.0;
    this.recentIds.push(fragment.id);
    if (this.recentIds.length > Math.max(3, this.fragments.length - 1)) {
      this.recentIds.shift();
    }
  }

  public clearActive() {
    this.activeFragment = null;
    this.activeElapsed = 0;
  }

  public resetSession() {
    this.activeFragment = null;
    this.activeElapsed = 0;
    this.cooldownTimer = 6.0;
    this.recentIds = [];
    this.triggeredLetterPages.clear();
  }

  public update(delta: number): ActiveMemoryDisplay | null {
    if (this.cooldownTimer > 0 && !this.activeFragment) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - delta);
    }

    if (!this.activeFragment) return null;

    this.activeElapsed += delta;
    const dur = Math.max(3.5, this.activeFragment.duration || 5.2);
    if (this.activeElapsed >= dur) {
      this.activeFragment = null;
      this.activeElapsed = 0;
      return null;
    }

    const fadeIn = Math.min(1, this.activeElapsed / 0.9);
    const fadeOut = Math.min(1, (dur - this.activeElapsed) / 1.1);
    const alpha = Math.min(fadeIn, fadeOut);

    return {
      id: this.activeFragment.id,
      speaker: this.activeFragment.speaker,
      text: this.activeFragment.text,
      mood: this.activeFragment.mood,
      visualPreset: this.activeFragment.visualPreset,
      visualHint: this.activeFragment.visualHint,
      alpha,
    };
  }
}
