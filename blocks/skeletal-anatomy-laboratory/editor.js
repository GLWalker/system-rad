( function ( blocks, blockEditor, element, i18n ) {
	'use strict';

	blocks.registerBlockType( 'system-rad/skeletal-anatomy-laboratory', {
		edit: function SkeletalAnatomyLaboratoryEdit() {
			return element.createElement(
				'div',
				blockEditor.useBlockProps(),
				element.createElement( 'strong', null, i18n.__( 'Skeletal Anatomy Laboratory', 'system-rad' ) ),
				element.createElement( 'p', null, i18n.__( 'Hand & wrist · Explore, Locate and Name it. Preview the page to try unscored practice. Published pages support signed-out visitors.', 'system-rad' ) )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.element, window.wp.i18n );
