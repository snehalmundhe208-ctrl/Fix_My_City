export const formatUtcToKolkata = (value) => {
  if (!value || typeof value !== 'string') return value || '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  let isoString = null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
    isoString = trimmed;
  } else if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    // Legacy naive timestamps from older DB rows are normalized as UTC
    isoString = `${trimmed.replace(' ', 'T')}Z`;
  }

  if (!isoString) {
    return value;
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)} IST`;
};
