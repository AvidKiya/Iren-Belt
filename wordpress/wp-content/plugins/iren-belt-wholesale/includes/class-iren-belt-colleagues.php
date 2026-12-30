<?php

if (!defined('ABSPATH')) {
    exit;
}

class Iren_Belt_Colleagues
{
    const PENDING_ROLE = 'iren_pending';
    const WHOLESALE_ROLE = 'iren_colleague';

    public static function activate()
    {
        add_role(self::PENDING_ROLE, 'درخواست همکار ایرن', array('read' => true));
        add_role(self::WHOLESALE_ROLE, 'همکار ایرن', array(
            'read' => true,
            'iren_wholesale' => true,
        ));
        add_role('iren_admin', 'مدیر فروشگاه ایرن', array(
            'read' => true,
            'iren_manage_store' => true,
            'iren_manage_admins' => true,
            'manage_woocommerce' => true,
            'edit_products' => true,
            'edit_others_products' => true,
            'publish_products' => true,
            'delete_products' => true,
            'delete_others_products' => true,
            'edit_published_products' => true,
            'delete_published_products' => true,
            'read_private_products' => true,
            'manage_product_terms' => true,
            'edit_product_terms' => true,
            'delete_product_terms' => true,
            'assign_product_terms' => true,
            'edit_shop_orders' => true,
            'edit_others_shop_orders' => true,
            'publish_shop_orders' => true,
            'read_private_shop_orders' => true,
        ));
        $administrator = get_role('administrator');
        if ($administrator) {
            $administrator->add_cap('iren_manage_store');
            $administrator->add_cap('iren_manage_admins');
        }
        self::create_request_page();
    }

    public static function create_request_page()
    {
        if (!get_page_by_path('colleague-request')) {
            wp_insert_post(array(
                'post_title' => 'درخواست همکاری با ایرن',
                'post_name' => 'colleague-request',
                'post_content' => '[iren_colleague_request]',
                'post_status' => 'publish',
                'post_type' => 'page',
                'comment_status' => 'closed',
            ));
        }
    }

    public static function init()
    {
        add_shortcode('iren_colleague_request', array(__CLASS__, 'request_shortcode'));
        add_filter('woocommerce_get_price', array(__CLASS__, 'filter_price'), 20, 2);
        add_filter('woocommerce_get_price_html', array(__CLASS__, 'filter_price_html'), 20, 2);
        add_filter('woocommerce_add_to_cart_validation', array(__CLASS__, 'validate_add_to_cart'), 20, 3);
        add_filter('woocommerce_update_cart_validation', array(__CLASS__, 'validate_cart_update'), 20, 4);
        add_filter('woocommerce_available_payment_gateways', array(__CLASS__, 'filter_payment_gateways'), 20, 1);
        add_action('woocommerce_checkout_order_processed', array(__CLASS__, 'mark_wholesale_order'), 20, 3);
        add_action('woocommerce_before_cart', array(__CLASS__, 'account_notice'));
        add_action('woocommerce_before_checkout_form', array(__CLASS__, 'account_notice'));
        add_filter('body_class', array(__CLASS__, 'body_class'));
    }

    public static function user_has_role($user_id, $role)
    {
        $user = get_userdata($user_id);
        return $user && in_array($role, (array) $user->roles, true);
    }

    public static function is_wholesale_user($user_id = 0)
    {
        $user_id = $user_id ? $user_id : get_current_user_id();
        if (!$user_id || !self::user_has_role($user_id, self::WHOLESALE_ROLE)) {
            return false;
        }
        return get_user_meta($user_id, 'iren_colleague_status', true) === 'approved';
    }

    public static function is_pending_user($user_id = 0)
    {
        $user_id = $user_id ? $user_id : get_current_user_id();
        return $user_id && self::user_has_role($user_id, self::PENDING_ROLE);
    }

    public static function decimal($value)
    {
        if (!is_numeric($value)) {
            $value = str_replace(',', '.', (string) $value);
        }
        return is_numeric($value) ? (float) $value : 0;
    }

    public static function get_wholesale_price($product)
    {
        if (!iren_belt_option('wholesale_enabled', true) || !self::is_wholesale_user() || !function_exists('wc_get_product')) {
            return null;
        }
        if (is_numeric($product)) {
            $product = wc_get_product($product);
        }
        if (!$product || !is_object($product)) {
            return null;
        }

        $product_id = $product->get_id();
        $parent_id = $product->is_type('variation') ? $product->get_parent_id() : $product_id;
        $parent_enabled = $parent_id !== $product_id ? get_post_meta($parent_id, '_iren_wholesale_enabled', true) : '';
        $enabled = get_post_meta($product_id, '_iren_wholesale_enabled', true);
        if ($enabled === '' && $parent_id !== $product_id) {
            $enabled = $parent_enabled;
        }
        if ($enabled === '0' || $enabled === 0 || $parent_enabled === '0' || $parent_enabled === 0) {
            return null;
        }

        $price = get_post_meta($product_id, '_iren_wholesale_price', true);
        if (($price === '' || $price === null) && $parent_id !== $product_id) {
            $price = get_post_meta($parent_id, '_iren_wholesale_price', true);
        }
        if ($price === '' || $price === null || !is_numeric(str_replace(',', '.', (string) $price))) {
            return null;
        }
        $price = self::decimal($price);
        return $price > 0 ? $price : null;
    }

    public static function get_wholesale_minimum($product)
    {
        if (!is_object($product) || !method_exists($product, 'get_id')) {
            return max(1, absint(iren_belt_option('wholesale_min_quantity', 10)));
        }
        $product_id = $product->get_id();
        $parent_id = $product->is_type('variation') ? $product->get_parent_id() : $product_id;
        $minimum = get_post_meta($product_id, '_iren_wholesale_min_quantity', true);
        if (($minimum === '' || $minimum === null) && $parent_id !== $product_id) {
            $minimum = get_post_meta($parent_id, '_iren_wholesale_min_quantity', true);
        }
        if ($minimum === '' || $minimum === null) {
            $minimum = iren_belt_option('wholesale_min_quantity', 10);
        }
        return max(1, absint($minimum));
    }

    public static function filter_price($price, $product)
    {
        $wholesale = self::get_wholesale_price($product);
        return $wholesale !== null ? $wholesale : $price;
    }

    public static function filter_price_html($price_html, $product)
    {
        $wholesale = self::get_wholesale_price($product);
        if ($wholesale === null) {
            return $price_html;
        }
        $regular = $product->get_regular_price();
        $regular_html = is_numeric($regular) && (float) $regular > $wholesale
            ? ' <del>' . wc_price($regular) . '</del>'
            : '';
        return wc_price($wholesale) . $regular_html . ' <span class="iren-wholesale-label">قیمت عمده</span>';
    }

    public static function validate_add_to_cart($passed, $product_id, $quantity)
    {
        if (!self::is_wholesale_user() || !function_exists('wc_get_product')) {
            return $passed;
        }
        $product = wc_get_product($product_id);
        if (!self::get_wholesale_price($product)) {
            return $passed;
        }
        $minimum = self::get_wholesale_minimum($product);
        if ((int) $quantity < $minimum) {
            wc_add_notice(sprintf('حداقل تعداد برای سفارش عمده این محصول %d عدد است.', $minimum), 'error');
            return false;
        }
        return $passed;
    }

    public static function validate_cart_update($passed, $cart_item_key, $product_id, $quantity)
    {
        return self::validate_add_to_cart($passed, $product_id, $quantity);
    }

    public static function filter_payment_gateways($gateways)
    {
        if (!self::is_wholesale_user()) {
            return $gateways;
        }
        $allowed = iren_belt_option('wholesale_gateways', array());
        if (!is_array($allowed) || empty($allowed)) {
            return $gateways;
        }
        return array_intersect_key($gateways, array_flip($allowed));
    }

    public static function cart_has_wholesale_items()
    {
        if (!function_exists('WC') || !WC()->cart) {
            return false;
        }
        foreach (WC()->cart->get_cart() as $item) {
            if (!empty($item['data']) && self::get_wholesale_price($item['data']) !== null) {
                return true;
            }
        }
        return false;
    }

    public static function mark_wholesale_order($order_id, $posted_data = array(), $order = null)
    {
        if (!self::is_wholesale_user()) {
            return;
        }
        $order = $order && is_object($order) ? $order : wc_get_order($order_id);
        if (!$order) {
            return;
        }
        $has_wholesale_item = self::cart_has_wholesale_items();
        foreach ($order->get_items() as $item) {
            $product = $item->get_product();
            if ($product && self::get_wholesale_price($product) !== null) {
                $has_wholesale_item = true;
                break;
            }
        }
        if (!$has_wholesale_item) {
            return;
        }
        $order->update_meta_data('_iren_order_type', 'wholesale');
        $order->update_meta_data('_iren_wholesale_user_id', get_current_user_id());
        $order->save();
    }

    public static function account_notice()
    {
        if (!is_user_logged_in()) {
            return;
        }
        if (self::is_pending_user()) {
            $status = get_user_meta(get_current_user_id(), 'iren_colleague_status', true);
            $message = $status === 'rejected'
                ? 'درخواست همکاری شما بررسی و رد شده است. برای اطلاعات بیشتر با پشتیبانی تماس بگیرید.'
                : 'درخواست همکاری شما در انتظار تایید مدیریت ایرن است.';
            wc_add_notice($message, 'notice');
        } elseif (self::is_wholesale_user()) {
            wc_add_notice('شما به‌عنوان همکار تاییدشده وارد شده‌اید؛ قیمت‌های عمده برای شما فعال است.', 'notice');
        }
    }

    public static function body_class($classes)
    {
        if (self::is_wholesale_user()) {
            $classes[] = 'iren-wholesale-user';
        }
        if (self::is_pending_user()) {
            $classes[] = 'iren-pending-user';
        }
        return $classes;
    }

    public static function get_colleague_users()
    {
        $query = new WP_User_Query(array(
            'role__in' => array(self::PENDING_ROLE, self::WHOLESALE_ROLE),
            'number' => -1,
            'orderby' => 'registered',
            'order' => 'DESC',
        ));
        return $query->get_results();
    }

    public static function update_status($user_id, $status)
    {
        $user = get_userdata($user_id);
        if (!$user) {
            return new WP_Error('iren_missing_user', 'کاربر پیدا نشد.');
        }
        if (!in_array($status, array('pending', 'approved', 'rejected'), true)) {
            return new WP_Error('iren_invalid_status', 'وضعیت معتبر نیست.');
        }
        if (!self::user_has_role($user_id, self::PENDING_ROLE) && !self::user_has_role($user_id, self::WHOLESALE_ROLE)) {
            return new WP_Error('iren_not_colleague', 'این حساب کاربر همکار نیست و وضعیت آن تغییر داده نمی‌شود.');
        }
        $role = $status === 'approved' ? self::WHOLESALE_ROLE : self::PENDING_ROLE;
        $result = wp_update_user(array('ID' => $user_id, 'role' => $role));
        if (is_wp_error($result)) {
            return $result;
        }
        update_user_meta($user_id, 'iren_colleague_status', $status);
        update_user_meta($user_id, 'iren_colleague_approved_by', $status === 'approved' ? get_current_user_id() : 0);
        update_user_meta($user_id, 'iren_colleague_updated_at', current_time('mysql'));
        if ($status === 'approved') {
            update_user_meta($user_id, 'iren_colleague_approved_at', current_time('mysql'));
        }
        return true;
    }

    public static function handle_request()
    {
        if (is_user_logged_in()) {
            return null;
        }
        if (!isset($_POST['iren_colleague_request_nonce'])) {
            return null;
        }
        $nonce = sanitize_text_field(wp_unslash($_POST['iren_colleague_request_nonce']));
        if (!wp_verify_nonce($nonce, 'iren_colleague_request')) {
            return 'اعتبار فرم منقضی شده است؛ صفحه را بازخوانی کنید.';
        }
        if (!iren_belt_option('colleague_registration', true)) {
            return 'دریافت درخواست همکاری در حال حاضر غیرفعال است.';
        }

        $name = sanitize_text_field(wp_unslash($_POST['iren_name'] ?? ''));
        $username = sanitize_user(wp_unslash($_POST['iren_username'] ?? ''), true);
        $email = sanitize_email(wp_unslash($_POST['iren_email'] ?? ''));
        $phone = sanitize_text_field(wp_unslash($_POST['iren_phone'] ?? ''));
        $business = sanitize_text_field(wp_unslash($_POST['iren_business'] ?? ''));
        $message = sanitize_textarea_field(wp_unslash($_POST['iren_message'] ?? ''));
        $password = (string) wp_unslash($_POST['iren_password'] ?? '');
        $confirm = (string) wp_unslash($_POST['iren_password_confirm'] ?? '');

        if (!$name || !$username || !is_email($email) || !$phone || strlen($password) < 8) {
            return 'لطفاً نام، نام کاربری، ایمیل معتبر، تلفن و گذرواژه حداقل ۸ کاراکتری را کامل کنید.';
        }
        if ($password !== $confirm) {
            return 'تکرار گذرواژه با گذرواژه یکسان نیست.';
        }
        if (username_exists($username) || email_exists($email)) {
            return 'این نام کاربری یا ایمیل قبلاً ثبت شده است.';
        }
        $digits = preg_replace('/\D+/', '', $phone);
        if (strlen($digits) < 8 || strlen($digits) > 15) {
            return 'شماره تلفن معتبر نیست.';
        }

        $user_id = wp_insert_user(array(
            'user_login' => $username,
            'user_pass' => $password,
            'user_email' => $email,
            'first_name' => $name,
            'display_name' => $name,
            'role' => self::PENDING_ROLE,
        ));
        if (is_wp_error($user_id)) {
            return $user_id->get_error_message();
        }
        update_user_meta($user_id, 'iren_phone', $phone);
        update_user_meta($user_id, 'iren_business', $business);
        update_user_meta($user_id, 'iren_message', $message);
        update_user_meta($user_id, 'iren_colleague_status', 'pending');
        update_user_meta($user_id, 'iren_colleague_requested_at', current_time('mysql'));

        $admin_url = admin_url('admin.php?page=iren-belt-colleagues');
        wp_mail(get_option('admin_email'), 'درخواست همکاری جدید ایرن', sprintf("کاربر %s (%s) درخواست همکاری ارسال کرده است.\n%s", $name, $email, $admin_url));
        return 'درخواست شما ثبت شد. بعد از تایید مدیریت، قیمت‌های عمده و امکان سفارش عمده برای شما فعال می‌شود.';
    }

    public static function request_shortcode()
    {
        $message = self::handle_request();
        if (is_user_logged_in()) {
            if (self::is_wholesale_user()) {
                return '<div class="iren-request-success"><h2>همکاری شما تایید شده است</h2><p>از حساب خود می‌توانید قیمت‌های عمده و سفارش عمده را ببینید.</p><a class="iren-button" href="' . esc_url(function_exists('wc_get_account_endpoint_url') ? wc_get_account_endpoint_url('edit-account') : home_url('/my-account/')) . '">ورود به حساب کاربری</a></div>';
            }
            if (self::is_pending_user()) {
                $status = get_user_meta(get_current_user_id(), 'iren_colleague_status', true);
                return '<div class="iren-request-pending"><h2>درخواست همکاری شما ' . ($status === 'rejected' ? 'رد شده' : 'در انتظار تایید') . ' است</h2><p>وضعیت درخواست از طریق حساب کاربری و پشتیبانی قابل پیگیری است.</p></div>';
            }
            return '<div class="iren-request-pending"><p>با حساب مشتری وارد شده‌اید. برای درخواست همکاری، ابتدا از حساب خارج شوید.</p><a href="' . esc_url(wp_logout_url(get_permalink())) . '">خروج از حساب</a></div>';
        }
        if (!iren_belt_option('colleague_registration', true)) {
            return '<div class="iren-request-pending">دریافت درخواست همکاری در حال حاضر غیرفعال است.</div>';
        }

        ob_start();
        if ($message) {
            echo '<div class="iren-request-message" role="status">' . esc_html($message) . '</div>';
        }
        ?>
        <form class="iren-request-form" method="post">
            <?php wp_nonce_field('iren_colleague_request', 'iren_colleague_request_nonce'); ?>
            <div class="iren-form-grid">
                <label>نام و نام خانوادگی *<input type="text" name="iren_name" required maxlength="120"></label>
                <label>نام کاربری *<input type="text" name="iren_username" required pattern="[A-Za-z0-9_.@-]+" dir="ltr"></label>
                <label>ایمیل *<input type="email" name="iren_email" required dir="ltr"></label>
                <label>شماره تلفن *<input type="tel" name="iren_phone" required dir="ltr"></label>
                <label>نام کسب‌وکار<input type="text" name="iren_business" maxlength="160"></label>
                <label>گذرواژه *<input type="password" name="iren_password" required minlength="8" dir="ltr"></label>
                <label>تکرار گذرواژه *<input type="password" name="iren_password_confirm" required minlength="8" dir="ltr"></label>
            </div>
            <label>درباره کسب‌وکار شما<textarea name="iren_message" rows="4" placeholder="توضیح کوتاه درباره فعالیت و نیاز عمده شما"></textarea></label>
            <button type="submit" class="iren-button">ارسال درخواست همکاری</button>
            <p class="iren-form-note">پس از ارسال، درخواست شما توسط مدیریت ایرن بررسی و تایید می‌شود.</p>
        </form>
        <?php
        return ob_get_clean();
    }
}
