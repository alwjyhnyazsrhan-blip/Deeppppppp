// Warning & Detonation Audio Engine (المقطع الصوتي المصاحب لرسالة التفجير)

import { isAudioMuted, WEAPON_AUDIO_URLS } from './explosionSound';

let activeAudioElement: HTMLAudioElement | null = null;

export function playDetonationWarningVoiceAndSound() {
  if (isAudioMuted()) return;
  try {
    if (activeAudioElement) {
      try {
        activeAudioElement.pause();
        activeAudioElement.currentTime = 0;
      } catch {
        // ignore
      }
      activeAudioElement = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    const audio = new Audio(WEAPON_AUDIO_URLS.detonationMessageClip);
    audio.preload = 'auto';
    audio.volume = 1.0;
    audio.onended = () => {
      if (activeAudioElement === audio) {
        activeAudioElement = null;
      }
    };
    activeAudioElement = audio;

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn('Detonation message audio playback failed:', err);
      });
    }
  } catch (err) {
    console.warn('Detonation sound engine error:', err);
  }
}
