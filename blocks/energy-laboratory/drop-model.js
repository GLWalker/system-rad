export const minimumHeight = 10;
export const maximumHeight = 100;
export const defaultHeight = 60;
export const sphereMass = 0.100;
export const targetMass = 0.200;
export const gravity = 9.81;
export const resistance = 2.20;
export const travelLimit = 0.30;

export function normalizeHeight( cm ) {
	return Number.isFinite( cm )
		? Math.min( maximumHeight, Math.max( minimumHeight, Math.round( cm ) ) )
		: defaultHeight;
}

export function createDrop( cm ) {
	const height = normalizeHeight( cm ) / 100;
	const liftWork = sphereMass * gravity * height;
	const impactSpeed = Math.sqrt( 2 * gravity * height );
	const impactTime = impactSpeed / gravity;
	const joinedMass = sphereMass + targetMass;
	const joinedSpeed = sphereMass * impactSpeed / joinedMass;
	const netForce = resistance - sphereMass * gravity;
	const braking = netForce / joinedMass;
	const stopTime = joinedSpeed / braking;
	const joinedEnergy = joinedMass * joinedSpeed ** 2 / 2;
	const distance = joinedEnergy / netForce;

	return {
		height, liftWork, impactSpeed, impactTime, joinedSpeed, netForce, braking,
		joinedEnergy, distance, targetWork: resistance * distance, duration: impactTime + stopTime
	};
}

export function sampleDrop( trial, seconds ) {
	const time = Number.isFinite( seconds ) ? Math.max( 0, seconds ) : 0;
	if ( time >= trial.duration ) {
		return { elevation: -trial.distance, displacement: trial.distance };
	}
	if ( time < trial.impactTime ) {
		return { elevation: Math.max( 0, trial.height - gravity * time ** 2 / 2 ), displacement: 0 };
	}
	const strokeTime = time - trial.impactTime;
	const displacement = joinedPosition( trial, strokeTime );
	return { elevation: -displacement, displacement };
}

function joinedPosition( trial, time ) {
	return time * ( trial.joinedSpeed - trial.braking * time / 2 );
}
