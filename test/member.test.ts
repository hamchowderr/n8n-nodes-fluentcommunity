import { NodeOperationError } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { parameterToBody, resolvePathParameters } from '../nodes/Fluentcommunity/shared/routing';
import { context, loader, rl } from './helpers';

describe('member user ID lookup', () => {
	it('resolves {memberUserId} from the username through the profile', async () => {
		const { ctx, request } = context({ username: rl('url', 'nathan') }, [
			{ statusCode: 200, body: { profile: { user_id: 12, username: 'nathan' } } },
		]);
		const out = await resolvePathParameters.call(ctx, {
			url: '/members/{memberUserId}',
			method: 'PATCH',
		});
		expect(out.url).toBe('/members/12');
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/profile/nathan', method: 'GET' });
	});

	it('says which member was not found', async () => {
		const { ctx } = context({ username: rl('username', 'ghost') }, [
			{ statusCode: 200, body: { message: 'Not found' } },
		]);
		await expect(
			resolvePathParameters.call(ctx, { url: '/members/{memberUserId}', method: 'PATCH' }),
		).rejects.toThrow(/Not found/);
	});

	it('rejects a username with a path in it', async () => {
		const { ctx } = context({ username: rl('username', '../admin') });
		await expect(
			resolvePathParameters.call(ctx, { url: '/members/{memberUserId}', method: 'PATCH' }),
		).rejects.toBeInstanceOf(NodeOperationError);
	});
});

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
