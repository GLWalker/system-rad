<?php
/**
 * Bench instruments for the active experiment.
 *
 * @package SystemRad
 */

defined( 'ABSPATH' ) || exit;
?>
<div class="sr-em__instruments"
	data-cancelled="<?php esc_attr_e( 'Fields cancel', 'system-rad' ); ?>"
	data-absent="<?php esc_attr_e( 'No field', 'system-rad' ); ?>"
	data-masked="<?php esc_attr_e( 'Inside or on wire', 'system-rad' ); ?>"
	data-hidden="<?php esc_attr_e( 'Hidden', 'system-rad' ); ?>"
	data-ring="<?php esc_attr_e( 'Ring', 'system-rad' ); ?>"
	data-center="<?php esc_attr_e( 'of center', 'system-rad' ); ?>"
	data-off="<?php esc_attr_e( 'No driven field', 'system-rad' ); ?>">
	<?php if ( ! $wire ) : ?>
		<div class="sr-em__profile">
			<div class="sr-em__caption">
				<strong><?php esc_html_e( 'Axial field Bₓ · mT', 'system-rad' ); ?></strong>
				<span data-reference hidden><?php esc_html_e( 'Air-core reference', 'system-rad' ); ?></span>
				<span data-percent></span>
			</div>
			<div class="sr-em__plot" data-plot tabindex="0" role="slider" aria-label="<?php esc_attr_e( 'Probe position on the axial field profile, centimetres', 'system-rad' ); ?>" aria-valuemin="-22" aria-valuemax="22" aria-valuenow="0">
				<svg viewBox="76 0 616 100" preserveAspectRatio="none" aria-hidden="true">
					<path class="sr-em__mesh" d="M76 0H692V100H76ZM104 0V100M244 0V100M384 0V100M524 0V100M664 0V100M76 25H692M76 75H692"/>
					<path class="sr-em__origin" d="M76 50H692"/>
					<path data-area/>
					<path data-curve/>
					<path data-half hidden/>
				</svg>
				<span class="sr-em__y" aria-hidden="true"><span data-high></span><span>0</span><span data-low></span></span>
				<span data-cursor aria-hidden="true"><i></i></span>
				<div class="sr-em__x" aria-hidden="true"><span>−20</span><span>−10</span><span>0</span><span>10</span><span>20</span></div>
			</div>
			<div class="sr-em__position">
				<span><?php esc_html_e( 'Position x (cm)', 'system-rad' ); ?></span>
				<strong data-position></strong>
			</div>
		</div>
	<?php endif; ?>
	<div class="sr-em__strip">
		<div class="sr-em__gauge">
			<div class="sr-em__caption">
				<strong><?php echo $wire ? esc_html__( 'Current I', 'system-rad' ) : esc_html__( 'Probe Bₓ', 'system-rad' ); ?></strong>
				<?php if ( $wire ) : ?>
					<span><?php esc_html_e( 'Set', 'system-rad' ); ?> <span data-set></span></span>
				<?php else : ?>
					<span data-reference hidden><?php esc_html_e( 'Air-core reference', 'system-rad' ); ?></span>
				<?php endif; ?>
				<b data-signed></b>
			</div>
			<div class="sr-em__scale" aria-hidden="true"><i data-pointer></i></div>
			<div class="sr-em__limits">
				<span><b data-minus></b> <?php echo $wire ? esc_html__( 'into screen', 'system-rad' ) : esc_html__( 'left', 'system-rad' ); ?></span>
				<span>0</span>
				<span><b data-plus></b> <?php echo $wire ? esc_html__( 'out of screen', 'system-rad' ) : esc_html__( 'right', 'system-rad' ); ?></span>
			</div>
		</div>
		<div class="sr-em__actions">
			<button type="button" role="switch" aria-checked="false" aria-label="<?php esc_attr_e( 'Power', 'system-rad' ); ?>" data-power></button>
			<button type="button" data-reverse><?php esc_html_e( 'Reverse current', 'system-rad' ); ?></button>
		</div>
	</div>
	<?php if ( $wire ) : ?>
		<div class="sr-em__comparison">
			<div class="sr-em__caption">
				<strong><?php esc_html_e( 'Probe', 'system-rad' ); ?> <span data-position></span></strong>
				<span class="sr-em__result">
					<svg data-direction hidden aria-hidden="true" viewBox="-12 -12 24 24"><path d="M-9 0H9M2-7 9 0 2 7"/></svg>
					<b data-result></b>
				</span>
			</div>
			<div class="sr-em__vectors" data-vectors>
				<?php foreach ( array( 'wire' => __( 'Wire', 'system-rad' ), 'ref' => __( 'Reference', 'system-rad' ), 'sum' => __( 'Total', 'system-rad' ) ) as $key => $label ) : ?>
					<div data-vector="<?php echo esc_attr( $key ); ?>">
						<svg viewBox="-42 -42 84 84" aria-hidden="true">
							<circle r="36" class="sr-em__mesh"/>
							<path class="sr-em__mesh" d="M-40 0H40M0-40V40"/>
							<circle r="2.8" fill="currentColor"/>
							<path data-arrow/>
						</svg>
						<span><?php echo esc_html( $label ); ?></span>
						<b></b>
					</div>
				<?php endforeach; ?>
			</div>
			<div class="sr-em__caption">
				<span data-scale></span>
				<span><?php esc_html_e( 'Compass', 'system-rad' ); ?> <strong data-bearing></strong></span>
			</div>
		</div>
	<?php endif; ?>
	<div class="sr-em__activity">
		<div class="sr-em__caption">
			<strong><?php echo $wire ? esc_html__( 'Can you cancel the field at the probe?', 'system-rad' ) : esc_html__( 'Where is the field half as strong?', 'system-rad' ); ?></strong>
			<button type="button" data-challenge aria-pressed="false">
				<span><?php esc_html_e( 'Try challenge', 'system-rad' ); ?></span>
				<span hidden><?php esc_html_e( 'Return to Experiment', 'system-rad' ); ?></span>
			</button>
		</div>
		<div data-task hidden>
			<?php
			$messages = $wire ? array(
				'goal'       => __( 'Oppose the reference with a powered wire. Aim for a total at or below 1 pT.', 'system-rad' ),
				'farther'    => __( 'The fields cancel here. Move the probe farther right along the horizontal axis. Can you restore cancellation by changing only the current?', 'system-rad' ),
				'left'       => __( 'The fields cancel here. Move the probe farther left along the horizontal axis. Can you restore cancellation by changing only the current?', 'system-rad' ),
				'closer'     => __( 'The fields cancel here at maximum current. Move closer to the wire on the same side, for example to 3 cm. Can you restore cancellation by reducing the current?', 'system-rad' ),
				'away'       => __( 'Choose a point farther from the wire than the first balance, up to 5 cm away.', 'system-rad' ),
				'nearer'     => __( 'Choose a closer point on the same side of the wire, such as 3 cm away.', 'system-rad' ),
				'restore'    => __( 'Keep the wire powered, the reference on and the probe visible outside the wire.', 'system-rad' ),
				'horizontal' => __( 'Set Probe Y to zero and stay on the original side of the wire.', 'system-rad' ),
				'range'      => __( 'The current limit is 5 A. Move within 5 cm of the wire on the horizontal axis.', 'system-rad' ),
				'move'       => __( 'You found a balance by moving the probe. First find a nonzero reading, then hold the probe still and adjust only the current.', 'system-rad' ),
				'adjust'     => __( 'Keep the probe here. Adjust only the current until the wire field balances the reference.', 'system-rad' ),
				'reduce'     => __( 'Hold the probe here. Try a smaller current than at the first balance.', 'system-rad' ),
				'increased'  => __( 'Challenge complete. You increased the distance and the current by the same proportion. The wire’s field once again balances the reference field.', 'system-rad' ),
				'decreased'  => __( 'Challenge complete. You decreased the distance and the current by the same proportion. The wire’s field once again balances the reference field.', 'system-rad' ),
			) : array(
				'goal'     => __( 'In air, move the probe to about half of the nonzero center field. The dashed line marks half when powered in air.', 'system-rad' ),
				'reverse'  => __( 'Keep the probe here and reverse the current. What changes?', 'system-rad' ),
				'reversed' => __( 'Challenge complete. The poles switched and the field reversed. Its strength here stayed the same.', 'system-rad' ),
			);
			?>
			<p data-progress role="status" aria-atomic="true" data-messages="<?php echo esc_attr( wp_json_encode( $messages ) ); ?>"></p>
			<?php ob_start(); ?>
			<details>
				<summary><?php esc_html_e( 'Hint', 'system-rad' ); ?></summary>
				<p><?php echo $wire ? esc_html__( 'At 2 cm right, inward current points the wire field down. After balancing it, try 3 cm right. A larger distance needs a larger current magnitude, and a smaller distance needs less.', 'system-rad' ) : esc_html__( 'About half means 47–53% of the center magnitude so you can reach it in 1 mm steps. Try a winding end. After reversing, explore the matching point on the other side.', 'system-rad' ); ?></p>
			</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
			<button type="button" data-again><?php esc_html_e( 'Try Again', 'system-rad' ); ?></button>
		</div>
	</div>
</div>
