<?php
if (!defined('ABSPATH')) {
    exit;
}
get_header();
?>
<main id="iren-main" class="iren-main iren-woocommerce-main">
    <div class="iren-container">
        <?php woocommerce_content(); ?>
    </div>
</main>
<?php
get_footer();
