<?php
/**
 * Steady-current workbench.
 *
 * @package SystemRad
 */

defined( 'ABSPATH' ) || exit;

$id    = wp_unique_id( 'sr-em-' );
$modes = array(
	'wire' => __( 'Oersted’s Experiment', 'system-rad' ),
	'coil' => __( 'Solenoid', 'system-rad' ),
);

$slider = static function ( $key, $name, $min, $max, $step, $value, $unit = ' cm' ) {
	?>
	<label class="sr-em__range">
		<?php echo esc_html( $name ); ?>
		<span aria-hidden="true" data-value="<?php echo esc_attr( $key ); ?>"></span>
		<input type="range" data-input="<?php echo esc_attr( $key ); ?>" data-unit="<?php echo esc_attr( $unit ); ?>"
			min="<?php echo esc_attr( $min ); ?>" max="<?php echo esc_attr( $max ); ?>" step="<?php echo esc_attr( $step ); ?>" value="<?php echo esc_attr( $value ); ?>">
	</label>
	<?php
};
$toggle = static function ( $key, $name ) {
	?>
	<label><input type="checkbox" data-input="<?php echo esc_attr( $key ); ?>" checked> <?php echo esc_html( $name ); ?></label>
	<?php
};
?>
<section <?php echo get_block_wrapper_attributes( array( 'class' => 'sr-em', 'aria-labelledby' => $id . '-title' ) ); ?>>
	<header class="sr-em__header">
		<div>
			<h2 id="<?php echo esc_attr( $id . '-title' ); ?>"><?php esc_html_e( 'Electromagnetic Induction Laboratory', 'system-rad' ); ?></h2>
			<p data-mode-title><?php esc_html_e( 'Magnetic fields from steady currents', 'system-rad' ); ?></p>
		</div>
		<button type="button" data-reset hidden><?php esc_html_e( 'Reset', 'system-rad' ); ?></button>
	</header>
	<div data-static class="sr-em__static">
		<p><?php esc_html_e( 'A nearby compass responds to the combined field of the wire and its surroundings. At 2 cm from a long straight wire, a 2 A current produces a circular field of about 20 µT. Reverse the current and the field reverses.', 'system-rad' ); ?></p>
		<p><?php esc_html_e( 'Wind the wire into a solenoid. For 200 turns, 20 cm length, 2 cm radius and 2 A, the air-core center field is about 2.46 mT. Viewed end-on, counterclockwise conventional current marks the north end. Enable JavaScript to move the instruments and test both experiments.', 'system-rad' ); ?></p>
	</div>
	<div role="tablist" aria-label="<?php esc_attr_e( 'Experiments', 'system-rad' ); ?>" hidden>
		<?php foreach ( $modes as $mode => $name ) : ?>
			<button type="button" role="tab" id="<?php echo esc_attr( "$id-$mode-tab" ); ?>" aria-controls="<?php echo esc_attr( "$id-$mode" ); ?>" data-tab="<?php echo esc_attr( $mode ); ?>" aria-selected="<?php echo 'wire' === $mode ? 'true' : 'false'; ?>" tabindex="<?php echo 'wire' === $mode ? '0' : '-1'; ?>"><?php echo esc_html( $name ); ?></button>
		<?php endforeach; ?>
	</div>
	<?php
	foreach ( $modes as $mode => $name ) :
		$wire     = 'wire' === $mode;
		$prefix   = "$id-$mode";
		$readings = $wire ? array(
			'compass' => __( 'Compass · total field', 'system-rad' ),
			'wire'    => __( 'Probe · wire alone', 'system-rad' ),
			'total'   => __( 'Probe · total field', 'system-rad' ),
		) : array(
			'axis'    => __( 'Air-core Bₓ at probe', 'system-rad' ),
			'density' => __( 'Turn density N/L', 'system-rad' ),
			'poles'   => __( 'Left / right ends', 'system-rad' ),
		);
		?>
		<div role="tabpanel" tabindex="0" aria-labelledby="<?php echo esc_attr( "$prefix-tab" ); ?>" id="<?php echo esc_attr( $prefix ); ?>" data-mode="<?php echo esc_attr( $mode ); ?>" hidden>
			<div class="sr-em__bench">
				<div class="sr-em__workspace">
					<?php require __DIR__ . '/bench.php'; ?>
					<?php require __DIR__ . '/instruments.php'; ?>
					<p class="sr-em__legend" data-legend></p>
					<p class="sr-em__hint">
						<?php if ( $wire ) : ?>
							<?php esc_html_e( 'Drag the compass or probe. The crosshair marks the probe reading. Azimuth starts at 0° to the right and increases counterclockwise. Up is 90°.', 'system-rad' ); ?>
						<?php else : ?>
							<?php esc_html_e( 'Slide the probe along the axis. The winding is simplified. Follow the current around the right end to predict its pole, then reverse it.', 'system-rad' ); ?>
						<?php endif; ?>
					</p>
				</div>
				<div class="sr-em__console">
					<p class="sr-em__current" data-current></p>
					<dl>
						<?php foreach ( $readings as $key => $label ) : ?>
							<div><dt><?php echo esc_html( $label ); ?></dt><dd data-read="<?php echo esc_attr( $key ); ?>"></dd></div>
						<?php endforeach; ?>
					</dl>
					<?php
					$slider( 'amps', __( 'Set current', 'system-rad' ), 0, 5, 0.1, 2, ' A' );
					if ( $wire ) :
						$toggle( 'background', __( 'Reference field · 20 µT up', 'system-rad' ) );
						$toggle( 'lines', __( 'Wire-field circles', 'system-rad' ) );
						?>
						<div class="sr-em__pair">
							<?php
							$toggle( 'compass', __( 'Compass', 'system-rad' ) );
							$toggle( 'probe', __( 'Probe', 'system-rad' ) );
							?>
						</div>
						<?php ob_start(); ?>
						<details>
							<summary><?php esc_html_e( 'Position instruments', 'system-rad' ); ?></summary>
							<?php
							$slider( 'cx', __( 'Compass X', 'system-rad' ), -6, 6, 0.1, 0 );
							$slider( 'cy', __( 'Compass Y', 'system-rad' ), -3.5, 3.5, 0.1, 2 );
							$slider( 'px', __( 'Probe X', 'system-rad' ), -6, 6, 0.1, 2 );
							$slider( 'py', __( 'Probe Y', 'system-rad' ), -3.5, 3.5, 0.1, 0 );
							?>
						</details>
						<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
					<?php else : ?>
						<?php
						$slider( 'turns', __( 'Turns N', 'system-rad' ), 20, 600, 1, 200, '' );
						$slider( 'length', __( 'Winding length L', 'system-rad' ), 4, 36, 0.5, 20 );
						$slider( 'radius', __( 'Radius R', 'system-rad' ), 1, 4, 0.1, 2 );
						$slider( 'x', __( 'Axial probe X', 'system-rad' ), -22, 22, 0.1, 0 );
						?>
						<label class="sr-em__core"><?php esc_html_e( 'Core', 'system-rad' ); ?>
							<select data-input="iron">
								<option value="air"><?php esc_html_e( 'Air', 'system-rad' ); ?></option>
								<option value="iron"><?php esc_html_e( 'Soft iron · qualitative', 'system-rad' ); ?></option>
							</select>
						</label>
						<?php $toggle( 'lines', __( 'Schematic field lines', 'system-rad' ) ); ?>
					<?php endif; ?>
					<p class="sr-em__sr" role="status" data-status></p>
				</div>
			</div>
			<?php ob_start(); ?>
			<details class="sr-em__note">
				<summary><?php esc_html_e( 'Model Info', 'system-rad' ); ?></summary>
				<?php if ( $wire ) : ?>
					<p><?php esc_html_e( 'The wire passes through the compass plane. Point your right thumb along conventional current. Your fingers curl with its magnetic field. A dot means current toward you, a cross means away, and an empty circle means zero current. Electrons in the metal drift opposite conventional current.', 'system-rad' ); ?></p>
					<p><?php esc_html_e( 'The wire radius is 4 mm. Brighter circles indicate larger wire fields at their own radii. Brightness is qualitative. Each vector uses the same scale and points from its center. Readings on or inside that surface are unavailable. We assume a long straight conductor with distant ends and return path. The optional uniform background is an assumed 20 µT upward reference. The compass aligns with the total field at its own center. At or below 1 pT the heading is undefined and the needle disappears.', 'system-rad' ); ?></p>
				<?php else : ?>
					<p><?php esc_html_e( 'Curl your right fingers along conventional current around the turns. Your thumb points toward north. Looking directly at a north end, current runs counterclockwise. Bright copper is in front and shaded copper is behind. The end view and return paths illustrate direction. A brief highlight follows conventional current through the leads and turns. Its speed is illustrative. Current continues after it fades.', 'system-rad' ); ?></p>
					<p><?php esc_html_e( 'We treat the winding as a thin, uniform sheet of circular turns. Only the on-axis field in air is calculated. A soft-iron core can strengthen the field, but its grade, shape and saturation matter. We neglect residual magnetization. In a relay, the energized coil can attract an iron armature to close a contact.', 'system-rad' ); ?></p>
				<?php endif; ?>
			</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
			<?php ob_start(); ?>
			<details class="sr-em__note">
				<summary><?php esc_html_e( 'Calculations', 'system-rad' ); ?></summary>
				<p><?php esc_html_e( 'Lengths are in metres in the equations. μ₀ ≈ 1.25663706 × 10⁻⁶ H/m.', 'system-rad' ); ?></p>
				<?php if ( $wire ) : ?>
					<p><?php esc_html_e( 'r² = x² + y². Bwire = μ₀I(−y, x)/(2πr²). Btotal = Bwire + (0, Bref). Use atan2(By, Bx) for azimuth. Positive current points out of the screen.', 'system-rad' ); ?></p>
				<?php else : ?>
					<p><?php esc_html_e( 'For air, g(u) = u/√(R² + u²). Bₓ = μ₀NI[g(x + L/2) − g(x − L/2)]/(2L). At the center B₀ = μ₀NI/√(L² + 4R²). Positive current produces a field toward +x.', 'system-rad' ); ?></p>
					<p><?php esc_html_e( 'The long-coil estimate μ₀NI/L is useful well inside a coil much longer than its diameter. It loses accuracy near the ends and in short coils. Doubling L at fixed N and I halves only this estimate exactly.', 'system-rad' ); ?></p>
				<?php endif; ?>
				<p class="sr-em__math" data-math></p>
			</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
		</div>
	<?php endforeach; ?>
</section>
