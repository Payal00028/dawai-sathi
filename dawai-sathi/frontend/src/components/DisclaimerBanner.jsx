import { config } from '../config';
import { AlertTriangle } from 'lucide-react';

export default function DisclaimerBanner() {
  return (
    <div className="disclaimer-banner flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-amber-800">Medical Disclaimer</p>
        <p className="text-xs text-amber-700 mt-1">
          {config.disclaimer}
        </p>
      </div>
    </div>
  );
}
