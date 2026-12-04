import type { IDataObject, INodePropertyOptions, PreSendAction } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch, loadOptions } from '../nodes/Fluentcommunity/listSearch';
import { postOperations, splitTopicIds } from '../nodes/Fluentcommunity/resources/post';
import { context, loader, rl } from './helpers';

const operation = (value: string) =>
	(postOperations.options as INodePropertyOptions[]).find((option) => option.value === value)!;

const preSend = (value: string) =>
	(operation(value).routing!.send!.preSend as PreSendAction[]) ?? [];

describe('post operations', () => {
	it('Get Many always includes the pinned post', () => {
		expect(operation('getAll').routing!.request).toMatchObject({
			url: '/feeds',
			qs: { disable_sticky: 'yes' },
		});
	});

	it('Create sends the chosen space as its slug', async () => {
		const { ctx } = context({ spaceSlug: rl('url', 'news') });
		const out = await preSend('create')[1].call(ctx, { url: '/feeds', body: { message: 'Hi' } });
		expect(out.body).toEqual({ message: 'Hi', space: 'news' });
	});
});

describe('Update Post follows the documented replace', () => {
	it('sends what the user set and reads nothing first', async () => {
		const { ctx, request } = context({ postId: rl('id', '9') });
		const steps = preSend('update');
		expect(steps).toHaveLength(2);
		let options = { url: '/feeds/{postId}', method: 'POST' as const, body: { message: 'New' } };
		for (const step of steps) options = (await step.call(ctx, options)) as typeof options;
		expect(request).not.toHaveBeenCalled();
		expect(options).toMatchObject({ url: '/feeds/9', body: { message: 'New' } });
	});
});

describe('splitTopicIds', () => {
	it('turns "3, 7" into a list of numbers', async () => {
		const { ctx } = context({});
		const out = await splitTopicIds.call(ctx, { url: '/feeds', body: { topic_ids: '3, 7,, ' } });
		expect(out.body).toEqual({ topic_ids: [3, 7] });
	});

	it('leaves a list alone', async () => {
		const { ctx } = context({});
		const out = await splitTopicIds.call(ctx, { url: '/feeds', body: { topic_ids: [3] } });
		expect(out.body).toEqual({ topic_ids: [3] });
	});
});

describe('post and space pickers', () => {
	it('labels posts by title, or by the start of their text', async () => {
		const { ctx, request } = loader([
			{
				feeds: {
					data: [
						{ id: 1, title: 'Welcome', message: 'Hello' },
						{ id: 2, title: '', message: 'A post **without** a title' },
					],
					has_more: true,
				},
			},
		]);
		const out = await listSearch.searchPosts.call(ctx, 'wel');
		expect(out.results).toEqual([
			{ name: 'Welcome (#1)', value: '1' },
			{ name: 'A post **without** a title (#2)', value: '2' },
		]);
		expect(out.paginationToken).toBe('2');
		expect(request.mock.calls[0][1].qs).toMatchObject({ search: 'wel', disable_sticky: 'yes' });
	});

	it('lists every space by slug, sorted by name', async () => {
		const page = (data: IDataObject[], lastPage: number) => ({
			spaces: { data, last_page: lastPage },
		});
		const { ctx, request } = loader([
			page([{ title: 'Zebra', slug: 'zebra' }], 2),
			page([{ title: 'Apple', slug: 'apple' }], 2),
		]);
		const out = await loadOptions.getSpaces.call(ctx);
		expect(out).toEqual([
			{ name: 'Apple', value: 'apple' },
			{ name: 'Zebra', value: 'zebra' },
		]);
		expect(request).toHaveBeenCalledTimes(2);
	});
});
