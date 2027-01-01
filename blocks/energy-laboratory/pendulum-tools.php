<?php defined( 'ABSPATH' ) || exit; ?>
<div class="sr-energy-experiment-tools" data-energy-tools hidden>
	<div class="sr-energy-actions">
		<button type="button" data-pendulum-release><?php esc_html_e( 'Release sphere', 'system-rad' ); ?></button>
		<button type="button" data-pendulum-pause aria-pressed="false" aria-disabled="true"><?php esc_html_e( 'Pause motion', 'system-rad' ); ?></button>
		<button type="button" data-pendulum-reset><?php esc_html_e( 'Reset', 'system-rad' ); ?></button>
	</div>
	<div class="sr-energy-explanations">
		<div><?php ob_start(); ?>
	<details class="sr-disclosure" name="<?php echo esc_attr( $id . '-pendulum-explanations' ); ?>">
		<summary><?php esc_html_e( 'Model info', 'system-rad' ); ?></summary>
		<div>
			<p><?php esc_html_e( 'Energy is the ability to do work. Pulling the pendulum back raises the sphere and requires work against gravity. When released, the sphere swings toward the carriage. The cradle catches it and both slide along the track.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'A larger release angle raises the sphere farther. Compare the distance the carriage moves after two releases.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'An idealized coupling releases the sphere at impact and the rod stops upright. The catch loses some energy and a constant opposing force slows the carriage. The model omits pivot friction and air resistance. The track scale is enlarged for readability, and the motion is slowed. The apparatus represents a teaching model with no laboratory or clinical calibration.', 'system-rad' ); ?></p>
		</div>
	</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?></div>
		<div><?php ob_start(); ?>
	<details class="sr-disclosure sr-energy-calculations" name="<?php echo esc_attr( $id . '-pendulum-explanations' ); ?>">
		<summary><?php esc_html_e( 'Calculations', 'system-rad' ); ?></summary>
		<div tabindex="0" role="region" aria-labelledby="<?php echo esc_attr( $id . '-pendulum-worked' ); ?>">
			<h3 id="<?php echo esc_attr( $id . '-pendulum-worked' ); ?>"><?php esc_html_e( 'Pendulum worked example', 'system-rad' ); ?></h3>
			<p><var>θ</var> = <span data-pendulum-value="angle"></span>° ≈ <span data-pendulum-value="radians"></span> rad<br>
				<var>L</var> = <span data-pendulum-value="length"></span> m<br>
				<var>m</var> = <span data-pendulum-value="sphereMass"></span> kg, <var>M</var> = <span data-pendulum-value="targetMass"></span> kg<br>
				<var>g</var> = <span data-pendulum-value="gravity"></span> m/s², <var>F</var> = <span data-pendulum-value="resistance"></span> N</p>
			<p><?php esc_html_e( 'θ is the angle from vertical, L is the pivot-to-sphere length, m and M are the sphere and carriage masses, g is gravitational acceleration, and F is the opposing force. Convert degrees to radians by multiplying by π/180. One metre equals 100 centimetres.', 'system-rad' ); ?></p>
			<ol>
				<li><?php esc_html_e( 'Elevation h and lift work W', 'system-rad' ); ?><br>
					h = L(1 − cos θ) = (<span data-pendulum-value="length"></span> m)(1 − cos <span data-pendulum-value="angle"></span>°) ≈ <span data-pendulum-value="height"></span> m<br>
					W = mgh ≈ (<span data-pendulum-value="sphereMass"></span> kg)(<span data-pendulum-value="gravity"></span> m/s²)(<span data-pendulum-value="height"></span> m) ≈ <span data-pendulum-value="liftWork"></span> J</li>
				<li><?php esc_html_e( 'Impact speed v and joined speed u for a stationary carriage', 'system-rad' ); ?><br>
					v = √(2gh) ≈ √(2 × <span data-pendulum-value="gravity"></span> m/s² × <span data-pendulum-value="height"></span> m) ≈ <span data-pendulum-value="impactSpeed"></span> m/s<br>
					u = mv/(m + M) ≈ (<span data-pendulum-value="sphereMass"></span> kg)(<span data-pendulum-value="impactSpeed"></span> m/s)/(<span data-pendulum-value="sphereMass"></span> kg + <span data-pendulum-value="targetMass"></span> kg) ≈ <span data-pendulum-value="joinedSpeed"></span> m/s</li>
				<li><?php esc_html_e( 'Horizontal displacement d from the work done against resistance', 'system-rad' ); ?><br>
					Fd = (m + M)u²/2 ≈ <span data-pendulum-value="joinedEnergy"></span> J<br>
					d = (m + M)u²/(2F) ≈ <span data-pendulum-value="joinedEnergy"></span> J ÷ <span data-pendulum-value="resistance"></span> N ≈ <span data-pendulum-value="distance"></span> m ≈ <strong data-pendulum-value="distanceCm"></strong> cm</li>
			</ol>
			<p><?php esc_html_e( 'One joule equals one newton-metre. The model uses unrounded values and shows no travel at 0°.', 'system-rad' ); ?></p>
		</div>
	</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?></div>
	</div>
</div>
