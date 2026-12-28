// One scoped mount per native block. Never start a renderer in the editor.
const instances = new Map();

async function bind( block ) {
	if ( instances.has( block ) ) return;
	const host = block.querySelector( '[data-host]' );
	const references = block.querySelector( '.references' );
	const form = references?.querySelector( 'form' );
	if ( ! host || ! form ) return;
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
	instances.set( block, () => {
		stop.abort();
		viewer?.dispose();
		references.hidden = false;
		instances.delete( block );
	} );
	references.hidden = true;
	try {
		const { mount } = await import( './explore.js?ver=0.8.1' );
		if ( stop.signal.aborted || ! block.isConnected ) return;
		viewer = mount( host, records );
	} catch {
		if ( stop.signal.aborted ) return;
		host.replaceChildren();
		references.hidden = false;
		references.querySelector( '.status' ).textContent = 'The viewer could not start. Choose a static reference.';
	}
}

// Keep the static reference available until a long page approaches this block.
const nearby = typeof IntersectionObserver === 'function' && new IntersectionObserver( entries => {
	for ( const entry of entries ) {
		if ( ! entry.isIntersecting ) continue;
		nearby.unobserve( entry.target );
		if ( entry.target.isConnected ) bind( entry.target );
	}
}, { rootMargin: '900px' } );
function schedule( block ) {
	if ( nearby && document.querySelectorAll( '.sr-hand-wrist' ).length > 8 ) {
		nearby.observe( block );
	} else {
		bind( block );
	}
}
function scan( node ) {
	if ( node.matches?.( '.sr-hand-wrist' ) ) schedule( node );
	node.querySelectorAll?.( '.sr-hand-wrist' ).forEach( schedule );
}
const observer = new MutationObserver( changes => {
	for ( const [ block, dispose ] of instances ) if ( ! block.isConnected ) dispose();
	for ( const change of changes ) {
		if ( nearby ) change.removedNodes.forEach( node => {
			if ( node.nodeType !== 1 || node.isConnected ) return;
			nearby.unobserve( node );
			node.querySelectorAll( '.sr-hand-wrist' ).forEach( block => nearby.unobserve( block ) );
		} );
		change.addedNodes.forEach( scan );
	}
} );
function init() {
	scan( document );
	observer.observe( document.body, { childList: true, subtree: true } );
}
init();
window.addEventListener( 'pagehide', () => {
	observer.disconnect();
	if ( nearby ) nearby.disconnect();
	for ( const dispose of instances.values() ) dispose();
} );
window.addEventListener( 'pageshow', event => { if ( event.persisted ) init(); } );
