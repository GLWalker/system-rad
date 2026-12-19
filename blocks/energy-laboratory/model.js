export const minimumHeight = 10;
export const maximumHeight = 50;
export const defaultHeight = 30;
export const sphereMass = 0.100;
export const gravity = 9.81;
export const resistance = 0.60;
export const trackTravel = 0.50;
export const contactX = 0.10;

export const targetMass = 0.100;
const angle = Math.PI / 6;
const radius = 0.20;
const joinHeight = radius * ( 1 - Math.cos( angle ) );
const joinX = -radius * Math.sin( angle );
const acceleration = gravity * Math.sin( angle );
const arcSteps = 64;

export function normalizeHeight( value ) {
	return Number.isFinite( value )
		? Math.min( maximumHeight, Math.max( minimumHeight, Math.round( value ) ) )
		: defaultHeight;
}

export function releasePoint( height ) {
	const y = normalizeHeight( height ) / 100;
	return { x: joinX - ( y - joinHeight ) / Math.tan( angle ), y };
}

export function heightAtX( x ) {
	return normalizeHeight( ( joinHeight + ( joinX - x ) * Math.tan( angle ) ) * 100 );
}

export function bendPoint( fraction ) {
	const slope = angle * ( 1 - fraction );
	return { x: -radius * Math.sin( slope ), y: radius * ( 1 - Math.cos( slope ) ) };
}

export function createTrial( height ) {
	const start = releasePoint( height );
	const straightTime = Math.sqrt( 2 * ( start.y - joinHeight ) / Math.sin( angle ) / acceleration );
	const contactSpeed = Math.sqrt( 2 * gravity * start.y );
	const joinedMass = sphereMass + targetMass;
	const joinedSpeed = sphereMass * contactSpeed / joinedMass;
	const braking = resistance / joinedMass;
	const stopTime = joinedSpeed / braking;
	const distance = joinedSpeed * stopTime / 2;
	const arcTimes = [ straightTime ];
	for ( let step = 0; step < arcSteps; step++ ) {
		const middle = bendPoint( ( step + 0.5 ) / arcSteps );
		const speed = Math.sqrt( 2 * gravity * ( start.y - middle.y ) );
		arcTimes.push( arcTimes[ step ] + radius * angle / arcSteps / speed );
	}
	const exitTime = arcTimes[ arcSteps ];
	const contactTime = exitTime + contactX / contactSpeed;
	const duration = contactTime + stopTime;

	return {
		start, straightTime, arcTimes, exitTime, contactTime, duration, distance,
		liftWork: sphereMass * gravity * start.y,
		targetWork: resistance * distance,
		contactSpeed, joinedSpeed, braking
	};
}

export function sampleTrial( trial, seconds ) {
	const time = Number.isFinite( seconds ) ? Math.max( 0, seconds ) : 0;
	if ( time >= trial.duration ) {
		return { x: contactX + trial.distance, y: 0, displacement: trial.distance };
	}
	if ( time >= trial.contactTime ) {
		const elapsed = time - trial.contactTime;
		const displacement = trial.joinedSpeed * elapsed - trial.braking * elapsed ** 2 / 2;
		return { x: contactX + displacement, y: 0, displacement };
	}
	if ( time >= trial.exitTime ) {
		return { x: ( time - trial.exitTime ) * trial.contactSpeed, y: 0, displacement: 0 };
	}
	if ( time >= trial.straightTime ) {
		const next = trial.arcTimes.findIndex( boundary => boundary > time );
		const previous = next - 1;
		const mix = ( time - trial.arcTimes[ previous ] ) / ( trial.arcTimes[ next ] - trial.arcTimes[ previous ] );
		return { ...bendPoint( ( previous + mix ) / arcSteps ), displacement: 0 };
	}
	const travel = acceleration * time ** 2 / 2;
	return {
		x: trial.start.x + travel * Math.cos( angle ),
		y: trial.start.y - travel * Math.sin( angle ),
		displacement: 0
	};
}
