(function () {
  const article = document.querySelector('[itemprop="articleBody"]');
  const template = document.getElementById('article-code-toolbar');
  const labels = new Map(Object.entries({
    sh: 'Shell', shell: 'Shell', bash: 'Bash', console: '터미널 기록',
    text: '텍스트', plaintext: '텍스트', 'plain-text': '텍스트',
    c: 'C', cpp: 'C++', python: 'Python', php: 'PHP', java: 'Java',
    html: 'HTML', js: 'JavaScript', javascript: 'JavaScript',
    css: 'CSS', json: 'JSON', yaml: 'YAML', ruby: 'Ruby', nasm: 'NASM'
  }));

  function getLanguage(block, pre, code) {
    if (code && code.dataset.lang) return code.dataset.lang;
    for (const element of [block, pre, code]) {
      if (!element) continue;
      const languageClass = Array.from(element.classList).find(name => name.startsWith('language-'));
      if (languageClass) return languageClass.slice('language-'.length);
    }
    return 'text';
  }

  article.querySelectorAll('pre').forEach(pre => {
    if (pre.parentElement.closest('pre')) return;
    const code = pre.querySelector('code');
    let block = pre.closest('div.highlighter-rouge, figure.highlight') || pre;
    const language = getLanguage(block, pre, code);
    if (language === 'mermaid' || language === 'chart') return;

    if (block === pre) {
      block = document.createElement('div');
      pre.before(block);
      block.append(pre);
    }
    block.classList.add('article-code');
    const toolbar = template.content.firstElementChild.cloneNode(true);
    toolbar.querySelector('.article-code__language').textContent = labels.get(language) || language;
    block.prepend(toolbar);

    const wrap = toolbar.querySelector('[data-code-wrap]');
    wrap.addEventListener('click', () => {
      const wrapped = block.classList.toggle('article-code--wrapped');
      wrap.setAttribute('aria-pressed', String(wrapped));
    });

    const copy = toolbar.querySelector('[data-code-copy]');
    const status = copy.querySelector('[role="status"]');
    let resetStatus;
    copy.addEventListener('click', async () => {
      // Rouge puts the source and line numbers in separate cells when linenos is enabled.
      const source = pre.querySelector('td.code pre, td.rouge-code pre') || code || pre;
      clearTimeout(resetStatus);
      try {
        await navigator.clipboard.writeText(source.textContent);
        status.textContent = '복사됨';
        resetStatus = setTimeout(() => { status.textContent = '복사'; }, 2500);
      } catch {
        const field = document.createElement('textarea');
        field.className = 'article-code__manual-copy';
        field.readOnly = true;
        field.setAttribute('aria-label', '직접 복사할 코드 원문');
        field.value = source.textContent;
        toolbar.after(field);
        field.addEventListener('blur', () => {
          field.remove();
          status.textContent = '복사';
        }, { once: true });
        field.focus();
        field.select();
        status.textContent = '직접 복사';
      }
    });
  });
})();
