import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeProperties,
	PreSendAction,
} from 'n8n-workflow';
import {
	POST_ORDER_OPTIONS,
	POST_SIMPLE_FIELDS,
	postLocator,
	spaceLocator,
	POST_ALL_FIELDS,
	REACTION_ALL_FIELDS,
	REACTION_SIMPLE_FIELDS,
} from '../../shared/descriptions';
import {
	addToBody,
	getManyFields,
	operationRouting,
	parameterToBody,
	outputFields,
} from '../../shared/routing';

const show = (operation: string[]) => ({ resource: ['post'], operation });

/**
 * preSend: topic IDs arrive as text, e.g. "3, 7"; the API takes a list of
 * numbers.
 */
export const splitTopicIds: PreSendAction = async function (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = (requestOptions.body as IDataObject) ?? {};
	if (typeof body.topic_ids !== 'string') return requestOptions;
	const ids = body.topic_ids
		.split(',')
		.map((id) => id.trim())
		.filter((id) => id !== '')
		.map(Number);
	return { ...requestOptions, body: { ...body, topic_ids: ids } };
};

const topicIdsField: INodeProperties = {
	displayName: 'Topic IDs',
	name: 'topicIds',
	type: 'string',
	default: '',
	placeholder: 'e.g. 3, 7',
	description:
		'Requires FluentCommunity Pro. Comma-separated topic IDs. Spaces that require a topic reject posts without one.',
	routing: { send: { type: 'body', property: 'topic_ids' } },
};

const titleField: INodeProperties = {
	displayName: 'Title',
	name: 'title',
	type: 'string',
	default: '',
	placeholder: 'e.g. Welcome to the community',
	description: 'Used only when post titles are turned on in the community settings',
	routing: { send: { type: 'body', property: 'title' } },
};

const messageDescription = 'The post text in Markdown. Mention a member with @username.';

export const postOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['post'] } },
	options: [
		{
			name: 'Add Reaction',
			value: 'addReaction',
			action: 'Add reaction to post',
			description:
				'Like or bookmark a post as the connected user. Reacting twice is not an error.',
			routing: operationRouting({ method: 'POST', path: '/feeds/{postId}/react' }),
		},
		{
			name: 'Create',
			value: 'create',
			action: 'Create post',
			description: 'Publish a post in a space as the connected user',
			routing: operationRouting({
				method: 'POST',
				path: '/feeds',
				rootProperty: 'feed',
				simplifyFields: POST_SIMPLE_FIELDS,
				preSend: [parameterToBody('spaceSlug', 'space'), splitTopicIds],
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete post',
			description: 'Permanently remove a post with its comments and reactions',
			routing: operationRouting({ method: 'DELETE', path: '/feeds/{postId}', deleted: true }),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get post',
			description: 'Retrieve a post',
			routing: operationRouting({
				method: 'GET',
				path: '/feeds/{postId}/by-id',
				rootProperty: 'feed',
				simplifyFields: POST_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many posts',
			description: 'List the posts you can see, newest first',
			routing: operationRouting({
				method: 'GET',
				path: '/feeds',
				// Without this, a space's pinned post is left out of the list.
				qs: { disable_sticky: 'yes' },
				rootProperty: 'feeds.data',
				simplifyFields: POST_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Reactions',
			value: 'getReactions',
			action: 'Get reactions to post',
			description: 'List the members who liked a post (up to 100)',
			routing: operationRouting({
				method: 'GET',
				path: '/feeds/{postId}/reactions',
				rootProperty: 'reactions',
				simplifyFields: REACTION_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Remove Reaction',
			value: 'removeReaction',
			action: 'Remove reaction from post',
			description: "Take back the connected user's like or bookmark on a post",
			routing: operationRouting({
				method: 'POST',
				path: '/feeds/{postId}/react',
				preSend: [addToBody({ remove: true })],
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update post',
			description: "Replace a post's text, title and topics",
			routing: operationRouting({
				method: 'POST',
				path: '/feeds/{postId}',
				rootProperty: 'feed',
				simplifyFields: POST_SIMPLE_FIELDS,
				preSend: [splitTopicIds],
			}),
		},
	],
	default: 'get',
};

export const postFields: INodeProperties[] = [
	{ ...spaceLocator, displayOptions: { show: show(['create']) } },
	{
		...postLocator,
		displayOptions: {
			show: show(['addReaction', 'delete', 'get', 'getReactions', 'removeReaction', 'update']),
		},
	},
	{
		displayName: 'Reaction',
		name: 'reactType',
		description: 'Like the post, or bookmark it for the connected user',
		type: 'options',
		options: [
			{ name: 'Bookmark', value: 'bookmark' },
			{ name: 'Like', value: 'like' },
		],
		default: 'like',
		displayOptions: { show: show(['addReaction', 'removeReaction']) },
		routing: { send: { type: 'body', property: 'react_type' } },
	},
	...getManyFields(show(['getReactions']), { paginated: false }),
	...outputFields(show(['getReactions']), 'id', REACTION_ALL_FIELDS),
	{
		displayName: 'Message',
		name: 'message',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		placeholder: 'e.g. Hello everyone! **Welcome** to the community.',
		description: messageDescription,
		displayOptions: { show: show(['create', 'update']) },
		routing: { send: { type: 'body', property: 'message' } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: [titleField, topicIdsField],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		description:
			'FluentCommunity replaces the whole post on update: a title or topics left out are cleared',
		displayOptions: { show: show(['update']) },
		options: [
			{
				...titleField,
				description:
					'Used only when post titles are turned on in the community settings. Left out, the title is cleared.',
			},
			{
				...topicIdsField,
				description:
					'Requires FluentCommunity Pro. Comma-separated topic IDs. Left out, the topics are cleared.',
			},
		],
	},
	...getManyFields(show(['getAll'])),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Author User ID',
				name: 'userId',
				type: 'number',
				default: 0,
				placeholder: 'e.g. 42',
				description: "Only posts by this WordPress user. Find it in the member's data.",
				routing: { send: { type: 'query', property: 'user_id' } },
			},
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. onboarding',
				description: 'Matches the post text',
				routing: { send: { type: 'query', property: 'search' } },
			},
			{
				displayName: 'Space Name or ID',
				name: 'space',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getSpaces' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: { send: { type: 'query', property: 'space' } },
			},
			{
				displayName: 'Topic Slug',
				name: 'topicSlug',
				type: 'string',
				default: '',
				placeholder: 'e.g. announcements',
				description: 'Requires FluentCommunity Pro. Only posts with this topic.',
				routing: { send: { type: 'query', property: 'topic_slug' } },
			},
		],
	},
	{
		displayName: 'Sort',
		name: 'sort',
		type: 'collection',
		placeholder: 'Add Sort',
		default: {},
		displayOptions: { show: show(['getAll']) },
		options: [
			{
				displayName: 'Order By',
				name: 'orderBy',
				description: 'How to order the posts',
				type: 'options',
				options: POST_ORDER_OPTIONS,
				default: 'latest',
				routing: { send: { type: 'query', property: 'order_by_type' } },
			},
		],
	},
	...outputFields(show(['create', 'get', 'getAll', 'update']), 'id', POST_ALL_FIELDS),
];
