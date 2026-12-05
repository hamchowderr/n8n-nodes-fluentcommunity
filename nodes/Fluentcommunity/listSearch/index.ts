import type {
	IDataObject,
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
	INodePropertyOptions,
} from 'n8n-workflow';
import { fluentApiRequest, getPath } from '../shared/transport';

const SEARCH_PAGE_SIZE = 50;

interface SearchSpec {
	endpoint: string;
	/** Where the records sit, e.g. `members.data`. The paginator is its parent. */
	dataPath: string;
	label: (record: IDataObject) => string;
	value: (record: IDataObject) => string;
	extraQs?: IDataObject;
	/** The endpoint has no `search` parameter: filter each page here instead. */
	localFilter?: boolean;
	pro?: boolean;
}

/**
 * One list-search method per searchable list. Pages on while the paginator
 * has a next page (`last_page`) or says it has more (`has_more`, posts).
 */
function makeSearch(spec: SearchSpec) {
	return async function (
		this: ILoadOptionsFunctions,
		filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		const page = paginationToken ? Number(paginationToken) : 1;
		const qs: IDataObject = { ...(spec.extraQs ?? {}), page, per_page: SEARCH_PAGE_SIZE };
		if (filter && !spec.localFilter) qs.search = filter;
		const response = await fluentApiRequest.call(this, 'GET', spec.endpoint, qs, undefined, {
			pro: spec.pro,
		});
		const records = getPath(response, spec.dataPath);
		let list = Array.isArray(records) ? (records as IDataObject[]) : [];
		if (filter && spec.localFilter) {
			const needle = filter.toLowerCase();
			list = list.filter((record) => spec.label(record).toLowerCase().includes(needle));
		}
		const results: INodeListSearchItems[] = list.map((record) => ({
			name: spec.label(record),
			value: spec.value(record),
		}));
		const paginator = getPath(response, spec.dataPath.split('.').slice(0, -1).join('.'));
		const lastPage = Number(getPath(paginator, 'last_page') ?? 0);
		const hasMore = lastPage ? page < lastPage : getPath(paginator, 'has_more') === true;
		return { results, paginationToken: hasMore ? String(page + 1) : undefined };
	};
}

function memberLabel(record: IDataObject): string {
	return `${String(record.display_name ?? record.username)} (@${String(record.username)})`;
}

/** Plain text from Markdown or HTML, cut to `max` characters. */
function excerpt(value: unknown, max = 60): string {
	const text = String(value ?? '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

/** A post's title, or the start of its text when it has none. */
function postLabel(record: IDataObject): string {
	const title = String(record.title ?? '').trim();
	if (title) return `${title} (#${String(record.id)})`;
	const text = excerpt(record.message ?? record.message_rendered);
	return `${text || 'Untitled post'} (#${String(record.id)})`;
}

/**
 * Comments of the post chosen in the node. The route is not paginated and has
 * no search, so the whole list is filtered here.
 */
async function searchComments(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const postId = String(
		this.getCurrentNodeParameter('postId', { extractValue: true }) ?? '',
	).trim();
	if (!/^[0-9]+$/.test(postId)) return { results: [] };
	const response = await fluentApiRequest.call(this, 'GET', `/feeds/${postId}/comments`);
	const records = getPath(response, 'comments');
	const list = Array.isArray(records) ? (records as IDataObject[]) : [];
	const needle = (filter ?? '').toLowerCase();
	const results = list
		.map((comment) => {
			const author = getPath(comment, 'xprofile.display_name');
			const text = excerpt(comment.message ?? comment.message_rendered) || 'Comment';
			return {
				name: `${author ? `${String(author)}: ` : ''}${text} (#${String(comment.id)})`,
				value: String(comment.id),
			};
		})
		.filter((item) => !needle || item.name.toLowerCase().includes(needle));
	return { results };
}

/**
 * Sections or lessons of the course chosen in the node. These routes return
 * the whole list in one response with no search, so it is filtered here.
 */
function searchCourseContent(kind: 'sections' | 'lessons') {
	return async function (
		this: ILoadOptionsFunctions,
		filter?: string,
	): Promise<INodeListSearchResult> {
		const courseId = String(
			this.getCurrentNodeParameter('courseId', { extractValue: true }) ?? '',
		).trim();
		if (!/^[0-9]+$/.test(courseId)) return { results: [] };
		const response = await fluentApiRequest.call(this, 'GET', `/admin/courses/${courseId}/${kind}`);
		const records = getPath(response, kind);
		const list = Array.isArray(records) ? (records as IDataObject[]) : [];
		const needle = (filter ?? '').toLowerCase();
		const results = list
			.map((record) => ({
				name: `${String(record.title)} (#${String(record.id)})`,
				value: String(record.id),
			}))
			.filter((item) => !needle || item.name.toLowerCase().includes(needle));
		return { results };
	};
}

export const listSearch = {
	searchSpaces: makeSearch({
		endpoint: '/spaces/all-spaces',
		dataPath: 'spaces.data',
		label: (r) => `${String(r.title)} (${String(r.slug)})`,
		value: (r) => String(r.slug),
		localFilter: true,
	}),
	searchMembers: makeSearch({
		endpoint: '/members',
		dataPath: 'members.data',
		label: memberLabel,
		value: (r) => String(r.username),
	}),
	searchUsers: makeSearch({
		endpoint: '/members',
		dataPath: 'members.data',
		label: memberLabel,
		value: (r) => String(r.user_id),
	}),
	searchPosts: makeSearch({
		endpoint: '/feeds',
		dataPath: 'feeds.data',
		label: postLabel,
		value: (r) => String(r.id),
		extraQs: { disable_sticky: 'yes' },
	}),
	searchComments,
	searchSections: searchCourseContent('sections'),
	searchLessons: searchCourseContent('lessons'),
	searchSpaceIds: makeSearch({
		endpoint: '/spaces/all-spaces',
		dataPath: 'spaces.data',
		label: (r) => `${String(r.title)} (#${String(r.id)})`,
		value: (r) => String(r.id),
		localFilter: true,
	}),
	searchSpaceGroups: makeSearch({
		endpoint: '/spaces/space_groups',
		dataPath: 'groups',
		label: (r) => `${String(r.title)} (#${String(r.id)})`,
		value: (r) => String(r.id),
		extraQs: { options_only: 1 },
		localFilter: true,
	}),
	searchCourses: makeSearch({
		endpoint: '/admin/courses',
		dataPath: 'courses.data',
		label: (r) => `${String(r.title)} (#${String(r.id)})`,
		value: (r) => String(r.id),
	}),
};

const OPTIONS_PAGE_SIZE = 100;

export const loadOptions = {
	/** Spaces for option fields; the value is the slug, which the API filters by. */
	async getSpaces(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const options: INodePropertyOptions[] = [];
		for (let page = 1; page <= 100; page++) {
			const response = await fluentApiRequest.call(this, 'GET', '/spaces/all-spaces', {
				page,
				per_page: OPTIONS_PAGE_SIZE,
			});
			const records = getPath(response, 'spaces.data');
			const list = Array.isArray(records) ? (records as IDataObject[]) : [];
			for (const space of list) {
				options.push({ name: String(space.title ?? space.slug), value: String(space.slug) });
			}
			const lastPage = Number(getPath(response, 'spaces.last_page') ?? 1);
			if (page >= lastPage || list.length === 0) break;
		}
		return options.sort((a, b) => a.name.localeCompare(b.name));
	},
};
