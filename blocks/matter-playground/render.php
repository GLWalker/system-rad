<?php

defined( 'ABSPATH' ) || exit;

$instance_id = wp_unique_id( 'sr-matter-' );
$states      = array(
	'solid'  => __( 'Solid', 'system-rad' ),
	'liquid' => __( 'Liquid', 'system-rad' ),
	'gas'    => __( 'Gas', 'system-rad' ),
);
?>
<section <?php echo get_block_wrapper_attributes( array( 'class' => 'sr-matter', 'aria-labelledby' => $instance_id . '-title' ) ); ?>>
	<header class="sr-matter-header">
		<h2 id="<?php echo esc_attr( $instance_id . '-title' ); ?>"><?php esc_html_e( 'Matter Playground', 'system-rad' ); ?></h2>
		<fieldset class="sr-matter-state-control" data-sr-states hidden>
			<legend><?php esc_html_e( 'State of matter', 'system-rad' ); ?></legend>
			<div class="sr-matter-states">
				<?php foreach ( $states as $state => $label ) : ?>
					<label>
						<input type="radio" name="<?php echo esc_attr( $instance_id . '-state' ); ?>" value="<?php echo esc_attr( $state ); ?>" <?php checked( 'solid', $state ); ?>>
						<span><?php echo esc_html( $label ); ?></span>
					</label>
				<?php endforeach; ?>
			</div>
		</fieldset>
		<div class="sr-matter-toolbar-actions">
			<div class="sr-matter-actions" data-sr-actions hidden>
				<button type="button" data-sr-motion aria-pressed="false"><?php esc_html_e( 'Pause motion', 'system-rad' ); ?></button>
				<button type="button" data-sr-reset><?php esc_html_e( 'Reset', 'system-rad' ); ?></button>
			</div>
			<?php ob_start(); ?>
			<details class="sr-matter-details">
				<summary><?php esc_html_e( 'Model info', 'system-rad' ); ?></summary>
				<div class="sr-matter-info">
					<h3><?php esc_html_e( 'What makes this matter?', 'system-rad' ); ?></h3>
					<p><?php esc_html_e( 'Matter is anything that has mass and occupies space. Solids, liquids, and gases are common states of matter. Air is matter even though you usually cannot see it.', 'system-rad' ); ?></p>
					<p><?php esc_html_e( 'This simplified model uses dots to represent particles and is not to scale. The chamber has fixed height and depth, so its volume changes in proportion to width. The number density shown is the particle count divided by the whole chamber volume. It describes how crowded the chamber is, including any space outside a solid or liquid sample.', 'system-rad' ); ?></p>
					<p><?php esc_html_e( 'V/V₀ is the current chamber volume divided by its starting volume. The volume readout expresses this ratio as a percentage.', 'system-rad' ); ?></p>
					<p><?php esc_html_e( 'Choosing a state switches between representations. The model does not calculate forces, pressure, temperature, or phase changes.', 'system-rad' ); ?></p>
				</div>
			</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
		</div>
	</header>

	<div class="sr-matter-workspace" data-sr-workspace hidden>
		<div class="sr-matter-stage">
			<div class="sr-matter-instrument">
				<svg class="sr-matter-scene" viewBox="0 -27 430 280" preserveAspectRatio="none" aria-hidden="true" focusable="false">
					<defs>
						<linearGradient id="<?php echo esc_attr( $instance_id . '-metal' ); ?>" x2="0" y2="1">
							<stop class="sr-matter-metal-light" offset="0"/>
							<stop class="sr-matter-metal-mid" offset=".16"/>
							<stop class="sr-matter-metal-dark" offset=".76"/>
							<stop class="sr-matter-metal-mid" offset="1"/>
						</linearGradient>
						<linearGradient id="<?php echo esc_attr( $instance_id . '-piston-metal' ); ?>" x2="1" y2="0">
							<stop class="sr-matter-metal-dark" offset="0"/>
							<stop class="sr-matter-metal-light" offset=".26"/>
							<stop class="sr-matter-metal-mid" offset=".57"/>
							<stop class="sr-matter-metal-dark" offset="1"/>
						</linearGradient>
						<linearGradient id="<?php echo esc_attr( $instance_id . '-glass' ); ?>" x2="0" y2="1">
							<stop class="sr-matter-glass-top" offset="0"/>
							<stop class="sr-matter-glass-center" offset=".18"/>
							<stop class="sr-matter-glass-center" offset=".8"/>
							<stop class="sr-matter-glass-bottom" offset="1"/>
						</linearGradient>
						<radialGradient id="<?php echo esc_attr( $instance_id . '-particle' ); ?>" cx=".32" cy=".25" r=".79">
							<stop class="sr-matter-particle-highlight" offset="0"/>
							<stop class="sr-matter-particle-core" offset=".45"/>
							<stop class="sr-matter-particle-edge" offset="1"/>
						</radialGradient>
						<clipPath id="<?php echo esc_attr( $instance_id . '-volume' ); ?>">
							<rect x="20" y="22" width="360" height="214" rx="6" data-sr-clip/>
						</clipPath>
					</defs>

					<g class="sr-matter-chassis">
						<rect class="sr-matter-end-cap" x="3" y="72" width="20" height="114" rx="6" fill="url(#<?php echo esc_attr( $instance_id . '-metal' ); ?>)"/>
						<rect class="sr-matter-housing" x="11" y="12" width="405" height="234" rx="15" fill="url(#<?php echo esc_attr( $instance_id . '-metal' ); ?>)"/>
						<rect class="sr-matter-bezel" x="16" y="17" width="395" height="224" rx="11"/>
						<rect class="sr-matter-viewport" x="20" y="22" width="387" height="214" rx="7"/>
						<path class="sr-matter-rim" d="M 26 15 H 401 M 26 243 H 401"/>
						<path class="sr-matter-seam" d="M 14 66 V 29 Q 14 16 26 16 H 401 Q 413 16 413 29 V 66 M 14 193 V 229 Q 14 242 26 242 H 401 Q 413 242 413 229 V 193"/>
					</g>

					<g class="sr-matter-volume">
						<rect class="sr-matter-chamber" x="20" y="22" width="360" height="214" rx="6" data-sr-chamber/>
						<g clip-path="url(#<?php echo esc_attr( $instance_id . '-volume' ); ?>)">
							<rect class="sr-matter-glass" x="20" y="22" width="360" height="214" fill="url(#<?php echo esc_attr( $instance_id . '-glass' ); ?>)"/>
							<path class="sr-matter-glint" d="M 26 34 V 31 Q 26 27 31 27 H 374 M 27 230 H 374"/>
							<g class="sr-matter-particles" data-sr-particles fill="url(#<?php echo esc_attr( $instance_id . '-particle' ); ?>)"></g>
						</g>
					</g>

					<rect class="sr-matter-guide" x="20" y="20" width="360" height="218" rx="6"/>
					<g class="sr-matter-drive">
						<rect class="sr-matter-rod" x="388" y="123" width="18" height="12" rx="4" fill="url(#<?php echo esc_attr( $instance_id . '-metal' ); ?>)" data-sr-rod/>
						<rect class="sr-matter-guide-collar" x="399" y="112" width="12" height="34" rx="4" fill="url(#<?php echo esc_attr( $instance_id . '-metal' ); ?>)"/>
						<g class="sr-matter-wall" transform="translate(380 0)" data-sr-wall>
							<rect class="sr-matter-piston-seal" x="0" y="24" width="5" height="210" rx="2" fill="url(#<?php echo esc_attr( $instance_id . '-piston-metal' ); ?>)"/>
							<rect class="sr-matter-piston" x="4" y="25" width="11" height="208" rx="4" fill="url(#<?php echo esc_attr( $instance_id . '-piston-metal' ); ?>)"/>
							<path class="sr-matter-piston-face" d="M 1.7 29 V 229" vector-effect="non-scaling-stroke"/>
							<g class="sr-matter-grip-detail">
								<rect class="sr-matter-grip" x="2" y="104" width="25" height="50" rx="5"/>
								<path class="sr-matter-knurl" d="M 7 111 H 22 M 7 115 H 22 M 7 119 H 22 M 7 139 H 22 M 7 143 H 22 M 7 147 H 22"/>
								<path class="sr-matter-grip-mark" d="M 12 124 L 7 129 L 12 134 M 17 124 L 22 129 L 17 134"/>
							</g>
							<path class="sr-matter-cursor" d="M 0 13 l -6 7 h 12 Z"/>
						</g>
					</g>

					<g class="sr-matter-scale">
						<path class="sr-matter-scale-outside" d="M 20 3 H 200"/>
						<path class="sr-matter-scale-travel" d="M 200 3 H 380"/>
						<?php for ( $tick = 10; $tick <= 20; ++$tick ) : ?>
							<?php
							$x = 20 + 18 * $tick;
							$major = 0 === $tick % 5;
							?>
							<path d="M <?php echo esc_attr( (string) $x ); ?> 3 v <?php echo $major ? '-8' : '-4'; ?>"/>
							<?php if ( $major ) : ?>
								<text x="<?php echo esc_attr( (string) $x ); ?>" y="-9"><?php echo esc_html( number_format_i18n( 5 * $tick ) . '%' ); ?></text>
							<?php endif; ?>
						<?php endfor; ?>
					</g>
				</svg>
				<div class="sr-matter-drag-target" aria-hidden="true" data-sr-drag-target></div>
			</div>
			<div class="sr-matter-controls" data-sr-controls hidden>
				<p class="sr-matter-baseline">
					<strong id="<?php echo esc_attr( $instance_id . '-travel' ); ?>"><?php esc_html_e( 'Piston travel: 50–100%', 'system-rad' ); ?></strong>
					<span><?php esc_html_e( 'Dashed outline: starting chamber', 'system-rad' ); ?></span>
				</p>
				<div class="sr-matter-width-control">
					<label class="sr-matter-width">
						<span>
							<?php esc_html_e( 'Chamber width', 'system-rad' ); ?>
							<output data-sr-width-value aria-hidden="true">100%</output>
						</span>
						<input type="range" min="50" max="100" step="1" value="100" aria-valuetext="100%" aria-describedby="<?php echo esc_attr( $instance_id . '-travel ' . $instance_id . '-width-hint' ); ?>" data-sr-width>
					</label>
					<p class="sr-matter-hint" id="<?php echo esc_attr( $instance_id . '-width-hint' ); ?>"><?php esc_html_e( 'Drag the piston or use the slider.', 'system-rad' ); ?></p>
				</div>
				<p class="sr-matter-announcement" role="status" aria-atomic="true" data-sr-resize-status></p>
			</div>
			<dl class="sr-matter-metrics">
				<div class="sr-matter-fixed"><dt><?php esc_html_e( 'Particle count', 'system-rad' ); ?></dt><dd data-sr-count></dd><dd class="sr-matter-metric-note"><?php esc_html_e( 'Fixed · representative', 'system-rad' ); ?></dd></div>
				<div class="sr-matter-measurement">
					<dt><?php esc_html_e( 'Relative volume', 'system-rad' ); ?></dt>
					<dd data-sr-volume></dd>
					<dd class="sr-matter-metric-note">
						<progress max="100" value="100" aria-hidden="true" data-sr-volume-meter></progress>
						<?php esc_html_e( 'Of starting chamber', 'system-rad' ); ?>
					</dd>
				</div>
				<div class="sr-matter-measurement"><dt><?php esc_html_e( 'Particle number density', 'system-rad' ); ?></dt><dd data-sr-density></dd><dd class="sr-matter-metric-note"><?php esc_html_e( 'Chamber average vs. start', 'system-rad' ); ?></dd></div>
			</dl>
		</div>
	</div>

	<div class="sr-matter-observation" data-sr-observation role="status" aria-atomic="true">
		<p data-sr-note="solid"><?php esc_html_e( 'Solid: closely packed particles vibrate in place. The sample keeps its shape when you resize the chamber.', 'system-rad' ); ?></p>
		<p data-sr-note="liquid" hidden><?php esc_html_e( 'Liquid: particles stay close and change neighbors. The sample takes the shape of the bottom of the chamber while its volume stays approximately the same.', 'system-rad' ); ?></p>
		<p data-sr-note="gas" hidden><?php esc_html_e( 'Gas: particles move throughout the available space. A smaller chamber crowds the same particles into less space.', 'system-rad' ); ?></p>
		<p data-sr-mass><?php esc_html_e( 'Resizing the closed chamber keeps the particle count and sample mass the same.', 'system-rad' ); ?></p>
	</div>
	<p class="sr-matter-model-note"><?php esc_html_e( 'Illustrative particle model. Pressure, temperature, and intermolecular forces are outside this model.', 'system-rad' ); ?></p>

	<p data-sr-fallback><?php esc_html_e( 'Enable JavaScript to resize the chamber. A solid keeps its shape, a liquid takes the shape of the bottom of its container, and a gas spreads through the space available.', 'system-rad' ); ?></p>
</section>
