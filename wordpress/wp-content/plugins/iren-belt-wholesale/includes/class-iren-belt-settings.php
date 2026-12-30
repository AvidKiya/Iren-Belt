<?php

if (!defined('ABSPATH')) {
    exit;
}

class Iren_Belt_Settings
{
    public static function defaults()
    {
        return array(
            'site_name' => 'Iren Belt',
            'site_tagline' => 'کمربند ایرن',
            'announcement' => 'ارسال سفارش‌ها از تهران و شهرستان',
            'phone' => '',
            'whatsapp' => '',
            'email' => '',
            'address' => '',
            'instagram' => '',
            'telegram' => '',
            'hero_title' => 'کمربند ایرن',
            'hero_text' => 'کیفیت چرم، طراحی اختصاصی و خرید آسان؛ برای استفاده شخصی و همکاری تجاری.',
            'hero_image' => '',
            'logo_image' => '',
            'footer_text' => 'کمربند ایرن؛ همراه استایل و کسب‌وکار شما.',
            'shipping_note' => 'ارسال سفارش‌ها از تهران انجام می‌شود. زمان تحویل شهرستان را هنگام ثبت سفارش هماهنگ کنید.',
            'return_note' => 'شرایط مرجوعی را قبل از ثبت سفارش از پشتیبانی ایرن بپرسید.',
            'seo_description' => 'فروشگاه مستقل کمربند ایرن؛ خرید تکی و همکاری عمده با قیمت اختصاصی.',
            'wholesale_enabled' => true,
            'colleague_registration' => true,
            'wholesale_min_quantity' => 10,
            'wholesale_notice' => 'قیمت‌های عمده فقط برای همکاران تاییدشده نمایش داده می‌شود.',
            'wholesale_order_note' => 'سفارش عمده شما پس از ثبت، توسط مدیریت ایرن بررسی و هماهنگ می‌شود.',
            'wholesale_gateways' => array(),
        );
    }

    public static function activate()
    {
        $existing = get_option('iren_belt_settings', array());
        if (!is_array($existing)) {
            $existing = array();
        }
        update_option('iren_belt_settings', array_merge(self::defaults(), $existing), false);
    }

    public static function init()
    {
        add_action('admin_init', array(__CLASS__, 'register_settings'));
        add_filter('option_page_capability_iren_belt_settings_group', array(__CLASS__, 'capability'));
    }

    public static function capability()
    {
        // Full WordPress admins and the custom Iren manager role can save this group.
        return current_user_can('manage_options') ? 'manage_options' : 'iren_manage_store';
    }

    public static function register_settings()
    {
        register_setting('iren_belt_settings_group', 'iren_belt_settings', array(
            'type' => 'array',
            'sanitize_callback' => array(__CLASS__, 'sanitize'),
            'default' => self::defaults(),
        ));
    }

    public static function sanitize($input)
    {
        $input = is_array($input) ? $input : array();
        $defaults = self::defaults();
        $output = array();
        $text_fields = array('site_name', 'site_tagline', 'announcement', 'phone', 'whatsapp', 'email', 'address', 'instagram', 'telegram', 'hero_title', 'hero_text', 'footer_text', 'shipping_note', 'return_note', 'seo_description', 'wholesale_notice', 'wholesale_order_note');
        foreach ($text_fields as $key) {
            $value = isset($input[$key]) ? wp_unslash($input[$key]) : $defaults[$key];
            $output[$key] = in_array($key, array('hero_text', 'footer_text', 'shipping_note', 'return_note', 'wholesale_notice', 'wholesale_order_note'), true)
                ? sanitize_textarea_field($value)
                : sanitize_text_field($value);
        }
        $output['email'] = isset($input['email']) ? sanitize_email(wp_unslash($input['email'])) : '';
        foreach (array('hero_image', 'logo_image', 'instagram', 'telegram') as $key) {
            $output[$key] = isset($input[$key]) ? esc_url_raw(wp_unslash($input[$key])) : '';
        }
        foreach (array('wholesale_enabled', 'colleague_registration') as $key) {
            $output[$key] = !empty($input[$key]);
        }
        $output['wholesale_min_quantity'] = max(1, absint($input['wholesale_min_quantity'] ?? $defaults['wholesale_min_quantity']));
        $gateways = isset($input['wholesale_gateways']) && is_array($input['wholesale_gateways']) ? $input['wholesale_gateways'] : array();
        $gateways = array_filter($gateways, 'is_string');
        $output['wholesale_gateways'] = array_values(array_unique(array_map('sanitize_key', $gateways)));
        return $output;
    }

    public static function render_page()
    {
        if (!iren_belt_current_user_can_manage()) {
            wp_die('دسترسی مدیریت ندارید.');
        }
        $settings = array_merge(self::defaults(), get_option('iren_belt_settings', array()));
        ?>
        <div class="wrap iren-admin-wrap">
            <h1>تنظیمات سایت و همکاری ایرن</h1>
            <?php settings_errors(); ?>
            <form method="post" action="options.php" class="iren-settings-form">
                <?php settings_fields('iren_belt_settings_group'); ?>
                <section class="iren-admin-card">
                    <h2>اطلاعات عمومی و برند</h2>
                    <p>این اطلاعات در هدر، فوتر و محتوای فروشگاه استفاده می‌شود.</p>
                    <?php self::text_field($settings, 'site_name', 'نام سایت'); ?>
                    <?php self::text_field($settings, 'site_tagline', 'نام فارسی / شعار'); ?>
                    <?php self::text_field($settings, 'announcement', 'نوار اعلان بالای سایت'); ?>
                    <?php self::text_field($settings, 'seo_description', 'توضیح سئو سایت', 'textarea'); ?>
                </section>
                <section class="iren-admin-card">
                    <h2>تماس و شبکه‌های اجتماعی</h2>
                    <?php self::text_field($settings, 'phone', 'تلفن'); ?>
                    <?php self::text_field($settings, 'whatsapp', 'واتساپ (شماره با کد کشور)'); ?>
                    <?php self::text_field($settings, 'email', 'ایمیل'); ?>
                    <?php self::text_field($settings, 'address', 'آدرس'); ?>
                    <?php self::text_field($settings, 'instagram', 'آدرس اینستاگرام'); ?>
                    <?php self::text_field($settings, 'telegram', 'آدرس تلگرام'); ?>
                </section>
                <section class="iren-admin-card">
                    <h2>صفحه اصلی و ظاهر</h2>
                    <?php self::text_field($settings, 'hero_title', 'عنوان اصلی'); ?>
                    <?php self::text_field($settings, 'hero_text', 'متن اصلی', 'textarea'); ?>
                    <?php self::media_field($settings, 'logo_image', 'لوگو سفارشی (URL)'); ?>
                    <?php self::media_field($settings, 'hero_image', 'تصویر پس‌زمینه hero (URL)'); ?>
                    <?php self::text_field($settings, 'footer_text', 'متن فوتر', 'textarea'); ?>
                </section>
                <section class="iren-admin-card">
                    <h2>ارسال و خدمات</h2>
                    <?php self::text_field($settings, 'shipping_note', 'توضیح ارسال', 'textarea'); ?>
                    <?php self::text_field($settings, 'return_note', 'توضیح مرجوعی', 'textarea'); ?>
                    <p class="description">روش‌های حمل و پرداخت واقعی را از بخش WooCommerce → Settings مدیریت کنید.</p>
                </section>
                <section class="iren-admin-card iren-wholesale-settings">
                    <h2>همکار و سفارش عمده</h2>
                    <?php self::checkbox_field($settings, 'wholesale_enabled', 'فعال بودن ماژول قیمت عمده'); ?>
                    <?php self::checkbox_field($settings, 'colleague_registration', 'فعال بودن فرم درخواست همکاری'); ?>
                    <?php self::number_field($settings, 'wholesale_min_quantity', 'حداقل تعداد عمومی سفارش عمده'); ?>
                    <?php self::text_field($settings, 'wholesale_notice', 'توضیح نمایش قیمت عمده', 'textarea'); ?>
                    <?php self::text_field($settings, 'wholesale_order_note', 'توضیح ثبت سفارش عمده', 'textarea'); ?>
                    <fieldset>
                        <legend>درگاه‌های قابل استفاده برای همکاران</legend>
                        <?php self::gateway_fields($settings); ?>
                        <p class="description">اگر انتخابی انجام ندهید، همه درگاه‌های فعال WooCommerce در دسترس خواهند بود.</p>
                    </fieldset>
                </section>
                <?php submit_button('ذخیره تنظیمات'); ?>
            </form>
        </div>
        <?php
    }

    private static function text_field($settings, $key, $label, $type = 'text')
    {
        $value = $settings[$key] ?? '';
        echo '<label class="iren-field"><span>' . esc_html($label) . '</span>';
        if ($type === 'textarea') {
            echo '<textarea name="iren_belt_settings[' . esc_attr($key) . ']" rows="4">' . esc_textarea($value) . '</textarea>';
        } else {
            echo '<input type="text" name="iren_belt_settings[' . esc_attr($key) . ']" value="' . esc_attr($value) . '">';
        }
        echo '</label>';
    }

    private static function number_field($settings, $key, $label)
    {
        echo '<label class="iren-field"><span>' . esc_html($label) . '</span><input type="number" min="1" step="1" name="iren_belt_settings[' . esc_attr($key) . ']" value="' . esc_attr($settings[$key] ?? 1) . '"></label>';
    }

    private static function checkbox_field($settings, $key, $label)
    {
        echo '<label class="iren-checkbox"><input type="checkbox" name="iren_belt_settings[' . esc_attr($key) . ']" value="1" ' . checked(!empty($settings[$key]), true, false) . '> <span>' . esc_html($label) . '</span></label>';
    }

    private static function media_field($settings, $key, $label)
    {
        $value = $settings[$key] ?? '';
        echo '<div class="iren-field iren-media-field"><span>' . esc_html($label) . '</span><div class="iren-media-row"><input type="url" class="iren-media-url" name="iren_belt_settings[' . esc_attr($key) . ']" value="' . esc_attr($value) . '" placeholder="https://"><button type="button" class="button iren-media-upload" data-target="' . esc_attr($key) . '">انتخاب از رسانه</button></div></div>';
    }

    private static function gateway_fields($settings)
    {
        if (!class_exists('WooCommerce') || !function_exists('WC')) {
            echo '<p>WooCommerce فعال نیست؛ پس از نصب و فعال‌سازی آن درگاه‌ها اینجا نمایش داده می‌شوند.</p>';
            return;
        }
        $gateways = WC()->payment_gateways->payment_gateways();
        if (empty($gateways)) {
            echo '<p>درگاهی فعال نیست. ابتدا یک درگاه پرداخت را در WooCommerce فعال کنید.</p>';
            return;
        }
        $selected = isset($settings['wholesale_gateways']) && is_array($settings['wholesale_gateways']) ? $settings['wholesale_gateways'] : array();
        foreach ($gateways as $id => $gateway) {
            echo '<label class="iren-checkbox"><input type="checkbox" name="iren_belt_settings[wholesale_gateways][]" value="' . esc_attr($id) . '" ' . checked(in_array($id, $selected, true), true, false) . '> <span>' . esc_html($gateway->title) . ' <small>(' . esc_html($id) . ')</small></span></label>';
        }
    }
}
