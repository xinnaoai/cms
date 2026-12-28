// 后台所有删除共用的确认弹窗（结构在 layouts/Admin.astro）：输入 delete 才能继续
const dialog = document.querySelector<HTMLDialogElement>('#delete-dialog')!;
const input = dialog.querySelector('input')!;
const submit = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!;
const confirmed = () => input.value.trim() === 'delete';
let pending: (() => void) | null = null;

export function confirmDelete(message: string, onConfirm: () => void) {
  pending = onConfirm;
  dialog.querySelector('[data-message]')!.textContent = message;
  input.value = '';
  submit.disabled = true;
  dialog.showModal();
}

input.addEventListener('input', () => (submit.disabled = !confirmed()));
dialog.querySelector('[data-cancel]')!.addEventListener('click', () => dialog.close());
dialog.querySelector('form')!.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!confirmed()) return;
  const run = pending;
  pending = null;
  dialog.close();
  run?.();
});
