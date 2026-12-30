document.addEventListener('DOMContentLoaded', function () {
    var toggle = document.querySelector('.iren-menu-toggle');
    var header = document.querySelector('.iren-site-header');
    if (toggle && header) {
        toggle.addEventListener('click', function () {
            var open = header.classList.toggle('iren-menu-open');
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
    }
    var onScroll = function () {
        if (header) header.classList.toggle('iren-scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
});
