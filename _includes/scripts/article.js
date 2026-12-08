(function () {
  var article = document.querySelector('.layout--article .article__content');
  article.querySelectorAll('figure.highlight').forEach(function (block) {
    var code = block.querySelector('code[data-lang]');
    if (code) block.dataset.lang = code.dataset.lang;
  });
  article.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]').forEach(function (heading) {
    var link = document.createElement('a');
    link.href = '#' + encodeURIComponent(heading.id);
    link.className = 'anchor d-print-none';
    link.setAttribute('aria-label', '이 제목으로 이동');
    link.innerHTML = '<i class="fas fa-anchor" aria-hidden="true"></i>';
    heading.appendChild(link);
  });
})();
