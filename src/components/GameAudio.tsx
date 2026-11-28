"use client";

import { useEffect, useRef } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { setAudioActive, setMuted, unlockAudio } from "@/lib/sound";
import { useSave } from "@/lib/store";

const tracks = ["/audio/arirang.mp3", "/audio/minjokaria.mp3", "/audio/aegukga.mp3"];

const musicOwnerKey = "lacquer-pearl.music-owner";

export default function GameAudio() {
  const player = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = player.current!;
    let appActive = true;
    let disposed = false;
    const isActive = () => appActive && document.visibilityState === "visible" && document.hasFocus();

    const id = crypto.randomUUID?.() ?? String(Math.random());
    let interacted = false;
    let acquiring = false;
    let release: (() => void) | undefined;

    function ownsMusic() {
      if (!interacted) return false;
      try {
        return localStorage.getItem(musicOwnerKey) === id;
      } catch {
        return true; // Storage may be unavailable in private webviews.
      }
    }

    function shouldPlay() {
      return !disposed && isActive() && ownsMusic() && useSave.getState().musicOn;
    }

    function silence() {
      audio.pause();
      release?.();
      release = undefined;
    }

    function playTrack() {
      if (!audio.hasAttribute("src") || audio.ended) {
        const choices = tracks.filter((src) => src !== audio.getAttribute("src"));
        audio.src = choices[Math.floor(Math.random() * choices.length)];
      }
      // The next user gesture retries the same track if autoplay was blocked.
      if (audio.paused) void audio.play().catch(() => {});
    }

    function syncMusic() {
      audio.muted = useSave.getState().muted;
      if (!shouldPlay()) {
        silence();
        return;
      }
      // A previous preview must pause and release the lock before this one plays.
      if (!navigator.locks || release) {
        playTrack();
        return;
      }
      if (acquiring) return;
      acquiring = true;
      void navigator.locks.request(musicOwnerKey, async () => {
        acquiring = false;
        if (!shouldPlay()) return;
        const held = new Promise<void>((resolve) => { release = resolve; });
        playTrack();
        await held;
      }).catch(() => { acquiring = false; });
    }

    function onOwnerChange(event: StorageEvent) {
      if (event.key === musicOwnerKey || event.key === null) syncMusic();
    }

    function syncActivity() {
      setAudioActive(isActive());
      syncMusic();
    }

    function onGesture() {
      if (!isActive()) return;
      // Passive tabs can also report focus in embedded browsers. Only input claims playback.
      if (!ownsMusic()) {
        interacted = true;
        try {
          localStorage.setItem(musicOwnerKey, id);
        } catch { /* The exclusive lock still serializes playback when available. */ }
      }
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
    window.addEventListener("storage", onOwnerChange);
    window.addEventListener("pagehide", silence);
    window.addEventListener("pageshow", syncActivity);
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
      silence();
      audio.removeEventListener("ended", syncMusic);
      window.removeEventListener("storage", onOwnerChange);
      window.removeEventListener("pagehide", silence);
      window.removeEventListener("pageshow", syncActivity);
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
