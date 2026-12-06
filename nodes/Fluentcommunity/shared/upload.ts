import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	PreSendAction,
} from 'n8n-workflow';

/**
 * preSend factory for upload routes: sends the binary file named by the
 * `binaryPropertyName` parameter as multipart/form-data under `field`, plus
 * any text fields already in the body. Built by hand because verified nodes
 * can't ship a form-data dependency.
 */
export function binaryToMultipart(field = 'file'): PreSendAction {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const property = this.getNodeParameter('binaryPropertyName', 'data') as string;
		const binary = this.helpers.assertBinaryData(property);
		const content = await this.helpers.getBinaryDataBuffer(property);
		const boundary = `----n8nFluentCommunity${Date.now().toString(16)}`;
		const fileName = (binary.fileName ?? 'upload').replace(/["\r\n]/g, '_');
		const parts: Buffer[] = [];
		for (const [key, value] of Object.entries((requestOptions.body as IDataObject) ?? {})) {
			if (value === undefined || value === null || value === '') continue;
			parts.push(
				Buffer.from(
					`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${String(value)}\r\n`,
				),
			);
		}
		parts.push(
			Buffer.from(
				`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${fileName}"\r\n` +
					`Content-Type: ${binary.mimeType}\r\n\r\n`,
			),
			content,
			Buffer.from(`\r\n--${boundary}--\r\n`),
		);
		return {
			...requestOptions,
			body: Buffer.concat(parts),
			headers: {
				...(requestOptions.headers ?? {}),
				'Content-Type': `multipart/form-data; boundary=${boundary}`,
			},
		};
	};
}

/** The 'Input Binary Field' parameter for upload operations. */
export const binaryPropertyField = {
	displayName: 'Input Binary Field',
	name: 'binaryPropertyName',
	type: 'string' as const,
	default: 'data',
	required: true,
	hint: 'The name of the input binary field containing the file to be uploaded',
};
