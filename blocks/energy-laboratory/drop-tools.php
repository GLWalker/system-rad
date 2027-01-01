<?php defined( 'ABSPATH' ) || exit; ?>
<div class="sr-energy-experiment-tools" data-energy-tools hidden>
	<div class="sr-energy-actions">
		<button type="button" data-drop-release><?php esc_html_e( 'Release sphere', 'system-rad' ); ?></button>
		<button type="button" data-drop-pause aria-pressed="false" aria-disabled="true"><?php esc_html_e( 'Pause motion', 'system-rad' ); ?></button>
		<button type="button" data-drop-reset><?php esc_html_e( 'Reset', 'system-rad' ); ?></button>
	</div>
	<div class="sr-energy-explanations">
		<div><?php ob_start(); ?>
	<details class="sr-disclosure" name="<?php echo esc_attr( $id . '-drop-explanations' ); ?>">
		<summary><?php esc_html_e( 'Model info', 'system-rad' ); ?></summary>
		<div>
			<p><?php esc_html_e( 'Energy is the ability to do work. Raise the sphere and release it. A catcher and geared linkage turn the downward motion into motion along the track. Compare the target travel at two heights.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'The catcher holds the sphere while the target moves. Gravity continues to pull the sphere down and resistance brings the target to a stop. A latch holds the result.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'The model assumes ideal gears, no air resistance and no bounce. Playback is slowed, and the horizontal scale is expanded so the target’s travel is easier to see.', 'system-rad' ); ?></p>
		</div>
	</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?></div>
		<div><?php ob_start(); ?>
	<details class="sr-disclosure sr-energy-calculations" name="<?php echo esc_attr( $id . '-drop-explanations' ); ?>">
		<summary><?php esc_html_e( 'Calculations', 'system-rad' ); ?></summary>
		<div tabindex="0" role="region" aria-labelledby="<?php echo esc_attr( $id . '-drop-worked' ); ?>">
			<h3 id="<?php echo esc_attr( $id . '-drop-worked' ); ?>"><?php esc_html_e( 'Drop Tower worked example', 'system-rad' ); ?></h3>
			<p><var>m</var> = <span data-drop-value="mass"></span> kg, <var>M</var> = <span data-drop-value="targetMass"></span> kg, <var>g</var> = <span data-drop-value="gravity"></span> m/s², <var>F</var> = <span data-drop-value="resistance"></span> N<br>
				<var>h</var> = <span data-drop-value="cm"></span> cm = <span data-drop-value="height"></span> m</p>
			<p><?php esc_html_e( 'm is the sphere mass, M is the target mass, g is gravitational acceleration, F is resistance, and h is the release height above the catcher.', 'system-rad' ); ?></p>
			<ol>
				<li><?php esc_html_e( 'Lift work and impact speed', 'system-rad' ); ?><br>
					W = mgh = (<span data-drop-value="mass"></span> kg)(<span data-drop-value="gravity"></span> m/s²)(<span data-drop-value="height"></span> m) ≈ <span data-drop-value="liftWork"></span> J<br>
					v = √(2gh) ≈ <span data-drop-value="impactSpeed"></span> m/s</li>
				<li><?php esc_html_e( 'Joined speed u and kinetic energy K after the inelastic catch. The geared racks have a 1:1 displacement ratio.', 'system-rad' ); ?><br>
					u = mv/(m + M) ≈ <span data-drop-value="joinedSpeed"></span> m/s<br>
					K = (m + M)u²/2 ≈ <span data-drop-value="joinedEnergy"></span> J</li>
				<li><?php esc_html_e( 'Gravity still pulls the captured sphere. Subtract its weight from the resistance to find the net stopping force.', 'system-rad' ); ?><br>
					F − mg = <span data-drop-value="netForce"></span> N<br>
					d = K/(F − mg) ≈ <span data-drop-value="distance"></span> m ≈ <strong data-drop-value="distanceCm"></strong> cm<br>
					W<sub>target</sub> = Fd ≈ <span data-drop-value="targetWork"></span> J</li>
			</ol>
			<p><?php esc_html_e( 'One metre is 100 centimetres. One joule is one newton-metre. The result uses unrounded values.', 'system-rad' ); ?></p>
		</div>
	</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?></div>
	</div>
</div>
