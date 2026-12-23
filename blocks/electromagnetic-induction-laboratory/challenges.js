// Each panel owns one attempt. Only compare measurements already shown to the student.
export function wireStep( attempt, state, amps, sample, cancelled, reachable, maximum, action ) {
	if ( attempt.complete ) {
		return attempt;
	}
	const { px, py, probe, background } = state;
	const valid = probe && sample && background && amps;
	if ( ! attempt.first ) {
		if ( ! valid || ! cancelled ) {
			return { message: 'goal' };
		}
		const closer = Math.abs( amps ) === maximum;
		const message = closer ? 'closer' : px > 0 ? 'farther' : 'left';
		return { first: { px, amps, closer, message }, message };
	}

	const { first, point } = attempt;
	if ( ! valid ) {
		return { first, message: 'restore' };
	}
	if ( py !== 0 || Math.sign( px ) !== Math.sign( first.px ) ) {
		return { first, message: 'horizontal' };
	}
	if ( ! reachable ) {
		return { first, message: 'range' };
	}
	const distance = Math.abs( px ) - Math.abs( first.px );
	if ( first.closer ? distance >= 0 : distance <= 0 ) {
		const prompt = first.closer ? 'nearer' : 'away';
		return { first, message: attempt.message === first.message ? first.message : prompt };
	}
	if ( cancelled ) {
		if ( point?.px === px && point.amps !== amps && ( action === 'amps' || action === 'polarity' ) ) {
			return { complete: true, message: first.closer ? 'decreased' : 'increased' };
		}
		return { first, message: 'move' };
	}
	return { first, point: { px, amps }, message: first.closer ? 'reduce' : 'adjust' };
}

export function coilStep( attempt, state, amps, result, ratio, action ) {
	if ( attempt.complete ) {
		return attempt;
	}
	if ( state.iron || ! amps || ! result.center || ! Number.isFinite( ratio ) || ratio < .47 || ratio > .53 ) {
		return { message: 'goal' };
	}
	const { x, turns, length, radius } = state;
	const previous = attempt.point;
	if ( action === 'polarity' && previous && previous.amps === -amps && previous.x === x &&
		previous.turns === turns && previous.length === length && previous.radius === radius &&
		previous.axis * result.axis < 0 ) {
		return { complete: true, message: 'reversed' };
	}
	return { message: 'reverse', point: { x, turns, length, radius, amps, axis: result.axis } };
}

// The cue supplements short resultants without changing any vector length.
export function directionCue( sample, range ) {
	return sample?.heading != null && sample.magnitude < range / 4 ? -sample.heading : null;
}
