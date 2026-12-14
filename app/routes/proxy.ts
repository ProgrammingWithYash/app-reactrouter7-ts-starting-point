import type { Route } from "./+types/proxy";
import { receiveProxyRequest } from "~/signed.server";

// What a store's own pages get from the app: a request to /apps/<app id>/hello
// on the store arrives here as /proxy/hello. Nothing arrives until
// flicksell.app.toml has [app_proxy] with url = "/proxy" and the
// write_app_proxy scope: take the comment marks off the example there, and run
// `flicksell app dev` again.
//
// In a theme app extension the store's address for this is
// {{ routes.app_proxy_url }}, so a block can fetch("{{ routes.app_proxy_url }}/hello").
export function loader({ request, params }: Route.LoaderArgs) {
	const { shop, customerId } = receiveProxyRequest(request);

	return Response.json({
		hello: "from the app",
		path: params["*"] ?? "",
		shop,
		customerId,
	});
}
