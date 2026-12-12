export {};

const root = document.documentElement;
const theme = document.querySelector<HTMLButtonElement>('#theme')!;
function updateMode() {
  const dark = root.dataset.theme === 'dark';
  theme.setAttribute('aria-pressed', String(dark));
  theme.title = dark ? '切换浅色模式' : '切换深色模式';
}
updateMode();
theme.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  updateMode();
  try { localStorage.setItem('snow-theme', root.dataset.theme); } catch {}
};

type Entry = {title: string; date: string; terms: string; path: string};
const dialog = document.querySelector<HTMLDialogElement>('#finder')!;
const field = dialog.querySelector('input')!;
const searchStatus = dialog.querySelector('p')!;
const results = dialog.querySelector<HTMLElement>('.matches')!;
let entries: Entry[] | undefined;

function filter() {
  if (!entries) return;
  const words = field.value.trim().toLowerCase().split(/\s+/);
  const matches = entries.filter(({title, terms, date}) => {
    const text = [title, terms, date].join(' ').toLowerCase();
    return words.every(w => text.includes(w));
  });
  searchStatus.textContent = matches.length ? `找到 ${matches.length} 篇文章` : '没有找到相关文章，试试其他关键词。';
  results.replaceChildren(...matches.map(({path, date, title}) => {
    const link = document.createElement('a');
    link.href = path;
    const time = document.createElement('span');
    time.textContent = date;
    link.append(time, title);
    return link;
  }));
  results.scrollTop = 0;
}

async function openFinder() {
  if (dialog.open) return;
  if (!dialog.showModal) {
    location.assign('/archives/');
    return;
  }
  field.value = '';
  dialog.showModal();
  field.focus();
  if (!entries) {
    searchStatus.textContent = '正在读取文章目录…';
    try {
      const response = await fetch('/search.json');
      if (!response.ok) throw new Error();
      entries = await response.json();
    } catch {
      searchStatus.textContent = '目录读取失败，请稍后重试，或前往归档。';
      return;
    }
  }
  filter();
}
document.querySelector<HTMLButtonElement>('#find')!.onclick = openFinder;
dialog.querySelector('button')!.onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};
field.oninput = filter;
// Some IMEs report keyCode 229 even when isComposing is already false.
const composing = (event: KeyboardEvent) => event.isComposing || event.keyCode === 229;
dialog.onkeydown = event => {
  if (composing(event)) return;
  if (event.key === 'Enter' && event.target === field) results.querySelector('a')?.click();
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (event.target !== field && !results.contains(document.activeElement)) return;
    event.preventDefault();
    const choices = [field, ...results.querySelectorAll('a')];
    const i = choices.findIndex(el => el === document.activeElement);
    choices[(i + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length].focus();
  }
};
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || composing(event)) return;
  if (document.querySelector('dialog[open]') || event.target instanceof HTMLElement
      && (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
  event.preventDefault();
  openFinder();
});
