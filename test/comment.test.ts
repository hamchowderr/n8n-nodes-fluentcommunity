import type { ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { commentFields, commentOperations } from '../nodes/Fluentcommunity/resources/comment';
import { resolvePathParameters } from '../nodes/Fluentcommunity/shared/routing';
import { context, loader, rl } from './helpers';

const operation = (value: string) =>
	(commentOperations.options as INodePropertyOptions[]).find((option) => option.value === value)!;

/** A list-search context whose node has the given Post chosen. */
function withPost(bodies: unknown[], postId: string) {
	const { ctx, request } = loader(bodies);
	const getCurrentNodeParameter = () => postId;
	return {
		ctx: Object.assign(ctx, { getCurrentNodeParameter }) as ILoadOptionsFunctions,
		request,
	};
}

describe('comment operations', () => {
	it('addresses a comment under its post', async () => {
		const { ctx } = context({ postId: rl('list', '9'), commentId: rl('id', '512') });
		const url = String(operation('update').routing!.request!.url);
		const out = await resolvePathParameters.call(ctx, { url, method: 'POST' });
		expect(out.url).toBe('/feeds/9/comments/512');
	});

	it('Get Many trims the unpaginated list with Limit, without sending per_page', () => {
		const limit = commentFields.find((field) => field.name === 'limit')!;
		expect(limit.routing?.send).toBeUndefined();
		expect(limit.routing?.output).toEqual({ maxResults: '={{ $value }}' });
		const returnAll = commentFields.find((field) => field.name === 'returnAll')!;
		expect(returnAll.routing).toBeUndefined();
	});
});

describe('searchComments', () => {
	const body = {
		comments: [
			{ id: 1, message: 'Great **post**', xprofile: { display_name: 'Nathan' } },
			{ id: 2, message: 'Agreed', xprofile: { display_name: 'Ada' } },
		],
	};

	it("lists the chosen post's comments with author and text", async () => {
		const { ctx, request } = withPost([body], '9');
		const out = await listSearch.searchComments.call(ctx);
		expect(out.results).toEqual([
			{ name: 'Nathan: Great **post** (#1)', value: '1' },
			{ name: 'Ada: Agreed (#2)', value: '2' },
		]);
		expect(request.mock.calls[0][1]).toMatchObject({ url: '/feeds/9/comments' });
	});

	it('filters locally', async () => {
		const { ctx } = withPost([body], '9');
		const out = await listSearch.searchComments.call(ctx, 'ada');
		expect(out.results).toEqual([{ name: 'Ada: Agreed (#2)', value: '2' }]);
	});

	it('asks nothing until a post is chosen', async () => {
		const { ctx, request } = withPost([], '');
		expect((await listSearch.searchComments.call(ctx)).results).toEqual([]);
		expect(request).not.toHaveBeenCalled();
	});
});
