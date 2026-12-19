<?php defined( 'ABSPATH' ) || exit; ?>
<div id="<?php echo esc_attr( $id . '-drop' ); ?>" data-energy-panel hidden>
	<div class="sr-energy-stage sr-drop-stage" data-drop-stage
		data-ready="<?php echo esc_attr__( 'Set the height and release the sphere. Watch how far it moves the target.', 'system-rad' ); ?>"
		data-release="<?php echo esc_attr__( 'Sphere released.', 'system-rad' ); ?>"
		data-pause="<?php echo esc_attr__( 'Motion paused.', 'system-rad' ); ?>"
		data-resume="<?php echo esc_attr__( 'Motion resumed.', 'system-rad' ); ?>"
		data-result="<?php echo esc_attr__( 'From a release height of %1$s, the sphere moved the target %2$s.', 'system-rad' ); ?>"
		data-cm="<?php echo esc_attr_x( '%1$s cm', 'length in centimetres', 'system-rad' ); ?>"
		data-grams="<?php echo esc_attr_x( '%1$s g', 'mass in grams', 'system-rad' ); ?>">
		<div class="sr-energy-instrument sr-drop-instrument">
			<svg viewBox="0 0 600 280" aria-hidden="true" focusable="false">
				<defs>
					<linearGradient id="<?php echo esc_attr( $id . '-drop-metal' ); ?>" x2="0" y2="1">
						<stop class="sr-energy-metal-light"/>
						<stop class="sr-energy-metal-mid" offset=".22"/>
						<stop class="sr-energy-metal-dark" offset=".78"/>
						<stop class="sr-energy-metal-mid" offset="1"/>
					</linearGradient>
					<linearGradient id="<?php echo esc_attr( $id . '-drop-glass' ); ?>">
						<stop class="sr-drop-glass-light"/>
						<stop class="sr-drop-glass-mid" offset=".35"/>
						<stop class="sr-drop-glass-light" offset="1"/>
					</linearGradient>
					<radialGradient id="<?php echo esc_attr( $id . '-drop-steel' ); ?>" cx=".32" cy=".25" r=".76">
						<stop class="sr-energy-sphere-light"/>
						<stop class="sr-energy-sphere-mid" offset=".38"/>
						<stop class="sr-energy-metal-dark" offset="1"/>
					</radialGradient>
					<clipPath id="<?php echo esc_attr( $id . '-drop-rack-slot' ); ?>">
						<rect x="211" y="204" width="352" height="15"/>
					</clipPath>
				</defs>
				<rect class="sr-energy-case" x="5" y="4" width="590" height="270" rx="15" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
				<rect class="sr-energy-inset" x="11" y="10" width="578" height="258" rx="11"/>
				<path class="sr-energy-seam" d="M 17 34 V 22 Q 17 16 24 16 H 576 Q 583 16 583 22 V 34 M 17 246 V 254 Q 17 262 24 262 H 576 Q 583 262 583 254 V 246"/>
				<path class="sr-drop-stock" d="M 112 28 H 205 V 38 H 177 V 30 H 133 V 38 H 112 Z M 109 244 H 571 V 253 H 109 Z M 337 215 H 560 V 227 H 337 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
				<rect x="122" y="38" width="65" height="206" rx="5" fill="url(#<?php echo esc_attr( $id . '-drop-glass' ); ?>)"/>
				<path class="sr-drop-stock" d="M 122 38 H 129 V 244 H 122 Z M 182 38 H 189 V 244 H 182 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
				<path class="sr-energy-seam" d="M 134 44 V 239 M 177 44 V 239 M 338 217 H 558"/>
				<g class="sr-energy-scale" data-drop-height-scale></g>
				<g class="sr-energy-scale" data-drop-track-scale></g>
				<text class="sr-energy-scale" x="433" y="86"><?php esc_html_e( 'Target travel (cm)', 'system-rad' ); ?></text>
				<text class="sr-energy-scale" x="75" y="25"><?php esc_html_e( 'Height (cm)', 'system-rad' ); ?></text>
				<path class="sr-drop-reference" d="M 108 183 H 187 M 368 111 V 217 M 348 178 H 393 V 213 H 348 Z"/>
				<path class="sr-drop-stock" d="M 193 154 H 206 V 223 H 193 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
				<g data-drop-catcher>
					<path class="sr-drop-stock" d="M 139 189 Q 155 199 171 189 L 175 197 H 196 V 146 H 203 V 201 H 137 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
					<path class="sr-drop-teeth" d="M 204 148 V 200"/>
				</g>
				<g clip-path="url(#<?php echo esc_attr( $id . '-drop-rack-slot' ); ?>)">
					<g data-drop-rack>
						<path class="sr-drop-stock" d="M 56 208 H 356 V 216 H 56 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
						<path class="sr-drop-teeth" d="M 57 207 H 347"/>
					</g>
				</g>
				<g data-drop-gear>
					<circle class="sr-drop-pinion" cx="217" cy="194" r="14" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
					<path class="sr-drop-stock" d="M 212 194 H 222 M 217 189 V 199"/>
				</g>
				<g data-drop-target>
					<path class="sr-drop-stock" d="M 348 213 V 185 L 355 177 H 386 L 393 185 V 213 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
					<path class="sr-energy-target-face" d="M 351 187 H 390 V 211 H 351 Z"/>
					<path class="sr-energy-indicator" d="M 365 213 H 371 L 368 221 Z"/>
				</g>
				<g data-drop-carriage>
					<path class="sr-drop-stock" d="M 139 11 H 197 V 20 H 139 Z" data-drop-shelf fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
					<path class="sr-drop-stock" d="M 194 5 H 205 V 20 H 194 Z" fill="url(#<?php echo esc_attr( $id . '-drop-metal' ); ?>)"/>
					<rect class="sr-energy-grip" x="197" y="-8" width="29" height="23" rx="5"/>
					<path class="sr-energy-grip-mark" d="M 207 2 l 4 -4 l 4 4 M 207 6 l 4 4 l 4 -4"/>
				</g>
				<g data-drop-sphere>
					<circle class="sr-energy-sphere" cx="155" r="11" fill="url(#<?php echo esc_attr( $id . '-drop-steel' ); ?>)"/>
					<path class="sr-energy-specular" d="M 149 -4 Q 151 -8 155 -8"/>
				</g>
			</svg>
			<div class="sr-energy-drag sr-drop-drag" aria-hidden="true" data-drop-drag></div>
		</div>
		<div class="sr-energy-adjustment">
			<label for="<?php echo esc_attr( $id . '-drop-height' ); ?>"><?php esc_html_e( 'Drop height', 'system-rad' ); ?> <span data-drop-height aria-hidden="true"></span></label>
			<input id="<?php echo esc_attr( $id . '-drop-height' ); ?>" type="range" data-drop-range>
			<span><?php esc_html_e( 'Drag the carriage up or down, or use the slider.', 'system-rad' ); ?></span>
		</div>
		<dl class="sr-energy-measurements">
			<div><dt><?php esc_html_e( 'Sphere mass', 'system-rad' ); ?></dt><dd data-drop-mass></dd></div>
			<div><dt><?php esc_html_e( 'Drop height', 'system-rad' ); ?></dt><dd data-drop-elevation></dd></div>
			<div><dt><?php esc_html_e( 'Target displacement', 'system-rad' ); ?></dt><dd data-drop-displacement></dd></div>
		</dl>
	</div>
	<p class="sr-energy-observation" role="status" aria-atomic="true" data-drop-status></p>
</div>
