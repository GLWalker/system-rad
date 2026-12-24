<?php

declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Scientific exclusion rules. A content fingerprint scopes decisions, never grants them. */
final class Eligibility {
	private static function canonical( array $record ): array {
		if ( array_values( $record ) !== $record ) {
			ksort( $record, SORT_STRING );
		}
		foreach ( $record as $key => $value ) {
			if ( is_array( $value ) ) {
				$record[ $key ] = self::canonical( $value );
			}
		}
		return $record;
	}

	private static function decision( array $history, array $scope, string $basis ): string {
		$active = $superseded = [];
		$today = gmdate( 'Y-m-d' );
		foreach ( $history as $review ) {
			if ( array_diff_assoc( $scope, $review ) || $review['date'] > $today ) {
				continue;
			}
			$active[ $review['id'] ] = $review;
			if ( isset( $review['supersedes'] ) ) {
				$superseded[ $review['supersedes'] ] = true;
			}
		}
		$active = array_diff_key( $active, $superseded );
		if ( 1 !== count( $active ) ) {
			return $active ? 'conflict' : 'missing';
		}
		$r = reset( $active );
		if ( isset( $r['expires'] ) && $r['expires'] < $today ) {
			return 'expired';
		}
		if ( 'approved' !== $r['decision'] ) {
			return $r['decision'];
		}
		return $r['basis'] === $basis ? 'approved' : 'stale';
	}

	public static function evaluate( Catalog $catalog, array $db, string $id, string $purpose, string $revision, ?array $context ): array {
		$target = $catalog->resolve( $id );
		if ( 'ok' !== $target['status'] || ! isset( $target['record']['concept'] ) ) {
			return [ 'eligible' => false, 'reasons' => [ 'ok' === $target['status'] ? 'instance_required' : $target['status'] ] ];
		}
		$id = $target['record']['id'];
		$scope = [ 'purpose' => $purpose, 'revision' => $revision, 'use' => null === $context ? 'score' : 'select' ];
		$gates = [ 'technical', 'anatomy', 'rights', 'hq' ];
		if ( null !== $context ) {
			foreach ( [ 'pose', 'view', 'interaction' ] as $key ) {
				if ( ! is_string( $context[ $key ] ?? null ) || '' === trim( $context[ $key ] ) ) {
					return [ 'eligible' => false, 'reasons' => [ 'incomplete_visibility_context' ] ];
				}
				$scope[ $key ] = $context[ $key ];
			}
			$gates[] = 'projection';
		}

		$reasons = $dependencies = $bases = [];
		// Parent, participant and surface dependencies are acyclic by contract.
		$inspect = static function ( string $key ) use ( &$inspect, &$dependencies, &$bases, &$reasons, $db, $catalog, $scope, $gates, $purpose, $revision ): void {
			if ( isset( $bases[ $key ] ) ) {
				return;
			}
			$t = $catalog->resolve( $key );
			$concept = $t['definition'];
			$category = $concept['category'];
			$evidence = [ 'identity' => $t, 'scope' => $scope ];
			if ( 'ok' !== $t['status'] || $t['record']['missing'] ) {
				$reasons[] = $key . ':incomplete_target';
			}
			$terms = array_filter( $db['terms'], static fn( $term ) => $term['concept'] === $concept['id'] && 'preferred' === $term['kind'] );
			$evidence['terms'] = $terms;
			if ( ! $terms ) {
				$reasons[] = $key . ':missing_term';
			}
			foreach ( $terms as $term ) {
				if ( 'permitted' !== $term['reuse'] || 'verified' !== $term['verification'] ) {
					$reasons[] = $key . ':terminology';
				}
			}
			foreach ( [ 'landmark-of', 'surface-of', 'participant', 'joint-surface' ] as $type ) {
				foreach ( $catalog->relations( $key, $type ) as $edge ) {
					$inspect( $edge['to'] );
					$evidence['references'][] = [ $edge, $bases[ $edge['to'] ] ];
					if ( 'verified' !== $edge['review'] ) {
						$reasons[] = $key . ':unverified_relation';
					}
				}
			}
			if ( in_array( $category, [ 'surface', 'landmark' ], true ) ) {
				$anchors = [];
				foreach ( $db['annotations'] as $annotation ) {
					$rep = $db['representations'][ $annotation['representation'] ];
					if ( $annotation['instance'] === $key && $rep['purpose'] === $purpose && $rep['revision'] === $revision ) {
						$anchors[] = $annotation;
					}
				}
				if ( 1 !== count( $anchors ) ) {
					$reasons[] = $key . ( $anchors ? ':ambiguous_anchor' : ':missing_anchor' );
				} elseif ( 'permitted' !== $anchors[0]['reuse'] || ( 'surface' === $category && 'patch' !== $anchors[0]['kind'] ) ) {
					$reasons[] = $key . ':invalid_anchor';
				}
				if ( $anchors ) {
					$parent = $catalog->representation( $anchors[0]['parent'], $purpose, $revision );
					foreach ( $parent['parts'] ?? [] as $part ) {
						if ( 'permitted' !== $part['rights']['annotations'] ) {
							$reasons[] = $key . ':annotation_rights';
						}
					}
				}
				$evidence['anchors'] = $anchors;
			} elseif ( 'joint' === $category ) {
				if ( ! $catalog->relations( $key, 'joint-surface' ) ) {
					$reasons[] = $key . ':missing_surfaces';
				}
			} else {
				$rep = $catalog->representation( $key, $purpose, $revision );
				if ( 'ok' !== $rep['status'] ) {
					$reasons[] = $key . ':unavailable';
				}
				foreach ( $rep['parts'] ?? [] as $part ) {
					if ( 'present' !== $part['source']['presence'] || 'permitted' !== $part['rights']['distribution']
						|| 'permitted' !== $part['rights']['evaluation'] || 'permitted' !== $part['rights']['terminology'] ) {
						$reasons[] = $key . ':source_restricted';
					}
				}
				$evidence['geometry'] = $rep;
			}
			$basis = hash( 'sha256', json_encode( self::canonical( $evidence ), JSON_THROW_ON_ERROR ) );
			$bases[ $key ] = $basis;
			foreach ( $gates as $gate ) {
				$decision = self::decision( $catalog->history( $key ), $scope + [ 'gate' => $gate ], $basis );
				$dependencies[ $key ][ $gate ] = $decision;
				if ( 'approved' !== $decision ) {
					$reasons[] = $key . ':' . $gate . ':' . $decision;
				}
			}
		};
		$inspect( $id );
		return [
			'eligible' => ! $reasons,
			'reasons' => array_values( array_unique( $reasons ) ),
			'bases' => $bases,
			'decisions' => $dependencies,
		];
	}
}
