import { describe, expect, it } from 'vitest';
import { formatClock, parseExamEntry, validateRegistration } from './validation';

const valid = {
  guardianName: 'Rosa Quispe Mamani',
  guardianEmail: 'rosa@correo.pe',
  guardianDni: '45871236',
  guardianPhone: '987 654 321',
  studentName: 'Lucía Quispe',
  stage: 'primary',
  grade: '4',
  schoolType: 'national',
  schoolName: 'I.E. San Martín',
};

describe('parseExamEntry', () => {
  it('reconoce un correo y lo pasa a minúsculas', () => {
    expect(parseExamEntry(' Rosa@Correo.pe ')).toEqual({ email: 'rosa@correo.pe' });
  });
  it('normaliza el código de acceso (espacios, guiones, mayúsculas)', () => {
    expect(parseExamEntry('ab7-k2m')).toEqual({ accessCode: 'AB7K2M' });
  });
  it('rechaza entradas que no son ni correo ni código', () => {
    expect(parseExamEntry('')).toBeNull();
    expect(parseExamEntry('hola@')).toBeNull();
    expect(parseExamEntry('0OIL1234')).toBeNull(); // caracteres que no se usan en el código
  });
});

describe('validateRegistration', () => {
  it('acepta un registro completo y lo entrega normalizado', () => {
    const { errors, value } = validateRegistration(valid);
    expect(errors).toEqual({});
    expect(value?.guardian.email).toBe('rosa@correo.pe');
    expect(value?.student.grade).toBe(4);
  });
  it('limita el grado según la etapa: primaria 1-6, secundaria 1-5', () => {
    expect(validateRegistration({ ...valid, grade: '6' }).errors.grade).toBeUndefined();
    expect(validateRegistration({ ...valid, grade: '7' }).errors.grade).toBeDefined();
    expect(validateRegistration({ ...valid, stage: 'secondary', grade: '6' }).errors.grade).toBeDefined();
    expect(validateRegistration({ ...valid, stage: 'secondary', grade: '5' }).errors.grade).toBeUndefined();
  });
  it('exige DNI de 8 dígitos', () => {
    expect(validateRegistration({ ...valid, guardianDni: '1234567' }).errors.guardianDni).toBeDefined();
    expect(validateRegistration({ ...valid, guardianPhone: '12' }).errors.guardianPhone).toBeDefined();
    expect(validateRegistration({ ...valid, guardianPhone: 'abc123456' }).errors.guardianPhone).toBeDefined();
  });
});

describe('formatClock', () => {
  it('muestra minutos y segundos, y horas cuando hace falta', () => {
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(3600)).toBe('1:00:00');
    expect(formatClock(-4)).toBe('00:00');
  });
});
