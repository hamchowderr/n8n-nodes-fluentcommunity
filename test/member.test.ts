import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { parameterToBody } from '../nodes/Fluentcommunity/shared/routing';
import { context, loader, rl } from './helpers';

describe('parameterToBody', () => {
	it('sends the chosen user as user_id', async () => {
		const { ctx } = context({ userId: rl('id', '42') });
		const out = await parameterToBody('userId', 'user_id').call(ctx, {
			url: '/spaces/news/members',
			body: { role: 'moderator' },
		});
		expect(out.body).toEqual({ role: 'moderator', user_id: '42' });
	});
});

describe('member searches', () => {
	const page = {
		members: {
			data: [{ user_id: 12, username: 'nathan', display_name: 'Nathan Smith' }],
			last_page: 1,
		},
	};

	it('Member picker returns usernames', async () => {
		const { ctx, request } = loader([page]);
		const out = await listSearch.searchMembers.call(ctx, 'nat');
		expect(out.results).toEqual([{ name: 'Nathan Smith (@nathan)', value: 'nathan' }]);
		expect(out.paginationToken).toBeUndefined();
		expect(request.mock.calls[0][1].qs).toMatchObject({ search: 'nat' });
	});

	it('User picker returns WordPress user IDs', async () => {
		const { ctx } = loader([page]);
		const out = await listSearch.searchUsers.call(ctx);
		expect(out.results).toEqual([{ name: 'Nathan Smith (@nathan)', value: '12' }]);
	});
});

describe('Update Member and Update Space follow the API', () => {
	it('Update Member patches the chosen WordPress user ID', async () => {
		const { memberOperations } = await import('../nodes/Fluentcommunity/resources/member');
		const update = (memberOperations.options as INodePropertyOptions[]).find(
			(o) => o.value === 'update',
		)!;
		expect(update.routing!.request).toMatchObject({ method: 'PATCH', url: '/members/{userId}' });
	});

	it('Update Space returns the API reply without reading the space again', async () => {
		const { spaceOperations } = await import('../nodes/Fluentcommunity/resources/space');
		const update = (spaceOperations.options as INodePropertyOptions[]).find(
			(o) => o.value === 'update',
		)!;
		expect(update.routing!.output!.postReceive).toHaveLength(1);
	});
});
