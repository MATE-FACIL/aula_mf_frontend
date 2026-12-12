'use client';

import { useCallback, useRef, useState, useTransition } from 'react';
import { useCountdown } from '@/hooks/use-countdown';
import { AUTO_SUBMIT_ON_TIMEOUT, STUDENT_EMAIL_MIN_AGE } from '../config';
import { LEVEL_LABEL, LEVEL_ORDER, type ExamAttempt, type ExamQuestion } from '../types';
import { formatClock } from '../validation';
import { saveAnswerAction, saveStudentEmailAction, submitExamAction } from '../actions';
import { ExamMaterialView } from './exam-material';
import styles from '../public-diagnostic.module.css';

// Flujo del alumno: «Antes de empezar» → examen → confirmación. Sin puntaje ni respuestas correctas nunca.

export function ExamFlow({ attempt, serverNow }: { attempt: ExamAttempt; serverNow: number }) {
  const [started, setStarted] = useState(false);
  if (!started) return <BeforeExam attempt={attempt} onStart={() => setStarted(true)} />;
  return <ExamRunner attempt={attempt} serverNow={serverNow} />;
}

/** Confirmación tras enviar (la muestra el servidor en ?enviado=1). Sin puntaje ni respuestas correctas. */
export function ExamSent() {
  return (
    <section className={styles.card} aria-labelledby="enviado">
      <h2 id="enviado">¡Gracias! Recibimos tu prueba.</h2>
      <p>Tus respuestas ya están guardadas. El equipo de Mate Fácil las revisará.</p>
      <p className={styles.muted}>Por ahora no mostramos puntaje ni respuestas correctas.</p>
    </section>
  );
}

function BeforeExam({ attempt, onStart }: { attempt: ExamAttempt; onStart: () => void }) {
  const [age, setAge] = useState<'yes' | 'no' | null>(attempt.studentEmail ? 'yes' : null);
  const [savedEmail, setSavedEmail] = useState<string | null>(attempt.studentEmail);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const canStart = age === 'no' || (age === 'yes' && savedEmail !== null);

  const saveEmail = (form: FormData) => {
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    startTransition(async () => {
      const result = await saveStudentEmailAction(form);
      if (result.ok) {
        setSavedEmail(email);
        setError('');
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <section className={styles.card} aria-labelledby="antes-de-empezar">
      <h2 id="antes-de-empezar">Antes de empezar</h2>
      <dl className={styles.facts}>
        <div><dt>Alumno</dt><dd>{attempt.student.name}</dd></div>
        <div><dt>Colegio</dt><dd>{attempt.school.name}</dd></div>
      </dl>
      <ul className={styles.instructions}>
        <li>Tienes 1 hora. El tiempo empezó al entrar al examen.</li>
        <li>Son 20 preguntas de 4 alternativas, agrupadas por nivel.</li>
        <li>Puedes volver a preguntas anteriores y cambiar tus respuestas.</li>
        <li>Cuando termines, pulsa «Terminar prueba».</li>
      </ul>

      <fieldset className={styles.fieldset}>
        <legend>¿Tiene {STUDENT_EMAIL_MIN_AGE} años o más?</legend>
        <div className={styles.chips}>
          <label className={styles.chip}><input type="radio" name="age" checked={age === 'yes'} onChange={() => setAge('yes')} /><span>Sí</span></label>
          <label className={styles.chip}><input type="radio" name="age" checked={age === 'no'} onChange={() => setAge('no')} /><span>No</span></label>
        </div>
      </fieldset>

      {age === 'yes' && savedEmail === null && (
        <form action={saveEmail} className={styles.form}>
          <label className="label">
            Correo del alumno
            <input className="input" name="email" type="email" inputMode="email" autoComplete="email" required />
          </label>
          <p className={styles.muted}>Es solo para contacto. Registrar el correo no crea una cuenta.</p>
          <button type="submit" className="btn" disabled={pending} aria-busy={pending}>{pending ? 'Guardando…' : 'Guardar correo'}</button>
        </form>
      )}
      {age === 'yes' && savedEmail !== null && <p className={styles.muted}>Correo guardado.</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      <button type="button" className="btn btn--primary btn--lg" disabled={!canStart} onClick={onStart}>Empezar la prueba</button>
    </section>
  );
}

function ExamRunner({ attempt, serverNow }: { attempt: ExamAttempt; serverNow: number }) {
  const questions = attempt.questions;
  const total = questions.length;
  const [answers, setAnswers] = useState<Record<string, number>>(() =>
    Object.fromEntries(questions.flatMap((q): [string, number][] => (q.selectedOption === null ? [] : [[q.id, q.selectedOption]]))),
  );
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const finishing = useRef(false);

  // Si el envío sale bien, la acción redirige a la confirmación: aquí solo llega el caso de error.
  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setSending(true);
    const result = await submitExamAction();
    finishing.current = false;
    setSending(false);
    setConfirming(false);
    setNotice(result.ok ? '' : result.error);
  }, []);

  const { remainingSec, expired } = useCountdown({
    deadlineMs: Date.parse(attempt.endsAt),
    initialNow: serverNow,
    enabled: !sending,
    onExpire: () => {
      // Propuesta pendiente de confirmar (SCRUM-47): ver AUTO_SUBMIT_ON_TIMEOUT en config.ts.
      if (AUTO_SUBMIT_ON_TIMEOUT) void finish();
      else setNotice('Se acabó el tiempo. Pulsa «Terminar prueba» para enviar.');
    },
  });

  const locked = sending || (expired && !AUTO_SUBMIT_ON_TIMEOUT);
  const question: ExamQuestion | undefined = questions[index];
  const answeredCount = Object.keys(answers).length;
  const unanswered = total - answeredCount;

  const choose = (q: ExamQuestion, option: number) => {
    if (locked) return;
    const previous = answers[q.id];
    setAnswers((a) => ({ ...a, [q.id]: option }));
    setNotice('');
    void saveAnswerAction(q.id, option).then((result) => {
      if (result.ok) return;
      setAnswers((a) => {
        const next = { ...a };
        if (previous === undefined) delete next[q.id];
        else next[q.id] = previous;
        return next;
      });
      setNotice(`${result.error} Vuelve a elegir la respuesta.`);
    });
  };

  const timerWarning = remainingSec <= 300 && !expired;

  return (
    <div className={styles.exam}>
      <ExamBar studentName={attempt.student.name} schoolName={attempt.school.name} timer={formatClock(remainingSec)} warning={timerWarning} onFinish={() => setConfirming(true)} disabled={locked} />

      <nav className={styles.navigator} aria-label="Preguntas por nivel">
        {LEVEL_ORDER.map((level) => {
          const items = questions.map((q, i) => ({ q, i })).filter(({ q }) => q.level === level);
          if (items.length === 0) return null;
          return (
            <div key={level} className={styles.levelGroup}>
              <span className={styles.levelName}>{LEVEL_LABEL[level]}</span>
              <div className={styles.numbers}>
                {items.map(({ q, i }) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`${styles.num} ${answers[q.id] !== undefined ? styles.numDone : ''}`}
                    aria-current={i === index ? 'step' : undefined}
                    aria-label={`Pregunta ${i + 1}, ${answers[q.id] !== undefined ? 'respondida' : 'sin responder'}`}
                    onClick={() => setIndex(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {question && (
        <section className={styles.questionCard} aria-live="polite">
          <p className={styles.levelTag}>{LEVEL_LABEL[question.level]} · Pregunta {index + 1} de {total}</p>
          <h2 className={styles.statement}>{question.statement}</h2>
          {question.material && <ExamMaterialView material={question.material} />}
          <fieldset className={styles.options} disabled={locked}>
            <legend className="visually-hidden">Alternativas</legend>
            {question.options.map((text, i) => (
              <label key={i} className={`${styles.option} ${answers[question.id] === i ? styles.optionOn : ''}`}>
                <input type="radio" name={`q-${question.id}`} checked={answers[question.id] === i} onChange={() => choose(question, i)} />
                <span className={styles.letter}>{String.fromCharCode(65 + i)}</span>
                <span>{text}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.pager}>
            <button type="button" className="btn" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>← Anterior</button>
            <button type="button" className="btn" disabled={index === total - 1} onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}>Siguiente →</button>
          </div>
        </section>
      )}

      {notice && <p className={styles.error} role="alert">{notice}</p>}

      <footer className={styles.footerFinish}>
        <p className={styles.muted}>Respondidas: {answeredCount} de {total}</p>
        <button type="button" className="btn btn--primary btn--lg" disabled={locked} onClick={() => setConfirming(true)}>Terminar prueba</button>
      </footer>

      {confirming && (
        <div className={styles.overlay}>
          <div role="dialog" aria-modal="true" aria-labelledby="confirmar-titulo" className={styles.dialog}>
            <h2 id="confirmar-titulo">¿Vas a finalizar el examen?</h2>
            {unanswered > 0 && <p>Te quedan {unanswered} preguntas sin responder. Después de enviar no podrás cambiar nada.</p>}
            {unanswered === 0 && <p>Después de enviar no podrás cambiar tus respuestas.</p>}
            <div className={styles.actions}>
              <button type="button" className="btn btn--primary" disabled={sending} onClick={() => void finish()}>{sending ? 'Enviando…' : 'Sí, terminar'}</button>
              <button type="button" className="btn" disabled={sending} onClick={() => setConfirming(false)}>Seguir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExamBar({
  studentName, schoolName, timer, warning, onFinish, disabled,
}: { studentName: string; schoolName: string; timer: string; warning: boolean; onFinish: () => void; disabled: boolean }) {
  return (
    <header className={styles.examBar}>
      <div className={styles.examWho}>
        <strong>{studentName}</strong>
        <span>{schoolName}</span>
      </div>
      <output className={`${styles.timer} ${warning ? styles.timerWarn : ''}`} aria-label={`Tiempo restante ${timer}`}>{timer}</output>
      <button type="button" className="btn btn--primary" disabled={disabled} onClick={onFinish}>Terminar prueba</button>
    </header>
  );
}
