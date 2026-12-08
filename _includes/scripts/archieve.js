(function () {
  var archive = document.querySelector('.layout--archive');
  var controls = archive.querySelector('.archive-filters');
  var panel = controls.querySelector('details');
  var status = controls.querySelector('[role="status"]');
  var reset = controls.querySelector('.archive-reset');
  var buttons = Array.from(panel.querySelectorAll('[data-tag]'));
  var sections = archive.querySelectorAll('.js-result section');
  var selection = controls.querySelector('.archive-selection');
  var badges = Array.from(selection.querySelectorAll('[data-series-tag]'));
  var seriesResult = archive.querySelector('.archive-series-list');
  var seriesList = seriesResult.querySelector('ol');
  var years = Array.from(sections, function (section) {
    var rows = Array.from(section.querySelectorAll('[data-tags]'), function (item) {
      return {
        item: item,
        tags: item.dataset.tags.split(',').map(function (tag) { return decodeURIComponent(tag.replace(/\+/g, ' ')); }),
        categories: item.dataset.categories.split(' '),
        positions: JSON.parse(item.dataset.seriesPositions || '{}')
      };
    });
    return { section: section, list: section.querySelector('ul'), rows: rows };
  });
  var mobile = window.matchMedia('(max-width: 767px)');
  var categories = [{% for category in site.categories %}{{ category[0] | jsonify }}{% unless forloop.last %},{% endunless %}{% endfor %}];

  function render() {
    var params = new URLSearchParams(location.search);
    var tag = params.get('tag');
    var category = params.get('category');
    var selected = buttons.find(function (button) { return button.dataset.tag === tag; });
    if (!selected) tag = null;
    if (tag || !categories.includes(category)) category = null;
    var count = 0;
    buttons.forEach(function (button) { button.setAttribute('aria-pressed', String(button === selected)); });
    var badge = badges.find(function (image) { return image.dataset.seriesTag === tag; });
    var matches = [];
    badges.forEach(function (image) { image.hidden = image !== badge; });
    selection.className = 'archive-selection' + (badge ? ' archive-selection--series series-' + badge.dataset.seriesIcon : '');
    years.forEach(function (year) {
      var visible = 0;
      year.rows.forEach(function (row) {
        var item = row.item;
        if (!badge && !seriesResult.hidden) year.list.appendChild(item);
        item.hidden = tag ? !row.tags.includes(tag) : Boolean(category && !row.categories.includes(category));
        if (!item.hidden) {
          visible++;
          if (badge) matches.push(row);
        }
      });
      year.section.hidden = Boolean(badge) || visible === 0;
      count += visible;
    });
    if (badge) {
      matches.sort(function (a, b) { return a.positions[tag] - b.positions[tag]; });
      matches.forEach(function (row) { seriesList.appendChild(row.item); });
    }
    archive.querySelector('.js-result').hidden = Boolean(badge);
    seriesResult.hidden = !badge;
    status.textContent = (badge ? badge.dataset.seriesTitle : tag || category || '전체 글') + ' · ' + count + '편';
    reset.hidden = !tag && !category;
  }

  function choose(tag) {
    var url = new URL(location.href);
    url.searchParams.delete('category');
    if (tag) url.searchParams.set('tag', tag);
    else url.searchParams.delete('tag');
    if (url.href !== location.href) history.pushState(null, '', url);
    changeFilter();
    if (mobile.matches) panel.open = false;
    if (!panel.open || !tag) panel.querySelector('summary').focus();
  }
  function changeFilter() {
    render();
    var list = seriesResult.hidden ? archive.querySelector('.js-result') : seriesResult;
    if (list.animate && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      list.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
    }
  }
  panel.addEventListener('click', function (event) {
    var button = event.target.closest('[data-tag]');
    if (button) choose(button.dataset.tag);
  });
  reset.addEventListener('click', function () { choose(null); });
  window.addEventListener('popstate', changeFilter);
  function adjustPanel() { panel.open = !mobile.matches; }
  mobile.addEventListener('change', adjustPanel);
  adjustPanel();
  render();
  controls.hidden = false;
})();
