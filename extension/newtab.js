const initialLinks = [
  { id: 'github', title: 'GitHub', url: 'https://github.com/' },
  { id: 'bili', title: '哔哩哔哩', url: 'https://www.bilibili.com/' },
  { id: 'zhihu', title: '知乎', url: 'https://www.zhihu.com/' },
  { id: 'chatgpt', title: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'mail', title: '邮箱', url: 'https://mail.google.com/' },
];

// Bare words are searches. Only navigate to web addresses, never evaluate a pasted scheme.
function webAddress(value) {
  const text = value.trim();
  if (!text || /[\u0000-\u001f\\]/.test(text)) return null;
  const explicit = /^https?:\/\//i.test(text);
  const host = text.split(/[/?#]/, 1)[0];
  const local = /^(?:localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)(?::\d+)?$/i.test(host);
  if (!explicit && (!host || /\s/.test(text) || (!local &&
    !/^(?:[\p{L}\p{N}_-]+\.)+(?:[\p{L}]{2,}|xn--[a-z0-9-]+|\d+)(?::\d+)?$/iu.test(host) &&
    !/^\[[a-f\d:]+\](?::\d+)?$/i.test(host)))) return null;
  try {
    const url = new URL(explicit ? text : (local ? 'http://' : 'https://') + text);
    if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)) return null;
    if (!explicit && /^[\d.]+$/.test(host.split(':')[0]) && host.split(':')[0].split('.').length !== 4) return null;
    return url;
  } catch { return null; }
}

const linksKey = 'youjing.newtab.shortcuts.v1';
const row = document.querySelector('.quick-row');
const add = document.querySelector('.add-site');
const dialog = document.querySelector('dialog');
const form = dialog.querySelector('form');
const remove = form.querySelector('.remove');
const notice = document.querySelector('main output');
const error = form.querySelector('output');

// The frame loads independently. Search and links also work offline.
fetch('./config.json', { cache: 'no-store' }).then(r => r.json()).then(config => {
  const url = webAddress(config.background);
  if (!url) throw new Error('Invalid background');
  document.querySelector('iframe').src = url.href;
}).catch(() => { notice.textContent = '请检查 config.json 中的背景网址。'; });

document.querySelector('.search').onsubmit = event => {
  event.preventDefault();
  const input = event.target.elements.q;
  const text = input.value.trim();
  if (!text) return input.focus();
  const url = webAddress(text);
  if (url) return location.assign(url.href);
  chrome.search.query({ text }, () => {
    if (chrome.runtime.lastError) notice.textContent = '无法搜索，请重试或使用地址栏。';
  });
};

function readLinks() {
  try {
    const value = JSON.parse(localStorage.getItem(linksKey));
    if (Array.isArray(value) && value.every(item =>
      typeof item?.title === 'string' && typeof item.id === 'string' &&
      typeof item.url === 'string' && webAddress(item.url)?.href === item.url)) return value;
  } catch { /* Storage can be unavailable. */ }
  return initialLinks;
}

function save(links, index) {
  try {
    localStorage.setItem(linksKey, JSON.stringify(links));
  } catch {
    (dialog.open ? error : notice).textContent = '无法保存，请检查本地存储空间。';
    return;
  }
  notice.textContent = '';
  if (dialog.open) dialog.close();
  render(links);
  const focus = row.children[index]?.querySelector('a') ?? add;
  focus.focus({ preventScroll: true });
  focus.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

let editing;
function edit(item) {
  editing = item?.id;
  form.querySelector('h2').textContent = item ? '编辑快捷网址' : '添加快捷网址';
  form.elements.namedItem('title').value = item?.title ?? '';
  form.elements.url.value = item?.url ?? '';
  remove.hidden = !item;
  form.oninput();
  dialog.showModal();
  form.elements.namedItem('title').select();
}
add.onclick = () => edit();
form.oninput = () => { error.textContent = ''; remove.textContent = '删除'; };
form.querySelector('.cancel').onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
form.onsubmit = event => {
  event.preventDefault();
  const url = webAddress(form.elements.url.value);
  if (!url) { error.textContent = '请输入有效的网址，例如 example.com。'; return; }
  const links = readLinks();
  const index = editing ? links.findIndex(item => item.id === editing) : links.length;
  if (index < 0) { error.textContent = '此网址已在其他标签页删除。'; return; }
  const title = form.elements.namedItem('title').value.trim() || url.hostname;
  links[index] = { id: editing ?? crypto.randomUUID(), title, url: url.href };
  save(links, index);
};
remove.onclick = () => {
  if (remove.textContent !== '确认删除') { remove.textContent = '确认删除'; return; }
  const links = readLinks();
  const index = links.findIndex(item => item.id === editing);
  if (index >= 0) links.splice(index, 1);
  save(links, index);
};

function move(id, to) {
  const links = readLinks();
  const from = links.findIndex(item => item.id === id);
  if (from < 0 || from === to || to < 0 || to >= links.length) return;
  links.splice(to, 0, ...links.splice(from, 1));
  save(links, to);
}

const icons = new Map([...document.querySelectorAll('template[data-host]')].map(t => [t.dataset.host, t.content]));
function showIcon(mark, link, title) {
  const fallback = icons.get(link.hostname.replace(/^www\./, ''));
  const placeholder = document.createElement('span');
  placeholder.append(fallback ? fallback.cloneNode(true) : Array.from(title)[0]?.toUpperCase() || '↗');
  mark.append(placeholder);

  // Request only the site's icon, never the saved path, query or fragment.
  const image = new Image();
  image.alt = '';
  image.referrerPolicy = 'no-referrer';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.draggable = false;
  image.onload = () => {
    if (image.naturalWidth > 1 && image.naturalHeight > 1) placeholder.remove();
    else image.remove();
  };
  image.onerror = () => image.remove();
  image.src = new URL('/favicon.ico', link.origin).href;
  mark.append(image);
}

let drag;
function render(links = readLinks()) {
  const fragment = document.createDocumentFragment();
  links.forEach((item, index) => {
    const li = document.querySelector('#site').content.firstElementChild.cloneNode(true);
    const link = li.querySelector('a');
    link.href = item.url;
    link.title = item.title + ' · ' + link.host;
    showIcon(li.querySelector('.mark'), link, item.title);
    li.querySelector('.site-label').textContent = item.title;
    const button = li.querySelector('button');
    button.setAttribute('aria-label', '编辑' + item.title);
    button.onclick = () => edit(item);
    li.oncontextmenu = event => { event.preventDefault(); edit(item); };
    link.onkeydown = event => {
      if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(item.id, index + (event.key === 'ArrowLeft' ? -1 : 1));
    };
    link.ondragstart = event => {
      drag = { id: item.id, index };
      li.dataset.moving = '';
      event.dataTransfer.effectAllowed = 'move';
    };
    li.ondragover = event => {
      if (!drag) return;
      event.preventDefault();
      if (drag.index !== index) li.dataset.drop = drag.index < index ? 'after' : 'before';
    };
    li.ondragleave = () => { delete li.dataset.drop; };
    li.ondrop = event => {
      if (!drag) return;
      event.preventDefault();
      move(drag.id, index);
      drag = null;
    };
    link.ondragend = () => { drag = null; delete li.dataset.moving; };
    fragment.append(li);
  });
  row.parentElement.style.setProperty('--slots', links.length + 1);
  row.replaceChildren(fragment);
}
row.onwheel = event => {
  if (!event.ctrlKey && !event.shiftKey && !event.deltaX) row.scrollLeft += event.deltaY;
};
window.addEventListener('storage', event => {
  if (event.key === linksKey || event.key === null) render();
});
render();
