<?php
/**
 * Mode-specific controls and readouts for the magnetic bench.
 *
 * @package SystemRad
 */

defined( 'ABSPATH' ) || exit;

$readouts = array(
	'interaction' => array(
		'separation' => __( 'Center separation', 'system-rad' ),
		'orientation' => __( 'Relative north orientation', 'system-rad' ),
		'force' => __( 'Relative force on B', 'system-rad' ),
		'torque' => __( 'Relative torque on A / B', 'system-rad' ),
		'probe' => __( 'Relative probe field / direction', 'system-rad' ),
		'compass' => __( 'Compass direction', 'system-rad' ),
	),
	'domains' => array(
		'magnetization' => __( 'Relative net magnetization', 'system-rad' ),
		'direction' => __( 'Net direction', 'system-rad' ),
		'retained' => __( 'Retained at zero field', 'system-rad' ),
	),
	'materials' => array(
		'classification' => __( 'Classification', 'system-rad' ),
		'response' => __( 'Qualitative response', 'system-rad' ),
		'field' => __( 'Relative external field', 'system-rad' ),
		'gradient' => __( 'Gradient magnitude |∇(b²)|', 'system-rad' ),
		'drive' => __( 'Relative field-gradient drive', 'system-rad' ),
	),
);
?>
<dl class="sr-magnetic__readout">
	<?php foreach ( $readouts[ $mode ] as $key => $label ) : ?>
		<div><dt><?php echo esc_html( $label ); ?></dt><dd data-m2-reading="<?php echo esc_attr( $key ); ?>">—</dd></div>
	<?php endforeach; ?>
</dl>
<?php if ( 'materials' === $mode ) : ?>
	<p class="sr-magnetic__hint"><?php esc_html_e( '100% marks the gradient at X = 4 cm and 100% strength. Moving the sample or changing strength can raise or lower this value. Equal drive can produce different forces in different materials.', 'system-rad' ); ?></p>
<?php endif; ?>

<?php if ( 'interaction' === $mode ) : ?>
	<div class="sr-magnetic-m2__actions">
		<button type="button" data-m2-action="attract"><?php esc_html_e( 'Unlike poles', 'system-rad' ); ?></button>
		<button type="button" data-m2-action="repel"><?php esc_html_e( 'Like poles', 'system-rad' ); ?></button>
	</div>
	<div class="sr-magnetic__sliders">
		<?php $range( 'separation', __( 'Coaxial center separation', 'system-rad' ), 13, 28, 17, ' cm' ); ?>
	</div>
	<?php foreach ( array( 'a' => __( 'Magnet A', 'system-rad' ), 'b' => __( 'Magnet B', 'system-rad' ) ) as $key => $label ) : ?>
		<?php ob_start(); ?>
		<details class="sr-magnetic-m2__adjust">
			<summary><?php echo esc_html( $label ); ?></summary>
			<div class="sr-magnetic__sliders">
				<?php
				$range( "$key-strength", $label . ' · ' . __( 'Strength', 'system-rad' ), 0, 200, 100, '%' );
				$range( "$key-x", $label . ' · ' . __( 'Horizontal position', 'system-rad' ), -15, 15, 0, ' cm' );
				$range( "$key-y", $label . ' · ' . __( 'Vertical position', 'system-rad' ), -8, 8, 0, ' cm' );
				$range( "$key-angle", $label . ' · ' . __( 'North orientation', 'system-rad' ), 0, 359, 0, '°' );
				?>
			</div>
		</details>
		<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
	<?php endforeach; ?>
	<?php ob_start(); ?>
	<details class="sr-magnetic-m2__adjust">
		<summary><?php esc_html_e( 'Position compass and probe', 'system-rad' ); ?></summary>
		<div class="sr-magnetic__sliders">
			<?php
			$range( 'compass-x', __( 'Compass X', 'system-rad' ), -20, 20, -8, ' cm' );
			$range( 'compass-y', __( 'Compass Y', 'system-rad' ), -11, 11, 7, ' cm' );
			$range( 'probe-x', __( 'Probe X', 'system-rad' ), -20, 20, 5, ' cm' );
			$range( 'probe-y', __( 'Probe Y', 'system-rad' ), -11, 11, 8, ' cm' );
			?>
		</div>
	</details>
	<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
	<fieldset class="sr-magnetic__toggles">
		<legend><?php esc_html_e( 'Show on the bench', 'system-rad' ); ?></legend>
		<?php
		$toggle( 'lines', __( 'Field lines', 'system-rad' ) );
		$toggle( 'loads', __( 'Force and torque', 'system-rad' ) );
		$toggle( 'compass', __( 'Compass', 'system-rad' ) );
		$toggle( 'probe', __( 'Probe', 'system-rad' ) );
		?>
	</fieldset>
<?php else : ?>
	<label class="sr-magnetic-m2__select">
		<?php esc_html_e( 'Material sample', 'system-rad' ); ?>
		<select data-m2-input="material">
			<?php foreach ( $catalog['records'] as $material_id => $record ) : ?>
				<?php if ( ( 'domains' === $mode ) === isset( $record['domainPreset'] ) ) : ?>
					<option value="<?php echo esc_attr( $material_id ); ?>" data-record="<?php echo esc_attr( wp_json_encode( $record ) ); ?>"><?php echo esc_html( translate( $record['name'], 'system-rad' ) ); ?></option>
				<?php endif; ?>
			<?php endforeach; ?>
		</select>
	</label>
	<p class="sr-magnetic__hint" data-m2-reading="material-description"></p>
	<?php if ( 'domains' === $mode ) : ?>
		<div class="sr-magnetic__sliders">
			<?php $range( 'field', __( 'Applied field (− left / + right)', 'system-rad' ), -100, 100, 0, '%' ); ?>
		</div>
		<div class="sr-magnetic-m2__actions">
			<button type="button" data-m2-action="remove"><?php esc_html_e( 'Remove field', 'system-rad' ); ?></button>
			<button type="button" data-m2-action="reverse"><?php esc_html_e( 'Reverse field', 'system-rad' ); ?></button>
			<button type="button" data-m2-action="cycle"><?php esc_html_e( 'Run full cycle', 'system-rad' ); ?></button>
			<button type="button" data-m2-action="clear"><?php esc_html_e( 'Clear trace', 'system-rad' ); ?></button>
			<button type="button" data-m2-action="demagnetize"><?php esc_html_e( 'Demagnetize', 'system-rad' ); ?></button>
		</div>
	<?php else : ?>
		<div class="sr-magnetic__sliders">
			<?php
			$range( 'strength', __( 'Source strength', 'system-rad' ), 0, 200, 100, '%' );
			$range( 'position', __( 'Sample position X', 'system-rad' ), 4, 20, 8, ' cm' );
			?>
		</div>
		<fieldset class="sr-magnetic__toggles">
			<legend><?php esc_html_e( 'Show on the bench', 'system-rad' ); ?></legend>
			<?php
			$toggle( 'lines', __( 'Field lines', 'system-rad' ) );
			$toggle( 'gradient', __( 'Gradient direction', 'system-rad' ) );
			$toggle( 'response', __( 'Response direction', 'system-rad' ) );
			?>
		</fieldset>
	<?php endif; ?>
<?php endif; ?>
