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
  const [isPlaying, setIsPlaying] = useState(true);
  const [mode, setMode] = useState<'cinema' | 'walk' | 'orbit'>('cinema');
  const [isAudioOn, setIsAudioOn] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new GardenAudioEngine();
    audioRef.current = audio;

    const scene = new GauriGardenScene(container, {
      onTimelineChange: (t) => setTimelineT(t),
      onModeChange: (nextMode) => setMode(nextMode),
      onPortraitChange: () => {},
      onContextLost: (lost) => setContextLost(lost),
      onRippleSound: () => audio.playRippleChime(),
    });
    sceneRef.current = scene;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setControlsOpen((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => {
          const next = !prev;
          scene.setPlaying(next);
          if (next) {
            scene.setMode('cinema');
            setMode('cinema');
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      scene.dispose();
      audio.dispose();
      sceneRef.current = null;
      audioRef.current = null;
    };
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      sceneRef.current?.setPlaying(next);
      if (next) {
        sceneRef.current?.setMode('cinema');
        setMode('cinema');
      }
      return next;
    });
  }, []);

  const handleSeek = useCallback((t: number) => {
    setTimelineT(t);
    setMode((prev) => {
      if (prev === 'walk') {
        sceneRef.current?.setMode('cinema');
        return 'cinema';
      }
      return prev;
    });
    sceneRef.current?.seek(t);
  }, []);

  const handleStartWalk = useCallback(() => {
    setIsPlaying(true);
    setMode((prev) => {
      const next = prev === 'walk' ? 'cinema' : 'walk';
      sceneRef.current?.setMode(next);
      return next;
    });
  }, []);

  const handleReplay = useCallback(() => {
    setIsPlaying(true);
    setMode('cinema');
    sceneRef.current?.replay();
  }, []);

  const handleToggleMode = useCallback(() => {
    setMode((prev) => {
      const next = prev === 'cinema' ? 'orbit' : 'cinema';
      sceneRef.current?.setMode(next);
      return next;
    });
  }, []);

  const handleToggleAudio = useCallback(() => {
    setIsAudioOn((prev) => {
      const next = !prev;
      if (next) audioRef.current?.start();
      else audioRef.current?.stop();
      return next;
    });
  }, []);

  const handleTriggerRipple = useCallback(() => {
    sceneRef.current?.triggerRipple(0, 0);
  }, []);

  const handleToggleControls = useCallback(() => {
    setControlsOpen((prev) => !prev);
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
        isPlaying={isPlaying}
        mode={mode}
        isAudioOn={isAudioOn}
        controlsOpen={controlsOpen}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        onReplay={handleReplay}
        onStartWalk={handleStartWalk}
        onToggleMode={handleToggleMode}
        onToggleAudio={handleToggleAudio}
        onTriggerRipple={handleTriggerRipple}
        onToggleControls={handleToggleControls}
      />
    </main>
  );
}
