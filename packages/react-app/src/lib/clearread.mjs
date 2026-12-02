/** Explicit application announcements. Does not capture keystrokes or form values. */
export function createClearread({ app, endpoint = 'http://127.0.0.1:17865', enabled = false, fallback = null } = {}) {
  if (typeof app !== 'string' || !app.trim()) throw new TypeError('app is required');
  let active = enabled;
  let last = '';
  let pending = null;
  let disposed = false;
  const session = app + "/" + crypto.getRandomValues(new Uint32Array(4)).join("-");
  let generation = 0;
  let reading = false;
  let queue = Promise.resolve();
  function post(path, body) {
    return request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  function stop() {
    ++generation;
    clearTimeout(pending);
    if (!reading) return;
    reading = false;
    queue = queue.then(() => post('/v1/stop', { app: session })).catch(() => {});
  }
  async function request(path, options = {}) {
    const response = await fetch(`${endpoint}${path}`, {
      ...options, mode: 'cors', credentials: 'omit', cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) throw new Error(`Clearread returned ${response.status}`);
    return response.json();
  }
  return {
    setEnabled(value) { active = Boolean(value); last = ''; clearTimeout(pending); },
    stop,
    async read(text) {
      if (disposed || !active || !text.trim()) return false;
      stop();
      const current = generation;
      reading = true;
      const result = queue.then(async () => {
        if (generation !== current) return false;
        const reply = await post('/v1/read', { app: session, text });
        return reply.accepted === true && generation === current;
      }).catch(() => false);
      queue = result.then(() => {});
      return result;
    },
    async available() {
      try { return Boolean((await request('/v1/status')).available); }
      catch { return false; }
    },
    async announce(text, { sensitive = false, deduplicate = true } = {}) {
      if (disposed || !active || sensitive || typeof text !== 'string' || !text.trim()) return false;
      if (deduplicate && text === last) return false;
      stop();
      last = text;
      try {
        await queue;
        if (disposed || !active || last !== text) return false;
        await request('/v1/announce', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ app, text }),
        });
        return true;
      } catch {
        if (last === text) last = '';
        if (fallback) fallback(text);
        return false;
      }
    },
    // Debounce rapidly changing palette selections before sending them.
    selection(text, options) {
      clearTimeout(pending);
      pending = setTimeout(() => this.announce(text, options), 60);
    },
    dispose() { stop(); disposed = true; active = false; clearTimeout(pending); },
  };
}
