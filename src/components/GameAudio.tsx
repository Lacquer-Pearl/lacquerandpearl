"use client";

import { useEffect, useRef } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { setAudioActive, setMuted, unlockAudio } from "@/lib/sound";
import { useSave } from "@/lib/store";

const tracks = ["/audio/arirang.mp3", "/audio/minjokaria.mp3", "/audio/aegukga.mp3"];

export default function GameAudio() {
  const player = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = player.current!;
    let appActive = true;
    let disposed = false;
    const isActive = () => appActive && document.visibilityState === "visible" && document.hasFocus();

    function syncMusic() {
      const { musicOn, muted } = useSave.getState();
      audio.muted = muted;
      if (!musicOn || !isActive()) {
        audio.pause();
        return;
      }
      if (!audio.hasAttribute("src") || audio.ended) {
        const choices = tracks.filter((src) => src !== audio.getAttribute("src"));
        audio.src = choices[Math.floor(Math.random() * choices.length)];
      }
      // The next user gesture retries the same track if autoplay was blocked.
      if (audio.paused) void audio.play().catch(() => {});
    }

    function syncActivity() {
      setAudioActive(isActive());
      syncMusic();
    }

    function onGesture() {
      if (!isActive()) return;
      unlockAudio();
      syncMusic();
    }

    audio.volume = 0.45;
    setMuted(useSave.getState().muted);
    const unsubscribe = useSave.subscribe((state, previous) => {
      if (state.muted !== previous.muted) setMuted(state.muted);
      if (state.muted !== previous.muted || state.musicOn !== previous.musicOn) syncMusic();
    });
    audio.addEventListener("ended", syncMusic);
    window.addEventListener("pointerdown", onGesture);
    window.addEventListener("keydown", onGesture);
    window.addEventListener("focus", syncActivity);
    window.addEventListener("blur", syncActivity);
    document.addEventListener("visibilitychange", syncActivity);
    const nativeListener = Capacitor.isNativePlatform()
      ? App.addListener("appStateChange", ({ isActive }) => {
          if (disposed) return;
          appActive = isActive;
          syncActivity();
        })
      : undefined;
    syncActivity();

    return () => {
      disposed = true;
      unsubscribe();
      audio.pause();
      audio.removeEventListener("ended", syncMusic);
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
      window.removeEventListener("focus", syncActivity);
      window.removeEventListener("blur", syncActivity);
      document.removeEventListener("visibilitychange", syncActivity);
      void nativeListener?.then((handle) => handle.remove());
    };
  }, []);

  return <audio ref={player} preload="none" />;
}
