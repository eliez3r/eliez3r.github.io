(function () {
  var home = document.currentScript.parentElement;
  if (location.hash || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  try {
    if (sessionStorage.getItem('home-intro-seen')) return;
    sessionStorage.setItem('home-intro-seen', '1');
  } catch (error) {
    return;
  }

  // Set the starting height before the masthead is painted.
  home.classList.add('home--opening');
  var skipEvents = ['wheel', 'touchmove', 'keydown', 'click', 'pagehide'];
  function finish() {
    home.classList.remove('home--opening');
    skipEvents.forEach(function (type) { window.removeEventListener(type, finish); });
    home.removeEventListener('animationend', onAnimationEnd);
  }
  function onAnimationEnd(event) {
    if (event.animationName === 'home-masthead-settle') finish();
  }
  skipEvents.forEach(function (type) { window.addEventListener(type, finish, { passive: true }); });
  home.addEventListener('animationend', onAnimationEnd);
})();
