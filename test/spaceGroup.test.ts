import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { parameterToBody } from '../nodes/Fluentcommunity/shared/routing';
import { context, loader, rl } from './helpers';

describe('searchSpaceGroups', () => {
	it('asks for the short list and filters it locally', async () => {
		const { ctx, request } = loader([
			{ groups: [{ id: 4, title: 'Lab Group' }, { id: 5, title: 'Learning' }] },
		]);
		const out = await listSearch.searchSpaceGroups.call(ctx, 'lab');
		expect(out.results).toEqual([{ name: 'Lab Group (#4)', value: '4' }]);
		expect(out.paginationToken).toBeUndefined();
		expect(request.mock.calls[0][1].qs).toMatchObject({ options_only: 1 });
	});
});

describe('searchSpaceIds', () => {
	it('offers spaces by numeric ID', async () => {
		const { ctx } = loader([{ spaces: { data: [{ id: 3, title: 'News', slug: 'news' }], last_page: 1 } }]);
		const out = await listSearch.searchSpaceIds.call(ctx);
		expect(out.results).toEqual([{ name: 'News (#3)', value: '3' }]);
	});
});

describe('Move Space', () => {
	it('sends the space and group IDs in the body', async () => {
		const { ctx } = context({ spaceId: rl('id', '3'), groupId: rl('list', '4') });
		let options = await parameterToBody('spaceId', 'space_id').call(ctx, { url: '' });
		options = await parameterToBody('groupId', 'group_id').call(ctx, options);
		expect(options.body).toEqual({ space_id: '3', group_id: '4' });
	});
});
