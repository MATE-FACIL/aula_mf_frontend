import Image from 'next/image';
import type { MaterialView } from '../types';
import styles from '../public-diagnostic.module.css';

// Material de la pregunta (SCRUM-47): texto, gráfica, imagen o video. La gráfica llega descrita en texto y, si hay,
// con su imagen.

export function ExamMaterialView({ material }: { material: MaterialView }) {
  if (material.kind === 'none') return null;

  if (material.kind === 'text') return <p className={styles.materialText}>{material.text}</p>;

  if (material.kind === 'chart') {
    return (
      <figure className={styles.chart}>
        <figcaption>Gráfica</figcaption>
        {material.text && <p>{material.text}</p>}
        {material.url && <Image src={material.url} alt={material.text ?? 'Gráfica de la pregunta'} width={360} height={200} unoptimized className={styles.image} />}
      </figure>
    );
  }

  if (material.kind === 'image' && material.url) {
    return (
      <figure className={styles.media}>
        <Image src={material.url} alt={material.text ?? 'Imagen de la pregunta'} width={360} height={200} unoptimized className={styles.image} />
      </figure>
    );
  }

  if (material.kind === 'video' && material.url) {
    return (
      <figure className={styles.media}>
        <video controls preload="metadata" src={material.url} className={styles.video} aria-label={material.text ?? 'Video de la pregunta'}>
          Tu navegador no puede reproducir este video.
        </video>
      </figure>
    );
  }

  return null;
}
