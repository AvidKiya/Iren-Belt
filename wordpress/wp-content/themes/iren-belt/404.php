<?php
if (!defined('ABSPATH')) {
    exit;
}
get_header();
?>
<main id="iren-main" class="iren-main iren-inner-main"><div class="iren-container"><div class="iren-empty iren-404"><span>404</span><h1>صفحه پیدا نشد</h1><p>آدرس موردنظر وجود ندارد یا جابه‌جا شده است.</p><a class="iren-button" href="<?php echo esc_url(home_url('/')); ?>">بازگشت به خانه</a></div></div></main>
<?php get_footer();
