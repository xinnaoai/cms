import { confirmDelete } from './confirm-delete';

document.addEventListener('submit', (event) => {
  const form = event.target as HTMLFormElement;
  if (!form.dataset.confirm) return;
  event.preventDefault();
  confirmDelete(form.dataset.confirm, () => form.submit()); // submit() 不会再次触发本事件
});

// 编辑表单：图片没传完不能保存；有未保存内容时离开页面会提醒
const editForm = document.querySelector<HTMLFormElement>('form[data-guard]');
if (editForm) {
  let dirty = editForm.dataset.guard === 'dirty';
  editForm.addEventListener('input', () => (dirty = true));
  editForm.addEventListener('submit', (event) => {
    if (Number(editForm.dataset.uploading) > 0) {
      event.preventDefault();
      alert('图片还在上传，请稍等再保存。');
      return;
    }
    dirty = false;
  });
  window.addEventListener('beforeunload', (event) => {
    if (dirty) event.preventDefault();
  });
}
