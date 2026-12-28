// 列表拖动排序：<tbody data-sortable="products"> 里每行有 data-id 和一个 data-drag 手柄
const list = document.querySelector<HTMLElement>('[data-sortable]');
const state = document.querySelector<HTMLElement>('[data-sort-state]');

if (list) {
  const rows = () => [...list.querySelectorAll<HTMLElement>(':scope > [data-id]')];
  const order = () => rows().map((row) => Number(row.dataset.id));
  const show = (text: string) => state && (state.textContent = text);

  // 排队保存，连续调整时后一次总是最后写入
  let queue = Promise.resolve();
  const save = () => {
    show('正在保存顺序…');
    queue = queue.then(async () => {
      const response = await fetch('/admin/api/sort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ list: list.dataset.sortable, ids: order() }),
      }).catch(() => null);
      if (response?.ok) return void show('顺序已保存。');
      alert('顺序没有保存成功，请检查网络或重新登录后再试。');
      location.reload();
    });
  };

  // 只移动旁边的行，不动被拖的行：元素一旦移动，浏览器就不再把鼠标和焦点交给它
  const swap = (row: HTMLElement, up: boolean) => {
    const other = up ? row.previousElementSibling : row.nextElementSibling;
    if (other) list.insertBefore(other, up ? row.nextElementSibling : row);
    return other !== null;
  };
  const middle = (element: Element | null) => {
    const box = element?.getBoundingClientRect();
    return box && box.top + box.height / 2;
  };

  list.addEventListener('pointerdown', (event) => {
    const handle = (event.target as HTMLElement).closest<HTMLElement>('[data-drag]');
    const row = handle?.closest<HTMLElement>('[data-id]');
    if (!handle || !row || event.button !== 0) return;
    const before = String(order());
    let y = event.clientY;
    let frame = 0;
    const place = () => {
      while (y < (middle(row.previousElementSibling) ?? -Infinity) && swap(row, true));
      while (y > (middle(row.nextElementSibling) ?? Infinity) && swap(row, false));
    };
    const tick = () => {
      // 拖到屏幕边缘时自动滚动
      if (y < 60) window.scrollBy(0, -10);
      else if (y > window.innerHeight - 60) window.scrollBy(0, 10);
      place();
      frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      y = e.clientY;
      frame ||= requestAnimationFrame(tick);
    };
    const end = () => {
      if (frame) place();
      cancelAnimationFrame(frame);
      row.classList.remove('dragging');
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('lostpointercapture', end);
      if (String(order()) !== before) save();
    };
    handle.setPointerCapture(event.pointerId);
    row.classList.add('dragging');
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', end); // 松手、取消都会触发
  });

  list.addEventListener('keydown', (event) => {
    const row = (event.target as HTMLElement).closest('[data-drag]')?.closest<HTMLElement>('[data-id]');
    if (!row || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    if (swap(row, event.key === 'ArrowUp')) save();
  });
}
