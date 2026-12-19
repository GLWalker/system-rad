<?php defined( 'ABSPATH' ) || exit; ?>
<div <?php echo get_block_wrapper_attributes( array( 'class' => 'sr-diagnostic' ) ); ?>>
	<p><?php esc_html_e( 'System Rad module ready', 'system-rad' ); ?></p>
	<button type="button" class="sr-diagnostic-check" hidden>
		<?php esc_html_e( 'Check interaction', 'system-rad' ); ?>
	</button>
	<span class="sr-diagnostic-status" role="status" data-message="<?php esc_attr_e( 'Interaction works.', 'system-rad' ); ?>"></span>
</div>
