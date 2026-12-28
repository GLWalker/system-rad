<?php
/** Noninteractive fallback. Served only after the allowlisted POST checks. */
defined( 'ABSPATH' ) || exit;
?>
<!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?php echo esc_html( $label . ' · Static reference' ); ?></title>
	<style>
		body{background:#101d2b;color:#eef6fa;font:1rem/1.55 system-ui;max-width:55rem;margin:auto;padding:1rem}
		img{max-width:100%;max-height:66vh;display:block;margin:auto}
		a{color:#9edbea}summary,button{min-height:44px;cursor:pointer}button{font:inherit}
	</style>
</head>
<body>
<main>
	<h1><?php echo esc_html( ucfirst( $side ) . ' ' . $label . ' · ' . $view ); ?></h1>
	<p><?php esc_html_e( 'Static reference only. Use the directory below. The image does not support selection or practice. Use Back to return.', 'system-rad' ); ?></p>
	<form method="post">
		<input type="hidden" name="action" value="<?php echo esc_attr( self::ACTION ); ?>">
		<?php $options = array_merge( [ 'left', 'right' ], \SystemRad\Anatomy\Regional::views( $region ) ); ?>
		<input type="hidden" name="region" value="<?php echo esc_attr( $region ); ?>">
		<?php foreach ( $options as $option ) :
			$resource = in_array( $option, [ 'left', 'right' ], true ) ? "still/$option/$view" : "still/$side/$option";
			?>
			<button name="resource" value="<?php echo esc_attr( $resource ); ?>"><?php echo esc_html( ucfirst( $option ) ); ?></button>
		<?php endforeach; ?>
	</form>
	<?php if ( ! $arm && 'hand-wrist' !== $region ) : ?><p>Hand &amp; Wrist overview for context. The directory covers <?php echo esc_html( $label ); ?>.</p><?php endif; ?>
	<img alt="<?php echo esc_attr( "$side $label, $view view" ); ?>" src="data:image/png;base64,<?php echo esc_attr( base64_encode( $plate ) ); ?>">
	<h2><?php esc_html_e( 'Bone directory', 'system-rad' ); ?></h2>
	<?php foreach ( $data['items'] as $item ) : ?>
		<details>
			<summary><?php echo esc_html( $item['label'] ); ?></summary>
			<?php echo esc_html( $item['region'] . ' · ' . $item['group'] . ' · Counterpart on the ' . ( 'right' === $side ? 'left' : 'right' ) . '.' ); ?>
			<?php if ( $item['related'] ) : ?>
				<?php echo esc_html( 'Context only, no validated targets · ' . implode( ', ', array_column( $item['related'], 'label' ) ) ); ?>
			<?php endif; ?>
		</details>
	<?php endforeach; ?>
	<h2><?php esc_html_e( 'Joint directory', 'system-rad' ); ?></h2>
	<p><?php esc_html_e( 'Participating bones provide context only. These plates do not mark joint boundaries.', 'system-rad' ); ?></p>
	<?php $labels = array_column( $data['items'], 'label', 'id' ); ?>
	<?php foreach ( $joints['items'] as $joint ) : ?>
		<details>
			<summary><?php echo esc_html( $joint['group'] . ' · ' . $joint['label'] ); ?></summary>
			<p><?php echo esc_html( $joint['region'] . ' · ' . $joint['classification'] . ' · ' . $joint['scope'] ); ?></p>
			<p><?php echo esc_html( implode( ', ', array_map( static fn( $id ) => $labels[ $id ], $joint['participants'] ) ) ); ?></p>
			<p><?php echo esc_html( $joint['limitation'] ); ?></p>
		</details>
	<?php endforeach; ?>
	<h2><?php esc_html_e( 'Landmark directory', 'system-rad' ); ?></h2>
	<p><?php esc_html_e( 'Text reference only. The plates do not indicate landmark locations.', 'system-rad' ); ?></p>
	<?php foreach ( $landmarks['items'] as $feature ) : ?>
		<details>
			<summary><?php echo esc_html( $feature['label'] ); ?></summary>
			<p><?php echo esc_html( $labels[ $feature['parent'] ] . ' · ' . $feature['region'] ); ?></p>
		</details>
	<?php endforeach; ?>
	<p><?php if ( isset( $data['revision'] ) ) { esc_html_e( 'BodyParts3D 4.0 · Reduced fixed geometry. Partial bones have open ends. Recognition only.', 'system-rad' ); } elseif ( $arm ) { esc_html_e( 'BodyParts3D 4.0 · Complete forearm bones and uncapped distal humerus segment. Fixed pose for recognition only.', 'system-rad' ); } else { esc_html_e( 'BodyParts3D 4.0 PART-OF · Publisher reports 99% polygon reduction. Radius and ulna show the uncapped distal 30% only. Both sides were supplied. Specimen independence is unknown. Fixed pose, no clinical projections or verified landmarks, surfaces, disc or cartilage.', 'system-rad' ); } ?></p>
	<p><?php echo esc_html( $data['credit'] ); ?>
		<a href="<?php echo esc_url( $data['notice'] ); ?>" rel="noreferrer">Publisher notice</a>
		<a href="<?php echo esc_url( $data['terms'] ); ?>" rel="noreferrer">License</a>
	</p>
</main>
</body>
</html>
