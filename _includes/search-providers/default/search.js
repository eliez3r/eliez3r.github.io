(function () {
  var dialog = document.querySelector('.post-search');
  var input = dialog.querySelector('input');
  var clear = dialog.querySelector('.post-search__clear');
  var close = dialog.querySelector('.post-search__close');
  var status = dialog.querySelector('[role="status"]');
  var results = dialog.querySelector('ul');
  var shortcuts = dialog.querySelector('.search-series');
  var seriesLinks = Array.from(shortcuts.querySelectorAll('a'));
  var browse = dialog.querySelector('.search-browse');
  var aliases = new Map(Object.entries({{ site.data.tag_aliases | jsonify }}));
  var opener, entries, selected, loading = false;

  function normalize(value) {
    return value.normalize('NFKC').toLowerCase().trim();
  }

  function select(index) {
    if (selected) selected.removeAttribute('aria-current');
    selected = results.children[index] && results.children[index].firstChild;
    if (selected) selected.setAttribute('aria-current', 'true');
  }

  function render() {
    var query = normalize(input.value);
    results.textContent = '';
    selected = null;
    clear.hidden = !input.value;
    shortcuts.hidden = Boolean(query);
    browse.hidden = true;
    if (!query || !entries) {
      status.textContent = query ? (loading ? '검색 목록을 불러오는 중입니다.' : '검색 목록을 불러올 수 없습니다. 다시 열어 주세요.') : '';
      return;
    }
    var compact = query.replace(/\s+/g, '');
    var words = query.split(/[\s·.,/]+/).filter(Boolean);
    var titles = [], topics = [];
    entries.forEach(function (entry) {
      var title = normalize(entry.title);
      var compactTitle = title.replace(/\s+/g, '');
      var rank = [title === query, title.startsWith(query), title.includes(query),
        compactTitle.startsWith(compact), compactTitle.includes(compact),
        words.length > 1 && words.every(word => title.includes(word))].indexOf(true);
      if (rank !== -1) {
        titles.push({entry: entry, rank: rank});
        return;
      }
      var tag = (entry.tags || []).find(function (t) { return t.toLowerCase().includes(query); });
      if (tag) topics.push({entry: entry, reason: '태그 · ' + (aliases.get(tag) || tag)});
      else if (entry.series && entry.series.toLowerCase().includes(query)) topics.push({entry: entry, reason: '시리즈 · ' + entry.series});
    });
    var fragment = document.createDocumentFragment();
    var exact = seriesLinks.find(function (link) {
      return [link.dataset.seriesTitle, link.dataset.seriesTag].some(function (name) { return name.toLowerCase() === query; });
    });
    if (exact) {
      var seriesLink = document.createElement('a');
      seriesLink.className = 'search-series-result';
      seriesLink.href = exact.href;
      seriesLink.textContent = exact.dataset.seriesTitle + ' 시리즈 ' + exact.dataset.count + '편 보기';
      fragment.appendChild(document.createElement('li')).appendChild(seriesLink);
    }
    titles.sort((a, b) => a.rank - b.rank).concat(topics).forEach(function (match) {
      var link = document.createElement('a');
      link.textContent = match.entry.title;
      link.href = match.entry.url;
      if (match.reason) {
        var reason = document.createElement('small');
        reason.textContent = match.reason;
        link.appendChild(reason);
      }
      fragment.appendChild(document.createElement('li')).appendChild(link);
    });
    results.appendChild(fragment);
    var count = titles.length + topics.length;
    browse.hidden = count > 0 || Boolean(exact);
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
    if (document.querySelector('dialog[open]') || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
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
    var controls = Array.from(dialog.querySelectorAll('button, input, a[href]')).filter(function (el) { return el.getClientRects().length; });
    var last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === close) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); close.focus();
    }
  });
})();
