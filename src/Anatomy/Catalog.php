<?php

declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Immutable snapshot. A caller supplies metadata, never a search path. */
final class Catalog {
	private array $db;

	public function __construct( callable $provider ) {
		// Detach references retained by the provider. Only JSON data crosses this boundary.
		$raw = json_encode( $provider(), JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION );
		$this->db = Contract::validate( json_decode( $raw, true, 512, JSON_THROW_ON_ERROR ) );
	}

	public function resolve( string $id ): array {
		foreach ( $this->db['migrations'] as $migration ) {
			if ( $id === $migration['legacy'] ) {
				if ( 'alias' !== $migration['action'] ) {
					return [
						'status' => 'retire' === $migration['action'] ? 'deprecated' : 'ambiguous',
						'candidates' => $migration['successors'],
					];
				}
				$id = $migration['successors'][0];
				break;
			}
		}
		$row = $this->db['instances'][ $id ] ?? $this->db['concepts'][ $id ] ?? null;
		if ( ! $row ) {
			return [ 'status' => 'missing' ];
		}
		$definition = $this->db['concepts'][ $row['concept'] ?? $id ];
		return [
			'status' => 'active' === $definition['lifecycle'] ? 'ok' : 'deprecated',
			'record' => $row,
			'definition' => $definition,
		];
	}

	/** Includes pending terms for inspection. Lookup below filters by verification and reuse. */
	public function terms( string $concept ): array {
		return array_values( array_filter( $this->db['terms'], static fn( $r ) => $concept === $r['concept'] ) );
	}

	public function lookup( string $text, string $language, string $side ): array {
		$matches = [];
		foreach ( $this->db['terms'] as $term ) {
			if ( $language !== $term['language'] || 'verified' !== $term['verification'] ||
				'permitted' !== $term['reuse'] || 0 !== strcasecmp( trim( $text ), $term['label'] ) ) {
				continue;
			}
			foreach ( $this->db['instances'] as $id => $instance ) {
				if ( $instance['side'] === $side && $instance['concept'] === $term['concept'] ) {
					$matches[ $id ] = true;
				}
			}
		}
		$ids = array_keys( $matches );
		sort( $ids, SORT_STRING );
		return match ( count( $ids ) ) {
			0 => [ 'status' => 'missing' ],
			1 => $this->resolve( $ids[0] ),
			default => [ 'status' => 'ambiguous', 'candidates' => $ids ],
		};
	}

	public function region( string $region, string $side, string $category ): array {
		$result = [];
		foreach ( $this->db['instances'] as $id => $instance ) {
			$concept = $this->db['concepts'][ $instance['concept'] ];
			if ( $instance['side'] === $side && in_array( $region, $instance['regions'], true )
				&& $category === $concept['category'] && 'active' === $concept['lifecycle'] ) {
				$result[] = $id;
			}
		}
		return $result;
	}

	public function relations( string $id, string $type, bool $incoming = false ): array {
		if ( 'region' === $type ) {
			return $this->db['instances'][ $id ]['regions'] ?? [];
		}
		$key = $incoming ? 'to' : 'from';
		return array_values( array_filter( $this->db['relations'], static fn( $r ) => $id === $r[ $key ] && $type === $r['type'] ) );
	}

	public function history( string $id ): array {
		return array_values( array_filter( $this->db['reviews'], static fn( $r ) => $id === $r['target'] ) );
	}

	/** Every returned fragment belongs to this instance and exact revision. */
	public function representation( string $id, string $purpose, string $revision ): array {
		$resolved = $this->resolve( $id );
		if ( 'ok' !== $resolved['status'] ) {
			return $resolved;
		}
		$parts = [];
		foreach ( $this->db['representations'] as $rep ) {
			if ( $rep['purpose'] !== $purpose || $rep['revision'] !== $revision ) {
				continue;
			}
			$bindings = $rep['bindings'];
			unset( $rep['bindings'] );
			foreach ( $bindings as $binding ) {
				if ( $binding['instance'] !== $resolved['record']['id'] ) {
					continue;
				}
				$source = $this->db['sources'][ $binding['source'] ];
				$parts[] = [
					'representation' => $rep,
					'binding' => $binding,
					'frame' => $this->db['frames'][ $rep['frame'] ],
					'source' => $source,
					'rights' => $this->db['rights'][ $source['rights'] ],
				];
			}
		}
		return [ 'status' => $parts ? 'ok' : 'unavailable', 'parts' => $parts ];
	}

	/** Omit context for nonspatial scoring only. Selection requires pose, view and interaction. */
	public function eligibility( string $id, string $purpose, string $revision, ?array $context = null ): array {
		return Eligibility::evaluate( $this, $this->db, $id, $purpose, $revision, $context );
	}
}
