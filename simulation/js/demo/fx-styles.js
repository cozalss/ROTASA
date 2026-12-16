// Loads css/demo-fx.css once. Shared by the ghost cursor and the stat cards,
// so either can load without the other.
import { h } from '../ui/dom.js';

const STYLESHEET = 'css/demo-fx.css';

export function ensureFxStyles() {
  if (document.querySelector(`link[href="${STYLESHEET}"]`)) return;
  document.head.append(h('link', { rel: 'stylesheet', href: STYLESHEET }));
}
