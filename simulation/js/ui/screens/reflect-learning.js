// Step 7: what the player learned, from the check before and after play.
import { h, button } from '../dom.js';
import { gainTable, copyResultButton, COPIED_MESSAGE } from '../lesson.js';
import { section } from './conclude-kit.js';
import { learningGain, gainHeadline } from '../../logic/learning.js';

export function learningSection(state, ctx) {
  const learning = state.learning ?? {};
  if (!learning.post) {
    return section('What you learned', 'One last check',
      h('p', {}, 'Twelve questions on the six process areas you just assessed, about two minutes.'),
      h('div', { class: 'btn-row' }, button('Take the last check', () => ctx.takeCheck(), { id: 'take-post-check' })));
  }
  const gain = learningGain(learning.pre, learning.post);
  return section('What you learned', 'Before and after',
    h('p', {}, gainHeadline(gain)),
    gainTable(gain),
    h('div', { class: 'btn-row' }, copyResultButton(gain, { buttonClass: 'btn btn-secondary', onCopied: () => ctx.toast(COPIED_MESSAGE, 'good') }),
      button('Review the answers', () => ctx.reviewCheck(), { variant: 'secondary', id: 'review-check' })));
}
