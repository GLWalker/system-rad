export const maximumAngle = 45;
export const defaultAngle = 30;
export const length = 0.650;
export const sphereMass = 0.100;
export const targetMass = 0.150;
export const gravity = 9.81;
export const resistance = 0.320;
export const trackLimit = 0.300;
export const step = 1 / 480;

export function normalizeAngle( degrees ) {
	return Number.isFinite( degrees )
		? Math.min( maximumAngle, Math.max( 0, Math.round( degrees ) ) )
		: defaultAngle;
}

export const toRadians = degrees => degrees * Math.PI / 180;

function angularAcceleration( angle ) {
	return -gravity / length * Math.sin( angle );
}

export function createPendulumTrial( degrees ) {
	const angle = normalizeAngle( degrees );
	const radians = toRadians( angle );
	const height = length * ( 1 - Math.cos( radians ) );
	const liftWork = sphereMass * gravity * height;
	const impactSpeed = Math.sqrt( 2 * gravity * height );
	const joinedMass = sphereMass + targetMass;
	const joinedSpeed = sphereMass * impactSpeed / joinedMass;
	const braking = resistance / joinedMass;
	const joinedEnergy = joinedMass * joinedSpeed ** 2 / 2;
	const distance = joinedEnergy / resistance;
	const angles = [ radians ];
	let impactTime = 0;
	let impactAngularSpeed = 0;
	let position = radians;
	let velocity = 0;
	let acceleration = angularAcceleration( position );

	while ( position > 0 ) {
		const next = position + velocity * step + acceleration * step ** 2 / 2;
		const nextAcceleration = angularAcceleration( next );
		const nextVelocity = velocity + ( acceleration + nextAcceleration ) * step / 2;
		if ( next <= 0 ) {
			const fraction = position / ( position - next );
			impactTime = ( angles.length - 1 + fraction ) * step;
			impactAngularSpeed = -( velocity + fraction * ( nextVelocity - velocity ) );
			break;
		}
		angles.push( next );
		position = next;
		velocity = nextVelocity;
		acceleration = nextAcceleration;
	}

	return {
		angle, radians, height, liftWork, impactSpeed, joinedSpeed, joinedEnergy,
		distance, braking, angles, impactTime, impactAngularSpeed,
		duration: impactTime + joinedSpeed / braking
	};
}

export function samplePendulum( trial, seconds ) {
	const time = Number.isFinite( seconds ) ? Math.max( 0, seconds ) : 0;
	if ( trial.angle === 0 ) {
		return { angle: 0, displacement: 0, captured: false };
	}
	if ( time >= trial.duration ) {
		return { angle: 0, displacement: trial.distance, captured: true };
	}
	if ( time >= trial.impactTime ) {
		const elapsed = time - trial.impactTime;
		return {
			angle: 0,
			displacement: elapsed * ( trial.joinedSpeed - trial.braking * elapsed / 2 ),
			captured: true
		};
	}
	const index = Math.floor( time / step );
	const startTime = index * step;
	const next = trial.angles[index + 1] ?? 0;
	const interval = Math.min( step, trial.impactTime - startTime );
	return {
		angle: trial.angles[index] + ( next - trial.angles[index] ) * ( time - startTime ) / interval,
		displacement: 0,
		captured: false
	};
}
