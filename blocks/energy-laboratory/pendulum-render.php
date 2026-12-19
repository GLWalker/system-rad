<?php defined( 'ABSPATH' ) || exit; ?>
<div id="<?php echo esc_attr( $id . '-pendulum' ); ?>" data-energy-panel hidden>
	<div class="sr-energy-stage" data-pendulum-stage
		data-ready="<?php echo esc_attr__( 'Raise the sphere, release it, and compare how far it moves the carriage.', 'system-rad' ); ?>"
		data-zero="<?php echo esc_attr__( 'The sphere starts at its lowest point and stays at rest. Raise it to move the carriage.', 'system-rad' ); ?>"
		data-release="<?php echo esc_attr__( 'Pendulum released.', 'system-rad' ); ?>"
		data-pause="<?php echo esc_attr__( 'Motion paused.', 'system-rad' ); ?>"
		data-resume="<?php echo esc_attr__( 'Motion resumed.', 'system-rad' ); ?>"
		data-result="<?php echo esc_attr__( 'A release at %1$s moved the carriage %2$s.', 'system-rad' ); ?>"
		data-degrees="<?php echo esc_attr_x( '%1$s°', 'angle in degrees', 'system-rad' ); ?>"
		data-angle-label="<?php echo esc_attr_x( '%1$s degrees', 'spoken angle in degrees', 'system-rad' ); ?>"
		data-cm="<?php echo esc_attr_x( '%1$s cm', 'length in centimetres', 'system-rad' ); ?>">
		<div class="sr-energy-instrument sr-pendulum-instrument">
			<svg viewBox="0 0 520 248" aria-hidden="true" focusable="false">
				<defs>
					<linearGradient id="<?php echo esc_attr( $id . '-pendulum-metal' ); ?>" x2="0" y2="1">
						<stop class="sr-energy-metal-light"/>
						<stop class="sr-energy-metal-mid" offset=".22"/>
						<stop class="sr-energy-metal-dark" offset=".76"/>
						<stop class="sr-energy-metal-mid" offset="1"/>
					</linearGradient>
					<radialGradient id="<?php echo esc_attr( $id . '-pendulum-steel' ); ?>" cx=".3" cy=".23" r=".78">
						<stop class="sr-energy-sphere-light"/>
						<stop class="sr-energy-sphere-mid" offset=".36"/>
						<stop class="sr-energy-metal-dark" offset=".92"/>
					</radialGradient>
				</defs>
				<rect class="sr-energy-case" x="5" y="4" width="510" height="240" rx="13" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				<rect class="sr-energy-inset" x="10" y="10" width="500" height="228" rx="10"/>
				<path class="sr-energy-seam" d="M 16 34 V 23 Q 16 16 23 16 H 497 Q 504 16 504 23 V 34 M 16 214 V 225 Q 16 232 23 232 H 497 Q 504 232 504 225 V 214"/>
				<path class="sr-pendulum-metal" d="M 42 220 L 140 36 H 153 L 61 220 Z M 179 36 H 193 L 278 220 H 259 Z M 44 218 H 281 V 227 H 44 Z" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				<path class="sr-energy-seam" d="M 53 217 L 147 42 M 184 42 L 270 217 M 50 225 H 275"/>
				<path class="sr-pendulum-metal" d="M 135 26 H 195 L 201 32 V 42 H 130 V 31 Z" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				<path class="sr-pendulum-metal" d="M 139 199 H 456 V 211 H 139 Z M 139 212 H 456 V 220 H 139 Z" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				<path class="sr-energy-seam" d="M 141 202 H 454 M 145 219 H 450"/>
				<path class="sr-pendulum-metal" d="M 148 210 H 157 V 226 H 148 Z M 443 210 H 452 V 226 H 443 Z" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				<path class="sr-pendulum-reference" d="M 165 52 V 181 M 179 165 H 219 V 197 H 179 Z"/>
				<g class="sr-energy-scale sr-pendulum-angle-scale" data-pendulum-angle-scale></g>
				<g class="sr-energy-scale" data-pendulum-track-scale></g>
				<text class="sr-energy-scale" x="349" y="126"><?php esc_html_e( 'Carriage travel (cm)', 'system-rad' ); ?></text>
				<g data-pendulum-target>
					<path class="sr-pendulum-metal" d="M 160 196 H 179 V 173 L 188 166 H 214 L 223 174 V 199 H 160 Z" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
					<path class="sr-energy-target-face" d="M 184 176 H 219 V 195 H 184 Z"/>
					<path class="sr-energy-indicator" d="M 194 198 H 200 L 197 205 Z"/>
					<circle class="sr-pendulum-fastener" cx="190" cy="186" r="2.2"/>
					<circle class="sr-pendulum-fastener" cx="213" cy="186" r="2.2"/>
				</g>
				<g data-pendulum-rod>
					<path class="sr-pendulum-rod" d="M 165 42 V 167"/>
					<path class="sr-pendulum-rod-highlight" d="M 164 50 V 163"/>
					<path class="sr-pendulum-metal" d="M 160 162 H 170 V 168 H 160 Z" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				</g>
				<circle class="sr-pendulum-metal" cx="165" cy="42" r="10" fill="url(#<?php echo esc_attr( $id . '-pendulum-metal' ); ?>)"/>
				<circle class="sr-pendulum-fastener" cx="165" cy="42" r="4"/>
				<circle class="sr-pendulum-fastener" cx="140" cy="34" r="2.4"/>
				<circle class="sr-pendulum-fastener" cx="191" cy="34" r="2.4"/>
				<g data-pendulum-sphere>
					<circle class="sr-energy-sphere" r="14" fill="url(#<?php echo esc_attr( $id . '-pendulum-steel' ); ?>)"/>
					<path class="sr-energy-specular" d="M -8 -5 Q -5 -10 1 -10"/>
				</g>
				<path class="sr-pendulum-angle-marker" data-pendulum-pointer d="M 161 149 H 169 L 165 144 Z"/>
			</svg>
			<div class="sr-energy-drag sr-pendulum-drag" aria-hidden="true" data-pendulum-drag></div>
		</div>
		<div class="sr-energy-adjustment">
			<label for="<?php echo esc_attr( $id . '-pendulum-angle' ); ?>"><?php esc_html_e( 'Release angle', 'system-rad' ); ?> <span data-pendulum-angle aria-hidden="true"></span></label>
			<input id="<?php echo esc_attr( $id . '-pendulum-angle' ); ?>" type="range" data-pendulum-range>
			<span><?php esc_html_e( 'Drag the sphere along the arc or use the slider.', 'system-rad' ); ?></span>
		</div>
		<dl class="sr-energy-measurements">
			<div><dt><?php esc_html_e( 'Release elevation', 'system-rad' ); ?></dt><dd data-pendulum-elevation></dd></div>
			<div><dt><?php esc_html_e( 'Release angle', 'system-rad' ); ?></dt><dd data-pendulum-reading></dd></div>
			<div><dt><?php esc_html_e( 'Carriage displacement', 'system-rad' ); ?></dt><dd data-pendulum-displacement></dd></div>
		</dl>
	</div>
	<p class="sr-energy-observation" role="status" aria-atomic="true" data-pendulum-status></p>
</div>
