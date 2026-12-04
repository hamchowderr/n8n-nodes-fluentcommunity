import type { IN8nHttpFullResponse } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { context, loader, rl } from './helpers';

const ok = (body: unknown): IN8nHttpFullResponse => ({ statusCode: 200, headers: {}, body });

describe('searchSpaces', () => {
	it('filters locally (the endpoint has no search) and pages on', async () => {
		const { ctx, request } = loader([
			{
				spaces: {
					data: [
						{ id: 1, title: 'Product News', slug: 'news' },
						{ id: 2, title: 'Off Topic', slug: 'off-topic' },
					],
					last_page: 2,
				},
			},
		]);
		const out = await listSearch.searchSpaces.call(ctx, 'news');
		expect(out.results).toEqual([{ name: 'Product News (news)', value: 'news' }]);
		expect(out.paginationToken).toBe('2');
		expect(request.mock.calls[0][1].qs).toEqual({ page: 1, per_page: 50 });
	});
});
