import { describe, expect, it } from 'vitest';
import { checkQuestion, filterProspects, levelFromScore, parseProspectFilters, parseQuestionForm, strengthsAndWeaknesses } from './admin-rules';
import type { DiagnosticQuestionInput, ProspectListItem } from '@/types/diagnostic-admin';

const valid = (over: Partial<DiagnosticQuestionInput> = {}): DiagnosticQuestionInput => ({
  stage: 'primary',
  grade: 4,
  schoolType: 'national',
  level: 'basic',
  prompt: '¿Cuánto es 2 + 2?',
  options: ['3', '4', '5', '6'],
  correctOption: 1,
  material: null,
  ...over,
});

describe('checkQuestion', () => {
  it('acepta una pregunta completa', () => {
    expect(checkQuestion(valid())).toEqual([]);
  });

  it('marca enunciado vacío y respuesta fuera de A–D', () => {
    const columns = checkQuestion(valid({ prompt: '  ', correctOption: 4 })).map((e) => e.column);
    expect(columns).toContain('enunciado');
    expect(columns).toContain('respuesta_correcta');
  });

  it('marca alternativa vacía', () => {
    expect(checkQuestion(valid({ options: ['3', '', '5', '6'] })).map((e) => e.column)).toContain('alternativa_B');
  });

  it('marca un grado que no existe en la etapa', () => {
    expect(checkQuestion(valid({ grade: 6, stage: 'secondary' })).map((e) => e.column)).toContain('grado');
  });

  it('acepta los cuatro niveles en cualquier grado', () => {
    for (const level of ['prebasic', 'basic', 'intermediate', 'advanced'] as const) {
      expect(checkQuestion(valid({ grade: 1, level }))).toEqual([]);
    }
  });

  it('exige enlace https para gráfica, imagen o video', () => {
    expect(checkQuestion(valid({ material: { kind: 'video', value: 'http://ejemplo.pe/v' } })).map((e) => e.column)).toContain('material');
    expect(checkQuestion(valid({ material: { kind: 'chart', value: 'https://ejemplo.pe/g.png' } }))).toEqual([]);
  });
});

describe('levelFromScore', () => {
  it('asigna el nivel por bandas del puntaje total', () => {
    expect(levelFromScore(0)).toBe('prebasic');
    expect(levelFromScore(25)).toBe('prebasic');
    expect(levelFromScore(26)).toBe('basic');
    expect(levelFromScore(50)).toBe('basic');
    expect(levelFromScore(51)).toBe('intermediate');
    expect(levelFromScore(75)).toBe('intermediate');
    expect(levelFromScore(76)).toBe('advanced');
    expect(levelFromScore(100)).toBe('advanced');
  });
});

describe('strengthsAndWeaknesses', () => {
  it('separa niveles dominados (≥ 60 %) de los que hay que reforzar', () => {
    const { strengths, weaknesses } = strengthsAndWeaknesses([
      { label: 'Prebásico', correct: 3, total: 5 },
      { label: 'Básico', correct: 3, total: 5 },
      { label: 'Intermedio', correct: 2, total: 5 },
      { label: 'Avanzado', correct: 0, total: 0 },
    ]);
    expect(strengths).toHaveLength(2);
    expect(weaknesses).toEqual(['Reforzar el nivel Intermedio (2 de 5)']);
  });
});

describe('parseQuestionForm', () => {
  it('lee el formulario con grado numérico y respuesta 0–3', () => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ stage: 'secondary', grade: '2', schoolType: 'private', level: 'basic', prompt: 'x = ?', option1: 'a', option2: 'b', option3: 'c', option4: 'd', correctOption: '2', materialKind: '', materialValue: '' })) form.set(k, v);
    const result = parseQuestionForm(form);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toMatchObject({ stage: 'secondary', grade: 2, correctOption: 2, material: null });
  });

  it('rechaza una etapa inválida', () => {
    expect(parseQuestionForm(new FormData()).ok).toBe(false);
  });

  it('avisa si el material quedó a medias, en vez de descartarlo', () => {
    const parse = (materialKind: string, materialValue: string) => {
      const form = new FormData();
      for (const [k, v] of Object.entries({ stage: 'primary', grade: '2', schoolType: 'private', level: 'basic', prompt: 'x = ?', option1: 'a', option2: 'b', option3: 'c', option4: 'd', correctOption: '2', materialKind, materialValue })) form.set(k, v);
      return parseQuestionForm(form);
    };
    expect(parse('image', '  ')).toMatchObject({ ok: false, error: expect.stringContaining('Escribe el texto o el enlace') });
    expect(parse('', 'https://ejemplo.pe/i.png')).toMatchObject({ ok: false, error: expect.stringContaining('Elige el tipo') });
    expect(parse('image', 'https://ejemplo.pe/i.png')).toMatchObject({ ok: true, value: { material: { kind: 'image', value: 'https://ejemplo.pe/i.png' } } });
  });
});

describe('parseProspectFilters y filterProspects', () => {
  it('ignora valores que no existen', () => {
    expect(parseProspectFilters({ estado: 'inventado', etapa: 'primary', grado: '9', colegio: '  San Martín  ' })).toEqual({
      estado: undefined,
      etapa: 'primary',
      grado: undefined,
      colegio: 'San Martín',
    });
  });

  it('filtra por colegio y grado sin depender de la API', () => {
    const base = { age: null, dni: null, email: '', phone: '', parentName: '', registeredAt: '', score: null } as const;
    const items: ProspectListItem[] = [
      { ...base, id: '1', studentName: 'A', stage: 'primary', grade: 6, schoolType: 'national', schoolName: 'Micaela Bastidas', status: 'with_result' },
      { ...base, id: '2', studentName: 'B', stage: 'primary', grade: 3, schoolType: 'private', schoolName: 'San Roque', status: 'registered' },
    ];
    expect(filterProspects(items, { grado: '6' }).map((p) => p.id)).toEqual(['1']);
    expect(filterProspects(items, { colegio: 'roque' }).map((p) => p.id)).toEqual(['2']);
  });
});
