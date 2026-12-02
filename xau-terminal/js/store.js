/*
 * Paper-account persistence.
 * Preferred: the artifact `db` capability, in the viewer's private subtree (follows them across devices).
 * Fallback: browser localStorage (this device only). Otherwise: memory only.
 */
(function (root) {
  'use strict';

  const DB_TIMEOUT_MS = 10000;

  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);
  }

  function localBackend(name) {
    const LOCAL_KEY = 'xau-terminal:' + name + ':v1';
    try {
      const probe = '__xau_probe__';
      root.localStorage.setItem(probe, '1');
      root.localStorage.removeItem(probe);
    } catch (err) {
      return null;
    }
    return {
      kind: 'local',
      async load() {
        try {
          const raw = root.localStorage.getItem(LOCAL_KEY);
          return raw ? JSON.parse(raw) : null;
        } catch (err) {
          return null;
        }
      },
      async write(data) {
        root.localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
      },
    };
  }

  async function cloudBackend(name) {
    const claude = root.claude;
    if (!claude || typeof claude.use !== 'function') return null;
    const [db, user] = await withTimeout(Promise.all([claude.use('db'), claude.use('user')]), DB_TIMEOUT_MS) || [];
    if (!db || !user) return null;
    const id = await user.id();
    if (!id) return null;
    const ref = db.doc('data/users/' + id + '/' + name);
    return {
      kind: 'cloud',
      async load() {
        const snap = await withTimeout(ref.get(), DB_TIMEOUT_MS);
        if (!snap) throw new Error('timeout');
        return snap.exists ? snap.data() : null;
      },
      async write(data) {
        await ref.set(data);
      },
    };
  }

  /**
   * Open the best available store for document `name` (default 'account'). Returns { kind, load(), save(data) }.
   * save() is serialized: one write in flight, later calls coalesce to the latest state.
   */
  async function open(onError, name) {
    const doc = name || 'account';
    let backend = null;
    try {
      backend = await cloudBackend(doc);
    } catch (err) {
      backend = null;
    }
    if (!backend) backend = localBackend(doc);
    if (!backend) return { kind: 'none', load: async () => null, save: () => {} };

    let pending = null;
    let writing = false;
    async function flush() {
      if (writing || pending === null) return;
      writing = true;
      const data = pending;
      pending = null;
      try {
        await backend.write(data);
      } catch (err) {
        if (onError) onError(err);
      }
      writing = false;
      flush();
    }

    return {
      kind: backend.kind,
      async load() {
        try {
          return await backend.load();
        } catch (err) {
          if (onError) onError(err);
          return null;
        }
      },
      save(account) {
        pending = JSON.parse(JSON.stringify(account));
        flush();
      },
    };
  }

  async function exportCsv(filename, text) {
    const claude = root.claude;
    const downloads = claude && typeof claude.use === 'function' ? await claude.use('downloads') : null;
    if (!downloads) return { ok: false, code: 'unavailable' };
    try {
      await downloads.save({ filename, data: text });
      return { ok: true };
    } catch (err) {
      return { ok: false, code: (err && err.code) || 'unavailable' };
    }
  }

  root.XauStore = { open, exportCsv };
})(window);
