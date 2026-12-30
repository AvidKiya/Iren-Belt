<?php

if (!defined('ABSPATH')) {
    exit;
}

class Iren_Belt_Admin
{
    public static function init()
    {
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_enqueue_scripts', array(__CLASS__, 'assets'));
        add_action('admin_post_iren_colleague_action', array(__CLASS__, 'colleague_action'));
        add_action('admin_post_iren_save_admin', array(__CLASS__, 'save_admin'));
        add_action('admin_post_iren_delete_admin', array(__CLASS__, 'delete_admin'));
        add_action('admin_post_iren_reset_password', array(__CLASS__, 'reset_password'));
        add_action('admin_post_iren_change_username', array(__CLASS__, 'change_username'));
        add_action('admin_post_iren_own_password', array(__CLASS__, 'own_password'));
    }

    public static function menu()
    {
        add_menu_page('مدیریت ایرن', 'Iren Belt', 'iren_manage_store', 'iren-belt', array(__CLASS__, 'dashboard'), 'dashicons-store', 56);
        add_submenu_page('iren-belt', 'داشبورد', 'داشبورد', 'iren_manage_store', 'iren-belt', array(__CLASS__, 'dashboard'));
        add_submenu_page('iren-belt', 'درخواست‌های همکار', 'همکاران', 'iren_manage_store', 'iren-belt-colleagues', array(__CLASS__, 'colleagues'));
        add_submenu_page('iren-belt', 'مدیران فروشگاه', 'مدیران', 'iren_manage_admins', 'iren-belt-admins', array(__CLASS__, 'admins'));
        add_submenu_page('iren-belt', 'تنظیمات سایت', 'تنظیمات', 'iren_manage_store', 'iren-belt-settings', array('Iren_Belt_Settings', 'render_page'));
    }

    public static function assets($hook)
    {
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        if (!$screen || strpos($screen->id, 'iren-belt') === false) {
            return;
        }
        wp_enqueue_style('iren-belt-admin', IREN_BELT_PLUGIN_URL . 'assets/admin.css', array(), '1.0.0');
        wp_enqueue_media();
        wp_enqueue_script('iren-belt-admin', IREN_BELT_PLUGIN_URL . 'assets/admin.js', array('jquery'), '1.0.0', true);
    }

    private static function check_manage()
    {
        if (!iren_belt_current_user_can_manage()) {
            wp_die('شما دسترسی مدیریت فروشگاه ایرن ندارید.', '', array('response' => 403));
        }
    }

    private static function check_admin_manager()
    {
        if (!current_user_can('iren_manage_admins') && !current_user_can('manage_options')) {
            wp_die('شما دسترسی مدیریت ادمین‌ها ندارید.', '', array('response' => 403));
        }
    }

    private static function notice()
    {
        if (!empty($_GET['iren_message'])) {
            echo '<div class="notice notice-success"><p>' . esc_html(sanitize_text_field(wp_unslash($_GET['iren_message']))) . '</p></div>';
        }
        if (!empty($_GET['iren_error'])) {
            echo '<div class="notice notice-error"><p>' . esc_html(sanitize_text_field(wp_unslash($_GET['iren_error']))) . '</p></div>';
        }
    }

    private static function redirect($page, $message = '', $error = '')
    {
        $args = array('page' => $page);
        if ($message) {
            $args['iren_message'] = $message;
        }
        if ($error) {
            $args['iren_error'] = $error;
        }
        wp_safe_redirect(add_query_arg($args, admin_url('admin.php')));
        exit;
    }

    public static function dashboard()
    {
        self::check_manage();
        $users = Iren_Belt_Colleagues::get_colleague_users();
        $pending = array_filter($users, function ($user) {
            return get_user_meta($user->ID, 'iren_colleague_status', true) === 'pending';
        });
        $approved = array_filter($users, function ($user) {
            return get_user_meta($user->ID, 'iren_colleague_status', true) === 'approved';
        });
        $product_count = wp_count_posts('product');
        $products = $product_count ? (int) $product_count->publish : 0;
        $orders = array();
        if (class_exists('WooCommerce') && function_exists('wc_get_orders')) {
            $orders = wc_get_orders(array('limit' => 5, 'orderby' => 'date', 'order' => 'DESC'));
        }
        ?>
        <div class="wrap iren-admin-wrap">
            <div class="iren-admin-heading"><div><h1>داشبورد ایرن</h1><p>مدیریت سریع کاتالوگ، همکاران و سفارش‌ها</p></div><a class="button button-primary" href="<?php echo esc_url(home_url('/iren-login/')); ?>" target="_blank">ورود جدا مدیریت</a></div>
            <?php self::notice(); ?>
            <div class="iren-stats-grid">
                <div class="iren-stat"><span>درخواست در انتظار</span><strong><?php echo esc_html(count($pending)); ?></strong><a href="<?php echo esc_url(admin_url('admin.php?page=iren-belt-colleagues')); ?>">بررسی درخواست‌ها</a></div>
                <div class="iren-stat"><span>همکار تاییدشده</span><strong><?php echo esc_html(count($approved)); ?></strong><span>کاربر فعال عمده</span></div>
                <div class="iren-stat"><span>محصولات</span><strong><?php echo esc_html($products); ?></strong><a href="<?php echo esc_url(admin_url('edit.php?post_type=product')); ?>">مدیریت کاتالوگ</a></div>
                <div class="iren-stat"><span>وضعیت فروشگاه</span><strong class="iren-stat-text"><?php echo class_exists('WooCommerce') ? 'WooCommerce فعال' : 'WooCommerce لازم است'; ?></strong><span><?php echo esc_html(home_url()); ?></span></div>
            </div>
            <div class="iren-dashboard-grid">
                <section class="iren-admin-card">
                    <div class="iren-card-heading"><h2>درخواست‌های اخیر همکار</h2><a href="<?php echo esc_url(admin_url('admin.php?page=iren-belt-colleagues')); ?>">همه درخواست‌ها</a></div>
                    <?php if (empty($pending)) : ?>
                        <p>درخواست در انتظاری وجود ندارد.</p>
                    <?php else : ?>
                        <table class="widefat striped"><thead><tr><th>نام</th><th>کسب‌وکار</th><th>تاریخ</th><th></th></tr></thead><tbody>
                        <?php foreach (array_slice($pending, 0, 5) as $user) : ?>
                            <tr><td><?php echo esc_html($user->display_name); ?></td><td><?php echo esc_html(get_user_meta($user->ID, 'iren_business', true)); ?></td><td><?php echo esc_html(get_user_meta($user->ID, 'iren_colleague_requested_at', true)); ?></td><td><a href="<?php echo esc_url(admin_url('admin.php?page=iren-belt-colleagues')); ?>">بررسی</a></td></tr>
                        <?php endforeach; ?>
                        </tbody></table>
                    <?php endif; ?>
                </section>
                <section class="iren-admin-card">
                    <h2>دسترسی سریع</h2>
                    <div class="iren-quick-links">
                        <a href="<?php echo esc_url(admin_url('post-new.php?post_type=product')); ?>">افزودن محصول</a>
                        <a href="<?php echo esc_url(admin_url('edit.php?post_type=product')); ?>">ویرایش محصولات و قیمت عمده</a>
                        <a href="<?php echo esc_url(admin_url('admin.php?page=iren-belt-settings')); ?>">تنظیمات سایت و همکاری</a>
                        <a href="<?php echo esc_url(admin_url('admin.php?page=iren-belt-admins')); ?>">مدیریت ادمین‌ها</a>
                        <?php if (class_exists('WooCommerce')) : ?><a href="<?php echo esc_url(admin_url('edit.php?post_type=shop_order')); ?>">سفارش‌های WooCommerce</a><?php endif; ?>
                    </div>
                </section>
            </div>
            <section class="iren-admin-card">
                <h2>سفارش‌های اخیر</h2>
                <?php if (empty($orders)) : ?>
                    <p>سفارشی برای نمایش وجود ندارد یا WooCommerce غیرفعال است.</p>
                <?php else : ?>
                    <table class="widefat striped"><thead><tr><th>شماره</th><th>مشتری</th><th>وضعیت</th><th>مبلغ</th><th>نوع</th></tr></thead><tbody>
                    <?php foreach ($orders as $order) : ?>
                        <tr><td>#<?php echo esc_html($order->get_order_number()); ?></td><td><?php echo esc_html($order->get_billing_first_name() . ' ' . $order->get_billing_last_name()); ?></td><td><?php echo esc_html(wc_get_order_status_name($order->get_status())); ?></td><td><?php echo $order->get_formatted_order_total(); ?></td><td><?php echo esc_html($order->get_meta('_iren_order_type') === 'wholesale' ? 'عمده' : 'تکی'); ?></td></tr>
                    <?php endforeach; ?>
                    </tbody></table>
                <?php endif; ?>
            </section>
        </div>
        <?php
    }

    public static function colleagues()
    {
        self::check_manage();
        $users = Iren_Belt_Colleagues::get_colleague_users();
        $search = isset($_GET['s']) ? sanitize_text_field(wp_unslash($_GET['s'])) : '';
        if ($search) {
            $users = array_filter($users, function ($user) use ($search) {
                return stripos($user->user_login . ' ' . $user->user_email . ' ' . $user->display_name . ' ' . get_user_meta($user->ID, 'iren_business', true), $search) !== false;
            });
        }
        ?>
        <div class="wrap iren-admin-wrap">
            <h1>درخواست‌ها و همکاران ایرن</h1>
            <?php self::notice(); ?>
            <form method="get" class="iren-admin-search"><input type="hidden" name="page" value="iren-belt-colleagues"><input type="search" name="s" value="<?php echo esc_attr($search); ?>" placeholder="جستجوی نام، ایمیل یا کسب‌وکار"><button class="button">جستجو</button></form>
            <div class="iren-admin-card">
                <?php if (empty($users)) : ?><p>درخواستی یافت نشد.</p><?php else : ?>
                <div class="iren-table-scroll"><table class="widefat striped"><thead><tr><th>کاربر</th><th>تماس</th><th>کسب‌وکار</th><th>وضعیت</th><th>درخواست</th><th>اقدام</th></tr></thead><tbody>
                <?php foreach ($users as $user) :
                    $status = get_user_meta($user->ID, 'iren_colleague_status', true) ?: 'pending';
                    ?>
                    <tr>
                        <td><strong><?php echo esc_html($user->display_name); ?></strong><br><small dir="ltr"><?php echo esc_html($user->user_login); ?></small><br><small dir="ltr"><?php echo esc_html($user->user_email); ?></small></td>
                        <td dir="ltr"><?php echo esc_html(get_user_meta($user->ID, 'iren_phone', true)); ?></td>
                        <td><?php echo esc_html(get_user_meta($user->ID, 'iren_business', true)); ?><br><small><?php echo esc_html(get_user_meta($user->ID, 'iren_message', true)); ?></small></td>
                        <td><span class="iren-status iren-status-<?php echo esc_attr($status); ?>"><?php echo esc_html($status === 'approved' ? 'تاییدشده' : ($status === 'rejected' ? 'ردشده' : 'در انتظار')); ?></span></td>
                        <td><?php echo esc_html(get_user_meta($user->ID, 'iren_colleague_requested_at', true)); ?></td>
                        <td><div class="iren-table-actions">
                            <?php if ($status !== 'approved') : ?><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>"><?php wp_nonce_field('iren_colleague_action_' . $user->ID); ?><input type="hidden" name="action" value="iren_colleague_action"><input type="hidden" name="user_id" value="<?php echo esc_attr($user->ID); ?>"><input type="hidden" name="status" value="approved"><button class="button button-primary">تایید</button></form><?php endif; ?>
                            <?php if ($status !== 'rejected') : ?><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>"><?php wp_nonce_field('iren_colleague_action_' . $user->ID); ?><input type="hidden" name="action" value="iren_colleague_action"><input type="hidden" name="user_id" value="<?php echo esc_attr($user->ID); ?>"><input type="hidden" name="status" value="rejected"><button class="button">رد</button></form><?php endif; ?>
                            <?php if ($status !== 'pending') : ?><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>"><?php wp_nonce_field('iren_colleague_action_' . $user->ID); ?><input type="hidden" name="action" value="iren_colleague_action"><input type="hidden" name="user_id" value="<?php echo esc_attr($user->ID); ?>"><input type="hidden" name="status" value="pending"><button class="button">بازگردانی به انتظار</button></form><?php endif; ?>
                        </div></td>
                    </tr>
                <?php endforeach; ?>
                </tbody></table></div>
                <?php endif; ?>
            </div>
        </div>
        <?php
    }

    public static function colleague_action()
    {
        self::check_manage();
        $user_id = absint($_POST['user_id'] ?? 0);
        check_admin_referer('iren_colleague_action_' . $user_id);
        $result = Iren_Belt_Colleagues::update_status($user_id, sanitize_text_field(wp_unslash($_POST['status'] ?? 'pending')));
        if (is_wp_error($result)) {
            self::redirect('iren-belt-colleagues', '', $result->get_error_message());
        }
        self::redirect('iren-belt-colleagues', 'وضعیت همکار به‌روزرسانی شد.');
    }

    public static function admins()
    {
        self::check_admin_manager();
        $users = get_users(array('role__in' => array('administrator', 'iren_admin'), 'orderby' => 'display_name'));
        ?>
        <div class="wrap iren-admin-wrap">
            <h1>مدیران و دسترسی‌ها</h1>
            <p>ورود جدا مدیریت در <a href="<?php echo esc_url(home_url('/iren-login/')); ?>" target="_blank">/iren-login/</a> فعال است. گذرواژه‌ها هرگز در تنظیمات ذخیره نمی‌شوند.</p>
            <?php self::notice(); ?>
            <div class="iren-admin-two-columns">
                <section class="iren-admin-card">
                    <h2>افزودن مدیر فروشگاه</h2>
                    <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" class="iren-admin-form">
                        <?php wp_nonce_field('iren_save_admin'); ?><input type="hidden" name="action" value="iren_save_admin">
                        <label>نام نمایشی<input required name="display_name"></label>
                        <label>نام کاربری<input required name="user_login" dir="ltr"></label>
                        <label>ایمیل<input required type="email" name="user_email" dir="ltr"></label>
                        <label>گذرواژه<input required type="password" name="password" minlength="8" dir="ltr"></label>
                        <label>تکرار گذرواژه<input required type="password" name="password_confirm" minlength="8" dir="ltr"></label>
                        <button class="button button-primary">ساخت مدیر فروشگاه</button>
                    </form>
                </section>
                <section class="iren-admin-card">
                    <h2>تغییر گذرواژه حساب خود</h2>
                    <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" class="iren-admin-form">
                        <?php wp_nonce_field('iren_own_password'); ?><input type="hidden" name="action" value="iren_own_password">
                        <label>گذرواژه فعلی<input required type="password" name="current_password" dir="ltr"></label>
                        <label>گذرواژه جدید<input required type="password" name="new_password" minlength="8" dir="ltr"></label>
                        <label>تکرار گذرواژه جدید<input required type="password" name="confirm_password" minlength="8" dir="ltr"></label>
                        <button class="button">تغییر گذرواژه</button>
                    </form>
                </section>
            </div>
            <section class="iren-admin-card"><h2>کاربران مدیریت</h2><div class="iren-table-scroll"><table class="widefat striped"><thead><tr><th>کاربر</th><th>نقش</th><th>اقدامات</th></tr></thead><tbody>
            <?php foreach ($users as $user) : $is_full_admin = in_array('administrator', (array) $user->roles, true); ?>
                <tr><td><strong><?php echo esc_html($user->display_name); ?></strong><br><small dir="ltr"><?php echo esc_html($user->user_login); ?> · <?php echo esc_html($user->user_email); ?></small></td><td><?php echo esc_html($is_full_admin ? 'مدیر وردپرس' : 'مدیر فروشگاه ایرن'); ?></td><td><div class="iren-table-actions">
                    <details><summary>تغییر گذرواژه</summary><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" class="iren-admin-form"><?php wp_nonce_field('iren_reset_password_' . $user->ID); ?><input type="hidden" name="action" value="iren_reset_password"><input type="hidden" name="user_id" value="<?php echo esc_attr($user->ID); ?>"><label>گذرواژه جدید<input required type="password" name="new_password" minlength="8" dir="ltr"></label><button class="button">ذخیره گذرواژه</button></form></details>
                    <details><summary>تغییر نام کاربری</summary><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" class="iren-admin-form"><?php wp_nonce_field('iren_change_username_' . $user->ID); ?><input type="hidden" name="action" value="iren_change_username"><input type="hidden" name="user_id" value="<?php echo esc_attr($user->ID); ?>"><label>گذرواژه مدیر فعلی<input required type="password" name="current_password" dir="ltr" autocomplete="current-password"></label><label>نام کاربری جدید<input required name="new_username" dir="ltr" value="<?php echo esc_attr($user->user_login); ?>"></label><button class="button">تغییر نام کاربری</button></form></details>
                    <?php if ($user->ID !== get_current_user_id()) : ?><form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" onsubmit="return confirm('این مدیر حذف شود؟');"><?php wp_nonce_field('iren_delete_admin_' . $user->ID); ?><input type="hidden" name="action" value="iren_delete_admin"><input type="hidden" name="user_id" value="<?php echo esc_attr($user->ID); ?>"><button class="button button-link-delete">حذف</button></form><?php endif; ?>
                </div></td></tr>
            <?php endforeach; ?>
            </tbody></table></div></section>
        </div>
        <?php
    }

    private static function can_manage_target($user_id)
    {
        $user = get_userdata($user_id);
        if (!$user) {
            return false;
        }
        if (in_array('administrator', (array) $user->roles, true) && !current_user_can('manage_options')) {
            return false;
        }
        return current_user_can('iren_manage_admins') || current_user_can('manage_options');
    }

    public static function save_admin()
    {
        self::check_admin_manager();
        check_admin_referer('iren_save_admin');
        $login = sanitize_user(wp_unslash($_POST['user_login'] ?? ''), true);
        $email = sanitize_email(wp_unslash($_POST['user_email'] ?? ''));
        $name = sanitize_text_field(wp_unslash($_POST['display_name'] ?? ''));
        $password = (string) wp_unslash($_POST['password'] ?? '');
        $confirm = (string) wp_unslash($_POST['password_confirm'] ?? '');
        if (!$login || !is_email($email) || !$name || strlen($password) < 8 || $password !== $confirm || username_exists($login) || email_exists($email)) {
            self::redirect('iren-belt-admins', '', 'اطلاعات مدیر را کامل و یکسان وارد کنید؛ نام کاربری و ایمیل تکراری نباشد.');
        }
        $user_id = wp_insert_user(array('user_login' => $login, 'user_email' => $email, 'display_name' => $name, 'first_name' => $name, 'user_pass' => $password, 'role' => 'iren_admin'));
        if (is_wp_error($user_id)) {
            self::redirect('iren-belt-admins', '', $user_id->get_error_message());
        }
        self::redirect('iren-belt-admins', 'مدیر فروشگاه ساخته شد.');
    }

    public static function delete_admin()
    {
        self::check_admin_manager();
        $user_id = absint($_POST['user_id'] ?? 0);
        check_admin_referer('iren_delete_admin_' . $user_id);
        if ($user_id === get_current_user_id() || !self::can_manage_target($user_id)) {
            self::redirect('iren-belt-admins', '', 'شما نمی‌توانید این حساب را حذف کنید.');
        }
        if (Iren_Belt_Colleagues::user_has_role($user_id, 'administrator')) {
            $administrators = get_users(array('role' => 'administrator', 'fields' => 'ID'));
            if (count($administrators) <= 1) {
                self::redirect('iren-belt-admins', '', 'نمی‌توانید آخرین مدیر وردپرس را حذف کنید.');
            }
        }
        require_once ABSPATH . 'wp-admin/includes/user.php';
        if (!wp_delete_user($user_id, get_current_user_id())) {
            self::redirect('iren-belt-admins', '', 'حذف کاربر موفق نبود.');
        }
        self::redirect('iren-belt-admins', 'مدیر حذف شد.');
    }

    public static function reset_password()
    {
        self::check_admin_manager();
        $user_id = absint($_POST['user_id'] ?? 0);
        check_admin_referer('iren_reset_password_' . $user_id);
        if (!self::can_manage_target($user_id)) {
            self::redirect('iren-belt-admins', '', 'اجازه تغییر گذرواژه این حساب را ندارید.');
        }
        $password = (string) wp_unslash($_POST['new_password'] ?? '');
        if (strlen($password) < 8) {
            self::redirect('iren-belt-admins', '', 'گذرواژه باید حداقل ۸ کاراکتر باشد.');
        }
        wp_set_password($password, $user_id);
        self::redirect('iren-belt-admins', 'گذرواژه کاربر به‌روزرسانی شد.');
    }

    public static function change_username()
    {
        self::check_admin_manager();
        $user_id = absint($_POST['user_id'] ?? 0);
        check_admin_referer('iren_change_username_' . $user_id);
        if (!self::can_manage_target($user_id)) {
            self::redirect('iren-belt-admins', '', 'اجازه تغییر نام کاربری این حساب را ندارید.');
        }
        $actor = wp_get_current_user();
        $current = (string) wp_unslash($_POST['current_password'] ?? '');
        if (!wp_check_password($current, $actor->user_pass, $actor->ID)) {
            self::redirect('iren-belt-admins', '', 'گذرواژه مدیر فعلی درست نیست.');
        }
        $target = get_userdata($user_id);
        $new_login = sanitize_user(wp_unslash($_POST['new_username'] ?? ''), true);
        if (!$target || !$new_login) {
            self::redirect('iren-belt-admins', '', 'نام کاربری جدید معتبر نیست.');
        }
        if ($new_login === $target->user_login) {
            self::redirect('iren-belt-admins', 'نام کاربری تغییر نکرد.');
        }
        if (username_exists($new_login)) {
            self::redirect('iren-belt-admins', '', 'این نام کاربری قبلاً ثبت شده است.');
        }
        global $wpdb;
        $updated = $wpdb->update(
            $wpdb->users,
            array('user_login' => $new_login, 'user_nicename' => sanitize_title($new_login)),
            array('ID' => $user_id),
            array('%s', '%s'),
            array('%d')
        );
        if (false === $updated) {
            self::redirect('iren-belt-admins', '', 'تغییر نام کاربری در دیتابیس انجام نشد.');
        }
        clean_user_cache($user_id);
        do_action('iren_belt_admin_username_changed', $user_id, $target->user_login, $new_login);
        self::redirect('iren-belt-admins', 'نام کاربری مدیر به‌روزرسانی شد.');
    }

    public static function own_password()
    {
        self::check_manage();
        check_admin_referer('iren_own_password');
        $user = wp_get_current_user();
        $current = (string) wp_unslash($_POST['current_password'] ?? '');
        $new = (string) wp_unslash($_POST['new_password'] ?? '');
        $confirm = (string) wp_unslash($_POST['confirm_password'] ?? '');
        if (!wp_check_password($current, $user->user_pass, $user->ID) || strlen($new) < 8 || $new !== $confirm) {
            self::redirect('iren-belt-admins', '', 'گذرواژه فعلی درست نیست یا گذرواژه جدید معتبر نیست.');
        }
        wp_set_password($new, $user->ID);
        wp_logout();
        wp_safe_redirect(home_url('/iren-login/?iren_password=changed'));
        exit;
    }
}
