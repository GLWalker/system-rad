( function ( blocks, blockEditor, components, element, i18n, ServerSideRender ) {
	'use strict';

	const { createElement: el } = element;
	const { __ } = i18n;

	blocks.registerBlockType( 'system-rad/discovery-of-x-rays', {
		edit: function DiscoveryFilmEdit( { attributes, setAttributes } ) {
			const { videoId, videoUrl } = attributes;
			const hasOverride = Boolean( videoId || videoUrl );
			const sourceControls = [
				el( blockEditor.MediaUploadCheck, { key: 'media' },
					el( blockEditor.MediaUpload, {
						allowedTypes: [ 'video' ],
						multiple: false,
						value: videoId || undefined,
						onSelect: video => setAttributes( { videoId: video.id, videoUrl: '' } ),
						render: ( { open } ) => el( components.Button, { variant: 'secondary', onClick: open },
							__( 'Select or upload video', 'system-rad' )
						),
					} )
				),
				el( components.TextControl, {
					key: 'url',
					label: __( 'External video URL', 'system-rad' ),
					type: 'url',
					value: videoUrl || '',
					onChange: url => setAttributes( { videoUrl: url, videoId: 0 } ),
					help: __( 'Use a direct video URL and the 105-second Scientific Narrator V3 cut to match the supplied English captions.', 'system-rad' ),
					__next40pxDefaultSize: true,
					__nextHasNoMarginBottom: true,
				} ),
			];
			if ( hasOverride ) {
				sourceControls.push( el( components.Button, {
					key: 'default',
					variant: 'tertiary',
					onClick: () => setAttributes( { videoId: 0, videoUrl: '' } ),
				}, __( 'Use site default', 'system-rad' ) ) );
			}
			return el( 'div', blockEditor.useBlockProps(),
				el( blockEditor.InspectorControls, null,
					el( components.PanelBody, { title: __( 'Film source', 'system-rad' ) }, sourceControls )
				),
				! hasOverride && el( components.Placeholder, {
					label: __( 'Discovery of X-Rays', 'system-rad' ),
					instructions: __( 'This block follows the film source in Settings → Media. Select a video or enter a URL here to override it.', 'system-rad' ),
				}, sourceControls ),
				el( ServerSideRender, {
					block: 'system-rad/discovery-of-x-rays',
					attributes,
				} )
			);
		},
		save: function () {
			return null;
		}
	} );
} )( window.wp.blocks, window.wp.blockEditor, window.wp.components, window.wp.element, window.wp.i18n, window.wp.serverSideRender );
