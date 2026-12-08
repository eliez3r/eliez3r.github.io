(function () {
  var dialog = document.querySelector('.post-search');
  var input = dialog.querySelector('input');
  var clear = dialog.querySelector('.post-search__clear');
  var close = dialog.querySelector('.post-search__close');
  var status = dialog.querySelector('[role="status"]');
  var results = dialog.querySelector('ul');
  var opener, entries, selected, loading = false;

  function select(index) {
    if (selected) selected.removeAttribute('aria-current');
    selected = results.children[index] && results.children[index].firstChild;
    if (selected) selected.setAttribute('aria-current', 'true');
  }

  function render() {
    var query = input.value.trim().toLowerCase();
    results.textContent = '';
    selected = null;
    clear.hidden = !input.value;
    if (!query || !entries) {
      status.textContent = query ? (loading ? '검색 목록을 불러오는 중입니다.' : '검색 목록을 불러올 수 없습니다. 다시 열어 주세요.') : '';
      return;
    }
    var titles = [], topics = [];
    entries.forEach(function (entry) {
      if (entry.title.toLowerCase().includes(query)) titles.push(entry);
      else if ((entry.tags || []).concat(entry.series || []).some(function (label) {
        return label.toLowerCase().includes(query);
      })) topics.push(entry);
    });
    var fragment = document.createDocumentFragment();
    titles.concat(topics).forEach(function (entry) {
      var link = document.createElement('a');
      link.textContent = entry.title;
      link.href = entry.url;
      fragment.appendChild(document.createElement('li')).appendChild(link);
    });
    results.appendChild(fragment);
    var count = results.children.length;
    status.textContent = count ? '검색 결과 ' + count + '편' : '검색 결과가 없습니다.';
    select(0);
  }

  function loadIndex() {
    if (entries || loading) return;
    loading = true;
    var script = document.createElement('script');
    script.src = dialog.dataset.index;
    script.onload = function () {
      entries = [].concat.apply([], Object.values(window.TEXT_SEARCH_DATA));
      loading = false;
      render();
    };
    script.onerror = function () { loading = false; render(); };
    document.head.appendChild(script);
  }

  function open(trigger) {
    opener = trigger;
    dialog.showModal();
    document.documentElement.classList.add('search-open');
    input.focus();
    loadIndex();
  }

  document.querySelectorAll('.js-search-toggle').forEach(function (button) {
    button.addEventListener('click', function () { open(button); });
  });
  document.addEventListener('keydown', function (event) {
    if (dialog.open || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (!['/', 's'].includes(event.key) || event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    var trigger = Array.from(document.querySelectorAll('.js-search-toggle')).find(function (button) { return button.offsetWidth > 0; });
    if (trigger) { event.preventDefault(); open(trigger); }
  });
  close.addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', function () {
    document.documentElement.classList.remove('search-open');
    input.value = '';
    render();
    if (opener) opener.focus({ preventScroll: true });
  });
  clear.addEventListener('click', function () { input.value = ''; render(); input.focus(); });
  input.addEventListener('input', render);
  input.addEventListener('keydown', function (event) {
    if (event.isComposing || event.keyCode === 229 || !selected) return;
    if (event.key === 'Enter') {
      event.preventDefault(); selected.click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      var count = results.children.length;
      var index = Array.prototype.indexOf.call(results.children, selected.parentElement);
      select((index + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
      selected.scrollIntoView({ block: 'nearest' });
    }
  });
  dialog.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      dialog.close();
      return;
    }
    if (event.key !== 'Tab') return;
    var last = results.lastElementChild ? results.lastElementChild.firstChild : (clear.hidden ? input : clear);
    if (event.shiftKey && document.activeElement === close) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); close.focus();
    }
  });
})();
