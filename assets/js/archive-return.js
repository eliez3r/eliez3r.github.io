(function () {
  // Transfer list context only for an ordinary same-tab click. The entry retains it on reload.
  const key = 'blog-archive-navigation';
  function save(kind, visit) {
    try { sessionStorage.setItem(key, JSON.stringify({kind, visit})); } catch (_) { /* Storage is optional. */ }
  }
  function take(kind) {
    try {
      const pending = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      return pending && pending.kind === kind ? pending.visit : null;
    } catch (_) { return null; }
  }
  function sameTab(event, link) {
    return link && !event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey &&
      !event.shiftKey && !event.altKey && (!link.target || link.target === '_self');
  }
  const archive = document.querySelector('.layout--archive');
  if (archive) {
    archive.addEventListener('click', event => {
      const link = event.target.closest('li[data-tags] a[href]');
      if (!sameTab(event, link)) return;
      const category = archive.querySelector('[data-category][aria-pressed="true"]');
      const chip = archive.querySelector('.archive-chip:not([hidden]) span');
      const name = category && category.dataset.category ? category.textContent : (chip ? chip.textContent : '아카이브');
      save('post', {list: location.pathname + location.search, post: link.pathname, label: name + ' 목록으로',
        offset: link.getBoundingClientRect().top});
    });
    const visit = take('list');
    if (visit && visit.list === location.pathname + location.search) {
      const link = Array.from(archive.querySelectorAll('li[data-tags] a')).find(a => a.pathname === visit.post && a.getClientRects().length);
      if (link) requestAnimationFrame(() => {
        window.scrollBy({top: link.getBoundingClientRect().top - visit.offset, behavior: 'instant'});
        link.focus({preventScroll: true});
      });
    }
    return;
  }
  const back = document.querySelector('.article-return');
  if (!back) return;
  const archiveURL = new URL(back.dataset.archive, location.href);
  let visit = history.state && history.state.blogArchiveVisit;
  const incoming = take('post');
  if (incoming && incoming.post === location.pathname && document.referrer &&
      new URL(document.referrer).pathname === archiveURL.pathname && new URL(document.referrer).origin === location.origin) {
    visit = incoming;
  }
  if (!visit || visit.post !== location.pathname) return;
  const url = new URL(visit.list, location.href);
  if (url.origin !== location.origin || url.pathname !== archiveURL.pathname) return;
  history.replaceState(Object.assign({}, history.state, {blogArchiveVisit: visit}), '');
  const series = document.querySelector('.series-progress a');
  let link = back;
  if (series && series.href === url.href) {
    link = series;
  } else {
    back.href = url.href;
    back.textContent = visit.label;
    back.hidden = false;
  }
  link.addEventListener('click', event => { if (sameTab(event, link)) save('list', visit); });
})();
