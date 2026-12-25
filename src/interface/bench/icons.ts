import '../paper.css';
import { drawIcon, iconIds } from '../icon.ts';

document.body.style.cssText = 'margin:0;padding:16px;background:#1d3768;font:500 13px "Jost Variable";display:grid;grid-template-columns:repeat(9,1fr);gap:10px';
for (const id of iconIds()) {
  const card = document.createElement('div');
  card.style.cssText = 'background:var(--sheet);padding:8px;color:var(--ink)';
  const big = drawIcon(id);
  big.style.cssText = 'width:96px;height:96px;display:block;margin:auto';
  const small = drawIcon(id);
  small.style.cssText = 'width:32px;height:32px;vertical-align:middle;margin-right:6px';
  card.append(big, small, id);
  document.body.append(card);
}
