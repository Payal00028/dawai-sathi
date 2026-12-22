/**
 * Dawai Saathi - Alarm Service
 * Plays medicine reminder beep sounds using Web Audio API.
 * No external audio file required.
 */

const AudioContext =
  window.AudioContext || window.webkitAudioContext;

let audioContext = null;
let audioInitialized = false;

/**
 * Initialize audio context - must be called after a user gesture (click/tap).
 * Call this once when the user first interacts with the page.
 */
export function initAudio() {
  if (audioInitialized || !AudioContext) return;
  try {
    audioContext = new AudioContext();
    // Resume if suspended (browsers often start in suspended state)
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    audioInitialized = true;
    console.log('[Alarm] Audio context initialized');
  } catch (err) {
    console.error('[Alarm] Failed to init audio:', err);
  }
}

function ensureAudioContext() {
  if (!audioContext && AudioContext) {
    try {
      audioContext = new AudioContext();
      if (audioContext.state === 'suspended') {
        audioContext.resume();
      }
    } catch (err) {
      console.error('[Alarm] AudioContext creation failed:', err);
      return null;
    }
  }
  return audioContext;
}

function playBeep(frequency = 880, duration = 0.4, volume = 0.3) {
  const ctx = ensureAudioContext();
  if (!ctx) {
    console.warn('[Alarm] No audio context available');
    return;
  }

  const now = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.5, now + duration);

  gainNode.gain.setValueAtTime(volume, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

  oscillator.start(now);
  oscillator.stop(now + duration);
}

/**
 * Play a 3-beep alarm sequence (high-low-high)
 * Returns a promise that resolves when all beeps complete
 */
export function playAlarmSequence() {
  return new Promise((resolve) => {
    ensureAudioContext();
    playBeep(880, 0.4, 0.4);
    setTimeout(() => playBeep(660, 0.5, 0.4), 500);
    setTimeout(() => playBeep(1000, 0.6, 0.4), 1000);
    setTimeout(resolve, 1700);
  });
}

/**
 * Play a single acknowledgement beep (confirmation sound)
 */
export function playAckBeep() {
  playBeep(1200, 0.2, 0.2);
}

/**
 * Request browser notification permission
 */
export function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    return Notification.requestPermission();
  }
  return Promise.resolve(Notification.permission);
}

/**
 * Show a browser notification
 */
export function showNotification(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: '/favicon.ico',
      tag: 'dose-reminder',
      requireInteraction: true,
    });
  }
}

export default { playAlarmSequence, playAckBeep, requestPermission: requestNotificationPermission, showNotification, initAudio };
