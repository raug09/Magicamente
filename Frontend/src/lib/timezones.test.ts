import { describe, expect, it } from 'vitest';
import { timeZoneOptions, utcOffset } from './timezones';

describe('zonas horarias', () => {
  it('calcula el desfase de una zona', () => {
    expect(utcOffset('America/Bogota', new Date('2026-12-15T12:00:00Z'))).toBe('UTC−05:00');
    expect(utcOffset('UTC')).toBe('UTC+00:00');
  });

  it('incluye la zona actual del usuario y etiquetas legibles', () => {
    const options = timeZoneOptions('America/Bogota');
    const bogota = options.find((option) => option.value === 'America/Bogota');
    expect(bogota?.label).toBe('America/Bogota (UTC−05:00)');
    expect(options.find((option) => option.value === 'America/Mexico_City')?.label).toContain('Mexico City');
  });
});
