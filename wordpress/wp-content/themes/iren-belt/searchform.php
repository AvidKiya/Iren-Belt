<?php
if (!defined('ABSPATH')) {
    exit;
}
?>
<form role="search" method="get" class="iren-search-form" action="<?php echo esc_url(home_url('/')); ?>">
    <?php if (class_exists('WooCommerce')) : ?><input type="hidden" name="post_type" value="product"><?php endif; ?>
    <label><span class="screen-reader-text">جستجو</span><input type="search" name="s" value="<?php echo esc_attr(get_search_query()); ?>" placeholder="جستجوی محصول..."></label>
    <button type="submit">جستجو</button>
</form>
