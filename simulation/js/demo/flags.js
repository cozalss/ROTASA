// Demo mode flags from the page URL. Pure: no DOM, no storage.
//   ?demo            auto-plays the expert path
//   ?demo&lang=tr    overrides the saved language for this visit only
const LANGS = Object.freeze(['en', 'tr']);
const DEMO_PARAMS = Object.freeze(['demo', 'lang']);

/** Reads { demo, lang, nothree } from a location.search string. */
export function readDemoFlags(search = '') {
  const params = new URLSearchParams(search);
  const lang = params.get('lang');
  return Object.freeze({
    demo: params.has('demo'),
    lang: LANGS.includes(lang) ? lang : null,
    nothree: params.has('nothree'),
  });
}

/** The same page without the demo parameters: the normal game. */
export function exitHref(pathname = '/', search = '') {
  const params = new URLSearchParams(search);
  DEMO_PARAMS.forEach((key) => params.delete(key));
  const rest = params.toString().replace(/=(&|$)/g, '$1');
  return rest ? `${pathname}?${rest}` : pathname;
}
