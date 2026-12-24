import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

for ( const group of [ 'identity', 'geometry', 'eligibility' ] ) {
	test( 'Read-only anatomy catalog – ' + group, () => {
		execFileSync( 'php', [ fileURLToPath( new URL( './anatomy.php', import.meta.url ) ), group ] );
	} );
}
