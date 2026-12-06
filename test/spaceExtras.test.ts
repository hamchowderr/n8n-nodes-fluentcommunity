import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { spaceOperations } from '../nodes/Fluentcommunity/resources/space';
import { groupOrderToIndexes, spaceGroupOperations } from '../nodes/Fluentcommunity/resources/spaceGroup';
import { spaceMemberOperations } from '../nodes/Fluentcommunity/resources/spaceMember';
import { jsonToBody, parameterToQuery } from '../nodes/Fluentcommunity/shared/routing';
import { context, rl } from './helpers';

const route = (ops: { options?: unknown }, value: string) => {
	const request = (ops.options as INodePropertyOptions[]).find((o) => o.value === value)!.routing!
		.request!;
	return `${String(request.method)} ${String(request.url)}`;
};

describe('space extras', () => {
	it.each([
		['deleteById', 'DELETE /spaces/{spaceId}/by-id'],
		['discover', 'GET /spaces/discover'],
		['getEmailPreferences', 'GET /spaces/{spaceSlug}/email-pref'],
		['getJoined', 'GET /spaces'],
		['getLockScreen', 'GET /spaces/{spaceSlug}/lockscreens'],
		['getMenu', 'GET /spaces/{spaceSlug}/primary-menu'],
		['getMetaSettings', 'GET /spaces/{spaceSlug}/meta-settings'],
		['join', 'POST /spaces/{spaceSlug}/join'],
		['leave', 'POST /spaces/{spaceSlug}/leave'],
		['markSeen', 'POST /spaces/{spaceSlug}/mark-seen'],
		['updateById', 'PUT /spaces/{spaceId}/by-id'],
		['updateEmailPreferences', 'POST /spaces/{spaceSlug}/email-pref'],
		['updateLinks', 'POST /spaces/{spaceSlug}/links'],
		['updateMenu', 'POST /spaces/{spaceSlug}/primary-menu'],
	])('space %s calls %s', (value, expected) => {
		expect(route(spaceOperations, value)).toBe(expected);
	});

	it('reorders space groups and spaces', async () => {
		expect(route(spaceGroupOperations, 'reorder')).toBe('PATCH /spaces/space_groups/re-index');
		expect(route(spaceGroupOperations, 'reorderSpaces')).toBe(
			'PATCH /spaces/space_groups/re-index-spaces',
		);
		const { ctx } = context({ groupIds: '3, 1,2' });
		const request = await groupOrderToIndexes.call(ctx, { url: '' });
		expect(request.body).toEqual({ indexes: { '3': 0, '1': 1, '2': 2 } });
	});

	it('searches non-members with space_id in the query', async () => {
		expect(route(spaceMemberOperations, 'getNonMembers')).toBe('GET /spaces/users/search');
		const { ctx } = context({ spaceId: rl('id', '5') });
		const request = await parameterToQuery('spaceId', 'space_id').call(ctx, { url: '', qs: { search: 'a' } });
		expect(request.qs).toEqual({ search: 'a', space_id: '5' });
	});

	it('parses JSON parameters and names a bad one', async () => {
		const good = context({ links: '[{"title":"Docs"}]' });
		expect((await jsonToBody('links', 'links').call(good.ctx, { url: '' })).body).toEqual({
			links: [{ title: 'Docs' }],
		});
		const bad = context({ links: '[{oops' });
		await expect(jsonToBody('links', 'links').call(bad.ctx, { url: '' })).rejects.toThrow(
			"The 'links' parameter isn't valid JSON",
		);
	});
});
