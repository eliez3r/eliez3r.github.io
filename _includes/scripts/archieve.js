(function () {
  var archive = document.querySelector('.layout--archive');
  var controls = archive.querySelector('.archive-filters');
  var panel = controls.querySelector('details');
  var status = controls.querySelector('[role="status"]');
  var reset = controls.querySelector('.archive-reset');
  var buttons = Array.from(panel.querySelectorAll('[data-tag]'));
  var sections = archive.querySelectorAll('.js-result section');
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
    sections.forEach(function (section) {
      var visible = 0;
      section.querySelectorAll('[data-tags]').forEach(function (item) {
        var tags = item.dataset.tags.split(',').map(function (value) { return decodeURIComponent(value.replace(/\+/g, ' ')); });
        item.hidden = tag ? !tags.includes(tag) : Boolean(category && !item.dataset.categories.split(' ').includes(category));
        if (!item.hidden) visible++;
      });
      section.hidden = visible === 0;
      count += visible;
    });
    status.textContent = (tag || category || '전체 글') + ' · ' + count + '편';
    reset.hidden = !tag && !category;
  }

  function choose(tag) {
    var url = new URL(location.href);
    url.searchParams.delete('category');
    if (tag) url.searchParams.set('tag', tag);
    else url.searchParams.delete('tag');
    if (url.href !== location.href) history.pushState(null, '', url);
    render();
    if (mobile.matches) panel.open = false;
    if (!panel.open || !tag) panel.querySelector('summary').focus();
  }
  panel.addEventListener('click', function (event) {
    var button = event.target.closest('[data-tag]');
    if (button) choose(button.dataset.tag);
  });
  reset.addEventListener('click', function () { choose(null); });
  window.addEventListener('popstate', render);
  function adjustPanel() { panel.open = !mobile.matches; }
  mobile.addEventListener('change', adjustPanel);
  adjustPanel();
  render();
  controls.hidden = false;
})();
