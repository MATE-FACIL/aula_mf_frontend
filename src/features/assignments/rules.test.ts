import { describe, expect, it } from 'vitest';
import { formatBytes, guessContentType, hasProblems, parseAssignmentPayload, parseScore, scoreText, toAssignmentPayload, validateAssignment, validateDelivery, validateFile } from './rules';

describe('archivo de la entrega', () => {
  const pdf = { name: 'tarea.pdf', size: 2 * 1024 * 1024, type: 'application/pdf' };

  it('acepta PDF, imágenes y ZIP de hasta 10 MB', () => {
    expect(validateFile(pdf)).toBeNull();
    expect(validateFile({ name: 'foto.jpg', size: 1000, type: 'image/jpeg' })).toBeNull();
    expect(validateFile({ name: 'a.webp', size: 1000, type: 'image/webp' })).toBeNull();
    expect(validateFile({ name: 'todo.zip', size: 10 * 1024 * 1024, type: 'application/x-zip-compressed' })).toBeNull();
  });

  it('completa por la extensión el .zip que el navegador no tipifica', () => {
    expect(guessContentType('todo.ZIP', '')).toBe('application/zip');
    expect(validateFile({ name: 'todo.zip', size: 100, type: '' })).toBeNull();
    expect(guessContentType('nota.txt', '')).toBe('');
  });

  it('rechaza lo vacío, lo grande y los tipos no permitidos', () => {
    expect(validateFile({ ...pdf, size: 0 })).toMatch(/vacío/);
    expect(validateFile({ ...pdf, size: 10 * 1024 * 1024 + 1 })).toMatch(/máximo es 10,0 MB/);
    expect(validateFile({ name: 'programa.exe', size: 100, type: 'application/x-msdownload' })).toMatch(/PDF/);
    expect(validateFile({ name: 'nota.txt', size: 100, type: '' })).toMatch(/PDF/);
  });

  it('muestra los tamaños en lenguaje corriente', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1_572_864)).toBe('1,5 MB');
  });
});

describe('contenido de la entrega', () => {
  it('pide texto o archivo', () => {
    expect(validateDelivery('', false)).toMatch(/Escribe/);
    expect(validateDelivery('   ', false)).toMatch(/Escribe/);
    expect(validateDelivery('', true)).toBeNull();
    expect(validateDelivery('Mi respuesta', false)).toBeNull();
  });

  it('limita el texto a 5000 caracteres', () => {
    expect(validateDelivery('a'.repeat(5000), false)).toBeNull();
    expect(validateDelivery('a'.repeat(5001), false)).toMatch(/5000/);
  });
});

describe('nota sobre 20', () => {
  it('acepta de 0 a 20 con un decimal, con coma o punto', () => {
    expect(parseScore('0')).toBe(0);
    expect(parseScore('20')).toBe(20);
    expect(parseScore('15,5')).toBe(15.5);
    expect(parseScore(' 7.5 ')).toBe(7.5);
  });

  it('rechaza lo que no es una nota válida', () => {
    for (const bad of ['', 'abc', '21', '20,1', '-1', '15,55', '1e1', '1,', ',5']) expect(parseScore(bad)).toBeNull();
  });

  it('la muestra con coma', () => expect(scoreText(15.5)).toBe('15,5'));
});

describe('formulario de la tarea', () => {
  const good = { title: 'Fracciones', instructions: 'Resuelve la guía', dueAt: '2026-12-20T18:00', isPublished: true };

  it('valida título y plazo', () => {
    expect(hasProblems(validateAssignment(good))).toBe(false);
    expect(validateAssignment({ ...good, title: '  ' }).title).toBeDefined();
    expect(validateAssignment({ ...good, title: 'x'.repeat(151) }).title).toBeDefined();
    expect(validateAssignment({ ...good, dueAt: '' }).dueAt).toBeDefined();
    expect(validateAssignment({ ...good, instructions: 'x'.repeat(4001) }).instructions).toBeDefined();
  });

  it('el plazo se escribe en la hora de Perú (UTC-5)', () => {
    expect(toAssignmentPayload(good).dueAt).toBe('2026-12-20T23:00:00.000Z');
  });

  it('vuelve a comprobar la forma del envío', () => {
    const raw = JSON.stringify(toAssignmentPayload(good));
    expect(parseAssignmentPayload(raw)).toEqual({ title: 'Fracciones', instructions: 'Resuelve la guía', dueAt: '2026-12-20T23:00:00.000Z', isPublished: true });
    expect(parseAssignmentPayload('no es json')).toBeNull();
    expect(parseAssignmentPayload(null)).toBeNull();
    expect(parseAssignmentPayload(JSON.stringify({ ...good, isPublished: 'si' }))).toBeNull();
    expect(parseAssignmentPayload(JSON.stringify({ ...good, dueAt: 'ayer' }))).toBeNull();
    expect(parseAssignmentPayload('x'.repeat(20_001))).toBeNull();
  });
});
