<?php
declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

final class PositioningLaboratoryModule implements Module {
	private const MEDIA = 'assets/media/anatomy/positioning/';
	private const DIVISIONS = [ 'UE' => 'Upper Extremity', 'HS' => 'Humerus & Shoulder', 'LE' => 'Lower Extremity' ];
	private static array $catalog = [];
	private static bool $previewing = false;

	public static function register(): void {
		$dir = dirname( __DIR__ ) . '/blocks/positioning-laboratory';
		PositionManager::register();
		$type = register_block_type( $dir, [ 'render_callback' => [ self::class, 'render' ] ] );
		if ( ! empty( $type->editor_script_handles[0] ) ) {
			add_action( 'enqueue_block_editor_assets', static function () use ( $type ): void {
				self::editorOptions( $type->editor_script_handles[0] );
			} );
		}
	}

	private static function editorOptions( string $handle ): void {
		$options = [];
		foreach ( PositionStore::catalog() as $id => $row ) {
			if ( ! is_string( $id ) || ! preg_match( '/^[A-Z]+\d+$/D', $id ) || ! is_array( $row ) || ! self::text( $row['title'] ?? null ) || ! self::text( $row['region'] ?? null ) ) {
				continue;
			}
			$views = [];
			foreach ( is_array( $row['images'] ?? null ) ? $row['images'] : [] as $image ) {
				if ( self::approved( $image ) ) {
					$views[] = [ 'value' => $image['id'], 'label' => $image['caption'] ];
				}
			}
			$options[] = [ 'label' => self::group( $id, $row ) . ' · ' . $row['title'], 'value' => $id, 'views' => $views ];
		}
		wp_add_inline_script( $handle, 'window.systemRadPositioningOptions=' . wp_json_encode( $options, JSON_HEX_TAG | JSON_HEX_AMP ) . ';', 'before' );
	}

	public static function text( $s ): bool {
		return is_string( $s ) && '' !== trim( $s ) && strlen( $s ) <= 500 && ! preg_match( '/[<>\x00-\x1f]/', $s );
	}

	public static function approved( $image ): bool {
		return is_array( $image ) && 'approved' === ( $image['status'] ?? null )
			&& is_string( $image['id'] ?? null ) && preg_match( '/^[a-zA-Z0-9_-]+$/D', $image['id'] )
			&& self::text( $image['caption'] ?? null ) && self::text( $image['alt'] ?? null );
	}

	public static function geometry( array $layers ): array {
		// Reject nested metadata even when the browser would ignore it.
		$point = static function ( $p ): bool {
			return is_array( $p ) && array_keys( $p ) === [ 0, 1 ]
				&& ( is_int( $p[0] ) || is_float( $p[0] ) ) && ( is_int( $p[1] ) || is_float( $p[1] ) )
				&& min( $p ) >= 0 && max( $p ) <= 1;
		};
		$out = [];
		$shade = $layers['shade'] ?? 45;
		if ( is_int( $shade ) && $shade >= 0 && $shade <= 100 ) {
			$out['shade'] = $shade;
		}
		$field = $layers['field'] ?? [];
		if ( is_array( $field ) && array_keys( $field ) === [ 0, 1, 2, 3 ] && count( array_filter( $field, $point ) ) === 4 ) {
			$out['field'] = $field;
		}
		$cr = $layers['cr'] ?? [];
		if ( is_array( $cr ) && $point( $cr['target'] ?? null ) && in_array( $cr['mode'] ?? '', [ 'precision', 'point', 'beam' ], true ) ) {
			$out['cr'] = [ 'target' => $cr['target'], 'mode' => $cr['mode'] ];
			if ( 'beam' === $cr['mode'] && $point( $cr['start'] ?? null ) ) {
				$out['cr']['start'] = $cr['start'];
			}
		}
		$m = $layers['marker'] ?? [];
		if ( is_array( $m ) && $point( $m['at'] ?? null ) && in_array( $m['side'] ?? '', [ 'L', 'R' ], true )
			&& is_numeric( $m['size'] ?? null ) && is_numeric( $m['rotation'] ?? null )
			&& $m['size'] >= .03 && $m['size'] <= .18 && abs( $m['rotation'] ) <= 180 ) {
			$out['marker'] = [ 'side' => $m['side'], 'at' => $m['at'], 'size' => (float) $m['size'], 'rotation' => (float) $m['rotation'] ];
		}
		return $out;
	}

	public static function asset( $image, string $media = self::MEDIA ): ?array {
		if ( ! self::approved( $image ) ) {
			return null;
		}
		$path = $image['path'] ?? '';
		if ( ! is_string( $path ) || ! preg_match( '~^(?:[a-z0-9_-]+/)+[a-z0-9_-]+(?:\.[0-9][a-z0-9_-]*)?\.(jpe?g|png|webp)$~iD', $path, $ext ) ) {
			return null;
		}
		if ( ! in_array( $media, [ self::MEDIA, PositionStore::ROOT . 'radiographs/' ], true ) ) return null;
		$managed = ! empty( $image['managed'] );
		$uploads = wp_get_upload_dir();
		$relative = 'system-rad/' . basename( $media ) . '/' . $path;
		$file = $managed ? $uploads['basedir'] . '/' . $relative : dirname( __DIR__ ) . '/' . $media . $path;
		if ( ! empty( $image['libraryOnly'] ) ) {
			$aid = (int) ( $image['attachment'] ?? 0 );
			$authorized = ( $image['websiteHash'] ?? '' ) === $image['sha256'] &&
				'' === PositionStore::mediaDecision( $image, self::MEDIA !== $media )[1];
			if ( ! wp_attachment_is_image( $aid ) || ( ! $authorized && !( current_user_can( 'manage_options' ) && current_user_can( 'edit_post', $aid ) ) ) ) return null;
			$file = get_attached_file( $aid, true );
			if ( ! $file || ! str_starts_with( $file, $uploads['basedir'] . '/' ) ) return null;
		}
		if ( realpath( $file ) !== $file || ! is_file( $file ) || ! is_readable( $file ) || ! is_string( $image['sha256'] ?? null ) || ! hash_equals( $image['sha256'], hash_file( 'sha256', $file ) ) ) {
			return null;
		}
		$size = wp_getimagesize( $file );
		$mime = 'image/' . str_replace( 'jpg', 'jpeg', strtolower( $ext[1] ) );
		if ( ! $size || $size['mime'] !== $mime || ( $image['orientation'] ?? null ) !== 1 || ( $image['width'] ?? null ) !== $size[0] || ( $image['height'] ?? null ) !== $size[1] ) {
			return null;
		}
		$result = array_intersect_key( $image, array_flip( [ 'id', 'alt', 'caption', 'width', 'height', 'sha256' ] ) );
		$result['url'] = add_query_arg( 'v', $image['sha256'], $managed ? $uploads['baseurl'] . '/' . $relative : plugins_url( $media . $path, dirname( __DIR__ ) . '/system-rad.php' ) );
		if ( ! empty( $image['libraryOnly'] ) ) $result['url'] = wp_get_attachment_url( $aid );
		if ( self::MEDIA !== $media ) {
			return $result;
		}
		if ( str_starts_with( $image['license'] ?? '', 'CC BY' ) ) {
			$result += array_intersect_key( $image, array_flip( [ 'license', 'credit', 'source' ] ) );
		}
		if ( ( $image['overlayHash'] ?? null ) === $image['sha256'] && is_array( $image['layers'] ?? null ) ) {
			$result['layers'] = self::geometry( $image['layers'] );
			foreach ( [ 'field', 'cr', 'marker' ] as $k ) {
				if ( ( $image['defaults'][ $k ] ?? true ) === false ) $result['defaults'][ $k ] = false;
			}
		}
		if ( isset( $image['thumbnail'] ) && is_string( $image['thumbnail'] ) && preg_match( '/^[a-f0-9]{64}$/D', $image['thumbnail'] ) ) {
			$thumb = self::MEDIA . 'thumbnails/' . $image['thumbnail'] . '.jpg';
			$path = dirname( __DIR__ ) . '/' . $thumb;
			if ( realpath( $path ) === $path && is_file( $path ) && hash_file( 'sha256', $path ) === $image['thumbnail'] ) {
				$result['thumbnail'] = plugins_url( $thumb, dirname( __DIR__ ) . '/system-rad.php' );
			}
		}
		// Only use a Media Library derivative while its original matches this revision.
		if ( ! isset( $result['thumbnail'] ) && ! empty( $image['managed'] ) && ! empty( $image['attachment'] ) ) {
			$attachment = (int) $image['attachment'];
			$original = get_attached_file( $attachment, true );
			if ( $original && ( $original === $file || ( str_starts_with( $original, $uploads['basedir'] . '/' ) &&
				realpath( $original ) === $original && is_file( $original ) && is_readable( $original ) &&
				hash_equals( $image['sha256'], hash_file( 'sha256', $original ) ) ) ) ) {
				$thumb = wp_get_attachment_image_src( $attachment, 'thumbnail' );
				$meta = wp_get_attachment_metadata( $attachment );
				$name = $meta['sizes']['thumbnail']['file'] ?? '';
				if ( $thumb && $thumb[3] && $name && basename( $name ) === $name && is_readable( dirname( $original ) . '/' . $name ) ) {
					$result['thumbnail'] = $thumb[0];
				}
			}
		}
		$result['thumbnail'] ??= $result['url'];
		return $result;
	}

	private static function views( array $row ): array {
		$views = [];
		foreach ( is_array( $row['images'] ?? null ) ? $row['images'] : [] as $image ) {
			$value = self::asset( $image );
			if ( $value && ! isset( $views[ $value['id'] ] ) ) {
				$views[ $value['id'] ] = $value;
			}
		}
		return array_values( $views );
	}

	private static function group( string $id, array $row ): string {
		$division = $row['division'] ?? self::DIVISIONS[ rtrim( $id, '0123456789' ) ] ?? '';
		return $division ? $division . ' · ' . $row['region'] : $row['region'];
	}

	// Use the serialized keys. Gutenberg supplies UE07 even when projection was absent.
	public static function preview( string $id, array $record ): string {
		$saved = self::$catalog;
		try {
			self::$previewing = true;
			self::$catalog = [ $id => PositionPublication::resolve( $id, $record, true ) ];
			return do_blocks( '<!-- wp:system-rad/positioning-laboratory ' . wp_json_encode( [ 'projection' => $id ] ) . ' /-->' );
		} finally { self::$previewing = false; self::$catalog = $saved; }
	}

	private static function permitted( array $raw ): array {
		$fixed = array_key_exists( 'projection', $raw );
		$list = array_key_exists( 'projections', $raw );
		if ( ! array_key_exists( 'scope', $raw ) ) {
			if ( $list || array_key_exists( 'start', $raw ) ) {
				return [];
			}
			$ids = [ $fixed ? $raw['projection'] : 'UE07' ];
		} elseif ( $fixed ) {
			return [];
		} elseif ( 'all' === $raw['scope'] && ! $list ) {
			return self::$previewing ? self::$catalog : PositionStore::catalog();
		} elseif ( 'selected' === $raw['scope'] && is_array( $raw['projections'] ?? null ) ) {
			$ids = $raw['projections'];
		} else {
			return [];
		}
		$keys = [];
		foreach ( $ids as $index => $id ) {
			if ( $index !== count( $keys ) || ! is_string( $id ) || ! preg_match( '/^[A-Z]{1,20}[0-9]{1,24}$/D', $id ) || isset( $keys[ $id ] ) ) {
				return [];
			}
			$keys[ $id ] = true;
		}
		if ( ! $keys ) {
			return [];
		}
		$rows = self::$previewing ? array_intersect_key( self::$catalog, $keys ) : PositionStore::catalog( array_keys( $keys ) );
		return count( $rows ) === count( $keys ) ? $rows : [];
	}

	private const QUICK = [
		'purpose' => 'Clinical purpose', 'safety' => 'Safety', 'rotation' => 'Rotation', 'aec' => 'AEC / EI / DI',
		'dependencies' => 'Dependencies', 'alternatives' => 'Alternatives', 'exceptions' => 'Exceptions', 'cautions' => 'Cautions',
		'patient' => 'Patient', 'part' => 'Part', 'aid' => 'Support', 'target' => 'CR center',
		'beam' => 'CR direction', 'sid' => 'SID', 'oid' => 'OID', 'ir' => 'IR', 'grid' => 'Grid',
		'field' => 'Collimation', 'motion' => 'Motion', 'marker' => 'Marker',
	];

	// Values are short text runs and measured quantities. Keep qualifiers with their values.
	public static function fact( $parts ): string {
		if ( ! is_array( $parts ) || count( $parts ) > 32 ) {
			return '';
		}
		$text = '';
		foreach ( $parts as $part ) {
			if ( is_string( $part ) ) {
				$text .= $part;
				continue;
			}
			if ( ! is_array( $part ) || ! in_array( $part['unit'] ?? null, [ 'in', 'cm', '°' ], true ) ) {
				return '';
			}
			$value = $part['value'] ?? null;
			$end = $part['max'] ?? $part['width2'] ?? $value;
			foreach ( [ $value, $end ] as $number ) {
				if ( ! ( is_float( $number ) || is_int( $number ) ) || ! is_finite( $number ) || $number < 0 || $number > 360 ) {
					return '';
				}
			}
			if ( isset( $part['max'] ) && $end < $value ) {
				return '';
			}
			$text .= $value;
			if ( isset( $part['max'] ) || isset( $part['width2'] ) ) {
				$text .= ( isset( $part['max'] ) ? '–' : ' × ' ) . $end;
			}
			$text .= '°' === $part['unit'] ? '°' : ' ' . $part['unit'];
		}
		return self::text( $text ) ? esc_html( $text ) : '';
	}

	private static function credits( array $image, string $terms, bool $in_caption = false ): string {
		$credit = esc_html( $image['credit'] ?? '' );
		if ( PositionStore::sourceUrl( $image['source'] ?? '' ) ) {
			$credit = '<a href="' . esc_url( $image['source'] ) . '">' . ( $credit ?: 'Source' ) . '</a>';
		}
		return Disclosure::render( '<details><summary>Image Credits &amp; Sources</summary><div><small>' . ( $credit ? $credit . ' · ' : '' ) . $terms .
			'</small><small>Original file displayed unchanged. Source terms apply.</small></div></details>', $in_caption );
	}

	public static function radiograph( string $id, $image ): string {
		if ( ! is_array( $image ) ) return '';
		$eligible = '' === PositionStore::mediaDecision( $image, true )[1];
		if ( ! $eligible && ! self::$previewing ) return '';
		$film = self::asset( $image, 'assets/media/anatomy/radiographs/' );
		if ( ! $film ) return '';
		$license = PositionStore::licenses()[ $image['license'] ?? '' ] ?? '';
		$license = ! empty( $image['licenseUrl'] ) ? $image['licenseUrl'] : $license;
		$terms = esc_html( $image['license'] ?? '' );
		if ( $license ) $terms = '<a href="' . esc_url( $license ) . '">' . $terms . '</a>';
		$credits = $eligible ? self::credits( $image, $terms, true ) : '<small>Private preview · check media permissions</small>';
		return '<figure class="pos-film wp-block-image is-style-rounded" data-for="' . esc_attr( $image['variant'] ?? '' ) . '"><img loading="lazy" width="' . (int) $film['width'] . '" height="' . (int) $film['height'] .
			'" alt="' . esc_attr( $film['alt'] ) . '" src="' . esc_url( $film['url'] ) . '"><figcaption class="wp-element-caption"><strong>' .
			esc_html( $film['caption'] ) . '</strong> ' . esc_html( $image['limit'] ?? '' ) . $credits . '</figcaption></figure>';
	}

	public static function chart( $chart, string $info = '' ): string {
		if ( ! is_array( $chart ) || ! self::text( $chart['label'] ?? null ) || empty( $chart['rows'] ) || ! is_array( $chart['rows'] ) ) {
			return '';
		}
		$body = '';
		foreach ( $chart['rows'] as $row ) {
			if ( ! is_array( $row ) || array_keys( $row ) !== [ 0, 1, 2, 3 ] ||
				! self::text( $row[0] ) ||
				! is_string( $row[1] ) || ! preg_match( '/^(?:Unlisted|[<>*]?[0-9]+(?:\.[0-9]+)?(?:-[0-9]+(?:\.[0-9]+)?)?)$/D', $row[1] ) ) {
				return '';
			}
			foreach ( [ $row[2], $row[3] ] as $number ) {
				if ( ! ( is_float( $number ) || is_int( $number ) ) || ! is_finite( $number ) || $number <= 0 || $number > 150 ) {
					return '';
				}
			}
			$body .= '<tr><th scope="row">' . esc_html( $row[0] ) . '</th><td>' . esc_html( $row[1] ) . '</td><td>' . $row[2] . '</td><td>' . $row[3] . '</td></tr>';
		}
		$label = isset( $chart['type'] ) ? $chart['label'] : 'Measured thickness · ' . $chart['label'];
		if ( ! empty( $chart['adjacentGridNote'] ) ) $info .= '<p>Adjacent chart notation “Y / 44 in” has unconfirmed scope.</p>';
		if ( str_contains( $body, '*' ) ) $info .= '<p>The source does not explain the asterisk.</p>';
		return PositionTechnical::table( $label, $info, [ 'Profile', 'Thickness (cm)', $chart['voltageUnit'] ?? 'kVp', 'mAs' ], $body );
	}

	private static function reference( string $id, ?array $view, array $record ): string {
		$variant = $record['variants'][ $view['id'] ?? '' ] ?? [];
		if ( ! $view || ( $variant['sha256'] ?? '' ) !== $view['sha256'] ) $variant = [];
		$record['facts'] = ( $variant['facts'] ?? [] ) + $record['facts'];
		if ( isset( $record['chart'] ) ) {
			$record['chart']['rows'] = array_values( PositionPublication::rows( $record['chart'], $variant['rows'] ?? [] ) );
		}
		$facts = $record['facts'] ?? [];
		$quick = '';
		$cells = '';
		foreach ( self::QUICK as $key => $label ) {
			$value = self::fact( $facts[ $key ] ?? [] );
			if ( $value && in_array( $key, [ 'sid', 'ir', 'grid' ], true ) ) {
				$cells .= '<div><dt>' . esc_html( $label ) . '</dt><dd>' . $value . '</dd></div>';
				continue;
			}
			if ( $value ) $quick .= '<dt>' . esc_html( $label ) . '</dt><dd>' . $value . '</dd>';
		}
		$charts = self::chart( $record['chart'] ?? null ) . PositionTechnical::render( $record['charts'] ?? [], $view['id'] ?? '' );
		$html = '';
		if ( $view && str_starts_with( $view['license'] ?? '', 'CC BY' ) ) {
			$license = $view['license'];
			$html .= '<div class="pos-view-credit">' . self::credits( $view, '<a href="' . esc_url( PositionStore::licenses()[ $license ] ?? '' ) . '">' . esc_html( $license ) . '</a>' ) . '</div>';
		}
		if ( $quick || $cells ) {
			$html .= '<aside class="pos-info strap-panel-surface is-style-system-flat-panel"><h3 class="wp-block-heading">Quick Information</h3>' .
				( $cells ? '<dl class="pos-cells">' . $cells . '</dl>' : '' ) . ( $quick ? '<dl>' . $quick . '</dl>' : '' ) . '</aside>';
		}
		if ( $charts ) {
			$html .= Disclosure::render( '<details class="sr-disclosure pos-techniques"><summary>Technical exposure references</summary><div><p>Educational examples only. Interpret each table using its own equipment context and local protocols.</p><div class="pos-charts">' . $charts . '</div></div></details>' );
		}
		$details = '';
		foreach ( [ 'detail' => 'Other Important Details', 'profile' => 'In Profile' ] as $key => $label ) {
			$value = self::fact( $facts[ $key ] ?? [] );
			if ( $value ) {
				$class = 'profile' === $key ? 'pos-profile strap-panel-surface is-style-system-flat-panel' : 'pos-detail';
				$details .= '<section class="' . $class . '"><h3 class="wp-block-heading">' . $label . '</h3><p>' . $value . '</p></section>';
			}
		}
		$coverage = self::fact( $facts['coverage'] ?? [] );
		$edges = '';
		foreach ( [ 'top', 'bottom', 'left', 'right' ] as $key ) {
			$value = self::fact( $facts[ $key ] ?? [] );
			if ( $value ) {
				$edges .= '<dt>' . ucfirst( $key ) . '</dt><dd>' . $value . '</dd>';
			}
		}
		$evaluation = $coverage || $edges ? '<h3 class="wp-block-heading">Min Anatomy to Include</h3>' : '';
		$evaluation .= $coverage ? '<p>' . $coverage . '</p>' : '';
		$orientation = self::fact( $facts['orientation'] ?? [] );
		$evaluation .= $orientation ? '<p class="pos-orientation">' . $orientation . '</p>' : '';
		$evaluation .= $edges ? '<dl>' . $edges . '</dl>' : '';
		foreach ( [ 'overlap' => 'Superimposed', 'clear' => 'Not Superimposed', 'joints' => 'Joint spaces', 'anatomy' => 'Anatomy demonstrated', 'alignment' => 'Rotation and alignment', 'check' => 'Image Evaluation', 'notes' => 'Notes' ] as $key => $label ) {
			$value = self::fact( $facts[ $key ] ?? [] );
			if ( $value ) {
				$evaluation .= '<h3 class="wp-block-heading">' . $label . '</h3><p>' . $value . '</p>';
			}
		}
		if ( ! empty( $facts['check'] ) && $evaluation ) {
			$evaluation .= '<p class="pos-orientation">Verify the side marker, soft-tissue margins and sharp cortical and trabecular detail. Check for motion blur.</p>';
		}
		$films = array_filter( PositionStore::films( $record ), static fn( $film ) => empty( $film['variant'] ) || $film['variant'] === ( $view['id'] ?? '' ) );
		$film = implode( '', array_map( static fn( $item ) => self::radiograph( $id, $item ), $films ) );
		if ( $film && count( $films ) > 1 ) $film = '<div class="pos-films">' . $film . '</div>';
		if ( $evaluation && ! $film && ! $films && current_user_can( 'manage_options' ) ) {
			$film = apply_filters( 'system_rad_positioning_review_figure', '', $id );
		}
		$criteria = $details . $evaluation;
		if ( $criteria || $film ) {
			$html .= '<div class="pos-assess">' . ( $criteria ? '<div class="pos-criteria">' . $criteria . '</div>' : '' ) . $film . '</div>';
		}
		return $html ? $html . '<p class="pos-guidance">Confirm the side and support the limb. Never force painful motion. Follow the supervised local trauma protocol when needed. Use equipment-specific exposure and AEC protocols. Compare EI and DI with detector and exam targets. EI does not measure patient dose.</p>' : '';
	}

	public static function render( array $attrs, string $content, $block ): string {
		// Dynamic markup uses SystemStrap's neutral panel surface without Group child layout rules.
		$panels = wp_style_is( 'strap-panel-surface', 'registered' );
		if ( $panels ) {
			wp_enqueue_style( 'strap-panel-surface' );
			if ( wp_style_is( 'core-group-system-flat-panel', 'registered' ) ) {
				wp_enqueue_style( 'core-group-system-flat-panel' );
			}
		}
		$raw = $block->parsed_block['attrs'] ?? $attrs;
		$rows = is_array( $raw ) ? self::permitted( $raw ) : [];
		$html = '<section ' . get_block_wrapper_attributes( [ 'class' => $panels ? 'sr-position' : 'sr-position pos-standalone' ] ) . '>';
		if ( ! $rows ) {
			return $html . '<p>' . esc_html__( 'No valid projection selected.', 'system-rad' ) . '</p></section>';
		}
		$catalog = [];
		$templates = [];
		foreach ( $rows as $key => $entry ) {
			$catalog[ $key ] = [
				'id'      => $key,
				'title'   => $entry['title'],
				'heading' => preg_replace_callback(
					'/\b[a-z]+/',
					static fn( $word ) => in_array( $word[0], [ 'for', 'with', 'without', 'and', 'of' ], true ) ? $word[0] : ucfirst( $word[0] ),
					$entry['title']
				) . ' Details',
				'group'   => self::group( $key, $entry ),
				'images'  => self::views( $entry ),
				'first' => $entry['initial'] ?? '',
				'pending' => empty( $entry['images'] ),
			];
			if ( isset( $entry['reference'] ) ) {
				foreach ( $catalog[ $key ]['images'] ?: [ null ] as $view ) {
					$templates[ $key ][ $view['id'] ?? '' ] = self::reference( $key, $view, $entry['reference'] );
				}
			}
		}
		$start = $raw['start'] ?? null;
		$id = is_string( $start ) && isset( $rows[ $start ] ) ? $start : array_key_first( $rows );
		$views = $catalog[ $id ]['images'];
		$initial = is_string( $attrs['initial'] ?? null ) ? $attrs['initial'] : '';
		$initial = $initial ?: $catalog[ $id ]['first'];
		$selected = array_column( $views, null, 'id' )[ $initial ] ?? reset( $views );
		$data = [
			'allowed'    => array_keys( $catalog ),
			'catalog'    => array_values( $catalog ),
			'projection' => $id,
			'initial'    => $selected['id'] ?? '',
		];
		$html .= '<div class="strap-panel-surface" data-positioning="' . esc_attr( wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP ) ) . '"><h2 class="wp-block-heading">' . esc_html( $catalog[ $id ]['heading'] ) . '</h2>';
		foreach ( $templates as $key => $variants ) {
			foreach ( $variants as $image_id => $reference ) {
				$html .= '<template data-method="' . esc_attr( $key ) . '" data-setup="' . esc_attr( $image_id ) . '">' . $reference . '</template>';
			}
		}
		$static = '<noscript>' . ( $templates[ $id ][ $selected['id'] ?? '' ] ?? '' ) . '</noscript>';
		if ( ! $selected ) {
			$fallback = $catalog[ $id ]['pending'] ? __( 'Illustration pending for this projection.', 'system-rad' ) : __( 'Illustration could not be verified.', 'system-rad' );
			return $html . '<p>' . esc_html( $fallback ) . '</p>' . $static . '</div></section>';
		}
		foreach ( [ $selected['id'] => $selected ] + array_column( $views, null, 'id' ) as $view ) {
			$secondary = $view['id'] !== $selected['id'];
			$html .= $secondary ? '<noscript>' : '';
			$html .= '<figure class="wp-block-image is-style-rounded"><img loading="lazy" alt="' . esc_attr( $view['alt'] ) . '" src="' . esc_url( $view['url'] ) . '"><figcaption class="wp-element-caption">' . esc_html( $view['caption'] ) . '</figcaption></figure>';
			$html .= $secondary ? '</noscript>' : '';
		}
		return $html . $static . '</div></section>';
	}
}

