import { confirmDelete } from './confirm-delete';
import { errorText, uploadImage } from './upload';

for (const root of document.querySelectorAll<HTMLElement>('[data-images]')) {
  const list = root.querySelector<HTMLElement>('[data-list]')!;
  const template = root.querySelector('template')!;
  const picker = root.querySelector<HTMLInputElement>('input[type=file]')!;
  const message = root.querySelector<HTMLElement>('[data-message]')!;
  const max = Number(root.dataset.max);
  const changed = () => root.dispatchEvent(new Event('input', { bubbles: true }));

  picker.addEventListener('change', async () => {
    const files = [...(picker.files ?? [])];
    picker.value = '';
    message.textContent = '正在上传…';
    const errors: string[] = [];
    for (const file of files) {
      if (max > 1 && list.children.length >= max) {
        errors.push(`最多 ${max} 张图片`);
        break;
      }
      try {
        const { key, url } = await uploadImage(file, picker.form);
        const item = (template.content.cloneNode(true) as DocumentFragment).firstElementChild!;
        item.querySelector('img')!.src = url;
        item.querySelector<HTMLInputElement>('[data-key]')!.value = key;
        if (max === 1) list.replaceChildren(item);
        else list.appendChild(item);
        changed();
      } catch (error) {
        errors.push(errorText(file, error));
      }
    }
    message.textContent = errors.join('；');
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
