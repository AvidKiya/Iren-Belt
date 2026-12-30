<?php
if (!defined('ABSPATH')) {
    exit;
}
$iren_footer_menu = wp_nav_menu(array('theme_location' => 'footer', 'container' => false, 'menu_class' => 'iren-footer-links', 'echo' => false, 'fallback_cb' => false));
?>
<footer class="iren-site-footer">
    <div class="iren-container iren-footer-grid">
        <div class="iren-footer-brand">
            <a href="<?php echo esc_url(home_url('/')); ?>"><img src="<?php echo esc_url(iren_belt_theme_logo(true)); ?>" alt="<?php echo esc_attr(iren_belt_theme_option('site_tagline', 'کمربند ایرن')); ?>"></a>
            <p><?php echo esc_html(iren_belt_theme_option('footer_text', 'کمربند ایرن؛ همراه استایل و کسب‌وکار شما.')); ?></p>
        </div>
        <div>
            <h2>دسترسی سریع</h2>
            <?php if ($iren_footer_menu) : ?><?php echo $iren_footer_menu; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php else : ?><ul class="iren-footer-links"><li><a href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>">فروشگاه</a></li><li><a href="<?php echo esc_url(home_url('/colleague-request/')); ?>">همکاری عمده</a></li><li><a href="<?php echo esc_url(iren_belt_theme_account_url()); ?>">حساب کاربری</a></li></ul><?php endif; ?>
        </div>
        <div>
            <h2>ارتباط با ایرن</h2>
            <ul class="iren-footer-contact">
                <?php if (iren_belt_theme_option('phone')) : ?><li><a href="tel:<?php echo esc_attr(preg_replace('/[^0-9+]/', '', iren_belt_theme_option('phone'))); ?>"><?php echo esc_html(iren_belt_theme_option('phone')); ?></a></li><?php endif; ?>
                <?php if (iren_belt_theme_option('email')) : ?><li><a href="mailto:<?php echo esc_attr(iren_belt_theme_option('email')); ?>"><?php echo esc_html(iren_belt_theme_option('email')); ?></a></li><?php endif; ?>
                <?php if (iren_belt_theme_option('address')) : ?><li><?php echo esc_html(iren_belt_theme_option('address')); ?></li><?php endif; ?>
            </ul>
            <div class="iren-social-links">
                <?php if (iren_belt_theme_option('instagram')) : ?><a href="<?php echo esc_url(iren_belt_theme_option('instagram')); ?>" target="_blank" rel="noopener">اینستاگرام</a><?php endif; ?>
                <?php if (iren_belt_theme_option('telegram')) : ?><a href="<?php echo esc_url(iren_belt_theme_option('telegram')); ?>" target="_blank" rel="noopener">تلگرام</a><?php endif; ?>
            </div>
        </div>
    </div>
    <div class="iren-container iren-footer-bottom"><span>© <?php echo esc_html(date_i18n('Y')); ?> <?php echo esc_html(iren_belt_theme_option('site_name', 'Iren Belt')); ?> — تمامی حقوق محفوظ است.</span><span><?php echo esc_html(iren_belt_theme_option('site_tagline', 'کمربند ایرن')); ?></span></div>
</footer>
<?php
$iren_tab_home_active = is_front_page() ? ' active' : '';
$iren_tab_shop_active = ((function_exists('is_shop') && is_shop()) || (function_exists('is_product') && is_product())) ? ' active' : '';
$iren_tab_cart_active = (function_exists('is_cart') && is_cart()) ? ' active' : '';
$iren_tab_account_active = (function_exists('is_account_page') && is_account_page()) ? ' active' : '';
$iren_tab_cart_count = function_exists('WC') && WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
?>
<nav class="iren-mobile-tabbar" aria-label="دسترسی سریع موبایل">
    <a class="iren-mobile-tab<?php echo esc_attr($iren_tab_home_active); ?>" href="<?php echo esc_url(home_url('/')); ?>"><span class="iren-tab-icon"><?php echo iren_belt_theme_icon('home'); ?></span><small>خانه</small></a>
    <a class="iren-mobile-tab<?php echo esc_attr($iren_tab_shop_active); ?>" href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>"><span class="iren-tab-icon"><?php echo iren_belt_theme_icon('search'); ?></span><small>فروشگاه</small></a>
    <a class="iren-mobile-tab<?php echo esc_attr($iren_tab_cart_active); ?>" href="<?php echo esc_url(iren_belt_theme_cart_url()); ?>"><span class="iren-tab-icon"><?php echo iren_belt_theme_icon('bag'); ?><?php if ($iren_tab_cart_count) : ?><b><?php echo esc_html($iren_tab_cart_count); ?></b><?php endif; ?></span><small>سبد</small></a>
    <a class="iren-mobile-tab<?php echo esc_attr($iren_tab_account_active); ?>" href="<?php echo esc_url(iren_belt_theme_account_url()); ?>"><span class="iren-tab-icon"><?php echo iren_belt_theme_icon('user'); ?></span><small>حساب</small></a>
</nav>
<?php wp_footer(); ?>
</body>
</html>
