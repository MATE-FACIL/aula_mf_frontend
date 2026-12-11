'use client';

import { useEffect } from 'react';

/**
 * Al abrirse el formulario de ingreso avisa al servidor para que despierte el backend (si estaba dormido) mientras
 * la persona escribe. No muestra nada y nunca falla visiblemente: es un adelanto, no una condición.
 */
export function WakeBackend() {
  useEffect(() => {
    fetch('/ingreso/despertar', { method: 'POST', keepalive: true }).catch(() => undefined);
  }, []);
  return null;
}
