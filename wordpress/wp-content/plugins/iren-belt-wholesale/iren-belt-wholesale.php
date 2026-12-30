<?php
/**
 * Plugin Name:       Iren Belt Store Manager & Wholesale
 * Description:       Independent Iren Belt store settings, colleague approval, wholesale pricing and WooCommerce order tools.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      8.0
 * Author:            Iren Belt
 * Text Domain:       iren-belt
 */

if (!defined('ABSPATH')) {
    exit;
}

define('IREN_BELT_PLUGIN_FILE', __FILE__);
define('IREN_BELT_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('IREN_BELT_PLUGIN_URL', plugin_dir_url(__FILE__));

require_once IREN_BELT_PLUGIN_DIR . 'includes/class-iren-belt-colleagues.php';
require_once IREN_BELT_PLUGIN_DIR . 'includes/class-iren-belt-product-fields.php';
require_once IREN_BELT_PLUGIN_DIR . 'includes/class-iren-belt-settings.php';
require_once IREN_BELT_PLUGIN_DIR . 'includes/class-iren-belt-admin.php';
require_once IREN_BELT_PLUGIN_DIR . 'includes/class-iren-belt-login.php';

if (!function_exists('iren_belt_option')) {
    function iren_belt_option($key, $default = '')
    {
        $settings = get_option('iren_belt_settings', array());
        return is_array($settings) && array_key_exists($key, $settings) ? $settings[$key] : $default;
    }
}

if (!function_exists('iren_belt_current_user_can_manage')) {
    function iren_belt_current_user_can_manage($user_id = 0)
    {
        $user_id = $user_id ? $user_id : get_current_user_id();
        if (!$user_id) {
            return false;
        }
        $user = get_userdata($user_id);
        if (!$user) {
            return false;
        }
        return in_array('administrator', (array) $user->roles, true)
            || in_array('iren_admin', (array) $user->roles, true)
            || user_can($user, 'iren_manage_store');
    }
}

function iren_belt_activate()
{
    Iren_Belt_Colleagues::activate();
    Iren_Belt_Settings::activate();
    Iren_Belt_Login::rewrite();
    flush_rewrite_rules();
}

function iren_belt_deactivate()
{
    flush_rewrite_rules();
}

register_activation_hook(__FILE__, 'iren_belt_activate');
register_deactivation_hook(__FILE__, 'iren_belt_deactivate');

function iren_belt_bootstrap()
{
    Iren_Belt_Colleagues::init();
    Iren_Belt_Product_Fields::init();
    Iren_Belt_Settings::init();
    Iren_Belt_Admin::init();
    Iren_Belt_Login::init();
}
add_action('plugins_loaded', 'iren_belt_bootstrap', 20);
