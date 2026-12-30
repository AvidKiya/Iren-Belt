<?php
if (!defined('ABSPATH')) {
    exit;
}
get_header();
?>
<main id="iren-main" class="iren-main iren-inner-main">
    <div class="iren-container">
        <?php while (have_posts()) : the_post(); ?>
            <article <?php post_class('iren-single-post iren-page'); ?>>
                <header class="iren-page-heading"><span class="iren-eyebrow">Iren Belt</span><h1><?php the_title(); ?></h1></header>
                <?php if (has_post_thumbnail()) : ?><div class="iren-single-thumbnail"><?php the_post_thumbnail('large'); ?></div><?php endif; ?>
                <div class="iren-single-content"><?php the_content(); ?></div>
                <?php
                wp_link_pages(array('before' => '<div class="iren-page-links">', 'after' => '</div>'));
                if (comments_open() || get_comments_number()) {
                    comments_template();
                }
                ?>
            </article>
        <?php endwhile; ?>
    </div>
</main>
<?php get_footer(); ?>
