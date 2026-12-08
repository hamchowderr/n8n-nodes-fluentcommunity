import type { IDataObject, INode, IPollFunctions } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';
import {
	FluentcommunityTrigger,
	advance,
	isNew,
} from '../nodes/FluentcommunityTrigger/FluentcommunityTrigger.node';

const node: INode = {
	id: 'node-1',
	name: 'FluentCommunity Trigger',
	type: 'n8n-nodes-fluentcommunity.fluentcommunityTrigger',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

const post = (id: number, createdAt: string) => ({ id, created_at: createdAt });

function poller(
	mode: 'manual' | 'trigger',
	staticData: IDataObject,
	pages: IDataObject[][],
	parameters: IDataObject = { event: 'newPost', space: '' },
) {
	const request = vi.fn();
	const wrap: Record<string, (data: IDataObject[]) => IDataObject> = {
		newPost: (data) => ({ feeds: { data, has_more: false } }),
		newMember: (data) => ({ members: { data } }),
		newSpaceMember: (data) => ({ members: { data } }),
	};
	for (const data of pages) {
		request.mockResolvedValueOnce({
			statusCode: 200,
			body: wrap[String(parameters.event)](data),
		});
	}
	const getNodeParameter = (name: string, fallback?: unknown) =>
		name in parameters ? parameters[name] : fallback;
	const partial: Partial<IPollFunctions> = {
		getNode: () => node,
		getMode: () => mode,
		getNodeParameter: getNodeParameter as IPollFunctions['getNodeParameter'],
		getWorkflowStaticData: () => staticData,
		helpers: {
			httpRequestWithAuthentication: request,
			returnJsonArray: (data: IDataObject[]) => data.map((json) => ({ json })),
		} as unknown as IPollFunctions['helpers'],
	};
	return { ctx: partial as IPollFunctions, request };
}

const trigger = new FluentcommunityTrigger();

describe('cursor', () => {
	const cursor = { createdAt: '2026-12-02 10:00:00', ids: ['5'] };

	it('treats later records, and unseen records at the same second, as new', () => {
		expect(isNew(post(6, '2026-12-02 10:00:01'), cursor, 'id')).toBe(true);
		expect(isNew(post(7, '2026-12-02 10:00:00'), cursor, 'id')).toBe(true);
		expect(isNew(post(5, '2026-12-02 10:00:00'), cursor, 'id')).toBe(false);
		expect(isNew(post(9, '2026-12-02 09:59:59'), cursor, 'id')).toBe(false);
	});

	it('moves to the newest second and keeps every ID seen there', () => {
		expect(
			advance(cursor, [post(7, '2026-12-02 10:00:00'), post(8, '2026-12-02 10:00:03')], 'id'),
		).toEqual({ createdAt: '2026-12-02 10:00:03', ids: ['8'] });
		expect(advance(cursor, [post(7, '2026-12-02 10:00:00')], 'id')).toEqual({
			createdAt: '2026-12-02 10:00:00',
			ids: ['5', '7'],
		});
	});
});

describe('FluentCommunity Trigger', () => {
	it('polls and is not usable as a tool', () => {
		expect(trigger.description.usableAsTool).toBeUndefined();
		expect(trigger.description.polling).toBe(true);
	});

	it('only sets the cursor on the first poll', async () => {
		const state: IDataObject = {};
		const { ctx, request } = poller('trigger', state, [[post(50, '2026-12-02 10:00:00')]]);
		expect(await trigger.poll.call(ctx)).toBeNull();
		expect(state['newPost:']).toEqual({ createdAt: '2026-12-02 10:00:00', ids: ['50'] });
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/feeds',
			qs: { order_by_type: 'latest', disable_sticky: 'yes', page: 1, per_page: 50 },
		});
	});

	it('puts every record at the newest second into the first cursor', async () => {
		const state: IDataObject = {};
		const { ctx } = poller('trigger', state, [
			[
				post(8, '2026-12-02 10:00:00'),
				post(7, '2026-12-02 10:00:00'),
				post(6, '2026-12-02 09:00:00'),
			],
		]);
		expect(await trigger.poll.call(ctx)).toBeNull();
		expect(state['newPost:']).toEqual({ createdAt: '2026-12-02 10:00:00', ids: ['8', '7'] });
		const next = poller('trigger', state, [
			[post(8, '2026-12-02 10:00:00'), post(7, '2026-12-02 10:00:00')],
		]);
		expect(await trigger.poll.call(next.ctx)).toBeNull();
	});

	it('remembers an empty community, so the first record counts as new', async () => {
		const state: IDataObject = {};
		await trigger.poll.call(poller('trigger', state, [[]]).ctx);
		expect(state['newPost:']).toEqual({ createdAt: '', ids: [] });
		const { ctx } = poller('trigger', state, [[post(1, '2026-12-02 10:00:00')]]);
		const out = await trigger.poll.call(ctx);
		expect(out?.[0].map((item) => item.json.id)).toEqual([1]);
	});

	it('returns the newest record in a manual test without moving the cursor', async () => {
		const cursor = { createdAt: '2026-12-01 00:00:00', ids: ['1'] };
		const state: IDataObject = { 'newPost:': cursor };
		const { ctx } = poller('manual', state, [[post(50, '2026-12-02 10:00:00')]]);
		const out = await trigger.poll.call(ctx);
		expect(out?.[0]).toHaveLength(1);
		expect(state['newPost:']).toEqual(cursor);
	});

	it('emits only new records, oldest first, and moves the cursor', async () => {
		const state: IDataObject = { 'newPost:': { createdAt: '2026-12-02 10:00:00', ids: ['48'] } };
		const { ctx } = poller('trigger', state, [
			[
				post(51, '2026-12-02 10:05:00'),
				post(49, '2026-12-02 10:00:00'),
				post(48, '2026-12-02 10:00:00'),
				post(40, '2026-12-02 09:00:00'),
			],
		]);
		const out = await trigger.poll.call(ctx);
		expect(out?.[0].map((item) => item.json.id)).toEqual([49, 51]);
		expect(state['newPost:']).toEqual({ createdAt: '2026-12-02 10:05:00', ids: ['51'] });
	});

	it('returns nothing when nothing is new', async () => {
		const state: IDataObject = { 'newPost:': { createdAt: '2026-12-02 10:00:00', ids: ['48'] } };
		const { ctx } = poller('trigger', state, [[post(48, '2026-12-02 10:00:00')]]);
		expect(await trigger.poll.call(ctx)).toBeNull();
	});

	it('pages on while a whole page is new', async () => {
		const state: IDataObject = { 'newPost:': { createdAt: '2026-12-01 00:00:00', ids: [] } };
		const full = Array.from({ length: 50 }, (_, i) => post(200 - i, '2026-12-02 10:00:00'));
		const { ctx, request } = poller('trigger', state, [full, [post(1, '2026-11-01 00:00:00')]]);
		const out = await trigger.poll.call(ctx);
		expect(out?.[0]).toHaveLength(50);
		expect(request).toHaveBeenCalledTimes(2);
	});

	it('watches one space for new posts when one is chosen', async () => {
		const state: IDataObject = {};
		const { ctx, request } = poller('trigger', state, [[]], { event: 'newPost', space: 'news' });
		await trigger.poll.call(ctx);
		expect(request.mock.calls[0][1].qs).toMatchObject({ space: 'news' });
		expect(state).toHaveProperty(['newPost:news']);
	});

	it("reads the space from 'Options' on version 1.1", async () => {
		const state: IDataObject = {};
		const { ctx, request } = poller('trigger', state, [[]], {
			event: 'newPost',
			space: 'old',
			'options.space': 'news',
		});
		const v11 = { ...ctx, getNode: () => ({ ...node, typeVersion: 1.1 }) } as IPollFunctions;
		await trigger.poll.call(v11);
		expect(request.mock.calls[0][1].qs).toMatchObject({ space: 'news' });
		expect(state).toHaveProperty(['newPost:news']);
	});

	it('keeps the space filter in Options and no notice on version 1.1', () => {
		const props = trigger.description.properties;
		expect(props.find((p) => p.type === 'notice')).toBeUndefined();
		const options = props.find((p) => p.name === 'options');
		expect(options?.options?.map((o) => o.name)).toEqual(['space']);
		expect(trigger.description.version).toEqual([1, 1.1]);
	});

	it('New Member identifies members by user ID, newest profile first', async () => {
		const state: IDataObject = {};
		const { ctx, request } = poller(
			'trigger',
			state,
			[[{ user_id: 12, created_at: '2026-12-02 10:00:00' }]],
			{ event: 'newMember' },
		);
		await trigger.poll.call(ctx);
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/members',
			qs: { sort_by: 'created_at', sort_dir: 'DESC' },
		});
		expect(state['newMember:']).toEqual({ createdAt: '2026-12-02 10:00:00', ids: ['12'] });
	});

	it('New Space Member reads the chosen space, newest join first', async () => {
		const state: IDataObject = {};
		const { ctx, request } = poller('trigger', state, [[]], {
			event: 'newSpaceMember',
			spaceSlug: 'news',
		});
		await trigger.poll.call(ctx);
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/spaces/news/members',
			qs: { sort_by: 'created_at', sort_dir: 'DESC' },
		});
	});

	it('rejects a space slug with a path in it', async () => {
		const { ctx } = poller('trigger', {}, [], { event: 'newSpaceMember', spaceSlug: '../x' });
		await expect(trigger.poll.call(ctx)).rejects.toThrow(/isn't a valid space/);
	});
});
