// Entry: the title, or the world when the address carries ?explore. Static imports stay at the title shell; the world loads lazily.
import { mountTitle } from './shell/title.js';

const params = new URLSearchParams(location.search);
if (params.has('explore')) {
  const host = document.querySelector('main');
  host.classList.add('world');
  import('./shell/boot.js').then((boot) => boot.mount(host, { search: location.search })).catch((error) => {
    // The world's modules did not load (a network fault): the same line boot would show, without boot.
    const line = document.createElement('p');
    line.dataset.testid = 'world-error';
    line.className = 'world-error';
    line.textContent = 'The world could not load. ';
    const link = document.createElement('a');
    link.href = '';
    link.textContent = 'Reload';
    line.append(link);
    host.replaceChildren(line);
    console.error(error);
  });
} else {
  mountTitle(document);
}
