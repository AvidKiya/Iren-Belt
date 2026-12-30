jQuery(function ($) {
    $('.iren-media-upload').on('click', function () {
        if (typeof wp === 'undefined' || !wp.media) {
            window.alert('کتابخانه رسانه وردپرس در دسترس نیست.');
            return;
        }
        var input = $(this).closest('.iren-media-field').find('.iren-media-url');
        var frame = wp.media({
            title: 'انتخاب تصویر ایرن',
            button: { text: 'استفاده از این تصویر' },
            multiple: false,
            library: { type: 'image' }
        });
        frame.on('select', function () {
            var attachment = frame.state().get('selection').first().toJSON();
            input.val(attachment.url).trigger('change');
        });
        frame.open();
    });
});
