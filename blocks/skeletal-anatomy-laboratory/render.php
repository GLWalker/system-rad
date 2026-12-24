<?php
/** Owner-local hand and wrist instrument. */
use SystemRad\SkeletalAnatomyLaboratoryModule as Laboratory;

defined( 'ABSPATH' ) || exit;

if ( ! Laboratory::allowed() || wp_is_serving_rest_request() || ! is_singular( 'page' )
	|| ! in_array( get_post_status( get_queried_object_id() ), [ 'private', 'draft' ], true )
	|| ! current_user_can( 'edit_post', get_queried_object_id() ) ) {
	return;
}
?>
<section <?php echo get_block_wrapper_attributes( [ 'class' => 'sr-hand-wrist' ] ); ?>>
	<div class="welcome">
		<p class="over"><?php esc_html_e( 'WSFive / Skeletal anatomy', 'system-rad' ); ?></p>
		<h2><?php esc_html_e( 'Hand & wrist', 'system-rad' ); ?></h2>
		<p><?php esc_html_e( 'Inspect 27 hand bones and two distal forearm segments on either side. Explore the bone directory or choose Identify for unscored practice.', 'system-rad' ); ?></p>
		<button type="button" class="action" data-start hidden><?php esc_html_e( 'Explore in 3D', 'system-rad' ); ?></button>
		<p class="status" role="status"></p>
		<noscript><?php esc_html_e( 'JavaScript is disabled. Choose a static reference.', 'system-rad' ); ?></noscript>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php', 'relative' ) ); ?>">
			<input type="hidden" name="action" value="<?php echo esc_attr( Laboratory::ACTION ); ?>">
			<input type="hidden" name="_wpnonce" value="<?php echo esc_attr( wp_create_nonce( Laboratory::ACTION ) ); ?>">
			<button name="resource" value="still/right/dorsal"><?php esc_html_e( 'Right hand · static', 'system-rad' ); ?></button>
			<button name="resource" value="still/left/dorsal"><?php esc_html_e( 'Left hand · static', 'system-rad' ); ?></button>
		</form>
		<small><?php esc_html_e( 'Private review · Fixed pose · No clinical interpretation', 'system-rad' ); ?></small>
	</div>
	<div data-host></div>
</section>
