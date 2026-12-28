// 三种方式添加图片：点击选择、把文件拖进来、粘贴截图
type Handler = (files: File[]) => void;

const areas = new Map<HTMLElement, Handler>();
const imagesIn = (data: DataTransfer | null) => [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));
const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

/** root 里要有一个 input[type=file]。 */
export function acceptImages(root: HTMLElement, onFiles: Handler) {
  areas.set(root, onFiles);
  const picker = root.querySelector<HTMLInputElement>('input[type=file]')!;
  picker.addEventListener('change', () => {
    const files = [...(picker.files ?? [])];
    picker.value = '';
    if (files.length > 0) onFiles(files);
  });
}

const areaAt = (target: EventTarget | null) => [...areas.keys()].find((root) => target instanceof Node && root.contains(target));
const highlight = (active?: HTMLElement) => areas.forEach((_, root) => root.toggleAttribute('data-dropping', root === active));

// 拖到区域外松手时也要拦住，否则浏览器会打开这张图片，没保存的内容就丢了
document.addEventListener('dragover', (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  const area = areaAt(event.target);
  event.dataTransfer!.dropEffect = area ? 'copy' : 'none';
  highlight(area);
});
document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) highlight();
});
document.addEventListener('drop', (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  highlight();
  const area = areaAt(event.target);
  const files = imagesIn(event.dataTransfer);
  if (area && files.length > 0) areas.get(area)!(files);
});

// 页面上有多个图片框时，粘贴到鼠标所在的那个
document.addEventListener('paste', (event) => {
  const files = imagesIn(event.clipboardData);
  if (files.length === 0 || document.querySelector('dialog[open]')) return;
  const typing = event.target instanceof HTMLElement && event.target.matches('input, textarea');
  if (typing && event.clipboardData!.types.includes('text/plain')) return; // 从 Word、Excel 复制的文字也会带图片
  const area = areas.size === 1 ? [...areas.keys()][0] : [...areas.keys()].find((root) => root.matches(':hover'));
  if (!area) return;
  event.preventDefault();
  areas.get(area)!(files);
});
