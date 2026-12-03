export const BACKEND_URL = (
  import.meta.env.QCLI_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:3333' : window.location.origin)
).replace(/\/$/, '');
