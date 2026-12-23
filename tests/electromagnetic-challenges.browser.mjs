// Run on a rendered test page with two Electromagnetic Induction Laboratory blocks.
// This function can be passed directly to page.evaluate. It uses no browser globals outside the page.
export async function checkChallenges() {
	const [ first, second ] = document.querySelectorAll( '.sr-em' );
	const check = ( condition, name ) => {
		if ( ! condition ) {
			throw new Error( name );
		}
	};
	check( first && second, 'Two laboratory instances are required' );
	const item = ( parent, key ) => parent.querySelector( '[data-' + key + ']' );
	const press = ( parent, key ) => item( parent, key ).click();
	const set = ( panel, key, value ) => {
		const input = item( panel, 'input=' + key );
		input.value = value;
		for ( const type of [ 'input', 'change' ] ) {
			input.dispatchEvent( new Event( type, { bubbles: true } ) );
		}
	};
	const snapshot = panel => JSON.stringify( [
		...Array.from( panel.querySelectorAll( '[data-input]' ), input => input.type === 'checkbox' ? input.checked : input.value ),
		item( panel, 'power' ).getAttribute( 'aria-checked' ), item( panel, 'current' ).textContent,
		item( panel, 'math' ).textContent, item( panel, 'plus' ).textContent
	] );
	const wire = item( first, 'mode=wire' );
	const other = item( second, 'mode=wire' );
	const coil = item( first, 'mode=coil' );
	const won = panel => item( panel, 'progress' ).hasAttribute( 'data-complete' );
	const focusPress = ( panel, key ) => {
		const button = item( panel, key );
		button.focus();
		button.click();
		check( document.activeElement === button, key + ' lost focus' );
	};
	const progress = item( wire, 'progress' );
	check( progress.getAttribute( 'role' ) === 'status' && progress.getAttribute( 'aria-atomic' ) === 'true', 'Live feedback' );
	const changes = new MutationObserver( () => {} );
	changes.observe( progress, { childList: true } );
	set( wire, 'amps', 4.2 );
	set( wire, 'px', -3 );
	press( wire, 'reverse' );
	press( wire, 'input=background' );
	press( wire, 'input=compass' );
	const beforeWire = snapshot( wire );
	focusPress( wire, 'challenge' );
	press( other, 'challenge' );
	changes.takeRecords();
	focusPress( wire, 'reverse' );
	set( wire, 'cx', 1 );
	set( wire, 'cx', 0 );
	check( changes.takeRecords().length === 1 && ! won( wire ), 'One first discovery announcement' );
	set( wire, 'px', 3 );
	check( ! item( wire, 'direction' ).hasAttribute( 'hidden' ), 'Cue at 3 cm' );
	changes.takeRecords();
	set( wire, 'amps', 3 );
	press( wire, 'power' );
	press( wire, 'input=probe' );
	check( won( wire ) && ! won( other ) && changes.takeRecords().length === 1, 'One persistent completion' );
	changes.disconnect();
	press( first, 'tab=coil' );
	set( coil, 'turns', 550 );
	set( coil, 'length', 4 );
	set( coil, 'x', -6 );
	set( coil, 'iron', 'iron' );
	press( coil, 'reverse' );
	press( coil, 'power' );
	const beforeCoil = snapshot( coil );
	focusPress( coil, 'challenge' );
	set( coil, 'x', 10 );
	check( ! won( coil ), 'First coil reading' );
	focusPress( coil, 'reverse' );
	set( coil, 'iron', 'iron' );
	check( won( coil ), 'Sticky coil completion' );
	press( first, 'tab=wire' );
	check( won( wire ), 'Independent tab state' );
	focusPress( wire, 'again' );
	check( ! won( wire ) && won( coil ), 'Independent restart' );
	press( first, 'reset' );
	focusPress( wire, 'again' );
	focusPress( wire, 'challenge' );
	check( snapshot( wire ) === beforeWire, 'Exact wire restoration' );
	press( first, 'tab=coil' );
	press( first, 'reset' );
	focusPress( coil, 'again' );
	focusPress( coil, 'challenge' );
	check( snapshot( coil ) === beforeCoil, 'Exact coil restoration including range with power off' );
	check( ! item( other, 'task' ).hidden && ! won( other ), 'Second block isolated' );
	press( other, 'challenge' );
	return true;
}
