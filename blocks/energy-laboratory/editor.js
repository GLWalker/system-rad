( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/energy-laboratory', {
		edit: function EnergyLaboratoryEdit() {
			return element.createElement(
				'div',
				blockEditor.useBlockProps(),
				element.createElement( 'strong', null, i18n.__( 'Energy Laboratory', 'system-rad' ) ),
				element.createElement( 'p', null, i18n.__( 'Preview this post to raise and release the sphere in the Energy Laboratory.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
