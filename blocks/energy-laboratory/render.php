<?php

defined( 'ABSPATH' ) || exit;

$id = wp_unique_id( 'sr-energy-' );
?>
<section <?php echo get_block_wrapper_attributes( array( 'class' => 'sr-energy', 'aria-labelledby' => $id . '-title' ) ); ?>>
	<header class="sr-energy-toolbar">
		<h2 id="<?php echo esc_attr( $id . '-title' ); ?>"><?php esc_html_e( 'Energy Laboratory', 'system-rad' ); ?></h2>
		<div class="sr-energy-tabs" role="tablist" aria-label="<?php esc_attr_e( 'Energy experiments', 'system-rad' ); ?>" data-energy-tabs hidden>
			<button type="button" role="tab" id="<?php echo esc_attr( $id . '-ramp-tab' ); ?>" aria-controls="<?php echo esc_attr( $id . '-ramp' ); ?>" aria-selected="true"><?php esc_html_e( 'Inclined Ramp', 'system-rad' ); ?></button>
			<button type="button" role="tab" id="<?php echo esc_attr( $id . '-drop-tab' ); ?>" aria-controls="<?php echo esc_attr( $id . '-drop' ); ?>" aria-selected="false" tabindex="-1"><?php esc_html_e( 'Drop Tower', 'system-rad' ); ?></button>
			<button type="button" role="tab" id="<?php echo esc_attr( $id . '-pendulum-tab' ); ?>" aria-controls="<?php echo esc_attr( $id . '-pendulum' ); ?>" aria-selected="false" tabindex="-1"><?php esc_html_e( 'Pendulum', 'system-rad' ); ?></button>
		</div>
		<div class="sr-energy-experiment-tools" data-energy-tools>
		<div class="sr-energy-actions" data-energy-actions hidden>
			<button type="button" data-energy-release><?php esc_html_e( 'Release sphere', 'system-rad' ); ?></button>
			<button type="button" data-energy-pause aria-pressed="false" aria-disabled="true"><?php esc_html_e( 'Pause motion', 'system-rad' ); ?></button>
			<button type="button" data-energy-reset><?php esc_html_e( 'Reset', 'system-rad' ); ?></button>
		</div>
		<div class="sr-energy-explanations">
			<div><?php ob_start(); ?>
		<details class="sr-disclosure" name="<?php echo esc_attr( $id . '-explanations' ); ?>">
			<summary><?php esc_html_e( 'Model info', 'system-rad' ); ?></summary>
			<div>
				<p><?php esc_html_e( 'Energy is the ability to do work. Raising the sphere does work against gravity. On release, the sphere moves downhill and pushes the target along the track.', 'system-rad' ); ?></p>
				<p><?php esc_html_e( 'For a constant force along the direction of motion, work equals force × distance. Try two release heights with the same sphere and compare how far the target moves.', 'system-rad' ); ?></p>
				<p><?php esc_html_e( 'This model treats the sphere as sliding without spinning or losing speed to ramp friction. The target catches the sphere and a constant resistance slows them to a stop. Motion is slowed for viewing.', 'system-rad' ); ?></p>
			</div>
		</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?></div>
			<div><?php ob_start(); ?>
		<details class="sr-disclosure sr-energy-calculations" name="<?php echo esc_attr( $id . '-explanations' ); ?>" data-energy-calculations hidden>
			<summary><?php esc_html_e( 'Calculations', 'system-rad' ); ?></summary>
			<div tabindex="0" role="region" aria-labelledby="<?php echo esc_attr( $id . '-worked-title' ); ?>">
				<h3 id="<?php echo esc_attr( $id . '-worked-title' ); ?>"><?php esc_html_e( 'Worked example at the selected height', 'system-rad' ); ?></h3>
				<p><var>m</var> = <span data-energy-value="massGrams"></span> g = <span data-energy-value="mass"></span> kg<br>
				<var>M</var> = <span data-energy-value="targetMass"></span> kg<br>
				<var>h</var> = <span data-energy-value="heightCm"></span> cm = <span data-energy-value="height"></span> m<br>
				<var>g</var> = <span data-energy-value="gravity"></span> m/s²<br>
				<var>F</var> = <span data-energy-value="force"></span> N</p>
				<p><?php esc_html_e( 'm is sphere mass, M is target mass, h is vertical release height, g is gravitational acceleration, and F is the opposing force. One metre is 100 centimetres, one kilogram is 1,000 grams, and one joule is one newton-metre.', 'system-rad' ); ?></p>
				<ol>
					<li><?php esc_html_e( 'Lift work Wₗ', 'system-rad' ); ?><br>
						Wₗ = mgh = (<span data-energy-value="mass"></span> kg)(<span data-energy-value="gravity"></span> m/s²)(<span data-energy-value="height"></span> m) = <span data-energy-value="liftWork"></span> J</li>
					<li><?php esc_html_e( 'The sphere and target move together after the catch. The incoming speed is v and the joined speed is u.', 'system-rad' ); ?><br>
						v = √(2gh) ≈ <span data-energy-value="contactSpeed"></span> m/s<br>
						mv = (m + M)u, so u = mv/(m + M) = v/2 ≈ <span data-energy-value="joinedSpeed"></span> m/s</li>
					<li><?php esc_html_e( 'Work against resistance Wₜ over distance d. The equal-mass catch leaves half the lift work available to move the joined pair against resistance.', 'system-rad' ); ?><br>
						Wₜ = Fd = mgh/2 = <span data-energy-value="liftWork"></span> J ÷ 2 = <span data-energy-value="targetWork"></span> J</li>
					<li><?php esc_html_e( 'Expected target displacement after the pair stops', 'system-rad' ); ?><br>
						d = mgh/(2F) = <span data-energy-value="liftWork"></span> J ÷ (2 × <span data-energy-value="force"></span> N) = <span data-energy-value="distance"></span> m<br>
						<span data-energy-value="distance"></span> m × 100 cm/m ≈ <strong data-energy-value="distanceCm"></strong> cm</li>
				</ol>
			</div>
		</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?></div>
		</div>
		</div>
		<?php require __DIR__ . '/drop-tools.php'; ?>
		<?php require __DIR__ . '/pendulum-tools.php'; ?>
	</header>

	<div id="<?php echo esc_attr( $id . '-ramp' ); ?>" data-energy-panel>

	<div class="sr-energy-stage" data-energy-stage hidden
		data-cm="<?php echo esc_attr_x( '%1$s cm', 'length in centimetres', 'system-rad' ); ?>"
		data-grams="<?php echo esc_attr_x( '%1$s g', 'mass in grams', 'system-rad' ); ?>"
		data-ready="<?php echo esc_attr__( 'Ready to release from %1$s.', 'system-rad' ); ?>"
		data-finished="<?php echo esc_attr__( 'From a release height of %1$s, the sphere moved the target %2$s. Try another height to compare.', 'system-rad' ); ?>"
		data-released="<?php echo esc_attr__( 'Sphere released.', 'system-rad' ); ?>"
		data-paused="<?php echo esc_attr__( 'Motion paused.', 'system-rad' ); ?>"
		data-resumed="<?php echo esc_attr__( 'Motion resumed.', 'system-rad' ); ?>">
		<div class="sr-energy-instrument">
			<svg viewBox="0 0 660 264" aria-hidden="true" focusable="false">
				<defs>
					<linearGradient id="<?php echo esc_attr( $id . '-metal' ); ?>" x2="0" y2="1">
						<stop class="sr-energy-metal-light"/>
						<stop class="sr-energy-metal-mid" offset=".25"/>
						<stop class="sr-energy-metal-dark" offset=".62"/>
						<stop class="sr-energy-metal-mid" offset="1"/>
					</linearGradient>
					<radialGradient id="<?php echo esc_attr( $id . '-sphere' ); ?>" cx=".32" cy=".25" r=".78">
						<stop class="sr-energy-sphere-light"/>
						<stop class="sr-energy-sphere-mid" offset=".37"/>
						<stop class="sr-energy-metal-dark" offset=".83"/>
						<stop class="sr-energy-metal-mid" offset="1"/>
					</radialGradient>
				</defs>
				<rect class="sr-energy-case" x="5" y="4" width="650" height="254" rx="15" fill="url(#<?php echo esc_attr( $id . '-metal' ); ?>)"/>
				<rect class="sr-energy-inset" x="11" y="10" width="638" height="242" rx="11"/>
				<path class="sr-energy-seam" d="M 16 32 V 22 Q 16 15 24 15 H 636 Q 644 15 644 22 V 32 M 16 227 V 240 Q 16 247 24 247 H 636 Q 644 247 644 240 V 227"/>
				<path class="sr-energy-support" d="M 73 66 L 101 81 L 101 225 H 73 Z M 226 157 L 245 168 V 225 H 226 Z" fill="url(#<?php echo esc_attr( $id . '-metal' ); ?>)"/>
				<path class="sr-energy-base" d="M 64 225 H 250 V 231 H 64 Z" fill="url(#<?php echo esc_attr( $id . '-metal' ); ?>)"/>
				<path class="sr-energy-rail-edge" data-energy-rail/>
				<path class="sr-energy-rail-bed" data-energy-rail/>
				<path class="sr-energy-rail-top" data-energy-rail/>
				<g class="sr-energy-scale" data-energy-heights></g>
				<g class="sr-energy-scale" data-energy-distance></g>
				<text class="sr-energy-scale" x="167" y="206"><?php esc_html_e( 'Release height (cm)', 'system-rad' ); ?></text>
				<text class="sr-energy-scale" x="517" y="155"><?php esc_html_e( 'Target travel (cm)', 'system-rad' ); ?></text>
				<g data-energy-target>
					<path class="sr-energy-target" d="M -2 11 H 11 V -13 L 19 -20 H 38 L 44 -15 V 15 H -2 Z" fill="url(#<?php echo esc_attr( $id . '-metal' ); ?>)"/>
					<path class="sr-energy-target-face" d="M 15 -13 H 42 V 9 H 15 Z"/>
					<path class="sr-energy-indicator" d="M 22 10 H 29 L 25.5 18 Z"/>
				</g>
				<g data-energy-carriage>
					<path class="sr-energy-carriage" d="M -20 5 L -17 -12 L -8 -10 L -10 8 L 3 12 L 0 17 L -23 11 Z" fill="url(#<?php echo esc_attr( $id . '-metal' ); ?>)"/>
					<rect class="sr-energy-grip" x="-24" y="-19" width="22" height="17" rx="4"/>
					<path class="sr-energy-grip-mark" d="M -19 -11 l 4 -3 l 4 3 M -15 -14 v 7"/>
				</g>
				<g data-energy-sphere>
					<circle class="sr-energy-sphere" r="11" fill="url(#<?php echo esc_attr( $id . '-sphere' ); ?>)"/>
					<path class="sr-energy-specular" d="M -6 -4 Q -4 -8 0 -8"/>
				</g>
			</svg>
			<div class="sr-energy-drag" aria-hidden="true" data-energy-drag></div>
		</div>

		<div class="sr-energy-adjustment">
			<label for="<?php echo esc_attr( $id . '-height' ); ?>"><?php esc_html_e( 'Release height', 'system-rad' ); ?> <span data-energy-height aria-hidden="true"></span></label>
			<input id="<?php echo esc_attr( $id . '-height' ); ?>" type="range" min="10" max="50" value="30" data-energy-range>
			<span><?php esc_html_e( 'Drag the carriage or use the slider.', 'system-rad' ); ?></span>
		</div>
		<dl class="sr-energy-measurements">
			<div><dt><?php esc_html_e( 'Sphere mass', 'system-rad' ); ?></dt><dd data-energy-mass></dd></div>
			<div><dt><?php esc_html_e( 'Release height', 'system-rad' ); ?></dt><dd data-energy-elevation></dd></div>
			<div><dt><?php esc_html_e( 'Target displacement', 'system-rad' ); ?></dt><dd data-energy-displacement></dd></div>
		</dl>
	</div>

	<p class="sr-energy-observation" role="status" aria-atomic="true" data-energy-status><?php esc_html_e( 'Energy is the ability to do work. Raise the sphere, release it, and compare how far it moves the target at different heights.', 'system-rad' ); ?></p>
	<p class="sr-energy-observation" data-energy-fallback><?php esc_html_e( 'With JavaScript disabled, you can still read the model explanation. A higher release gives the sphere more energy to move the target farther.', 'system-rad' ); ?></p>
	</div>
	<?php require __DIR__ . '/drop-render.php'; ?>
	<?php require __DIR__ . '/pendulum-render.php'; ?>
</section>
