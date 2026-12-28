import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const BASE_URL = 'https://oversia.ai';

/** Calls Oversia's API with the saved key. Turns Oversia's error bodies into a plain message. */
export async function oversiaRequest(
	this: IExecuteFunctions | IPollFunctions,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<IDataObject> {
	const creds = await this.getCredentials('oversiaApi');
	const base = String(creds.baseUrl || BASE_URL).replace(/\/+$/, '');
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'oversiaApi', {
			method,
			url: `${base}${path}`,
			body,
			qs,
			json: true,
		})) as IDataObject;
	} catch (error) {
		const res = (error as { response?: { status?: number; data?: IDataObject } }).response;
		const data = res?.data ?? {};
		const status = res?.status;
		let message =
			(data.message as string) ||
			(data.say as string) ||
			(data.error_description as string) ||
			(data.error as string) ||
			'Oversia did not answer as expected.';
		if (status === 423) message = 'Stop all is on in Oversia. Nothing can go ahead until the person turns it off.';
		if (status === 401) message = 'Oversia did not accept this API key. Check it in Oversia under Settings, API keys.';
		throw new NodeApiError(this.getNode(), error as JsonObject, { message, httpCode: status ? String(status) : undefined });
	}
}
