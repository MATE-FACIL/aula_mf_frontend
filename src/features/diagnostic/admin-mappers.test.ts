import { describe, expect, it } from 'vitest';
import type { QuestionMaterial } from '@/types/diagnostic-admin';
import { importPreviewFromApi, prospectDetailFromApi, questionFromApi, questionToApi, type ApiProspectDetail } from './admin-mappers';

// Respuesta real de GET /admin/prospects/{id} (prospecto con resultado), recortada a 3 respuestas.
const detail: ApiProspectDetail = {
  summary: {
    id: 'b0067972-8387-4b9a-bed2-bb556febd78b',
    studentName: 'juana juarez castro',
    guardianName: 'José Alexander La Torre Del Valle',
    guardianEmail: 'padre@ejemplo.test',
    guardianPhone: '987654321',
    stage: 'primary',
    stageLabel: 'Primaria',
    grade: 6,
    schoolType: 'national',
    schoolName: 'Micaela Bastidas',
    status: 'with_result',
    createdAt: '2026-12-12T22:19:36.366884+00:00',
    score: 50,
    level: 'basic',
    hasReport: false,
  },
  accessCode: 'XXXXXX',
  accessCodeExpiresAt: '2027-01-12T22:19:36.366884+00:00',
  attempt: {
    attemptId: '3860a6c7-d839-418e-b6f7-8ce0382e0730',
    status: 'submitted',
    score: 50,
    levels: [
      { code: 'prebasic', label: 'Prebásico', correct: 3, total: 5 },
      { code: 'basic', label: 'Básico', correct: 3, total: 5 },
      { code: 'intermediate', label: 'Intermedio', correct: 2, total: 5 },
      { code: 'advanced', label: 'Avanzado', correct: 2, total: 5 },
    ],
    answers: [
      { number: 1, level: 'prebasic', levelLabel: 'Prebásico', statement: '¿Cuánto es 6 × 4?', options: ['18', '20', '24', '28'], correctOption: 2, selected: 2, isCorrect: true },
      { number: 4, level: 'prebasic', levelLabel: 'Prebásico', statement: '¿Cuánto es 9 × 5?', options: ['40', '45', '50', '55'], correctOption: 1, selected: 2, isCorrect: false },
      { number: 5, level: 'prebasic', levelLabel: 'Prebásico', statement: 'Sin respuesta', options: ['4', '5', '6', '8'], correctOption: 1, selected: null, isCorrect: false },
    ],
  },
  report: null,
};

describe('prospectDetailFromApi', () => {
  const mapped = prospectDetailFromApi(detail, (id) => `/admin/prospectos/${id}/pdf`);

  it('toma los datos del resumen y el nombre del padre', () => {
    expect(mapped).toMatchObject({ studentName: 'juana juarez castro', parentName: 'José Alexander La Torre Del Valle', email: 'padre@ejemplo.test', grade: 6, schoolType: 'national', status: 'with_result', score: 50 });
    expect(mapped.age).toBeNull();
    expect(mapped.dni).toBeNull();
  });

  it('calcula el nivel desde el puntaje total', () => {
    expect(mapped.exam?.score).toBe(50);
    expect(mapped.exam?.level).toEqual({ code: 'basic', label: 'Básico' });
  });

  it('traduce las respuestas: texto elegido, correcta y acierto', () => {
    expect(mapped.exam?.answers[0]).toEqual({ number: 1, prompt: '¿Cuánto es 6 × 4?', levelLabel: 'Prebásico', answer: '24', correctAnswer: '24', isCorrect: true });
    expect(mapped.exam?.answers[1]).toMatchObject({ answer: '50', correctAnswer: '45', isCorrect: false });
    expect(mapped.exam?.answers[2].answer).toBeNull();
  });

  it('no inventa PDF ni envío cuando el backend no tiene reporte', () => {
    expect(mapped.report).toMatchObject({ generated: false, pdfUrl: null, sentTo: null, released: false });
  });

  it('sin intento terminado no hay examen', () => {
    expect(prospectDetailFromApi({ ...detail, attempt: null }, () => '').exam).toBeNull();
  });
});

describe('questionToApi y importPreviewFromApi', () => {
  const question = { stage: 'primary', grade: 6, schoolType: 'national', level: 'advanced', prompt: 'x', options: ['a', 'b', 'c', 'd'], correctOption: 2 } as const;
  const sent = (material: QuestionMaterial | null) => questionToApi({ ...question, options: [...question.options], material });

  it('envía la forma de la API (statement, material en campos sueltos)', () => {
    expect(questionToApi({ stage: 'primary', grade: 6, schoolType: 'national', level: 'advanced', prompt: 'x', options: ['a', 'b', 'c', 'd'], correctOption: 2, material: { kind: 'text', value: 'texto' } })).toEqual({
      stage: 'primary',
      grade: 6,
      schoolType: 'national',
      level: 'advanced',
      statement: 'x',
      options: ['a', 'b', 'c', 'd'],
      correctOption: 2,
      materialKind: 'text',
      materialText: 'texto',
      materialUrl: null,
    });
  });

  it('manda el enlace de gráfica, imagen y video, y «none» sin material', () => {
    for (const kind of ['chart', 'image', 'video'] as const) {
      expect(sent({ kind, value: 'https://ejemplo.pe/m' })).toMatchObject({ materialKind: kind, materialText: null, materialUrl: 'https://ejemplo.pe/m' });
    }
    expect(sent(null)).toMatchObject({ materialKind: 'none', materialText: null, materialUrl: null });
    // Agrupado, la API lo ignora sin avisar: la pregunta se guardaba sin su material.
    expect(sent(null)).not.toHaveProperty('material');
  });

  it('lo que se lee de la API vuelve igual al guardar: editar el enunciado no borra el material', () => {
    const read = questionFromApi({ id: 'q', stage: 'primary', grade: 6, schoolType: 'national', level: 'advanced', statement: 'x', options: ['a', 'b', 'c', 'd'], correctOption: 2, material: { kind: 'image', text: null, url: 'https://ejemplo.pe/i.png' } });
    expect(questionToApi({ ...read, prompt: 'corregido' })).toMatchObject({ statement: 'corregido', materialKind: 'image', materialUrl: 'https://ejemplo.pe/i.png' });
  });

  it('lee la vista previa real: errores por fila y preguntas listas', () => {
    const preview = importPreviewFromApi(
      {
        importId: null,
        rows: 2,
        errors: [{ row: 3, message: 'la respuesta correcta es A, B, C o D.' }],
        questions: [{ stage: 'primary', grade: 6, schoolType: 'national', level: 'advanced', statement: 'Cuanto es 2+2?', options: ['3', '4', '5', '6'], correctOption: 1, materialKind: 'none', materialText: null, materialUrl: null }],
      },
      'preguntas.xlsx',
    );
    expect(preview).toMatchObject({ importId: null, totalRows: 2, fileName: 'preguntas.xlsx' });
    expect(preview.errors).toHaveLength(1);
    expect(preview.questions[0]).toMatchObject({ prompt: 'Cuanto es 2+2?', correctOption: 1, material: null });
  });
});
