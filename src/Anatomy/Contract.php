<?php

declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Validates a complete snapshot before any part becomes queryable. */
final class Contract {
	private static function check( bool $ok, string $message ): void {
		if ( ! $ok ) {
			throw new \InvalidArgumentException( $message );
		}
	}

	private static function fields( array $row, string $fields ): void {
		foreach ( explode( ' ', $fields ) as $key ) {
			self::check( is_string( $row[ $key ] ?? null ) && '' !== trim( $row[ $key ] ), 'Missing ' . $key );
		}
	}

	private static function sequence( $value ): bool {
		return is_array( $value ) && array_values( $value ) === $value;
	}

	public static function validate( array $input ): array {
		$schema = json_decode( file_get_contents( __DIR__ . '/catalog.v1.json' ), true, 512, JSON_THROW_ON_ERROR );
		self::check( ( $input['schema'] ?? null ) === $schema['schema'], 'Unsupported schema' );
		self::fields( $input['versions'] ?? [], $schema['versions'] );
		$ids = [];
		$db  = [];
		foreach ( $schema['records'] as $table => $fields ) {
			self::check( self::sequence( $input[ $table ] ?? null ), 'Missing table ' . $table );
			$db[ $table ] = [];
			foreach ( $input[ $table ] as $row ) {
				self::fields( $row, 'id ' . $fields );
				$id = $row['id'];
				self::check( 1 === preg_match( '/\A[a-zA-Z][a-zA-Z0-9._:-]*\z/', $id ) && ! isset( $ids[ $id ] ), 'Duplicate or invalid ID' );
				$ids[ $id ] = true;
				if ( isset( $schema['lists'][ $table ] ) ) {
					foreach ( explode( ' ', $schema['lists'][ $table ] ) as $field ) {
						self::check( self::sequence( $row[ $field ] ?? null ), 'Missing list ' . $field );
					}
				}
				foreach ( $schema['enums'] as $path => $values ) {
					[ $type, $field ] = explode( '.', $path );
					if ( $type === $table ) {
						self::check( in_array( $row[ $field ], explode( ' ', $values ), true ), 'Invalid ' . $path );
					}
				}
				$db[ $table ][ $id ] = $row;
			}
			ksort( $db[ $table ], SORT_STRING );
		}
		self::identities( $db );
		self::graph( $db );
		self::geometry( $db, $schema['fields']['bindings'] );
		self::reviews( $db );
		return $db;
	}

	private static function identities( array $db ): void {
		$c = $db['concepts'];
		$i = $db['instances'];
		$seen = [];
		foreach ( $c as $concept ) {
			if ( in_array( $concept['category'], [ 'surface', 'landmark' ], true ) ) {
				self::check( 'bone' === ( $c[ $concept['parent'] ?? '' ]['category'] ?? null ), 'Missing parent definition' );
			}
		}
		foreach ( $i as $instance ) {
			$id = $instance['concept'];
			$side = $instance['side'];
			self::check( isset( $c[ $id ] ) && ! isset( $seen[ $id ][ $side ] ), 'Missing concept or duplicate side' );
			$seen[ $id ][ $side ] = true;
			foreach ( $instance['regions'] as $region ) {
				self::check( 'region' === ( $c[ $region ]['category'] ?? null ), 'Missing region' );
			}
		}
		foreach ( $db['terms'] as $term ) {
			self::check( isset( $c[ $term['concept'] ] ), 'Orphan term' );
		}
		$aliases = [];
		foreach ( $db['migrations'] as $m ) {
			$old = $m['legacy'];
			$successors = $m['successors'];
			self::check( ! isset( $aliases[ $old ] ) && ! isset( $i[ $old ] ) && ! isset( $c[ $old ] ), 'Recycled ID' );
			$aliases[ $old ] = true;
			self::check( 1 === preg_match( '/\A[a-zA-Z][a-zA-Z0-9._:-]*\z/', $old ), 'Invalid alias' );
			self::check( match ( $m['action'] ) {
				'alias' => 1 === count( $successors ),
				'retire' => ! $successors,
				default => (bool) $successors,
			}, 'Invalid migration' );
			foreach ( $successors as $id ) {
				self::check( isset( $i[ $id ] ) || isset( $c[ $id ] ), 'Unknown successor' );
			}
		}
	}

	private static function graph( array $db ): void {
		$i = $db['instances'];
		$c = $db['concepts'];
		$edges = $parents = [];
		foreach ( $db['relations'] as $rel ) {
			$a = $rel['from'];
			$b = $rel['to'];
			$type = $rel['type'];
			self::check( $a !== $b && isset( $i[ $a ], $i[ $b ] ) && ! isset( $edges[ $type ][ $a ][ $b ] ), 'Duplicate or invalid edge' );
			$edges[ $type ][ $a ][ $b ] = true;
			$ca = $c[ $i[ $a ]['concept'] ];
			$cb = $c[ $i[ $b ]['concept'] ];
			if ( 'counterpart' === $type ) {
				self::check( $ca['id'] === $cb['id'] && $i[ $a ]['side'] !== $i[ $b ]['side']
					&& ! in_array( 'midline', [ $i[ $a ]['side'], $i[ $b ]['side'] ], true ), 'Invalid counterpart' );
			} else {
				self::check( $i[ $a ]['side'] === $i[ $b ]['side'], 'Cross-side relation' );
			}
			if ( in_array( $type, [ 'landmark-of', 'surface-of' ], true ) ) {
				self::check( $ca['category'] . '-of' === $type && $ca['parent'] === $cb['id'], 'Wrong parent' );
			}
			if ( in_array( $type, [ 'part-of', 'landmark-of', 'surface-of' ], true ) ) {
				$parents[ $a ][] = $b;
			}
			if ( in_array( $type, [ 'participant', 'joint-surface' ], true ) ) {
				self::fields( $rel, 'role' );
				self::check( 'joint' === $ca['category'] && ( 'participant' === $type
					? in_array( $cb['category'], [ 'bone', 'tissue' ], true ) : 'surface' === $cb['category'] ), 'Invalid joint endpoint' );
			}
			if ( 'articulation' === $type ) {
				self::check( 'verified' === $rel['review'] && 'anatomical' === $rel['scope'], 'Unverified articulation' );
			}
		}
		foreach ( [ 'counterpart', 'adjacent', 'articulation' ] as $type ) {
			foreach ( $edges[ $type ] ?? [] as $a => $targets ) {
				foreach ( $targets as $b => $_ ) {
					self::check( isset( $edges[ $type ][ $b ][ $a ] ), 'Missing reciprocal relation' );
				}
			}
		}
		foreach ( $i as $id => $instance ) {
			$category = $c[ $instance['concept'] ]['category'];
			if ( in_array( $category, [ 'landmark', 'surface' ], true ) ) {
				self::check( 1 === count( $edges[ $category . '-of' ][ $id ] ?? [] ), 'Missing parent' );
			}
			if ( 'joint' === $category ) {
				self::check( count( $edges['participant'][ $id ] ?? [] ) >= 2, 'Missing participants' );
				foreach ( $edges['joint-surface'][ $id ] ?? [] as $target => $_ ) {
					$bone = array_key_first( $edges['surface-of'][ $target ] ?? [] );
					self::check( isset( $edges['participant'][ $id ][ $bone ] ), 'Surface without participant' );
				}
			}
		}
		$state = [];
		$visit = static function ( $id ) use ( &$visit, &$state, $parents ): void {
			self::check( 1 !== ( $state[ $id ] ?? 0 ), 'Containment cycle' );
			if ( isset( $state[ $id ] ) ) {
				return;
			}
			$state[ $id ] = 1;
			foreach ( $parents[ $id ] ?? [] as $parent ) {
				$visit( $parent );
			}
			$state[ $id ] = 2;
		};
		foreach ( array_keys( $parents ) as $id ) {
			$visit( $id );
		}
	}

	private static function sha( string $hash ): void {
		self::check( 1 === preg_match( '/\A[a-f0-9]{64}\z/', $hash ), 'Invalid digest' );
	}

	private static function geometry( array $db, string $required ): void {
		foreach ( $db['frames'] as $frame ) {
			Coordinates::frame( $frame );
		}
		foreach ( $db['sources'] as $source ) {
			self::check( (bool) filter_var( $source['url'], FILTER_VALIDATE_URL ) && 'https' === parse_url( $source['url'], PHP_URL_SCHEME ), 'Invalid source URL' );
			self::sha( $source['hash'] );
			self::check( isset( $db['instances'][ $source['instance'] ], $db['rights'][ $source['rights'] ] ), 'Orphan source' );
		}
		$locators = $bound = [];
		foreach ( $db['representations'] as $id => $rep ) {
			self::sha( $rep['hash'] );
			$glb = 'GLB' === $rep['format'];
			$frame = $db['frames'][ $rep['frame'] ] ?? [];
			self::check( ( $frame['units'] ?? null ) === ( $glb ? 'm' : 'mm' ) && $rep['bindings'], 'Invalid representation frame' );
			foreach ( $rep['bindings'] as $part ) {
				self::fields( $part, $required );
				$source = $db['sources'][ $part['source'] ] ?? [];
				self::check( ( $source['instance'] ?? null ) === $part['instance'], 'Wrong source side' );
				Coordinates::matrix( $part['world'] );
				self::check( Coordinates::IDENTITY == $part['world'], 'Only assembled identity transforms supported in v1' );
				self::check( 2 === count( $part['bounds'] ), 'Invalid bounds' );
				foreach ( $part['bounds'] as $point ) {
					Coordinates::vector( $point, 3 );
				}
				for ( $axis = 0; $axis < 3; ++$axis ) {
					self::check( $part['bounds'][0][ $axis ] <= $part['bounds'][1][ $axis ], 'Inverted bounds' );
				}
				if ( $glb ) {
					foreach ( [ 'node', 'mesh', 'primitive' ] as $field ) {
						self::check( is_int( $part[ $field ] ?? null ) && $part[ $field ] >= 0, 'Invalid primitive locator' );
					}
					self::sha( $part['topology'] );
				}
				$key = json_encode( [ $rep['revision'], $rep['hash'], $glb ? [ $part['node'], $part['primitive'] ] : $part['object'] ], JSON_THROW_ON_ERROR );
				self::check( ! isset( $locators[ $key ] ), 'Duplicate object binding' );
				$locators[ $key ] = true;
				$bound[ $id ][ $part['instance'] ][ $part['source'] ] = true;
				if ( 'master' === $rep['purpose'] ) {
					self::check( ! isset( $part['parent'] ) && $source['hash'] === $rep['hash'], 'Invalid master lineage' );
				}
			}
		}
		foreach ( $db['representations'] as $rep ) {
			if ( 'trial' === $rep['purpose'] ) {
				foreach ( $rep['bindings'] as $part ) {
					$parent = $part['parent'] ?? '';
					self::check( isset( $bound[ $parent ][ $part['instance'] ][ $part['source'] ] )
						&& 'master' === $db['representations'][ $parent ]['purpose'], 'Missing master lineage' );
				}
			}
		}
		foreach ( $db['annotations'] as $annotation ) {
			$rep = $db['representations'][ $annotation['representation'] ] ?? [];
			$parent = $annotation['parent'];
			$instance = $annotation['instance'];
			$match = false;
			foreach ( $db['relations'] as $rel ) {
				if ( $rel['from'] === $instance && $rel['to'] === $parent && in_array( $rel['type'], [ 'surface-of', 'landmark-of' ], true ) ) {
					$match = true;
				}
			}
			$topology = false;
			foreach ( $rep['bindings'] ?? [] as $part ) {
				if ( $part['instance'] === $parent && $annotation['topology'] === ( $part['topology'] ?? $rep['hash'] ) ) {
					$topology = true;
				}
			}
			if ( 'point' === $annotation['kind'] ) {
				self::check( 1 === count( $annotation['points'] ), 'Ambiguous point' );
			}
			self::check( $match && $topology && $rep['frame'] === $annotation['frame'], 'Stale or unrelated annotation' );
			$min = [ 'point' => 1, 'curve' => 2, 'patch' => 3 ][ $annotation['kind'] ];
			self::check( count( $annotation['points'] ) >= $min && ( is_int( $annotation['uncertainty'] ?? null ) || is_float( $annotation['uncertainty'] ?? null ) )
				&& $annotation['uncertainty'] >= 0, 'Incomplete annotation' );
			foreach ( $annotation['points'] as $point ) {
				Coordinates::vector( $point, 3 );
			}
		}
	}

	private static function reviews( array $db ): void {
		foreach ( $db['reviews'] as $review ) {
			if ( 'approved' === $review['decision'] ) {
				self::sha( $review['basis'] );
			}
			self::check( isset( $db['instances'][ $review['target'] ] ), 'Unknown review target' );
			foreach ( [ $review['date'], $review['expires'] ?? $review['date'] ] as $date ) {
				$parsed = \DateTimeImmutable::createFromFormat( '!Y-m-d', $date );
				self::check( $parsed && $parsed->format( 'Y-m-d' ) === $date, 'Invalid review date' );
			}
			if ( 'select' === $review['use'] ) {
				self::fields( $review, 'pose view interaction' );
			} else {
				self::check( ! array_intersect( [ 'pose', 'view', 'interaction' ], array_keys( $review ) ), 'Spatial review requires selection scope' );
			}
			if ( isset( $review['supersedes'] ) ) {
				$prior = $db['reviews'][ $review['supersedes'] ] ?? [];
				foreach ( [ 'target', 'gate', 'purpose', 'revision', 'use', 'view', 'pose', 'interaction' ] as $key ) {
					self::check( $prior && ( $prior[ $key ] ?? null ) === ( $review[ $key ] ?? null ), 'Wrong supersession scope' );
				}
				self::check( $prior['date'] <= $review['date'], 'Inverted review history' );
				$chain = [ $review['id'] ];
				while ( $prior ) {
					self::check( ! in_array( $prior['id'], $chain, true ), 'Review cycle' );
					$chain[] = $prior['id'];
					$prior = $db['reviews'][ $prior['supersedes'] ?? '' ] ?? [];
				}
			}
		}
	}
}
