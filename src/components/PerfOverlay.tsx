import React from 'react';
import { PerfMetrics } from '../types';

interface PerfOverlayProps {
  metrics: PerfMetrics | null;
}

/**
 * Dev-only (?perf) lightweight renderer metrics overlay.
 * Never mounted unless `?perf` is explicitly present in the URL.
 */
export const PerfOverlay: React.FC<PerfOverlayProps> = ({ metrics }) => {
  if (!metrics) return null;
  return (
    <div
      aria-label="Performance metrics"
      className="fixed bottom-3 left-3 z-[80] pointer-events-none rounded-lg bg-[#0b0a1f]/86 border border-[#7fd6dc]/35 px-3 py-2 font-mono text-[11px] leading-snug text-[#f3eef8] tabular-nums l1-safe-left l1-safe-bottom"
    >
      <div>
        FPS <span className="text-[#7fd6dc]">{metrics.fps}</span> · p95{' '}
        <span className="text-[#f1dfb4]">{metrics.p95Ms.toFixed(1)}ms</span> · DPR{' '}
        {metrics.pixelRatio.toFixed(2)}
      </div>
      <div className="text-[#f3eef8]/72">
        draws {metrics.drawCalls} · tris {(metrics.triangles / 1000).toFixed(1)}k · lights{' '}
        {metrics.activeLights}
      </div>
      <div className="text-[#f3eef8]/60">
        geo {metrics.geometries} · tex {metrics.textures}
        {metrics.heapMb !== null ? ` · heap ${metrics.heapMb}MB` : ''}
      </div>
    </div>
  );
};
