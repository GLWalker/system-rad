( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/matter-playground', {
		edit: function MatterPlaygroundEdit() {
			return element.createElement(
				'div',
				blockEditor.useBlockProps(),
				element.createElement( 'strong', null, i18n.__( 'Matter Playground', 'system-rad' ) ),
				element.createElement( 'p', null, i18n.__( 'Preview this page to explore solid, liquid, and gas in the interactive chamber.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
