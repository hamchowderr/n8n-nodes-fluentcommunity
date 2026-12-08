import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	IExecuteSingleFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	IDisplayOptions,
	INodeProperties,
	JsonObject,
	INodePropertyOptions,
	PostReceiveAction,
	PreSendAction,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { pathSegment } from './connection';
import { failureInSuccess, fluentApiError } from './errors';
import { pathResolvers } from './resolvers';
import { getPath } from './transport';

/**
 * Declarative routing helpers. Every operation's routing is built with
 * `operationRouting()`, so every request gets the same path handling,
 * error mapping and response unwrapping. Template: copy as-is to other
 * Fluent plugin packages; plugin-specific path lookups live in `resolvers.ts`.
 */

export const PAGE_SIZE = 100;

export interface OperationSpec {
	method: IHttpRequestMethods;
	/** Endpoint path with `{parameterName}` tokens, e.g. `/feeds/{postId}/comments`. */
	path: string;
	/** The route comes from the Pro add-on. */
	pro?: boolean;
	/** Where the record (or list of records) sits in the response, e.g. `feed` or `feeds.data`. */
	rootProperty?: string;
	/** Replace the response with `{ deleted: true }`. */
	deleted?: boolean;
	/** Fields kept when the 'Simplify' parameter is on. */
	simplifyFields?: string[];
	/** Fixed query parameters sent with every request of the operation. */
	qs?: IDataObject;
	/** Extra preSend steps, run after path parameters are resolved. */
	preSend?: PreSendAction[];
	/** Extra postReceive steps, run after unwrapping and simplifying. */
	postReceive?: PostReceiveAction[];
}

function itemIndexOf(context: IExecuteSingleFunctions): number {
	try {
		return context.getItemIndex();
	} catch {
		return 0;
	}
}

interface ResourceLocatorValue {
	__rl?: boolean;
	mode?: string;
	value?: unknown;
}

/**
 * Resolves one ID parameter to a path segment. Tokens with an entry in
 * `pathResolvers` (for example a member's user ID looked up from a username)
 * are resolved there; every other token is read from the parameter of the
 * same name, resource locators included.
 */
export async function resolveIdParameter(
	this: IExecuteSingleFunctions,
	name: string,
): Promise<string> {
	const resolver = pathResolvers[name];
	if (resolver) return toSegment(this, name, await resolver.call(this));
	const raw = this.getNodeParameter(name, undefined, { extractValue: false }) as
		| ResourceLocatorValue
		| string
		| number
		| undefined;
	const isLocator = typeof raw === 'object' && raw !== null;
	const value: unknown = isLocator
		? this.getNodeParameter(name, undefined, { extractValue: true })
		: raw;
	return toSegment(this, name, value);
}

function toSegment(context: IExecuteSingleFunctions, name: string, value: unknown): string {
	try {
		return pathSegment(value);
	} catch {
		throw new NodeOperationError(context.getNode(), `'${String(value ?? '')}' isn't a valid ID`, {
			description: `Choose a record from the list or enter its ID in the '${name}' parameter.`,
			itemIndex: itemIndexOf(context),
		});
	}
}

/** Replaces `{parameterName}` tokens in `template` with resolved path segments. */
export async function resolvePath(
	this: IExecuteSingleFunctions,
	template: string,
): Promise<{ url: string; qs: IDataObject }> {
	const tokens = Array.from(template.matchAll(/\{(\w+)\}/g)).map((match) => match[1]);
	let url = template;
	for (const name of tokens) {
		url = url.replace(`{${name}}`, await resolveIdParameter.call(this, name));
	}
	return { url, qs: {} };
}

/** preSend: resolves the `{parameterName}` tokens in the request URL. */
export const resolvePathParameters: PreSendAction = async function (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const template = String(requestOptions.url ?? '');
	if (!/\{\w+\}/.test(template)) return requestOptions;
	const { url, qs } = await resolvePath.call(this, template);
	return { ...requestOptions, url, qs: { ...((requestOptions.qs as IDataObject) ?? {}), ...qs } };
};

/** postReceive factory: maps any non-2xx response, or a failure inside a 200, to a clear error. */
export function checkResponse(
	spec: Pick<OperationSpec, 'pro' | 'rootProperty'>,
): PostReceiveAction {
	const expectKey = spec.rootProperty ? spec.rootProperty.split('.')[0] : undefined;
	return async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
		response: IN8nHttpFullResponse,
	): Promise<INodeExecutionData[]> {
		const itemIndex = itemIndexOf(this);
		if (response.statusCode >= 300) {
			throw fluentApiError(this.getNode(), response.statusCode, response.body, {
				pro: spec.pro,
				itemIndex,
			});
		}
		const failure = failureInSuccess(response.body, expectKey);
		if (failure) {
			throw new NodeApiError(this.getNode(), (response.body ?? {}) as JsonObject, {
				message: `${failure} [item ${itemIndex}]`,
				description: 'Check the node parameters and run the node again.',
				itemIndex,
			});
		}
		return items;
	};
}

/** postReceive factory: returns the record, or one item per record, found at `path`. */
export function unwrap(path: string): PostReceiveAction {
	return async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
	): Promise<INodeExecutionData[]> {
		const value = getPath(items[0]?.json, path);
		if (Array.isArray(value)) return value.map((json) => ({ json: json as IDataObject }));
		if (value && typeof value === 'object') return [{ json: value as IDataObject }];
		return [];
	};
}

/**
 * postReceive factory for the 'Output' parameter. `fields` is the simplified
 * set; its first entry is the record's ID, which 'Selected Fields' always keeps.
 */
export function simplify(fields: string[]): PostReceiveAction {
	return async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
	): Promise<INodeExecutionData[]> {
		const output = this.getNodeParameter('output', 'simplified') as string;
		if (output === 'raw') return items;
		const keep =
			output === 'selected'
				? [fields[0], ...(this.getNodeParameter('fields', []) as string[])]
				: fields;
		return items.map((item) => {
			const json: IDataObject = {};
			for (const field of keep) {
				if (item.json[field] !== undefined) json[field] = item.json[field];
			}
			return { ...item, json };
		});
	};
}

/** postReceive: replaces the response with `{ deleted: true }` (n8n UX guidelines). */
export const markDeleted: PostReceiveAction = async function (): Promise<INodeExecutionData[]> {
	return [{ json: { deleted: true } }];
};

/**
 * Pagination for 'Return All': requests `page` 1, 2, … with `per_page` in the
 * query string until a page comes back short.
 */
export async function paginateAll(
	this: IExecutePaginationFunctions,
	requestData: DeclarativeRestApiSettings.ResultOptions,
): Promise<INodeExecutionData[]> {
	const results: INodeExecutionData[] = [];
	for (let page = 1; page <= 10_000; page++) {
		const pageItems = await this.makeRoutingRequest({
			...requestData,
			options: {
				...requestData.options,
				qs: { ...(requestData.options.qs ?? {}), page, per_page: PAGE_SIZE },
			},
		});
		results.push(...pageItems);
		if (pageItems.length < PAGE_SIZE) break;
	}
	return results;
}

/** Builds the `routing` for one operation option. */
export function operationRouting(spec: OperationSpec): INodePropertyOptions['routing'] {
	const postReceive: PostReceiveAction[] = [checkResponse(spec)];
	if (spec.deleted) {
		postReceive.push(markDeleted);
	} else if (spec.rootProperty) {
		postReceive.push(unwrap(spec.rootProperty));
	}
	if (spec.simplifyFields) postReceive.push(simplify(spec.simplifyFields));
	postReceive.push(...(spec.postReceive ?? []));

	return {
		request: { method: spec.method, url: spec.path, ...(spec.qs ? { qs: spec.qs } : {}) },
		send: { preSend: [resolvePathParameters, ...(spec.preSend ?? [])] },
		output: { postReceive },
	};
}

/**
 * 'Return All' + 'Limit' for a Get Many operation. Pass `paginated: false`
 * for endpoints that return the whole list in one response (post comments):
 * Limit then only trims the output.
 */
export function getManyFields(
	show: NonNullable<IDisplayOptions['show']>,
	{ paginated = true }: { paginated?: boolean } = {},
): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			displayOptions: { show },
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			...(paginated
				? {
						routing: {
							send: { paginate: '={{ $value }}' },
							operations: { pagination: paginateAll },
						},
					}
				: {}),
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			displayOptions: { show: { ...show, returnAll: [false] } },
			typeOptions: { minValue: 1 },
			default: 50,
			description: 'Max number of results to return',
			routing: {
				...(paginated ? { send: { type: 'query' as const, property: 'per_page' } } : {}),
				output: { maxResults: '={{ $value }}' },
			},
		},
	];
}

/** Turns an API key such as `comments_count` into a label such as "Comments Count". */
function fieldLabel(key: string): string {
	return key
		.replace(/([a-z])([A-Z])/g, '$1_$2')
		.split('_')
		.map((word) => (word === 'id' ? 'ID' : word.charAt(0).toUpperCase() + word.slice(1)))
		.join(' ');
}

/**
 * The 'Output' parameter (n8n UX guidelines for AI tool nodes): Simplified,
 * Raw, or Selected Fields, plus the field picker for Selected Fields.
 * `allFields` is every top-level field the API returns for the record.
 */
export function outputFields(
	show: NonNullable<IDisplayOptions['show']>,
	idField: string,
	allFields: string[],
): INodeProperties[] {
	return [
		{
			displayName: 'Output',
			name: 'output',
			type: 'options',
			description:
				"How much of each record to return. With an AI agent, 'Selected Fields' keeps its context small.",
			displayOptions: { show },
			default: 'simplified',
			options: [
				{
					name: 'Raw',
					value: 'raw',
					description: 'Return every field FluentCommunity sends',
				},
				{
					name: 'Selected Fields',
					value: 'selected',
					description: 'Return only the fields you choose, plus the ID',
				},
				{
					name: 'Simplified',
					value: 'simplified',
					description: 'Return the 10 or fewer most useful fields',
				},
			],
		},
		{
			displayName: 'Fields',
			name: 'fields',
			type: 'multiOptions',
			displayOptions: { show: { ...show, output: ['selected'] } },
			default: [],
			description: `Fields to return. '${fieldLabel(idField)}' is always included.`,
			options: allFields
				.filter((field) => field !== idField)
				.map((field) => ({ name: fieldLabel(field), value: field }))
				.sort((a, b) => a.name.localeCompare(b.name)),
		},
	];
}

/** preSend factory: merges fixed values into the request body. */
export function addToBody(values: IDataObject): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		return {
			...requestOptions,
			body: { ...((requestOptions.body as IDataObject) ?? {}), ...values },
		};
	};
}

/**
 * preSend factory: puts a parameter's value (a resource locator's extracted
 * value, or a plain value) into the request body under `property`. Used where
 * the API takes an ID in the body rather than the path.
 */
export function parameterToBody(name: string, property: string): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const value = decodeURIComponent(await resolveIdParameter.call(this, name));
		const body = { ...((requestOptions.body as IDataObject) ?? {}) };
		// A dotted property ('lesson.parent_id') goes into a nested object, like routing.send does
		const [parent, child] = property.split('.');
		if (child) {
			body[parent] = { ...((body[parent] as IDataObject) ?? {}), [child]: value };
		} else {
			body[property] = value;
		}
		return { ...requestOptions, body };
	};
}

/**
 * preSend factory: turns a comma-separated text parameter, e.g. "12, 15",
 * into a list in the request body under `property`. Numbers by default;
 * pass `numeric: false` to keep the entries as text (slugs).
 */
export function idListToBody(name: string, property: string, numeric = true): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const raw = this.getNodeParameter(name, '') as string | number | Array<string | number>;
		const entries = (Array.isArray(raw) ? raw : String(raw).split(','))
			.map((entry) => String(entry).trim())
			.filter((entry) => entry !== '');
		return {
			...requestOptions,
			body: {
				...((requestOptions.body as IDataObject) ?? {}),
				[property]: numeric ? entries.map(Number) : entries,
			},
		};
	};
}

/**
 * preSend factory: parses a JSON parameter (text or already an object) and
 * puts it in the request body under `property`.
 */
export function jsonToBody(name: string, property: string): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const raw = this.getNodeParameter(name, '') as unknown;
		let value: unknown = raw;
		if (typeof raw === 'string') {
			try {
				value = raw.trim() === '' ? undefined : JSON.parse(raw);
			} catch {
				throw new NodeOperationError(this.getNode(), `The '${name}' parameter isn't valid JSON`, {
					description: 'Fix the JSON and run the node again.',
					itemIndex: itemIndexOf(this),
				});
			}
		}
		return {
			...requestOptions,
			body: { ...((requestOptions.body as IDataObject) ?? {}), [property]: value },
		};
	};
}

/**
 * preSend factory: puts a parameter's value (a resource locator's extracted
 * value, or a plain value) into the query string under `property`.
 */
export function parameterToQuery(name: string, property: string): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const value = await resolveIdParameter.call(this, name);
		return {
			...requestOptions,
			qs: { ...((requestOptions.qs as IDataObject) ?? {}), [property]: decodeURIComponent(value) },
		};
	};
}

/**
 * preSend factory: takes comma-separated IDs in their new order and sends
 * `indexes` as ID → position (0 first), the shape the re-index routes read.
 */
export function idOrderToIndexes(name: string): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const ids = String(this.getNodeParameter(name, ''))
			.split(',')
			.map((id) => id.trim())
			.filter((id) => id !== '');
		const indexes: IDataObject = {};
		ids.forEach((id, position) => {
			indexes[id] = position;
		});
		return { ...requestOptions, body: { ...((requestOptions.body as IDataObject) ?? {}), indexes } };
	};
}

/**
 * Light versioning (node version 1.1). Version 1.1 moved optional top-level
 * parameters into collections, as n8n's review asks. Version 1 keeps the
 * old parameters so saved workflows run unchanged.
 */
export const V1_ONLY = { '@version': [1] };
export const FROM_V1_1 = { '@version': [{ _cnd: { gte: 1.1 } }] };

/**
 * Moves optional top-level parameters into a collection from version 1.1.
 * Returns the old parameters (shown on version 1 only) and the collection
 * that holds them (shown from version 1.1), with the same routing.
 */
export function versionedCollection(
	show: NonNullable<IDisplayOptions['show']>,
	collection: { displayName: string; name: string; placeholder: string },
	fields: INodeProperties[],
): INodeProperties[] {
	return [
		...fields.map((field) => ({ ...field, displayOptions: { show: { ...show, ...V1_ONLY } } })),
		{
			...collection,
			type: 'collection',
			default: {},
			displayOptions: { show: { ...show, ...FROM_V1_1 } },
			options: fields
				.map((field) => {
					const option = { ...field };
					delete option.displayOptions;
					delete option.required;
					return option;
				})
				.sort((a, b) => (a.displayName < b.displayName ? -1 : 1)),
		},
	];
}

/** Reads 'Return All' and 'Limit' inside a pagination function. */
function wantedCount(context: IExecutePaginationFunctions): number {
	if (context.getNodeParameter('returnAll', false) as boolean) return Number.POSITIVE_INFINITY;
	return Math.max(1, Number(context.getNodeParameter('limit', 50)));
}

/**
 * Pagination for Search: FluentCommunity pages every type at once
 * (`page`, up to 20 per type and 10 pages). Turns the grouped results into
 * one item per match, with the group it came from in `result_type`, and
 * requests pages until no group has more or 'Limit' is reached.
 */
export async function paginateSearch(
	this: IExecutePaginationFunctions,
	requestData: DeclarativeRestApiSettings.ResultOptions,
): Promise<INodeExecutionData[]> {
	const wanted = wantedCount(this);
	const perType = Math.min(SEARCH_MAX_PER_TYPE, wanted);
	const results: INodeExecutionData[] = [];
	for (let page = 1; page <= SEARCH_MAX_PAGE; page++) {
		const pageItems = await this.makeRoutingRequest({
			...requestData,
			options: {
				...requestData.options,
				qs: { ...(requestData.options.qs ?? {}), page, per_type: perType },
			},
		});
		const more = flattenSearchGroups(pageItems[0]?.json ?? {}, results);
		if (!more || results.length >= wanted) break;
	}
	return results.slice(0, wanted);
}

export const SEARCH_MAX_PER_TYPE = 20;
export const SEARCH_MAX_PAGE = 10;

/**
 * Adds every match in `groups` ({ posts: { items, has_more }, courses:
 * { courses: { items, has_more }, lessons: … } }) to `results`. Returns
 * whether any group has another page.
 */
export function flattenSearchGroups(groups: IDataObject, results: INodeExecutionData[]): boolean {
	let more = false;
	const visit = (type: string, group: unknown) => {
		if (!group || typeof group !== 'object' || Array.isArray(group)) return;
		const value = group as IDataObject;
		if (Array.isArray(value.items)) {
			for (const match of value.items as IDataObject[]) {
				results.push({ json: { result_type: type, ...match } });
			}
			if (value.has_more === true) more = true;
			return;
		}
		for (const [subType, subGroup] of Object.entries(value)) visit(subType, subGroup);
	};
	for (const [type, group] of Object.entries(groups)) visit(type, group);
	return more;
}

/**
 * Pagination for Get Card: table cards page their rows (`page`, `per_page`
 * up to 100). Requests pages until every row is in or 'Limit' is reached and
 * returns the card once, with all those rows in `data.rows`. Other cards have
 * no rows and come back as they are.
 */
export async function paginateCardRows(
	this: IExecutePaginationFunctions,
	requestData: DeclarativeRestApiSettings.ResultOptions,
): Promise<INodeExecutionData[]> {
	const wanted = wantedCount(this);
	const perPage = Math.min(PAGE_SIZE, wanted);
	let card: INodeExecutionData | undefined;
	const rows: unknown[] = [];
	for (let page = 1; page <= 10_000; page++) {
		const pageItems = await this.makeRoutingRequest({
			...requestData,
			options: {
				...requestData.options,
				qs: { ...(requestData.options.qs ?? {}), page, per_page: perPage },
			},
		});
		const item = pageItems[0];
		const data = item?.json.data as IDataObject | undefined;
		if (!item || !data || !Array.isArray(data.rows)) return pageItems;
		card ??= item;
		const pageRows = data.rows as unknown[];
		rows.push(...pageRows);
		const total = Number(data.total ?? 0);
		const servedPerPage = Number(data.per_page ?? perPage);
		if (
			rows.length >= wanted ||
			pageRows.length === 0 ||
			pageRows.length < servedPerPage ||
			Number(data.page ?? page) !== page ||
			(total > 0 && rows.length >= total)
		) {
			break;
		}
	}
	if (!card) return [];
	const data = { ...(card.json.data as IDataObject) };
	delete data.page;
	delete data.per_page;
	data.rows = rows.slice(0, wanted) as IDataObject[];
	return [{ ...card, json: { ...card.json, data } }];
}

/**
 * 'Return All' + 'Limit' driven by a custom pagination function, for lists
 * that FluentCommunity pages in its own way (Search, table cards).
 */
export function customGetManyFields(
	show: NonNullable<IDisplayOptions['show']>,
	pagination: (
		this: IExecutePaginationFunctions,
		requestData: DeclarativeRestApiSettings.ResultOptions,
	) => Promise<INodeExecutionData[]>,
): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			displayOptions: { show },
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			routing: { send: { paginate: true }, operations: { pagination } },
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			displayOptions: { show: { ...show, returnAll: [false] } },
			typeOptions: { minValue: 1 },
			default: 50,
			description: 'Max number of results to return',
		},
	];
}
