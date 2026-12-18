'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const labels = {
    ar: {
      title: 'فاحص ملفات الترجمة', intro: 'قارن ملفَّي JSON لاكتشاف المفاتيح الناقصة وأخطاء المتغيّرات قبل النشر.',
      privacy: 'معالجة محلية', language: 'English', sample: 'استعادة المثال', clear: 'مسح',
      source: 'الملف المرجعي', target: 'ملف الترجمة', open: 'فتح ملف', reverse: 'تبديل الملفين مع إبقاء رمز اللغة',
      placeholder: 'الصق محتوى JSON هنا أو اسحب ملفًا', plural: 'صيغ الجمع في i18next', locale: 'رمز لغة الترجمة',
      run: 'فحص الترجمة', save: 'تنزيل التقرير', saveTarget: 'تنزيل الترجمة', results: 'نتائج الفحص', query: 'ابحث عن مفتاح',
      variables: 'اختلاف المتغيّرات', missing: 'مفتاح ناقص', extra: 'مفتاح زائد', type: 'نوع مختلف', empty: 'قيمة فارغة',
      all: 'الكل', add: 'أضف', remove: 'احذف', emptyHelp: 'اكتب الترجمة بدلًا من ترك القيمة فارغة.',
      extraHelp: 'تحقّق من الاسم أو احذف المفتاح إذا لم تعد بحاجة إليه.',
      missingHelp: 'أضف هذا المفتاح إلى ملف الترجمة.', required: 'المتغيّرات المطلوبة',
      expected: 'النوع المطلوب', actual: 'النوع الحالي', line: 'السطر', more: 'عرض المزيد',
      clean: '✓ اجتازت الترجمة جميع الفحوص البنيوية.', noKeys: 'الملفان فارغان. أضف مفاتيح لبدء المقارنة.',
      noMatch: 'لم نجد نتائج تطابق البحث والتصفية.', stale: 'اضغط على «فحص الترجمة» لتحديث النتائج.',
      initial: 'أضف الملفين لبدء الفحص.', pass: 'اجتاز الفحص', issues: 'المشكلات',
      fixed: 'جرّب المثال المصحّح', hint: 'اختر رقم السطر للانتقال إليه في الترجمة. عند غياب المفتاح نعرض أقرب قسم موجود.',
      overwrite: 'هل تريد استبدال المحتوى الذي أدخلته؟', syntax: 'صيغة JSON غير صالحة. راجع الأقواس والفواصل وعلامات الاقتباس.',
      encoding: 'احفظ الملف بترميز UTF-8.', read: 'تعذّرت قراءة الملف.', size: 'يتجاوز الملف الحد المسموح به وهو مليونا وحدة UTF-16.',
      root: 'يجب أن يبدأ الملف بكائن JSON محاط بقوسين { }.', duplicate: 'مفتاح مكرّر',
      complexity: 'تجاوز الملف حدود عدد المفاتيح أو طول المسارات أو عمق التداخل.',
      invalid: 'تعذّر إتمام الفحص.', requiredInput: 'أضف محتوى JSON أولًا.',
      invalidLocale: 'أدخل رمز لغة صالحًا ومدعومًا مثل ar أو fr أو en-US.', modified: 'معدّل',
      forms: 'صيغ الجمع المطلوبة', loading: 'جارٍ قراءة الملف…'
    },
    en: {
      title: 'Translation checker', intro: 'Compare two JSON files to catch missing keys and broken placeholders before release.',
      privacy: 'Runs locally', language: 'العربية', sample: 'Restore example', clear: 'Clear',
      source: 'Source', target: 'Translation', open: 'Open file', reverse: 'Swap files and keep the locale',
      placeholder: 'Paste JSON here or drop a file', plural: 'i18next plurals', locale: 'Target locale',
      run: 'Check translation', save: 'Save report', saveTarget: 'Save translation', results: 'Results', query: 'Search keys',
      variables: 'Placeholders', missing: 'Missing key', extra: 'Extra key', type: 'Type mismatch', empty: 'Empty value',
      all: 'All', add: 'Add', remove: 'Remove', emptyHelp: 'Fill in the blank translation.',
      extraHelp: 'Check the spelling or remove the key if obsolete.', missingHelp: 'Add this key to the translation.',
      required: 'Required placeholders', expected: 'Expected', actual: 'Found', line: 'Line', more: 'Show more',
      clean: '✓ All structural checks passed.', noKeys: 'Both objects are empty. Add keys to compare.',
      noMatch: 'No results match these filters.', stale: 'Run the check again to refresh these results.',
      initial: 'Add both catalogs to begin.', pass: 'Passed', issues: 'Issues',
      fixed: 'Try the corrected example', hint: 'Select a line to jump to the translation. Missing keys point to the nearest existing parent.',
      overwrite: 'Replace your input?', syntax: 'Invalid JSON. Check quotes, braces and commas.',
      encoding: 'Save the file as UTF-8.', read: 'Could not read file.', size: 'File exceeds two million UTF-16 units.',
      root: 'The root must be a JSON object { }.', duplicate: 'Duplicate key',
      complexity: 'Too many nodes, long paths or deeply nested data.', invalid: 'Unable to complete this check.',
      requiredInput: 'Add JSON content first.', invalidLocale: 'Enter a supported language tag such as ar, fr or en-US.',
      modified: 'Edited', forms: 'Required plural forms', loading: 'Reading file…'
    }
  };
  let lang = 'ar', result = null, error = null, filter = 'all', limit = 50;
  const sides = ['source', 'target'];
  const names = {}, pending = {}, edited = new Set();
  const t = key => labels[lang][key];
  const isolate = str => '\u2066' + str + '\u2069';
  function element(tag, value, cls) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  function name(side) {
    $(side+'Name').textContent = edited.has(side) ? t('modified') : names[side] || 'JSON';
  }
  function localize() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = 'LisanKit · ' + t('title');
    for (const node of document.querySelectorAll('[data-t]')) node.textContent = t(node.dataset.t);
    for (const side of sides) {
      name(side);
      $(side).placeholder = t('placeholder');
      $(side+'Open').setAttribute('aria-label', t('open') + ' · ' + t(side));
    }
    $('reverse').title = t('reverse');
    $('reverse').setAttribute('aria-label', t('reverse'));
    $('query').placeholder = t('query');
    $('query').setAttribute('aria-label', t('query'));
    render();
  }
  const lineCounts = {};
  function drawGutter(side) {
    const top = $(side).scrollTop;
    const first = Math.floor(top / 24);
    const count = Math.min(18, lineCounts[side] - first);
    const gutter = $(side+'Lines');
    gutter.textContent = Array.from({length:count}, (_,i) => first+i+1).join('\n') + '\n ';
    gutter.scrollTop = top % 24;
  }
  function lines(side) {
    const text = $(side).value;
    let count = 1;
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') count++;
    lineCounts[side] = count;
    drawGutter(side);
  }
  function setFile(side, value, filename) {
    delete pending[side];
    $(side).value = value;
    $(side).scrollTop = $(side).scrollLeft = 0;
    names[side] = filename;
    edited.delete(side);
    name(side);
    lines(side);
  }
  function jump(side, n) {
    const area = $(side);
    area.focus();
    if (!n) return;
    const text = area.value;
    let start = 0;
    for (let i=1; i<n; i++) start = text.indexOf('\n', start) + 1;
    const end = text.indexOf('\n', start);
    area.setSelectionRange(start, end < 0 ? text.length : end);
    area.scrollTop = Math.max(0, (n - 3) * 24);
    area.scrollLeft = 0;
  }
  function detail(item) {
    const pieces = [];
    if (item.code === 'variables') {
      if (item.missing.length) pieces.push(t('add') + ' ' + isolate(item.missing.join(', ')));
      if (item.unexpected.length) pieces.push(t('remove') + ' ' + isolate(item.unexpected.join(', ')));
    } else if (item.code === 'type') {
      pieces.push(t('expected') + ' ' + isolate(item.expected), t('actual') + ' ' + isolate(item.actual));
    } else {
      pieces.push(t(item.code+'Help'));
      if (item.required?.length) pieces.push(t('required') + ' ' + isolate(item.required.join(', ')));
    }
    return pieces.join(' · ');
  }
  function renderList() {
    const query = $('query').value.toLowerCase().trim();
    const items = result.issues.filter(i => (filter === 'all' || i.code === filter) && i.path.toLowerCase().includes(query));
    const rows = document.createDocumentFragment();
    for (const item of items.slice(0, limit)) {
      const row = element('div', undefined, 'issue');
      const path = element('code', item.path);
      path.dir = 'ltr';
      const go = element('button', t('line') + ' ' + item.targetLine);
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS(icon.namespaceURI, 'use');
      use.setAttribute('href','#arrow');
      icon.setAttribute('class','i');
      icon.append(use);
      go.append(icon);
      go.onclick = () => jump('target', item.targetLine);
      row.append(element('strong', t(item.code), item.code), path, element('p', detail(item)), go);
      rows.append(row);
    }
    $('list').replaceChildren(rows);
    $('more').hidden = items.length <= limit;
    $('notice').textContent = t('noMatch');
    $('notice').hidden = items.length > 0;
  }
  function render() {
    const loading = Object.keys(pending).length > 0;
    $('run').disabled = loading;
    $('save').hidden = !result;
    $('saveTarget').hidden = !result;
    $('report').hidden = !result?.issues.length;
    $('summary').textContent = '';
    $('alert').hidden = !error;
    $('notice').className = '';
    $('notice').hidden = false;
    $('fixed').hidden = !(result?.locale === 'ar' && $('source').value === sampleData.en && $('target').value === sampleData.ar);
    $('hint').textContent = result?.issues.length ? t('hint') : '';
    if (result?.categories) {
      $('hint').textContent += ' ' + t('forms') + ' ' + isolate(result.categories.join(', '));
    }
    if (error) {
      const msg = error.code === 'locale' ? t('invalidLocale') : t(error.code) || t('invalid');
      $('alert').textContent = [t(error.side), error.line && t('line')+' '+error.line,
        msg, error.path && isolate(error.path)].filter(Boolean).join(' · ');
    } else $('alert').textContent = '';
    if (!result) {
      $('list').replaceChildren();
      $('notice').textContent = t(loading ? 'loading' : $('source').value && $('target').value ? 'stale' : 'initial');
      return;
    }
    $('summary').textContent = t('pass') + ' ' + isolate(result.passed + '/' + result.total) + '  ·  ' + t('issues') + ' ' + result.issues.length;
    if (!result.issues.length) {
      $('notice').className = result.total ? 'clean' : '';
      $('notice').textContent = t(result.total ? 'clean' : 'noKeys');
      $('list').replaceChildren();
      return;
    }
    $('chips').replaceChildren();
    for (const [key,count] of Object.entries({ all: result.issues.length, ...result.counts })) {
      if (!count) continue;
      const chip = element('button', t(key));
      chip.append(element('small', count));
      chip.setAttribute('aria-pressed', String(key === filter));
      chip.onclick = () => {
        filter = key;
        limit = 50;
        for (const btn of $('chips').children) btn.setAttribute('aria-pressed', String(chip === btn));
        renderList();
      };
      $('chips').append(chip);
    }
    renderList();
  }
  function invalidate(problem = null) {
    error = problem;
    result = null;
    render();
  }
  function run() {
    if ($('run').disabled) return;
    filter = 'all';
    limit = 50;
    $('query').value = '';
    error = null;
    for (const side of sides) {
      if (!$(side).value.trim()) {
        invalidate({side, code:'requiredInput'});
        jump(side);
        return;
      }
    }
    try {
      result = LisanKit.check($('source').value, $('target').value,
        $('plural').checked ? { locale: $('locale').value.trim() } : {});
      render();
    } catch (e) {
      invalidate(e);
      if (e.code === 'locale') $('locale').focus();
      else if (sides.includes(e.side)) jump(e.side, e.line);
    }
  }
  function demo(fixed = false) {
    if (edited.size && !confirm(t('overwrite'))) return;
    setFile('source', sampleData.en, 'en.json');
    setFile('target', sampleData[fixed ? 'ar.fixed' : 'ar'], fixed ? 'ar.fixed.json' : 'ar.json');
    $('plural').checked = true;
    $('locale').disabled = false;
    $('locale').value = 'ar';
    render();
    run();
  }
  async function open(side, file) {
    if (!file || (edited.has(side) && !confirm(t('overwrite')))) return;
    const ticket = pending[side] = Symbol();
    invalidate();
    try {
      if (file.size > LisanKit.MAX_CHARS * 3 + 3) throw new LisanKit.InputError('size', side);
      const bytes = await file.arrayBuffer();
      if (pending[side] !== ticket) return;
      const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
      if (text.length > LisanKit.MAX_CHARS) throw new LisanKit.InputError('size', side);
      setFile(side, text, file.name);
      invalidate();
    } catch (e) {
      if (pending[side] !== ticket) return;
      delete pending[side];
      invalidate({side, code: e instanceof LisanKit.InputError ? e.code : e instanceof TypeError ? 'encoding' : 'read'});
    }
  }
  for (const side of sides) {
    const input = $(side+'File'), panel = $(side+'Panel');
    $(side+'Open').onclick = () => input.click();
    input.onchange = () => { open(side, input.files[0]); input.value = ''; };
    panel.ondragover = event => { event.preventDefault(); panel.classList.add('drag'); };
    panel.ondragleave = () => panel.classList.remove('drag');
    panel.ondrop = event => {
      event.preventDefault();
      panel.classList.remove('drag');
      open(side, event.dataTransfer.files[0]);
    };
    $(side).onscroll = () => drawGutter(side);
    $(side).oninput = () => {
      delete pending[side];
      edited.add(side);
      name(side);
      lines(side);
      invalidate();
    };
  }
  $('reverse').onclick = () => {
    const [text, filename] = [$('source').value, names.source];
    const dirty = sides.map(s => edited.has(s));
    setFile('source', $('target').value, names.target);
    setFile('target', text, filename);
    sides.forEach((s, i) => { if (dirty[1-i]) edited.add(s); name(s); });
    invalidate();
  };
  $('clearAll').onclick = () => {
    if (edited.size && !confirm(t('overwrite'))) return;
    for (const side of sides) setFile(side, '', '');
    invalidate();
    $('source').focus();
  };
  $('language').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; localize(); };
  $('plural').onchange = () => { $('locale').disabled = !$('plural').checked; invalidate(); };
  $('locale').oninput = () => invalidate();
  $('query').oninput = () => { limit = 50; if (result) renderList(); };
  $('more').onclick = () => { limit += 50; renderList(); };
  $('sample').onclick = () => demo();
  $('fixed').onclick = () => demo(true);
  $('run').onclick = run;
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); run(); }
  });
  function download(filename, text) {
    const url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
    const link = element('a');
    link.download = filename;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  $('save').onclick = () => result && download('lisankit-report.json', JSON.stringify(result, null, 2));
  $('saveTarget').onclick = () => result && download('translation.json', $('target').value);
  localize();
  demo();
})();
