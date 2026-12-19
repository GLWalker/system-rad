<?php

declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

final class DiscoveryFilmModule implements Module {
	public const CAPTIONS_ACTION = 'system_rad_discovery_film_captions';
	public const VIDEO_OPTION = 'system_rad_discovery_film_video';

	public static function register(): void {
		register_block_type( dirname( __DIR__ ) . '/blocks/discovery-of-x-rays' );
		add_action( 'wp_ajax_' . self::CAPTIONS_ACTION, array( self::class, 'serve_captions' ) );
		add_action( 'wp_ajax_nopriv_' . self::CAPTIONS_ACTION, array( self::class, 'serve_captions' ) );
		add_action( 'admin_init', array( self::class, 'register_video_setting' ) );
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue_video_setting' ) );
	}

	private static function external_url( string $url ): string {
		$url = esc_url_raw( trim( $url ), array( 'http', 'https' ) );
		return wp_parse_url( $url, PHP_URL_HOST ) && in_array( wp_parse_url( $url, PHP_URL_SCHEME ), array( 'http', 'https' ), true ) ? $url : '';
	}

	public static function video_url( array $attributes ): string {
		$id  = absint( $attributes['videoId'] ?? 0 );
		$url = trim( (string) ( $attributes['videoUrl'] ?? '' ) );
		if ( $id || '' !== $url ) {
			return self::source_url( $id, $url );
		}
		$default = get_option( self::VIDEO_OPTION, array() );
		return self::source_url( absint( $default['id'] ?? 0 ), (string) ( $default['url'] ?? '' ) );
	}

	private static function source_url( int $id, string $url ): string {
		if ( '' !== $url ) {
			return self::external_url( $url );
		}
		return $id && wp_attachment_is( 'video', $id ) ? (string) wp_get_attachment_url( $id ) : '';
	}

	public static function register_video_setting(): void {
		register_setting( 'media', self::VIDEO_OPTION, array(
			'type'              => 'object',
			'default'           => array(),
			'sanitize_callback' => array( self::class, 'sanitize_video_setting' ),
		) );
		add_settings_field(
			self::VIDEO_OPTION,
			__( 'Discovery of X-Rays film', 'system-rad' ),
			array( self::class, 'render_video_setting' ),
			'media'
		);
	}

	public static function sanitize_video_setting( $value ): array {
		$id  = absint( $value['id'] ?? 0 );
		$url = is_string( $value['url'] ?? null ) ? trim( $value['url'] ) : '';
		if ( ( $id || '' !== $url ) && '' === self::source_url( $id, $url ) ) {
			add_settings_error( self::VIDEO_OPTION, 'invalid-video', __( 'Select a video or enter a direct HTTP or HTTPS video URL.', 'system-rad' ) );
			return (array) get_option( self::VIDEO_OPTION, array() );
		}
		return array(
			'id'  => '' === $url ? $id : 0,
			'url' => self::external_url( $url ),
		);
	}

	public static function enqueue_video_setting( string $screen ): void {
		if ( 'options-media.php' !== $screen || ! current_user_can( 'manage_options' ) ) {
			return;
		}
		wp_enqueue_media();
		wp_enqueue_script(
			'system-rad-discovery-media',
			plugins_url( 'blocks/discovery-of-x-rays/admin-media.js', dirname( __DIR__ ) . '/system-rad.php' ),
			array( 'media-editor', 'wp-i18n' ),
			'0.2.0',
			true
		);
	}

	public static function render_video_setting(): void {
		$source = get_option( self::VIDEO_OPTION, array() );
		$id     = absint( $source['id'] ?? 0 );
		?>
		<div id="system-rad-discovery-media">
			<input type="hidden" name="<?php echo esc_attr( self::VIDEO_OPTION ); ?>[id]" value="<?php echo esc_attr( $id ); ?>">
			<?php if ( current_user_can( 'upload_files' ) ) : ?>
				<button type="button" class="button" data-select><?php esc_html_e( 'Select or upload video', 'system-rad' ); ?></button>
			<?php endif; ?>
			<button type="button" class="button" data-clear><?php esc_html_e( 'Clear source', 'system-rad' ); ?></button>
			<output data-title aria-live="polite"><?php echo $id ? esc_html( get_the_title( $id ) ) : ''; ?></output>
			<p><label for="system-rad-film-url"><?php esc_html_e( 'External video URL', 'system-rad' ); ?></label>
				<input id="system-rad-film-url" type="url" class="regular-text" name="<?php echo esc_attr( self::VIDEO_OPTION ); ?>[url]" value="<?php echo esc_attr( $source['url'] ?? '' ); ?>"></p>
			<p class="description"><?php esc_html_e( 'Used by Discovery of X-Rays blocks that follow the site default. Choose the 105-second Scientific Narrator V3 cut for the supplied captions and credits.', 'system-rad' ); ?></p>
		</div>
		<?php
	}

	public static function serve_captions(): void {
		$file = dirname( __DIR__ ) . '/blocks/discovery-of-x-rays/media/captions-en-v3.vtt';

		if ( ! is_readable( $file ) ) {
			wp_die( '', '', array( 'response' => 404 ) );
		}

		header( 'Content-Type: text/vtt; charset=UTF-8' );
		header( 'X-Content-Type-Options: nosniff' );
		readfile( $file );
		exit;
	}
}
