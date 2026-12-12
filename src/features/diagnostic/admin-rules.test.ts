import { describe, expect, it } from 'vitest';
import { checkImportedQuestion, parseProspectFilters, parseQuestionForm, suggestLevel } from './admin-rules';
import type { DiagnosticQuestionInput } from '@/types/diagnostic-admin';

const valid = (over: Partial<DiagnosticQuestionInput> = {}): DiagnosticQuestionInput => ({
  stage: 'primary',
  grade: '4°',
  schoolType: 'estatal',
  level: 'basic',
  prompt: '¿Cuánto es 2 + 2?',
  options: ['3', '4', '5', '6'],
  correctOption: 2,
  material: null,
  ...over,
});

describe('checkImportedQuestion', () => {
  it('acepta una pregunta completa', () => {
    expect(checkImportedQuestion(valid())).toEqual([]);
  });

  it('marca enunciado vacío y respuesta fuera de rango', () => {
    const columns = checkImportedQuestion(valid({ prompt: '  ', correctOption: 5 })).map((e) => e.column);
    expect(columns).toContain('enunciado');
    expect(columns).toContain('respuesta_correcta');
  });

  it('marca alternativa vacía', () => {
    expect(checkImportedQuestion(valid({ options: ['3', '', '5', '6'] })).map((e) => e.column)).toContain('alternativa_B');
  });

  it('marca grado que no existe en la etapa y nivel que no corresponde', () => {
    expect(checkImportedQuestion(valid({ grade: '6°', stage: 'secondary' })).map((e) => e.column)).toContain('grado');
    expect(checkImportedQuestion(valid({ grade: '1°', level: 'advanced' })).map((e) => e.column)).toContain('nivel');
  });

  it('exige enlace https para gráfica, imagen o video', () => {
    expect(checkImportedQuestion(valid({ material: { kind: 'video', value: 'http://ejemplo.pe/v' } })).map((e) => e.column)).toContain('material');
    expect(checkImportedQuestion(valid({ material: { kind: 'chart', value: 'https://ejemplo.pe/g.png' } }))).toEqual([]);
  });
});

describe('suggestLevel', () => {
  it('sugiere el primer nivel con menos del 60 % de aciertos', () => {
    const line = (level: 'prebasic' | 'basic' | 'intermediate' | 'advanced', correct: number, total: number) => ({ level, correct, total });
    expect(suggestLevel([line('prebasic', 3, 4), line('basic', 2, 4), line('intermediate', 4, 4)])).toBe('basic');
    expect(suggestLevel([line('prebasic', 1, 4)])).toBe('prebasic');
    expect(suggestLevel([line('prebasic', 4, 4), line('basic', 4, 4), line('intermediate', 4, 4), line('advanced', 3, 4)])).toBe('advanced');
  });
});

describe('parseQuestionForm', () => {
  it('lee el formulario y devuelve la pregunta', () => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ stage: 'secondary', grade: '2°', schoolType: 'privado', level: 'basic', prompt: 'x = ?', option1: 'a', option2: 'b', option3: 'c', option4: 'd', correctOption: '3', materialKind: '', materialValue: '' })) form.set(k, v);
    const result = parseQuestionForm(form);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toMatchObject({ stage: 'secondary', correctOption: 3, material: null });
  });

  it('rechaza una etapa inválida', () => {
    expect(parseQuestionForm(new FormData()).ok).toBe(false);
  });
});

describe('parseProspectFilters', () => {
  it('ignora valores que no existen', () => {
    expect(parseProspectFilters({ estado: 'inventado', etapa: 'primary', grado: '9°', colegio: '  San Martín  ' })).toEqual({
      estado: undefined,
      etapa: 'primary',
      grado: undefined,
      colegio: 'San Martín',
    });
  });
});
