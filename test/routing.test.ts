import type {
	DeclarativeRestApiSettings,
	IExecutePaginationFunctions,
	IDataObject,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';
import {
	addToBody,
	checkResponse,
	getManyFields,
	keepCurrentValues,
	markDeleted,
	outputFields,
	paginateAll,
	resolvePathParameters,
	simplify,
	unwrap,
} from '../nodes/Fluentcommunity/shared/routing';
import { context, rl } from './helpers';

const items = (json: IDataObject): INodeExecutionData[] => [{ json }];
const ok = (body: unknown): IN8nHttpFullResponse => ({ statusCode: 200, headers: {}, body });

describe('resolvePathParameters', () => {
	it('fills tokens from locators and plain parameters', async () => {
		const { ctx } = context({ postId: rl('id', '7'), commentId: 3 });
		const out = await resolvePathParameters.call(ctx, {
			url: '/feeds/{postId}/comments/{commentId}',
			method: 'POST',
		});
		expect(out.url).toBe('/feeds/7/comments/3');
	});

	it('encodes slugs', async () => {
		const { ctx } = context({ spaceSlug: rl('slug', 'my space') });
		const out = await resolvePathParameters.call(ctx, { url: '/spaces/{spaceSlug}/by-slug' });
		expect(out.url).toBe('/spaces/my%20space/by-slug');
	});

	it('leaves a URL without tokens alone', async () => {
		const { ctx } = context({});
		const options: IHttpRequestOptions = { url: '/feeds' };
		expect(await resolvePathParameters.call(ctx, options)).toBe(options);
	});

	it('rejects a path-traversal ID', async () => {
		const { ctx } = context({ postId: rl('id', '../x') });
		await expect(
			resolvePathParameters.call(ctx, { url: '/feeds/{postId}/by-id', method: 'GET' }),
		).rejects.toBeInstanceOf(NodeOperationError);
	});
});

describe('postReceive helpers', () => {
	it('checkResponse maps a Pro 404', async () => {
		const { ctx } = context({});
		const check = checkResponse({ pro: true, rootProperty: 'reports.data' });
		await expect(
			check.call(ctx, [], { statusCode: 404, headers: {}, body: { code: 'rest_no_route' } }),
		).rejects.toThrow(/FluentCommunity Pro/);
	});

	it('checkResponse catches a failure inside a 200', async () => {
		const { ctx } = context({});
		const check = checkResponse({ rootProperty: 'feed' });
		await expect(check.call(ctx, [], ok({ message: 'Post not found' }))).rejects.toBeInstanceOf(
			NodeApiError,
		);
	});

	it('unwrap returns one item per record', async () => {
		const { ctx } = context({});
		const out = await unwrap('spaces.data').call(
			ctx,
			items({ spaces: { data: [{ id: 1 }, { id: 2 }] } }),
			ok({}),
		);
		expect(out).toHaveLength(2);
	});

	it('simplify follows the Output parameter', async () => {
		const input = items({ id: 1, title: 'Hello', noise: true, extra: 2 });
		const run = async (params: IDataObject) =>
			(await simplify(['id', 'title']).call(context(params).ctx, input, ok({})))[0].json;
		expect(await run({ output: 'simplified' })).toEqual({ id: 1, title: 'Hello' });
		expect(await run({})).toEqual({ id: 1, title: 'Hello' });
		expect(await run({ output: 'raw' })).toHaveProperty('noise');
		expect(await run({ output: 'selected', fields: ['extra'] })).toEqual({ id: 1, extra: 2 });
	});

	it('outputFields offers every field but the ID, sorted, with readable names', () => {
		const [output, fields] = outputFields({ resource: ['post'] }, 'id', [
			'user_id',
			'id',
			'comments_count',
			'lessonsCount',
		]);
		expect(output.name).toBe('output');
		expect(output.default).toBe('simplified');
		expect(fields.displayOptions?.show).toEqual({ resource: ['post'], output: ['selected'] });
		expect(fields.options).toEqual([
			{ name: 'Comments Count', value: 'comments_count' },
			{ name: 'Lessons Count', value: 'lessonsCount' },
			{ name: 'User ID', value: 'user_id' },
		]);
	});

	it('markDeleted returns deleted: true', async () => {
		const { ctx } = context({});
		expect((await markDeleted.call(ctx, [], ok({})))[0].json).toEqual({ deleted: true });
	});
});

describe('preSend helpers', () => {
	it('addToBody merges fixed values', async () => {
		const { ctx } = context({});
		const out = await addToBody({ role: 'member' }).call(ctx, { url: '/x', body: { a: 1 } });
		expect(out.body).toEqual({ a: 1, role: 'member' });
	});

	it('keepCurrentValues reads missing fields, with the query given', async () => {
		const { ctx, request } = context({ postId: rl('id', '4') }, [
			{ statusCode: 200, body: { feed: { id: 4, message: 'Old text', title: 'Old title' } } },
		]);
		const out = await keepCurrentValues(
			'/feeds/{postId}/by-id',
			'feed',
			'',
			{ message: 'message', title: 'title' },
			{ context: 'edit' },
		).call(ctx, { url: '/feeds/4', body: { title: 'New title' } });
		expect(out.body).toEqual({ title: 'New title', message: 'Old text' });
		expect(request).toHaveBeenCalledOnce();
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/feeds/4/by-id',
			qs: { context: 'edit' },
		});
	});

	it('keepCurrentValues maps a body key to a different record key', async () => {
		const { ctx } = context({ commentId: 9 }, [
			{ statusCode: 200, body: { comment: { id: 9, message: 'Hi' } } },
		]);
		const out = await keepCurrentValues('/comments/{commentId}', 'comment', '', {
			comment: 'message',
		}).call(ctx, { url: '/feeds/1/comments/9', body: {} });
		expect(out.body).toEqual({ comment: 'Hi' });
	});

	it('keepCurrentValues does nothing when every field is set', async () => {
		const { ctx, request } = context({ postId: rl('id', '4') });
		const options: IHttpRequestOptions = { url: '/feeds/4', body: { message: 'x', title: 'y' } };
		expect(
			await keepCurrentValues('/feeds/{postId}/by-id', 'feed', '', {
				message: 'message',
				title: 'title',
			}).call(ctx, options),
		).toBe(options);
		expect(request).not.toHaveBeenCalled();
	});
});

describe('getManyFields', () => {
	it('pages and sends per_page by default', () => {
		const [returnAll, limit] = getManyFields({ resource: ['post'], operation: ['getAll'] });
		expect(returnAll.routing?.operations?.pagination).toBe(paginateAll);
		expect(limit.routing?.send).toEqual({ type: 'query', property: 'per_page' });
	});

	it('only trims the output for an unpaginated list', () => {
		const [returnAll, limit] = getManyFields(
			{ resource: ['comment'], operation: ['getAll'] },
			{ paginated: false },
		);
		expect(returnAll.routing).toBeUndefined();
		expect(limit.routing?.send).toBeUndefined();
		expect(limit.routing?.output).toEqual({ maxResults: '={{ $value }}' });
	});
});

describe('paginateAll', () => {
	it('reads every page once and stops on a short page', async () => {
		const pageSizes = [100, 100, 7];
		const makeRoutingRequest = vi.fn(async (request: DeclarativeRestApiSettings.ResultOptions) => {
			const page = Number((request.options.qs as IDataObject).page);
			return Array.from({ length: pageSizes[page - 1] ?? 0 }, (_, i) => ({
				json: { id: (page - 1) * 100 + i + 1 },
			}));
		});
		const partial: Partial<IExecutePaginationFunctions> = {
			makeRoutingRequest:
				makeRoutingRequest as unknown as IExecutePaginationFunctions['makeRoutingRequest'],
		};
		const out = await paginateAll.call(
			partial as IExecutePaginationFunctions,
			{
				options: { url: '/members', qs: { search: 'x' } },
				paginate: true,
				maxResults: '',
			} as unknown as DeclarativeRestApiSettings.ResultOptions,
		);
		expect(out).toHaveLength(207);
		expect(new Set(out.map((item) => item.json.id)).size).toBe(207);
		expect(makeRoutingRequest).toHaveBeenCalledTimes(3);
		expect(makeRoutingRequest.mock.calls[2][0].options.qs).toEqual({
			search: 'x',
			page: 3,
			per_page: 100,
		});
	});
});
