import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { courseFields, courseOperations } from '../nodes/Fluentcommunity/resources/course';
import { courseStudentOperations } from '../nodes/Fluentcommunity/resources/courseStudent';
import { resolvePathParameters } from '../nodes/Fluentcommunity/shared/routing';
import { context, loader, rl } from './helpers';

const operation = (value: string) =>
	(courseStudentOperations.options as INodePropertyOptions[]).find((o) => o.value === value)!;

describe('course students', () => {
	it('Add sends the chosen user as user_id', async () => {
		const { ctx } = context({ courseId: rl('list', '14'), userId: rl('id', '42') });
		const [resolve, toBody] = operation('add').routing!.send!.preSend!;
		const resolved = await resolve.call(ctx, {
			url: String(operation('add').routing!.request!.url),
		});
		const out = await toBody.call(ctx, resolved);
		expect(out.url).toBe('/admin/courses/14/students');
		expect(out.body).toEqual({ user_id: '42' });
	});

	it('Remove addresses the student by WordPress user ID', async () => {
		const { ctx } = context({ courseId: rl('id', '14'), userId: rl('list', '42') });
		const out = await resolvePathParameters.call(ctx, {
			url: String(operation('remove').routing!.request!.url),
			method: 'DELETE',
		});
		expect(out.url).toBe('/admin/courses/14/students/42');
	});
});

describe('searchCourses', () => {
	it('searches server-side and returns course IDs', async () => {
		const { ctx, request } = loader([
			{ courses: { data: [{ id: 14, title: 'Onboarding' }], last_page: 1 } },
		]);
		const out = await listSearch.searchCourses.call(ctx, 'onb');
		expect(out.results).toEqual([{ name: 'Onboarding (#14)', value: '14' }]);
		expect(out.paginationToken).toBeUndefined();
		expect(request.mock.calls[0][1]).toMatchObject({
			url: '/admin/courses',
			qs: { search: 'onb', page: 1, per_page: 50 },
		});
	});
});

describe('course operations', () => {
	const courseOp = (value: string) =>
		(courseOperations.options as INodePropertyOptions[]).find((o) => o.value === value)!;

	it('Update sends the fields as set, with no read first', () => {
		expect(courseOp('update').routing!.send!.preSend).toHaveLength(1);
		expect(courseOp('update').routing!.request).toMatchObject({
			method: 'PUT',
			url: '/admin/courses/{courseId}',
		});
	});

	it('Update requires the five fields the API documents as required', () => {
		const required = courseFields
			.filter((f) => f.required && f.displayOptions?.show?.operation?.includes('update'))
			.map((f) => f.name)
			.sort();
		expect(required).toEqual(['courseId', 'courseType', 'description', 'privacy', 'status', 'title']);
	});

	it('Delete returns deleted', () => {
		expect(courseOp('delete').routing!.request).toMatchObject({
			method: 'DELETE',
			url: '/admin/courses/{courseId}',
		});
	});
});

describe('searchSections and searchLessons', () => {
	it("list the chosen course's sections, filtered locally", async () => {
		const { ctx, request } = loader([
			{ sections: [{ id: 8, title: 'Section 1' }, { id: 9, title: 'Wrap-up' }] },
		]);
		(ctx as unknown as { getCurrentNodeParameter: () => string }).getCurrentNodeParameter = () => '7';
		const out = await listSearch.searchSections.call(ctx, 'wrap');
		expect(out.results).toEqual([{ name: 'Wrap-up (#9)', value: '9' }]);
		expect(request.mock.calls[0][1].url).toContain('/admin/courses/7/sections');
	});

	it('return nothing until a course is chosen', async () => {
		const { ctx, request } = loader([]);
		(ctx as unknown as { getCurrentNodeParameter: () => string }).getCurrentNodeParameter = () => '';
		expect((await listSearch.searchLessons.call(ctx)).results).toEqual([]);
		expect(request).not.toHaveBeenCalled();
	});
});
