import React from 'react';
import { RotateCw } from 'lucide-react';

interface RotateDevicePromptProps {
  visible: boolean;
}

/**
 * Full-screen landscape encouragement shown only on small coarse-pointer phones held in portrait.
 */
export const RotateDevicePrompt: React.FC<RotateDevicePromptProps> = ({ visible }) => {
  if (!visible) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rotate your device"
      className="fixed inset-0 z-[95] bg-[#0b0a1f]/96 flex flex-col items-center justify-center text-center p-8 text-[#f3eef8] l1-safe-top l1-safe-bottom"
    >
      <div className="w-16 h-16 rounded-2xl border border-[#f1dfb4]/35 bg-[#1b1033]/80 flex items-center justify-center mb-6 text-[#f1dfb4]">
        <RotateCw className="w-7 h-7" />
      </div>
      <h2 className="font-display text-3xl text-[#f3eef8] mb-2">
        Rotate Your Device
      </h2>
      <p className="text-sm text-[#f3eef8]/70 max-w-xs leading-relaxed">
        Asteroid of Echoes is designed for landscape view so you can look out across the Moon and recover every fragment comfortably.
      </p>
    </div>
  );
};
