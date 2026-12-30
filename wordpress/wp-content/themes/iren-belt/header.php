<?php
if (!defined('ABSPATH')) {
    exit;
}
$iren_site_name = iren_belt_theme_option('site_name', get_bloginfo('name'));
$iren_tagline = iren_belt_theme_option('site_tagline', 'کمربند ایرن');
$iren_announcement = iren_belt_theme_option('announcement', 'ارسال سفارش‌ها از تهران و شهرستان');
$iren_phone = iren_belt_theme_option('phone', '');
$iren_menu = wp_nav_menu(array('theme_location' => 'primary', 'container' => false, 'menu_class' => 'iren-nav-list', 'echo' => false, 'fallback_cb' => false));
$iren_cart_count = function_exists('WC') && WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="iren-skip-link" href="#iren-main">پرش به محتوای اصلی</a>
<header class="iren-site-header">
    <div class="iren-topbar">
        <div class="iren-container iren-topbar-inner">
            <span><?php echo esc_html($iren_announcement); ?></span>
            <div class="iren-topbar-links">
                <?php if ($iren_phone) : ?><a href="tel:<?php echo esc_attr(preg_replace('/[^0-9+]/', '', $iren_phone)); ?>"><?php echo esc_html($iren_phone); ?></a><?php endif; ?>
                <a href="<?php echo esc_url(home_url('/colleague-request/')); ?>">درخواست همکاری</a>
            </div>
        </div>
    </div>
    <div class="iren-container iren-header-main">
        <button class="iren-menu-toggle" type="button" aria-label="باز کردن منو" aria-controls="iren-primary-nav">☰</button>
        <a class="iren-brand" href="<?php echo esc_url(home_url('/')); ?>" aria-label="<?php echo esc_attr($iren_site_name); ?>">
            <img src="<?php echo esc_url(iren_belt_theme_logo()); ?>" alt="<?php echo esc_attr($iren_tagline); ?>">
            <span><?php echo esc_html($iren_tagline); ?></span>
        </a>
        <?php if ($iren_menu) : ?>
            <nav id="iren-primary-nav" class="iren-primary-nav" aria-label="منوی اصلی"><?php echo $iren_menu; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></nav>
        <?php else : ?>
            <nav id="iren-primary-nav" class="iren-primary-nav" aria-label="منوی اصلی"><ul class="iren-nav-list"><li><a href="<?php echo esc_url(home_url('/')); ?>">خانه</a></li><li><a href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>">فروشگاه</a></li><li><a href="<?php echo esc_url(home_url('/colleague-request/')); ?>">همکاری</a></li><li><a href="<?php echo esc_url(home_url('/contact/')); ?>">تماس با ما</a></li></ul></nav>
        <?php endif; ?>
        <div class="iren-header-actions">
            <form class="iren-header-search" role="search" method="get" action="<?php echo esc_url(home_url('/')); ?>">
                <?php if (class_exists('WooCommerce')) : ?><input type="hidden" name="post_type" value="product"><?php endif; ?>
                <input type="search" name="s" value="<?php echo esc_attr(get_search_query()); ?>" placeholder="جستجوی محصول" aria-label="جستجو">
                <button type="submit" aria-label="جستجو">⌕</button>
            </form>
            <a class="iren-header-action" href="<?php echo esc_url(iren_belt_theme_account_url()); ?>"><span>حساب</span></a>
            <a class="iren-header-action iren-cart-link" href="<?php echo esc_url(iren_belt_theme_cart_url()); ?>"><span>سبد</span><?php if ($iren_cart_count) : ?><b><?php echo esc_html($iren_cart_count); ?></b><?php endif; ?></a>
        </div>
    </div>
</header>
