/* Region packs are requested only when an unlocked city needs them. */
(() => {
  'use strict';
  const data = new Map(), loads = new Map();
  const packs = new Map(window.WDWorldCities.map(([id,,,country]) => [
    id, ['United Kingdom','Ireland'].includes(country) ? 'europe' : ['United States','Canada'].includes(country) ? 'america' : 'pacific'
  ]));
  function load(id) {
    if (data.has(id)) return Promise.resolve(data.get(id));
    const pack = packs.get(id);
    if (!pack) return Promise.reject(new Error('Unknown World city'));
    if (!loads.has(pack)) {
      const promise = new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = 'world42-' + pack + '.js';
        script.onload = () => { script.remove(); resolve(); };
        script.onerror = () => { script.remove(); reject(new Error('Could not load city guide')); };
        document.head.append(script);
      }).catch(error => { loads.delete(pack); throw error; });
      loads.set(pack,promise);
    }
    return loads.get(pack).then(() => {
      if (!data.has(id)) throw new Error('City missing from guide');
      return data.get(id);
    });
  }
  window.WDWorld42Content = {
    get: id => data.get(id), load,
    register: pack => Object.entries(pack).forEach(([id,content]) => data.set(id,content))
  };
})();
