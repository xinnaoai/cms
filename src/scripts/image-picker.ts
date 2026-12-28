import { confirmDelete } from './confirm-delete';
import { acceptImages } from './drop-images';
import { openMediaDialog } from './media-dialog';
import { errorText, uploadImage } from './upload';

for (const root of document.querySelectorAll<HTMLElement>('[data-images]')) {
  const list = root.querySelector<HTMLElement>('[data-list]')!;
  const template = root.querySelector('template')!;
  const message = root.querySelector<HTMLElement>('[data-message]')!;
  const form = root.closest('form');
  const max = Number(root.dataset.max);
  const changed = () => root.dispatchEvent(new Event('input', { bubbles: true }));
  const isFull = () => max > 1 && list.children.length >= max;

  const add = (key: string, url: string) => {
    const item = (template.content.cloneNode(true) as DocumentFragment).firstElementChild!;
    item.querySelector('img')!.src = url;
    item.querySelector<HTMLInputElement>('[data-key]')!.value = key;
    if (max === 1) list.replaceChildren(item);
    else list.appendChild(item);
    changed();
  };

  acceptImages(root, async (files) => {
    message.textContent = '正在上传…';
    const errors: string[] = [];
    for (const file of max === 1 ? files.slice(0, 1) : files) {
      if (isFull()) {
        errors.push(`最多 ${max} 张图片`);
        break;
      }
      try {
        const { key, url } = await uploadImage(file, form);
        add(key, url);
      } catch (error) {
        errors.push(errorText(file, error));
      }
    }
    message.textContent = errors.join('；');
  });

  root.querySelector('[data-library]')!.addEventListener('click', () => {
    openMediaDialog({
      multiple: max > 1,
      onPick: (images) => {
        message.textContent = '';
        for (const { key, small } of images) {
          const exists = [...list.querySelectorAll<HTMLInputElement>('[data-key]')].some((input) => input.value === key);
          if (exists) continue;
          if (isFull()) {
            message.textContent = `最多 ${max} 张图片`;
            break;
          }
          add(key, small);
        }
      },
    });
  });

  list.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
    const item = button?.closest('li');
    if (!button || !item) return;
    if (button.dataset.action === 'remove') {
      confirmDelete('确定移除这张图片？保存后生效。', () => {
        item.remove();
        changed();
      });
    } else if (item.previousElementSibling) {
      list.insertBefore(item, item.previousElementSibling);
      changed();
    }
  });
}
