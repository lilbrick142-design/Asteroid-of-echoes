import React from 'react';
import { SignalLog } from './SignalLog';
import { audioEngine } from '../services/audioEngine';

interface IntroOverlayProps {
  onComplete: () => void;
  autoAdvance?: boolean;
  reducedMotion?: boolean;
  isSmallPhone?: boolean;
  isShortLandscape?: boolean;
}

export const INTRO_LINES: ReadonlyArray<string> = [
  'Year: 2026.',
  'A strange signal has been detected from the Moon.',
  'Scientists searched for answers.',
  'But one final mission remains.',
  '...',
  'Oh hello, Astronomer Vanshikha.',
  'You must be here for the Moon Operation.',
  'Welcome, dear.',
  'The path to the Moon has been scattered among the stars.',
  'To reach it, you must recover the missing fragments.',
  'Each asteroid hides a piece of the journey.',
  'Recover them all.',
  'And the Moon may reveal its secret.',
];

export const IntroOverlay: React.FC<IntroOverlayProps> = ({
  onComplete,
  autoAdvance = false,
  reducedMotion = false,
  isSmallPhone = false,
  isShortLandscape = false,
}) => {
  const handleComplete = () => {
    audioEngine.startAmbientSpacePad();
    onComplete();
  };

  return (
    <SignalLog
      lines={INTRO_LINES}
      senderLabel="Incoming Lunar Signal"
      autoAdvance={autoAdvance}
      reducedMotion={reducedMotion}
      isSmallPhone={isSmallPhone}
      isShortLandscape={isShortLandscape}
      skipLabel="Skip transmission"
      finalCtaLabel="Begin Approach"
      onComplete={handleComplete}
      onLineAdvance={() => {
        audioEngine.unlockAudio();
      }}
    />
  );
};
