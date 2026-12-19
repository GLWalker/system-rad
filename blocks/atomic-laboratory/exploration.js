export function mountExploration( root, tiles ) {
	const { notes, imaging, binding, sources } = JSON.parse( root.querySelector( '[data-exploration-data]' ).textContent );
	const controls = root.querySelector( '[data-exploration]' );
	const buttons = controls.querySelectorAll( '[data-mode]' );
	const filter = controls.querySelector( '[data-application-filter]' );
	const category = filter.querySelector( 'select' );
	const status = root.querySelector( '[data-relevance-status]' );
	const marker = root.querySelector( '[data-relevance-description]' );
	const elementsByCategory = new Map( [ [ '', new Set() ], ...Object.keys( imaging.categories ).map( key => [ key, new Set() ] ) ] );
	for ( const record of imaging.records ) {
		for ( const z of record.elements ) {
			elementsByCategory.get( '' ).add( z );
			elementsByCategory.get( record.category ).add( z );
		}
	}

	function emphasize( mode ) {
		const radiographic = mode === 'radiographic';
		const matches = elementsByCategory.get( category.value );
		filter.hidden = ! radiographic;
		status.hidden = mode === 'all';
		marker.textContent = 'Verified radiographic application';
		status.textContent = matches.size + ' elements marked with a diamond. All 118 remain selectable.';
		for ( const button of buttons ) {
			button.setAttribute( 'aria-pressed', String( button.dataset.mode === mode ) );
		}
		for ( const [ z, tile ] of tiles ) {
			const highlighted = radiographic && matches.has( z );
			tile.classList.toggle( 'is-relevant', highlighted );
			if ( highlighted ) {
				tile.setAttribute( 'aria-describedby', marker.id );
			} else {
				tile.removeAttribute( 'aria-describedby' );
			}
		}
	}

	for ( const button of buttons ) {
		button.addEventListener( 'click', () => emphasize( button.dataset.mode ) );
	}
	category.addEventListener( 'change', () => emphasize( 'radiographic' ) );
	controls.hidden = false;

	const applicationSlot = root.querySelector( '[data-education="applications"]' );
	const bindingSlot = root.querySelector( '[data-education="binding"]' );
	const bibliography = root.querySelector( '[data-education="sources"] ol' );
	const noteArea = root.querySelector( '[data-element-note]' );

	function node( tag, value ) {
		const element = document.createElement( tag );
		element.textContent = value;
		return element;
	}

	function showList( slot, items ) {
		if ( ! items.length ) {
			slot.replaceChildren();
			return null;
		}
		if ( ! slot.firstElementChild ) {
			const template = root.querySelector( '[data-details-template="' + slot.dataset.education + '"]' );
			slot.append( template.content.cloneNode( true ) );
		}
		slot.querySelector( 'ul' ).replaceChildren( ...items );
		return slot.firstElementChild;
	}

	return function inspect( element ) {
		const z = element.z;
		const references = new Map();
		function citation( keys ) {
			const ids = keys.map( key => {
				const source = sources[ key ];
				if ( ! references.has( source.url ) ) {
					references.set( source.url, { ...source, number: references.size + 1, key } );
				}
				return references.get( source.url ).number;
			} );
			return node( 'sup', ' [' + [ ...new Set( ids ) ].join( ', ' ) + ']' );
		}

		// Core references come first. Supplemental citations reuse their numbers when URLs coincide.
		citation( element.sources );
		if ( element.kEdge ) {
			root.querySelector( '[data-detail="kEdge"]' ).append( citation( [ 'nist-w-edge' ] ) );
		}

		const note = notes[ z ];
		noteArea.hidden = ! note;
		if ( note ) {
			noteArea.querySelector( 'p' ).replaceChildren( note.text, citation( note.sources ) );
		}

		showList( applicationSlot, imaging.records.filter( record => record.elements.includes( z ) ).map( record => {
			const item = document.createElement( 'li' );
			const labels = [ imaging.categories[ record.category ], imaging.contexts[ record.context ], imaging.materialTypes[ record.type ] ];
			const explanation = node( 'p', record.explanation + ' ' + record.property );
			explanation.append( citation( record.sources ) );
			item.append( node( 'strong', record.material ), node( 'p', labels.join( ' · ' ) ), explanation );
			return item;
		} ) );

		const record = binding.elements[ z ];
		const energies = showList( bindingSlot, record ? Object.entries( record.values ).map( ( [ key, value ] ) =>
			node( 'li', key + ' (' + binding.subshells[ key ] + ') · ' + value.energy + ' ' + binding.unit +
				( value.note ? ' · ' + binding.notes[ value.note ] : '' ) )
		) : [] );
		if ( energies ) {
			const explanation = energies.querySelector( 'p' );
			explanation.querySelector( 'sup' )?.remove();
			explanation.append( citation( [ record.source, 'lbl-binding-method' ] ) );
		}

		bibliography.replaceChildren( ...Array.from( references.values(), source => {
			const item = document.createElement( 'li' );
			const link = node( 'a', source.label );
			link.href = source.url;
			item.dataset.source = source.key;
			item.append( link );
			return item;
		} ) );
	};
}
