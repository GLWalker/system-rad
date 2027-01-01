<?php

defined( 'ABSPATH' ) || exit;

$media_url    = plugin_dir_url( __FILE__ ) . 'media/';
$captions_url = add_query_arg( 'action', \SystemRad\DiscoveryFilmModule::CAPTIONS_ACTION, admin_url( 'admin-ajax.php', 'relative' ) );
$archival_url = 'https://commons.wikimedia.org/wiki/File:First_medical_X-ray_by_Wilhelm_R%C3%B6ntgen_of_his_wife_Anna_Bertha_Ludwig%27s_hand_-_18951222.jpg';
$video_url    = \SystemRad\DiscoveryFilmModule::video_url( $attributes );
?>
<div <?php echo get_block_wrapper_attributes(); ?>>
	<figure class="wp-block-video">
		<?php if ( '' !== $video_url ) : ?>
		<video
			aria-label="<?php esc_attr_e( 'The Discovery of X-Rays', 'system-rad' ); ?>"
			controls
			playsinline
			preload="none"
			width="1920"
			height="1080"
			style="aspect-ratio:1920 / 1080"
			src="<?php echo esc_url( $video_url ); ?>"
			poster="<?php echo esc_url( $media_url . 'discovery-of-xrays-poster.jpg' ); ?>"
		>
			<track kind="captions" srclang="en" label="<?php esc_attr_e( 'English', 'system-rad' ); ?>" src="<?php echo esc_url( $captions_url ); ?>">
		</video>
		<?php else : ?>
			<img src="<?php echo esc_url( $media_url . 'discovery-of-xrays-poster.jpg' ); ?>" alt="<?php esc_attr_e( 'The Discovery of X-Rays film poster', 'system-rad' ); ?>" width="1920" height="1080">
			<p><?php esc_html_e( 'The film is currently unavailable.', 'system-rad' ); ?></p>
		<?php endif; ?>
		<figcaption class="wp-element-caption"><?php esc_html_e( 'A 105-second film tracing Röntgen’s 1895 discovery and its connection to modern radiography.', 'system-rad' ); ?></figcaption>
	</figure>
	<?php ob_start(); ?>
	<details class="wp-block-details">
		<summary><?php esc_html_e( 'About the archival image', 'system-rad' ); ?></summary>
		<p>
			<?php
			printf(
				/* translators: %s: Title of the archival radiograph. */
				esc_html__( 'The historical radiograph shown in this film is %s, created by Wilhelm Conrad Röntgen on December 22, 1895. The hand is traditionally identified as belonging to his wife, Anna Bertha Röntgen.', 'system-rad' ),
				'<em>Hand mit Ringen</em>'
			);
			?>
		</p>
		<p>
			<?php
			printf(
				/* translators: %s: Link to the restored archival image. */
				esc_html__( 'Historical image by Wilhelm Conrad Röntgen, 1895. Credit to Wellcome Library, London, V0029523. The %s is marked public domain. The remaining historical scenes are artistic reconstructions.', 'system-rad' ),
				'<a href="' . esc_url( $archival_url ) . '">' . esc_html__( 'restored Wikimedia Commons reproduction', 'system-rad' ) . '</a>'
			);
			?>
		</p>
	</details>
	<?php echo \SystemRad\Disclosure::render( ob_get_clean() ); ?>
</div>
