// Loads css/demo-desk.css once: the dark "glass over the live office" look
// of the dossier in Chapters 3–7. Every rule in it is scoped to body.is-demo,
// so loading it outside the demo changes nothing.
export const DESK_STYLESHEET = 'css/demo-desk.css';

/** Appends the stylesheet link once and returns it. `doc` is for tests. */
export function loadDeskSkin(doc = globalThis.document) {
  if (!doc?.head) return null;
  const existing = doc.querySelector(`link[href="${DESK_STYLESHEET}"]`);
  if (existing) return existing;
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = DESK_STYLESHEET;
  doc.head.append(link);
  return link;
}
