// 图片库弹窗（结构在 components/MediaDialog.astro），图片选择框和编辑器共用
export interface PickedImage {
  key: string;
  url: string;
  small: string;
}
type Item = PickedImage & { title: string };

const dialog = document.querySelector<HTMLDialogElement>('#media-dialog')!;
const find = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
const search = find<HTMLFormElement>('[data-search]');
const grid = find('[data-grid]');
const state = find('[data-state]');
const more = find<HTMLButtonElement>('[data-more]');
const use = find<HTMLButtonElement>('[data-use]');
const template = dialog.querySelector('template')!;

const selected = new Map<string, PickedImage>();
let onPick: (images: PickedImage[]) => void = () => {};
let multiple = true;
let page = 1;
let request = 0;

function refresh() {
  for (const button of grid.querySelectorAll<HTMLElement>('button')) {
    button.setAttribute('aria-pressed', String(selected.has(button.dataset.key!)));
  }
  use.disabled = selected.size === 0;
  use.textContent = selected.size > 1 ? `使用选中的 ${selected.size} 张图片` : '使用选中的图片';
}

function addItem(item: Item) {
  const node = (template.content.cloneNode(true) as DocumentFragment).firstElementChild!;
  const button = node.querySelector('button')!;
  button.dataset.key = item.key;
  button.title = item.title;
  node.querySelector('img')!.src = item.small;
  node.querySelector('span')!.textContent = item.title;
  button.addEventListener('click', () => {
    if (!selected.delete(item.key)) {
      if (!multiple) selected.clear();
      selected.set(item.key, item);
    }
    refresh();
  });
  grid.appendChild(node);
}

async function load(target: number) {
  const current = ++request; // 只显示最后一次请求的结果
  page = target;
  if (page === 1) grid.replaceChildren();
  more.hidden = true;
  state.textContent = '正在加载…';
  const params = new URLSearchParams({ q: String(new FormData(search).get('q') ?? ''), page: String(page) });
  try {
    const response = await fetch(`/admin/api/media?${params}`);
    if (!response.ok) throw new Error();
    const result = (await response.json()) as { items: Item[]; more: boolean };
    if (current !== request) return;
    result.items.forEach(addItem);
    more.hidden = !result.more;
    state.textContent = grid.children.length === 0 ? '没有找到图片。' : '';
    refresh();
  } catch {
    if (current === request) state.textContent = '加载失败，请检查网络或重新登录后再试。';
  }
}

search.addEventListener('submit', (event) => {
  event.preventDefault();
  void load(1);
});
more.addEventListener('click', () => void load(page + 1));
find('[data-cancel]').addEventListener('click', () => dialog.close());
use.addEventListener('click', () => {
  dialog.close();
  onPick([...selected.values()]);
});

export function openMediaDialog(options: { multiple: boolean; onPick: (images: PickedImage[]) => void }) {
  ({ multiple, onPick } = options);
  selected.clear();
  search.reset();
  refresh();
  dialog.showModal();
  void load(1);
}
