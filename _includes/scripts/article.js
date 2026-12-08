(function() {
  var mobileToc = document.querySelector('.mobile-toc');
  if (mobileToc) {
    var list = mobileToc.querySelector('ul');
    var body = document.querySelector('.layout--article .article__content');
    body.querySelectorAll(window.TEXT_VARIABLES.site.toc.selectors).forEach(function (heading) {
      if (!heading.id) return;
      var link = document.createElement('a');
      link.href = '#' + encodeURIComponent(heading.id);
      link.textContent = heading.textContent;
      list.appendChild(document.createElement('li')).appendChild(link);
    });
    mobileToc.hidden = !list.children.length;
    list.addEventListener('click', function (event) {
      if (event.target.closest('a')) mobileToc.open = false;
    });
  }
  var SOURCES = window.TEXT_VARIABLES.sources;
  window.Lazyload.js(SOURCES.jquery, function() {
    $(function() {
      var $this ,$scroll;
      var $articleContent = $('.js-article-content');
      var hasSidebar = $('.js-page-root').hasClass('layout--page--sidebar');
      var scroll = hasSidebar ? '.js-page-main' : 'html, body';
      $scroll = $(scroll);

      $articleContent.find('.highlight').each(function() {
        $this = $(this);
        $this.attr('data-lang', $this.find('code').attr('data-lang'));
      });
      $articleContent.find('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]').each(function() {
        $this = $(this);
        $this.append($('<a class="anchor d-print-none" aria-hidden="true"></a>').html('<i class="fas fa-anchor"></i>'));
      });
      $articleContent.on('click', '.anchor', function() {
        $scroll.scrollToAnchor('#' + $(this).parent().attr('id'), 400);
      });
    });
  });
})();
