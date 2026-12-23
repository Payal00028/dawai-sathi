/**
 * Dawai Saathi - Alarm Monitor
 * Monitors pending medicine doses and rings a pleasant 30-second alarm if not taken.
 *
 * Behavior:
 * - Checks every 30 seconds for doses where scheduledTime <= now AND status != 'taken'
 * - When found, plays a continuous pleasant alarm for 30 seconds
 * - Stops alarm when dose is marked taken or user dismisses
 * - Shows in-app alarm banner with "Mark Taken" and "Dismiss" buttons
 */

import { useState, useEffect, useRef } from 'react';
import { Bell, Clock, X, CheckCircle } from 'lucide-react';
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

export default function AlarmMonitor({ doses, markDoseTaken }) {
  const [ringing, setRinging] = useState(null); // dose object currently ringing
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const intervalRef = useRef(null);
  const alarmPromiseRef = useRef(null);
  // Track doses marked taken in this session so alarm won't re-trigger
  // even if parent hasn't refreshed the doses prop yet
  const takenThisSessionRef = useRef(new Set());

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

  // Clear taken session tracking when doses prop refreshes (new data from backend)
  useEffect(() => {
    takenThisSessionRef.current.clear();
  }, [doses]);

  const checkPendingDoses = async () => {
    // Don't check if already ringing
    if (ringing) return;

    const now = new Date().toISOString();
    const nowTime = new Date(now);

    // Only alarm for doses scheduled within the last 10 minutes.
    // Older missed doses won't keep re-alarming indefinitely.
    const ALARM_WINDOW_MINUTES = 10;

    const pendingDose = doses.find(
      (d) =>
        d.status !== 'taken' &&
        !takenThisSessionRef.current.has(d.doseId || d.id) &&
        d.scheduledTime &&
        new Date(d.scheduledTime) <= nowTime &&
        nowTime.getTime() - new Date(d.scheduledTime).getTime() <=
          ALARM_WINDOW_MINUTES * 60 * 1000
    );

    if (pendingDose) {
      startAlarm(pendingDose);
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
      // but keep dose as scheduled so it can alarm again next cycle if not taken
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
      // Mark as taken in this session immediately so alarm won't re-trigger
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

  if (!ringing) return null;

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
