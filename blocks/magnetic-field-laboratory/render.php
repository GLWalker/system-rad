<?php
/**
 * Magnetic Field Laboratory dynamic block.
 *
 * @package SystemRad
 */

defined( 'ABSPATH' ) || exit;

$lab_id  = wp_unique_id( 'sr-magnetic-' );
$wrapper = get_block_wrapper_attributes( array( 'class' => 'sr-magnetic' ) );
$draw_instruments = static function ( $instrument_id, $interaction ) {
	?>
				<defs>
					<linearGradient id="<?php echo esc_attr( $instrument_id . '-brass' ); ?>" x2=".85" y2="1">
						<stop stop-color="#faf0c2"/><stop offset=".28" stop-color="#af8a52"/><stop offset=".51" stop-color="#73532e"/><stop offset=".75" stop-color="#d9b979"/><stop offset="1" stop-color="#70512e"/>
					</linearGradient>
					<radialGradient id="<?php echo esc_attr( $instrument_id . '-dial' ); ?>" cx=".41" cy=".34" r=".68">
						<stop stop-color="#fff8e5"/><stop offset=".75" stop-color="#efe8d5"/><stop offset="1" stop-color="#b8ad92"/>
					</radialGradient>
				</defs>
				<g <?php if ( $interaction ) : ?>data-m2-object="compass" data-m2-drag="compass"<?php else : ?>data-mf-drag="compass"<?php endif; ?> transform="translate(271.5 144)">
					<circle class="sr-magnetic__hit" r="47"/>
					<circle class="sr-magnetic__shadow" cy="4" r="37"/>
					<circle r="37" fill="url(#<?php echo esc_attr( $instrument_id . '-brass' ); ?>)" stroke="#62482d"/>
					<circle r="31" fill="url(#<?php echo esc_attr( $instrument_id . '-dial' ); ?>)" stroke="#634b31"/>
					<circle r="25" fill="none" stroke="#6e644f" stroke-dasharray="1 5.54" stroke-width="3"/>
					<path d="M0-26v7M0 26v-7M-26 0h7M26 0h-7" stroke="#524731" stroke-width="2"/>
					<g <?php if ( $interaction ) : ?>data-m2-needle<?php else : ?>data-mf-needle hidden<?php endif; ?>>
						<path d="M0-5 23 0 0 5Z" fill="#9f382d"/>
						<path d="M0-5L-23 0 0 5Z" fill="#4a5a64"/>
					</g>
					<circle r="3.4" fill="#634b31" stroke="#f1dcaf"/>
				</g>
				<g <?php if ( $interaction ) : ?>data-m2-object="probe" data-m2-drag="probe"<?php else : ?>data-mf-drag="probe"<?php endif; ?> transform="translate(538.5 151.5)">
					<circle class="sr-magnetic__hit" r="45"/>
					<path d="M17-16 45-44Q66-66 97-51L128-38" fill="none" stroke="#82735b" stroke-width="4" stroke-linecap="round"/>
					<g transform="rotate(-45)">
						<rect x="4" y="-8" width="48" height="16" rx="4" fill="url(#<?php echo esc_attr( $instrument_id . '-brass' ); ?>)" stroke="#58452b"/>
						<rect x="22" y="-8" width="26" height="16" rx="3" fill="url(#<?php echo esc_attr( $instrument_id . '-steel' ); ?>)" stroke="#38414a"/>
						<path d="M26-6v12m4-12v12m4-12v12m4-12v12m4-12v12" stroke="#33424e" opacity=".7"/>
					</g>
					<circle class="sr-magnetic__sample" r="6"/>
					<path class="sr-magnetic__crosshair" d="M-11 0h22M0-11v22"/>
				</g>
	<?php
};
$experiments = array(
	'explorer'    => __( 'Field Explorer', 'system-rad' ),
	'interaction' => __( 'Magnetic Interaction', 'system-rad' ),
	'domains'     => __( 'Magnetic Domains', 'system-rad' ),
	'materials'   => __( 'Material Response', 'system-rad' ),
);
?>
<section <?php echo $wrapper; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped by WordPress. ?>
	aria-labelledby="<?php echo esc_attr( $lab_id . '-title' ); ?>"
	data-unavailable="<?php echo esc_attr__( 'At or inside magnet', 'system-rad' ); ?>"
	data-no-heading="<?php echo esc_attr__( 'No defined heading', 'system-rad' ); ?>"
	data-probe-reading="<?php echo esc_attr__( 'Relative flux density', 'system-rad' ); ?>"
	data-probe-heading="<?php echo esc_attr__( 'Probe direction', 'system-rad' ); ?>"
	data-compass-heading="<?php echo esc_attr__( 'Compass direction', 'system-rad' ); ?>">
	<header class="sr-magnetic__header">
		<div>
			<h2 id="<?php echo esc_attr( $lab_id . '-title' ); ?>"><?php esc_html_e( 'Magnetic Field Laboratory', 'system-rad' ); ?></h2>
			<p><?php esc_html_e( 'Field Explorer', 'system-rad' ); ?></p>
		</div>
		<button type="button" data-mf-reset hidden><?php esc_html_e( 'Reset', 'system-rad' ); ?></button>
	</header>
	<div class="sr-magnetic__tabs" role="tablist" aria-label="<?php esc_attr_e( 'Magnetic experiments', 'system-rad' ); ?>" data-mf-tabs hidden>
		<?php foreach ( $experiments as $mode => $label ) : ?>
			<button type="button" role="tab" id="<?php echo esc_attr( "$lab_id-$mode-tab" ); ?>" aria-controls="<?php echo esc_attr( "$lab_id-$mode-panel" ); ?>" aria-selected="<?php echo 'explorer' === $mode ? 'true' : 'false'; ?>" tabindex="<?php echo 'explorer' === $mode ? '0' : '-1'; ?>" data-mode="<?php echo esc_attr( $mode ); ?>"><?php echo esc_html( $label ); ?></button>
		<?php endforeach; ?>
	</div>
	<div data-mf-panel="explorer" id="<?php echo esc_attr( "$lab_id-explorer-panel" ); ?>">
	<div class="sr-magnetic__bench">
		<div class="sr-magnetic__workspace">
			<svg class="sr-magnetic__stage" data-mf-stage viewBox="0 0 768 480" aria-hidden="true">
				<defs>
					<pattern id="<?php echo esc_attr( $lab_id . '-grid' ); ?>" width="30" height="30" patternUnits="userSpaceOnUse" x="24" y="0">
						<path d="M30 0H0V30" class="sr-magnetic__grid"/>
					</pattern>
					<clipPath id="<?php echo esc_attr( $lab_id . '-clip' ); ?>"><rect x="24" y="21" width="720" height="438" rx="11"/></clipPath>
					<linearGradient id="<?php echo esc_attr( $lab_id . '-red' ); ?>" x2="0" y2="1">
						<stop stop-color="#d88369"/><stop offset=".16" stop-color="#ad4a37"/><stop offset=".76" stop-color="#813123"/><stop offset="1" stop-color="#582821"/>
					</linearGradient>
					<linearGradient id="<?php echo esc_attr( $lab_id . '-steel' ); ?>" x2="0" y2="1">
						<stop stop-color="#e0e7eb"/><stop offset=".19" stop-color="#8497a5"/><stop offset=".71" stop-color="#566571"/><stop offset="1" stop-color="#33424e"/>
					</linearGradient>
				</defs>
				<rect class="sr-magnetic__bezel" x="12" y="9" width="744" height="462" rx="19"/>
				<rect class="sr-magnetic__bed" x="24" y="21" width="720" height="438" rx="11"/>
				<g clip-path="url(#<?php echo esc_attr( $lab_id . '-clip' ); ?>)">
					<rect x="24" y="21" width="720" height="438" fill="url(#<?php echo esc_attr( $lab_id . '-grid' ); ?>)"/>
					<path class="sr-magnetic__axes" d="M24 240H744M384 21V459"/>
					<g data-mf-lines></g>
				</g>
				<path class="sr-magnetic__registration" d="M32 48V30H50M718 30H736V48M32 432V450H50M718 450H736V432"/>
				<g data-mf-drag="magnet" transform="translate(384 240) rotate(180)">
					<rect class="sr-magnetic__hit" x="-101" y="-36" width="202" height="72"/>
					<rect class="sr-magnetic__shadow" x="-90" y="-23" width="180" height="57" rx="8"/>
					<rect x="-90" y="-27" width="180" height="54" rx="6" fill="url(#<?php echo esc_attr( $lab_id . '-steel' ); ?>)"/>
					<path d="M0-27H83Q90-27 90-20V20Q90 27 83 27H0Z" fill="url(#<?php echo esc_attr( $lab_id . '-red' ); ?>)"/>
					<rect x="-89.5" y="-26.5" width="179" height="53" rx="6" fill="none" stroke="#38414a"/>
					<path d="M-81-23H82M0-26V26" fill="none" stroke="#fff" opacity=".45"/>
					<path d="M-80 22H80" fill="none" stroke="#161d23" opacity=".48"/>
					<text class="sr-magnetic__pole" data-mf-s x="-45" y="0" transform="rotate(180 -45 0)">S</text>
					<text class="sr-magnetic__pole" data-mf-n x="45" y="0" transform="rotate(180 45 0)">N</text>
				</g>
				<g data-mf-drag="rotate" transform="translate(384 240) rotate(180)" hidden>
					<rect class="sr-magnetic__hit" x="-38" y="27" width="76" height="74"/>
					<path d="M0 27V43" stroke="#ad956e" stroke-width="3"/>
					<circle cy="49" r="11" fill="url(#<?php echo esc_attr( $lab_id . '-brass' ); ?>)" stroke="#3c3122"/>
					<path d="M-5 50a5 5 0 1 1 8 3m0-4v4h4" fill="none" stroke="#30271d" stroke-width="1.5"/>
				</g>
				<?php $draw_instruments( $lab_id, false ); ?>
			</svg>
			<p class="sr-magnetic__legend"><?php esc_html_e( 'Arrows follow the external field from N to S. The crosshair marks the probe sample.', 'system-rad' ); ?></p>
		</div>

		<div class="sr-magnetic__console">
			<dl class="sr-magnetic__readout">
				<div class="sr-magnetic__primary"><dt><?php esc_html_e( 'Relative flux density', 'system-rad' ); ?></dt><dd data-mf-value="magnitude">—</dd></div>
				<div><dt><?php esc_html_e( 'Probe direction', 'system-rad' ); ?></dt><dd data-mf-value="heading">—</dd></div>
				<div><dt><?php esc_html_e( 'Compass direction', 'system-rad' ); ?></dt><dd data-mf-value="compass">—</dd></div>
				<div><dt><?php esc_html_e( 'Probe position (x, y)', 'system-rad' ); ?></dt><dd data-mf-value="position">—</dd></div>
			</dl>
			<div data-mf-controls hidden>
				<div class="sr-magnetic__sliders">
					<label><?php esc_html_e( 'Magnet strength', 'system-rad' ); ?> <span aria-hidden="true" data-mf-output="strength">100%</span><input type="range" data-mf-input="strength" min="0" max="200" value="100"></label>
					<label><?php esc_html_e( 'North pole orientation', 'system-rad' ); ?> <span aria-hidden="true" data-mf-output="angle">180°</span><input type="range" data-mf-input="angle" min="0" max="359" value="180"></label>
				</div>
				<fieldset class="sr-magnetic__toggles">
					<legend><?php esc_html_e( 'Show on the bench', 'system-rad' ); ?></legend>
					<label><input type="checkbox" data-mf-input="lines" checked> <?php esc_html_e( 'Field lines', 'system-rad' ); ?></label>
					<label><input type="checkbox" data-mf-input="showCompass" checked> <?php esc_html_e( 'Compass', 'system-rad' ); ?></label>
					<label><input type="checkbox" data-mf-input="showProbe" checked> <?php esc_html_e( 'Probe', 'system-rad' ); ?></label>
				</fieldset>
				<?php ob_start(); ?>
				<details class="sr-magnetic__position">
					<summary><?php esc_html_e( 'Position instruments', 'system-rad' ); ?></summary>
					<?php
					$instruments = array(
						'magnet'  => array( __( 'Magnet', 'system-rad' ), 14, 7, 0, 0 ),
						'compass' => array( __( 'Compass', 'system-rad' ), 20, 10, -7.5, 6.4 ),
						'probe'   => array( __( 'Probe', 'system-rad' ), 20, 10, 10.3, 5.9 ),
					);
					foreach ( $instruments as $key => list( $label, $limit_x, $limit_y, $initial_x, $initial_y ) ) :
						?>
						<fieldset data-mf-position="<?php echo esc_attr( $key ); ?>">
							<legend><?php echo esc_html( $label ); ?></legend>
							<?php foreach ( array( 'x' => array( $limit_x, $initial_x ), 'y' => array( $limit_y, $initial_y ) ) as $axis => list( $limit, $initial ) ) : ?>
								<label><?php echo 'x' === $axis ? esc_html__( 'X (cm)', 'system-rad' ) : esc_html__( 'Y (cm)', 'system-rad' ); ?>
									<input type="number" data-mf-axis="<?php echo esc_attr( $axis ); ?>" min="<?php echo esc_attr( -$limit ); ?>" max="<?php echo esc_attr( $limit ); ?>" step="0.1" value="<?php echo esc_attr( $initial ); ?>">
								</label>
							<?php endforeach; ?>
						</fieldset>
					<?php endforeach; ?>
				</details>
				<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
				<p class="sr-magnetic__hint"><?php esc_html_e( 'Drag the instruments to move them. Turn the brass knob to rotate the magnet.', 'system-rad' ); ?></p>
			</div>
			<p data-mf-static><?php esc_html_e( 'Enable JavaScript to move the instruments and take readings.', 'system-rad' ); ?></p>
			<p class="sr-magnetic__sr" aria-live="polite" aria-atomic="true" data-mf-announcement></p>
		</div>
	</div>
	<div class="sr-magnetic__notes">
		<?php ob_start(); ?>
		<details>
			<summary><?php esc_html_e( 'Model Info', 'system-rad' ); ?></summary>
			<p><?php esc_html_e( 'A uniformly magnetized rectangular bar produces a three-dimensional field. This bench samples its midplane in air. The compass aligns with the local field, and the probe samples at the center of its crosshair. Their readings are unavailable inside or at the magnet surface.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'Magnetic field lines form loops. Only their external paths are drawn here, and their spacing is illustrative. The model omits Earth’s field and the influence of the compass and probe on the magnet. Strength is relative because no specific magnet has been calibrated.', 'system-rad' ); ?></p>
			<p><a href="https://doi.org/10.1063/1.1883308"><?php esc_html_e( 'Finite bar magnet field reference', 'system-rad' ); ?></a></p>
		</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
		<?php ob_start(); ?>
		<details>
			<summary><?php esc_html_e( 'Calculations', 'system-rad' ); ?></summary>
			<p><?php esc_html_e( 'The bar measures 12 × 3.6 × 3 cm. Its two end faces contribute with opposite signs. For each face we integrate (r − r′)/|r − r′|³ over face area dA and multiply by M/Mref. Here r is the sample, r′ is a point on a face, lengths are in metres, and M/Mref is the strength setting divided by 100.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'Let b = B/(μ₀Mref/4π), where B is flux density, μ₀ is vacuum permeability and Mref is the reference magnetization. The relative magnitude is √(bx² + by² + bz²). Direction is atan2(by, bx), counterclockwise from right. The midplane has bz = 0.', 'system-rad' ); ?></p>
			<p><?php esc_html_e( 'Current relative probe components (bx, by):', 'system-rad' ); ?> <span data-mf-value="components">—</span></p>
			<p><?php esc_html_e( 'For calibrated flux density, 1 T equals 1,000 mT or 10,000 G. These conversions do not give absolute units to a relative reading.', 'system-rad' ); ?> <a href="https://www.nist.gov/system/files/documents/pml/electromagnetics/magnetics/magnetic_units.pdf"><?php esc_html_e( 'NIST unit reference', 'system-rad' ); ?></a></p>
		</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
	</div>
	</div>
	<?php require __DIR__ . '/experiments.php'; ?>
</section>
