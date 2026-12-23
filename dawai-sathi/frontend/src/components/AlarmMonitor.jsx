/**
 * Dawai Saathi - Alarm Monitor
 * Monitors pending medicine doses.
 *
 * Behavior:
 * - Checks every 30 seconds for doses where scheduled time is due
 * - Alarm window: 5 minutes BEFORE to 30 minutes AFTER scheduled time
 *   Example: 2:00 PM dose → alarm from 1:55 PM to 2:30 PM
 * - When a dose is due, plays a continuous pleasant alarm for 30 seconds
 * - Doses older than 30 minutes past scheduled time are treated as MISSED - no alarm, just a warning
 * - Shows a non-blocking warning banner for missed medicines
 * - Stops alarm when dose is marked taken or user dismisses
 */

import { useState, useEffect, useRef } from 'react';
import { Bell, Clock, X, CheckCircle, AlertTriangle } from 'lucide-react';
import { doseService } from '../services/doseService';
import {
  playContinuousAlarm,
  stopContinuousAlarm,
  playAckBeep,
  requestNotificationPermission,
  showNotification,
} from '../services/alarmService';

const ALARM_CHECK_INTERVAL = 30 * 1000; // Check every 30 seconds
const ALARM_DURATION_SECONDS = 30; // Alarm plays for 30 seconds
// Alarm window: 5 minutes BEFORE to 30 minutes AFTER scheduled time
const ALARM_START_MINUTES_BEFORE = 5;
const ALARM_END_MINUTES_AFTER = 30;
// Doses older than 30 minutes past due are considered missed (no alarm)
const MISSED_WINDOW_MINUTES = 30;

export default function AlarmMonitor({ doses, markDoseTaken }) {
  const [ringing, setRinging] = useState(null); // dose object currently ringing
  const [missedDoses, setMissedDoses] = useState([]); // doses that were missed (no alarm)
  const [missedWarningShown, setMissedWarningShown] = useState(new Set()); // track which missed warnings shown
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const intervalRef = useRef(null);
  const alarmPromiseRef = useRef(null);
  // Track doses marked taken in this session so alarm won't re-trigger
  const takenThisSessionRef = useRef(new Set());
  // Track which doses have already been added to missed list
  const missedRef = useRef(new Set());

  // Initialize audio context and notification permission on mount
  useEffect(() => {
    requestNotificationPermission().then((perm) => {
      setNotificationsEnabled(perm === 'granted');
    });
  }, []);

  // Start monitoring interval
  useEffect(() => {
    intervalRef.current = setInterval(checkPendingDoses, ALARM_CHECK_INTERVAL);
    // Also check immediately
    checkPendingDoses();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (alarmPromiseRef.current) {
        stopContinuousAlarm();
      }
    };
  }, []);

  // Clear tracking when doses prop refreshes (new data from backend)
  useEffect(() => {
    takenThisSessionRef.current.clear();
    missedRef.current.clear();
    setMissedWarningShown(new Set());
    setMissedDoses([]);
  }, [doses]);

  const checkPendingDoses = async () => {
    // Don't check if already ringing
    if (ringing) return;

    const now = new Date().toISOString();
    const nowTime = new Date(now);

    // Alarm window: 5 minutes BEFORE to 30 minutes AFTER scheduled time
    // Example: 2:00 PM dose → alarm from 1:55 PM to 2:30 PM
    const alarmStart = nowTime.getTime() - ALARM_START_MINUTES_BEFORE * 60 * 1000;
    const alarmEnd = nowTime.getTime() + ALARM_END_MINUTES_AFTER * 60 * 1000;
    const missedThreshold = nowTime.getTime() - MISSED_WINDOW_MINUTES * 60 * 1000;

    // Find dose due NOW (within alarm window) → ring alarm
    const dueDose = doses.find(
      (d) =>
        d.status !== 'taken' &&
        !takenThisSessionRef.current.has(d.doseId || d.id) &&
        d.scheduledTime &&
        new Date(d.scheduledTime).getTime() >= alarmStart &&
        new Date(d.scheduledTime).getTime() <= alarmEnd
    );

    if (dueDose) {
      startAlarm(dueDose);
      return;
    }

    // Find missed doses (past threshold, not taken, not already tracked)
    const newlyMissed = doses
      .filter(
        (d) =>
          d.status !== 'taken' &&
          !missedRef.current.has(d.doseId || d.id) &&
          d.scheduledTime &&
          new Date(d.scheduledTime).getTime() < missedThreshold
      )
      .filter((d) => !missedWarningShown.current.has(d.doseId || d.id));

    if (newlyMissed.length > 0) {
      newlyMissed.forEach((d) => {
        missedRef.current.add(d.doseId || d.id);
        missedWarningShown.current.add(d.doseId || d.id);
      });
      setMissedDoses((prev) => [...prev, ...newlyMissed]);

      // Show browser notification for missed medicines
      if (notificationsEnabled) {
        newlyMissed.forEach((d) => {
          showNotification(
            'Dawai Saathi - Missed Medicine',
            `You missed ${d.medicine || 'medicine'} ${d.strength || ''} at ${formatTime(
              d.scheduledTime
            )}`.trim()
          );
        });
      }
    }
  };

  const startAlarm = (dose) => {
    setRinging(dose);

    // Show browser notification
    if (notificationsEnabled) {
      showNotification(
        'Dawai Saathi - Medicine Reminder',
        `Time to take ${dose.medicine || 'medicine'} ${dose.strength || ''}`.trim()
      );
    }

    // Play continuous pleasant alarm for 30 seconds
    alarmPromiseRef.current = playContinuousAlarm(ALARM_DURATION_SECONDS).then(() => {
      // Alarm finished naturally after 30 seconds - stop ringing
      setRinging(null);
      alarmPromiseRef.current = null;
    });
  };

  const dismissAlarm = () => {
    stopContinuousAlarm();
    if (alarmPromiseRef.current) {
      alarmPromiseRef.current = null;
    }
    setRinging(null);
    playAckBeep();
  };

  const markTakenAndStop = async (doseId) => {
    try {
      takenThisSessionRef.current.add(doseId);
      await markDoseTaken(doseId);
      playAckBeep();
    } catch (err) {
      console.error('Failed to mark dose as taken:', err);
    } finally {
      stopContinuousAlarm();
      if (alarmPromiseRef.current) {
        alarmPromiseRef.current = null;
      }
      setRinging(null);
    }
  };

  const dismissMissed = (doseId) => {
    setMissedDoses((prev) => prev.filter((d) => (d.doseId || d.id) !== doseId));
    playAckBeep();
  };

  const formatTime = (scheduledTime) => {
    if (!scheduledTime) return '';
    return new Date(scheduledTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTimeOfDay = (scheduledTime) => {
    if (!scheduledTime) return 'Morning';
    const hour = new Date(scheduledTime).getHours();
    if (hour < 12) return 'Morning';
    if (hour < 17) return 'Afternoon';
    return 'Night';
  };

  // Render active alarm modal (blocking)
  if (ringing) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
        role="alertdialog"
        aria-modal="true"
        aria-label="Medicine alarm"
      >
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 border border-red-200 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 mt-0.5">
              <Bell className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">⏰ Medicine Alarm</h3>
              <p className="text-sm text-gray-600 mt-1">
                Time to take your medicine. Mark as taken to stop the alarm.
              </p>
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg border border-amber-200">
              <span className="text-sm font-medium text-gray-900">Medicine</span>
              <span className="text-sm font-semibold text-gray-900">{ringing.medicine || 'Medicine'}</span>
            </div>
            {ringing.strength && (
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                <span className="text-sm font-medium text-gray-900">Strength</span>
                <span className="text-sm text-gray-600">{ringing.strength}</span>
              </div>
            )}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <span className="text-sm font-medium text-gray-900">Timing</span>
              <span className="text-sm text-gray-600">{formatTimeOfDay(ringing.scheduledTime)}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <span className="text-sm font-medium text-gray-900">Time</span>
              <span className="text-sm text-gray-600">{formatTime(ringing.scheduledTime)}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
              <span className="text-sm font-medium text-red-900">Status</span>
              <span className="text-sm font-semibold text-red-700">⏰ Pending - Alarm Ringing</span>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => markTakenAndStop(ringing.id)}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <CheckCircle className="w-4 h-4" />
              Mark Taken & Stop
            </button>
            <button
              onClick={dismissAlarm}
              className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-6 py-3 rounded-lg font-medium transition-colors"
            >
              <X className="w-4 h-4" />
              Dismiss Alarm
            </button>
          </div>

          <p className="text-xs text-gray-500 mt-4 text-center">
            Alarm plays for 30 seconds. Mark taken to stop immediately.
          </p>
        </div>
      </div>
    );
  }

  // Render missed medicines warning banner (non-blocking, appears at top)
  if (missedDoses.length > 0) {
    return (
      <div
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-full max-w-md"
        role="alert"
        aria-label="Missed medicines"
      >
        <div className="bg-amber-50 border border-amber-200 rounded-xl shadow-lg p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold text-amber-900 mb-1">
              ⚠ Missed Medicine{missedDoses.length > 1 ? 's' : ''}
            </h3>
            <p className="text-sm text-amber-800 mb-3">
              You missed the scheduled time for:&nbsp;
              {missedDoses
                .map((d) => `${d.medicine || 'Medicine'} (${formatTime(d.scheduledTime)})`)
                .join(', ')}
            </p>
            <div className="flex gap-2">
              {missedDoses.map((d) => (
                <button
                  key={d.doseId || d.id}
                  onClick={() => dismissMissed(d.doseId || d.id)}
                  className="text-xs bg-amber-200 text-amber-900 px-3 py-1.5 rounded hover:bg-amber-300 transition-colors"
                >
                  Dismiss {d.medicine || 'medicine'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
