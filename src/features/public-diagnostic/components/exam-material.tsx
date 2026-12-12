import Image from 'next/image';
import type { ExamMaterial } from '../types';
import styles from '../public-diagnostic.module.css';

// Material de la pregunta: texto, gráfica, imagen o video (SCRUM-47). Las gráficas se leen también como lista.

export function ExamMaterialView({ material }: { material: ExamMaterial }) {
  if (material.kind === 'text') return <p className={styles.materialText}>{material.body}</p>;

  if (material.kind === 'chart') {
    const max = Math.max(1, ...material.values);
    return (
      <figure className={styles.chart}>
        <figcaption>{material.title}</figcaption>
        <ul>
          {material.labels.map((label, i) => (
            <li key={label}>
              <span className={styles.barLabel}>{label}</span>
              <span className={styles.bar} style={{ width: `${(material.values[i] / max) * 100}%` }} aria-hidden="true" />
              <span className={styles.barValue}>{material.values[i]}</span>
            </li>
          ))}
        </ul>
      </figure>
    );
  }

  if (material.kind === 'image') {
    return (
      <figure className={styles.media}>
        <Image src={material.url} alt={material.alt} width={360} height={200} unoptimized className={styles.image} />
      </figure>
    );
  }

  return (
    <figure className={styles.media}>
      <video controls preload="metadata" src={material.url} className={styles.video} aria-label={material.title}>
        Tu navegador no puede reproducir este video.
      </video>
    </figure>
  );
}
