( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/magnetic-field-laboratory', {
		edit: function MagneticFieldLaboratoryEdit() {
			return element.createElement(
				'div',
				blockEditor.useBlockProps(),
				element.createElement( 'strong', null, i18n.__( 'Magnetic Field Laboratory', 'system-rad' ) ),
				element.createElement( 'p', null, i18n.__( 'Preview this page to explore magnetic fields, forces, domains and material response.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
