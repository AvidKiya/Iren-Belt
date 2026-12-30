<?php
if (!defined('ABSPATH')) {
    exit;
}
get_header();
?>
<main id="iren-main" class="iren-main iren-inner-main">
    <div class="iren-container">
        <header class="iren-page-heading"><span class="iren-eyebrow">Iren Belt</span><h1>نتایج جستجو: <?php echo esc_html(get_search_query()); ?></h1></header>
        <?php get_search_form(); ?>
        <?php if (have_posts()) : ?>
            <div class="iren-post-grid">
                <?php while (have_posts()) : the_post(); ?>
                    <article <?php post_class('iren-post-card'); ?>>
                        <?php if (has_post_thumbnail()) : ?><a href="<?php the_permalink(); ?>"><?php the_post_thumbnail('iren-card'); ?></a><?php endif; ?>
                        <div class="iren-post-card-body"><span class="iren-eyebrow"><?php echo esc_html(get_post_type() === 'product' ? 'محصول' : 'مطلب'); ?></span><h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2><div><?php the_excerpt(); ?></div><a class="iren-text-link" href="<?php the_permalink(); ?>">مشاهده ←</a></div>
                    </article>
                <?php endwhile; ?>
            </div>
            <?php the_posts_pagination(array('mid_size' => 2, 'prev_text' => '←', 'next_text' => '→')); ?>
        <?php else : ?>
            <div class="iren-empty"><h2>نتیجه‌ای یافت نشد</h2><p>عبارت دیگری جستجو کنید.</p></div>
        <?php endif; ?>
    </div>
</main>
<?php get_footer(); ?>
