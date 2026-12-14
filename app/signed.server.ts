import { createHmac, timingSafeEqual } from "node:crypto";
import { flicksell } from "./flicksell.server";

// Two kinds of request reach the app from Flicksell with no session token: an
// event, and a store's page calling through the app proxy. Flicksell signs
// both with this app's secret, which nobody else has. Check the signature
// before believing anything a request says: without it, anyone who knows the
// address can claim to be any store.

function same(a: Buffer, b: Buffer): boolean {
	return a.length === b.length && timingSafeEqual(a, b);
}

/** What Flicksell posts when something an [[events.subscription]] names has changed. */
export type FlicksellEvent = {
	/** The same for every try of one delivery: use it to ignore a repeat. */
	id: string;
	/** The store it happened in, like store-name.myflicksell.com. */
	shop: string;
	/** Product, Collection or App. */
	topic: string;
	/** create, update, delete; uninstall for App. */
	action: string;
	/** The subscription's handle in flicksell.app.toml. */
	handle: string;
	/** The body: what changed and, when the subscription has a query, its result under `data`. */
	body: {
		fields_changed?: { added: string[]; updated: string[]; removed: string[] };
		query_variables?: Record<string, unknown>;
		data?: unknown;
		errors?: unknown;
		[key: string]: unknown;
	};
};

/** Whether `signature`, the Flicksell-Hmac-Sha256 header, is this body signed with the secret. */
export function eventIsSigned(body: Uint8Array, signature: string, secret: string): boolean {
	return same(Buffer.from(signature, "base64"), createHmac("sha256", secret).update(body).digest());
}

/**
 * The event a request delivers. Throws a 401 Response when it is not signed by
 * Flicksell. Answer within five seconds with a 2xx, or it is sent again.
 */
export async function receiveEvent(request: Request): Promise<FlicksellEvent> {
	const body = new Uint8Array(await request.arrayBuffer());
	if (!eventIsSigned(body, request.headers.get("Flicksell-Hmac-Sha256") ?? "", flicksell.apiSecretKey)) {
		throw new Response("The signature does not match.", { status: 401 });
	}
	return {
		id: request.headers.get("Flicksell-Event-Id") ?? "",
		shop: request.headers.get("Flicksell-Shop") ?? "",
		topic: request.headers.get("Flicksell-Topic") ?? "",
		action: request.headers.get("Flicksell-Action") ?? "",
		handle: request.headers.get("Flicksell-Handle") ?? "",
		body: JSON.parse(new TextDecoder().decode(body)),
	};
}

/**
 * Whether a proxied request's query is signed with the secret. The signature
 * covers every other parameter: each as "name=value", the values of a repeated
 * name joined with ",", sorted, and joined with nothing.
 */
export function proxyIsSigned(query: URLSearchParams, secret: string): boolean {
	const values = new Map<string, string[]>();
	for (const [name, value] of query) {
		if (name !== "signature") values.set(name, [...(values.get(name) ?? []), value]);
	}
	const lines = [...values].map(([name, all]) => Buffer.from(`${name}=${all.join(",")}`));
	lines.sort(Buffer.compare);
	const expected = createHmac("sha256", secret).update(Buffer.concat(lines)).digest();
	return same(Buffer.from(query.get("signature") ?? "", "hex"), expected);
}

/** Who a request through the app proxy is from. */
export type ProxyRequest = {
	/** The store whose page made the request. */
	shop: string;
	/** The customer signed in on that store, or null. */
	customerId: string | null;
	/** What the store's address for this app starts with: /apps/<app id>. */
	pathPrefix: string;
};

/**
 * Who a request through the app proxy is from. Throws a 401 Response when it
 * is not signed by Flicksell or was signed more than five minutes ago.
 */
export function receiveProxyRequest(request: Request): ProxyRequest {
	const query = new URL(request.url).searchParams;
	const age = Math.abs(Date.now() / 1000 - Number(query.get("timestamp")));
	if (!proxyIsSigned(query, flicksell.apiSecretKey) || !(age < 300)) {
		throw new Response("The signature does not match.", { status: 401 });
	}
	return {
		shop: query.get("shop") ?? "",
		customerId: query.get("logged_in_customer_id") || null,
		pathPrefix: query.get("path_prefix") ?? "",
	};
}
