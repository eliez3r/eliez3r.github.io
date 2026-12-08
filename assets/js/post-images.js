(function () {
  const viewer = document.querySelector('.post-image-viewer');
  if (!viewer || !viewer.showModal || !window.ResizeObserver) return;

  const stage = viewer.querySelector('.post-image-stage');
  const full = stage.querySelector('img');
  const caption = viewer.querySelector('.post-image-caption');
  const fit = viewer.querySelector('[data-image-fit]');
  const zoomButton = document.getElementById('post-image-zoom').content.firstElementChild;
  let opener;

  function setFit(fitted) {
    stage.classList.toggle('is-fitted', fitted);
    fit.textContent = fitted ? '원본 크기로 보기' : '화면에 맞추기';
    stage.scrollTo(0, 0);
  }

  function openImage(image, button) {
    opener = button;
    full.src = image.currentSrc || image.src;
    full.alt = image.alt;
    const legend = image.closest('figure')?.querySelector('figcaption');
    caption.textContent = legend ? legend.textContent.trim() : image.alt;
    caption.hidden = !caption.textContent;
    setFit(false);
    viewer.showModal();
    stage.scrollTo(0, 0);
  }

  fit.addEventListener('click', () => setFit(!stage.classList.contains('is-fitted')));
  viewer.querySelector('[data-image-close]').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
  });
  viewer.addEventListener('close', () => {
    full.removeAttribute('src');
    opener?.focus({preventScroll: true});
  });

  function update(image) {
    const button = image.closest('.post-image-frame').querySelector(':scope > .post-image-zoom');
    button.hidden = !image.complete || image.naturalWidth <= image.clientWidth + 1;
    image.classList.toggle('can-zoom', !button.hidden);
  }
  const observer = new ResizeObserver(entries => entries.forEach(entry => update(entry.target)));

  document.querySelectorAll('.post-body img:not(.emoji):not(.circle)').forEach(image => {
    if (image.closest('a, button, pre, code, .lightbox-ignore')) return;
    const media = image.closest('picture') || image;
    let frame = media.parentElement;
    if (!frame.matches('figure.post-figure') || frame.querySelectorAll('img').length !== 1) {
      frame = document.createElement('span');
      media.before(frame);
      frame.appendChild(media);
    }
    frame.classList.add('post-image-frame');
    const button = zoomButton.cloneNode(true);
    if (image.alt) button.setAttribute('aria-label', image.alt + ' 확대');
    frame.insertBefore(button, frame.querySelector(':scope > figcaption'));
    button.addEventListener('click', () => openImage(image, button));
    image.addEventListener('click', () => { if (!button.hidden) openImage(image, button); });
    image.addEventListener('load', () => update(image));
    image.addEventListener('error', () => update(image));
    observer.observe(image);
    update(image);
  });
})();
