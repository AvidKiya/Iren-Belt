<?php

if (!defined('ABSPATH')) {
    exit;
}

function iren_belt_theme_setup()
{
    load_theme_textdomain('iren-belt', get_template_directory() . '/languages');
    add_theme_support('title-tag');
    add_theme_support('post-thumbnails');
    add_theme_support('custom-logo', array('height' => 140, 'width' => 360, 'flex-width' => true, 'flex-height' => true));
    add_theme_support('html5', array('search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script'));
    add_theme_support('responsive-embeds');
    add_theme_support('woocommerce');
    add_theme_support('wc-product-gallery-zoom');
    add_theme_support('wc-product-gallery-lightbox');
    add_theme_support('wc-product-gallery-slider');
    register_nav_menus(array(
        'primary' => 'منوی اصلی ایرن',
        'footer' => 'منوی فوتر ایرن',
    ));
    add_image_size('iren-card', 640, 800, true);
}
add_action('after_setup_theme', 'iren_belt_theme_setup');

function iren_belt_theme_create_pages()
{
    $pages = array(
        'about' => array('درباره ایرن', 'داستان، کیفیت و ارزش‌های فروشگاه کمربند ایرن.'),
        'contact' => array('تماس با ایرن', 'راه‌های ارتباطی و پشتیبانی فروشگاه کمربند ایرن.'),
    );
    foreach ($pages as $slug => $page) {
        if (!get_page_by_path($slug)) {
            wp_insert_post(array('post_title' => $page[0], 'post_name' => $slug, 'post_content' => $page[1], 'post_status' => 'publish', 'post_type' => 'page'));
        }
    }
}
add_action('after_switch_theme', 'iren_belt_theme_create_pages');

function iren_belt_theme_assets()
{
    $version = wp_get_theme()->get('Version');
    wp_enqueue_style('iren-belt-theme', get_stylesheet_uri(), array(), $version);
    wp_enqueue_style('iren-belt-storefront', get_stylesheet_directory_uri() . '/assets/css/storefront.css', array('iren-belt-theme'), $version);
    wp_enqueue_style('iren-belt-ux', get_stylesheet_directory_uri() . '/assets/css/iren-ux.css', array('iren-belt-storefront'), $version);
    wp_enqueue_script('iren-belt-theme-js', get_stylesheet_directory_uri() . '/assets/js/theme.js', array(), $version, true);
}
add_action('wp_enqueue_scripts', 'iren_belt_theme_assets');

if (!function_exists('iren_belt_theme_option')) {
    function iren_belt_theme_option($key, $default = '')
    {
        return function_exists('iren_belt_option') ? iren_belt_option($key, $default) : $default;
    }
}

function iren_belt_theme_logo($gold = false)
{
    $custom_logo = get_theme_mod('custom_logo');
    if ($custom_logo) {
        $url = wp_get_attachment_image_url($custom_logo, 'full');
        if ($url) {
            return $url;
        }
    }
    $configured = iren_belt_theme_option('logo_image', '');
    if ($configured) {
        return $configured;
    }
    return get_stylesheet_directory_uri() . '/assets/images/iren-belt-logo' . ($gold ? '-gold' : '') . '.svg';
}

function iren_belt_theme_icon($name)
{
    $paths = array(
        'home' => '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/>',
        'search' => '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
        'bag' => '<path d="M6 8h12l1 13H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
        'user' => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
    );
    if (empty($paths[$name])) {
        return '';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $paths[$name] . '</svg>';
}

function iren_belt_theme_shop_url()
{
    return function_exists('wc_get_page_permalink') ? wc_get_page_permalink('shop') : home_url('/shop/');
}

function iren_belt_theme_account_url()
{
    return function_exists('wc_get_page_permalink') ? wc_get_page_permalink('myaccount') : home_url('/my-account/');
}

function iren_belt_theme_cart_url()
{
    return function_exists('wc_get_cart_url') ? wc_get_cart_url() : home_url('/cart/');
}

function iren_belt_theme_product_badge()
{
    $badge = get_post_meta(get_the_ID(), '_iren_product_badge', true);
    if ($badge) {
        echo '<span class="iren-product-badge">' . esc_html($badge) . '</span>';
    }
}
add_action('woocommerce_before_shop_loop_item_title', 'iren_belt_theme_product_badge', 5);

function iren_belt_theme_wholesale_notice()
{
    $notice = iren_belt_theme_option('wholesale_notice', '');
    if ($notice) {
        echo '<div class="iren-wholesale-notice">' . esc_html($notice) . '</div>';
    }
}
add_action('woocommerce_single_product_summary', 'iren_belt_theme_wholesale_notice', 24);

function iren_belt_theme_excerpt_length($length)
{
    return 24;
}
add_filter('excerpt_length', 'iren_belt_theme_excerpt_length');

function iren_belt_theme_document_title($title)
{
    if (is_front_page()) {
        $site_name = iren_belt_theme_option('site_name', 'Iren Belt');
        $tagline = iren_belt_theme_option('site_tagline', 'کمربند ایرن');
        return $site_name . ' | ' . $tagline;
    }
    return $title;
}
add_filter('pre_get_document_title', 'iren_belt_theme_document_title');
