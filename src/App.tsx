import { useCallback, useEffect, useRef, useState } from 'react';
import { GauriGardenScene } from './scene/GauriGardenScene';
import { GardenAudioEngine } from './scene/audioEngine';
import { PORTRAIT_PHOTOS, RECIPIENT_NAME } from './scene/constants';
import { GardenOverlay } from './components/GardenOverlay';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GauriGardenScene | null>(null);
  const audioRef = useRef<GardenAudioEngine | null>(null);

  const [timelineT, setTimelineT] = useState(0);
  const [mode, setMode] = useState<'cinema' | 'walk' | 'orbit'>('cinema');
  const [isAudioOn, setIsAudioOn] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new GardenAudioEngine();
    audioRef.current = audio;
    audio.start();

    const unlockAudio = () => {
      audio.resumeIfNeeded();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);

    const scene = new GauriGardenScene(container, {
      onTimelineChange: (t) => setTimelineT(t),
      onModeChange: (nextMode) => setMode(nextMode),
      onPortraitChange: () => {},
      onContextLost: (lost) => setContextLost(lost),
      onRippleSound: () => audio.playRippleChime(),
    });
    sceneRef.current = scene;

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      scene.dispose();
      audio.dispose();
      sceneRef.current = null;
      audioRef.current = null;
    };
  }, []);

  const handleToggleAudio = useCallback(() => {
    setIsAudioOn((prev) => {
      const next = !prev;
      if (next) audioRef.current?.start();
      else audioRef.current?.stop();
      return next;
    });
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#060612]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Graceful fallback if WebGL context is temporarily lost */}
      {contextLost && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#060612] px-6 text-center">
          <img
            src={PORTRAIT_PHOTOS[0].url}
            alt={`Portrait of ${RECIPIENT_NAME}`}
            referrerPolicy="no-referrer"
            className="mb-4 h-44 w-36 rounded-2xl object-cover border border-white/15"
          />
          <p className="font-display italic text-2xl text-[#fff7f0]">
            Restoring {RECIPIENT_NAME}&apos;s garden...
          </p>
        </div>
      )}

      {/* Semantic HUD Overlay */}
      <GardenOverlay
        timelineT={timelineT}
        mode={mode}
        isAudioOn={isAudioOn}
        onToggleAudio={handleToggleAudio}
      />
    </main>
  );
}
