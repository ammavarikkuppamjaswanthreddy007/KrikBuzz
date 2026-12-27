const TZ_OFFSET_MINUTES: Record<string, number> = {
  IST: 330,   // UTC+5:30
  PKT: 300,   // UTC+5:00
  SAST: 120,  // UTC+2:00
  AEDT: 660,  // UTC+11:00
  ACDT: 630,  // UTC+10:30
  NZDT: 780,  // UTC+13:00
  AST: -240,  // UTC-4:00
  GMT: 0,
  UTC: 0,
};

/**
 * Formats a stored local match start time string (e.g. "14:30 ACDT" or "19:30 IST")
 * clearly into Indian Standard Time (IST) without inventing unknown timezones.
 */
export function formatStartTimeIST(startTimeLocal: string): string {
  const match = startTimeLocal.trim().match(/^(\d{1,2}):(\d{2})\s*([A-Z]{2,5})$/i);
  if (!match) return startTimeLocal;

  const hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  const tz = match[3].toUpperCase();
  const offset = TZ_OFFSET_MINUTES[tz];
  if (offset === undefined || Number.isNaN(hh) || Number.isNaN(mm)) {
    return startTimeLocal;
  }

  if (tz === 'IST') {
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} IST`;
  }

  const utcMinutes = hh * 60 + mm - offset;
  const istTotal = ((utcMinutes + 330) % 1440 + 1440) % 1440;
  const istH = Math.floor(istTotal / 60);
  const istM = istTotal % 60;
  const dayDelta = Math.floor((utcMinutes + 330) / 1440);
  const daySuffix = dayDelta > 0 ? ' (+1d)' : dayDelta < 0 ? ' (-1d)' : '';

  return `${String(istH).padStart(2, '0')}:${String(istM).padStart(2, '0')} IST${daySuffix} (${startTimeLocal})`;
}
