import tinymce, { type Editor } from 'tinymce';
import 'tinymce/icons/default';
import 'tinymce/themes/silver';
import 'tinymce/models/dom';
import 'tinymce/skins/ui/oxide/skin.js';
import 'tinymce/skins/ui/oxide/content.js';
import 'tinymce/plugins/advlist';
import 'tinymce/plugins/autolink';
import 'tinymce/plugins/charmap';
import 'tinymce/plugins/code';
import 'tinymce/plugins/fullscreen';
import 'tinymce/plugins/image';
import 'tinymce/plugins/link';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/searchreplace';
import 'tinymce/plugins/table';
import 'tinymce/plugins/wordcount';
import 'tinymce-i18n/langs8/zh-CN.js';
import siteCss from '@/styles/site.css?inline';
import { openMediaDialog } from './media-dialog';
import { errorText, uploadImage } from './upload';

const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/avif';

const PLACE = 'editor-place';

/** 一次选多张图片上传并插入到光标处。 */
function pickImages(editor: Editor, form: HTMLFormElement | null) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = IMAGE_TYPES;
  picker.multiple = true;
  picker.addEventListener('change', async () => {
    for (const file of picker.files ?? []) {
      try {
        const { url } = await uploadImage(file, form);
        editor.insertContent(editor.dom.createHTML('img', { src: url, alt: '' }));
      } catch (error) {
        editor.notificationManager.open({ type: 'error', text: errorText(file, error) });
      }
    }
  });
  picker.click();
}

for (const source of document.querySelectorAll<HTMLTextAreaElement>('textarea[data-editor]')) {
  void tinymce.init({
    target: source,
    license_key: 'gpl',
    language: 'zh-CN',
    promotion: false,
    height: 640,
    plugins: 'advlist autolink charmap code fullscreen image link lists searchreplace table wordcount',
    menubar: 'edit insert format table',
    toolbar:
      'undo redo blocks fontsize | bold italic underline forecolor backcolor removeformat | alignleft aligncenter alignright bullist numlist outdent indent | link uploadimages medialibrary table searchreplace code fullscreen',
    toolbar_mode: 'wrap',
    block_formats: '正文=p; 大标题=h2; 小标题=h3; 四级标题=h4; 引用=blockquote; 代码=pre',
    font_size_formats: '12px 14px 16px 17px 18px 20px 24px 28px 32px',
    // 编辑区直接使用前台样式，所见即所得
    content_css: false,
    content_style: `${siteCss}\nbody { padding: 1rem; }`,
    body_class: 'rich site-rich',
    // 图片地址保持 /media/… 原样，不改成相对路径
    convert_urls: false,
    images_file_types: 'jpeg,jpg,png,webp,gif,avif',
    images_upload_handler: async (blob) => {
      const file = new File([blob.blob()], blob.filename(), { type: blob.blob().type });
      try {
        return (await uploadImage(file, source.form)).url;
      } catch (error) {
        throw { message: errorText(file, error), remove: true };
      }
    },
    image_advtab: false,
    table_default_attributes: {},
    table_default_styles: { width: '100%' },
    table_header_type: 'sectionCells',
    table_advtab: false,
    table_cell_advtab: true,
    table_row_advtab: false,
    setup: (editor) => {
      editor.ui.registry.addButton('uploadimages', {
        icon: 'image',
        tooltip: '上传图片',
        onAction: () => pickImages(editor, source.form),
      });
      editor.ui.registry.addButton('medialibrary', {
        icon: 'gallery',
        tooltip: '从图片库选择',
        onAction: () =>
          openMediaDialog({
            multiple: true,
            onPick: (images) => {
              for (const { url } of images) editor.insertContent(editor.dom.createHTML('img', { src: url, alt: '' }));
            },
          }),
      });
      // 光标在正文里时，Ctrl/⌘ + S 也能保存；保存后回到原来的位置接着写
      editor.addShortcut('meta+s', '保存', () => {
        sessionStorage.setItem(PLACE, JSON.stringify({ scroll: editor.getWin().scrollY, bookmark: editor.selection.getBookmark(2, true) }));
        source.form?.requestSubmit();
      });
      editor.on('init', () => {
        const place = sessionStorage.getItem(PLACE);
        sessionStorage.removeItem(PLACE);
        if (!place) return;
        const { scroll, bookmark } = JSON.parse(place);
        editor.focus();
        editor.selection.moveToBookmark(bookmark);
        editor.getWin().scrollTo(0, scroll);
      });
      // 同步到表单，并触发“有未保存内容”的提醒
      editor.on('input change undo redo', () => {
        editor.save();
        source.dispatchEvent(new Event('input', { bubbles: true }));
      });
    },
  });
}
