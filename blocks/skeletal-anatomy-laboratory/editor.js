( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/skeletal-anatomy-laboratory', {
		edit: function SkeletalAnatomyLaboratoryEdit( { attributes, setAttributes } ) {
			const { InspectorControls, useBlockProps } = blockEditor;
			const { PanelBody, SelectControl } = window.wp.components;
			const { createElement: el } = element;
			const { __ } = i18n;
			const options = [
				{ value: 'hand-wrist', label: __( 'Hand & Wrist', 'system-rad' ) },
				{ value: 'fingers', label: __( 'Fingers', 'system-rad' ) },
				{ value: 'thumb', label: __( 'Thumb', 'system-rad' ) },
				{ value: 'hand', label: __( 'Hand', 'system-rad' ) },
				{ value: 'wrist', label: __( 'Wrist', 'system-rad' ) },
				{ value: 'forearm', label: __( 'Forearm', 'system-rad' ) },
				{ value: 'elbow', label: __( 'Elbow', 'system-rad' ) }
			];
			const selected = options.find( option => option.value === attributes.region ) || options[ 0 ];
			return el(
				'div',
				useBlockProps(),
				el(
					InspectorControls,
					null,
					el(
						PanelBody,
						{ title: __( 'Laboratory settings', 'system-rad' ) },
						el( SelectControl, {
							label: __( 'Anatomical region', 'system-rad' ),
							value: selected.value,
							options,
							onChange: region => setAttributes( { region } ),
							__next40pxDefaultSize: true,
							__nextHasNoMarginBottom: true
						} )
					)
				),
				el( 'strong', null, __( 'Skeletal Anatomy Laboratory', 'system-rad' ) + ' · ' + selected.label ),
				el( 'p', null, __( 'Explore, Locate and Name it. Preview the page to try unscored practice. Published pages support signed-out visitors.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
