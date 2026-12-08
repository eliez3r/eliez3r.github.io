(function () {
  var article = document.querySelector('[itemprop="articleBody"]') || document.querySelector('.js-article-content');
  var headings = Array.from(article.querySelectorAll(window.TEXT_VARIABLES.site.toc.selectors)).filter(function (h) { return h.id; });
  if (!headings.length) return;

  var list = document.createElement('ul');
  list.className = 'toc toc--ellipsis';
  headings.forEach(function (heading) {
    var row = document.createElement('li');
    var link = document.createElement('a');
    link.textContent = heading.textContent;
    link.href = '#' + encodeURIComponent(heading.id);
    row.className = 'toc-' + heading.tagName.toLowerCase();
    row.appendChild(link);
    list.appendChild(row);
  });
  var mobile = document.querySelector('.mobile-toc');
  if (mobile) {
    var mobileList = list.cloneNode(true);
    mobileList.removeAttribute('class');
    mobile.querySelector('nav').appendChild(mobileList);
    mobile.hidden = false;
    mobile.addEventListener('click', function (event) {
      if (event.target.closest('a')) mobile.open = false;
    });
  }
  document.querySelector('.js-toc-root').appendChild(list);

  var scroller = document.querySelector('.layout--page--sidebar .js-page-main') || window;
  var desktop = window.matchMedia('(min-width: 1024px)');
  var positions = [], current = -1, frame = 0, dirty = true;
  function update() {
    frame = 0;
    if (!desktop.matches) return;
    var top = scroller === window ? window.scrollY : scroller.scrollTop;
    if (dirty) {
      var origin = scroller === window ? 0 : scroller.getBoundingClientRect().top;
      var padding = parseFloat(getComputedStyle(scroller === window ? document.documentElement : scroller).scrollPaddingTop) || 0;
      positions = headings.map(function (h) { return Math.floor(h.getBoundingClientRect().top + top - origin - padding); });
      dirty = false;
    }
    var next = 0;
    while (next + 1 < positions.length && positions[next + 1] <= top) next++;
    if (current === next) return;
    if (current !== -1) {
      list.children[current].classList.remove('active');
      list.children[current].firstChild.removeAttribute('aria-current');
    }
    list.children[next].classList.add('active');
    list.children[next].firstChild.setAttribute('aria-current', 'location');
    current = next;
  }
  function schedule() {
    if (desktop.matches && !frame) frame = requestAnimationFrame(update);
  }
  function measure() { dirty = true; schedule(); }
  if ('ResizeObserver' in window) {
    var observer = new ResizeObserver(measure);
    observer.observe(article);
    observer.observe(document.querySelector('.page__content'));
  }
  article.addEventListener('load', measure, true);
  if (document.fonts) document.fonts.ready.then(measure);
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);
  scroller.addEventListener('scroll', schedule, { passive: true });
  measure();
})();
