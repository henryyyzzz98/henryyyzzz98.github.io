// Calibration mode (index.html?calib=1, loaded by calib.html): saves go to memory only, so the suite never touches
// the player's saved games.
if (/[?&]calib=1/.test(location.search)) {
  (function () {
    const m = {};
    const shim = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, clear: () => { Object.keys(m).forEach(k => delete m[k]); }, key: i => Object.keys(m)[i] || null, get length() { return Object.keys(m).length; } };
    try { Object.defineProperty(window, 'localStorage', { configurable: true, get: () => shim }); } catch (e) { }
    window.CALIB_MODE = true;
  })();
}
