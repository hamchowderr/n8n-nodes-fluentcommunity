import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';
import { Fluentcommunity } from '../nodes/Fluentcommunity/Fluentcommunity.node';
import {
	FROM_V1_1,
	V1_ONLY,
	flattenSearchGroups,
	paginateCardRows,
	paginateSearch,
	versionedCollection,
} from '../nodes/Fluentcommunity/shared/routing';

const requestData = {
	options: { qs: { q: 'lab' } },
} as unknown as DeclarativeRestApiSettings.ResultOptions;

/** A pagination context whose makeRoutingRequest answers with each page in order. */
function pager(parameters: IDataObject, pages: IDataObject[]) {
	const makeRoutingRequest = vi.fn();
	for (const json of pages) makeRoutingRequest.mockResolvedValueOnce([{ json }]);
	const partial: Partial<IExecutePaginationFunctions> = {
		getNodeParameter: ((name: string, fallback?: unknown) =>
			name in parameters ? parameters[name] : fallback) as IExecutePaginationFunctions['getNodeParameter'],
		makeRoutingRequest,
	};
	return { ctx: partial as IExecutePaginationFunctions, makeRoutingRequest };
}

const qsOf = (call: unknown[]) =>
	(call[0] as DeclarativeRestApiSettings.ResultOptions).options.qs as IDataObject;

describe('versionedCollection', () => {
	it('keeps the old parameter on version 1 and moves it into a collection from 1.1', () => {
		const show = { resource: ['post'], operation: ['getChanges'] };
		const field: INodeProperties = {
			displayName: 'Scope',
			name: 'context',
			type: 'string',
			default: 'global',
			required: true,
			displayOptions: { show },
			routing: { send: { type: 'query', property: 'context' } },
		};
		const [old, collection] = versionedCollection(
			show,
			{ displayName: 'Options', name: 'options', placeholder: 'Add Option' },
			[field],
		);
		expect(old.displayOptions?.show).toEqual({ ...show, ...V1_ONLY });
		expect(collection.type).toBe('collection');
		expect(collection.displayOptions?.show).toEqual({ ...show, ...FROM_V1_1 });
		const [option] = collection.options as INodeProperties[];
		expect(option.displayOptions).toBeUndefined();
		expect(option.required).toBeUndefined();
		expect(option.routing).toEqual(field.routing);
	});
});

describe('search pagination', () => {
	it('flattens grouped results, nested course groups included', () => {
		const results: INodeExecutionData[] = [];
		const more = flattenSearchGroups(
			{
				posts: { items: [{ id: 1 }], has_more: true },
				courses: { courses: { items: [{ id: 7 }], has_more: false }, lessons: { items: [] } },
			},
			results,
		);
		expect(more).toBe(true);
		expect(results.map((r) => r.json)).toEqual([
			{ result_type: 'posts', id: 1 },
			{ result_type: 'courses', id: 7 },
		]);
	});

	it('pages until no group has more when Return All is on', async () => {
		const { ctx, makeRoutingRequest } = pager({ returnAll: true }, [
			{ posts: { items: [{ id: 1 }, { id: 2 }], has_more: true } },
			{ posts: { items: [{ id: 3 }], has_more: false } },
		]);
		const out = await paginateSearch.call(ctx, requestData);
		expect(out).toHaveLength(3);
		expect(qsOf(makeRoutingRequest.mock.calls[0])).toEqual({ q: 'lab', page: 1, per_type: 20 });
		expect(qsOf(makeRoutingRequest.mock.calls[1])).toMatchObject({ page: 2 });
	});

	it('stops at Limit and asks for no more than it needs', async () => {
		const { ctx, makeRoutingRequest } = pager({ returnAll: false, limit: 2 }, [
			{ posts: { items: [{ id: 1 }, { id: 2 }], has_more: true }, spaces: { items: [{ id: 9 }] } },
		]);
		const out = await paginateSearch.call(ctx, requestData);
		expect(out.map((r) => r.json.id)).toEqual([1, 2]);
		expect(makeRoutingRequest).toHaveBeenCalledTimes(1);
		expect(qsOf(makeRoutingRequest.mock.calls[0])).toMatchObject({ per_type: 2 });
	});

	it('handles an empty result (PHP sends [] for no groups)', async () => {
		const makeRoutingRequest = vi.fn().mockResolvedValueOnce([]);
		const ctx = {
			getNodeParameter: () => true,
			makeRoutingRequest,
		} as unknown as IExecutePaginationFunctions;
		expect(await paginateSearch.call(ctx, requestData)).toEqual([]);
	});
});

describe('card row pagination', () => {
	const table = (rows: number[], page: number, total: number, perPage = 100) => ({
		card: 'x.table',
		type: 'table',
		data: { columns: [], rows: rows.map((id) => ({ id })), page, per_page: perPage, total },
	});

	it('merges every page of a table card into one card', async () => {
		const full = Array.from({ length: 100 }, (_, i) => i);
		const { ctx, makeRoutingRequest } = pager({ returnAll: true }, [
			table(full, 1, 130),
			table([100, 101], 2, 130),
		]);
		const out = await paginateCardRows.call(ctx, requestData);
		expect(out).toHaveLength(1);
		const data = out[0].json.data as IDataObject;
		expect((data.rows as IDataObject[]).length).toBe(102);
		expect(data).not.toHaveProperty('page');
		expect(data.total).toBe(130);
		expect(makeRoutingRequest).toHaveBeenCalledTimes(2);
		expect(qsOf(makeRoutingRequest.mock.calls[1])).toMatchObject({ page: 2, per_page: 100 });
	});

	it('trims to Limit', async () => {
		const { ctx, makeRoutingRequest } = pager({ returnAll: false, limit: 2 }, [
			table([1, 2], 1, 10, 2),
		]);
		const out = await paginateCardRows.call(ctx, requestData);
		expect((out[0].json.data as IDataObject).rows).toEqual([{ id: 1 }, { id: 2 }]);
		expect(qsOf(makeRoutingRequest.mock.calls[0])).toMatchObject({ per_page: 2 });
	});

	it('stops when a card ignores the pager (fixed-size ranked tables)', async () => {
		const { ctx, makeRoutingRequest } = pager({ returnAll: true }, [table([1, 2, 3], 1, 3, 5)]);
		await paginateCardRows.call(ctx, requestData);
		expect(makeRoutingRequest).toHaveBeenCalledTimes(1);
	});

	it('returns cards without rows as they are', async () => {
		const card = { card: 'x.kpi', type: 'kpi', data: { items: [] } };
		const { ctx } = pager({ returnAll: true }, [card]);
		expect(await paginateCardRows.call(ctx, requestData)).toEqual([{ json: card }]);
	});
});

describe('node version 1.1 (n8n review)', () => {
	const node = new Fluentcommunity();
	const props = node.description.properties;
	const versionsOf = (prop: INodeProperties) => prop.displayOptions?.show?.['@version'];

	it('is a light-versioned node defaulting to 1.1', () => {
		expect(node.description.version).toEqual([1, 1.1]);
		expect(node.description.defaultVersion).toBe(1.1);
	});

	// Every optional top-level parameter n8n flagged, by resource and name
	const flagged: Array<[string, string]> = [
		['community', 'viewOnly'],
		['course', 'search'],
		['courseStudent', 'search'],
		['spaceMember', 'search'],
		['insight', 'fresh'],
		['media', 'title'],
		['media', 'posterSrc'],
		['migration', 'groupMenus'],
		['migration', 'resetMigration'],
		['migration', 'deleteCurrentData'],
		['notification', 'notificationType'],
		['post', 'context'],
		['post', 'since'],
		['spaceGroup', 'description'],
		// Same pattern found elsewhere in the node
		['courseLesson', 'message'],
		['member', 'spacePrefs'],
		['migration', 'afterUserId'],
		['setting', 'target'],
		['space', 'productSearch'],
	];

	it.each(flagged)('%s › %s is top level on version 1 only', (resource, name) => {
		const matches = props.filter(
			(p) =>
				p.name === name &&
				p.type !== 'collection' &&
				(p.displayOptions?.show?.resource as string[] | undefined)?.includes(resource) &&
				// Post Get Changes keeps its required 'Since'
				!(p.required && name === 'since'),
		);
		expect(matches.length).toBeGreaterThan(0);
		for (const match of matches) expect(versionsOf(match)).toEqual(V1_ONLY['@version']);
	});

	it.each([
		['community', 'search'],
		['insight', 'getCard'],
	])('%s › %s has Return All and Limit from 1.1, and no Page', (resource, operation) => {
		const shown = props.filter((p) => {
			const show = p.displayOptions?.show;
			return (
				(show?.resource as string[] | undefined)?.includes(resource) &&
				(show?.operation as string[] | undefined)?.includes(operation) &&
				versionsOf(p) !== undefined &&
				JSON.stringify(versionsOf(p)) === JSON.stringify(FROM_V1_1['@version'])
			);
		});
		const names = shown.map((p) => p.name);
		expect(names).toContain('returnAll');
		expect(names).toContain('limit');
		const options = shown.find((p) => p.name === 'options');
		const optionNames = (options?.options as INodeProperties[]).map((o) => o.name);
		expect(optionNames).not.toContain('page');
		expect(optionNames).not.toContain('perPage');
		expect(optionNames).not.toContain('perType');
	});
});
