( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/atomic-laboratory', {
		edit: function AtomicLaboratoryEdit() {
			return element.createElement(
				'div',
				blockEditor.useBlockProps(),
				element.createElement( 'strong', null, i18n.__( 'Atomic Laboratory', 'system-rad' ) ),
				element.createElement( 'p', null, i18n.__( 'Preview this page to explore the periodic table and rotate the atomic shell model.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
