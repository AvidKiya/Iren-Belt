<?php
if (!defined('ABSPATH')) {
    exit;
}
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>ورود مدیریت | <?php echo esc_html(iren_belt_option('site_name', 'Iren Belt')); ?></title>
    <link rel="stylesheet" href="<?php echo esc_url(IREN_BELT_PLUGIN_URL . 'assets/login.css'); ?>">
    <?php wp_head(); ?>
</head>
<body <?php body_class('iren-login-body'); ?>>
<?php wp_body_open(); ?>
<main class="iren-login-shell">
    <section class="iren-login-card">
        <img class="iren-login-logo" src="<?php echo esc_url(IREN_BELT_PLUGIN_URL . 'assets/images/iren-belt-logo-gold.svg'); ?>" alt="کمربند ایرن">
        <p class="iren-login-kicker">پنل مستقل مدیریت</p>
        <h1>ورود مدیران ایرن</h1>
        <p>برای مدیریت کاتالوگ، همکاران و سفارش‌ها وارد شوید.</p>
        <?php if (!empty($error)) : ?><div class="iren-login-error" role="alert"><?php echo esc_html($error); ?></div><?php endif; ?>
        <?php if (isset($_GET['iren_password']) && $_GET['iren_password'] === 'changed') : ?><div class="iren-login-success">گذرواژه تغییر کرد؛ با گذرواژه جدید وارد شوید.</div><?php endif; ?>
        <form method="post" class="iren-login-form">
            <?php wp_nonce_field('iren_admin_login', 'iren_admin_login_nonce'); ?>
            <label>نام کاربری<input type="text" name="log" required autocomplete="username" dir="ltr"></label>
            <label>گذرواژه<input type="password" name="pwd" required autocomplete="current-password" dir="ltr"></label>
            <label class="iren-login-remember"><input type="checkbox" name="rememberme" value="1"> مرا به خاطر بسپار</label>
            <button type="submit">ورود به پنل</button>
        </form>
        <a class="iren-login-back" href="<?php echo esc_url(home_url('/')); ?>">← بازگشت به فروشگاه</a>
    </section>
</main>
<?php wp_footer(); ?>
</body>
</html>
