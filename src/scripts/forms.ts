import { confirmDelete } from './confirm-delete';

const url = new URL(location.href);
const justSaved = url.searchParams.get('done') === 'saved';
if (url.searchParams.has('done')) {
  // 提示只显示一次，刷新或返回时不再出现
  url.searchParams.delete('done');
  history.replaceState(history.state, '', url);
}

// 记住列表的筛选条件和页码，编辑页的「返回列表」回到原来的位置
const back = document.querySelector<HTMLAnchorElement>('a[data-back]');
if (back) back.search = sessionStorage.getItem(`list:${back.pathname}`) ?? '';
else sessionStorage.setItem(`list:${url.pathname}`, url.search);

document.addEventListener('submit', (event) => {
  const form = event.target as HTMLFormElement;
  if (!form.dataset.confirm) return;
  event.preventDefault();
  confirmDelete(form.dataset.confirm, () => form.submit()); // submit() 不会再次触发本事件
});

// 编辑表单：图片没传完不能保存；有未保存内容时离开页面会提醒；Ctrl/⌘ + S 保存
const editForm = document.querySelector<HTMLFormElement>('form[data-guard]');
if (editForm) {
  const state = editForm.querySelector<HTMLElement>('[data-save-state]');
  const show = (text: string) => state && (state.textContent = text);
  let dirty = editForm.dataset.guard === 'dirty';
  if (dirty) show('没有保存成功，请看页面顶部的提示');
  else if (justSaved) show('已保存');

  editForm.addEventListener('input', () => {
    dirty = true;
    show('有未保存的修改');
  });
  editForm.addEventListener('submit', (event) => {
    if (Number(editForm.dataset.uploading) > 0) {
      event.preventDefault();
      alert('图片还在上传，请稍等再试。');
      return;
    }
    if (event.submitter?.hasAttribute('formaction')) return; // 预览在新标签页打开，内容还没保存
    dirty = false;
    show('正在保存…');
    sessionStorage.setItem('saved-scroll', String(window.scrollY));
  });
  window.addEventListener('beforeunload', (event) => {
    if (dirty) event.preventDefault();
  });
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
    event.preventDefault();
    if (!document.querySelector('dialog[open]')) editForm.requestSubmit();
  });

  // 保存后停在原来的位置，不跳回页面顶部
  const scroll = sessionStorage.getItem('saved-scroll');
  sessionStorage.removeItem('saved-scroll');
  if (justSaved && scroll) window.scrollTo(0, Number(scroll));
}
