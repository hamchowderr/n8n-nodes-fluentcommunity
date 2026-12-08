import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type INodeExecutionData,
	type INodeProperties,
	type INodeType,
	type INodeTypeDescription,
	type IPollFunctions,
} from 'n8n-workflow';
import { listSearch, loadOptions } from '../Fluentcommunity/listSearch';
import { pathSegment } from '../Fluentcommunity/shared/connection';
import { spaceLocator } from '../Fluentcommunity/shared/descriptions';
import { fluentApiRequest, getPath } from '../Fluentcommunity/shared/transport';

/**
 * Polling trigger. FluentCommunity has no outgoing webhooks, so each event is
 * a list endpoint sorted newest first by `created_at`. `created_at` has
 * one-second resolution and member rows have no increasing ID, so the cursor
 * is the newest `created_at` seen plus the IDs seen at that second.
 */
interface PollEvent {
	endpoint: (space: string) => string;
	dataPath: string;
	/** The field that identifies a record. */
	idField: string;
	qs: (space: string) => IDataObject;
}

const EVENTS: Record<string, PollEvent> = {
	newMember: {
		endpoint: () => '/members',
		dataPath: 'members.data',
		idField: 'user_id',
		qs: () => ({ sort_by: 'created_at', sort_dir: 'DESC' }),
	},
	newPost: {
		endpoint: () => '/feeds',
		dataPath: 'feeds.data',
		idField: 'id',
		qs: (space) => ({
			order_by_type: 'latest',
			disable_sticky: 'yes',
			...(space ? { space } : {}),
		}),
	},
	newSpaceMember: {
		endpoint: (space) => `/spaces/${space}/members`,
		dataPath: 'members.data',
		idField: 'id',
		qs: () => ({ sort_by: 'created_at', sort_dir: 'DESC' }),
	},
};

export interface Cursor {
	/** The newest `created_at` seen, as the site returns it (site time). Empty: nothing existed yet. */
	createdAt: string;
	/** IDs of the records seen at `createdAt`. */
	ids: string[];
}

const PAGE_SIZE = 50;
const MAX_PAGES = 20;

const idOf = (record: IDataObject, field: string) => String(record[field] ?? '');
const createdAtOf = (record: IDataObject) => String(record.created_at ?? '');

/** Whether a record came after the cursor. `Y-m-d H:i:s` strings sort as dates. */
export function isNew(record: IDataObject, cursor: Cursor, idField: string): boolean {
	const createdAt = createdAtOf(record);
	if (createdAt > cursor.createdAt) return true;
	return createdAt === cursor.createdAt && !cursor.ids.includes(idOf(record, idField));
}

/** The cursor after `records` (any order) were emitted. */
export function advance(cursor: Cursor, records: IDataObject[], idField: string): Cursor {
	let next = { ...cursor, ids: [...cursor.ids] };
	for (const record of records) {
		const createdAt = createdAtOf(record);
		const id = idOf(record, idField);
		if (createdAt > next.createdAt) next = { createdAt, ids: [id] };
		else if (createdAt === next.createdAt && !next.ids.includes(id)) next.ids.push(id);
	}
	return next;
}

/** The New Post event's optional space filter. */
const newPostSpace: INodeProperties = {
	displayName: 'Space Name or ID',
	name: 'space',
	type: 'options',
	typeOptions: { loadOptionsMethod: 'getSpaces' },
	default: '',
	description:
		'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
};

export class FluentcommunityTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FluentCommunity Trigger',
		name: 'fluentcommunityTrigger',
		icon: {
			light: 'file:../../icons/fluentcommunity.svg',
			dark: 'file:../../icons/fluentcommunity.dark.svg',
		},
		group: ['trigger'],
		version: [1, 1.1],
		defaultVersion: 1.1,
		subtitle: '={{$parameter["event"]}}',
		description:
			'Starts the workflow when a member joins, a post is published or someone joins a space',
		defaults: {
			name: 'FluentCommunity Trigger',
		},
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fluentcommunityApi', required: true }],
		properties: [
			{
				displayName: 'Trigger On',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'New Member',
						value: 'newMember',
						description: 'Someone gets a community profile',
					},
					{
						name: 'New Post',
						value: 'newPost',
						description: 'A post is published that the connected user can see',
					},
					{
						name: 'New Space Member',
						value: 'newSpaceMember',
						description: 'Someone joins a space or is added to it',
					},
				],
				default: 'newPost',
				required: true,
			},
			{
				...spaceLocator,
				displayOptions: { show: { event: ['newSpaceMember'] } },
			},
			{
				...newPostSpace,
				displayOptions: { show: { event: ['newPost'], '@version': [1] } },
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: { show: { event: ['newPost'], '@version': [{ _cnd: { gte: 1.1 } }] } },
				options: [newPostSpace],
			},
		],
	};

	methods = { listSearch, loadOptions };

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const eventName = this.getNodeParameter('event') as string;
		const event = EVENTS[eventName];
		let space = '';
		if (eventName === 'newSpaceMember') {
			space = spaceSegment(this, this.getNodeParameter('spaceSlug', '', { extractValue: true }));
		} else if (eventName === 'newPost') {
			// Version 1.1 moved the space filter into 'Options'
			const name = this.getNode().typeVersion >= 1.1 ? 'options.space' : 'space';
			space = String(this.getNodeParameter(name, '') ?? '').trim();
		}

		const staticData = this.getWorkflowStaticData('node');
		const key = `${eventName}:${space}`;
		const cursor = staticData[key] as Cursor | undefined;
		const isManual = this.getMode() === 'manual';
		const fetchPage = async (page: number, perPage: number) => {
			const response = await fluentApiRequest.call(this, 'GET', event.endpoint(space), {
				...event.qs(space),
				page,
				per_page: perPage,
			});
			const records = getPath(response, event.dataPath);
			return Array.isArray(records) ? (records as IDataObject[]) : [];
		};

		// Manual test: show the newest record, without touching the cursor.
		if (isManual) {
			const [newest] = await fetchPage(1, 1);
			return newest ? [this.helpers.returnJsonArray([newest])] : null;
		}
		// First poll after activation: start after the newest records. A whole
		// page is read so every record at the newest second goes into the cursor;
		// with only the newest one, its same-second neighbours would fire next poll.
		if (!cursor) {
			const latest = await fetchPage(1, PAGE_SIZE);
			staticData[key] = advance({ createdAt: '', ids: [] }, latest, event.idField);
			return null;
		}

		const fresh: IDataObject[] = [];
		for (let page = 1; page <= MAX_PAGES; page++) {
			const records = await fetchPage(page, PAGE_SIZE);
			const newer = records.filter((record) => isNew(record, cursor, event.idField));
			fresh.push(...newer);
			if (records.length < PAGE_SIZE || newer.length < records.length) break;
		}
		if (fresh.length === 0) return null;

		staticData[key] = advance(cursor, fresh, event.idField);
		// Oldest first, so the workflow handles them in the order they happened.
		fresh.reverse();
		return [this.helpers.returnJsonArray(fresh)];
	}
}

function spaceSegment(context: IPollFunctions, value: unknown): string {
	try {
		return pathSegment(value);
	} catch {
		throw new NodeOperationError(
			context.getNode(),
			`'${String(value ?? '')}' isn't a valid space`,
			{
				description: "Choose a space from the list or enter its slug in the 'Space' parameter.",
			},
		);
	}
}
