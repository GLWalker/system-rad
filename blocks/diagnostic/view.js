( function () {
	'use strict';

	document.querySelectorAll( '.sr-diagnostic' ).forEach( function ( panel ) {
		const button = panel.querySelector( '.sr-diagnostic-check' );
		const status = panel.querySelector( '.sr-diagnostic-status' );

		button.addEventListener( 'click', function () {
			status.textContent = status.dataset.message;
		} );
		button.hidden = false;
	} );
} )();
