( function ( wp ) {
	'use strict';

	const setting = document.querySelector( '#system-rad-discovery-media' );
	if ( ! setting ) {
		return;
	}
	const id = setting.querySelector( 'input[type="hidden"]' );
	const url = setting.querySelector( 'input[type="url"]' );
	const title = setting.querySelector( '[data-title]' );
	const clearAttachment = () => {
		id.value = '';
		title.textContent = '';
	};

	url.addEventListener( 'input', clearAttachment );
	setting.querySelector( '[data-clear]' ).addEventListener( 'click', () => {
		clearAttachment();
		url.value = '';
	} );
	setting.querySelector( '[data-select]' )?.addEventListener( 'click', () => {
		const frame = wp.media( {
			title: wp.i18n.__( 'Choose the Discovery of X-Rays film', 'system-rad' ),
			library: { type: 'video' },
			multiple: false,
		} );
		frame.on( 'select', () => {
			const video = frame.state().get( 'selection' ).first().toJSON();
			id.value = video.id;
			title.textContent = video.title;
			url.value = '';
		} );
		frame.open();
	} );
} )( window.wp );
