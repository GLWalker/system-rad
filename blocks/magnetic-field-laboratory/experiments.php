<?php
/**
 * Additional Magnetic Field Laboratory panels.
 *
 * @package SystemRad
 */

defined( 'ABSPATH' ) || exit;

$catalog = json_decode( file_get_contents( __DIR__ . '/materials.json' ), true );
$range   = static function ( $key, $label, $min, $max, $value, $unit ) {
	?>
	<label><?php echo esc_html( $label ); ?>
		<span aria-hidden="true" data-m2-output="<?php echo esc_attr( $key ); ?>"></span>
		<input type="range" data-m2-input="<?php echo esc_attr( $key ); ?>" data-unit="<?php echo esc_attr( $unit ); ?>" step="<?php echo ' cm' === $unit ? ( 'separation' === $key ? '0.5' : '0.25' ) : '1'; ?>" min="<?php echo esc_attr( $min ); ?>" max="<?php echo esc_attr( $max ); ?>" value="<?php echo esc_attr( $value ); ?>">
	</label>
	<?php
};
$toggle  = static function ( $key, $label ) {
	?>
	<label><input type="checkbox" data-m2-input="<?php echo esc_attr( $key ); ?>" checked> <?php echo esc_html( $label ); ?></label>
	<?php
};

$notes = array(
	'interaction' => array(
		__( 'Both magnets keep their prescribed magnetization. The compass and probe sample the vector sum of their fields. Move either magnet, or use the facing-pole presets and increase the center-to-center separation. The arrows on the magnets represent force, and curved arrows represent torque about each magnet’s center.', 'system-rad' ),
		__( 'We integrate the other magnet’s field over each bar’s two signed pole faces. Relative force uses μ₀Mref²A/(4π) as its reference, where A is the pole face area. Relative torque uses that force reference times the magnet’s half-length. We use 8, 16 or 32 Gauss–Legendre samples per face dimension as clearance decreases. Angles run counterclockwise from right. CW means clockwise and CCW means counterclockwise. Arrows indicate direction only. Results assume rigid, uniformly magnetized bars without magnetic feedback. The simplified pole law gives one quarter of the force at twice the pole separation. It does not describe the interaction of two complete bars at arbitrary positions.', 'system-rad' ),
		'https://pure.tue.nl/ws/files/3604214/377145965155920.pdf',
	),
	'domains'     => array(
		__( 'Each arrow represents the collective orientation within a domain. A dipole has two poles. A domain is a region containing many aligned atomic moments. Permeability describes how flux density B responds to applied field H. Retentivity is the ability to keep magnetization. Remanence is the magnetization remaining at zero field after saturation. Coercivity describes the reverse field needed to bring the chosen magnetic quantity back to zero. Here the vertical axis shows magnetization M. Compare the soft and hard presets by applying a field, removing it, then reversing it.', 'system-rad' ),
		__( 'This history-dependent teaching model uses eight bounded play operators, one per pair of schematic domains. Each operator follows changes in applied field after its threshold is crossed. The net magnetization is the average of their normalized values. The hard preset uses wider thresholds and retains more after removal. Arrow pairs have cancelling transverse components. The graph follows signed relative M versus relative H. Intersections with the vertical axis show retention. Horizontal crossings show reversal. The illustrative scales give no measured coercivity or energy loss. Run cycle sweeps to +100%, then −100%, +100% and back to zero. Clear trace preserves the current sample. Demagnetize restores its balanced state.', 'system-rad' ),
		$catalog['sources']['openstax'],
	),
	'materials'   => array(
		__( 'The same small sample geometry is used throughout. Ferromagnetic samples are strongly attracted, paramagnetic samples weakly attracted, and diamagnetic samples weakly repelled. In the classroom category Nonmagnetic, the response is practically negligible at this scale. Such samples can have nonzero susceptibility. Composition, purity and temperature matter. Bulk properties depend on the material and its history. The model neglects any feedback on the source field.', 'system-rad' ),
		__( 'For a small linear isotropic sample with negligible self-field and negligible surrounding susceptibility, F ≈ χV∇(B²)/(2μ₀). Here χ is volume susceptibility, V is sample volume, and μ₀ is vacuum permeability. Positive χ gives a force up the field-squared gradient and negative χ gives a force down it. A uniform field has no net translational force in this approximation. The bench calculates ∇(b²) using centered differences in metres and the normalized field b. Relative field-gradient drive = 100% × |∇(b²)| / |∇(b²)ref|. The reference uses X = 4 cm and 100% source strength. Here b = B/(μ₀Mref/4π). The difference offset is 0.05 mm. Doubling source strength quadruples the drive, reaching 400% at X = 4 cm. This ratio shows how the response varies with position or source strength without assigning a force value or comparing materials numerically. The arrow indicates direction only. Ferromagnetic attraction is shown separately as a qualitative tendency toward the stronger field, without a linear force law or hysteresis model.', 'system-rad' ),
		$catalog['sources']['openstax'],
	),
);

foreach ( $notes as $mode => list( $info, $calculation, $reference ) ) :
	$id = "$lab_id-$mode";
	?>
	<div id="<?php echo esc_attr( "$id-panel" ); ?>" role="tabpanel" aria-labelledby="<?php echo esc_attr( "$id-tab" ); ?>" data-mf-panel="<?php echo esc_attr( $mode ); ?>" tabindex="0" hidden>
		<div class="sr-magnetic__bench">
			<div class="sr-magnetic__workspace">
				<svg class="sr-magnetic__stage" data-m2-stage viewBox="0 0 768 480" aria-hidden="true">
					<defs>
						<pattern id="<?php echo esc_attr( "$id-grid" ); ?>" width="30" height="30" patternUnits="userSpaceOnUse" x="24">
							<path d="M30 0H0V30" class="sr-magnetic__grid"/>
						</pattern>
						<clipPath id="<?php echo esc_attr( "$id-clip" ); ?>"><rect x="24" y="21" width="720" height="438" rx="11"/></clipPath>
						<linearGradient id="<?php echo esc_attr( "$id-steel" ); ?>" x2="0" y2="1">
							<stop stop-color="#dce5eb"/><stop offset=".24" stop-color="#91a0ab"/><stop offset=".69" stop-color="#667783"/><stop offset="1" stop-color="#343f49"/>
						</linearGradient>
						<linearGradient id="<?php echo esc_attr( "$id-red" ); ?>" x2="0" y2="1">
							<stop stop-color="#dd917a"/><stop offset=".23" stop-color="#ae4e3d"/><stop offset="1" stop-color="#633029"/>
						</linearGradient>
						<marker id="<?php echo esc_attr( "$id-arrow" ); ?>" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
							<path d="M0 0L10 5 0 10Z" fill="context-stroke"/>
						</marker>
						<g id="<?php echo esc_attr( "$id-magnet" ); ?>">
							<rect class="sr-magnetic__shadow" x="-90" y="-23" width="180" height="57" rx="8"/>
							<rect x="-90" y="-27" width="180" height="54" rx="6" fill="url(#<?php echo esc_attr( "$id-steel" ); ?>)" stroke="#38414a"/>
							<path d="M0-27H83Q90-27 90-20V20Q90 27 83 27H0Z" fill="url(#<?php echo esc_attr( "$id-red" ); ?>)"/>
							<path d="M-82-22H82M0-25V25" fill="none" stroke="#fff" opacity=".46"/>
						</g>
					</defs>
					<rect class="sr-magnetic__bezel" x="12" y="9" width="744" height="462" rx="19"/>
					<rect class="sr-magnetic__bed" x="24" y="21" width="720" height="438" rx="11"/>
					<g clip-path="url(#<?php echo esc_attr( "$id-clip" ); ?>)">
						<rect x="24" y="21" width="720" height="438" fill="url(#<?php echo esc_attr( "$id-grid" ); ?>)"/>
						<?php if ( 'domains' === $mode ) : ?>
							<path class="sr-magnetic-m2__leader" d="M276 362L140 296M492 362L628 296"/>
							<rect x="139" y="73" width="490" height="224" rx="23" class="sr-magnetic__bezel"/>
							<g data-m2-domains></g>
							<rect x="212" y="347" width="344" height="55" rx="9" class="sr-magnetic__shadow"/>
							<rect x="230" y="335" width="308" height="52" rx="7" fill="url(#<?php echo esc_attr( "$id-steel" ); ?>)" stroke="#38414a"/>
							<path d="M240 342H528" stroke="#fff" opacity=".55"/>
							<path data-m2-applied class="sr-magnetic-m2__indicator" marker-end="url(#<?php echo esc_attr( "$id-arrow" ); ?>)"/>
						<?php else : ?>
							<path class="sr-magnetic__axes" d="M24 240H744M384 21V459"/>
							<g data-m2-lines></g>
							<?php foreach ( 'interaction' === $mode ? array( 'a', 'b' ) : array( 'a' ) as $magnet ) : ?>
								<g data-m2-object="<?php echo esc_attr( $magnet ); ?>" <?php if ( 'interaction' === $mode ) : ?>data-m2-drag="<?php echo esc_attr( $magnet ); ?>"<?php endif; ?>>
									<rect class="sr-magnetic__hit" x="-99" y="-36" width="198" height="72"/>
									<use href="#<?php echo esc_attr( "$id-magnet" ); ?>"/>
									<text class="sr-magnetic__pole" data-m2-pole="s" x="-45">S</text>
									<text class="sr-magnetic__pole" data-m2-pole="n" x="45">N</text>
									<?php if ( 'interaction' === $mode ) : ?>
										<text class="sr-magnetic-m2__label" y="-42"><?php echo esc_html( strtoupper( $magnet ) ); ?></text>
									<?php endif; ?>
								</g>
							<?php endforeach; ?>
							<?php if ( 'interaction' === $mode ) : ?>
								<?php $draw_instruments( $id, true ); ?>
							<?php else : ?>
								<g data-m2-object="sample" data-m2-drag="sample">
									<rect class="sr-magnetic__hit" x="-48" y="-48" width="96" height="96"/>
									<rect class="sr-magnetic__shadow" x="-19" y="-11" width="38" height="32" rx="5"/>
									<rect x="-17" y="-15" width="34" height="30" rx="5" fill="url(#<?php echo esc_attr( "$id-steel" ); ?>)" stroke="#38414a"/>
									<path d="M-12-10H12" stroke="#fff" opacity=".65"/>
								</g>
							<?php endif; ?>
							<g data-m2-indicators></g>
						<?php endif; ?>
					</g>
				</svg>
				<p class="sr-magnetic__legend">
					<?php if ( 'domains' === $mode ) : ?>
						<span data-m2-reading="domain-caption"
							data-applied="<?php esc_attr_e( 'The cutaway shows paired domains. The arrow above the sample shows field direction. Its length is amplified for visibility.', 'system-rad' ); ?>"
							data-retained="<?php esc_attr_e( 'No field is applied. The domain arrows show that the sample retains magnetization.', 'system-rad' ); ?>"
							data-balanced="<?php esc_attr_e( 'No field is applied. The domain arrows balance, so the sample has no net magnetization.', 'system-rad' ); ?>"></span>
					<?php elseif ( 'interaction' === $mode ) : ?>
						<?php esc_html_e( 'Drag the bars, compass or probe. Straight gold arrows show force direction. Curved arrows show torque. The separation slider restores the facing arrangement.', 'system-rad' ); ?>
					<?php else : ?>
						<?php esc_html_e( 'Drag the sample along the axis. The dashed arrow below points toward stronger field. The solid arrow above shows sample response.', 'system-rad' ); ?>
					<?php endif; ?>
				</p>
				<?php if ( 'domains' === $mode ) : ?>
					<figure class="sr-magnetic__loop">
						<figcaption><?php esc_html_e( 'Relative magnetization vs. applied field', 'system-rad' ); ?></figcaption>
						<svg viewBox="0 0 344 168" role="img" aria-label="<?php esc_attr_e( 'Normalized magnetic hysteresis', 'system-rad' ); ?>" aria-describedby="<?php echo esc_attr( "$id-description" ); ?>">
							<path class="sr-magnetic__grid" d="M40 17H304V137H40ZM106 17V137M238 17V137M40 47H304M40 107H304"/>
							<path class="sr-magnetic__axes" d="M40 77H304M172 17V137"/>
							<text x="31" y="22" text-anchor="end">+1</text><text x="31" y="82" text-anchor="end">0</text><text x="31" y="141" text-anchor="end">−1</text>
							<text x="40" y="157" text-anchor="middle">−1</text><text x="172" y="157" text-anchor="middle">0</text><text x="304" y="157" text-anchor="middle">+1</text>
							<text x="182" y="14">M</text><text x="314" y="82">H</text>
							<polyline data-m2-trace fill="none"/>
							<circle data-m2-point r="5"/>
						</svg>
						<p class="sr-magnetic__hint" data-m2-description id="<?php echo esc_attr( "$id-description" ); ?>"></p>
					</figure>
				<?php endif; ?>
			</div>
			<div class="sr-magnetic__console">
				<?php require __DIR__ . '/experiment-controls.php'; ?>
				<p class="sr-magnetic__sr" role="status" data-m2-status></p>
			</div>
		</div>
		<div class="sr-magnetic__notes">
			<?php ob_start(); ?>
			<details>
				<summary><?php esc_html_e( 'Model Info', 'system-rad' ); ?></summary>
				<p><?php echo esc_html( $info ); ?></p>
				<p><a href="<?php echo esc_url( $reference ); ?>"><?php esc_html_e( 'Scientific reference', 'system-rad' ); ?></a></p>
				<?php if ( 'materials' === $mode ) : ?>
					<p><a href="<?php echo esc_url( $catalog['sources']['gsu'] ); ?>"><?php esc_html_e( 'Material classifications', 'system-rad' ); ?></a> · <a href="<?php echo esc_url( $catalog['sources']['crc'] ); ?>"><?php esc_html_e( 'Reference for elemental beryllium', 'system-rad' ); ?></a></p>
				<?php endif; ?>
			</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
			<?php ob_start(); ?>
			<details>
				<summary><?php esc_html_e( 'Calculations', 'system-rad' ); ?></summary>
				<p><?php echo esc_html( $calculation ); ?></p>
			</details>
			<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
		</div>
	</div>
<?php endforeach; ?>
