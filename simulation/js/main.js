// Boot. ?nothree=1 removes Three.js before the world is created, to test the
// no-WebGL path: the dossier then carries the whole game. ?demo auto-plays the
// expert path with an in-memory save (js/demo/); guard.js must load first.
import { DEMO } from './demo/guard.js';
import { exitHref } from './demo/flags.js';
import { createDirector } from './game/director.js';
import { loadLanguage } from './i18n/i18n.js';

if (new URLSearchParams(window.location.search).has('nothree')) delete window.THREE;

// Dictionaries load before the first render so every screen starts translated.
loadLanguage().then(() => {
  const director = createDirector();
  return director.boot({ autoStart: DEMO }).then(() => {
    if (!DEMO) return undefined;
    // If the demo cannot start, open the normal game rather than play on in-memory storage.
    return import('./demo/start.js').then((m) => m.startDemo(director))
      .catch(() => window.location.replace(exitHref(window.location.pathname, window.location.search)));
  });
});
