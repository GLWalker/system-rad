<?php

declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

final class Disclosure {
	/** Render one trusted, already escaped laboratory template through the native block filters. */
	public static function render( string $html, bool $plain = false ): string {
		$tags = new \WP_HTML_Tag_Processor( $html );
		if ( ! $tags->next_tag( 'details' ) ) {
			return $html;
		}
		$tags->add_class( 'wp-block-details' );
		if ( ! $plain ) {
			$tags->add_class( 'is-style-system-flat-panel' );
			$tags->add_class( 'sr-disclosure' );
		}
		$html = $tags->get_updated_html();

		$output = render_block( [
			'blockName'    => 'core/details',
			'attrs'        => $plain ? [] : [ 'className' => 'is-style-system-flat-panel' ],
			'innerHTML'    => $html,
			'innerContent' => [ $html ],
			'innerBlocks'  => [],
		] );

		// SystemStrap registers the variation during render_block, before its ordered enqueue.
		if ( ! $plain && ! wp_style_is( 'core-details-system-flat-panel', 'registered' ) ) {
			wp_enqueue_style( 'system-rad-disclosure' );
		}
		return $output;
	}
}
