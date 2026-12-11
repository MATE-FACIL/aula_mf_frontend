import 'server-only';
import { ApiError } from '@/lib/http/errors';
import type { AssignmentService } from '../contracts';

// Tareas en modo demo (sin backend): no hay nada que entregar ni calificar. Las tareas de ejemplo que se ven en el inicio y en
// «Clases y tareas» son de `data.initialTasks` y se «entregan» en su tarjeta. La entrega real (con archivo, versiones y nota)
// solo existe contra el backend: `API_MODE=hybrid` o `http`.

const unavailable = () => new ApiError('unavailable', 'La entrega de tareas necesita el backend. Usa el modo híbrido (API_MODE=hybrid).', 503);

export const mockAssignments: AssignmentService = {
  listMine: async () => [],
  getMine: async () => null,
  grantUpload: async () => { throw unavailable(); },
  submit: async () => { throw unavailable(); },
  listForGroup: async () => [],
  getAssignment: async () => null,
  createAssignment: async () => { throw unavailable(); },
  updateAssignment: async () => { throw unavailable(); },
  deleteAssignment: async () => { throw unavailable(); },
  listSubmissions: async () => null,
  getSubmission: async () => null,
  grade: async () => { throw unavailable(); },
};
