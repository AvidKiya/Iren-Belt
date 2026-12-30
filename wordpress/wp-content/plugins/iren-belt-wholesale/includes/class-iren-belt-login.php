<?php

if (!defined('ABSPATH')) {
    exit;
}

class Iren_Belt_Login
{
    public static function init()
    {
        add_action('init', array(__CLASS__, 'rewrite'));
        add_filter('query_vars', array(__CLASS__, 'query_var'));
        add_action('template_redirect', array(__CLASS__, 'render'));
    }

    public static function rewrite()
    {
        add_rewrite_tag('%iren_login%', '1');
        add_rewrite_rule('^iren-login/?$', 'index.php?iren_login=1', 'top');
    }

    public static function query_var($vars)
    {
        $vars[] = 'iren_login';
        return $vars;
    }

    public static function render()
    {
        if (!get_query_var('iren_login')) {
            return;
        }
        $error = '';
        if (is_user_logged_in() && iren_belt_current_user_can_manage()) {
            wp_safe_redirect(admin_url('admin.php?page=iren-belt'));
            exit;
        }
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $nonce = isset($_POST['iren_admin_login_nonce']) ? sanitize_text_field(wp_unslash($_POST['iren_admin_login_nonce'])) : '';
            if (!wp_verify_nonce($nonce, 'iren_admin_login')) {
                $error = 'اعتبار فرم منقضی شده است.';
            } else {
                $credentials = array(
                    'user_login' => sanitize_user(wp_unslash($_POST['log'] ?? ''), true),
                    'user_password' => (string) wp_unslash($_POST['pwd'] ?? ''),
                    'remember' => !empty($_POST['rememberme']),
                );
                $user = wp_signon($credentials, is_ssl());
                if (is_wp_error($user)) {
                    $error = 'نام کاربری یا گذرواژه صحیح نیست.';
                } elseif (!iren_belt_current_user_can_manage($user->ID)) {
                    wp_logout();
                    $error = 'این حساب دسترسی مدیریت ندارد. همکاران از حساب کاربری فروشگاه استفاده کنند.';
                } else {
                    wp_safe_redirect(admin_url('admin.php?page=iren-belt'));
                    exit;
                }
            }
        }
        include IREN_BELT_PLUGIN_DIR . 'templates/login.php';
        exit;
    }
}
