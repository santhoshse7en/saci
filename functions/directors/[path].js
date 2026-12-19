// Entity and catalogue paths resolve in pipeline/lib/routes.mjs (one source of truth; also used by pipeline/serve.mjs).
// /directors/<slug>: a pre-rendered page wins; a catalogue record at its exact path renders its template; anything else is 404.
import { pagesEntityRoute } from '../../pipeline/lib/routes.mjs';
export const onRequest = pagesEntityRoute;
