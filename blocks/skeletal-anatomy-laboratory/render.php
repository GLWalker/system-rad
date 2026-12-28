<?php
/** Regional anatomy instrument. */
use SystemRad\Anatomy\Regional;
use SystemRad\SkeletalAnatomyLaboratoryModule as Laboratory;

defined( 'ABSPATH' ) || exit;

if ( wp_is_serving_rest_request() || ! is_singular( 'page' ) ) {
	return;
}
$page_id = get_queried_object_id();
$status  = get_post_status( $page_id );
if ( 'publish' !== $status && ( ! in_array( $status, [ 'private', 'draft' ], true ) || ! current_user_can( 'edit_post', $page_id ) ) ) {
	return;
}
$raw = $block->parsed_block['attrs'] ?? $attributes ?? [];
$region = array_key_exists( 'region', $raw ) ? $raw['region'] : 'hand-wrist';
if ( ! is_string( $region ) || ! isset( Regional::LABELS[ $region ] ) ) {
	return;
}
$label = Regional::LABELS[ $region ];
$initial = Regional::views( $region )[0];
?>
<section <?php echo get_block_wrapper_attributes( [ 'class' => 'sr-hand-wrist' ] ); ?>>
	<div class="references">
		<h2><?php echo esc_attr( $label ); ?></h2>
		<p class="status" role="status"></p>
		<noscript><?php esc_html_e( 'JavaScript is disabled. Choose a static reference.', 'system-rad' ); ?></noscript>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php', 'relative' ) ); ?>">
			<input type="hidden" name="action" value="<?php echo esc_attr( Laboratory::ACTION ); ?>">
			<input type="hidden" name="region" value="<?php echo esc_attr( $region ); ?>">
			<button name="resource" value="still/right/<?php echo esc_attr( $initial ); ?>"><?php esc_html_e( 'Right · static', 'system-rad' ); ?></button>
			<button name="resource" value="still/left/<?php echo esc_attr( $initial ); ?>"><?php esc_html_e( 'Left · static', 'system-rad' ); ?></button>
		</form>
		<small><?php esc_html_e( 'Provisional model · Fixed pose · No clinical interpretation', 'system-rad' ); ?></small>
	</div>
	<div data-host <?php if ( isset( Regional::FAMILIES[ $region ] ) ) : ?>data-family<?php endif; ?> data-label="<?php echo esc_attr( $label ); ?>" data-region="<?php echo esc_attr( $region ); ?>"></div>
</section>
