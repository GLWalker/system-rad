// One scoped mount per native block. Never start a renderer in the editor.
const instances = new Map();

function bind( block ) {
	if ( instances.has( block ) ) return;
	const start = block.querySelector( '[data-start]' );
	const host = block.querySelector( '[data-host]' );
	const welcome = block.querySelector( '.welcome' );
	const form = welcome?.querySelector( 'form' );
	if ( ! start || ! host || ! form ) return;
	const endpoint = new URL( form.getAttribute( 'action' ), location.href );
	if ( endpoint.origin !== location.origin ) return;

	const records = {
		async get( resource, signal ) {
			const body = new FormData( form );
			body.set( 'resource', resource );
			const response = await fetch( endpoint, {
				method: 'POST', mode: 'same-origin', credentials: 'same-origin',
				redirect: 'error', cache: 'no-store', signal, body
			} );
			if ( ! response.ok ) throw Error( 'Teaching resource unavailable' );
			return response;
		},
		open( resource ) {
			const button = document.createElement( 'button' );
			button.name = 'resource';
			button.value = resource;
			button.hidden = true;
			form.append( button );
			form.requestSubmit( button );
			button.remove();
		}
	};
	let viewer;
	const stop = new AbortController();
	function close() {
		viewer = null;
		welcome.hidden = false;
		start.focus();
	}
	start.hidden = false;
	start.addEventListener( 'click', async () => {
		start.disabled = true;
		const status = welcome.querySelector( '.status' );
		status.textContent = 'Opening the bone directory…';
		try {
			const { mount } = await import( './explore.js' );
			if ( stop.signal.aborted || ! block.isConnected ) return;
			welcome.hidden = true;
			viewer = mount( host, close, records );
			status.textContent = '';
		} catch {
			welcome.hidden = false;
			status.textContent = 'The viewer could not start. Retry or choose a static reference.';
		} finally {
			start.disabled = false;
		}
	}, { signal: stop.signal } );
	instances.set( block, () => {
		stop.abort();
		viewer?.dispose();
		welcome.hidden = false;
		instances.delete( block );
	} );
}

function scan( node ) {
	if ( node.matches?.( '.sr-hand-wrist' ) ) bind( node );
	node.querySelectorAll?.( '.sr-hand-wrist' ).forEach( bind );
}
const observer = new MutationObserver( changes => {
	for ( const [ block, dispose ] of instances ) if ( ! block.isConnected ) dispose();
	for ( const change of changes ) change.addedNodes.forEach( scan );
} );
function init() {
	scan( document );
	observer.observe( document.body, { childList: true, subtree: true } );
}
init();
window.addEventListener( 'pagehide', () => {
	observer.disconnect();
	for ( const dispose of instances.values() ) dispose();
} );
window.addEventListener( 'pageshow', event => { if ( event.persisted ) init(); } );
