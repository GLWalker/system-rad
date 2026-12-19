<?php

defined( 'ABSPATH' ) || exit;

$elements = json_decode( file_get_contents( __DIR__ . '/elements.json' ), true );
$sources  = json_decode( file_get_contents( __DIR__ . '/sources.json' ), true );
$notes    = json_decode( file_get_contents( __DIR__ . '/element-notes.json' ), true );
$imaging  = json_decode( file_get_contents( __DIR__ . '/applications.json' ), true );
$binding  = json_decode( file_get_contents( __DIR__ . '/binding-energies.json' ), true );
$marker_id = wp_unique_id( 'sr-atomic-relevance-' );
$filter_id = wp_unique_id( 'sr-atomic-application-' );
$model_id  = wp_unique_id( 'sr-atomic-model-info-' );
$classes  = array(
	'nonmetal'        => __( 'Nonmetal', 'system-rad' ),
	'alkali'          => __( 'Alkali metal', 'system-rad' ),
	'alkaline-earth'  => __( 'Alkaline earth metal', 'system-rad' ),
	'transition'      => __( 'Transition metal', 'system-rad' ),
	'post-transition' => __( 'Post-transition metal', 'system-rad' ),
	'metalloid'       => __( 'Metalloid', 'system-rad' ),
	'halogen'         => __( 'Halogen', 'system-rad' ),
	'noble-gas'       => __( 'Noble gas', 'system-rad' ),
	'lanthanide'      => __( 'Lanthanide', 'system-rad' ),
	'actinide'        => __( 'Actinide', 'system-rad' ),
);
$configuration_notes = array(
	'predicted' => __( 'Theoretical prediction', 'system-rad' ),
	'supported' => __( 'Prediction supported by ionization measurements', 'system-rad' ),
);
$series   = array(
	'lanthanide' => array( 'label' => __( 'Lanthanides', 'system-rad' ), 'first' => 57, 'last' => 71, 'period' => 6, 'row' => 9 ),
	'actinide'   => array( 'label' => __( 'Actinides', 'system-rad' ), 'first' => 89, 'last' => 103, 'period' => 7, 'row' => 10 ),
);
$selected = array_column( $elements, null, 'z' )[74];
$labels   = array(
	'position'      => __( 'Group · Period', 'system-rad' ),
	'weight'        => __( 'Standard atomic weight', 'system-rad' ),
	'massNumber'    => __( 'Representative isotope mass number', 'system-rad' ),
	'isotope'       => __( 'Isotope shown', 'system-rad' ),
	'particles'    => __( 'Protons · Neutrons · Electrons', 'system-rad' ),
	'configuration' => __( 'Ground-state configuration', 'system-rad' ),
	'shells'        => __( 'Electrons by shell', 'system-rad' ),
	'kEdge'         => __( 'K absorption edge', 'system-rad' ),
);
$initial  = array(
	'position'      => $selected['group'] . ' · ' . $selected['period'],
	'weight'        => $selected['weight'],
	'massNumber'    => '',
	'isotope'       => $selected['symbol'] . '-' . $selected['isotope'],
	'particles'    => $selected['z'] . ' · ' . ( $selected['isotope'] - $selected['z'] ) . ' · ' . $selected['z'],
	'configuration' => $selected['configuration'],
	'shells'        => implode( '–', $selected['shells'] ),
	'kEdge'         => $selected['kEdge'] . ' keV',
);
$render_details = static function ( $label, $content ) {
	$class = 'is-style-system-flat-panel';
	$html  = '<details class="wp-block-details ' . $class . '"><summary>' . esc_html( $label ) . '</summary>' . $content . '</details>';
	return render_block(
		array(
			'blockName'    => 'core/details',
			'attrs'        => array( 'className' => $class ),
			'innerHTML'    => $html,
			'innerContent' => array( $html ),
			'innerBlocks'  => array(),
		)
	);
};
?>
<section <?php echo get_block_wrapper_attributes( array( 'class' => 'sr-atomic' ) ); ?> data-sr-atomic aria-label="<?php esc_attr_e( 'Interactive Periodic Table', 'system-rad' ); ?>">
	<header class="sr-atomic__toolbar">
		<h2><?php esc_html_e( 'Interactive Periodic Table', 'system-rad' ); ?></h2>
		<form data-search class="sr-atomic__search" role="search" aria-label="<?php esc_attr_e( 'Find an element in the lab', 'system-rad' ); ?>" hidden>
			<label>
				<span class="screen-reader-text"><?php esc_html_e( 'Element name, symbol or atomic number', 'system-rad' ); ?></span>
				<input type="search" placeholder="<?php esc_attr_e( 'Search', 'system-rad' ); ?>">
			</label>
			<button type="submit"><?php esc_html_e( 'Select', 'system-rad' ); ?></button>
		</form>
		<button type="button" class="sr-atomic__info-toggle" data-model-info-toggle aria-expanded="false" aria-controls="<?php echo esc_attr( $model_id ); ?>" hidden><?php esc_html_e( 'Model info', 'system-rad' ); ?></button>
		<div class="sr-atomic__info" id="<?php echo esc_attr( $model_id ); ?>" data-model-info>
				<p><?php esc_html_e( 'This neutral-atom model uses animated shell guides to show electron populations. In quantum mechanics, orbitals describe where an electron can be found. The paths, motion speeds, particle sizes and distances here are illustrative.', 'system-rad' ); ?></p>
				<p><?php esc_html_e( 'Groups are columns and periods are rows. Main-group patterns can help identify outer-shell populations. In transition metals, electrons in subshells of different principal shells can participate in bonding.', 'system-rad' ); ?></p>
				<p><?php esc_html_e( 'A neutral atom has one electron per proton. Neutron count is the mass number of the displayed isotope minus the atomic number. Standard atomic weight describes natural isotopic composition and is dimensionless.', 'system-rad' ); ?></p>
				<p><?php esc_html_e( 'Square brackets around a mass number identify the representative isotope for an element without a standard atomic weight. The detached lanthanide and actinide series have a period but no individual group numbers in this layout. Superheavy family labels follow periodic placement. Predicted configurations are marked in the element details.', 'system-rad' ); ?></p>
		</div>
	</header>
	<div class="sr-atomic__table-pane">
		<p class="sr-atomic__caption"><?php esc_html_e( '118 elements · Columns are groups. Rows are periods.', 'system-rad' ); ?> <span class="sr-atomic__scroll-hint"><?php esc_html_e( 'Scroll across to explore.', 'system-rad' ); ?></span></p>
		<div class="sr-atomic__exploration" data-exploration hidden>
			<div class="sr-atomic__modes" role="group" aria-label="<?php esc_attr_e( 'Explore elements', 'system-rad' ); ?>">
				<button type="button" data-mode="all" aria-pressed="true"><?php esc_html_e( 'All Elements', 'system-rad' ); ?></button>
				<button type="button" data-mode="radiographic" aria-pressed="false"><?php esc_html_e( 'Radiographic Elements', 'system-rad' ); ?></button>
			</div>
			<div data-application-filter hidden>
				<label for="<?php echo esc_attr( $filter_id ); ?>"><?php esc_html_e( 'Application', 'system-rad' ); ?></label>
				<select id="<?php echo esc_attr( $filter_id ); ?>">
					<option value=""><?php esc_html_e( 'All applications', 'system-rad' ); ?></option>
					<?php foreach ( $imaging['categories'] as $key => $label ) : ?>
						<option value="<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $label ); ?></option>
					<?php endforeach; ?>
				</select>
			</div>
		</div>
		<p class="sr-atomic__relevance-status" data-relevance-status role="status" hidden></p>
		<span class="screen-reader-text" id="<?php echo esc_attr( $marker_id ); ?>" data-relevance-description hidden></span>
		<p class="sr-atomic__search-status" data-search-status role="status" hidden></p>
		<div class="sr-atomic__scroll" tabindex="0" role="region" aria-label="<?php esc_attr_e( 'Periodic table', 'system-rad' ); ?>">
			<div class="sr-atomic__grid">
				<?php for ( $group = 1; $group <= 18; $group++ ) : ?>
					<span class="sr-atomic__axis" data-group="<?php echo esc_attr( $group ); ?>" aria-hidden="true" style="grid-column:<?php echo esc_attr( $group + 1 ); ?>;grid-row:1"><?php echo esc_html( $group ); ?></span>
				<?php endfor; ?>
				<?php for ( $period = 1; $period <= 7; $period++ ) : ?>
					<span class="sr-atomic__axis" data-period="<?php echo esc_attr( $period ); ?>" aria-hidden="true" style="grid-column:1;grid-row:<?php echo esc_attr( $period + 1 ); ?>"><?php echo esc_html( $period ); ?></span>
				<?php endfor; ?>
				<?php foreach ( $series as $family => $band ) : ?>
					<span class="sr-atomic__series-marker" style="grid-column:4;grid-row:<?php echo esc_attr( $band['period'] + 1 ); ?>"><?php echo esc_html( $band['first'] . '–' . $band['last'] ); ?></span>
					<span class="sr-atomic__series-label" data-class="<?php echo esc_attr( $family ); ?>" style="grid-column:1 / span 3;grid-row:<?php echo esc_attr( $band['row'] ); ?>"><?php echo esc_html( $band['label'] ); ?></span>
				<?php endforeach; ?>
				<?php foreach ( $elements as $element ) :
					$band   = $series[ $element['class'] ] ?? null;
					$column = $band ? 4 + $element['z'] - $band['first'] : $element['group'] + 1;
					$row    = $band ? $band['row'] : $element['period'] + 1;
					$family = $classes[ $element['class'] ];
					?>
					<button type="button" disabled class="sr-atomic__tile" data-element="<?php echo esc_attr( $element['z'] ); ?>" data-class="<?php echo esc_attr( $element['class'] ); ?>" aria-label="<?php echo esc_attr( $element['z'] . ' ' . $element['name'] . ' (' . $element['symbol'] . '), ' . $family ); ?>" aria-pressed="<?php echo $element['z'] === $selected['z'] ? 'true' : 'false'; ?>" title="<?php echo esc_attr( $element['name'] ); ?>" style="grid-column:<?php echo esc_attr( $column ); ?>;grid-row:<?php echo esc_attr( $row ); ?>">
						<small><?php echo esc_html( $element['z'] ); ?></small>
						<strong><?php echo esc_html( $element['symbol'] ); ?></strong>
						<span><?php echo esc_html( $element['name'] ); ?></span>
					</button>
				<?php endforeach; ?>
			</div>
		</div>
		<ul class="sr-atomic__families" role="list" aria-label="<?php esc_attr_e( 'Element families shown', 'system-rad' ); ?>">
			<?php foreach ( $classes as $family => $label ) : ?>
				<li data-class="<?php echo esc_attr( $family ); ?>"><?php echo esc_html( $label ); ?></li>
			<?php endforeach; ?>
		</ul>
	</div>
	<div class="sr-atomic__inspection">
		<div class="sr-atomic__facts">
			<div class="sr-atomic__identity" aria-live="polite">
				<span data-detail="symbol" aria-hidden="true"><?php echo esc_html( $selected['symbol'] ); ?></span>
				<div>
					<h3 data-detail="name"><?php echo esc_html( $selected['name'] ); ?></h3>
					<p data-detail="classification"><?php echo esc_html( $classes[ $selected['class'] ] ); ?></p>
				</div>
				<span data-detail="number"><?php echo esc_html( $selected['z'] ); ?></span>
			</div>
			<dl class="sr-atomic__properties">
				<?php foreach ( $labels as $key => $label ) : ?>
					<div data-property="<?php echo esc_attr( $key ); ?>" <?php echo '' === $initial[ $key ] ? 'hidden' : ''; ?>>
						<dt><?php echo esc_html( $label ); ?></dt>
						<dd data-detail="<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $initial[ $key ] ); ?></dd>
					</div>
				<?php endforeach; ?>
			</dl>
			<div class="sr-atomic__application" data-element-note hidden><p></p></div>
			<div class="sr-atomic__element-details">
				<div data-education="applications"></div>
				<div data-education="sources">
					<?php
					$initial_references = '<ol>';
					foreach ( array_merge( $selected['sources'], array( 'nist-w-edge' ) ) as $key ) {
						$source = $sources[ $key ];
						$initial_references .= '<li><a href="' . esc_url( $source['url'] ) . '">' . esc_html( $source['label'] ) . '</a></li>';
					}
					echo $render_details( __( 'Element Data Sources', 'system-rad' ), $initial_references . '</ol>' );
					?>
				</div>
			</div>
		</div>
		<div class="sr-atomic__viewer" data-viewer hidden>
			<div class="sr-atomic__instrument">
				<canvas tabindex="0" data-canvas aria-label="<?php esc_attr_e( 'Illustrative atomic shell model. Use arrow keys to rotate and plus or minus to zoom.', 'system-rad' ); ?>"></canvas>
			</div>
			<p class="sr-atomic__hint"><?php esc_html_e( 'Drag or use arrow keys to rotate', 'system-rad' ); ?></p>
			<div class="sr-atomic__legend">
				<span data-particle="proton"><?php esc_html_e( 'Proton', 'system-rad' ); ?></span>
				<span data-particle="neutron"><?php esc_html_e( 'Neutron', 'system-rad' ); ?></span>
				<span data-particle="electron"><?php esc_html_e( 'Electron', 'system-rad' ); ?></span>
			</div>
			<div class="sr-atomic__controls">
				<button data-pause type="button"><?php esc_html_e( 'Pause', 'system-rad' ); ?></button>
				<button data-reset type="button"><?php esc_html_e( 'Reset view', 'system-rad' ); ?></button>
				<label class="sr-atomic__checkbox"><input type="checkbox" data-labels> <?php esc_html_e( 'Shell labels', 'system-rad' ); ?></label>
				<label><?php esc_html_e( 'Inspect shell', 'system-rad' ); ?> <select data-shell></select></label>
				<label><?php esc_html_e( 'Zoom', 'system-rad' ); ?> <input data-zoom type="range" min="0.7" max="1.65" step="0.05" value="1"> <output data-zoom-value>1×</output></label>
				<label><?php esc_html_e( 'Speed', 'system-rad' ); ?> <input data-speed type="range" min="0.25" max="2" step="0.25" value="1"> <output data-speed-value>1×</output></label>
			</div>
			<p class="sr-atomic__shell-note" data-shell-note aria-live="polite"></p>
			<div class="sr-atomic__element-details" data-education="binding"></div>
		</div>
	</div>
	<template data-details-template="applications"><?php echo $render_details( __( 'Radiographic Uses', 'system-rad' ), '<ul></ul>' ); ?></template>
	<template data-details-template="binding">
		<?php
		echo $render_details(
			__( 'Electron Binding Energies', 'system-rad' ),
			'<p>' . esc_html__( 'These reference energies describe subshells of elements in their natural forms. Chemical state and the energy reference level can shift binding energies. Photon absorption edges are a separate quantity.', 'system-rad' ) . '</p><ul class="sr-atomic__binding-list"></ul>'
		);
		?>
	</template>
	<noscript><p class="sr-atomic__caption"><?php esc_html_e( 'Enable JavaScript to select elements and operate the atomic model.', 'system-rad' ); ?></p></noscript>
	<script type="application/json" data-atomic-data><?php echo wp_json_encode( array( 'elements' => $elements, 'classes' => $classes, 'configurationNotes' => $configuration_notes ), JSON_HEX_TAG | JSON_HEX_AMP ); ?></script>
	<script type="application/json" data-exploration-data><?php echo wp_json_encode( array( 'notes' => $notes, 'imaging' => $imaging, 'binding' => $binding, 'sources' => array_map( static function ( $source ) { return array( 'label' => $source['label'], 'url' => esc_url_raw( $source['url'], array( 'https' ) ) ); }, $sources ) ), JSON_HEX_TAG | JSON_HEX_AMP ); ?></script>
</section>
