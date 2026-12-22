import 'server-only';
import { redirect } from 'next/navigation';
import { publicDiagnostic } from './service';
import { PARENT_PATH, parentToken } from './session';

/** Portal del padre para una página: sin sesión válida vuelve a su ingreso. */
export async function requireParentPortal() {
  const token = await parentToken();
  const data = token ? await publicDiagnostic.parentPortal(token) : null;
  if (!data) redirect(`${PARENT_PATH}/ingreso`);
  return data;
}