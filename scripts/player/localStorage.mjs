// The app keeps its settings in localStorage. In Node they last as long as the program.
const saved = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => { saved.set(key, String(value)); },
    removeItem: key => { saved.delete(key); }
  }
});
