<?php

declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

final class Plugin {
	/** @var list<class-string<Module>> */
	private const MODULES = array( DiagnosticModule::class, MatterPlaygroundModule::class, EnergyLaboratoryModule::class, AtomicLaboratoryModule::class, DiscoveryFilmModule::class, MagneticFieldLaboratoryModule::class, ElectromagneticInductionLaboratoryModule::class, SkeletalAnatomyLaboratoryModule::class, PositioningLaboratoryModule::class );

	private static bool $booted = false;

	public static function boot(): void {
		if ( self::$booted ) {
			return;
		}

		self::$booted = true;

		add_action(
			'init',
			static function (): void {
				wp_register_style( 'system-rad-disclosure', plugins_url( 'blocks/disclosure.css', dirname( __DIR__ ) . '/system-rad.php' ), [], '1.1.0' );
				foreach ( self::MODULES as $module ) {
					$module::register();
				}
			}
		);
	}
}
