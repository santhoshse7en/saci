// Entity and catalogue paths resolve in pipeline/lib/routes.mjs (one source of truth; also used by pipeline/serve.mjs).
import { catalogRoute } from '../../pipeline/lib/routes.mjs';
export const onRequest = catalogRoute('film');
