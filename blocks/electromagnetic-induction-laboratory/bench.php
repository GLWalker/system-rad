<?php
/**
 * Instrument coordinates are local to each bench. Readings are supplied as text in the console.
 *
 * @package SystemRad
 */

defined( 'ABSPATH' ) || exit;
?>
<svg viewBox="0 0 768 500" class="sr-em__stage" data-stage aria-hidden="true">
	<defs>
		<pattern id="<?php echo esc_attr( "$prefix-grid" ); ?>" width="<?php echo $wire ? 52 : 35; ?>" height="<?php echo $wire ? 52 : 35; ?>" patternUnits="userSpaceOnUse" x="384" y="250">
			<path d="M0 60V0H60" class="sr-em__grid"/>
		</pattern>
		<clipPath id="<?php echo esc_attr( "$prefix-clip" ); ?>"><rect x="14" y="14" width="740" height="472" rx="11"/></clipPath>
		<linearGradient id="<?php echo esc_attr( "$prefix-steel" ); ?>" x2="0" y2="1">
			<stop stop-color="#596774"/><stop offset=".16" stop-color="#cbd7df"/><stop offset=".38" stop-color="#9aaeba"/><stop offset=".8" stop-color="#546775"/><stop offset="1" stop-color="#263440"/>
		</linearGradient>
		<linearGradient id="<?php echo esc_attr( "$prefix-copper" ); ?>" x2="0" y2="1">
			<stop stop-color="#913d21"/><stop offset=".14" stop-color="#df8650"/><stop offset=".31" stop-color="#ffe2b5"/><stop offset=".49" stop-color="#e48c52"/><stop offset=".8" stop-color="#a4421e"/><stop offset="1" stop-color="#602715"/>
		</linearGradient>
		<linearGradient id="<?php echo esc_attr( $prefix . '-brass' ); ?>" x2=".85" y2="1">
				<stop stop-color="#faf0c2"/><stop offset=".28" stop-color="#af8a52"/><stop offset=".51" stop-color="#73532e"/><stop offset=".75" stop-color="#d9b979"/><stop offset="1" stop-color="#70512e"/>
			</linearGradient>
			<radialGradient id="<?php echo esc_attr( $prefix . '-dial' ); ?>" cx=".41" cy=".34" r=".68">
				<stop stop-color="#fff8e5"/><stop offset=".75" stop-color="#efe8d5"/><stop offset="1" stop-color="#b8ad92"/>
			</radialGradient>
	</defs>
	<rect class="sr-em__rim" x="1" y="1" width="766" height="498" rx="19"/>
	<g clip-path="url(#<?php echo esc_attr( "$prefix-clip" ); ?>)">
		<rect x="14" y="14" width="740" height="472" class="sr-em__bed"/>
		<rect width="768" height="500" fill="url(#<?php echo esc_attr( "$prefix-grid" ); ?>)"/>
		<path class="sr-em__axes" d="M14 250H754M384 14V486"/>
		<?php if ( $wire ) : ?>
			<g data-rings></g>
			<g data-background>
				<path class="sr-em__ref" d="M52 100V43m-10 13 10-13 10 13"/>
				<text x="73" y="57"><?php esc_html_e( '20 µT up', 'system-rad' ); ?></text>
			</g>
			<text x="730" text-anchor="end" y="57">+y ↑</text>
			<text x="730" text-anchor="end" y="235">+x →</text>
			<g transform="translate(384 250)">
				<circle r="21" fill="url(#<?php echo esc_attr( "$prefix-copper" ); ?>)" stroke="#91411e" stroke-width="2"/>
				<circle r="14" fill="#202d36"/>
				<circle data-dot r="6" fill="#ffdb95"/>
				<path data-cross d="M-6-6 6 6M6-6-6 6" stroke="#ffdb95" stroke-width="4" stroke-linecap="round"/>
				<circle data-zero r="7" fill="none" stroke="#e6edf0" stroke-width="2"/>
			</g>
			<path class="sr-em__rule" d="M40 451h52m-52-6v12m52-12v12"/>
			<text x="105" y="458">1 cm</text>
			<text x="730" y="458" text-anchor="end"><?php esc_html_e( 'Wire radius 4 mm', 'system-rad' ); ?></text>
			<g data-drag="compass">
			<circle class="sr-em__hit" r="47"/>
			<circle class="sr-em__shadow" cy="4" r="37"/>
			<circle r="37" fill="url(#<?php echo esc_attr( $prefix . '-brass' ); ?>)" stroke="#62482d"/>
			<circle r="31" fill="url(#<?php echo esc_attr( $prefix . '-dial' ); ?>)" stroke="#634b31"/>
			<circle r="25" fill="none" stroke="#6e644f" stroke-dasharray="1 5.54" stroke-width="3"/>
			<path d="M0-26v7M0 26v-7M-26 0h7M26 0h-7" stroke="#524731" stroke-width="2"/>
			<g data-needle>
				<path d="M0-5 23 0 0 5Z" fill="#9f382d"/>
				<path d="M0-5L-23 0 0 5Z" fill="#4a5a64"/>
			</g>
			<circle r="3.4" fill="#634b31" stroke="#f1dcaf"/>
		</g>
		<?php else : ?>
			<text x="36" y="51" data-core></text>
			<text x="732" y="51" text-anchor="end" data-count></text>
			<g data-return></g>
			<g data-leads fill="none" stroke-width="6" stroke-linejoin="round">
				<path stroke="#a95325"/><path stroke="#768895"/>
			</g>
			<g data-rear></g>
			<g data-bore>
				<rect rx="5" stroke="#657885"/>
				<ellipse stroke="#596673" stroke-width="3"/>
			</g>
			<g data-front></g>
			<g data-interior></g>
			<g data-flow></g>
			<g data-axis></g>
			<g data-end transform="translate(695 438)">
				<circle r="40" fill="url(#<?php echo esc_attr( "$prefix-copper" ); ?>)" stroke="#8a401d" stroke-width="2"/>
				<circle r="31" class="sr-em__bed"/>
				<path data-end-current class="sr-em__turn"/>
				<text y="8" text-anchor="middle"></text>
			</g>
			<text x="635" y="436" text-anchor="end"><?php esc_html_e( 'Right end', 'system-rad' ); ?></text>
			<text x="635" y="462" text-anchor="end" data-end-label></text>
			<g transform="translate(68 435)">
				<rect x="-28" y="-27" width="138" height="61" rx="8" fill="url(#<?php echo esc_attr( "$prefix-steel" ); ?>)"/>
				<rect x="-18" y="-17" width="118" height="41" rx="4" fill="#10232d"/>
				<text x="41" y="11" text-anchor="middle" data-meter></text>
			</g>
			<path class="sr-em__rule" d="M244 441h70m-70-7v14m70-14v14"/>
			<text x="329" y="448">5 cm</text>
		<?php endif; ?>
		<g data-drag="probe">
			<circle class="sr-em__hit" r="45"/>
			<path d="M17-16 45-44Q66-66 97-51L128-38" fill="none" stroke="#82735b" stroke-width="4" stroke-linecap="round"/>
			<g transform="rotate(-45)">
				<rect x="4" y="-8" width="48" height="16" rx="4" fill="url(#<?php echo esc_attr( $prefix . '-brass' ); ?>)" stroke="#58452b"/>
				<rect x="22" y="-8" width="26" height="16" rx="3" fill="url(#<?php echo esc_attr( $prefix . '-steel' ); ?>)" stroke="#38414a"/>
				<path d="M26-6v12m4-12v12m4-12v12m4-12v12m4-12v12" stroke="#33424e" opacity=".7"/>
			</g>
			<circle class="sr-em__sample" r="6"/>
			<path class="sr-em__crosshair" d="M-11 0h22M0-11v22"/>
		</g>
		<?php if ( ! $wire ) : ?>
			<g data-poles pointer-events="none">
				<g><circle r="22"/><text y="8" text-anchor="middle"></text></g>
				<g><circle r="22"/><text y="8" text-anchor="middle"></text></g>
			</g>
		<?php endif; ?>
	</g>
</svg>
