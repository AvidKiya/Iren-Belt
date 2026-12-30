<?php

if (!defined('ABSPATH')) {
    exit;
}

class Iren_Belt_Product_Fields
{
    public static function init()
    {
        if (!class_exists('WooCommerce')) {
            return;
        }
        add_action('woocommerce_product_options_pricing', array(__CLASS__, 'product_fields'));
        add_action('woocommerce_admin_process_product_object', array(__CLASS__, 'save_product'));
        add_action('woocommerce_product_after_variable_attributes', array(__CLASS__, 'variation_fields'), 10, 3);
        add_action('woocommerce_save_product_variation', array(__CLASS__, 'save_variation'), 10, 2);
        add_filter('manage_product_posts_columns', array(__CLASS__, 'product_columns'));
        add_action('manage_product_posts_custom_column', array(__CLASS__, 'product_column_value'), 10, 2);
    }

    public static function product_fields()
    {
        echo '<div class="options_group iren-product-fields">';
        echo '<h4>تنظیمات اختصاصی ایرن</h4>';
        woocommerce_wp_checkbox(array(
            'id' => '_iren_wholesale_enabled',
            'label' => 'ارائه قیمت عمده',
            'description' => 'برای همکاران تاییدشده نمایش داده شود.',
            'value' => get_post_meta(get_the_ID(), '_iren_wholesale_enabled', true) !== '0',
        ));
        woocommerce_wp_text_input(array(
            'id' => '_iren_wholesale_price',
            'label' => 'قیمت عمده (تومان)',
            'description' => 'عددی بزرگ‌تر از صفر؛ خالی بودن یعنی قیمت عمده برای این محصول تعریف نشده است.',
            'value' => get_post_meta(get_the_ID(), '_iren_wholesale_price', true),
            'type' => 'number',
            'custom_attributes' => array('min' => '0', 'step' => 'any'),
        ));
        woocommerce_wp_text_input(array(
            'id' => '_iren_wholesale_min_quantity',
            'label' => 'حداقل تعداد عمده',
            'description' => 'اگر خالی باشد، حداقل تعداد عمومی از تنظیمات ایرن استفاده می‌شود.',
            'value' => get_post_meta(get_the_ID(), '_iren_wholesale_min_quantity', true),
            'type' => 'number',
            'custom_attributes' => array('min' => '1', 'step' => '1'),
        ));
        woocommerce_wp_text_input(array(
            'id' => '_iren_product_badge',
            'label' => 'برچسب محصول',
            'description' => 'مثال: جدید، پرفروش یا حراج.',
            'value' => get_post_meta(get_the_ID(), '_iren_product_badge', true),
        ));
        echo '</div>';
    }

    public static function save_product($product)
    {
        if (!$product || !current_user_can('edit_product', $product->get_id())) {
            return;
        }
        $product_id = $product->get_id();
        $enabled = isset($_POST['_iren_wholesale_enabled']) ? '1' : '0';
        $price = isset($_POST['_iren_wholesale_price']) ? wc_clean(wp_unslash($_POST['_iren_wholesale_price'])) : '';
        $minimum = isset($_POST['_iren_wholesale_min_quantity']) ? absint($_POST['_iren_wholesale_min_quantity']) : 0;
        $badge = isset($_POST['_iren_product_badge']) ? sanitize_text_field(wp_unslash($_POST['_iren_product_badge'])) : '';
        update_post_meta($product_id, '_iren_wholesale_enabled', $enabled);
        update_post_meta($product_id, '_iren_wholesale_price', $price);
        update_post_meta($product_id, '_iren_wholesale_min_quantity', $minimum ? $minimum : '');
        update_post_meta($product_id, '_iren_product_badge', $badge);
    }

    public static function variation_fields($loop, $variation_data, $variation)
    {
        $price = get_post_meta($variation->ID, '_iren_wholesale_price', true);
        $minimum = get_post_meta($variation->ID, '_iren_wholesale_min_quantity', true);
        echo '<div class="form-row form-row-first iren-variation-field">';
        echo '<label>قیمت عمده variation</label>';
        echo '<input type="number" min="0" step="any" name="_iren_wholesale_price[' . esc_attr($loop) . ']" value="' . esc_attr($price) . '" placeholder="تومان">';
        echo '</div>';
        echo '<div class="form-row form-row-last iren-variation-field">';
        echo '<label>حداقل تعداد عمده</label>';
        echo '<input type="number" min="1" step="1" name="_iren_wholesale_min_quantity[' . esc_attr($loop) . ']" value="' . esc_attr($minimum) . '" placeholder="پیش‌فرض عمومی">';
        echo '</div>';
    }

    public static function save_variation($variation_id, $index)
    {
        if (!current_user_can('edit_product', $variation_id)) {
            return;
        }
        $price = isset($_POST['_iren_wholesale_price'][$index]) ? wc_clean(wp_unslash($_POST['_iren_wholesale_price'][$index])) : '';
        $minimum = isset($_POST['_iren_wholesale_min_quantity'][$index]) ? absint($_POST['_iren_wholesale_min_quantity'][$index]) : 0;
        update_post_meta($variation_id, '_iren_wholesale_price', $price);
        update_post_meta($variation_id, '_iren_wholesale_min_quantity', $minimum ? $minimum : '');
    }

    public static function product_columns($columns)
    {
        $columns['iren_wholesale_price'] = 'قیمت عمده';
        return $columns;
    }

    public static function product_column_value($column, $product_id)
    {
        if ($column !== 'iren_wholesale_price') {
            return;
        }
        $price = get_post_meta($product_id, '_iren_wholesale_price', true);
        echo $price !== '' ? esc_html(wc_price($price)) : '—';
    }
}
