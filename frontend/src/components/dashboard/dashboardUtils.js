export const SPECIALIZATIONS = [
  'Cardiology',
  'Dermatology',
  'Psychiatry',
  'Orthopedics',
  'General Medicine',
];

export const REPORT_CATEGORIES = [
  'Lab Test',
  'Cardiology / ECG',
  'Imaging / Radiology',
  'Pathology',
  'Physical Exam',
  'Other',
];

const SPECIALIZATION_KEYWORDS = [
  {
    specialization: 'Cardiology',
    keywords: [
      'heart',
      'chest',
      'cardiac',
      'bp',
      'blood pressure',
      'hypertension',
      'palpitation',
      'angina',
      'ecg',
      'cholesterol',
      'arrhythmia',
    ],
  },
  {
    specialization: 'Dermatology',
    keywords: [
      'skin',
      'rash',
      'acne',
      'eczema',
      'allergy',
      'fungal',
      'itch',
      'dermatitis',
      'psoriasis',
      'hives',
    ],
  },
  {
    specialization: 'Psychiatry',
    keywords: [
      'anxiety',
      'depression',
      'stress',
      'sleep',
      'insomnia',
      'mental',
      'panic',
      'mood',
      'therapy',
      'trauma',
      'ptsd',
    ],
  },
  {
    specialization: 'Orthopedics',
    keywords: [
      'bone',
      'joint',
      'knee',
      'back',
      'fracture',
      'spine',
      'arthritis',
      'sprain',
      'shoulder',
      'ankle',
      'ortho',
      'ligament',
    ],
  },
  {
    specialization: 'General Medicine',
    keywords: [
      'fever',
      'cold',
      'cough',
      'headache',
      'diabetes',
      'thyroid',
      'stomach',
      'fatigue',
      'checkup',
      'flu',
      'viral',
      'infection',
    ],
  },
];

export function suggestSpecialization(disease) {
  const text = (disease || '').trim().toLowerCase();
  if (!text) return '';

  for (const entry of SPECIALIZATION_KEYWORDS) {
    if (entry.keywords.some((kw) => text.includes(kw))) {
      return entry.specialization;
    }
  }
  return '';
}

function parseDateSafe(value) {
  if (!value) return null;
  const raw = String(value).trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDisplayDate(value) {
  if (!value) return '—';
  const date = parseDateSafe(value);
  if (!date) return String(value);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDisplayTime(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (!raw) return '';

  if (/\b(AM|PM)\b/i.test(raw)) {
    return raw;
  }

  const timeMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(raw);
  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const minutes = timeMatch[2];
    const period = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${String(hour12).padStart(2, '0')}:${minutes} ${period}`;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeRange(startTime, endTime) {
  const start = formatDisplayTime(startTime);
  const end = formatDisplayTime(endTime);
  if (start && end) return `${start} - ${end}`;
  return start || end || '—';
}

export function formatDisplayDateTime(dateValue, timeValue) {
  if (!dateValue && !timeValue) return '—';

  const dateStr = dateValue ? formatDisplayDate(dateValue) : '';
  if (timeValue) {
    const timeStr = formatDisplayTime(timeValue);
    if (dateStr && timeStr) return `${dateStr} · ${timeStr}`;
    return dateStr || timeStr;
  }

  const raw = String(dateValue).trim();
  const hasIsoTime = /T\d{2}:\d{2}|\s\d{2}:\d{2}/.test(raw);
  if (hasIsoTime) {
    const timeStr = formatDisplayTime(raw);
    if (dateStr && timeStr) return `${dateStr} · ${timeStr}`;
  }

  return dateStr || '—';
}

export function normalizeTimeForInput(value) {
  if (!value) return '';
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value).trim());
  if (!match) return '';
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function getTodayIsoDate() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function getNowLocalDateTimeInput() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function findScheduleOverlap(schedules = [], { scheduleDate, startTime, endTime }) {
  const start = normalizeTimeForInput(startTime);
  const end = normalizeTimeForInput(endTime);
  if (!scheduleDate || !start || !end || start >= end) return null;

  return (
    schedules.find((item) => {
      if (item.isActive === false) return false;
      if (item.scheduleDate !== scheduleDate) return false;
      const itemStart = normalizeTimeForInput(item.startTime);
      const itemEnd = normalizeTimeForInput(item.endTime);
      if (!itemStart || !itemEnd) return false;
      return start < itemEnd && end > itemStart;
    }) || null
  );
}

export const STATUS_META = {
  pending: { label: 'Pending Review', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'teal' },
  rejected: { label: 'Rejected', tone: 'danger' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  referred: { label: 'Referred', tone: 'amber' },
};
