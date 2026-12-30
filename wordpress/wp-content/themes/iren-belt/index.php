<?php
if (!defined('ABSPATH')) {
    exit;
}
get_header();
?>
<main id="iren-main" class="iren-main iren-inner-main">
    <div class="iren-container">
        <?php if (is_singular()) : ?>
            <?php while (have_posts()) : the_post(); ?>
                <article <?php post_class('iren-single-post'); ?>>
                    <header class="iren-page-heading"><span class="iren-eyebrow">Iren Belt</span><h1><?php the_title(); ?></h1></header>
                    <?php if (has_post_thumbnail()) : ?><div class="iren-single-thumbnail"><?php the_post_thumbnail('large'); ?></div><?php endif; ?>
                    <div class="iren-single-content"><?php the_content(); ?></div>
                    <?php if (comments_open() || get_comments_number()) : ?><?php comments_template(); ?><?php endif; ?>
                </article>
            <?php endwhile; ?>
        <?php else : ?>
            <header class="iren-page-heading"><span class="iren-eyebrow">Iren Belt</span><h1><?php echo is_search() ? 'جستجو در فروشگاه' : (is_home() && !is_front_page() ? 'وبلاگ ایرن' : get_the_archive_title()); ?></h1></header>
            <?php if (have_posts()) : ?>
                <div class="iren-post-grid">
                    <?php while (have_posts()) : the_post(); ?>
                        <article <?php post_class('iren-post-card'); ?>>
                            <?php if (has_post_thumbnail()) : ?><a href="<?php the_permalink(); ?>"><?php the_post_thumbnail('iren-card'); ?></a><?php endif; ?>
                            <div class="iren-post-card-body"><span class="iren-eyebrow"><?php echo esc_html(get_the_date()); ?></span><h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2><div><?php the_excerpt(); ?></div><a class="iren-text-link" href="<?php the_permalink(); ?>">ادامه مطلب ←</a></div>
                        </article>
                    <?php endwhile; ?>
                </div>
                <?php the_posts_pagination(array('mid_size' => 2, 'prev_text' => '←', 'next_text' => '→')); ?>
            <?php else : ?>
                <div class="iren-empty"><h2>مطلبی یافت نشد</h2><p>عبارت دیگری جستجو کنید یا به فروشگاه ایرن سر بزنید.</p><a class="iren-button" href="<?php echo esc_url(iren_belt_theme_shop_url()); ?>">رفتن به فروشگاه</a></div>
            <?php endif; ?>
        <?php endif; ?>
    </div>
</main>
<?php get_footer(); ?>
