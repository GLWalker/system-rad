( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/diagnostic', {
		edit: function DiagnosticEdit() {
			return element.createElement(
				'p',
				blockEditor.useBlockProps(),
				i18n.__( 'System Rad module ready', 'system-rad' )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
