<?php
if (!defined('ABSPATH')) {
    exit;
}
get_header();
$iren_hero_title = iren_belt_theme_option('hero_title', 'کمربند ایرن');
$iren_hero_text = iren_belt_theme_option('hero_text', 'کیفیت چرم، طراحی اختصاصی و خرید آسان.');
$iren_hero_image = iren_belt_theme_option('hero_image', '');
$iren_categories = class_exists('WooCommerce') ? get_terms(array('taxonomy' => 'product_cat', 'hide_empty' => false, 'number' => 6)) : array();
?>
<main id="iren-main" class="iren-main">
    <section class="iren-hero"<?php echo $iren_hero_image ? ' style="background-image:linear-gradient(90deg,rgba(20,20,20,.96),rgba(20,20,20,.55)),url(' . esc_url($iren_hero_image) . ')"' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>
        <div class="iren-container iren-hero-grid">
            <div class="iren-hero-copy">
                <span class="iren-eyebrow">Iren Belt · کمربند ایرن</span>
                <h1><?php echo esc_html($iren_hero_title); ?></h1>
                <p><?php echo esc_html($iren_hero_text); ?></p>
                <div class="iren-hero-actions"><a class="iren-button" href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>">مشاهده فروشگاه</a><a class="iren-button iren-button-light" href="<?php echo esc_url(home_url('/colleague-request/')); ?>">درخواست همکاری عمده</a></div>
            </div>
            <div class="iren-hero-art"><img class="iren-hero-logo-image" src="<?php echo esc_url(get_stylesheet_directory_uri() . '/assets/images/iren-belt-logo-premium.png'); ?>" alt="کمربند ایرن"></div>
        </div>
    </section>

    <section class="iren-container iren-benefits" aria-label="مزیت‌های ایرن">
        <div><span>01</span><h2>کیفیت چرم</h2><p>انتخاب مواد اولیه و بررسی کیفیت قبل از ارسال.</p></div>
        <div><span>02</span><h2>خرید تکی و عمده</h2><p>قیمت مناسب برای مصرف شخصی و همکاری تجاری.</p></div>
        <div><span>03</span><h2>پشتیبانی ایرن</h2><p>هماهنگی سفارش و پاسخ‌گویی در مسیر خرید.</p></div>
    </section>

    <?php if (!is_wp_error($iren_categories) && !empty($iren_categories)) : ?>
    <section class="iren-container iren-section">
        <div class="iren-section-heading"><div><span class="iren-eyebrow">دسته‌بندی‌ها</span><h2>محصولات را پیدا کنید</h2></div><a href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>">همه محصولات ←</a></div>
        <div class="iren-category-grid">
            <?php foreach ($iren_categories as $iren_category) : $iren_term_link = get_term_link($iren_category); if (is_wp_error($iren_term_link)) { continue; } ?>
                <a class="iren-category-card" href="<?php echo esc_url($iren_term_link); ?>"><span><?php echo esc_html($iren_category->name); ?></span><small><?php echo esc_html($iren_category->count); ?> محصول</small></a>
            <?php endforeach; ?>
        </div>
    </section>
    <?php endif; ?>

    <section class="iren-container iren-section">
        <div class="iren-section-heading"><div><span class="iren-eyebrow">کلکسیون ایرن</span><h2>محصولات ویژه</h2></div><a href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>">مشاهده همه ←</a></div>
        <?php if (class_exists('WooCommerce')) : ?>
            <?php $iren_featured = wc_get_products(array('limit' => 8, 'status' => 'publish', 'return' => 'ids')); ?>
            <?php if ($iren_featured) : ?><div class="iren-products iren-featured-products"><?php echo do_shortcode('[products limit="8" columns="4" orderby="date" order="DESC"]'); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div><?php else : ?><div class="iren-empty">محصولات به‌زودی در فروشگاه ایرن اضافه می‌شوند.</div><?php endif; ?>
        <?php else : ?><div class="iren-empty">برای نمایش محصولات، افزونه WooCommerce را فعال کنید.</div><?php endif; ?>
    </section>

    <section class="iren-wholesale-banner">
        <div class="iren-container iren-wholesale-banner-inner"><div><span class="iren-eyebrow">برای کسب‌وکارها</span><h2>همکار ایرن شوید</h2><p>درخواست شما توسط مدیریت بررسی می‌شود؛ پس از تایید، قیمت عمده و سفارش عمده در حساب شما فعال می‌گردد.</p></div><a class="iren-button" href="<?php echo esc_url(home_url('/colleague-request/')); ?>">ارسال درخواست همکاری</a></div>
    </section>

    <section class="iren-container iren-section iren-about-preview">
        <div><span class="iren-eyebrow">درباره ایرن</span><h2>استایل تو، با امضای ایرن</h2></div>
        <div><p><?php echo esc_html(iren_belt_theme_option('footer_text', 'کمربند ایرن؛ همراه استایل و کسب‌وکار شما.')); ?></p><a class="iren-text-link" href="<?php echo esc_url(home_url('/about/')); ?>">بیشتر درباره ایرن ←</a></div>
    </section>
</main>
<?php get_footer(); ?>
