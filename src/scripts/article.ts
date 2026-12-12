export {};

const toc = document.querySelector<HTMLElement>('.toc');
const details = toc?.querySelector('details');
const progress = document.querySelector<HTMLElement>('.progress')!;
const wide = matchMedia('(min-width: 961px)');
const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a'));
const sections = anchors.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
let active = -1;

// Scroll only the sidebar. Moving the document here would interrupt reading.
function revealCurrent() {
  if (!toc || !details?.open || !wide.matches) return;
  if (active < 0) {
    toc.scrollTop = 0;
    return;
  }
  const bounds = toc.getBoundingClientRect();
  const item = anchors[active].getBoundingClientRect();
  if (item.top < bounds.top) toc.scrollTop += item.top - bounds.top;
  else if (item.bottom > bounds.bottom) toc.scrollTop += item.bottom - bounds.bottom;
}

if (details) {
  let desktop = wide.matches;
  details.open = desktop;
  details.addEventListener('toggle', revealCurrent);
  addEventListener('resize', () => {
    if (desktop !== wide.matches) {
      desktop = wide.matches;
      details.open = desktop;
    }
    revealCurrent();
  });
  anchors.forEach(a => a.addEventListener('click', () => { if (!wide.matches) details.open = false; }));
}

function track() {
  const limit = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / limit)) + ')';
  let next = sections.length - 1;
  if (scrollY < limit - 2) {
    while (next >= 0 && (sections[next]?.getBoundingClientRect().top ?? Infinity) > 100) next--;
  }
  if (active === next) return;
  anchors[active]?.removeAttribute('aria-current');
  anchors[next]?.setAttribute('aria-current', 'location');
  active = next;
  revealCurrent();
}
addEventListener('scroll', track, { passive:true });
addEventListener('resize', track);
addEventListener('load',track);
track();

const copyTemplate = document.querySelector<HTMLTemplateElement>('#copy-controls')!;
for (const pre of document.querySelectorAll<HTMLPreElement>('.prose pre')) {
  const content = pre.querySelector('code')?.textContent;
  if (!content || !navigator.clipboard?.writeText) continue;
  const box = document.createElement('div');
  box.className = 'code-box';
  pre.before(box);
  box.append(pre, copyTemplate.content.cloneNode(true));
  const button = box.querySelector('button')!;
  const status = box.querySelector<HTMLElement>('.copy-status')!;
  let timer: number | undefined;
  let attempt = 0;
  button.onclick = async () => {
    const request = ++attempt;
    window.clearTimeout(timer);
    status.textContent = '';
    button.classList.remove('copied');
    let copied = false;
    try {
      await navigator.clipboard.writeText(content);
      copied = true;
    } catch { /* Keep the code selectable if the browser denies clipboard access. */ }
    if (request !== attempt) return;
    button.classList.toggle('copied', copied);
    status.textContent = copied ? '已复制' : '请手动复制';
    timer = window.setTimeout(() => {
      status.textContent = '';
      button.classList.remove('copied');
    }, 1800);
  };
}

const viewer = document.querySelector<HTMLDialogElement>('#lightbox')!;
const image = viewer.querySelector('img')!;
const original = viewer.querySelector('a')!;
viewer.querySelector('button')!.onclick = () => viewer.close();
viewer.onclick = e => { if (e.target === viewer || e.target === image) viewer.close(); };
for (const img of document.querySelectorAll<HTMLImageElement>('.prose img')) {
  let link = img.closest('a');
  if (link && link.href !== img.src) continue;
  if (!link) {
    link = document.createElement('a');
    link.href = img.src;
    link.setAttribute('aria-label', img.alt || '查看大图');
    img.before(link);
    link.append(img);
  }
  link.onclick = e => {
    if (!viewer.showModal || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    image.src = original.href = img.src;
    image.alt = img.alt;
    viewer.showModal();
  };
}
