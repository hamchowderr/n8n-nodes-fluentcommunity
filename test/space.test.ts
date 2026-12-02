import type { IN8nHttpFullResponse } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { readSpaceAfterUpdate } from '../nodes/Fluentcommunity/resources/space/hooks';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { context, loader, rl } from './helpers';

const ok = (body: unknown): IN8nHttpFullResponse => ({ statusCode: 200, headers: {}, body });

describe('readSpaceAfterUpdate', () => {
	it('reads the space back by its current slug', async () => {
		const { ctx, request } = context({ spaceSlug: rl('list', 'news') }, [
			{ statusCode: 200, body: { space: { id: 3, slug: 'news' } } },
		]);
		const out = await readSpaceAfterUpdate.call(
			ctx,
			[],
			ok({ message: 'Settings have been updated', redirect_url: '' }),
		);
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/spaces/news/by-slug', method: 'GET' });
		expect(out[0].json).toEqual({ id: 3, slug: 'news' });
	});

	it('follows a changed slug from redirect_url', async () => {
		const { ctx, request } = context({ spaceSlug: rl('slug', 'news') }, [
			{ statusCode: 200, body: { space: { id: 3, slug: 'company-news' } } },
		]);
		await readSpaceAfterUpdate.call(
			ctx,
			[],
			ok({ redirect_url: 'https://example.com/portal/space/company-news/home' }),
		);
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/spaces/company-news/by-slug' });
	});
});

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
