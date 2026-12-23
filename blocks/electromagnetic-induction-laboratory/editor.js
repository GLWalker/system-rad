( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/electromagnetic-induction-laboratory', {
		edit: function ElectromagneticInductionLaboratoryEdit() {
			return element.createElement(
				'div',
				blockEditor.useBlockProps(),
				element.createElement( 'strong', null, i18n.__( 'Electromagnetic Induction Laboratory', 'system-rad' ) ),
				element.createElement( 'p', null, i18n.__( 'Preview this page to explore the magnetic fields of a straight wire and a solenoid.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
