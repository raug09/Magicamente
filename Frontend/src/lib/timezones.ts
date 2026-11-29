/** Zonas horarias para el selector del perfil. */

const FALLBACK_ZONES = [
  'America/Bogota',
  'America/Mexico_City',
  'America/Lima',
  'America/Santiago',
  'America/Buenos_Aires',
  'America/Caracas',
  'America/New_York',
  'Europe/Madrid',
  'UTC',
];

/** Desfase actual de una zona, p. ej. "UTC−05:00". Vacío si el navegador no lo sabe calcular. */
export const utcOffset = (timeZone: string, at = new Date()): string => {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    if (!part) return '';
    return part === 'GMT' ? 'UTC+00:00' : part.replace('GMT', 'UTC').replace('-', '−');
  } catch {
    return '';
  }
};

/** Todas las zonas IANA que conoce el navegador (o una lista corta si no las expone), incluida `current`. */
export const timeZoneOptions = (current?: string): { value: string; label: string }[] => {
  let zones: string[] = FALLBACK_ZONES;
  try {
    const list = Intl.supportedValuesOf?.('timeZone');
    if (Array.isArray(list) && list.length > 0) zones = list;
  } catch {
    /* lista corta */
  }
  const all = current && !zones.includes(current) ? [current, ...zones] : zones;
  return all.map((zone) => {
    const offset = utcOffset(zone);
    return { value: zone, label: offset ? `${zone.replace(/_/g, ' ')} (${offset})` : zone.replace(/_/g, ' ') };
  });
};
