import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { mediaOperations } from '../nodes/Fluentcommunity/resources/media';
import { migrationFields, migrationOperations } from '../nodes/Fluentcommunity/resources/migration';
import { postOperations } from '../nodes/Fluentcommunity/resources/post';
import { spaceOperations } from '../nodes/Fluentcommunity/resources/space';

const route = (ops: { options?: unknown }, value: string) => {
	const request = (ops.options as INodePropertyOptions[]).find((o) => o.value === value)!.routing!
		.request!;
	return `${String(request.method)} ${String(request.url)}`;
};

describe('integration extras', () => {
	it.each([
		['addPaywall', 'POST /cart/spaces/{spaceId}/paywalls'],
		['createPaywallProduct', 'POST /cart/products/create'],
		['getPaywalls', 'GET /cart/spaces/{spaceId}/paywalls'],
		['removePaywall', 'DELETE /cart/spaces/{spaceId}/paywalls'],
		['searchPaywallProducts', 'GET /cart/products/search'],
	])('space %s calls %s', (value, expected) => {
		expect(route(spaceOperations, value)).toBe(expected);
	});

	it('toggles post reactions', () => {
		expect(route(postOperations, 'toggleReaction')).toBe('POST /feeds/{postId}/reactions/toggle');
	});

	it.each([
		['getPlayer', 'GET /fluent-player/video-content/{mediaId}'],
		['renderPlayer', 'POST /fluent-player/video-content/{mediaId}'],
		['updateAudio', 'POST /fluent-player/audio-media/{mediaId}'],
		['upload', 'POST /fluent-player/video-upload'],
	])('media %s calls %s', (value, expected) => {
		expect(route(mediaOperations, value)).toBe(expected);
	});

	it.each([
		['getAll', 'GET /migrations'],
		['getBuddypressConfig', 'GET /migrations/buddypress/config'],
		['getBuddypressStatus', 'GET /migrations/buddypress/status'],
		['getLearndashCourses', 'GET /migrations/learndash/courses'],
		['migrateLearndashCourse', 'POST /migrations/learndash/courses/{learndashCourseId}/structure'],
		['migrateLearndashStudents', 'POST /migrations/learndash/courses/{learndashCourseId}/students'],
		['startBuddypress', 'POST /migrations/buddypress/start'],
	])('migration %s calls %s', (value, expected) => {
		expect(route(migrationOperations, value)).toBe(expected);
	});

	it('deletes current data only when switched on and confirmed', () => {
		const flag = migrationFields.find((f) => f.name === 'deleteCurrentData')!;
		expect(flag.default).toBe(false);
		const confirm = migrationFields.find((f) => f.name === 'deleteConfirmation')!;
		expect(confirm.displayOptions?.show?.deleteCurrentData).toEqual([true]);
		expect(confirm.routing?.send?.property).toBe('delete_current_data_confirmation');
	});
});
