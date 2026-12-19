import { chamberBounds, initialState } from './model.js';

export const startingBounds = chamberBounds( initialState.width );

export function projectChamber( { phase, width } ) {
	const bounds = chamberBounds( width );
	const left = startingBounds.left;

	return {
		width: bounds.width,
		right: left + bounds.width,
		// The solid stays fixed inside the volume shared by every width setting.
		particleOffset: phase === 'solid' ? -startingBounds.width / 4 : left - bounds.left
	};
}
