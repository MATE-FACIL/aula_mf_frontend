import { describe, expect, it } from 'vitest';
import { buildQuestionTemplate, crc32, TEMPLATE_COLUMNS } from './xlsx-template';

describe('xlsx-template', () => {
  it('calcula CRC-32 según la referencia estándar', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('genera un ZIP con firma de archivo local y de fin de directorio', () => {
    const bytes = buildQuestionTemplate();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
  });

  it('incluye las columnas que lee el backend', () => {
    expect(TEMPLATE_COLUMNS).toContain('respuesta_correcta');
    expect(TEMPLATE_COLUMNS).toHaveLength(12);
  });
});
