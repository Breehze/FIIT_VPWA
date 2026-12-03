// Production defaults to a same-origin reverse proxy. Override at build time
// when the backend is hosted separately (cookies/CORS must allow that origin).
export const BACKEND_URL = (
  import.meta.env.QCLI_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:3333' : window.location.origin)
).replace(/\/$/, '');
