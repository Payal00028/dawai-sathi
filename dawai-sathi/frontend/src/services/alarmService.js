/**
 * Dawai Saathi - Alarm Service
 * Plays medicine reminder sounds using Web Audio API.
 * No external audio file required.
 */

const AudioContext =
  window.AudioContext || window.webkitAudioContext;

let audioContext = null;
let audioInitialized = false;
let alarmIntervalRef = null;

/**
 * Initialize audio context - must be called after a user gesture (click/tap).
 */
export function initAudio() {
  if (audioInitialized || !AudioContext) return;
  try {
    audioContext = new AudioContext();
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

/**
 * Play a single pleasant beep.
 * Uses a sine wave with gentle attack/decay for a nicer sound.
 */
function playBeep(frequency = 880, duration = 0.3, volume = 0.25) {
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

  // Gentle sine wave for pleasant sound
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, now);

  // Gentle attack and decay to avoid clicks
  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(volume, now + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

  oscillator.start(now);
  oscillator.stop(now + duration);
}

/**
 * Play a pleasant 3-tone rising arpeggio (C-E-G) for acknowledgement.
 */
export function playAckBeep() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  [523, 659, 784].forEach((freq, i) => {
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(freq, now + i * 0.08);
    gainNode.gain.setValueAtTime(0, now + i * 0.08);
    gainNode.gain.linearRampToValueAtTime(0.2, now + i * 0.08 + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.3);
    oscillator.start(now + i * 0.08);
    oscillator.stop(now + i * 0.08 + 0.3);
  });
}

/**
 * Play a continuous pleasant alarm for the specified duration (default 30 seconds).
 * Uses an alternating two-tone pattern (like a gentle medical alarm) that's
 * attention-grabbing but not harsh.
 *
 * Returns a promise that resolves when the alarm finishes.
 */
export function playContinuousAlarm(durationSeconds = 30) {
  return new Promise((resolve) => {
    ensureAudioContext();

    // Two-tone alternating pattern: 880Hz (A5) and 660Hz (E5)
    // Each tone plays for 0.5 seconds, alternating
    const tone1Freq = 880;
    const tone2Freq = 660;
    const toneDuration = 0.5; // seconds per tone
    const intervalMs = toneDuration * 1000;
    const endTime = Date.now() + durationSeconds * 1000;

    let toneIndex = 0;

    const playNextTone = () => {
      if (Date.now() >= endTime) {
        resolve();
        return;
      }

      const freq = toneIndex % 2 === 0 ? tone1Freq : tone2Freq;
      playBeep(freq, toneDuration, 0.3);
      toneIndex++;

      const remaining = endTime - Date.now();
      if (remaining > 0) {
        alarmIntervalRef = setTimeout(playNextTone, intervalMs);
      } else {
        resolve();
      }
    };

    playNextTone();
  });
}

/**
 * Stop any currently playing continuous alarm.
 */
export function stopContinuousAlarm() {
  if (alarmIntervalRef) {
    clearTimeout(alarmIntervalRef);
    alarmIntervalRef = null;
  }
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

export default { playContinuousAlarm, stopContinuousAlarm, playAckBeep, requestPermission: requestNotificationPermission, showNotification, initAudio };
