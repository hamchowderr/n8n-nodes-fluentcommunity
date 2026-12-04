import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { listSearch } from '../nodes/Fluentcommunity/listSearch';
import { courseOperations } from '../nodes/Fluentcommunity/resources/course';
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

describe('Update Course keeps what the user left out', () => {
	const courseOp = (value: string) =>
		(courseOperations.options as INodePropertyOptions[]).find((o) => o.value === value)!;

	it('reads the course and sends the five fields the API requires', async () => {
		const { ctx, request } = context({ courseId: rl('id', '3') }, [
			{
				statusCode: 200,
				body: {
					course: {
						id: 3,
						title: 'Old',
						description: 'About',
						privacy: 'public',
						status: 'draft',
						course_type: 'self_paced',
					},
				},
			},
		]);
		const keep = courseOp('update').routing!.send!.preSend![1];
		const out = await keep.call(ctx, {
			url: '/admin/courses/3',
			method: 'PUT',
			body: { title: 'New' },
		});
		expect(request.mock.calls[0][1]).toMatchObject({ method: 'GET', url: '/admin/courses/3' });
		expect(out.body).toEqual({
			title: 'New',
			description: 'About',
			privacy: 'public',
			status: 'draft',
			course_type: 'self_paced',
		});
	});

	it('Delete returns deleted', () => {
		expect(courseOp('delete').routing!.request).toMatchObject({
			method: 'DELETE',
			url: '/admin/courses/{courseId}',
		});
	});
});
