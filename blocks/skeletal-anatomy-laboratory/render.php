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
	<template data-disclosure="related"><?php echo \SystemRad\Disclosure::render( '<details hidden><summary>Related anatomy</summary><ul></ul></details>' ); ?></template>
	<template data-disclosure="source"><?php echo \SystemRad\Disclosure::render( '<details class="source"><summary>Model Info &amp; Data Sources</summary><p>BodyParts3D 4.0 · PART-OF. The publisher reports 99% polygon reduction. Position data use float32 precision with display normals. Original materials are omitted. The distal radius and ulna show the uncapped distal 30% along native Z. Both sides are supplied. Specimen independence is unknown.</p><p>Fixed pose for exploration. Independent anatomical qualification is pending. View changes move the camera only. No clinical projections. Pins mark approximate teaching locations on a general model. The model does not support clinical measurement. Cyan marks a local teaching region. Its edges do not establish exact anatomical transitions. Wrist context excludes cartilage and the articular disc. No direct ulna–carpus articulation is implied. In Joints, cyan identifies participants. A ring marks an approximate region between bone ends in eligible views. It does not trace cartilage, a joint space or a surface.</p><p class="credit"></p></details>' ); ?></template>
	<div data-host <?php if ( isset( Regional::FAMILIES[ $region ] ) ) : ?>data-family<?php endif; ?> data-label="<?php echo esc_attr( $label ); ?>" data-region="<?php echo esc_attr( $region ); ?>"></div>
</section>
