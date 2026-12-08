(function () {
  var loader = document.querySelector('.page-loader');
  var showTimer, cancelTimer, leaving = false;

  function clearLoader() {
    clearTimeout(showTimer);
    clearTimeout(cancelTimer);
    leaving = false;
    loader.hidden = true;
  }

  function pending(isLeaving) {
    clearLoader();
    leaving = isLeaving;
    showTimer = setTimeout(function () { loader.hidden = false; }, 220);
  }

  if (!('onpagereveal' in window)) document.documentElement.classList.add('motion-fallback');
  pending(false);
  document.addEventListener('DOMContentLoaded', function () {
    if (!leaving) clearLoader();
    document.querySelectorAll('.post-cover__art img, .home-post__image img').forEach(function (image) {
      if (image.complete) return;
      var frame = image.parentElement;
      frame.classList.add('is-loading-media');
      function ready() { frame.classList.remove('is-loading-media'); }
      image.addEventListener('load', ready, { once: true });
      image.addEventListener('error', ready, { once: true });
    });
    var menu = document.querySelector('.site-nav');
    if (!menu) return;
    menu.classList.add('is-ready');
    var previous = 0;
    function updateMenu() {
      var top = Math.max(0, window.scrollY);
      menu.classList.toggle('is-scrolled', top > 12);
      if (top < 60 || top < previous - 5 || top > previous + 5) {
        menu.classList.toggle('is-descending', top > 80 && top > previous);
        previous = top;
      }
    }
    updateMenu();
    window.addEventListener('scroll', updateMenu, { passive: true });
    window.addEventListener('pageshow', updateMenu);
  }, { once: true });

  function isPage(url) {
    return url.origin === location.origin && /(?:\/|\.html?)$/i.test(url.pathname);
  }
  if (window.navigation) {
    window.navigation.addEventListener('navigate', function (event) {
      if (event.defaultPrevented || event.destination.sameDocument || event.downloadRequest != null ||
          !isPage(new URL(event.destination.url))) return;
      pending(true);
      event.signal.addEventListener('abort', clearLoader, { once: true });
    });
    window.navigation.addEventListener('navigateerror', clearLoader);
  } else {
    window.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      var url = new URL(link.href);
      if (!isPage(url) || (url.pathname === location.pathname && url.search === location.search)) return;
      pending(true);
      // Browsers without Navigation API cannot signal every cancelled navigation.
      cancelTimer = setTimeout(clearLoader, 12000);
    });
  }
  window.addEventListener('keydown', function (event) { if (event.key === 'Escape') clearLoader(); });
  window.addEventListener('pagehide', clearLoader);
  window.addEventListener('pageshow', function (event) { if (event.persisted) clearLoader(); });
})();
