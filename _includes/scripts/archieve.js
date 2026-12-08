(function () {
  const archive = document.querySelector('.layout--archive');
  const find = selector => archive.querySelector(selector);
  const buttons = Array.from(archive.querySelectorAll('[data-category]'));
  const menu = Array.from(document.querySelectorAll('.site-nav [data-nav-category]'));
  const picker = find('.archive-picker');
  const opener = find('.archive-picker-open');
  const input = picker.querySelector('input');
  const chip = find('.archive-chip');
  const reset = find('.archive-reset');
  const selection = find('.archive-selection');
  const results = find('.js-result');
  const seriesResult = find('.archive-series-list');
  const badges = new Map(Array.from(selection.querySelectorAll('[data-series-tag]'),
    image => [image.dataset.seriesTag, image]));
  const aliases = new Map(Object.entries({{ site.data.tag_aliases | jsonify }}));
  const canonical = tag => aliases.get(tag) || tag;
  const label = tag => badges.has(tag) ? badges.get(tag).dataset.seriesTitle : tag;
  const years = Array.from(results.querySelectorAll('section'), section => {
    const rows = Array.from(section.querySelectorAll('[data-tags]'), item => ({
      item,
      tags: new Set(item.dataset.tags.split(',').filter(Boolean).map(t => canonical(decodeURIComponent(t.replace(/\+/g, ' '))))),
      categories: item.dataset.categories.split(' '),
      positions: JSON.parse(item.dataset.seriesPositions || '{}')
    }));
    return {section, rows, list: section.querySelector('ul')};
  });
  const rows = years.flatMap(year => year.rows);
  const tags = new Set(rows.flatMap(row => Array.from(row.tags)));
  let category = '', tag = '', counts = new Map();

  function filterURL(nextCategory, nextTag) {
    const url = new URL(location.href);
    for (const [key, value] of [['category', nextCategory], ['tag', nextTag]]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    url.hash = '';
    return url;
  }

  function render() {
    const params = new URLSearchParams(location.search);
    const activeButton = buttons.find(b => b.dataset.category === params.get('category')) || buttons[0];
    category = activeButton.dataset.category;
    tag = canonical(params.get('tag')) || '';
    if (!tags.has(tag)) tag = '';
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === activeButton)));
    menu.forEach(link => {
      const key = link.dataset.navCategory;
      if (key === category) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
      link.href = filterURL(key, key ? tag : '');
    });

    const badge = badges.get(tag);
    const matches = [];
    counts = new Map();
    // Restore the original chronological order when leaving a series.
    if (!badge && !seriesResult.hidden) {
      years.forEach(year => year.rows.forEach(row => year.list.appendChild(row.item)));
    }
    years.forEach(year => {
      let visible = 0;
      year.rows.forEach(row => {
        const inCategory = !category || row.categories.includes(category);
        if (inCategory) row.tags.forEach(t => counts.set(t, (counts.get(t) || 0) + 1));
        row.item.hidden = !inCategory || Boolean(tag && !row.tags.has(tag));
        if (!row.item.hidden) { visible++; matches.push(row); }
      });
      year.section.hidden = !visible || Boolean(badge);
    });
    if (badge) {
      const list = seriesResult.querySelector('ol');
      matches.sort((a, b) => a.positions[tag] - b.positions[tag]);
      matches.forEach(row => list.appendChild(row.item));
    }
    results.hidden = Boolean(badge);
    seriesResult.hidden = !badge;
    badges.forEach(image => { image.hidden = image !== badge; });
    selection.className = 'archive-selection' + (badge ? ' archive-selection--series series-' + badge.dataset.seriesIcon : '');
    const scope = [category && activeButton.textContent, label(tag)].filter(Boolean).join(' / ');
    selection.querySelector('[role="status"]').textContent = (scope || '전체 글') + ' · ' + matches.length + '편';
    chip.hidden = !tag;
    chip.querySelector('span').textContent = label(tag);
    chip.setAttribute('aria-label', label(tag) + ' 해제');
    opener.textContent = tag ? '태그 변경' : '태그 찾기';
    reset.hidden = !tag && !category;
    find('.archive-empty').hidden = matches.length > 0 || !tag || !category;
  }

  function change(nextCategory, nextTag) {
    const url = filterURL(nextCategory, nextTag);
    if (url.href !== location.href) history.pushState(null, '', url);
    render();
    if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const list = seriesResult.hidden ? results : seriesResult;
      if (list.animate) list.animate([{opacity: .65}, {opacity: 1}], {duration: 160});
    }
  }

  function options(group, values) {
    const list = picker.querySelector('[data-options="' + group + '"]');
    list.replaceChildren();
    list.parentElement.hidden = !values.length;
    values.forEach(value => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.tag = value;
      button.setAttribute('aria-pressed', String(value === tag));
      const count = document.createElement('span');
      count.textContent = counts.get(value);
      button.append(label(value) + ' ', count);
      list.appendChild(document.createElement('li')).appendChild(button);
    });
  }

  function filterOptions() {
    const query = input.value.trim().toLowerCase();
    const available = Array.from(counts.keys()).filter(t =>
      label(t).toLowerCase().includes(query) || t.toLowerCase().includes(query));
    const topics = available.filter(t => !badges.has(t)).sort((a, b) => a.localeCompare(b, 'ko'));
    const recommended = query ? [] : topics.slice().sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 6);
    options('recommended', recommended);
    options('series', Array.from(badges.keys()).filter(t => available.includes(t)));
    options('topics', topics);
    find('.picker-empty').hidden = available.length > 0;
  }

  function positionPicker() {
    const rect = opener.getBoundingClientRect();
    picker.style.setProperty('--picker-left', Math.max(12, Math.min(rect.left, innerWidth - 452)) + 'px');
    picker.style.setProperty('--picker-top', Math.max(12, Math.min(rect.bottom + 6, innerHeight - 340)) + 'px');
  }
  opener.addEventListener('click', () => {
    input.value = '';
    filterOptions();
    positionPicker();
    picker.showModal();
    document.documentElement.classList.add('picker-open');
    input.focus();
  });
  window.addEventListener('resize', () => { if (picker.open) positionPicker(); });
  input.addEventListener('input', filterOptions);
  picker.addEventListener('click', event => {
    const button = event.target.closest('[data-tag]');
    if (button) { change(category, button.dataset.tag); picker.close(); }
    else if (event.target.closest('.picker-close')) picker.close();
    else if (event.target === picker) {
      const r = picker.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) picker.close();
    }
  });
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = Array.from(picker.querySelectorAll('input, button')).filter(el => el.getClientRects().length);
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  picker.addEventListener('close', () => {
    document.documentElement.classList.remove('picker-open');
    opener.focus({preventScroll: true});
  });
  buttons.forEach(b => b.addEventListener('click', () => change(b.dataset.category, tag)));
  menu.forEach(link => link.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    change(link.dataset.navCategory, link.dataset.navCategory ? tag : '');
    buttons.find(b => b.dataset.category === category).focus();
  }));
  function clearTag() { change(category, ''); opener.focus({preventScroll: true}); }
  chip.addEventListener('click', clearTag);
  find('[data-clear-tag]').addEventListener('click', clearTag);
  find('[data-all-categories]').addEventListener('click', () => { change('', tag); buttons[0].focus(); });
  reset.addEventListener('click', () => { change('', ''); buttons[0].focus(); });
  window.addEventListener('popstate', () => { if (picker.open) picker.close(); render(); });
  render();
  find('.archive-filters').hidden = false;
})();
